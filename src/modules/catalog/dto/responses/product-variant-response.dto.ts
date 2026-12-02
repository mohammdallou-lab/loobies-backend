import { ApiProperty } from "@nestjs/swagger";

export class ProductVariantResponseDto {
  @ApiProperty({
    example: "TSHIRT-RED-2Y",
  })
  sku!: string;

  @ApiProperty({
    example: 150,
    description: "Price in points",
  })
  pricePoints!: number;

  @ApiProperty({
    example: 10,
  })
  availableQty!: number;

  @ApiProperty({
    example: 12,
    nullable: true,
  })
  minAgeMonths!: number | null;

  @ApiProperty({
    example: 36,
    nullable: true,
  })
  maxAgeMonths!: number | null;

  @ApiProperty({
    example: 80,
    nullable: true,
  })
  minHeightCm!: number | null;

  @ApiProperty({
    example: 100,
    nullable: true,
  })
  maxHeightCm!: number | null;

  @ApiProperty({
    example: "uuid-size",
    description: "Size identifier",
  })
  sizeId!: string;
}
