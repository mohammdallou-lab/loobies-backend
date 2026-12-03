import { Controller, Post, Req, UseGuards, HttpCode } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import type { AuthRequest } from "./auth.guard.js";
import { WorkerAccess } from "./auth.guard.js";
import { Public } from "./public.decorator.js";
import { AccountActionsService } from "./account-actions.service.js";
import {
  ResetRequestDto,
  ResetCompleteDto,
  ChangePasswordDto,
  ChangeEmailRequestDto,
  ChangePhoneRequestDto,
  ActionCodeDto,
} from "./account-actions.dto.js";
@ApiTags("Account security")
@WorkerAccess()
@Controller("api/v1/auth")
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 10, ttl: 60000 } })
export class AccountActionsController {
  constructor(private readonly actions: AccountActionsService) {}
  @Public() @Post("password-reset/request") request(
    @StrictBody() d: ResetRequestDto,
  ) {
    return this.actions.requestReset(d);
  }
  @Public() @Post("password-reset/complete") @HttpCode(200) reset(
    @StrictBody() d: ResetCompleteDto,
  ) {
    return this.actions.complete(
      d.challengeId,
      d.code,
      "password-reset",
      d.newPassword,
    );
  }
  @Post("password/change") @HttpCode(200) change(
    @StrictBody() d: ChangePasswordDto,
    @Req() r: AuthRequest,
  ) {
    return this.actions.changePassword(
      r.authSession.user.id,
      d.currentPassword,
      d.newPassword,
    );
  }
  @Post("email-change/request") email(
    @StrictBody() d: ChangeEmailRequestDto,
    @Req() r: AuthRequest,
  ) {
    return this.actions.requestIdentity(
      r.authSession.user.id,
      d.currentPassword,
      "change-email",
      d.email,
    );
  }
  @Post("phone-change/request") phone(
    @StrictBody() d: ChangePhoneRequestDto,
    @Req() r: AuthRequest,
  ) {
    return this.actions.requestIdentity(
      r.authSession.user.id,
      d.currentPassword,
      "change-phone",
      d.phoneNumber,
    );
  }
  @Post("email-change/complete") @HttpCode(200) emailComplete(
    @StrictBody() d: ActionCodeDto,
    @Req() r: AuthRequest,
  ) {
    return this.actions.complete(
      d.challengeId,
      d.code,
      "change-email",
      undefined,
      r.authSession.user.id,
    );
  }
  @Post("phone-change/complete") @HttpCode(200) phoneComplete(
    @StrictBody() d: ActionCodeDto,
    @Req() r: AuthRequest,
  ) {
    return this.actions.complete(
      d.challengeId,
      d.code,
      "change-phone",
      undefined,
      r.authSession.user.id,
    );
  }
}
