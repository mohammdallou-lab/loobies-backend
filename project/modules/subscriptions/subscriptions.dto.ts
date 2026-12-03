import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from "class-validator";
import { IsPoints } from "../../common/decimal.js";
export class PlanInputDto {
  @IsString() @Length(1, 200) name!: string;
  @IsPoints() periodPricePoints!: string;
  @IsInt() @Min(1) @Max(20) itemCount!: number;
  @IsInt() @Min(1) @Max(24) periodMonths!: number;
  @IsInt() @Min(0) @Max(24) exchangeLimit!: number;
  @IsPoints() exchangeFeePoints!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  sizeIds!: string[];
  @IsOptional() @IsIn(["ACTIVE", "INACTIVE", "ARCHIVED"]) status?: string;
}
export class SubscribeDto {
  @IsUUID() childId!: string;
  @IsUUID() planId!: string;
  @IsUUID() sizeId!: string;
  @IsUUID() pickupLocationId!: string;
}
export class RenewSubscriptionDto {
  @IsUUID() sizeId!: string;
  @IsUUID() pickupLocationId!: string;
}
export class BoxTransitionDto {
  @IsIn(["READY_FOR_PICKUP", "PICKED_UP", "RETURNED"]) status!: string;
}
export class ExchangeInputDto {
  @IsUUID() sizeId!: string;
}
export class ExchangeActionDto {
  @IsIn(["PREPARE", "COMPLETE", "REJECT"]) action!: string;
}

export class CurateBoxDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  unitIds!: string[];
}
