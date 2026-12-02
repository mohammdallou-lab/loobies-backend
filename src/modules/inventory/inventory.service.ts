import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import type { RentalUnitDto, RentalModelDto } from "./dto/rental-assets.dto.js";
@Injectable()
export class InventoryService {
  constructor(private readonly db: DataSource) {}
  models() {
    return this.db.query(
      `SELECT id,name,description,status FROM garment_models ORDER BY name,id LIMIT 1000`,
    );
  }
  units() {
    return this.db.query(
      `SELECT id,asset_code AS "assetCode",garment_model_id AS "garmentModelId",size_id AS "sizeId",product_variant_id AS "productVariantId",condition_status AS condition,sold_at AS "soldAt" FROM garment_units ORDER BY created_at DESC,id LIMIT 1000`,
    );
  }
  async createModel(d: RentalModelDto) {
    if (!d.name.trim())
      throw new BadRequestException("Model name cannot be blank");
    const [row] = await this.db.query(
      `INSERT INTO garment_models(name,description,status) VALUES($1,$2,'ACTIVE') RETURNING id,name,description,status`,
      [d.name.trim(), d.description?.trim() ?? null],
    );
    return row;
  }
  async createUnit(m: EntityManager, d: RentalUnitDto) {
    if (!d.assetCode.trim())
      throw new BadRequestException("Asset code cannot be blank");
    const [model] = await m.query(
      `SELECT id FROM garment_models WHERE id=$1 AND status='ACTIVE'`,
      [d.garmentModelId],
    );
    const [size] = await m.query(
      `SELECT id FROM sizes WHERE id=$1 AND is_active`,
      [d.sizeId],
    );
    if (!model || !size)
      throw new BadRequestException("Choose an active model and size");
    const [unit] = await m.query(
      `INSERT INTO garment_units(asset_code,condition_status,garment_model_id,size_id,product_variant_id) VALUES($1,$2,$3,$4,$5) RETURNING id`,
      [
        d.assetCode.trim(),
        d.condition ?? "GOOD",
        d.garmentModelId,
        d.sizeId,
        d.productVariantId ?? null,
      ],
    );
    return unit;
  }
  candidates(m: EntityManager, model: string, size: string) {
    return m.query(
      `SELECT u.id,u.product_variant_id AS "variantId" FROM garment_units u WHERE u.garment_model_id=$1 AND u.size_id=$2 AND u.sold_at IS NULL AND u.condition_status IN ('NEW','GOOD') AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')) ORDER BY u.product_variant_id NULLS FIRST,u.id LIMIT 100`,
      [model, size],
    );
  }
  async allocate(m: EntityManager, unit: string, rental: string) {
    const [available] = await m.query(
      `SELECT u.id FROM garment_units u WHERE id=$1 AND sold_at IS NULL AND condition_status IN ('NEW','GOOD') AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')) FOR UPDATE OF u SKIP LOCKED`,
      [unit],
    );
    if (!available) return false;
    await m.query(
      `INSERT INTO garment_allocations(garment_unit_id,rental_id,reserved_period,status) VALUES($1,$2,tstzrange(now(),NULL,'[)'),'RESERVED')`,
      [unit, rental],
    );
    return true;
  }
  async allocation(m: EntityManager, rental: string) {
    const [asset] = await m.query(
      `SELECT a.id,a.garment_unit_id AS "unitId",u.product_variant_id AS "variantId" FROM garment_allocations a JOIN garment_units u ON u.id=a.garment_unit_id WHERE a.rental_id=$1`,
      [rental],
    );
    if (!asset) throw new NotFoundException("Rental asset not found");
    return asset;
  }
  async handOver(m: EntityManager, rental: string) {
    await m.query(
      `UPDATE garment_allocations SET status='ACTIVE' WHERE rental_id=$1 AND status='RESERVED'`,
      [rental],
    );
  }
  async receive(m: EntityManager, unit: string) {
    await m.query(
      `UPDATE garment_units SET condition_status='NEEDS_CLEANING' WHERE id=$1`,
      [unit],
    );
  }
  async release(m: EntityManager, rental: string) {
    await m.query(
      `UPDATE garment_allocations SET status='RELEASED',released_at=now(),reserved_period=tstzrange(lower(reserved_period),now(),'[)') WHERE rental_id=$1 AND status IN ('ACTIVE','RESERVED')`,
      [rental],
    );
  }
  async sellRented(m: EntityManager, rental: string, unit: string) {
    await m.query(`UPDATE garment_units SET sold_at=now() WHERE id=$1`, [unit]);
    await this.release(m, rental);
  }
  async unit(m: EntityManager, id: string) {
    const [r] = await m.query(
      `SELECT id,product_variant_id AS "variantId" FROM garment_units WHERE id=$1 AND sold_at IS NULL`,
      [id],
    );
    if (!r) throw new NotFoundException("Unit not found");
    return r;
  }
  async condition(m: EntityManager, id: string, condition: string) {
    const [r] = await m.query(
      `SELECT u.id FROM garment_units u WHERE u.id=$1 AND u.sold_at IS NULL AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')) FOR UPDATE OF u`,
      [id],
    );
    if (!r)
      throw new ConflictException("Return and release the asset before care");
    await m.query(`UPDATE garment_units SET condition_status=$2 WHERE id=$1`, [
      id,
      condition,
    ]);
  }
  async sellLinkedUnits(m: EntityManager, variant: string, quantity: number) {
    const [tracked] = await m.query(
      `SELECT 1 FROM garment_units WHERE product_variant_id=$1 LIMIT 1`,
      [variant],
    );
    if (!tracked) return;
    const units = await m.query(
      `SELECT u.id FROM garment_units u WHERE product_variant_id=$1 AND sold_at IS NULL AND condition_status IN ('NEW','GOOD') AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')) ORDER BY u.id LIMIT $2 FOR UPDATE OF u SKIP LOCKED`,
      [variant, quantity],
    );
    if (units.length !== quantity)
      throw new ConflictException("Physical stock is unavailable");
    await m.query(
      `UPDATE garment_units SET sold_at=now() WHERE id=ANY($1::uuid[])`,
      [units.map((u: { id: string }) => u.id)],
    );
  }
}
