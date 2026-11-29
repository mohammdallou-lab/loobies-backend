import { Transform, Type } from "class-transformer";

import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from "class-validator";

import { ProductCondition } from "../enum/ProductCondition.enum.js";
import { CreateAdminProductVariantDto } from "./create-admin-product-variant.dto.js";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

const parseJson = (value: unknown): unknown => {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value) as unknown;
  } catch {
    // Keep the invalid value so @IsArray rejects it.
    return value;
  }
};

export class CreateAdminProductDto {
  @ApiProperty({
    description: "Product name.",
    example: "Winter Jacket",
    minLength: 1,
  })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty({
    description: "Product description.",
    example: "Warm winter jacket for children.",
    minLength: 1,
  })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiProperty({
    description: "Product condition.",
    enum: ProductCondition,
    example: ProductCondition.NEW,
  })
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toUpperCase() : value,
  )
  @IsIn([ProductCondition.NEW, ProductCondition.USED])
  condition!: ProductCondition;

  @ApiPropertyOptional({
    description: "Requested publication status.",
    enum: ["published", "unpublished"],
    example: "published",
    default: "unpublished",
  })
  @IsOptional()
  @IsIn(["published", "unpublished"])
  publicationStatus?: "published" | "unpublished";

  @ApiProperty({
    description:
      "JSON-encoded array of product variants. Each variant must reference an active size.",
    type: "string",
    example:
      '[{"sizeId":"550e8400-e29b-41d4-a716-446655440000","price":150,"stock":25,"minAge":6,"maxAge":24,"minHeight":60,"maxHeight":90}]',
  })
  @Transform(({ value }) => parseJson(value))
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminProductVariantDto)
  variants!: CreateAdminProductVariantDto[];
}
