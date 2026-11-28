import { Column, CreateDateColumn, Entity } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { ProductStatus } from '../enum/productStatus.enum.js';
import { ProductCondition } from '../enum/ProductCondition.enum.js';

@Entity({ name: 'products' })
export class ProductEntity extends IdEntity {
  @Column({ type: 'text', nullable: false })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({
    type: 'enum',
    enum: ProductCondition,
    default: ProductCondition.NEW,
    nullable: false,
  })
  condition!: ProductCondition;

  @Column({
    type: 'enum',
    enum: ProductStatus,
    default: ProductStatus.DRAFT,
    nullable: false,
  })
  status!: ProductStatus;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;
}
