import { PageResponseDto } from "../../common/dto/page-response.dto.js";
export class PlanViewDto {
  id!: string;
  name!: string;
  periodPricePoints!: string;
  itemCount!: number;
  periodMonths!: number;
  exchangeLimit!: number;
  exchangeFeePoints!: string;
  sizeIds!: string[];
  status!: string;
}
export class SubscriptionItemDto {
  id!: string;
  status!: string;
  keepPricePoints!: string | null;
  unitId!: string;
  variantId!: string | null;
  name!: string;
}
export class SubscriptionBoxDto {
  id!: string;
  cycleId!: string;
  sizeId!: string;
  status!: string;
  pickupLocationId!: string;
  pickupAddressSnapshot!: string;
  readyAt!: Date | null;
  pickedUpAt!: Date | null;
  returnedAt!: Date | null;
  items!: SubscriptionItemDto[];
}
export class SubscriptionCycleDto {
  id!: string;
  periodStart!: string | null;
  periodEnd!: string | null;
  chargedPoints!: string;
  periodMonths!: number;
  itemCount!: number;
  exchangeLimit!: number;
  exchangeFeePoints!: string;
  status!: string;
  boxes!: SubscriptionBoxDto[];
}
export class SubscriptionSummaryDto {
  id!: string;
  status!: string;
  childId!: string;
  planId!: string;
  startedAt!: Date;
}
export class SubscriptionDetailDto extends SubscriptionSummaryDto {
  closedAt!: Date | null;
  cycles!: SubscriptionCycleDto[];
}
export class SubscriptionListDto extends PageResponseDto {
  rows!: SubscriptionSummaryDto[];
}
export class ExchangeViewDto {
  id!: string;
  status!: string;
  oldBoxId!: string;
  replacementBoxId!: string | null;
  sizeId!: string;
  feePoints!: string;
  requestedAt!: Date;
  completedAt!: Date | null;
}
export class KeepPurchaseDto {
  id!: string;
  chargedPoints!: string;
}
