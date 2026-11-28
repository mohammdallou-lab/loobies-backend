import { Entity, JoinColumn, OneToOne, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { UserEntity } from '../../users/entities/user.entity.js';

@Entity({ name: 'carts' })
export class CartEntity extends IdEntity {
  @UpdateDateColumn({ name: 'updated_at', type: TimesTamptz })
  updatedAt!: Date;

  @OneToOne('UserEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<UserEntity>;
}
