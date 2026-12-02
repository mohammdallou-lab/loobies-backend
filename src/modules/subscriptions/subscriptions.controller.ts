import {
  PlanViewDto,
  SubscriptionDetailDto,
  SubscriptionListDto,
  SubscriptionBoxDto,
  ExchangeViewDto,
  KeepPurchaseDto,
} from "./subscription-responses.dto.js";
import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiHeader,
  ApiTags,
  ApiOkResponse,
  ApiCreatedResponse,
} from "@nestjs/swagger";
import { isUUID } from "class-validator";
import { Public } from "../auth/public.decorator.js";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { ListQueryDto } from "../../common/dto/list-query.dto.js";
import { SubscriptionsService } from "./subscriptions.service.js";
import {
  PlanInputDto,
  SubscribeDto,
  RenewSubscriptionDto,
  BoxTransitionDto,
  CurateBoxDto,
  ExchangeInputDto,
  ExchangeActionDto,
} from "./subscriptions.dto.js";
function key(value: string) {
  if (!isUUID(value ?? ""))
    throw new BadRequestException("A UUID Idempotency-Key is required");
  return value;
}
@ApiTags("Subscriptions")
@Controller()
export class SubscriptionsController {
  constructor(private readonly service: SubscriptionsService) {}
  @Public()
  @Get("plans")
  @ApiOkResponse({ type: PlanViewDto, isArray: true })
  plans() {
    return this.service.plans();
  }
  @Get("subscriptions")
  @ApiOkResponse({ type: SubscriptionListDto })
  list(@StrictQuery() q: ListQueryDto, @Req() r: AuthRequest) {
    return this.service.list(q, r.authSession.user.id);
  }
  @Post("subscriptions")
  @ApiCreatedResponse({ type: SubscriptionDetailDto })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  create(
    @StrictBody() d: SubscribeDto,
    @Headers("idempotency-key") k: string,
    @Req() r: AuthRequest,
  ) {
    return this.service.subscribe(r.authSession.user.id, d, key(k));
  }
  @Get("subscriptions/:id")
  @ApiOkResponse({ type: SubscriptionDetailDto })
  detail(@Param("id", ParseUUIDPipe) id: string, @Req() r: AuthRequest) {
    return this.service.detail(id, r.authSession.user.id);
  }
  @Post("subscriptions/:id/renew")
  @ApiCreatedResponse({ type: SubscriptionDetailDto })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  renew(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: RenewSubscriptionDto,
    @Headers("idempotency-key") k: string,
    @Req() r: AuthRequest,
  ) {
    return this.service.renew(r.authSession.user.id, id, d, key(k));
  }
  @Post("subscriptions/:id/close")
  @ApiCreatedResponse({ type: SubscriptionDetailDto })
  close(@Param("id", ParseUUIDPipe) id: string, @Req() r: AuthRequest) {
    return this.service.close(r.authSession.user.id, id);
  }
  @Post("subscription-boxes/:id/items/:item/keep")
  @ApiCreatedResponse({ type: KeepPurchaseDto })
  keep(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("item", ParseUUIDPipe) item: string,
    @Req() r: AuthRequest,
  ) {
    return this.service.keep(r.authSession.user.id, id, item);
  }
  @Post("subscription-boxes/:id/exchanges")
  @ApiCreatedResponse({ type: ExchangeViewDto })
  exchange(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: ExchangeInputDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.requestExchange(r.authSession.user.id, id, d.sizeId);
  }
}
@ApiTags("Admin Subscriptions")
@Controller("admin")
@UseGuards(AdminAuthGuard)
export class AdminSubscriptionsController {
  constructor(private readonly service: SubscriptionsService) {}
  @Get("plans")
  @ApiOkResponse({ type: PlanViewDto, isArray: true })
  plans() {
    return this.service.plans(true);
  }
  @Post("plans")
  @ApiCreatedResponse({ type: PlanViewDto })
  plan(@StrictBody() d: PlanInputDto) {
    return this.service.savePlan(d);
  }
  @Put("plans/:id")
  @ApiOkResponse({ type: PlanViewDto })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: PlanInputDto,
  ) {
    return this.service.savePlan(d, id);
  }
  @Get("subscriptions")
  @ApiOkResponse({ type: SubscriptionListDto })
  list(@StrictQuery() q: ListQueryDto) {
    return this.service.list(q);
  }
  @Get("subscriptions/:id")
  @ApiOkResponse({ type: SubscriptionDetailDto })
  detail(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.detail(id);
  }
  @Put("subscription-boxes/:id/items")
  @ApiOkResponse({ type: SubscriptionBoxDto })
  curate(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: CurateBoxDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.curateBox(id, d.unitIds, r.authSession.user.id);
  }
  @Patch("subscription-boxes/:id")
  @ApiOkResponse({ type: SubscriptionBoxDto })
  transition(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: BoxTransitionDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.transitionBox(id, d.status, r.authSession.user.id);
  }
  @Post("exchanges/:id/actions")
  @ApiCreatedResponse({ type: ExchangeViewDto })
  exchange(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: ExchangeActionDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.exchangeAction(id, d.action, r.authSession.user.id);
  }
}
