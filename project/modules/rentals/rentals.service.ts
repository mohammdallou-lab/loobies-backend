import type { EntityManager } from "typeorm";
import { lockFulfilment } from "../../common/fulfilment-lock.js";
import { AdminAuditService } from "../admin/admin-audit.service.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { createHash } from "node:crypto";
import { ChildrenService } from "../children/children.service.js";
import { InventoryService } from "../inventory/inventory.service.js";
import { CatalogStockService } from "../catalog/catalog-stock.service.js";
import { WalletsService } from "../wallets/wallets.service.js";
import { PickupLocationsService } from "../pickup-locations/pickup-locations.service.js";
import { GarmentCareService } from "../garment-care/garment-care.service.js";
import { points } from "../../common/decimal.js";
import { paginated } from "../../common/dto/list-query.dto.js";
import type {
  RentalInputDto,
  RentalOptionDto,
  RentalQueryDto,
  RentalUnitDto,
  UnitCareDto,
} from "./rentals.dto.js";
const rentalSelect = `r.id,r.user_id AS "userId",r.garment_model_id AS "productId",g.name AS "productName",u.name AS customer,r.child_id AS "childId",r.size_id AS "sizeId",r.price_option_id AS "priceOptionId",r.duration_months AS months,r.charged_points AS amount,r.conversion_price_points AS "conversionPricePoints",r.status,r.created_at AS "createdAt",r.picked_up_at AS "pickedUpAt",r.due_at AS "dueAt",r.inspection_at AS "inspectionAt",r.returned_at AS "returnedAt",r.purchased_at AS "purchasedAt",r.pickup_location_id AS "pickupLocationId",r.pickup_address_snapshot AS "pickupAddressSnapshot"`;
const rentalFrom = `FROM rentals r JOIN users u ON u.id=r.user_id JOIN garment_models g ON g.id=r.garment_model_id`;
@Injectable()
export class RentalsService {
  constructor(
    private readonly db: DataSource,
    private readonly children: ChildrenService,
    private readonly inventory: InventoryService,
    private readonly stock: CatalogStockService,
    private readonly wallets: WalletsService,
    private readonly pickups: PickupLocationsService,
    private readonly care: GarmentCareService,
    private readonly audit: AdminAuditService,
  ) {}
  options() {
    return this.db.query(
      `SELECT id,garment_model_id AS "garmentModelId",months,price_points AS "pricePoints",conversion_price_points AS "conversionPricePoints",active FROM rental_price_options ORDER BY garment_model_id,months LIMIT 1000`,
    );
  }
  catalog() {
    return this.db
      .query(`SELECT g.id,g.name,u.size_id AS "sizeId",s.label AS "sizeLabel",
      count(*) FILTER(WHERE u.sold_at IS NULL AND u.condition_status IN ('NEW','GOOD') AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')))::int AS "availableStock",
      (SELECT jsonb_agg(jsonb_build_object('id',o.id,'months',o.months,'pricePoints',o.price_points::text,'conversionPricePoints',o.conversion_price_points::text) ORDER BY o.months) FROM rental_price_options o WHERE o.garment_model_id=g.id AND o.active) AS options
      FROM garment_models g JOIN garment_units u ON u.garment_model_id=g.id JOIN sizes s ON s.id=u.size_id WHERE g.status='ACTIVE' AND s.is_active AND EXISTS(SELECT 1 FROM rental_price_options o WHERE o.garment_model_id=g.id AND o.active) GROUP BY g.id,u.size_id,s.label ORDER BY g.name,u.size_id LIMIT 1000`);
  }
  async option(d: RentalOptionDto) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const [model] = await m.query(
        `SELECT id FROM garment_models WHERE id=$1 AND status='ACTIVE' FOR SHARE`,
        [d.garmentModelId],
      );
      if (!model) throw new NotFoundException("Rental model not found");
      const [o] = await m.query(
        `INSERT INTO rental_price_options(garment_model_id,months,price_points,conversion_price_points,active) VALUES($1,$2,$3,$4,$5) ON CONFLICT(garment_model_id,months) DO UPDATE SET price_points=excluded.price_points,conversion_price_points=excluded.conversion_price_points,active=excluded.active RETURNING id,garment_model_id AS "garmentModelId",months,price_points AS "pricePoints",conversion_price_points AS "conversionPricePoints",active`,
        [
          d.garmentModelId,
          d.months,
          points(d.pricePoints),
          d.conversionPricePoints ? points(d.conversionPricePoints) : null,
          d.active ?? true,
        ],
      );
      return o;
    });
  }
  async addUnit(d: RentalUnitDto) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      await this.stock.lockMapped(m, d.productVariantId, d.sizeId);
      const result = await this.inventory.createUnit(m, d);
      await this.stock.refreshTracked(m, d.productVariantId);
      return result;
    });
  }
  async recordCare(id: string, d: UnitCareDto, actor: string) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const unit = await this.inventory.unit(m, id);
      await this.stock.lockMapped(m, unit.variantId);
      await this.inventory.condition(m, id, d.condition);
      await this.care.record(m, id, actor, d.kind, d.notes);
      await this.stock.refreshTracked(m, unit.variantId);
      return { id, condition: d.condition };
    });
  }
  async create(user: string, d: RentalInputDto, key: string) {
    const id = await this.db.transaction((m) => this.createIn(m, user, d, key));
    return this.detail(id, user);
  }
  async createIn(
    m: EntityManager,
    user: string,
    d: RentalInputDto,
    key: string,
  ) {
    await lockFulfilment(m);

    const hash = createHash("sha256")
      .update(
        JSON.stringify([
          d.priceOptionId,
          d.sizeId,
          d.childId,
          d.pickupLocationId,
          ...(d.deliveryAddress ? [d.deliveryAddress] : []),
        ]),
      )
      .digest("hex");

    await this.children.requireOwned(m, d.childId, user);
    await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, [
      `rental:${user}:${key}`,
    ]);
    const [old] = await m.query(
      `SELECT id,request_hash FROM rentals WHERE user_id=$1 AND idempotency_key=$2`,
      [user, key],
    );
    if (old) {
      if (old.request_hash !== hash)
        throw new ConflictException(
          "Idempotency key belongs to another payload",
        );
      return old.id as string;
    }
    const [option] = await m.query(
      `SELECT o.* FROM rental_price_options o JOIN garment_models g ON g.id=o.garment_model_id WHERE o.id=$1 AND o.active AND g.status='ACTIVE' FOR SHARE OF o,g`,
      [d.priceOptionId],
    );
    if (!option) throw new NotFoundException("Rental price option not found");
    const pickup = await this.pickups.fulfilment(
      m,
      d.pickupLocationId,
      d.deliveryAddress,
    );
    const [size] = await m.query(
      `SELECT id FROM sizes WHERE id=$1 AND is_active`,
      [d.sizeId],
    );
    if (!size) throw new BadRequestException("Choose an active size");
    const [rental] = await m.query(
      `INSERT INTO rentals(user_id,idempotency_key,pickup_address_snapshot,charged_points,status,child_id,garment_model_id,size_id,pickup_location_id,price_option_id,duration_months,conversion_price_points,request_hash) VALUES($1,$2,$3,$4,$13,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [
        user,
        key,
        pickup.address,
        option.price_points,
        d.childId,
        option.garment_model_id,
        d.sizeId,
        pickup.id,
        option.id,
        option.months,
        option.conversion_price_points,
        hash,
        pickup.id ? "CONFIRMED" : "PENDING_DELIVERY",
      ],
    );
    let allocated = false;
    for (const unit of await this.inventory.candidates(
      m,
      option.garment_model_id,
      d.sizeId,
    )) {
      await this.stock.lockMapped(m, unit.variantId);
      if (!(await this.inventory.allocate(m, unit.id, rental.id))) continue;
      await this.stock.takeForRental(m, unit.variantId);
      allocated = true;
      break;
    }
    if (!allocated) throw new ConflictException("No available physical unit");
    await this.wallets.change(
      m,
      user,
      "rental_id",
      rental.id,
      option.price_points,
    );
    return rental.id as string;
  }
  async detail(id: string, user?: string) {
    const [r] = await this.db.query(
      `SELECT ${rentalSelect} ${rentalFrom} WHERE r.id=$1 AND ($2::uuid IS NULL OR r.user_id=$2)`,
      [id, user ?? null],
    );
    if (!r) throw new NotFoundException("Rental not found");
    return r;
  }
  async list(q: RentalQueryDto, user?: string) {
    const filter = `($1::uuid IS NULL OR r.user_id=$1) AND ($2::text IS NULL OR ($2='PURCHASED' AND r.purchased_at IS NOT NULL) OR (r.status::text=$2 AND r.purchased_at IS NULL)) AND ($3::text IS NULL OR g.name ILIKE $3 OR u.name ILIKE $3 OR r.id::text ILIKE $3)`;
    const args = [user ?? null, q.status ?? null, q.q ? `%${q.q}%` : null];
    const rows = await this.db.query(
      `SELECT ${rentalSelect} ${rentalFrom} WHERE ${filter} ORDER BY r.created_at DESC,r.id LIMIT $4 OFFSET $5`,
      [...args, q.size, (q.page - 1) * q.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total ${rentalFrom} WHERE ${filter}`,
      args,
    );
    return paginated(rows, total, q.page, q.size);
  }
  async transition(id: string, next: string, actor: string) {
    await this.db.transaction((manager) =>
      this.transitionIn(manager, id, next, actor),
    );
    return this.detail(id);
  }

  async transitionIn(
    m: EntityManager,
    id: string,
    next: string,
    actor: string,
    assignedDelivery = false,
  ) {
    const transitions: Record<string, string> = {
      CONFIRMED: "PROCESSING",
      PROCESSING: "READY_FOR_PICKUP",
      READY_FOR_PICKUP: "PICKED_UP",
      PICKED_UP: "INSPECTION",
      INSPECTION: "RETURNED",
      ...(assignedDelivery
        ? { OUT_FOR_DELIVERY: "PICKED_UP", RETURN_IN_PROGRESS: "INSPECTION" }
        : {}),
    };
    await lockFulfilment(m);
    const [r] = await m.query(`SELECT * FROM rentals WHERE id=$1 FOR UPDATE`, [
      id,
    ]);
    if (!r) throw new NotFoundException("Rental not found");
    if (r.purchased_at)
      throw new ConflictException("Purchased rental cannot be returned");
    if (r.status === next) return;
    if (transitions[r.status] !== next)
      throw new ConflictException("Unsupported rental transition");
    if (next === "INSPECTION" && !assignedDelivery)
      await this.requireNoAssignedReturn(m, id);
    const asset = await this.inventory.allocation(m, id);
    await this.stock.lockMapped(m, asset.variantId);
    if (next === "PICKED_UP") {
      await m.query(
        `UPDATE rentals SET picked_up_at=now(),picked_up_by=$2,due_at=((now() AT TIME ZONE 'Asia/Damascus')+make_interval(months=>duration_months)) AT TIME ZONE 'Asia/Damascus' WHERE id=$1`,
        [id, actor],
      );
      await this.inventory.handOver(m, id);
    }
    if (next === "INSPECTION") {
      await m.query(
        `UPDATE rentals SET inspection_at=now(),returned_at=now(),returned_by=$2 WHERE id=$1`,
        [id, actor],
      );
      await this.inventory.receive(m, asset.unitId);
      await this.care.record(
        m,
        asset.unitId,
        actor,
        "INSPECTED",
        "Returned; cleaning and inspection are required before reuse",
      );
    }
    if (next === "RETURNED") await this.inventory.release(m, id);
    await m.query(`UPDATE rentals SET status=$2 WHERE id=$1`, [id, next]);
    await this.audit.record(m, actor, `RENTAL_${next}`, id);
  }
  async purchase(id: string, user: string) {
    await this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const [r] = await m.query(
        `SELECT * FROM rentals WHERE id=$1 AND user_id=$2 FOR UPDATE`,
        [id, user],
      );
      if (!r) throw new NotFoundException("Rental not found");
      if (r.purchased_at) return;
      if (r.status !== "PICKED_UP" || !r.conversion_price_points)
        throw new ConflictException("This rental is not eligible for purchase");
      await this.requireNoAssignedReturn(m, id);
      const asset = await this.inventory.allocation(m, id);
      await this.stock.lockMapped(m, asset.variantId);
      await this.wallets.change(
        m,
        user,
        "rental_id",
        id,
        r.conversion_price_points,
        false,
        "conversion",
      );
      await this.inventory.sellRented(m, id, asset.unitId);
      await m.query(`UPDATE rentals SET purchased_at=now() WHERE id=$1`, [id]);
    });
    return this.detail(id, user);
  }

  private async requireNoAssignedReturn(m: EntityManager, rentalId: string) {
    const [task] = await m.query(
      "SELECT id FROM delivery_tasks WHERE rental_id=$1 AND kind='rental_return' AND status='pending'",
      [rentalId],
    );
    if (task)
      throw new ConflictException("An assigned worker is handling this return");
  }
}
