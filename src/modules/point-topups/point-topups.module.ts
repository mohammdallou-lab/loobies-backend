import { Module } from "@nestjs/common";
import { PointTopupEntity } from "./entities/point-topup.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { WalletsModule } from "../wallets/wallets.module.js";
import { AdminModule } from "../admin/admin.module.js";
import { CommonModule } from "../../common/common.module.js";
import { PointTopupsService } from "./point-topups.service.js";
import {
  PointTopupsController,
  AdminPointTopupsController,
} from "./point-topups.controller.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([PointTopupEntity]),
    WalletsModule,
    AdminModule,
    CommonModule,
  ],
  providers: [PointTopupsService],
  controllers: [PointTopupsController, AdminPointTopupsController],
})
export class PointTopupsModule {}
