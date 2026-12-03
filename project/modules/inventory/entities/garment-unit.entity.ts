import {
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
import { GarmentModelEntity } from "./garment-model.entity.js";
import { SizeEntity } from "../../sizes/entities/size.entity.js";
import { GarmentConditionStatus } from "../enum/GarmentConditionStatus.js";
import type { ProductVariantEntity } from "../../catalog/entities/product-variant.entity.js";

@Entity({ name: "garment_units" })
@Index("unit_catalog_identity", ["productVariant"], {
  where: "product_variant_id IS NOT NULL",
})
export class GarmentUnitEntity extends IdEntity {
  @Column({ name: "keep_price_points", type: "numeric", nullable: true })
  keepPricePoints!: string | null;

  @Column({ name: "sold_at", type: TimesTamptz, nullable: true })
  soldAt!: Date | null;
  @ManyToOne("ProductVariantEntity", { nullable: true })
  @JoinColumn({ name: "product_variant_id" })
  productVariant!: Relation<ProductVariantEntity> | null;
  @Column({ name: "asset_code", type: "text", unique: true, nullable: false })
  assetCode!: string;

  @Column({
    name: "condition_status",
    type: "enum",
    enum: GarmentConditionStatus,
    default: GarmentConditionStatus.NEEDS_CLEANING,
    nullable: false,
  })
  conditionStatus!: GarmentConditionStatus;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne("GarmentModelEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "garment_model_id" })
  garmentModel!: Relation<GarmentModelEntity>;

  @ManyToOne("SizeEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "size_id" })
  size!: Relation<SizeEntity>;
}
