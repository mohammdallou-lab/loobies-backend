import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { BoxItemEntity } from './box-item.entity.js';

@Entity({ name: 'keep_purchases' })
export class KeepPurchaseEntity extends IdEntity {
  @Column({ name: 'charged_points', type: 'numeric', nullable: false })
  chargedPoints!: string;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  @OneToOne('BoxItemEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'box_item_id' })
  boxItem!: Relation<BoxItemEntity>;
}
