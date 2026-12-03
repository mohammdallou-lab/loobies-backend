import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PlanSizeEntity } from "./entities/plan-size.entity.js";
import { PlanEntity } from "./entities/plan.entity.js";
import { SubscriptionCycleEntity } from "./entities/subscription-cycle.entity.js";
import { SubscriptionEntity } from "./entities/subscription.entity.js";
import { SubscriptionsService } from "./subscriptions.service.js";
import {
  AdminSubscriptionsController,
  SubscriptionsController,
} from "./subscriptions.controller.js";
import { ChildrenModule } from "../children/children.module.js";
import { PickupLocationsModule } from "../pickup-locations/pickup-locations.module.js";
import { BoxesModule } from "../boxes/boxes.module.js";
import { ExchangesModule } from "../exchanges/exchanges.module.js";
import { WalletsModule } from "../wallets/wallets.module.js";
import { AdminModule } from "../admin/admin.module.js";

@Module({
  providers: [SubscriptionsService],
  exports: [SubscriptionsService],
  controllers: [SubscriptionsController, AdminSubscriptionsController],
  imports: [
    ChildrenModule,
    PickupLocationsModule,
    BoxesModule,
    ExchangesModule,
    WalletsModule,
    AdminModule,
    TypeOrmModule.forFeature([
      PlanSizeEntity,
      SubscriptionEntity,
      SubscriptionCycleEntity,
      PlanEntity,
    ]),
  ],
})
export class SubscriptionsModule {}
