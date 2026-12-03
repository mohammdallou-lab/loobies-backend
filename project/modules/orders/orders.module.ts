import { AdminModule } from "../admin/admin.module.js";
import { Module } from "@nestjs/common";
import { OrderItemEntity } from "./entities/order-item.entity.js";
import { OrderEntity } from "./entities/order.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { OrdersController } from "./orders.controller.js";
import { OrdersService } from "./orders.service.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { WalletsModule } from "../wallets/wallets.module.js";
import { UsersModule } from "../users/users.module.js";
import { PickupLocationsModule } from "../pickup-locations/pickup-locations.module.js";
import { BoxesModule } from "../boxes/boxes.module.js";
import { OrderCheckoutService } from "./order-checkout.service.js";
import { CustomerOrdersController } from "./customer-orders.controller.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([OrderEntity, OrderItemEntity]),
    CatalogModule,
    WalletsModule,
    UsersModule,
    PickupLocationsModule,
    BoxesModule,
    AdminModule,
  ],
  controllers: [OrdersController, CustomerOrdersController],
  providers: [OrdersService, OrderCheckoutService],
  exports: [OrderCheckoutService],
})
export class OrdersModule {}
