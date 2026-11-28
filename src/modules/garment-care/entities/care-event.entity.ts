import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { GarmentUnitEntity } from '../../inventory/entities/garment-unit.entity.js';
import { GarmentAllocationEntity } from '../../inventory/entities/garment-allocation.entity.js';
import { UserEntity } from '../../users/entities/user.entity.js';
import { CareEventKind } from '../enum/CareEventKind.enum.js';

@Entity({ name: 'care_events' })
export class CareEventEntity extends IdEntity {
  @Column({ type: 'enum', enum: CareEventKind, nullable: false })
  kind!: CareEventKind;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'occurred_at', type: TimesTamptz, nullable: false })
  occurredAt!: Date;

  @ManyToOne('GarmentUnitEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'garment_unit_id' })
  garmentUnit!: Relation<GarmentUnitEntity>;

  @ManyToOne('GarmentAllocationEntity', {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'garment_allocation_id' })
  garmentAllocation!: Relation<GarmentAllocationEntity> | null;

  @ManyToOne('UserEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'performed_by' })
  performedBy!: Relation<UserEntity>;
}
