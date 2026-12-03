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
import { WalletEntity } from "./wallet.entity.js";
import { PointTopupEntity } from "../../point-topups/entities/point-topup.entity.js";
import { TradeInEntity } from "../../trade-ins/entities/trade-in.entity.js";
import { OrderEntity } from "../../orders/entities/order.entity.js";
import { SubscriptionCycleEntity } from "../../subscriptions/entities/subscription-cycle.entity.js";
import { KeepPurchaseEntity } from "../../boxes/entities/keep-purchase.entity.js";
import { RentalEntity } from "../../rentals/entities/rental.entity.js";
import { WalletEntryKind } from "../enum/WalletEntryKind.enum.js";
import type { SaleRequestEntity } from "../../sale-requests/entities/sale-request.entity.js";
@Check(
  "CHK_wallet_entries_kind_source",
  `(
    ("kind" = 'TOPUP' AND "point_topup_id" IS NOT NULL) OR
    ("kind" = 'TRADE_IN' AND ("trade_in_id" IS NOT NULL OR "sale_request_id" IS NOT NULL)) OR
    ("kind" = 'ORDER_PAYMENT' AND "order_id" IS NOT NULL) OR
    ("kind" = 'SUBSCRIPTION' AND "subscription_cycle_id" IS NOT NULL) OR
    ("kind" = 'KEEP_PURCHASE' AND "keep_purchase_id" IS NOT NULL) OR
    ("kind" = 'RENTAL' AND "rental_id" IS NOT NULL)
  )`,
)
@Check(
  "CHK_wallet_entries_delta_points_sign",
  `(
    ("kind" IN ('TOPUP', 'TRADE_IN') AND "delta_points" > 0) OR
    ("kind" IN (
      'ORDER_PAYMENT',
      'SUBSCRIPTION',
      'KEEP_PURCHASE',
      'RENTAL'
    ) AND "delta_points" < 0)
  )`,
)
@Check(
  "CHK_wallet_entries_exactly_one_source",
  'num_nonnulls("point_topup_id", "trade_in_id", "order_id", "subscription_cycle_id", "keep_purchase_id", "rental_id", "sale_request_id") = 1',
)
@Entity({ name: "wallet_entries" })
export class WalletEntryEntity extends IdEntity {
  @Column({ name: "event_key", type: "text", nullable: true, unique: true })
  eventKey!: string | null;
  @OneToOne("SaleRequestEntity", { nullable: true })
  @JoinColumn({ name: "sale_request_id" })
  saleRequest!: Relation<SaleRequestEntity> | null;
  @Column({ type: "enum", enum: WalletEntryKind, nullable: false })
  kind!: WalletEntryKind;

  @Column({ name: "delta_points", type: "numeric", nullable: false })
  deltaPoints!: string;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne("WalletEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "wallet_id" })
  wallet!: Relation<WalletEntity>;

  @OneToOne("PointTopupEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "point_topup_id" })
  pointTopup!: Relation<PointTopupEntity> | null;

  @OneToOne("TradeInEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "trade_in_id" })
  tradeIn!: Relation<TradeInEntity> | null;

  @ManyToOne("OrderEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_id" })
  order!: Relation<OrderEntity> | null;

  @ManyToOne("SubscriptionCycleEntity", {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "subscription_cycle_id" })
  subscriptionCycle!: Relation<SubscriptionCycleEntity> | null;

  @ManyToOne("KeepPurchaseEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "keep_purchase_id" })
  keepPurchase!: Relation<KeepPurchaseEntity> | null;

  @ManyToOne("RentalEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "rental_id" })
  rental!: Relation<RentalEntity> | null;

  // BIGINT stays string; exactly-one-source rule is enforced by PostgreSQL CHECK.
}
