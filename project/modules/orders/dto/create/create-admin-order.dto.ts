import { Type } from "class-transformer";
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  ValidateNested,
  IsUUID,
  ArrayMaxSize,
} from "class-validator";

import { OrderStatus } from "../../enums/OrderStatus.enum.js";
import { CreateAdminOrderCustomerDto } from "./create-admin-order-customer.dto.js";
import { CreateAdminOrderItemDto } from "./create-admin-order-item.dto.js";
import { IsPoints } from "../../../../common/decimal.js";
import { FulfilmentDestinationDto } from "../../../../common/dto/fulfilment-destination.dto.js";

export class CreateAdminOrderDto extends FulfilmentDestinationDto {
  @IsOptional() @IsUUID() userId?: string;
  @IsOptional() @IsUUID() bundleId?: string;
  @IsOptional()
  @ValidateNested()
  @Type(() => CreateAdminOrderCustomerDto)
  customer?: CreateAdminOrderCustomerDto;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique(
    (item: CreateAdminOrderItemDto) => item.variantId ?? item.productId,
  )
  @ValidateNested({ each: true })
  @Type(() => CreateAdminOrderItemDto)
  items?: CreateAdminOrderItemDto[];

  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @IsPoints()
  pointsSpent?: string;
}
