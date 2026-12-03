import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { ProductEntity } from './product.entity.js';

@Entity({ name: 'product_images' })
export class ProductImageEntity extends IdEntity {
  @Column({ name: 'storage_key', type: 'text', nullable: false })
  storageKey!: string;

  @Column({ name: 'sort_order', type: 'integer', nullable: false })
  sortOrder!: number;

  @ManyToOne('ProductEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product!: Relation<ProductEntity>;
}
