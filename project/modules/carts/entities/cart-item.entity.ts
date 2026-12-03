import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import type { Relation } from "typeorm";
import { CartEntity } from "./cart.entity.js";
import { ProductVariantEntity } from "../../catalog/entities/product-variant.entity.js";

@Entity({ name: "cart_items" })
export class CartItemEntity {
  @PrimaryColumn({ name: "cart_id", type: "uuid" })
  cartId!: string;

  @PrimaryColumn({ name: "product_variant_id", type: "uuid" })
  productVariantId!: string;

  @Column({ type: "integer", nullable: false })
  quantity!: number;

  @ManyToOne("CartEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "cart_id" })
  cart!: Relation<CartEntity>;

  @ManyToOne("ProductVariantEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "product_variant_id" })
  productVariant!: Relation<ProductVariantEntity>;

  // Composite PK is preserved; no synthetic id. FK scalar PK properties intentionally map to the same JoinColumn names.
}
