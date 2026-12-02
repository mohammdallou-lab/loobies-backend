import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { InventoryService } from "../inventory/inventory.service.js";
import { CatalogStockService } from "../catalog/catalog-stock.service.js";
import { WalletsService } from "../wallets/wallets.service.js";
@Injectable()
export class SubscriptionBoxesService {
  constructor(
    private readonly db: DataSource,
    private readonly inventory: InventoryService,
    private readonly stock: CatalogStockService,
    private readonly wallets: WalletsService,
  ) {}
  async curate(m: EntityManager, id: string, unitIds: string[], count: number) {
    const box = await this.detail(m, id);
    if (box.status !== "PREPARING")
      throw new ConflictException("Only a preparing box can be curated");
    if (unitIds.length !== count)
      throw new BadRequestException("Select exactly the cycle item count");
    for (const item of box.items)
      await this.stock.lockMapped(m, item.variantId);
    for (const item of box.items) {
      await this.inventory.releaseReservedBoxItem(m, item.id);
      await m.query(`UPDATE box_items SET status='REPLACED' WHERE id=$1`, [
        item.id,
      ]);
      await this.stock.refreshTracked(m, item.variantId);
    }
    const units = await this.inventory.selectedBoxUnits(m, unitIds, box.sizeId);
    if (units.length !== count)
      throw new ConflictException(
        "Choose ready, unallocated units of the box size",
      );
    for (const unit of units)
      await this.stock.lockMapped(m, unit.variantId, box.sizeId);
    for (const unit of units) {
      const [item] = await m.query(
        `INSERT INTO box_items(box_id) VALUES($1) RETURNING id`,
        [id],
      );
      const price = await this.inventory.allocateBoxItem(m, unit.id, item.id);
      await m.query(`UPDATE box_items SET keep_price_points=$2 WHERE id=$1`, [
        item.id,
        price,
      ]);
      await this.stock.takeForRental(m, unit.variantId);
    }
    return this.detail(m, id);
  }
  async discardReplacement(m: EntityManager, id: string) {
    const box = await this.detail(m, id);
    if (!["PREPARING", "READY_FOR_PICKUP"].includes(box.status))
      throw new ConflictException("Replacement has already been handed over");
    for (const item of box.items)
      await this.stock.lockMapped(m, item.variantId);
    for (const item of box.items) {
      await this.inventory.releaseReservedBoxItem(m, item.id);
      await this.stock.refreshTracked(m, item.variantId);
    }
    await m.query(`UPDATE boxes SET status='CANCELLED' WHERE id=$1`, [id]);
  }
  async create(
    m: EntityManager,
    cycle: string,
    size: string,
    pickup: { id: string; address: string },
    count: number,
  ) {
    const candidates = await this.inventory.boxCandidates(m, size);
    if (candidates.length < count)
      throw new ConflictException("Not enough physical units for this plan");
    const units = candidates.slice(0, count);
    for (const unit of units)
      await this.stock.lockMapped(m, unit.variantId, size);
    const [box] = await m.query(
      `INSERT INTO boxes(subscription_cycle_id,size_id,pickup_location_id,pickup_address_snapshot) VALUES($1,$2,$3,$4) RETURNING id`,
      [cycle, size, pickup.id, pickup.address],
    );
    for (const unit of units) {
      const [item] = await m.query(
        `INSERT INTO box_items(box_id,keep_price_points) VALUES($1,$2) RETURNING id`,
        [box.id, unit.keepPricePoints],
      );
      const price = await this.inventory.allocateBoxItem(m, unit.id, item.id);
      await m.query(`UPDATE box_items SET keep_price_points=$2 WHERE id=$1`, [
        item.id,
        price,
      ]);
      await this.stock.takeForRental(m, unit.variantId);
    }
    return box.id as string;
  }
  async detail(m: EntityManager, id: string) {
    const [box] = await m.query(
      `SELECT id,subscription_cycle_id AS "cycleId",size_id AS "sizeId",status,pickup_location_id AS "pickupLocationId",pickup_address_snapshot AS "pickupAddressSnapshot",ready_at AS "readyAt",picked_up_at AS "pickedUpAt",returned_at AS "returnedAt" FROM boxes WHERE id=$1`,
      [id],
    );
    if (!box) throw new NotFoundException("Box not found");
    const items = await m.query(
      `SELECT i.id,i.status,i.keep_price_points AS "keepPricePoints",a.garment_unit_id AS "unitId",u.product_variant_id AS "variantId",g.name FROM box_items i JOIN garment_allocations a ON a.box_item_id=i.id JOIN garment_units u ON u.id=a.garment_unit_id JOIN garment_models g ON g.id=u.garment_model_id WHERE i.box_id=$1 AND i.status<>'REPLACED' ORDER BY u.product_variant_id NULLS FIRST,u.id`,
      [id],
    );
    return { ...box, items };
  }
  async transition(
    m: EntityManager,
    id: string,
    target: string,
    actor: string,
  ) {
    const [row] = await m.query(
      `SELECT status FROM boxes WHERE id=$1 FOR UPDATE`,
      [id],
    );
    if (!row) throw new NotFoundException("Box not found");
    if (row.status === target) return;
    if (!(
      (row.status === "PREPARING" && target === "READY_FOR_PICKUP") ||
      (row.status === "READY_FOR_PICKUP" && target === "PICKED_UP") ||
      (row.status === "PICKED_UP" && target === "RETURNED")
    ))
      throw new ConflictException("Unsupported box transition");
    const box = await this.detail(m, id);
    if (target === "PICKED_UP") await this.inventory.handOverBox(m, id);
    if (target === "RETURNED") {
      for (const item of box.items)
        if (item.status === "INCLUDED")
          await this.stock.lockMapped(m, item.variantId);
      for (const item of box.items)
        if (item.status === "INCLUDED") {
          const variant = await this.inventory.releaseBoxItem(m, item.id);
          await m.query(`UPDATE box_items SET status='RETURNED' WHERE id=$1`, [
            item.id,
          ]);
          await this.stock.refreshTracked(m, variant);
        }
    }
    await m.query(
      `UPDATE boxes SET status=$2::text::boxes_status_enum,ready_at=CASE WHEN $2::text='READY_FOR_PICKUP' THEN now() ELSE ready_at END,picked_up_at=CASE WHEN $2::text='PICKED_UP' THEN now() ELSE picked_up_at END,returned_at=CASE WHEN $2::text='RETURNED' THEN now() ELSE returned_at END,picked_up_by=CASE WHEN $2::text='PICKED_UP' THEN $3 ELSE picked_up_by END,returned_by=CASE WHEN $2::text='RETURNED' THEN $3 ELSE returned_by END WHERE id=$1`,
      [id, target, actor],
    );
  }
  async keep(m: EntityManager, boxId: string, itemId: string, user: string) {
    const box = await this.detail(m, boxId),
      item = box.items.find((i: { id: string }) => i.id === itemId);
    if (!item) throw new NotFoundException("Box item not found");
    const [previous] = await m.query(
      `SELECT id,charged_points AS "chargedPoints" FROM keep_purchases WHERE box_item_id=$1`,
      [itemId],
    );
    if (previous) return previous;
    if (
      box.status !== "PICKED_UP" ||
      item.status !== "INCLUDED" ||
      !item.keepPricePoints
    )
      throw new ConflictException(
        "Item cannot be kept at this stage or has no keep price",
      );
    await this.stock.lockMapped(m, item.variantId);
    const [purchase] = await m.query(
      `INSERT INTO keep_purchases(box_item_id,charged_points) VALUES($1,$2) RETURNING id,charged_points AS "chargedPoints"`,
      [itemId, item.keepPricePoints],
    );
    const variant = await this.inventory.releaseBoxItem(m, itemId, true);
    await m.query(`UPDATE box_items SET status='KEPT' WHERE id=$1`, [itemId]);
    await this.stock.refreshTracked(m, variant);
    await this.wallets.change(
      m,
      user,
      "keep_purchase_id",
      purchase.id,
      item.keepPricePoints,
    );
    return purchase;
  }
}
