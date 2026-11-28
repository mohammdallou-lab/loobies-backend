import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { UserEntity } from '../../users/entities/user.entity.js';
import { OrderDraftSource } from '../enum/OrderDraftSource.enum.js';

@Entity({ name: 'order_drafts' })
export class OrderDraftEntity extends IdEntity {
  @Column({
    type: 'enum',
    enum: OrderDraftSource,
    default: OrderDraftSource.CART,
    nullable: false,
  })
  source!: OrderDraftSource;

  @UpdateDateColumn({ name: 'updated_at', type: TimesTamptz })
  updatedAt!: Date;

  @OneToOne('UserEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<UserEntity>;
}
