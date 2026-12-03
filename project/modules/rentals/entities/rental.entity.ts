import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  Index,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";
import { ChildEntity } from "../../children/entities/child.entity.js";
import { GarmentModelEntity } from "../../inventory/entities/garment-model.entity.js";
import { SizeEntity } from "../../sizes/entities/size.entity.js";
import { PickupLocationEntity } from "../../pickup-locations/entities/pickup-location.entity.js";
import { UserEntity } from "../../users/entities/user.entity.js";
import { RentalStatus } from "../enum/RentalStatus.enum.js";
import type { RentalPriceOptionEntity } from "./rental-price-option.entity.js";

@Check("CHK_rentals_charged_points_positive", '"charged_points" > 0')
@Check(
  "CHK_rentals_picked_up_consistency",
  `(status <> 'PICKED_UP' OR
    (picked_up_at IS NOT NULL AND picked_up_by IS NOT NULL))`,
)
@Check(
  "CHK_rentals_returned_consistency",
  `(status <> 'RETURNED' OR
    (returned_at IS NOT NULL AND returned_by IS NOT NULL))`,
)
@Entity({ name: "rentals" })
@Index("rentals_user_key", ["user", "idempotencyKey"], { unique: true })
@Check("rentals_duration_months_check", "duration_months BETWEEN 1 AND 120")
@Check("rentals_conversion_price_points_check", "conversion_price_points>0")
export class RentalEntity extends IdEntity {
  @Column({ name: "request_hash", type: "text", nullable: true }) requestHash!:
    string | null;
  @Column({ name: "duration_months", type: "integer", nullable: true })
  durationMonths!: number | null;
  @Column({ name: "conversion_price_points", type: "numeric", nullable: true })
  conversionPricePoints!: string | null;
  @Column({ name: "due_at", type: TimesTamptz, nullable: true })
  dueAt!: Date | null;
  @Column({ name: "inspection_at", type: TimesTamptz, nullable: true })
  inspectionAt!: Date | null;
  @Column({ name: "purchased_at", type: TimesTamptz, nullable: true })
  purchasedAt!: Date | null;
  @ManyToOne("RentalPriceOptionEntity", { nullable: true })
  @JoinColumn({ name: "price_option_id" })
  priceOption!: Relation<RentalPriceOptionEntity> | null;
  @ManyToOne("UserEntity", { nullable: false })
  @JoinColumn({ name: "user_id" })
  user!: Relation<UserEntity>;
  @Column({ name: "idempotency_key", type: "uuid", nullable: false })
  idempotencyKey!: string;

  @Column({ name: "pickup_address_snapshot", type: "text", nullable: false })
  pickupAddressSnapshot!: string;

  @Column({ name: "charged_points", type: "numeric", nullable: false })
  chargedPoints!: string;

  @Column({ type: "enum", enum: RentalStatus, nullable: false })
  status!: RentalStatus;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @Column({ name: "ready_at", type: TimesTamptz, nullable: true })
  readyAt!: Date | null;

  @Column({ name: "picked_up_at", type: TimesTamptz, nullable: true })
  pickedUpAt!: Date | null;

  @Column({ name: "returned_at", type: TimesTamptz, nullable: true })
  returnedAt!: Date | null;

  @ManyToOne("ChildEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "child_id" })
  child!: Relation<ChildEntity>;

  @ManyToOne("GarmentModelEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "garment_model_id" })
  garmentModel!: Relation<GarmentModelEntity>;

  @ManyToOne("SizeEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "size_id" })
  size!: Relation<SizeEntity>;

  @ManyToOne("PickupLocationEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "pickup_location_id" })
  pickupLocation!: Relation<PickupLocationEntity> | null;

  @ManyToOne("UserEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "picked_up_by" })
  pickedUpBy!: Relation<UserEntity> | null;

  @ManyToOne("UserEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "returned_by" })
  returnedBy!: Relation<UserEntity> | null;
}
