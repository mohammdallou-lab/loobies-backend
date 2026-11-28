import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { UserEntity } from '../../users/entities/user.entity.js';
import { ContactPlatform } from '../enum/ContactPlatform.enum.js';

@Entity({ name: 'contact_us' })
@Index('IDX_contact_us_active_order', ['isActive', 'displayOrder'])
@Check('CHK_contact_us_display_order', '"display_order" >= 0')
export class ContactUsEntity extends IdEntity {
  @Column({
    type: 'enum',
    enum: ContactPlatform,
    nullable: false,
  })
  platform!: ContactPlatform;

  @Column({
    type: 'text',
    nullable: false,
  })
  url!: string;

  @Column({
    name: 'is_active',
    type: 'boolean',
    default: true,
    nullable: false,
  })
  isActive!: boolean;

  @Column({
    name: 'display_order',
    type: 'smallint',
    default: 0,
    nullable: false,
  })
  displayOrder!: number;

  @CreateDateColumn({
    name: 'created_at',
    type: TimesTamptz,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: TimesTamptz,
  })
  updatedAt!: Date;

  @ManyToOne('UserEntity', {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'created_by' })
  createdBy!: Relation<UserEntity>;

  @ManyToOne('UserEntity', {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'updated_by' })
  updatedBy!: Relation<UserEntity> | null;
}
