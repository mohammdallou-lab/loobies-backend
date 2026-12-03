import {
  PublicProductDto,
  PublicProductsDto,
} from "./dto/responses/public-product-response.dto.js";
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  NotFoundException,
} from "@nestjs/common";
import { ApiTags, ApiOkResponse } from "@nestjs/swagger";
import { Public } from "../auth/public.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { GetAdminProductsQueryDto } from "./dto/Query DTO/get-admin-products-query.dto.js";
import { CatalogAdminService } from "./catalog.service.js";
import { ProductStatus } from "./enum/productStatus.enum.js";
import type { ProductModelResponseDto } from "./dto/responses/product-model-response.dto.js";
function storefront(product: ProductModelResponseDto) {
  const { sellerId: _id, sellerName: _name, ...publicProduct } = product;
  return publicProduct;
}
@Public()
@ApiTags("Products")
@Controller("products")
export class PublicCatalogController {
  constructor(private readonly catalog: CatalogAdminService) {}
  @Get() @ApiOkResponse({ type: PublicProductsDto }) async list(
    @StrictQuery() q: GetAdminProductsQueryDto,
  ) {
    const result = await this.catalog.getAdminProducts(
      Object.assign(new GetAdminProductsQueryDto(), q, {
        status: ProductStatus.ACTIVE,
      }),
    );
    return { ...result, rows: result.rows.map(storefront) };
  }
  @Get(":id") @ApiOkResponse({ type: PublicProductDto }) async detail(
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const product = await this.catalog.getAdminProductById(id);
    if (product.status !== ProductStatus.ACTIVE)
      throw new NotFoundException("Product not found");
    return storefront(product);
  }
}
