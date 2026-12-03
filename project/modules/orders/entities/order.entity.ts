import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  Index,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";
import { UserEntity } from "../../users/entities/user.entity.js";
import { OrderQuoteEntity } from "../../checkout/entities/order-quote.entity.js";
import { PickupLocationEntity } from "../../pickup-locations/entities/pickup-location.entity.js";
import { OrderStatus } from "../enums/OrderStatus.enum.js";
import type { SaleBundleEntity } from "../../boxes/entities/sale-bundle.entity.js";

@Check("CHK_orders_total_points_non_negative", '"total_points" >= 0')
@Entity({ name: "orders" })
@Index("orders_user_key", ["user", "idempotencyKey"], { unique: true })
export class OrderEntity extends IdEntity {
  @Column({ name: "request_hash", type: "text", nullable: true }) requestHash!:
    string | null;
  @ManyToOne("SaleBundleEntity", { nullable: true })
  @JoinColumn({ name: "bundle_id" })
  bundle!: Relation<SaleBundleEntity> | null;
  @Column({ name: "bundle_id", type: "uuid", nullable: true }) bundleId!:
    string | null;
  @Column({ name: "bundle_name_snapshot", type: "text", nullable: true })
  bundleNameSnapshot!: string | null;
  @Column({ name: "bundle_price_snapshot", type: "numeric", nullable: true })
  bundlePriceSnapshot!: string | null;
  @Column({ name: "idempotency_key", type: "uuid", nullable: false })
  idempotencyKey!: string;

  @Column({ name: "pickup_address_snapshot", type: "text", nullable: false })
  pickupAddressSnapshot!: string;

  @Column({
    type: "enum",
    enum: OrderStatus,
    default: OrderStatus.PENDING,
    nullable: false,
  })
  status!: OrderStatus;

  @Column({ name: "total_points", type: "numeric", nullable: false })
  totalPoints!: string;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @Column({ name: "ready_at", type: TimesTamptz, nullable: true })
  readyAt!: Date | null;

  @Column({ name: "picked_up_at", type: TimesTamptz, nullable: true })
  pickedUpAt!: Date | null;

  @ManyToOne("UserEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<UserEntity>;

  @OneToOne("OrderQuoteEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "quote_id" })
  quote!: Relation<OrderQuoteEntity> | null;

  @ManyToOne("PickupLocationEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "pickup_location_id" })
  pickupLocation!: Relation<PickupLocationEntity> | null;

  @ManyToOne("UserEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "picked_up_by" })
  pickedUpBy!: Relation<UserEntity> | null;
}
