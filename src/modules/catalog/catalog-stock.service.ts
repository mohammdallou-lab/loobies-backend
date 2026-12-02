import { updateReturning } from "../../common/update-returning.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { InventoryService } from "../inventory/inventory.service.js";
export interface PurchaseItem {
  productId: string;
  variantId?: string;
  quantity: number;
}
export interface StockSnapshot {
  id: string;
  productId: string;
  name: string;
  sizeLabel: string;
  pricePoints: string;
  quantity: number;
}
@Injectable()
export class CatalogStockService {
  constructor(
    private readonly db: DataSource,
    private readonly inventory: InventoryService,
  ) {}
  async lockMapped(m: EntityManager, variant?: string | null, size?: string) {
    if (!variant) return;
    const [v] = await m.query(
      `SELECT v.id,v.size_id,p.status FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p."deletedAt" IS NULL FOR UPDATE OF v`,
      [variant],
    );
    if (!v || (size && v.size_id !== size))
      throw new BadRequestException(
        "Linked catalog variant has another size or is unavailable",
      );
  }
  async takeForRental(m: EntityManager, variant?: string | null) {
    if (!variant) return;
    const rows = await updateReturning(
      m,
      `UPDATE product_variants SET available_qty=available_qty-1 WHERE id=$1 AND available_qty>0 RETURNING id`,
      [variant],
    );
    if (!rows.length)
      throw new ConflictException("Shared sale/rental stock is unavailable");
  }
  async refreshTracked(m: EntityManager, variant?: string | null) {
    if (!variant) return;
    await m.query(
      `UPDATE product_variants SET available_qty=(SELECT count(*)::int FROM garment_units u WHERE u.product_variant_id=$1 AND u.sold_at IS NULL AND u.condition_status IN ('NEW','GOOD') AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE'))) WHERE id=$1`,
      [variant],
    );
  }
  options() {
    return this.db.query(
      `SELECT p.id AS "productId",v.id AS "variantId",p.name,s.label AS "sizeLabel",v.price_points AS "pricePoints",v.available_qty AS "availableStock" FROM products p JOIN product_variants v ON v.product_id=p.id JOIN sizes s ON s.id=v.size_id WHERE p.status='ACTIVE' AND p."deletedAt" IS NULL AND s.is_active AND v.available_qty>0 ORDER BY p.name,v.id LIMIT 1000`,
    );
  }
  async publishReceived(
    m: EntityManager,
    actor: string,
    sale: {
      id: string;
      name: string;
      description: string | null;
      condition: string;
      stock: number;
      min_age_months: number;
      max_age_months: number;
      min_height_cm: number;
      max_height_cm: number;
    },
    size: string,
    price: string,
  ) {
    const [valid] = await m.query(
      `SELECT id FROM sizes WHERE id=$1 AND is_active`,
      [size],
    );
    if (!valid) throw new BadRequestException("Choose an active size");
    const [product] = await m.query(
      `INSERT INTO products(name,description,condition,status,seller_id) VALUES($1,$2,$3,'ACTIVE',$4) RETURNING id`,
      [sale.name, sale.description, sale.condition, actor],
    );
    await m.query(
      `INSERT INTO product_variants(sku,price_points,available_qty,product_id,size_id,min_age_months,max_age_months,min_height_cm,max_height_cm) VALUES(gen_random_uuid()::text,$1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        price,
        sale.stock,
        product.id,
        size,
        sale.min_age_months,
        sale.max_age_months,
        sale.min_height_cm,
        sale.max_height_cm,
      ],
    );
    await m.query(
      `INSERT INTO product_images(storage_key,sort_order,product_id) SELECT storage_key,sort_order,$2 FROM sale_request_images WHERE sale_request_id=$1`,
      [sale.id, product.id],
    );
    return product.id as string;
  }
  async reserve(
    m: EntityManager,
    items: PurchaseItem[],
  ): Promise<StockSnapshot[]> {
    const resolved: StockSnapshot[] = [];
    for (const item of items) {
      const variants = await m.query(
        `SELECT v.id,v.product_id AS "productId",p.name,s.label AS "sizeLabel",v.price_points AS "pricePoints" FROM product_variants v JOIN products p ON p.id=v.product_id JOIN sizes s ON s.id=v.size_id WHERE p.id=$1 AND ($2::uuid IS NULL OR v.id=$2) AND p.status='ACTIVE' AND p."deletedAt" IS NULL AND s.is_active ORDER BY v.id`,
        [item.productId, item.variantId ?? null],
      );
      if (!variants.length)
        throw new NotFoundException("Product variant not available");
      if (variants.length !== 1)
        throw new BadRequestException(
          "Choose a variantId for a product with several sizes",
        );
      resolved.push({ ...variants[0], quantity: item.quantity });
    }
    if (new Set(resolved.map((v) => v.id)).size !== resolved.length)
      throw new BadRequestException("Duplicate variant");
    resolved.sort((a, b) => a.id.localeCompare(b.id));
    for (const item of resolved) {
      // The variant lock also serializes a rental of the same physical stock.
      const [fresh] = await m.query(
        `SELECT v.available_qty,v.price_points,p.status FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p."deletedAt" IS NULL FOR UPDATE OF v`,
        [item.id],
      );
      if (
        !fresh ||
        fresh.status !== "ACTIVE" ||
        fresh.available_qty < item.quantity
      )
        throw new ConflictException("Stock is no longer available");
      item.pricePoints = fresh.price_points;
      await this.inventory.sellLinkedUnits(m, item.id, item.quantity);
      await m.query(
        `UPDATE product_variants SET available_qty=available_qty-$2 WHERE id=$1`,
        [item.id, item.quantity],
      );
    }
    return resolved;
  }
}
