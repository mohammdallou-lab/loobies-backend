import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Headers as HeadersParam,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { isUUID } from "class-validator";

import { OrdersService } from "./orders.service.js";

import { AdminOrdersQueryDto } from "./dto/admin/admin-orders-query.dto.js";
import { AdminOrdersResponseDto } from "./dto/admin/admin-orders-response.dto.js";
import { AdminOrderDetailsResponseDto } from "./dto/admin/admin-order-details-response.dto.js";

import { UpdateAdminOrderStatusDto } from "./dto/create/update-admin-order-status.dto.js";
import { CreateAdminOrderDto } from "./dto/create/create-admin-order.dto.js";
import { AdminOrderProductOptionResponseDto } from "./dto/create/admin-order-product-option-response.dto.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { Admin } from "typeorm";
import { AdminAuthGuard } from "../auth/auth.guard.js";

@ApiTags("Admin Orders")
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: "Authentication is required.",
})
@ApiForbiddenResponse({
  description: "You do not have permission to access this resource.",
})
@Controller("admin/orders")
// TODO: Apply the admin auth guard once it is available, e.g.:
// @UseGuards(YourActualAdminAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ===================================================
  // 1. GET /admin/orders
  // ===================================================

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Get admin orders",
    description: "Retrieve paginated orders with filtering and sorting.",
  })
  @ApiOkResponse({
    description: "Orders retrieved successfully.",
    type: AdminOrdersResponseDto,
  })
  @ApiBadRequestResponse({
    description: "Invalid query parameters.",
  })
  @UseGuards(AdminAuthGuard)
  async getAdminOrders(
    @StrictQuery() params: AdminOrdersQueryDto,
  ): Promise<AdminOrdersResponseDto> {
    return this.ordersService.getAdminOrders(params);
  }

  // ===================================================
  // 2. GET /admin/orders/product-options
  // ===================================================

  @Get("product-options")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Get order product options",
    description:
      "Retrieve available product options for creating admin orders.",
  })
  @ApiOkResponse({
    description: "Product options retrieved successfully.",
    type: AdminOrderProductOptionResponseDto,
    isArray: true,
  })
  async getOrderProductOptions(): Promise<
    AdminOrderProductOptionResponseDto[]
  > {
    return this.ordersService.getOrderProductOptions();
  }

  // ===================================================
  // 3. GET /admin/orders/:id
  // ===================================================

  @Get(":id")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Get admin order by ID",
    description: "Retrieve complete order details using its UUID.",
  })
  @ApiParam({
    name: "id",
    description: "Order UUID.",
    type: String,
    format: "uuid",
  })
  @ApiOkResponse({
    description: "Order retrieved successfully.",
    type: AdminOrderDetailsResponseDto,
  })
  @ApiBadRequestResponse({
    description: "Invalid order UUID.",
  })
  @ApiNotFoundResponse({
    description: "Order not found.",
  })
  @UseGuards(AdminAuthGuard)
  async getAdminOrderById(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<AdminOrderDetailsResponseDto> {
    return this.ordersService.getAdminOrderById(id);
  }

  // ===================================================
  // 4. POST /admin/orders
  // ===================================================

  @Post()
  @ApiOperation({
    summary: "Create admin order",
    description:
      "Create a new order using the supplied customer and product information. Supports idempotent requests.",
  })
  @ApiHeader({
    name: "Idempotency-Key",
    description:
      "A unique UUID used to prevent duplicate order creation when a request is retried.",
    required: true,
    schema: {
      type: "string",
      format: "uuid",
    },
  })
  @ApiCreatedResponse({
    description: "Order created successfully.",
    type: AdminOrderDetailsResponseDto,
  })
  @ApiBadRequestResponse({
    description: "Invalid request body or missing/invalid Idempotency-Key.",
  })
  @ApiConflictResponse({
    description: "Idempotency key conflicts with an existing request.",
  })
  @UseGuards(AdminAuthGuard)
  async createAdminOrder(
    @HeadersParam("idempotency-key") idempotencyKey: string | undefined,
    @StrictBody() data: CreateAdminOrderDto,
  ): Promise<AdminOrderDetailsResponseDto> {
    if (!idempotencyKey || !isUUID(idempotencyKey.trim())) {
      throw new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: "A valid Idempotency-Key UUID header is required.",
        error: "Bad Request",
      });
    }

    return this.ordersService.createAdminOrder(data, idempotencyKey.trim());
  }

  // ===================================================
  // 5. PATCH /admin/orders/:id
  // ===================================================

  @Patch(":id")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Update admin order status",
    description:
      "Update an order status according to the allowed business state transitions.",
  })
  @ApiParam({
    name: "id",
    description: "Order UUID.",
    type: String,
    format: "uuid",
  })
  @ApiOkResponse({
    description: "Order status updated successfully.",
    type: AdminOrderDetailsResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      "Invalid order UUID, request body, or unsupported status transition.",
  })
  @ApiNotFoundResponse({
    description: "Order not found.",
  })
  @ApiConflictResponse({
    description:
      "Order cannot be updated because of a business rule or concurrent modification.",
  })
  @UseGuards(AdminAuthGuard)
  async updateAdminOrder(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() data: UpdateAdminOrderStatusDto,
  ): Promise<AdminOrderDetailsResponseDto> {
    return this.ordersService.updateAdminOrder(id, data);
  }

  // ===================================================
  // 6. DELETE /admin/orders/:id
  // ===================================================

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete admin order",
    description:
      "Delete an order according to the order deletion business rules.",
  })
  @ApiParam({
    name: "id",
    description: "Order UUID.",
    type: String,
    format: "uuid",
  })
  @ApiNoContentResponse({
    description: "Order deleted successfully.",
  })
  @ApiBadRequestResponse({
    description: "Invalid order UUID.",
  })
  @ApiNotFoundResponse({
    description: "Order not found.",
  })
  @ApiConflictResponse({
    description:
      "Order cannot be deleted because of its current state or related business constraints.",
  })
  @UseGuards(AdminAuthGuard)
  async deleteAdminOrder(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.ordersService.deleteAdminOrder(id);
  }
}
