import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ProductStatsDto } from "../ProductStatsDto/product-stats.dto.js";
import { ProductResponseDto } from "../responses/product-response.dto.js";

export class AdminProductListResponseDto {
  @ApiProperty({
    type: () => [ProductResponseDto],
  })
  rows!: ProductResponseDto[];

  @ApiProperty({ example: 120 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 12 })
  pages!: number;

  @ApiProperty({ example: 10 })
  size!: number;

  @ApiPropertyOptional({
    type: () => ProductStatsDto,
  })
  stats?: ProductStatsDto;
}
