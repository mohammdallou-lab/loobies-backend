import { CreateDateColumn, DeleteDateColumn, UpdateDateColumn } from 'typeorm';
import { IdEntity } from './base-id-entity.js';
import { TimesTamptz } from '../Const/base-date-const.js';

export abstract class DateEntity extends IdEntity {
  @CreateDateColumn({
    type: TimesTamptz,
  })
  createdAt: Date;

  @UpdateDateColumn({
    type: TimesTamptz,
  })
  updatedAt: Date;

  @DeleteDateColumn({
    type: TimesTamptz,
    nullable: true,
  })
  deletedAt: Date | null;
}
