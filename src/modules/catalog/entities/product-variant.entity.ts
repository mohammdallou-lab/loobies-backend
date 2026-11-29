import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { ProductEntity } from "./product.entity.js";
import { SizeEntity } from "../../sizes/entities/size.entity.js";

@Check("CHK_product_variants_price_points_positive", '"price_points" > 0')
@Check(
  "CHK_product_variants_available_qty_non_negative",
  '"available_qty" >= 0',
)
@Index("IDX_product_variants_product_id", ["product"])
@Entity({ name: "product_variants" })
export class ProductVariantEntity extends IdEntity {
  @Column({ type: "text", unique: true, nullable: false })
  sku!: string;
  @Column({ name: "price_points", type: "integer", nullable: false })
  pricePoints!: number;

  @Column({ name: "available_qty", type: "integer", nullable: false })
  availableQty!: number;

  @Column({ name: "min_age_months", type: "integer", nullable: true })
  minAgeMonths!: number | null;

  @Column({ name: "max_age_months", type: "integer", nullable: true })
  maxAgeMonths!: number | null;

  @Column({ name: "min_height_cm", type: "smallint", nullable: true })
  minHeightCm!: number | null;

  @Column({ name: "max_height_cm", type: "smallint", nullable: true })
  maxHeightCm!: number | null;

  @ManyToOne("ProductEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "product_id" })
  product!: Relation<ProductEntity>;

  @ManyToOne("SizeEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "size_id" })
  size!: Relation<SizeEntity>;

  // ERD explicitly requires positive price_points and non-negative available_qty.
}
