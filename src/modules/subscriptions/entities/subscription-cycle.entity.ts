import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { SubscriptionEntity } from './subscription.entity.js';
import { SubscriptionCycleStatus } from '../enum/SubscriptionCycleStatus.enum.js';

@Index(
  'UQ_subscription_cycles_subscription_period_start',
  ['subscription', 'periodStart'],
  { unique: true },
)
@Check(
  'CHK_subscription_cycles_charged_points_positive',
  '"charged_points" > 0',
)
@Check('CHK_subscription_cycles_period_valid', '"period_start" < "period_end"')
@Entity({ name: 'subscription_cycles' })
export class SubscriptionCycleEntity extends IdEntity {
  @Column({ name: 'period_start', type: 'date', nullable: false })
  periodStart!: string;

  @Column({ name: 'period_end', type: 'date', nullable: false })
  periodEnd!: string;

  @Column({ name: 'charged_points', type: 'numeric', nullable: false })
  chargedPoints!: string;

  @Column({ type: 'enum', enum: SubscriptionCycleStatus, nullable: false })
  status!: SubscriptionCycleStatus;

  @ManyToOne('SubscriptionEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subscription_id' })
  subscription!: Relation<SubscriptionEntity>;

  // Unique subscription + period_start enforces a unique cycle start date inside each subscription.
}
