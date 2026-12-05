import { updateReturning } from "../../common/update-returning.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { discountedPoints, points } from "../../common/decimal.js";
import { paginated } from "../../common/dto/list-query.dto.js";
import type { BundleInputDto, BundleQueryDto } from "./sale-bundles.dto.js";
const selection = `b.id,b.name,b.price,b.discount,b.height,b.size_id AS "ageId",b.audience,b.image,b.ends_at AS "endsAt",b.active,
 '/media/' || b.image_storage_key AS "imageUrl",
 (b.price*(100-b.discount)*0.01)::text AS "finalPrice",
 (b.active AND b.ends_at>now() AND s.is_active AND (SELECT count(*) FROM sale_bundle_items i WHERE i.bundle_id=b.id) BETWEEN 3 AND 4 AND NOT EXISTS(SELECT 1 FROM sale_bundle_items i JOIN product_variants v ON v.id=i.variant_id JOIN products p ON p.id=v.product_id WHERE i.bundle_id=b.id AND (v.available_qty<1 OR p.status<>'ACTIVE' OR p."deletedAt" IS NOT NULL))) AS available,
 ARRAY(SELECT i.variant_id FROM sale_bundle_items i WHERE i.bundle_id=b.id ORDER BY i.variant_id) AS "variantIds",
 ARRAY(SELECT v.product_id FROM sale_bundle_items i JOIN product_variants v ON v.id=i.variant_id WHERE i.bundle_id=b.id ORDER BY i.variant_id) AS "productIds"`;
@Injectable()
export class SaleBundlesService {
  constructor(private readonly db: DataSource) {}
  async list(q: BundleQueryDto, onlyAvailable = false) {
    const filter = `($1::text IS NULL OR b.name ILIKE $1) AND ($2::uuid IS NULL OR b.size_id=$2) AND ($3::text IS NULL OR b.audience=$3)`;
    const args = [q.q ? `%${q.q}%` : null, q.ageId ?? null, q.audience ?? null];
    const from = `SELECT ${selection} FROM sale_bundles b JOIN sizes s ON s.id=b.size_id WHERE ${filter}`;
    const rows = await this.db.query(
      `SELECT * FROM (${from}) t WHERE ($4::boolean=false OR available) ORDER BY "endsAt",id LIMIT $5 OFFSET $6`,
      [...args, onlyAvailable, q.size, (q.page - 1) * q.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM (${from}) t WHERE ($4::boolean=false OR available)`,
      [...args, onlyAvailable],
    );
    return paginated(
      rows.map((b: { price: string; discount: number }) => ({
        ...b,
        finalPrice: discountedPoints(b.price, b.discount),
      })),
      total,
      q.page,
      q.size,
    );
  }
  async detail(id: string, m: EntityManager = this.db.manager) {
    const [bundle] = await m.query(
      `SELECT ${selection} FROM sale_bundles b JOIN sizes s ON s.id=b.size_id WHERE b.id=$1`,
      [id],
    );
    if (!bundle) throw new NotFoundException("Sale bundle not found");
    return {
      ...bundle,
      finalPrice: discountedPoints(bundle.price, bundle.discount),
    };
  }
  async options() {
    const ages = await this.db.query(
      `SELECT id,label AS name,min_age_months AS min,max_age_months AS max FROM sizes WHERE is_active ORDER BY size_rank`,
    );
    const products = await this.db.query(
      `SELECT p.id,p.name,v.id AS "variantId",v.price_points AS price,v.available_qty AS "availableStock",v.size_id AS "ageId",v.min_height_cm AS "minHeight",v.max_height_cm AS "maxHeight" FROM products p JOIN product_variants v ON v.product_id=p.id WHERE p.status='ACTIVE' AND p."deletedAt" IS NULL AND v.available_qty>0 ORDER BY p.name,v.id LIMIT 1000`,
    );
    return { ages, products };
  }
  async save(d: BundleInputDto, id?: string, preserveExpiry?: Date) {
    const result = await this.db.transaction(async (m) => {
      const [size] = await m.query(
        `SELECT * FROM sizes WHERE id=$1 AND is_active`,
        [d.ageId],
      );
      if (!size) throw new BadRequestException("Choose an active size");
      const selected = [];
      for (const product of d.productIds) {
        const variants = await m.query(
          `SELECT v.* FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.id=$1 AND ($2::uuid[] IS NULL OR v.id=ANY($2::uuid[])) AND p."deletedAt" IS NULL AND ($3::boolean OR (p.status='ACTIVE' AND v.available_qty>0))`,
          [product, d.variantIds ?? null, Boolean(id)],
        );
        if (variants.length !== 1)
          throw new BadRequestException(
            "Each product must select exactly one available variant",
          );
        const v = variants[0];
        if (
          v.size_id !== d.ageId ||
          (v.min_height_cm !== null && d.height < v.min_height_cm) ||
          (v.max_height_cm !== null && d.height > v.max_height_cm)
        )
          throw new BadRequestException(
            "Bundle items must fit its size and height",
          );
        selected.push(v.id);
      }
      if (d.variantIds && selected.length !== d.variantIds.length)
        throw new BadRequestException(
          "Variant selection does not match bundle products",
        );
      const args = [
        d.name.trim(),
        points(d.price),
        d.discount,
        d.height,
        d.ageId,
        d.audience,
        d.image ?? null,
        d.hours,
        d.active ?? true,
      ];
      let bundle;
      if (id) {
        [bundle] = await updateReturning(
          m,
          `UPDATE sale_bundles SET name=$1,price=$2,discount=$3,height=$4,size_id=$5,audience=$6,image=$7,ends_at=COALESCE($11::timestamptz,now()+$8::int*interval '1 hour'),active=$9 WHERE id=$10 RETURNING id`,
          [...args, id, preserveExpiry ?? null],
        );
        if (!bundle) throw new NotFoundException("Bundle not found");
        await m.query(`DELETE FROM sale_bundle_items WHERE bundle_id=$1`, [id]);
      } else
        [bundle] = await m.query(
          `INSERT INTO sale_bundles(name,price,discount,height,size_id,audience,image,ends_at,active) VALUES($1,$2,$3,$4,$5,$6,$7,now()+$8::int*interval '1 hour',$9) RETURNING id`,
          args,
        );
      await m.query(
        `INSERT INTO sale_bundle_items(bundle_id,variant_id) SELECT $1,unnest($2::uuid[])`,
        [bundle.id, selected],
      );
      return bundle.id as string;
    });
    return this.detail(result);
  }
  async purchaseSnapshot(m: EntityManager, id: string) {
    await m.query(`SELECT id FROM sale_bundles WHERE id=$1 FOR UPDATE`, [id]);
    const b = await this.detail(id, m);
    if (!b.available)
      throw new ConflictException("Bundle is no longer available");
    const rows = await m.query(
      `SELECT v.product_id AS "productId",v.id AS "variantId",1 AS quantity FROM sale_bundle_items i JOIN product_variants v ON v.id=i.variant_id WHERE i.bundle_id=$1 ORDER BY v.id`,
      [id],
    );
    return {
      id: b.id as string,
      name: b.name as string,
      total: discountedPoints(b.price, b.discount),
      items: rows,
    };
  }
}
