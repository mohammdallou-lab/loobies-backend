import {
  ArrayMinSize,
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";
import { Type, Transform, plainToInstance } from "class-transformer";

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

import { ProductCondition } from "../../enum/ProductCondition.enum.js";
import { CreateProductVariantDto } from "./create-product-variant.dto.js";

export enum ProductPublicationStatus {
  PUBLISHED = "published",
  UNPUBLISHED = "unpublished",
}

export class CreateAdminProductDto {
  @ApiProperty({
    example: "Summer Dress",
    description: "Product name",
  })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({
    example: "Elegant summer dress",
    description: "Product description",
  })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({
    enum: ProductCondition,
    example: ProductCondition.NEW,
  })
  @IsEnum(ProductCondition)
  condition!: ProductCondition;

  @ApiPropertyOptional({
    enum: ProductPublicationStatus,
    example: ProductPublicationStatus.PUBLISHED,
    default: ProductPublicationStatus.UNPUBLISHED,
  })
  @IsOptional()
  @IsEnum(ProductPublicationStatus)
  publicationStatus?: ProductPublicationStatus;

  @ApiProperty({
    type: [CreateProductVariantDto],
    description: "Product variants. At least one variant is required.",
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @Transform(({ value }) => {
    try {
      const rows = typeof value === "string" ? JSON.parse(value) : value;
      return Array.isArray(rows)
        ? rows.map((row) => plainToInstance(CreateProductVariantDto, row))
        : rows;
    } catch {
      return value;
    }
  })
  @ValidateNested({ each: true })
  @Type(() => CreateProductVariantDto)
  variants!: CreateProductVariantDto[];
}
