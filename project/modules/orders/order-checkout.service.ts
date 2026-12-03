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
import { CatalogStockService } from "../catalog/catalog-stock.service.js";
import { WalletsService } from "../wallets/wallets.service.js";
import { UserService } from "../users/Repo/user.service.js";
import { PickupLocationsService } from "../pickup-locations/pickup-locations.service.js";
import { SaleBundlesService } from "../boxes/sale-bundles.service.js";
import {
  addPoints,
  multiplyPoints,
  comparePoints,
} from "../../common/decimal.js";
import type { CreateAdminOrderDto } from "./dto/create/create-admin-order.dto.js";
@Injectable()
export class OrderCheckoutService {
  constructor(
    private readonly db: DataSource,
    private readonly stock: CatalogStockService,
    private readonly wallets: WalletsService,
    private readonly users: UserService,
    private readonly pickups: PickupLocationsService,
    private readonly bundles: SaleBundlesService,
    private readonly audit: AdminAuditService,
  ) {}
  options() {
    return this.stock.options();
  }
  async create(d: CreateAdminOrderDto, key: string, actor: string) {
    return this.db.transaction((m) => this.createIn(m, d, key, actor));
  }
  async createIn(
    m: EntityManager,
    d: CreateAdminOrderDto,
    key: string,
    actor: string,
  ) {
    await lockFulfilment(m);

    if (Boolean(d.bundleId) === Boolean(d.items?.length))
      throw new BadRequestException("Choose items or one bundle");
    if (d.status && d.status !== "CONFIRMED")
      throw new BadRequestException(
        "New orders are confirmed atomically with payment",
      );

    const user = await this.users.resolveCustomer(
      m,
      d.userId,
      d.customer?.phone,
    );
    const hash = createHash("sha256")
      .update(
        JSON.stringify({
          user,
          pickup: d.pickupLocationId ?? null,
          ...(d.deliveryAddress ? { deliveryAddress: d.deliveryAddress } : {}),
          items: d.items ?? null,
          bundle: d.bundleId ?? null,
          pointsSpent: d.pointsSpent ?? null,
        }),
      )
      .digest("hex");
    await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, [
      `order:${user}:${key}`,
    ]);
    const [existing] = await m.query(
      `SELECT id,request_hash FROM orders WHERE user_id=$1 AND idempotency_key=$2`,
      [user, key],
    );
    if (existing) {
      if (existing.request_hash !== hash)
        throw new ConflictException(
          "Idempotency key belongs to another payload",
        );
      return existing.id as string;
    }
    const pickup = await this.pickups.fulfilment(
      m,
      d.pickupLocationId,
      d.deliveryAddress,
    );
    const bundle = d.bundleId
      ? await this.bundles.purchaseSnapshot(m, d.bundleId)
      : null;
    const items = await this.stock.reserve(m, bundle?.items ?? d.items!);
    const subtotal = items.reduce(
      (sum, v) => addPoints(sum, multiplyPoints(v.pricePoints, v.quantity)),
      "0",
    );
    const total = bundle?.total ?? subtotal;
    if (
      d.pointsSpent !== undefined &&
      comparePoints(d.pointsSpent, total) !== 0
    )
      throw new ConflictException(
        "Client total is stale; the server calculates the payable points",
      );
    const [order] = await m.query(
      `INSERT INTO orders(idempotency_key,pickup_address_snapshot,status,total_points,user_id,pickup_location_id,request_hash,bundle_id,bundle_name_snapshot,bundle_price_snapshot) VALUES($1,$2,$10,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        key,
        pickup.address,
        total,
        user,
        pickup.id,
        hash,
        bundle?.id ?? null,
        bundle?.name ?? null,
        bundle?.total ?? null,
        pickup.id ? "CONFIRMED" : "PENDING_DELIVERY",
      ],
    );
    for (const item of items)
      await m.query(
        `INSERT INTO order_items(order_id,product_variant_id,product_name_snapshot,size_label_snapshot,quantity,unit_price_points) VALUES($1,$2,$3,$4,$5,$6)`,
        [
          order.id,
          item.id,
          item.name,
          item.sizeLabel,
          item.quantity,
          item.pricePoints,
        ],
      );
    await this.wallets.change(m, user, "order_id", order.id, total);
    await this.audit.record(m, actor, "ORDER_CONFIRMED", order.id);
    return order.id as string;
  }
  async transition(id: string, target: string, actor: string) {
    const next = target === "COMPLETED" ? "PICKED_UP" : target;
    const transitions: Record<string, string> = {
      CONFIRMED: "PROCESSING",
      PROCESSING: "READY_FOR_PICKUP",
      READY_FOR_PICKUP: "PICKED_UP",
    };
    await this.db.transaction(async (m) => {
      const [order] = await m.query(
        `SELECT status FROM orders WHERE id=$1 FOR UPDATE`,
        [id],
      );
      if (!order) throw new NotFoundException("Order not found");
      if (order.status === next) return;
      if (transitions[order.status] !== next)
        throw new ConflictException(
          "Unsupported order transition; cancellation is outside this release",
        );
      await m.query(
        `UPDATE orders SET status=$2::text::orders_status_enum,ready_at=CASE WHEN $2::text='READY_FOR_PICKUP' THEN now() ELSE ready_at END,picked_up_at=CASE WHEN $2::text='PICKED_UP' THEN now() ELSE picked_up_at END,picked_up_by=CASE WHEN $2::text='PICKED_UP' THEN $3::uuid ELSE picked_up_by END WHERE id=$1`,
        [id, next, actor],
      );
      await this.audit.record(m, actor, `ORDER_${next}`, id);
    });
  }
}
