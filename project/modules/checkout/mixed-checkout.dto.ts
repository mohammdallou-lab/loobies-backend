import { OmitType, ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsUUID,
  IsOptional,
  IsBoolean,
  IsArray,
  ArrayMaxSize,
  ArrayUnique,
  ValidateNested,
  IsString,
  Matches,
} from "class-validator";
import { RentalInputDto } from "../rentals/rentals.dto.js";
import { SubscribeDto } from "../subscriptions/subscriptions.dto.js";
import { CreateAdminOrderItemDto } from "../orders/dto/create/create-admin-order-item.dto.js";
import { FulfilmentDestinationDto } from "../../common/dto/fulfilment-destination.dto.js";
export class CheckoutRentalDto extends OmitType(RentalInputDto, [
  "pickupLocationId",
  "deliveryAddress",
] as const) {}
export class CheckoutSubscriptionDto extends OmitType(SubscribeDto, [
  "pickupLocationId",
] as const) {}
export class MixedCheckoutDto extends FulfilmentDestinationDto {
  @IsOptional() @IsBoolean() useCart?: boolean;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminOrderItemDto)
  items?: CreateAdminOrderItemDto[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  bundleIds?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CheckoutRentalDto)
  rentals?: CheckoutRentalDto[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CheckoutSubscriptionDto)
  subscriptions?: CheckoutSubscriptionDto[];
  @ApiProperty({
    required: false,
    type: String,
    description:
      "Optional exact total from the preview; a changed price returns 409. Never rounded.",
  })
  @IsOptional()
  @IsString()
  @Matches(/^(?:0|[1-9]\d{0,59})(?:\.\d{1,100})?$/)
  expectedTotalPoints?: string;
}
export class CheckoutResultDto {
  kind!: string;
  referenceId!: string;
  chargedPoints!: string;
}
export class CheckoutViewDto {
  id!: string;
  totalPoints!: string;
  createdAt!: Date;
  results!: CheckoutResultDto[];
}
