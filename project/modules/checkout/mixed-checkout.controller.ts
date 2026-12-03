import {
  BadRequestException,
  Controller,
  Post,
  Get,
  Param,
  ParseUUIDPipe,
  Headers,
  Req,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
  ApiHeader,
} from "@nestjs/swagger";
import { isUUID } from "class-validator";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { MixedCheckoutDto, CheckoutViewDto } from "./mixed-checkout.dto.js";
import { MixedCheckoutService } from "./mixed-checkout.service.js";
@ApiTags("Unified checkout")
@Controller()
export class MixedCheckoutController {
  constructor(private readonly checkout: MixedCheckoutService) {}
  @Post("checkout")
  @ApiCreatedResponse({ type: CheckoutViewDto })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  create(
    @StrictBody() d: MixedCheckoutDto,
    @Headers("idempotency-key") key: string,
    @Req() r: AuthRequest,
  ) {
    if (!isUUID(key ?? ""))
      throw new BadRequestException("A UUID Idempotency-Key is required");
    return this.checkout.create(r.authSession.user.id, d, key);
  }
  @Get("checkouts/:id") @ApiOkResponse({ type: CheckoutViewDto }) detail(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.checkout.detail(r.authSession.user.id, id);
  }
}
