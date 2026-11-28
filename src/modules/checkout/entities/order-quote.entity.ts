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
import { OrderQuoteSource } from '../enum/OrderQuoteSource .enum.js';
@Check('CHK_order_quotes_total_points_non_negative', '"total_points" >= 0')
@Check('CHK_order_quotes_expires_after_created', '"expires_at" > "created_at"')
@Entity({ name: 'order_quotes' })
@Entity({ name: 'order_quotes' })
export class OrderQuoteEntity extends IdEntity {
  @Column({
    type: 'enum',
    enum: OrderQuoteSource,
    default: OrderQuoteSource.CART,
    nullable: false,
  })
  source!: OrderQuoteSource;

  @Column({ name: 'total_points', type: 'bigint', nullable: false })
  totalPoints!: string;

  @Column({ name: 'expires_at', type: TimesTamptz, nullable: false })
  expiresAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne('UserEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<UserEntity>;
}
