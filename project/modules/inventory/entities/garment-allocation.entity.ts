import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  Index,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";
import { GarmentUnitEntity } from "./garment-unit.entity.js";
import { BoxItemEntity } from "../../boxes/entities/box-item.entity.js";
import { RentalEntity } from "../../rentals/entities/rental.entity.js";
import { GarmentAllocationStatus } from "../enum/GarmentAllocationStatus.enum.js";

@Check(
  "CHK_garment_allocations_exactly_one_owner",
  '(CASE WHEN "box_item_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "rental_id" IS NULL THEN 0 ELSE 1 END) = 1',
)
@Entity({ name: "garment_allocations" })
@Index("allocations_open_unit", ["garmentUnit"], {
  unique: true,
  where: "status IN ('RESERVED','ACTIVE')",
})
export class GarmentAllocationEntity extends IdEntity {
  @Column({ name: "reserved_period", type: "tstzrange", nullable: false })
  reservedPeriod!: string;

  @Column({
    type: "enum",
    enum: GarmentAllocationStatus,
    default: GarmentAllocationStatus.RESERVED,
    nullable: false,
  })
  status!: GarmentAllocationStatus;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @Column({ name: "released_at", type: TimesTamptz, nullable: true })
  releasedAt!: Date | null;

  @ManyToOne("GarmentUnitEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "garment_unit_id" })
  garmentUnit!: Relation<GarmentUnitEntity>;

  @OneToOne("BoxItemEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "box_item_id" })
  boxItem!: Relation<BoxItemEntity> | null;

  @OneToOne("RentalEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "rental_id" })
  rental!: Relation<RentalEntity> | null;

  // Exactly one allocation owner (box item XOR rental). Overlap prevention is a PostgreSQL EXCLUDE constraint provided separately as SQL because TypeORM decorator support/version cannot be verified without package.json.
}
