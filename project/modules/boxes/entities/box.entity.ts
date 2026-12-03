import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { SubscriptionCycleEntity } from '../../subscriptions/entities/subscription-cycle.entity.js';
import { SizeEntity } from '../../sizes/entities/size.entity.js';
import { PickupLocationEntity } from '../../pickup-locations/entities/pickup-location.entity.js';
import { UserEntity } from '../../users/entities/user.entity.js';
import { BoxStatus } from '../enum/BoxStatus.enum.js';
@Entity({ name: 'boxes' })
export class BoxEntity extends IdEntity {
  @Column({ name: 'pickup_address_snapshot', type: 'text', nullable: false })
  pickupAddressSnapshot!: string;

  @Column({
    type: 'enum',
    enum: BoxStatus,
    default: BoxStatus.PREPARING,
    nullable: false,
  })
  status!: BoxStatus;

  @Column({ name: 'ready_at', type: TimesTamptz, nullable: true })
  readyAt!: Date | null;

  @Column({ name: 'picked_up_at', type: TimesTamptz, nullable: true })
  pickedUpAt!: Date | null;

  @Column({ name: 'returned_at', type: TimesTamptz, nullable: true })
  returnedAt!: Date | null;

  @ManyToOne('SubscriptionCycleEntity', {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subscription_cycle_id' })
  subscriptionCycle!: Relation<SubscriptionCycleEntity>;

  @ManyToOne('SizeEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'size_id' })
  size!: Relation<SizeEntity>;

  @ManyToOne('PickupLocationEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'pickup_location_id' })
  pickupLocation!: Relation<PickupLocationEntity>;

  @ManyToOne('UserEntity', { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'picked_up_by' })
  pickedUpBy!: Relation<UserEntity> | null;

  @ManyToOne('UserEntity', { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'returned_by' })
  returnedBy!: Relation<UserEntity> | null;
}
