import { ApiProperty } from "@nestjs/swagger";

export class ProductImageResponseDto {
  @ApiProperty({
    example: "products/uuid/image-1.webp",
    description: "Image storage key",
  })
  storageKey!: string;

  @ApiProperty({
    example: 0,
    description: "Image display order",
  })
  sortOrder!: number;
}
