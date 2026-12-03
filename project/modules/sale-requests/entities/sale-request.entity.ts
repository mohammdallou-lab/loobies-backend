import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";

import type { Relation } from "typeorm";

import { DateEntity } from "../../../common/base/base-date-entity.js";

import { UserEntity } from "../../users/entities/user.entity.js";
import { SaleRequestCondition } from "../enums/sale-request-condition.enum.js";

import { SaleRequestStatus } from "../enums/sale-request-status.enum.js";
import { SaleRequestImageEntity } from "./sale-request-image.entity.js";
import type { ProductEntity } from "../../catalog/entities/product.entity.js";

@Check("CHK_sale_requests_stock_positive", '"stock" > 0')
@Check(
  "CHK_sale_requests_age_range",
  '"min_age_months" >= 0 AND "max_age_months" >= "min_age_months"',
)
@Check(
  "CHK_sale_requests_height_range",
  '"min_height_cm" > 0 AND "max_height_cm" >= "min_height_cm"',
)
@Check(
  "CHK_sale_requests_price_positive",
  '"price_points" IS NULL OR "price_points" > 0',
)
@Check(
  "CHK_sale_requests_final_points_positive",
  '"final_points" IS NULL OR "final_points" > 0',
)
@Check(
  "CHK_sale_requests_estimate_range",
  `("estimate_min_points" IS NULL AND "estimate_max_points" IS NULL)
   OR
   ("estimate_min_points" > 0
    AND "estimate_max_points" >= "estimate_min_points")`,
)
@Index("IDX_sale_requests_seller_id", ["seller"])
@Index("IDX_sale_requests_status_created_at", ["status", "createdAt"])
@Entity({ name: "sale_requests" })
export class SaleRequestEntity extends DateEntity {
  @Column({ name: "received_at", type: "timestamptz", nullable: true })
  receivedAt!: Date | null;
  @ManyToOne("UserEntity", { nullable: true })
  @JoinColumn({ name: "reviewed_by" })
  reviewedBy!: Relation<UserEntity> | null;
  @ManyToOne("ProductEntity", { nullable: true })
  @JoinColumn({ name: "published_product_id" })
  publishedProduct!: Relation<ProductEntity> | null;
  @Column({ type: "varchar", length: 255, nullable: false })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({
    type: "enum",
    enum: SaleRequestCondition,
    enumName: "sale_request_condition_enum",
    nullable: false,
  })
  condition!: SaleRequestCondition;

  @Column({ type: "integer", nullable: false })
  stock!: number;

  @Column({ name: "min_age_months", type: "integer" })
  minAgeMonths!: number;

  @Column({ name: "max_age_months", type: "integer" })
  maxAgeMonths!: number;

  @Column({ name: "min_height_cm", type: "smallint" })
  minHeightCm!: number;

  @Column({ name: "max_height_cm", type: "smallint" })
  maxHeightCm!: number;

  @Column({
    name: "price_points",
    type: "numeric",
    nullable: true,
  })
  pricePoints!: string | null;

  @Column({
    name: "final_points",
    type: "numeric",
    nullable: true,
  })
  finalPoints!: string | null;

  @Column({
    type: "enum",
    enum: SaleRequestStatus,
    enumName: "sale_request_status_enum",
    default: SaleRequestStatus.PENDING_REVIEW,
    nullable: false,
  })
  status!: SaleRequestStatus;

  @ManyToOne(() => UserEntity, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "seller_id" })
  seller!: Relation<UserEntity>;

  @OneToMany(() => SaleRequestImageEntity, (image) => image.saleRequest)
  images!: Relation<SaleRequestImageEntity[]>;

  @Column({
    name: "estimate_min_points",
    type: "numeric",
    nullable: true,
  })
  estimateMinPoints!: string | null;

  @Column({
    name: "estimate_max_points",
    type: "numeric",
    nullable: true,
  })
  estimateMaxPoints!: string | null;

  @Column({
    name: "rejection_reason",
    type: "varchar",
    length: 500,
    nullable: true,
  })
  rejectionReason!: string | null;

  @Column({
    name: "delivery_method",
    type: "enum",
    enum: ["pickup", "dropoff"],
    enumName: "sale_request_delivery_method_enum",
    nullable: true,
  })
  deliveryMethod!: "pickup" | "dropoff" | null;

  @Column({
    name: "delivery_information",
    type: "varchar",
    length: 500,
    nullable: true,
  })
  deliveryInformation!: string | null;
}
