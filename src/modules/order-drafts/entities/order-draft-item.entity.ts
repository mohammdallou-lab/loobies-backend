import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { OrderDraftEntity } from './order-draft.entity.js';
import { ProductVariantEntity } from '../../catalog/entities/product-variant.entity.js';
@Check('CHK_order_draft_items_quantity_positive', '"quantity" > 0')
@Entity({ name: 'order_draft_items' })
export class OrderDraftItemEntity {
  @PrimaryColumn({ name: 'draft_id', type: 'uuid' })
  draftId!: string;

  @PrimaryColumn({ name: 'product_variant_id', type: 'uuid' })
  productVariantId!: string;

  @Column({ type: 'integer', nullable: false })
  quantity!: number;

  @ManyToOne('OrderDraftEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'draft_id' })
  draft!: Relation<OrderDraftEntity>;

  @ManyToOne('ProductVariantEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_variant_id' })
  productVariant!: Relation<ProductVariantEntity>;

  // Composite PK is preserved; no synthetic id.
}
