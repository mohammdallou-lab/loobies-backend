import { Check, Column, Entity } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';

@Check('CHK_pickup_locations_name_not_empty', 'length(trim("name")) > 0')
@Check('CHK_pickup_locations_address_not_empty', 'length(trim("address")) > 0')
@Entity({ name: 'pickup_locations' })
export class PickupLocationEntity extends IdEntity {
  @Column({ type: 'text', nullable: false })
  name!: string;

  @Column({ type: 'text', nullable: false })
  address!: string;

  @Column({ name: 'is_active', type: 'boolean', nullable: false })
  isActive!: boolean;
}
