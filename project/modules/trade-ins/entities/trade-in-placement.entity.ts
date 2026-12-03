import {
  Check,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TradeInEntity } from './trade-in.entity.js';
import { ProductVariantEntity } from '../../catalog/entities/product-variant.entity.js';
import { GarmentUnitEntity } from '../../inventory/entities/garment-unit.entity.js';
import { UserEntity } from '../../users/entities/user.entity.js';

@Check(
  'CHK_trade_in_placements_exactly_one_destination',
  '(CASE WHEN "product_variant_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "garment_unit_id" IS NULL THEN 0 ELSE 1 END) = 1',
)
@Entity({ name: 'trade_in_placements' })
export class TradeInPlacementEntity extends IdEntity {
  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  @OneToOne('TradeInEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'trade_in_id' })
  tradeIn!: Relation<TradeInEntity>;

  @ManyToOne('ProductVariantEntity', { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_variant_id' })
  productVariant!: Relation<ProductVariantEntity> | null;

  @OneToOne('GarmentUnitEntity', { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'garment_unit_id' })
  garmentUnit!: Relation<GarmentUnitEntity> | null;

  @ManyToOne('UserEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'placed_by' })
  placedBy!: Relation<UserEntity>;

  // Exactly one destination: product variant XOR physical garment unit.
}
