export {
  RentalModelDto,
  RentalUnitDto,
} from "../inventory/dto/rental-assets.dto.js";
import {
  IsUUID,
  IsString,
  Length,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsIn,
  IsBoolean,
} from "class-validator";
import { IsPoints } from "../../common/decimal.js";
import { ListQueryDto } from "../../common/dto/list-query.dto.js";
import { FulfilmentDestinationDto } from "../../common/dto/fulfilment-destination.dto.js";
export class RentalInputDto extends FulfilmentDestinationDto {
  @IsUUID() priceOptionId!: string;
  @IsUUID() sizeId!: string;
  @IsUUID() childId!: string;
}
export class UnitKeepPriceDto {
  @IsPoints() keepPricePoints!: string;
}
export class RentalOptionDto {
  @IsUUID() garmentModelId!: string;
  @IsInt() @Min(1) @Max(120) months!: number;
  @IsPoints() pricePoints!: string;
  @IsOptional() @IsPoints() conversionPricePoints?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class RentalTransitionDto {
  @IsIn([
    "PROCESSING",
    "READY_FOR_PICKUP",
    "PICKED_UP",
    "INSPECTION",
    "RETURNED",
  ])
  status!: string;
}
export class RentalQueryDto extends ListQueryDto {
  @IsOptional()
  @IsIn([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "READY_FOR_PICKUP",
    "PICKED_UP",
    "INSPECTION",
    "RETURNED",
    "PURCHASED",
    "PENDING_DELIVERY",
    "OUT_FOR_DELIVERY",
    "RETURN_IN_PROGRESS",
  ])
  status?: string;
}
export class UnitCareDto {
  @IsIn(["NEW", "GOOD", "NEEDS_CLEANING", "NEEDS_REPAIR", "DAMAGED"])
  condition!: string;
  @IsIn([
    "WASHED",
    "DRY_CLEANED",
    "IRONED",
    "REPAIRED",
    "INSPECTED",
    "SANITIZED",
  ])
  kind!: string;
  @IsOptional() @IsString() @Length(1, 1000) notes?: string;
}
