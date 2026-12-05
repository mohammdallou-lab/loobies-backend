import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { SkipThrottle, Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RegisterUserDto } from "../users/dto/registeruser.dto.js";
import { LoginByEmailDto } from "../users/dto/logInUserByEmaildto.js";
import { LoginByPhonenumberDto } from "../users/dto/loginUserByPhonenumer.dto.js";
import { Public } from "./public.decorator.js";
import { RefreshTokenDto } from "./refresh-token.dto.js";
import type { AuthRequest } from "./auth.guard.js";
import { WorkerAccess } from "./auth.guard.js";
import { ResendOtpDto, VerifyOtpDto } from "./otp.dto.js";
import { OtpService } from "./otp.service.js";
import { AuthService } from "./auth.service.js";

@ApiTags("Auth")
@WorkerAccess()
@UseGuards(ThrottlerGuard)
@Controller("api/v1")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly otp: OtpService,
  ) {}

  @Public()
  @Post("auth/register")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async register(@Body() dto: RegisterUserDto) {
    const profile = await this.auth.register(dto);
    try {
      const verification = await this.otp.request(
        profile.id,
        profile.email ? "email" : "whatsapp",
      );
      return { ...profile, verification };
    } catch (error) {
      if (
        error instanceof HttpException &&
        [HttpStatus.TOO_MANY_REQUESTS, HttpStatus.SERVICE_UNAVAILABLE].includes(
          error.getStatus(),
        )
      ) {
        return { ...profile, verification: null };
      }
      throw error;
    }
  }

  @Public()
  @Post("auth/login/email")
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(200)
  async loginEmail(@Body() dto: LoginByEmailDto) {
    const user = await this.auth.validateCredentials(dto.password, {
      email: dto.email,
    });
    return (
      (await this.auth.signInIfVerified(user, "email")) ??
      this.otp.request(user.id, "email", user.authVersion)
    );
  }

  @Public()
  @Post("auth/login/phone")
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(200)
  async loginPhone(@Body() dto: LoginByPhonenumberDto) {
    const user = await this.auth.validateCredentials(dto.password, {
      phoneNumber: dto.phoneNumber,
    });
    return (
      (await this.auth.signInIfVerified(user, "whatsapp")) ??
      this.otp.request(user.id, "whatsapp", user.authVersion)
    );
  }

  @Public()
  @Post("auth/refresh")
  @HttpCode(200)
  refresh(@Body() dto: RefreshTokenDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Public()
  @Post("auth/otp/resend")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(201)
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.otp.resend(dto.challengeId);
  }

  @Public()
  @Post("auth/otp/verify")
  @HttpCode(200)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.otp.verify(dto.challengeId, dto.code);
  }

  @Get("me")
  @SkipThrottle()
  @ApiBearerAuth("access-token")
  profile(@Req() req: AuthRequest) {
    return this.auth.currentProfile(req.authSession.user);
  }

  @Post("auth/logout")
  @SkipThrottle()
  @HttpCode(204)
  @ApiBearerAuth("access-token")
  async logout(@Req() req: AuthRequest) {
    await this.auth.logout(req.authSession.id);
  }
}
