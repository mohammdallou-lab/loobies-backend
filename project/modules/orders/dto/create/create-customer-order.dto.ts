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
import { FulfilmentDestinationDto } from "../../../../common/dto/fulfilment-destination.dto.js";
export class CustomerOrderDto extends FulfilmentDestinationDto {
  @IsOptional() @IsUUID() bundleId?: string;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminOrderItemDto)
  items?: CreateAdminOrderItemDto[];
}
