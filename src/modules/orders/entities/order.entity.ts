import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";
import { UserEntity } from "../../users/entities/user.entity.js";
import { OrderQuoteEntity } from "../../checkout/entities/order-quote.entity.js";
import { PickupLocationEntity } from "../../pickup-locations/entities/pickup-location.entity.js";
import { OrderStatus } from "../enums/OrderStatus.enum.js";

@Check("CHK_orders_total_points_non_negative", '"total_points" >= 0')
@Entity({ name: "orders" })
export class OrderEntity extends IdEntity {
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

  @Column({ name: "total_points", type: "bigint", nullable: false })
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

  @ManyToOne("PickupLocationEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "pickup_location_id" })
  pickupLocation!: Relation<PickupLocationEntity>;

  @ManyToOne("UserEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "picked_up_by" })
  pickedUpBy!: Relation<UserEntity> | null;
}
