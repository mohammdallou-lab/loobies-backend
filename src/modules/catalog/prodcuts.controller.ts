import {
  Body,
  Controller,
  Get,
  NotImplementedException,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";

import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";

import { FilesInterceptor } from "@nestjs/platform-express";

import { ProductsService } from "./products.service.js";
import { AdminProductQueryDto } from "./dto/admin-product-query.dto.js";
import { CreateAdminProductDto } from "./dto/create-admin-product.dto.js";
import type { UploadedProductImage } from "../../common/interface/storage/product-image-storage.port.js";

@ApiTags("Admin Products")
@Controller("admin/products")
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: "Get admin products",
    description: "Retrieve products with filtering, sorting, and pagination.",
  })
  @ApiBearerAuth("access-token")
  @ApiResponse({
    status: 200,
    description: "Products retrieved successfully.",
  })
  @ApiResponse({
    status: 400,
    description: "Invalid query parameters.",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized.",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden.",
  })
  async getAdminProducts(@Query() query: AdminProductQueryDto) {
    return this.productsService.getAdminProducts(query);
  }

  @Post()
  @ApiOperation({
    summary: "Create a product",
    description:
      "Create a product with variants and images using multipart/form-data.",
  })
  @ApiBearerAuth("access-token")
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["name", "description", "condition", "variants", "images"],
      properties: {
        name: {
          type: "string",
          example: "Winter Jacket",
        },
        description: {
          type: "string",
          example: "Warm winter jacket for children.",
        },
        condition: {
          type: "string",
          enum: ["NEW", "USED"],
          example: "NEW",
        },
        publicationStatus: {
          type: "string",
          enum: ["published", "unpublished"],
          example: "published",
        },
        variants: {
          type: "string",
          description: "JSON-encoded array of product variants.",
          example:
            '[{"sizeId":"550e8400-e29b-41d4-a716-446655440000","price":150,"stock":25,"minAge":6,"maxAge":24,"minHeight":60,"maxHeight":90}]',
        },
        images: {
          type: "array",
          items: {
            type: "string",
            format: "binary",
          },
          minItems: 1,
          maxItems: 5,
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: "Product created successfully.",
  })
  @ApiResponse({
    status: 400,
    description: "Invalid product data or uploaded images.",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized.",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden.",
  })
  @UseInterceptors(
    FilesInterceptor("images", 5, {
      limits: {
        files: 5,
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  createAdminProduct(
    @Body() dto: CreateAdminProductDto,
    @UploadedFiles() files: UploadedProductImage[],
  ): never {
    // TODO(AUTH-INTEGRATION):
    // 1. Apply the project's real AccessToken/Admin authorization guards.
    // 2. Inject the authenticated admin using the project's real CurrentUser decorator.
    // 3. Pass authenticatedAdmin.id as sellerId.

    throw new NotImplementedException(
      "Admin authentication integration is required before enabling product creation.",
    );
  }
}
