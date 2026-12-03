import { OmitType, ApiPropertyOptional } from "@nestjs/swagger";
import { ProductModelResponseDto } from "./product-model-response.dto.js";
import { PageResponseDto } from "../../../../common/dto/page-response.dto.js";
import { ProductStatsDto } from "../ProductStatsDto/product-stats.dto.js";

export class PublicProductDto extends OmitType(ProductModelResponseDto, [
  "sellerId",
  "sellerName",
] as const) {}
export class PublicProductsDto extends PageResponseDto {
  rows!: PublicProductDto[];
  @ApiPropertyOptional({ type: () => ProductStatsDto }) stats?: ProductStatsDto;
}
