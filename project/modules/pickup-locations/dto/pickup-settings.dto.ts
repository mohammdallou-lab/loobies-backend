import { Type } from "class-transformer";
import {
  IsOptional,
  IsUUID,
  IsString,
  Length,
  IsBoolean,
  IsArray,
  ArrayMaxSize,
  ValidateNested,
} from "class-validator";
export class PickupSettingsItemDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @Length(1, 100) name!: string;
  @IsString() @Length(1, 500) address!: string;
  @IsBoolean() enabled!: boolean;
}
export class PickupSettingsDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PickupSettingsItemDto)
  locations!: PickupSettingsItemDto[];
}
