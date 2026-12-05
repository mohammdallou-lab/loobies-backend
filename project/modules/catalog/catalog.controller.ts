import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";

import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiNotFoundResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
} from "@nestjs/swagger";

import { FileFieldsInterceptor } from "@nestjs/platform-express";

import type { Response } from "express";

import { GetAdminProductsQueryDto } from "./dto/Query DTO/get-admin-products-query.dto.js";
import { AdminProductListResponseDto } from "./dto/AdminProductListResponseDto/admin-product-list-response.dto.js";
import { ProductModelResponseDto } from "./dto/responses/product-model-response.dto.js";
import { CreateAdminProductDto } from "./dto/AdminProductListResponseDto/create-admin-product.dto.js";
import { UpdateAdminProductDto } from "./dto/AdminProductListResponseDto/update-admin-product.dto.js";
import { ProductActionDto } from "./dto/AdminProductListResponseDto/product-action.dto.js";

import { CatalogAdminService } from "./catalog.service.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import {
  imageUploadOptions,
  MAX_IMAGES,
} from "../../common/Const/PRODUCT_LOW_STOCK_THRESHOLD.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";

interface ProductUploadedFiles {
  images?: Express.Multer.File[];
  newImages?: Express.Multer.File[];
}

// =====================================================
// Controller
// =====================================================

@ApiTags("Admin Products")
@Controller("admin/products")
@UseGuards(AdminAuthGuard)
export class CatalogController {
  constructor(private readonly productsAdminService: CatalogAdminService) {}

  // ===================================================
  // 1. Get Admin Products
  // ===================================================

  @Get()
  @ApiOperation({
    summary: "Get admin products",
    description:
      "Retrieve paginated admin products with filtering, sorting, and statistics.",
  })
  @ApiOkResponse({ type: AdminProductListResponseDto })
  @ApiBadRequestResponse({ description: "Invalid query parameters." })
  getAdminProducts(@StrictQuery() params: GetAdminProductsQueryDto) {
    return this.productsAdminService.getAdminProducts(params, {
      includeStats: true,
    });
  }

  // ===================================================
  // 2. Export Admin Products
  // ===================================================

  @Get("export")
  @ApiOperation({
    summary: "Export admin products as CSV",
    description:
      "Export products matching the supplied filters and sorting criteria.",
  })
  @ApiProduces("text/csv")
  @ApiOkResponse({
    description: "CSV file containing matching products.",
    schema: { type: "string", format: "binary" },
  })
  async exportAdminProducts(
    @StrictQuery() params: GetAdminProductsQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const csv = await this.productsAdminService.exportAdminProducts(params);

    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader(
      "Content-Disposition",
      'attachment; filename="products-export.csv"',
    );

    return csv;
  }

  // ===================================================
  // 3. Get Admin Product By ID
  // ===================================================

