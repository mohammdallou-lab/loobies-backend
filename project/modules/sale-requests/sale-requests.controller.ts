import {
  BadRequestException,
  Controller,
  Get,
  Header,
  ForbiddenException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";

import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { FilesInterceptor } from "@nestjs/platform-express";

import { SaleRequestsService } from "./sale-requests.service.js";

import { CreateSaleRequestDto } from "./dto/create-sale-request.dto.js";

import { UserRole } from "../users/enums/user-role.js";
import {
  imageUploadOptions,
  MAX_IMAGES,
} from "../../common/Const/PRODUCT_LOW_STOCK_THRESHOLD.js";
import { SubmitSaleDeliveryDto } from "./dto/submit-sale-delivery.dto.js";
import { AcceptSalePriceDto } from "./dto/accept-sale-price.dto.js";
import { SaleRequestEntity } from "./entities/sale-request.entity.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { imageResponse } from "../../common/image-response.js";

@ApiTags("Sale Requests")
@Controller("me/sale-requests")
export class SaleRequestsController {
  constructor(private readonly saleRequestsService: SaleRequestsService) {}
  @Get() mine(@Req() request: AuthRequest) {
    return this.saleRequestsService.getMySaleRequests(
      request.authSession.user.id,
    );
  }
  @Get(":id/images/:image")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async image(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("image", ParseUUIDPipe) image: string,
    @Req() r: AuthRequest,
  ) {
    return imageResponse(
      await this.saleRequestsService.image(
        id,
        image,
        r.authSession.user.id,
        r.authSession.user.role === "ADMIN",
      ),
    );
  }

  // ===================================================
  // 1. Create Sale Request
  // ===================================================

  @Post()
  @ApiOperation({
    summary: "Create sale request",
    description: `
Submit a new product sale request for administrative review.

The authenticated user's ID is extracted from the access token.
The seller ID must not be provided in the request body.

The request accepts product information and up to 5 images
using multipart/form-data.

New requests are created with the PENDING_REVIEW status.
Product pricing and publication status are determined later
by the administrative workflow.
    `,
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    description: "Sale request information and product images.",
    schema: {
      type: "object",

      required: [
        "name",
        "condition",
        "stock",
        "minAge",
        "maxAge",
        "minHeight",
        "maxHeight",
        "images",
      ],

      properties: {
        name: {
          type: "string",
          maxLength: 255,
          example: "Children's winter jacket",
        },

        description: {
          type: "string",
          maxLength: 5000,
          example: "A warm winter jacket in excellent condition.",
        },

        condition: {
          type: "string",
          enum: ["new", "used"],
          example: "new",
        },

        stock: {
          type: "integer",
          minimum: 1,
          maximum: 100000,
          example: 10,
        },

        minAge: {
          type: "integer",
          minimum: 0,
          maximum: 600,
          example: 12,
        },

        maxAge: {
          type: "integer",
          minimum: 0,
          maximum: 600,
          example: 36,
        },

        minHeight: {
          type: "integer",
          minimum: 1,
          maximum: 300,
          example: 75,
        },

        maxHeight: {
          type: "integer",
          minimum: 1,
          maximum: 300,
          example: 100,
        },

        images: {
          type: "array",

          items: {
            type: "string",
            format: "binary",
          },

          minItems: 1,
          maxItems: MAX_IMAGES,
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: "Sale request created successfully and submitted for review.",
  })
  @ApiBadRequestResponse({
    description:
      "Invalid sale request data, missing images, unsupported image format, or image size limit exceeded.",
  })
  @ApiUnauthorizedResponse({
    description: "Authentication is required.",
  })
  @ApiForbiddenResponse({
    description: "Only users with the USER role can create sale requests.",
  })
  @UseInterceptors(FilesInterceptor("images", MAX_IMAGES, imageUploadOptions))
  async create(
    @Req()
    request: AuthRequest,

    @StrictBody()
    dto: CreateSaleRequestDto,

    @UploadedFiles()
    files: Express.Multer.File[],
  ) {
    if (!request.user) {
      throw new ForbiddenException();
    }

    if (request.user.role !== UserRole.USER) {
      throw new ForbiddenException("Only users can create sale requests.");
    }

    if (!files || files.length === 0) {
      throw new BadRequestException(
        "At least one sale request image is required.",
      );
    }

    return this.saleRequestsService.create(
      request.authSession.user.id,
      dto,
      files,
    );
  }
  @Put(":id/delivery")
  async submitSaleDelivery(
    @Param("id", new ParseUUIDPipe()) id: string,
    @StrictBody() dto: SubmitSaleDeliveryDto,
    @Req() request: AuthRequest,
  ): Promise<SaleRequestEntity> {
    return this.saleRequestsService.submitSaleDelivery(
      id,
      request.user.sub,
      dto,
    );
  }

  @Post(":id/accept-price")
  acceptPrice(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: AcceptSalePriceDto,
    @Req() request: AuthRequest,
  ) {
    return this.saleRequestsService.acceptPrice(id, request.user.sub, dto);
  }

  @Post(":id/reject-price")
  rejectPrice(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: AuthRequest,
  ) {
    return this.saleRequestsService.rejectPrice(id, request.user.sub);
  }
  @Get(":id/history")
  history(@Param("id", ParseUUIDPipe) id: string, @Req() request: AuthRequest) {
    return this.saleRequestsService.history(id, request.user.sub);
  }
  @Get(":id")
  detail(@Param("id", ParseUUIDPipe) id: string, @Req() request: AuthRequest) {
    return this.saleRequestsService.getAdminSaleRequestById(
      id,
      request.user.sub,
    );
  }
}
