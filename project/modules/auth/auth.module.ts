import { ConfigModule } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { authConfig } from "./auth.config.js";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SessionEntity } from "./entities/session.entity.js";
import { OtpChallengeEntity } from "./entities/otp-challenge.entity.js";

import { AuthController } from "./auth.controller.js";
import { OtpService } from "./otp.service.js";
import { OtpDeliveryService } from "./otp-delivery.service.js";
import { AuthService } from "./auth.service.js";
import { UsersModule } from "../users/users.module.js";
import { WalletsModule } from "../wallets/wallets.module.js";
import { AuthActionEntity } from "./entities/auth-action.entity.js";
import { AccountActionsController } from "./account-actions.controller.js";
import { AccountActionsService } from "./account-actions.service.js";

@Module({
  controllers: [AuthController, AccountActionsController],
  providers: [
    AuthService,
    OtpService,
    OtpDeliveryService,
    ThrottlerGuard,
    AccountActionsService,
  ],
  exports: [AuthService],
  imports: [
    UsersModule,
    WalletsModule,
    ConfigModule.forFeature(authConfig),
    JwtModule.register({}),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60000, limit: 30 }] }),
    TypeOrmModule.forFeature([
      SessionEntity,
      OtpChallengeEntity,
      AuthActionEntity,
    ]),
  ],
})
export class AuthModule {}
