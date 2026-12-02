import { Type } from "class-transformer";
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from "class-validator";

import { OrderStatus } from "../../enums/OrderStatus.enum.js";
import { CreateAdminOrderCustomerDto } from "./create-admin-order-customer.dto.js";
import { CreateAdminOrderItemDto } from "./create-admin-order-item.dto.js";

export class CreateAdminOrderDto {
  @ValidateNested()
  @Type(() => CreateAdminOrderCustomerDto)
  customer!: CreateAdminOrderCustomerDto;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((item: CreateAdminOrderItemDto) => item.productId)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminOrderItemDto)
  items!: CreateAdminOrderItemDto[];

  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  pointsSpent?: number;
}
