import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";
import { ChildEntity } from "../../children/entities/child.entity.js";
import { PlanEntity } from "./plan.entity.js";
import { SizeEntity } from "../../sizes/entities/size.entity.js";
import { SubscriptionStatus } from "../enum/SubscriptionStatus.enum.js";

@Index("UQ_subscriptions_one_open_per_child", ["child"], {
  unique: true,
  where: '"closed_at" IS NULL',
})
@Index("UQ_subscriptions_child_idempotency", ["child", "idempotencyKey"], {
  unique: true,
})
@Check(
  "CHK_subscriptions_closed_at_consistency",
  `(status IN ('CLOSED', 'CANCELLED') AND closed_at IS NOT NULL)
   OR
   (status NOT IN ('CLOSED', 'CANCELLED') AND closed_at IS NULL)`,
)
@Entity({ name: "subscriptions" })
export class SubscriptionEntity extends IdEntity {
  @Column({ name: "request_hash", type: "text", nullable: true }) requestHash!:
    string | null;

  @Column({ name: "idempotency_key", type: "uuid", nullable: false })
  idempotencyKey!: string;

  @Column({ type: "enum", enum: SubscriptionStatus, nullable: false })
  status!: SubscriptionStatus;

  @Column({ name: "started_at", type: TimesTamptz, nullable: false })
  startedAt!: Date;

  @Column({ name: "closed_at", type: TimesTamptz, nullable: true })
  closedAt!: Date | null;

  @ManyToOne("ChildEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "child_id" })
  child!: Relation<ChildEntity>;

  @ManyToOne("PlanEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "plan_id" })
  plan!: Relation<PlanEntity>;

  @ManyToOne("SizeEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "requested_size_id" })
  requestedSize!: Relation<SizeEntity>;

  // Partial unique index enforces one open subscription per child using closed_at IS NULL as the lifecycle marker in the ERD.
}
