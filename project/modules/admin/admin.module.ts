import { AdminAuditService } from "./admin-audit.service.js";
import { Module } from "@nestjs/common";
import { SizesModule } from "../sizes/sizes.module.js";
import { PickupLocationsModule } from "../pickup-locations/pickup-locations.module.js";
import { SettingsService } from "./settings.service.js";
import { SettingsController } from "./settings.controller.js";
import { AdminDashboardService } from "./admin-dashboard.service.js";
import { AdminDashboardController } from "./admin-dashboard.controller.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CommonModule } from "../../common/common.module.js";
import {
  SystemSettingEntity,
  AdminNotificationReadEntity,
  AdminAuditEventEntity,
} from "./entities/admin-state.entity.js";

@Module({
  imports: [
    CommonModule,
    SizesModule,
    PickupLocationsModule,
    TypeOrmModule.forFeature([
      SystemSettingEntity,
      AdminNotificationReadEntity,
      AdminAuditEventEntity,
    ]),
  ],
  providers: [SettingsService, AdminDashboardService, AdminAuditService],
  controllers: [SettingsController, AdminDashboardController],
  exports: [SettingsService, AdminAuditService],
})
export class AdminModule {}
