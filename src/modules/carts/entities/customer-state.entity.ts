import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from "typeorm";
@Entity("cart_lines")
export class CartLineEntity {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "cart_id", type: "uuid" }) cartId!: string;
  @Column({ type: "text" }) kind!: string;
  @Column({ type: "jsonb" }) selection!: Record<string, string>;
  @Column({ type: "text" }) fingerprint!: string;
  @Column({ type: "integer" }) quantity!: number;
}
@Entity("cart_merges")
export class CartMergeEntity {
  @PrimaryColumn({ name: "cart_id", type: "uuid" }) cartId!: string;
  @PrimaryColumn({ name: "request_key", type: "uuid" }) requestKey!: string;
  @Column({ name: "request_hash", type: "text" }) requestHash!: string;
}
@Entity("favorite_products")
export class FavoriteProductEntity {
  @PrimaryColumn({ name: "user_id", type: "uuid" }) userId!: string;
  @PrimaryColumn({ name: "product_id", type: "uuid" }) productId!: string;
  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;
}
