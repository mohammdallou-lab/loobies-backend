import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { GarmentModelEntity } from './garment-model.entity.js';
import { SizeEntity } from '../../sizes/entities/size.entity.js';
import { GarmentConditionStatus } from '../enum/GarmentConditionStatus.js';
import { GarmentModelStatus } from '../enum/GarmentModelStatus.js';

@Entity({ name: 'garment_units' })
export class GarmentUnitEntity extends IdEntity {
  @Column({ name: 'asset_code', type: 'text', unique: true, nullable: false })
  assetCode!: string;

  @Column({
    name: 'condition_status',
    type: 'enum',
    enum: GarmentConditionStatus,
    default: GarmentConditionStatus.NEEDS_CLEANING,
    nullable: false,
  })
  conditionStatus!: GarmentConditionStatus;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne('GarmentModelEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'garment_model_id' })
  garmentModel!: Relation<GarmentModelEntity>;

  @ManyToOne('SizeEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'size_id' })
  size!: Relation<SizeEntity>;
}