  @Get(":id")
  @ApiOperation({
    summary: "Get admin product by ID",
    description: "Retrieve a single product using the Product Model response.",
  })
  @ApiParam({ name: "id", type: String, format: "uuid" })
  @ApiOkResponse({ type: ProductModelResponseDto })
  @ApiBadRequestResponse({ description: "Invalid product UUID." })
  async getAdminProductById(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ProductModelResponseDto> {
    return this.productsAdminService.getAdminProductById(id);
  }

  // ===================================================
  // 4. Create Admin Product
  // ===================================================

  @Post()
  @ApiOperation({
    summary: "Create admin product",
    description: "Create a product with variants and multiple images.",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["name", "description", "condition", "variants", "images"],
      properties: {
        name: { type: "string" },
        description: { type: "string" },
        condition: { type: "string", enum: ["NEW", "USED"] },
        publicationStatus: {
          type: "string",
          enum: ["published", "unpublished"],
        },
        variants: {
          type: "string",
          example: JSON.stringify([
            {
              sizeId: "550e8400-e29b-41d4-a716-446655440000",
              pricePoints: "100.75",
              availableQty: 5,
              minAgeMonths: 12,
              maxAgeMonths: 24,
              minHeightCm: 75,
              maxHeightCm: 90,
            },
          ]),
        },
        images: {
          type: "array",
          items: { type: "string", format: "binary" },
          maxItems: MAX_IMAGES,
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: "Product created successfully.",
    type: ProductModelResponseDto,
  })
  @ApiBadRequestResponse({ description: "Invalid product data or images." })
  @UseInterceptors(
    FileFieldsInterceptor(
      [{ name: "images", maxCount: MAX_IMAGES }],
      imageUploadOptions,
    ),
  )
  async createAdminProduct(
    @StrictBody() dto: CreateAdminProductDto,
    @UploadedFiles() files: ProductUploadedFiles,
    @Req() request: AuthRequest,
  ) {
    const images = files?.images ?? [];

    if (images.length === 0) {
      throw new BadRequestException("At least one product image is required.");
    }

    return this.productsAdminService.createAdminProduct(
      dto,
      images,
      request.authSession.user.id,
    );
  }

  // ===================================================
  // 5. Update Admin Product
  // ===================================================

  @Patch(":id")
  @ApiOperation({
    summary: "Update admin product",
    description:
      "Update product information, retain or remove existing images, and upload new images.",
  })
  @ApiConsumes("application/json", "multipart/form-data")
  @ApiParam({ name: "id", type: String, format: "uuid" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        description: { type: "string" },
        condition: { type: "string", enum: ["new", "used"] },
        price: { type: "string", example: "100.75" },
        stock: { type: "integer" },
        minAge: { type: "integer" },
        maxAge: { type: "integer" },
        minHeight: { type: "integer" },
        maxHeight: { type: "integer" },
        publicationStatus: {
          type: "string",
          enum: ["published", "unpublished"],
        },
        retainedImages: {
          type: "array",
          items: { type: "string", format: "uuid" },
          description:
            "IDs of the existing images to keep. Omit to keep all. For multipart, send repeated values or a JSON array string. Send [] with replacement images to keep none.",
        },
        newImages: {
          type: "array",
          items: { type: "string", format: "binary" },
          maxItems: MAX_IMAGES,
        },
      },
    },
  })
  @ApiOkResponse({
    description: "Product updated successfully.",
    type: ProductModelResponseDto,
  })
  @ApiBadRequestResponse({ description: "Invalid product data or images." })
  @UseInterceptors(
    FileFieldsInterceptor(
      [{ name: "newImages", maxCount: MAX_IMAGES }],
      imageUploadOptions,
    ),
  )
  async updateAdminProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: UpdateAdminProductDto,
    @UploadedFiles() files: ProductUploadedFiles,
  ) {
    return this.productsAdminService.updateAdminProduct(
      id,
      dto,
      files?.newImages ?? [],
    );
  }

  // ===================================================
  // 6. Perform Product Action
  // ===================================================

  @Post(":id/actions")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Perform product action",
    description:
      "archive moves a product to ARCHIVED. restore moves it from ARCHIVED to DRAFT for preview. publish moves DRAFT or INACTIVE to ACTIVE. approve also moves DRAFT to ACTIVE. hide moves ACTIVE to INACTIVE.",
  })
  @ApiParam({ name: "id", type: String, format: "uuid" })
  @ApiBody({ type: ProductActionDto })
  @ApiOkResponse({
    description: "Product action performed successfully.",
    type: ProductModelResponseDto,
  })
  @ApiBadRequestResponse({
    description: "Invalid product identifier or action.",
  })
  @ApiNotFoundResponse({ description: "Product not found." })
  @ApiConflictResponse({ description: "The action is unavailable for the current product status." })
  async performProductAction(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: ProductActionDto,
  ) {
    return this.productsAdminService.performProductAction(id, dto.action);
  }
}
