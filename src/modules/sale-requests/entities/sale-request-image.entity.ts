import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";

import type { Relation } from "typeorm";

import { IdEntity } from "../../../common/base/base-id-entity.js";

import { SaleRequestEntity } from "./sale-request.entity.js";

@Entity({ name: "sale_request_images" })
@Index("UQ_sale_request_images_request_sort", ["saleRequest", "sortOrder"], {
  unique: true,
})
export class SaleRequestImageEntity extends IdEntity {
  @Column({
    name: "storage_key",
    type: "text",
    nullable: false,
  })
  storageKey!: string;

  @Column({
    name: "sort_order",
    type: "integer",
    nullable: false,
  })
  sortOrder!: number;

  @ManyToOne(() => SaleRequestEntity, (saleRequest) => saleRequest.images, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "sale_request_id" })
  saleRequest!: Relation<SaleRequestEntity>;
}
