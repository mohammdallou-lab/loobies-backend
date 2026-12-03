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
import { BoxEntity } from "../../boxes/entities/box.entity.js";
import { SizeEntity } from "../../sizes/entities/size.entity.js";
import { ExchangeStatus } from "../enum/ExchangeStatus.enum.js";

@Check(
  "CHK_exchanges_completed_at_consistency",
  `(
    ("status" = 'COMPLETED' AND "completed_at" IS NOT NULL)
    OR
    ("status" <> 'COMPLETED' AND "completed_at" IS NULL)
  )`,
)
@Entity({ name: "exchanges" })
export class ExchangeEntity extends IdEntity {
  @Column({ name: "fee_points", type: "numeric", default: 0 })
  feePoints!: string;

  @Column({
    type: "enum",
    enum: ExchangeStatus,
    default: ExchangeStatus.REQUESTED,
    nullable: false,
  })
  status!: ExchangeStatus;

  @CreateDateColumn({ name: "requested_at", type: TimesTamptz })
  requestedAt!: Date;

  @Column({ name: "completed_at", type: TimesTamptz, nullable: true })
  completedAt!: Date | null;

  @ManyToOne("BoxEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "old_box_id" })
  oldBox!: Relation<BoxEntity>;

  @OneToOne("BoxEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "replacement_box_id" })
  replacementBox!: Relation<BoxEntity> | null;

  @ManyToOne("SizeEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "requested_size_id" })
  requestedSize!: Relation<SizeEntity>;
}
