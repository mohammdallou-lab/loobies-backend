import { BadRequestException, Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { comparePoints } from "../../common/decimal.js";
import { paginated } from "../../common/dto/list-query.dto.js";
import { LOW_STOCK_THRESHOLD } from "../../common/Const/PRODUCT_LOW_STOCK_THRESHOLD.js";
import type {
  CatalogSort,
  OfferFiltersDto,
  StorefrontCatalogQueryDto,
} from "./dto/storefront-catalog.dto.js";

const filters = `filters AS (
  SELECT $1::text AS search, $2::text AS condition, $3::text AS availability,
    $4::uuid AS size_id, $5::int AS age_from, $6::int AS age_to,
    $7::int AS height_from, $8::int AS height_to, $9::numeric AS price_from,
    $10::numeric AS price_to, $11::timestamptz AS date_from,
    $12::timestamptz AS date_to, $13::int AS months, $14::int AS low_stock,
    $15::uuid AS model_id
)`;

const matches = `
  (f.search IS NULL OR c.name ILIKE f.search OR c.description ILIKE f.search)
  AND (f.condition IS NULL OR c.condition=f.condition)
  AND (f.size_id IS NULL OR c.size_id=f.size_id)
  AND (f.age_from IS NULL OR c.max_age IS NULL OR c.max_age>=f.age_from)
  AND (f.age_to IS NULL OR c.min_age IS NULL OR c.min_age<=f.age_to)
  AND (f.height_from IS NULL OR c.max_height IS NULL OR c.max_height>=f.height_from)
  AND (f.height_to IS NULL OR c.min_height IS NULL OR c.min_height<=f.height_to)
  AND (f.price_from IS NULL OR c.price>=f.price_from)
  AND (f.price_to IS NULL OR c.price<=f.price_to)
  AND (f.date_from IS NULL OR c.created_at>=f.date_from)
  AND (f.date_to IS NULL OR c.created_at<=f.date_to)
  AND (f.availability IS NULL
    OR (f.availability='in' AND c.stock>0)
    OR (f.availability='low' AND c.stock BETWEEN 1 AND f.low_stock)
    OR (f.availability='out' AND c.stock=0))`;

// Rental checkout allocates by model and size. Combine that offer with a sale
// product only when all units in the same allocation pool map to that product.
const rentalOffers = `
  rental_sizes AS (
    SELECT g.id AS model_id,g.name AS model_name,g.description AS model_description,g.image_storage_key,
      u.size_id,s.label AS size_label,s.min_age_months AS min_age,s.max_age_months AS max_age,
      s.min_height_cm AS min_height,s.max_height_cm AS max_height,
      min(u.created_at) AS created_at,
      CASE WHEN count(*)=count(p.id) AND count(DISTINCT p.id)=1
        THEN min(p.id::text)::uuid END AS product_id,
      CASE WHEN bool_and(u.condition_status='NEW') THEN 'new' ELSE 'used' END AS unit_condition,
      count(*) FILTER(WHERE u.sold_at IS NULL AND u.condition_status IN ('NEW','GOOD')
        AND NOT EXISTS (SELECT 1 FROM garment_allocations a
          WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')))::int AS stock
    FROM garment_models g
    JOIN garment_units u ON u.garment_model_id=g.id
    JOIN sizes s ON s.id=u.size_id AND s.is_active
    LEFT JOIN product_variants v ON v.id=u.product_variant_id
    LEFT JOIN products p ON p.id=v.product_id AND p.status='ACTIVE' AND p."deletedAt" IS NULL
    WHERE g.status='ACTIVE'
    GROUP BY g.id,u.size_id,s.id
  ),
  rental_candidates AS (
    SELECT r.*,o.id AS option_id,o.months,o.price_points AS price,o.conversion_price_points,
      COALESCE(p.name,r.model_name) AS name,
      COALESCE(p.description,r.model_description) AS description,
      COALESCE(lower(p.condition::text),r.unit_condition) AS condition
    FROM rental_sizes r
    JOIN rental_price_options o ON o.garment_model_id=r.model_id AND o.active
    LEFT JOIN products p ON p.id=r.product_id
  ),
  matched_rentals AS (
    SELECT c.model_id,c.product_id,c.size_id,c.size_label,c.model_name,c.model_description,
      c.unit_condition,c.stock,c.created_at,c.image_storage_key,min(c.price) AS price,
      jsonb_agg(jsonb_build_object('id',c.option_id,'months',c.months,
        'pricePoints',c.price::text,'conversionPricePoints',c.conversion_price_points::text)
        ORDER BY c.months,c.option_id) AS options
    FROM rental_candidates c CROSS JOIN filters f
    WHERE ${matches} AND (f.months IS NULL OR c.months=f.months)
      AND (f.model_id IS NULL OR c.model_id=f.model_id)
    GROUP BY c.model_id,c.product_id,c.size_id,c.size_label,c.model_name,
      c.model_description,c.unit_condition,c.stock,c.created_at,c.image_storage_key
  )`;

const saleOffers = `
  sale_candidates AS (
    SELECT p.id AS product_id,p.name,p.description,lower(p.condition::text) AS condition,
      p."createdAt" AS created_at,v.id AS variant_id,v.size_id,s.label AS size_label,
      v.min_age_months AS min_age,v.max_age_months AS max_age,
      v.min_height_cm AS min_height,v.max_height_cm AS max_height,
      v.price_points AS price,v.available_qty AS stock
    FROM products p
    JOIN product_variants v ON v.product_id=p.id
    JOIN sizes s ON s.id=v.size_id AND s.is_active
    WHERE p.status='ACTIVE' AND p."deletedAt" IS NULL
  ),
  sale_cards AS (
    SELECT c.product_id,min(c.price) AS price,sum(c.stock)::int AS stock,
      jsonb_agg(jsonb_build_object('id',c.variant_id,'sizeId',c.size_id,
        'sizeLabel',c.size_label,'pricePoints',c.price::text,'availableQty',c.stock)
        ORDER BY c.price,c.variant_id) AS variants
    FROM sale_candidates c CROSS JOIN filters f
    WHERE ${matches} AND f.months IS NULL AND f.model_id IS NULL
    GROUP BY c.product_id
  )`;

const sorts: Record<CatalogSort, string> = {
  "date-asc": "created_at ASC",
  "date-desc": "created_at DESC",
  "price-asc": "price ASC",
  "price-desc": "price DESC",
  "stock-asc": "stock ASC",
  "stock-desc": "stock DESC",
};

function filterValues(q: OfferFiltersDto) {
  if (
    (q.ageFrom !== undefined && q.ageTo !== undefined && q.ageFrom > q.ageTo) ||
    (q.heightFrom !== undefined &&
      q.heightTo !== undefined &&
      q.heightFrom > q.heightTo) ||
    (q.priceFrom !== undefined &&
      q.priceTo !== undefined &&
      comparePoints(q.priceFrom, q.priceTo) > 0) ||
    (q.dateFrom && q.dateTo && new Date(q.dateFrom) > new Date(q.dateTo))
  )
    throw new BadRequestException("Invalid catalog filter range");
  return [
    q.q?.trim() ? `%${q.q.trim()}%` : null,
    q.condition ?? null,
    q.availability ?? null,
    q.sizeId ?? null,
    q.ageFrom ?? null,
    q.ageTo ?? null,
    q.heightFrom ?? null,
    q.heightTo ?? null,
    q.priceFrom ?? null,
    q.priceTo ?? null,
    q.dateFrom ?? null,
    q.dateTo ?? null,
    q.months ?? null,
    LOW_STOCK_THRESHOLD,
    q.garmentModelId ?? null,
  ];
}

@Injectable()
export class StorefrontCatalogService {
  constructor(private readonly db: DataSource) {}

  rentalCatalog(q: OfferFiltersDto) {
    const sort = q.sort ? sorts[q.sort] : "model_name ASC";
    return this.db.query(
      `WITH ${filters}, ${rentalOffers}
       SELECT model_id AS id,model_name AS name,size_id AS "sizeId",'/media/' || image_storage_key AS "imageUrl",
         size_label AS "sizeLabel",stock AS "availableStock",options
       FROM matched_rentals ORDER BY ${sort},model_id,size_id LIMIT 1000`,
      filterValues(q),
    );
  }

  async list(q: StorefrontCatalogQueryDto) {
    const sort = sorts[q.sort ?? "date-desc"];
    const [{ total, rows }] = await this.db.query(
      `WITH ${filters}, ${rentalOffers}, ${saleOffers},
       rental_cards AS (
         SELECT product_id,COALESCE(product_id,model_id) AS id,
           min(model_name) AS name,min(model_description) AS description,
           CASE WHEN bool_and(unit_condition='new') THEN 'new' ELSE 'used' END AS condition,
           min(created_at) AS created_at,min(price) AS price,sum(stock)::int AS stock,
           to_jsonb(array_agg(DISTINCT image_storage_key ORDER BY image_storage_key)
             FILTER (WHERE image_storage_key IS NOT NULL)) AS cover_images,
           jsonb_agg(jsonb_build_object('garmentModelId',model_id,'sizeId',size_id,
             'imageUrl','/media/' || image_storage_key,
             'sizeLabel',size_label,'availableStock',stock,'options',options)
             ORDER BY price,model_id,size_id) AS rentals
         FROM matched_rentals GROUP BY product_id,COALESCE(product_id,model_id)
       ),
       cards AS (
         SELECT COALESCE(s.product_id,r.id) AS id,p.id AS "productId",
           COALESCE(p.name,r.name) AS name,COALESCE(p.description,r.description) AS description,
           COALESCE(lower(p.condition::text),r.condition) AS condition,
           CASE WHEN s.product_id IS NOT NULL AND r.id IS NOT NULL THEN 'both'
             WHEN s.product_id IS NOT NULL THEN 'sale' ELSE 'rental' END AS "offerType",
           (s.product_id IS NOT NULL) AS "isForSale",(r.id IS NOT NULL) AS "isForRent",
           s.price::text AS "salePriceFrom",r.price::text AS "rentalPriceFrom",
           COALESCE(s.stock,0) AS "saleStock",COALESCE(r.stock,0) AS "rentalStock",
           COALESCE(s.variants,'[]'::jsonb) AS "saleVariants",COALESCE(r.rentals,'[]'::jsonb) AS rentals,
           COALESCE(r.cover_images,'[]'::jsonb) AS cover_images,
           CASE $16 WHEN 'rental' THEN r.created_at ELSE COALESCE(p."createdAt",r.created_at) END AS created_at,
           CASE $16 WHEN 'sale' THEN s.price WHEN 'rental' THEN r.price ELSE LEAST(s.price,r.price) END AS price,
           CASE $16 WHEN 'sale' THEN s.stock WHEN 'rental' THEN r.stock ELSE GREATEST(s.stock,r.stock) END AS stock
         FROM sale_cards s FULL JOIN rental_cards r ON r.product_id=s.product_id
         LEFT JOIN products p ON p.id=COALESCE(s.product_id,r.product_id)
         WHERE $16='all' OR ($16='sale' AND s.product_id IS NOT NULL) OR ($16='rental' AND r.id IS NOT NULL)
       ),
       page AS (
         SELECT c.*,CASE $16 WHEN 'rental' THEN c.cover_images || p.images
           WHEN 'sale' THEN p.images ELSE p.images || c.cover_images END AS images
         FROM cards c CROSS JOIN LATERAL (
           SELECT COALESCE(jsonb_agg(i.storage_key ORDER BY i.sort_order,i.id),'[]'::jsonb) AS images
           FROM product_images i WHERE i.product_id=c."productId"
         ) p ORDER BY ${sort},id LIMIT $17 OFFSET $18
       )
       SELECT (SELECT count(*)::int FROM cards) AS total,
         COALESCE(jsonb_agg(to_jsonb(page)-'created_at'-'price'-'stock'-'cover_images' ORDER BY ${sort},id),'[]'::jsonb) AS rows
       FROM page`,
      [...filterValues(q), q.mode, q.size, (q.page - 1) * q.size],
    );
    return paginated(rows, total, q.page, q.size);
  }
}
