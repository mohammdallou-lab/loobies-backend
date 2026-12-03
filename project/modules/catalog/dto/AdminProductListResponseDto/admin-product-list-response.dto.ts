import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ProductStatsDto } from "../ProductStatsDto/product-stats.dto.js";
import { ProductModelResponseDto } from "../responses/product-model-response.dto.js";

export class AdminProductListResponseDto {
  @ApiProperty({
    type: () => [ProductModelResponseDto],
  })
  rows!: ProductModelResponseDto[];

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
