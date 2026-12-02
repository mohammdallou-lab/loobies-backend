import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { OrderEntity } from './order.entity.js';
import { ProductVariantEntity } from '../../catalog/entities/product-variant.entity.js';
@Check('CHK_order_items_quantity_positive', '"quantity" > 0')
@Check('CHK_order_items_unit_price_non_negative', '"unit_price_points" >= 0')
@Entity({ name: 'order_items' })
export class OrderItemEntity extends IdEntity {
  @Column({ name: 'product_name_snapshot', type: 'text', nullable: false })
  productNameSnapshot!: string;

  @Column({ name: 'size_label_snapshot', type: 'text', nullable: false })
  sizeLabelSnapshot!: string;

  @Column({ type: 'integer', nullable: false })
  quantity!: number;

  @Column({ name: 'unit_price_points', type: 'numeric', nullable: false })
  unitPricePoints!: string;

  @ManyToOne('OrderEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<OrderEntity>;

  @ManyToOne('ProductVariantEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_variant_id' })
  productVariant!: Relation<ProductVariantEntity>;
}
