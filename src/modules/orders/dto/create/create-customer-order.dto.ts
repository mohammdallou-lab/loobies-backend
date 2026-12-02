import {
  IsOptional,
  IsUUID,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { CreateAdminOrderItemDto } from "./create-admin-order-item.dto.js";
export class CustomerOrderDto {
  @IsUUID() pickupLocationId!: string;
  @IsOptional() @IsUUID() bundleId?: string;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminOrderItemDto)
  items?: CreateAdminOrderItemDto[];
}
