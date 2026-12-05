import { Column, Entity } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { GarmentModelStatus } from '../enum/GarmentModelStatus.js';

@Entity({ name: 'garment_models' })
export class GarmentModelEntity extends IdEntity {
  @Column({ type: 'text', nullable: false })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'image_storage_key', type: 'text', nullable: true, unique: true })
  imageStorageKey!: string | null;

  @Column({ name: 'rental_price_points', type: 'numeric', nullable: true })
  rentalPricePoints!: string | null;

  @Column({
    type: 'enum',
    enum: GarmentModelStatus,
    default: GarmentModelStatus.ACTIVE,
    nullable: false,
  })
  status!: GarmentModelStatus;
}
