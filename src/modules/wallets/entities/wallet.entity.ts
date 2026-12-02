import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { UserEntity } from '../../users/entities/user.entity.js';
@Check('CHK_wallets_balance_points_non_negative', '"balance_points" >= 0')
@Entity({ name: 'wallets' })
export class WalletEntity extends IdEntity {
  @Column({
    name: 'balance_points',
    type: 'numeric',
    default: '0',
    nullable: false,
  })
  balancePoints!: string;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  @OneToOne('UserEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<UserEntity>;

  // PostgreSQL bigint is represented as string to avoid JS precision loss.
}
