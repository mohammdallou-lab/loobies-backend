import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { SubscriptionEntity } from "./subscription.entity.js";
import { SubscriptionCycleStatus } from "../enum/SubscriptionCycleStatus.enum.js";

@Index(
  "UQ_subscription_cycles_subscription_period_start",
  ["subscription", "periodStart"],
  { unique: true },
)
@Check(
  "CHK_subscription_cycles_charged_points_positive",
  '"charged_points" > 0',
)
@Check("CHK_subscription_cycles_period_valid", '"period_start" < "period_end"')
@Entity({ name: "subscription_cycles" })
export class SubscriptionCycleEntity extends IdEntity {
  @Column({ name: "idempotency_key", type: "uuid", nullable: true })
  idempotencyKey!: string | null;
  @Column({ name: "request_hash", type: "text", nullable: true }) requestHash!:
    string | null;
  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;
  @Column({ name: "period_months", type: "integer", default: 1 })
  periodMonths!: number;
  @Column({ name: "item_count", type: "integer", default: 1 })
  itemCount!: number;
  @Column({ name: "exchange_limit", type: "integer", default: 1 })
  exchangeLimit!: number;
  @Column({ name: "exchange_fee_points", type: "numeric", default: 0 })
  exchangeFeePoints!: string;
  @Column({
    name: "allowed_size_ids",
    type: "uuid",
    array: true,
    default: () => "'{}'",
  })
  allowedSizeIds!: string[];

  @Column({ name: "period_start", type: "date", nullable: true })
  periodStart!: string | null;

  @Column({ name: "period_end", type: "date", nullable: true })
  periodEnd!: string | null;

  @Column({ name: "charged_points", type: "numeric", nullable: false })
  chargedPoints!: string;

  @Column({ type: "enum", enum: SubscriptionCycleStatus, nullable: false })
  status!: SubscriptionCycleStatus;

  @ManyToOne("SubscriptionEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "subscription_id" })
  subscription!: Relation<SubscriptionEntity>;

  // Unique subscription + period_start enforces a unique cycle start date inside each subscription.
}
