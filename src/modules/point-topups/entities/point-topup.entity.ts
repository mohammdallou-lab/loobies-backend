import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  Index,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";
import { UserEntity } from "../../users/entities/user.entity.js";
import { PointTopupStatus } from "../enum/PointTopupStatus.enum.js";
@Check(
  "CHK_point_topups_provider_not_empty",
  'length(trim("payment_provider")) > 0',
)
@Check(
  "CHK_point_topups_reference_not_empty",
  'length(trim("payment_reference")) > 0',
)
@Check("CHK_point_topups_amount_positive", '"amount_syp" > 0')
@Check(
  "CHK_point_topups_credited_points_positive",
  '"credited_points" IS NULL OR "credited_points" > 0',
)
@Entity({ name: "point_topups" })
@Index("topup_approved_reference", { synchronize: false })
export class PointTopupEntity extends IdEntity {
  @Column({ name: "proof_key", type: "text", nullable: true }) proofKey!:
    string | null;
  @Column({
    name: "receiving_account",
    type: "text",
    default: "loobie-shamcash",
  })
  receivingAccount!: string;
  @Column({ name: "payment_provider", type: "text", nullable: false })
  paymentProvider!: string;

  @Column({ name: "payment_reference", type: "text", nullable: false })
  paymentReference!: string;

  @Column({
    name: "amount_syp",
    type: "numeric",
    nullable: false,
  })
  amountSyp!: string;

  @Column({ type: "enum", enum: PointTopupStatus, nullable: false })
  status!: PointTopupStatus;

  @Column({ name: "credited_points", type: "numeric", nullable: true })
  creditedPoints!: string | null;

  @Column({ name: "reviewed_at", type: TimesTamptz, nullable: true })
  reviewedAt!: Date | null;

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason!: string | null;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne("UserEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<UserEntity>;

  @ManyToOne("UserEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "reviewed_by" })
  reviewedBy!: Relation<UserEntity> | null;

  // Approval idempotency for a provider/reference pair must be enforced transactionally;
  // the ERD does not mark the pair as a unique key, so no unverified schema constraint is added here.
}
