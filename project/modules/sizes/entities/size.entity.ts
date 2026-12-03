import { Check, Column, Entity } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
@Check("CHK_sizes_code_not_empty", 'length(trim("code")) > 0')
@Check("CHK_sizes_label_not_empty", 'length(trim("label")) > 0')
@Check(
  "CHK_sizes_min_height_non_negative",
  '"min_height_cm" IS NULL OR "min_height_cm" >= 0',
)
@Check(
  "CHK_sizes_max_height_non_negative",
  '"max_height_cm" IS NULL OR "max_height_cm" >= 0',
)
@Check(
  "CHK_sizes_height_range_valid",
  '"min_height_cm" IS NULL OR "max_height_cm" IS NULL OR "min_height_cm" <= "max_height_cm"',
)
@Entity({ name: "sizes" })
@Check(
  "sizes_age_range",
  "min_age_months >= 0 AND max_age_months >= min_age_months",
)
export class SizeEntity extends IdEntity {
  @Column({ name: "min_age_months", type: "integer", nullable: true })
  minAgeMonths!: number | null;
  @Column({ name: "max_age_months", type: "integer", nullable: true })
  maxAgeMonths!: number | null;
  @Column({ type: "text", unique: true, nullable: false })
  code!: string;

  @Column({ type: "text", nullable: false })
  label!: string;

  @Column({ name: "min_height_cm", type: "smallint", nullable: true })
  minHeightCm!: number | null;

  @Column({ name: "max_height_cm", type: "smallint", nullable: true })
  maxHeightCm!: number | null;

  @Column({ name: "size_rank", type: "integer", unique: true, nullable: false })
  sizeRank!: number;

  @Column({ name: "is_active", type: "boolean", nullable: false })
  isActive!: boolean;
}
