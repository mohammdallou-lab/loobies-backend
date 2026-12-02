import {
  IsString,
  Length,
  IsInt,
  Min,
  Max,
  IsUUID,
  IsIn,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  IsOptional,
  IsBoolean,
} from "class-validator";
import { Type } from "class-transformer";
import { IsPoints } from "../../common/decimal.js";
import { ListQueryDto } from "../../common/dto/list-query.dto.js";
import { PartialType } from "@nestjs/swagger";
export class BundleInputDto {
  @IsString() @Length(1, 120) name!: string;
  @IsPoints() price!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(99) discount!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(8760) hours!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(300) height!: number;
  @IsUUID() ageId!: string;
  @IsIn(["girls", "boys", "unisex"]) audience!: "girls" | "boys" | "unisex";
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  productIds!: string[];
  @IsOptional()
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  variantIds?: string[];
  @IsOptional() @IsString() @Length(1, 500) image?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class BundleQueryDto extends ListQueryDto {
  @IsOptional() @IsUUID() ageId?: string;
  @IsOptional() @IsIn(["girls", "boys", "unisex"]) audience?: string;
}
export class UpdateBundleDto extends PartialType(BundleInputDto) {}
