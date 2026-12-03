import { Type } from "class-transformer";
import {
  IsOptional,
  IsUUID,
  IsString,
  Length,
  IsInt,
  Min,
  Max,
  IsBoolean,
  IsArray,
  ArrayMaxSize,
  ValidateNested,
} from "class-validator";
export class SizeSettingsItemDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @Length(1, 50) name!: string;
  @IsInt() @Min(0) @Max(216) min!: number;
  @IsInt() @Min(0) @Max(216) max!: number;
  @IsOptional() @IsInt() @Min(1) @Max(300) minHeight?: number;
  @IsOptional() @IsInt() @Min(1) @Max(300) maxHeight?: number;
  @IsBoolean() enabled!: boolean;
}
export class SizesSettingsDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SizeSettingsItemDto)
  rows!: SizeSettingsItemDto[];
}
