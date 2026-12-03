import { ApiProperty } from "@nestjs/swagger";

import { ProductCondition } from "../../enum/ProductCondition.enum.js";
import { ProductStatus } from "../../enum/productStatus.enum.js";

import { ProductImageResponseDto } from "./product-image-response.dto.js";
import { ProductVariantResponseDto } from "./product-variant-response.dto.js";

export class ProductResponseDto {
  @ApiProperty({
    example: "uuid-product",
  })
  id!: string;

  @ApiProperty({
    example: "Cotton T-Shirt",
  })
  name!: string;

  @ApiProperty({
    example: "Comfortable cotton T-shirt for children",
    nullable: true,
  })
  description!: string | null;

  @ApiProperty({
    enum: ProductCondition,
    example: ProductCondition.NEW,
  })
  condition!: ProductCondition;

  @ApiProperty({
    enum: ProductStatus,
    example: ProductStatus.ACTIVE,
  })
  status!: ProductStatus;

  @ApiProperty({
    example: "uuid-seller",
  })
  sellerId!: string;

  @ApiProperty({
    type: () => [ProductImageResponseDto],
  })
  images!: ProductImageResponseDto[];

  @ApiProperty({
    type: () => [ProductVariantResponseDto],
  })
  variants!: ProductVariantResponseDto[];

  @ApiProperty({
    example: "2026-11-30T10:00:00.000Z",
    format: "date-time",
  })
  createdAt!: Date;

  @ApiProperty({
    example: "2026-11-30T12:00:00.000Z",
    format: "date-time",
  })
  updatedAt!: Date;
}
