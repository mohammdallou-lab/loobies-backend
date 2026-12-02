import { ApiProperty } from "@nestjs/swagger";

import { ProductResponseDto } from "./product-response.dto.js";

export class AdminProductDetailsResponseDto {
  @ApiProperty({
    type: () => ProductResponseDto,
  })
  data!: ProductResponseDto;

  @ApiProperty({
    type: () => [Object],
    description: "Product activity history",
  })
  activity!: Record<string, unknown>[];

  @ApiProperty({
    type: () => [Object],
    description: "Product order history",
  })
  orderHistory!: Record<string, unknown>[];
}
