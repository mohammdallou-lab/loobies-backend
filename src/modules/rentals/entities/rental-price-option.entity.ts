import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  Check,
  Unique,
  Index,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import type { GarmentModelEntity } from "../../inventory/entities/garment-model.entity.js";
@Entity("rental_price_options")
@Check("rental_price_options_months_check", "months BETWEEN 1 AND 120")
@Check("rental_price_options_price_points_check", "price_points>0")
@Check(
  "rental_price_options_conversion_price_points_check",
  "conversion_price_points>0",
)
@Unique("rental_price_options_garment_model_id_months_key", [
  "garmentModel",
  "months",
])
@Index("rental_options_model", ["garmentModel"])
export class RentalPriceOptionEntity extends IdEntity {
  @ManyToOne("GarmentModelEntity", { nullable: false })
  @JoinColumn({ name: "garment_model_id" })
  garmentModel!: Relation<GarmentModelEntity>;
  @Column({ type: "integer" }) months!: number;
  @Column({ name: "price_points", type: "numeric" }) pricePoints!: string;
  @Column({ name: "conversion_price_points", type: "numeric", nullable: true })
  conversionPricePoints!: string | null;
  @Column({ type: "boolean", default: true }) active!: boolean;
}
