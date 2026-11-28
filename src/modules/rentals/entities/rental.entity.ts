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
import { ChildEntity } from '../../children/entities/child.entity.js';
import { GarmentModelEntity } from '../../inventory/entities/garment-model.entity.js';
import { SizeEntity } from '../../sizes/entities/size.entity.js';
import { PickupLocationEntity } from '../../pickup-locations/entities/pickup-location.entity.js';
import { UserEntity } from '../../users/entities/user.entity.js';
import { RentalStatus } from '../enum/RentalStatus.enum.js';

@Check('CHK_rentals_charged_points_positive', '"charged_points" > 0')
@Check(
  'CHK_rentals_picked_up_consistency',
  `(status <> 'PICKED_UP' OR
    (picked_up_at IS NOT NULL AND picked_up_by IS NOT NULL))`,
)
@Check(
  'CHK_rentals_returned_consistency',
  `(status <> 'RETURNED' OR
    (returned_at IS NOT NULL AND returned_by IS NOT NULL))`,
)
@Entity({ name: 'rentals' })
export class RentalEntity extends IdEntity {
  @Column({ name: 'idempotency_key', type: 'uuid', nullable: false })
  idempotencyKey!: string;

  @Column({ name: 'pickup_address_snapshot', type: 'text', nullable: false })
  pickupAddressSnapshot!: string;

  @Column({ name: 'charged_points', type: 'bigint', nullable: false })
  chargedPoints!: string;

  @Column({ type: 'enum', enum: RentalStatus, nullable: false })
  status!: RentalStatus;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  @Column({ name: 'ready_at', type: TimesTamptz, nullable: true })
  readyAt!: Date | null;

  @Column({ name: 'picked_up_at', type: TimesTamptz, nullable: true })
  pickedUpAt!: Date | null;

  @Column({ name: 'returned_at', type: TimesTamptz, nullable: true })
  returnedAt!: Date | null;

  @ManyToOne('ChildEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'child_id' })
  child!: Relation<ChildEntity>;

  @ManyToOne('GarmentModelEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'garment_model_id' })
  garmentModel!: Relation<GarmentModelEntity>;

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
