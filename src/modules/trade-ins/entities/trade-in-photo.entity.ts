import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TradeInEntity } from './trade-in.entity.js';
@Check('CHK_trade_in_photos_sort_order_non_negative', '"sort_order" >= 0')
@Check(
  'CHK_trade_in_photos_storage_key_not_empty',
  'length(trim("storage_key")) > 0',
)
@Entity({ name: 'trade_in_photos' })
export class TradeInPhotoEntity extends IdEntity {
  @Column({ name: 'storage_key', type: 'text', nullable: false })
  storageKey!: string;

  @Column({ name: 'sort_order', type: 'integer', nullable: false })
  sortOrder!: number;

  @ManyToOne('TradeInEntity', { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'trade_in_id' })
  tradeIn!: Relation<TradeInEntity>;
}
