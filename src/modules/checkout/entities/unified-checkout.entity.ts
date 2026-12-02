import { Entity, Column, PrimaryColumn, PrimaryGeneratedColumn } from "typeorm";
@Entity("unified_checkouts")
export class UnifiedCheckoutEntity {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "user_id", type: "uuid" }) userId!: string;
  @Column({ name: "request_key", type: "uuid" }) requestKey!: string;
  @Column({ name: "request_hash", type: "text" }) requestHash!: string;
  @Column({ name: "total_points", type: "numeric" }) totalPoints!: string;
  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;
}
@Entity("checkout_results")
export class CheckoutResultEntity {
  @PrimaryColumn({ name: "checkout_id", type: "uuid" }) checkoutId!: string;
  @PrimaryColumn({ type: "integer" }) ordinal!: number;
  @Column({ name: "charged_points", type: "numeric" }) chargedPoints!: string;
  @Column({ name: "order_id", type: "uuid", nullable: true }) orderId!:
    string | null;
  @Column({ name: "rental_id", type: "uuid", nullable: true }) rentalId!:
    string | null;
  @Column({ name: "subscription_id", type: "uuid", nullable: true })
  subscriptionId!: string | null;
}
