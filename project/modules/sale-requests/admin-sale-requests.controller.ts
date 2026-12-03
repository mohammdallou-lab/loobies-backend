import {
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";

import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from "@nestjs/swagger";
import type { Request } from "express";
import { SaleRequestsService } from "./sale-requests.service.js";
import { AdminSaleRequestsQueryDto } from "./dto/admin-sale-requests-query.dto.js";
import { UserRole } from "../users/enums/user-role.js";
import { FilesInterceptor } from "@nestjs/platform-express";
import { UpdateAdminSaleRequestDto } from "./dto/update-admin-sale-request.dto.js";
import {
  imageUploadOptions,
  MAX_IMAGES,
} from "../../common/Const/PRODUCT_LOW_STOCK_THRESHOLD.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { ApproveSaleRequestDto } from "./dto/approve-sale-request.dto.js";
import { RejectSaleRequestDto } from "./dto/reject-sale-request.dto.js";
import { SaleRequestEntity } from "./entities/sale-request.entity.js";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import {
  ReceiveSaleRequestDto,
  PublishSaleRequestDto,
} from "./dto/receive-sale-request.dto.js";

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
    role: UserRole;
  };
}
@UseGuards(AdminAuthGuard)
@ApiTags("Admin Sale Requests")
@Controller("admin/sale-requests")
export class AdminSaleRequestsController {
  constructor(private readonly saleRequestsService: SaleRequestsService) {}
  @Post(":id/confirm-receipt") receive(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: ReceiveSaleRequestDto,
    @Req() r: AuthRequest,
  ) {
    return this.saleRequestsService.receive(
      id,
      r.authSession.user.id,
      d.finalPoints,
    );
  }
  @Post(":id/publish") publish(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: PublishSaleRequestDto,
    @Req() r: AuthRequest,
  ) {
    return this.saleRequestsService.publish(id, r.authSession.user.id, d);
  }

  // ===================================================
  // 1. List All Sale Requests
  // ===================================================

  @Get()
  @ApiOperation({
    summary: "List all sale requests",
    description: `
Retrieve sale requests for administrative review.

Supports:
- Search by sale request name.
- Filter by request status.
- Pagination.
    `,
  })
  @ApiQuery({
    name: "q",
    required: false,
    type: String,
    example: "winter jacket",
  })
  @ApiQuery({
    name: "status",
    required: false,
    enum: [
      "PENDING_REVIEW",
      "APPROVED",
      "AWAITING_RECEIPT",
      "PUBLISHED",
      "REJECTED",
    ],
  })
  @ApiQuery({
    name: "page",
    required: false,
    type: Number,
    example: 1,
  })
  @ApiQuery({
    name: "size",
    required: false,
    type: Number,
    example: 20,
  })
  @ApiOkResponse({
    description: "Sale requests retrieved successfully.",
  })
  @ApiBadRequestResponse({
    description: "Invalid query parameters.",
  })
  @ApiUnauthorizedResponse({
    description: "Authentication is required.",
  })
  @ApiForbiddenResponse({
    description: "Only administrators can access this endpoint.",
  })
  async getAdminSaleRequests(
    @Req() request: AuthenticatedRequest,

    @StrictQuery()
    params: AdminSaleRequestsQueryDto,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }

    if (request.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        "Only administrators can access sale requests.",
      );
    }

    return this.saleRequestsService.getAdminSaleRequests(params);
  }

  // ==================================================
  // Get Sale Request Details
  // ==================================================

  @Get(":id")
  @ApiOperation({
    summary: "Get sale request details",
    description:
      "Retrieve a sale request with its seller and images for administrative review.",
  })
  @ApiOkResponse({
    description: "Sale request details retrieved successfully.",
  })
  @ApiUnauthorizedResponse({
    description: "Authentication is required.",
  })
  @ApiForbiddenResponse({
    description: "Only administrators can access this endpoint.",
  })
  async getAdminSaleRequestById(
    @Req() request: AuthenticatedRequest,

    @Param("id", new ParseUUIDPipe())
    id: string,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }

    if (request.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        "Only administrators can access sale requests.",
      );
    }

    return this.saleRequestsService.getAdminSaleRequestById(id);
  }

  @Patch(":id")
  @UseInterceptors(FilesInterceptor("images", MAX_IMAGES, imageUploadOptions))
  async updateAdminSaleRequest(
    @Param("id", new ParseUUIDPipe()) id: string,
    @StrictBody() dto: UpdateAdminSaleRequestDto,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ): Promise<any> {
    return this.saleRequestsService.updateAdminSaleRequest(id, dto, files);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAdminSaleRequest(
    @Param("id", new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.saleRequestsService.deleteAdminSaleRequest(id);
  }

  @Post(":id/approve")
  async approveSaleRequest(
    @Param("id", new ParseUUIDPipe()) id: string,
    @StrictBody() dto: ApproveSaleRequestDto,
  ): Promise<SaleRequestEntity> {
    return this.saleRequestsService.approveSaleRequest(id, dto);
  }

  @Post(":id/reject")
  async rejectSaleRequest(
    @Param("id", new ParseUUIDPipe()) id: string,
    @StrictBody() dto: RejectSaleRequestDto,
  ): Promise<SaleRequestEntity> {
    return this.saleRequestsService.rejectSaleRequest(id, dto);
  }
}
