import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { BoxEntity } from "./box.entity.js";
import { BoxItemStatus } from "../enum/BoxItemStatus.js";

@Entity({ name: "box_items" })
export class BoxItemEntity extends IdEntity {
  @Column({ name: "keep_price_points", type: "numeric", nullable: true })
  keepPricePoints!: string | null;

  @Column({
    type: "enum",
    enum: BoxItemStatus,
    default: BoxItemStatus.INCLUDED,
    nullable: false,
  })
  status!: BoxItemStatus;

  @ManyToOne("BoxEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "box_id" })
  box!: Relation<BoxEntity>;
}
