import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiOkResponse, ApiProduces, ApiTags } from "@nestjs/swagger";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { imageResponse } from "../../common/image-response.js";
import {
  AdminAuthGuard,
  DeliveryWorkerGuard,
  WorkerAccess,
} from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import {
  AssignWorkerDto,
  ConfirmDeliveryReceiptDto,
  DeliveryQueryDto,
  ProvisionDeliveryWorkerDto,
  RefuseDeliveryReceiptDto,
} from "./delivery.dto.js";
import { DeliveryService } from "./delivery.service.js";

@ApiTags("Delivery worker")
@Controller("delivery/tasks")
@WorkerAccess()
@UseGuards(DeliveryWorkerGuard)
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get()
  list(@StrictQuery() query: DeliveryQueryDto, @Req() request: AuthRequest) {
    return this.delivery.list(query, request.user.sub);
  }

  @Get(":id")
  detail(@Param("id", ParseUUIDPipe) id: string, @Req() request: AuthRequest) {
    return this.delivery.detail(id, request.user.sub);
  }

  @Get(":id/images/:imageId")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiProduces("image/jpeg", "image/png", "image/webp")
  @ApiOkResponse({ schema: { type: "string", format: "binary" } })
  async image(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("imageId", ParseUUIDPipe) imageId: string,
    @Req() request: AuthRequest,
  ) {
    return imageResponse(
      await this.delivery.image(id, imageId, request.user.sub),
    );
  }

  @Post(":id/start")
  start(@Param("id", ParseUUIDPipe) id: string, @Req() request: AuthRequest) {
    return this.delivery.start(id, request.user.sub);
  }

  @Post(":id/confirm-receipt")
  receipt(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: ConfirmDeliveryReceiptDto,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.receipt(id, request.user.sub, dto);
  }

  @Post(":id/refuse-receipt")
  refuse(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: RefuseDeliveryReceiptDto,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.refuse(id, request.user.sub, dto.reason);
  }

  @Post(":id/complete")
  complete(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.complete(id, request.user.sub);
  }
}

@ApiTags("Admin delivery")
@Controller("admin")
@UseGuards(AdminAuthGuard)
export class AdminDeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get("delivery-workers")
  workers() {
    return this.delivery.workers();
  }

  @Post("delivery-workers")
  provision(
    @StrictBody() dto: ProvisionDeliveryWorkerDto,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.provision(dto.email, request.user.sub);
  }

  @Get("delivery-tasks")
  tasks(@StrictQuery() query: DeliveryQueryDto) {
    return this.delivery.list(query);
  }

  @Put("sale-requests/:id/assignment")
  sale(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: AssignWorkerDto,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.assign(
      "sale_pickup",
      id,
      dto.workerId,
      request.user.sub,
    );
  }

  @Put("orders/:id/assignment")
  order(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: AssignWorkerDto,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.assign(
      "order_delivery",
      id,
      dto.workerId,
      request.user.sub,
    );
  }

  @Put("rentals/:id/assignment")
  rental(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: AssignWorkerDto,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.assign(
      "rental_delivery",
      id,
      dto.workerId,
      request.user.sub,
    );
  }

  @Put("rentals/:id/return-assignment")
  rentalReturn(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() dto: AssignWorkerDto,
    @Req() request: AuthRequest,
  ) {
    return this.delivery.assign(
      "rental_return",
      id,
      dto.workerId,
      request.user.sub,
    );
  }
}
