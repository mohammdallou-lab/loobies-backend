import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import type { Relation } from "typeorm";
import { OrderQuoteEntity } from "./order-quote.entity.js";
import { ProductVariantEntity } from "../../catalog/entities/product-variant.entity.js";

@Entity({ name: "order_quote_items" })
export class OrderQuoteItemEntity {
  @PrimaryColumn({ name: "quote_id", type: "uuid" })
  quoteId!: string;

  @PrimaryColumn({ name: "product_variant_id", type: "uuid" })
  productVariantId!: string;

  @Column({ type: "integer", nullable: false })
  quantity!: number;

  @Column({ name: "unit_price_points", type: "numeric", nullable: false })
  unitPricePoints!: string;

  @ManyToOne("OrderQuoteEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "quote_id" })
  quote!: Relation<OrderQuoteEntity>;

  @ManyToOne("ProductVariantEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "product_variant_id" })
  productVariant!: Relation<ProductVariantEntity>;

  // Composite PK is preserved; quote line unit price is historical for the quote.
}
