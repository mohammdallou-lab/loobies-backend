import { ApiProperty } from "@nestjs/swagger";
import { ProductStatus } from "../../enum/productStatus.enum.js";

export class ProductStatsDto {
  @ApiProperty({ example: 120 })
  total!: number;

  @ApiProperty({ example: 80 })
  active!: number;

  @ApiProperty({ example: 15 })
  inactive!: number;

  @ApiProperty({ example: 20 })
  draft!: number;

  @ApiProperty({ example: 5 })
  archived!: number;

  @ApiProperty({ example: 75 })
  inStock!: number;

  @ApiProperty({ example: 30 })
  lowStock!: number;

  @ApiProperty({ example: 15 })
  outOfStock!: number;
}
