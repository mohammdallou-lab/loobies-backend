import { CustomerOrdersDto } from "./dto/customer-order-response.dto.js";
import { AdminOrderDetailsResponseDto } from "./dto/admin/admin-order-details-response.dto.js";
import { CreateAdminOrderDto } from "./dto/create/create-admin-order.dto.js";
import { CustomerOrderDto } from "./dto/create/create-customer-order.dto.js";
import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  Req,
  Headers,
  NotFoundException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiHeader,
  ApiCreatedResponse,
  ApiOkResponse,
} from "@nestjs/swagger";
import { isUUID } from "class-validator";
import { DataSource } from "typeorm";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { ListQueryDto, paginated } from "../../common/dto/list-query.dto.js";
import { OrdersService } from "./orders.service.js";
@ApiTags("Orders")
@Controller("orders")
export class CustomerOrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly db: DataSource,
  ) {}
  @Post()
  @ApiCreatedResponse({ type: AdminOrderDetailsResponseDto })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
    description:
      "Reuse the same UUID for a retry of the same checkout payload.",
  })
  create(
    @StrictBody() d: CustomerOrderDto,
    @Headers("idempotency-key") key: string,
    @Req() r: AuthRequest,
  ) {
    if (!key || !isUUID(key))
      throw new BadRequestException("A UUID Idempotency-Key is required");
    return this.orders.createAdminOrder(
      Object.assign(new CreateAdminOrderDto(), d, {
        userId: r.authSession.user.id,
      }),
      key,
      r.authSession.user.id,
    );
  }
  @Get() @ApiOkResponse({ type: CustomerOrdersDto }) async list(
    @StrictQuery() q: ListQueryDto,
    @Req() r: AuthRequest,
  ) {
    const rows = await this.db.query(
      `SELECT id,status,total_points AS "totalPoints",created_at AS "createdAt" FROM orders WHERE user_id=$1 ORDER BY created_at DESC,id LIMIT $2 OFFSET $3`,
      [r.authSession.user.id, q.size, (q.page - 1) * q.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM orders WHERE user_id=$1`,
      [r.authSession.user.id],
    );
    return paginated(rows, total, q.page, q.size);
  }
  @Get(":id")
  @ApiOkResponse({ type: AdminOrderDetailsResponseDto })
  async detail(@Param("id", ParseUUIDPipe) id: string, @Req() r: AuthRequest) {
    const [order] = await this.db.query(
      `SELECT id FROM orders WHERE id=$1 AND user_id=$2`,
      [id, r.authSession.user.id],
    );
    if (!order) throw new NotFoundException("Order not found");
    return this.orders.getAdminOrderById(id);
  }
}
