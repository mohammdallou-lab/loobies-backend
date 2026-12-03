import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { UserEntity } from '../../users/entities/user.entity.js';
import { SizeEntity } from '../../sizes/entities/size.entity.js';
import { TradeInCondition } from '../enum/TradeInCondition.enum.js';
import { TradeInStatus } from '../enum/TradeInStatus.js';
@Check('CHK_trade_ins_description_not_empty', 'length(trim("description")) > 0')
@Check(
  'CHK_trade_ins_awarded_points_non_negative',
  '"awarded_points" IS NULL OR "awarded_points" >= 0',
)
@Entity({ name: 'trade_ins' })
export class TradeInEntity extends IdEntity {
  @Column({ type: 'text', nullable: false })
  description!: string;

  @Column({ type: 'enum', enum: TradeInCondition, nullable: false })
  condition!: TradeInCondition;

  @Column({ type: 'enum', enum: TradeInStatus, nullable: false })
  status!: TradeInStatus;

  @Column({ name: 'received_at', type: TimesTamptz, nullable: true })
  receivedAt!: Date | null;

  @Column({ name: 'awarded_points', type: 'numeric', nullable: true })
  awardedPoints!: string | null;

  @Column({ name: 'reviewed_at', type: TimesTamptz, nullable: true })
  reviewedAt!: Date | null;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason!: string | null;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne('UserEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<UserEntity>;

  @ManyToOne('SizeEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'size_id' })
  size!: Relation<SizeEntity>;

  @ManyToOne('UserEntity', { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewed_by' })
  reviewedBy!: Relation<UserEntity> | null;
}
