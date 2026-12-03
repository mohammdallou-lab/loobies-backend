import { Entity, PrimaryColumn, ManyToOne, JoinColumn } from "typeorm";
import type { Relation } from "typeorm";
import type { SaleBundleEntity } from "./sale-bundle.entity.js";
import type { ProductVariantEntity } from "../../catalog/entities/product-variant.entity.js";
@Entity("sale_bundle_items")
export class SaleBundleItemEntity {
  @PrimaryColumn({ name: "bundle_id", type: "uuid" }) bundleId!: string;
  @PrimaryColumn({ name: "variant_id", type: "uuid" }) variantId!: string;
  @ManyToOne("SaleBundleEntity", { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "bundle_id" })
  bundle!: Relation<SaleBundleEntity>;
  @ManyToOne("ProductVariantEntity", { nullable: false })
  @JoinColumn({ name: "variant_id" })
  variant!: Relation<ProductVariantEntity>;
}
