import { Module } from "@nestjs/common";
import { AdminModule } from "../admin/admin.module.js";
import { RentalsModule } from "../rentals/rentals.module.js";
import { SaleRequestsModule } from "../sale-requests/sale-requests.module.js";
import {
  AdminDeliveryController,
  DeliveryController,
} from "./delivery.controller.js";
import { DeliveryService } from "./delivery.service.js";
import { WorkflowNotificationsController } from "./workflow-notifications.controller.js";

@Module({
  imports: [AdminModule, RentalsModule, SaleRequestsModule],
  controllers: [
    AdminDeliveryController,
    DeliveryController,
    WorkflowNotificationsController,
  ],
  providers: [DeliveryService],
})
export class DeliveryModule {}
