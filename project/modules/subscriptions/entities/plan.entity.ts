import { Check, Column, Entity } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { PlanStatus } from "../enum/PlanStatus.enum.js";
@Check("CHK_plans_name_not_empty", 'length(trim("name")) > 0')
@Check("CHK_plans_period_price_positive", '"period_price_points" > 0')
@Check("CHK_plans_item_count_positive", '"item_count" > 0')
@Entity({ name: "plans" })
export class PlanEntity extends IdEntity {
  @Column({ name: "period_months", type: "integer", default: 1 })
  periodMonths!: number;
  @Column({ name: "exchange_limit", type: "integer", default: 1 })
  exchangeLimit!: number;
  @Column({ name: "exchange_fee_points", type: "numeric", default: 0 })
  exchangeFeePoints!: string;

  @Column({ type: "text", nullable: false })
  name!: string;

  @Column({ name: "period_price_points", type: "numeric", nullable: false })
  periodPricePoints!: string;

  @Column({ name: "item_count", type: "integer", nullable: false })
  itemCount!: number;

  @Column({ type: "enum", enum: PlanStatus, nullable: false })
  status!: PlanStatus;
}
