import { IsPoints } from "../../../../common/decimal.js";
import { ApiProperty } from "@nestjs/swagger";
import { IsInt, Min, IsUUID, Max } from "class-validator";

export class CreateProductVariantDto {
  @ApiProperty({
    example: "550e8400-e29b-41d4-a716-446655440000",
    description: "Size ID",
  })
  @IsUUID()
  sizeId!: string;

  @ApiProperty({
    example: 100,
    description: "Variant price in points",
    minimum: 1,
  })
  @IsPoints()
  pricePoints!: string;

  @ApiProperty({
    example: 5,
    description: "Available quantity",
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  availableQty!: number;

  @ApiProperty({
    example: 12,
    description: "Minimum age in months",
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  minAgeMonths!: number;

  @ApiProperty({
    example: 24,
    description: "Maximum age in months",
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  maxAgeMonths!: number;

  @ApiProperty({
    example: 75,
    description: "Minimum height in centimeters",
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  minHeightCm!: number;

  @ApiProperty({
    example: 90,
    description: "Maximum height in centimeters",
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  maxHeightCm!: number;
}
