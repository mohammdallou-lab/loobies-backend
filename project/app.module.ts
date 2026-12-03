import { HealthModule } from "./health/health.module.js";
import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { DatabaseModule } from "./core.module.js";
import { UsersModule } from "./modules/users/users.module.js";
import { ChildrenModule } from "./modules/children/children.module.js";
import { SizesModule } from "./modules/sizes/sizes.module.js";
import { PickupLocationsModule } from "./modules/pickup-locations/pickup-locations.module.js";
import { CatalogModule } from "./modules/catalog/catalog.module.js";
import { CartsModule } from "./modules/carts/carts.module.js";
import { OrderDraftsModule } from "./modules/order-drafts/order-drafts.module.js";
import { CheckoutModule } from "./modules/checkout/checkout.module.js";
import { OrdersModule } from "./modules/orders/orders.module.js";
import { WalletsModule } from "./modules/wallets/wallets.module.js";
import { PointTopupsModule } from "./modules/point-topups/point-topups.module.js";
import { TradeInsModule } from "./modules/trade-ins/trade-ins.module.js";
import { SubscriptionsModule } from "./modules/subscriptions/subscriptions.module.js";
import { BoxesModule } from "./modules/boxes/boxes.module.js";
import { ExchangesModule } from "./modules/exchanges/exchanges.module.js";
import { InventoryModule } from "./modules/inventory/inventory.module.js";
import { GarmentCareModule } from "./modules/garment-care/garment-care.module.js";
import { RentalsModule } from "./modules/rentals/rentals.module.js";
import { AdminModule } from "./modules/admin/admin.module.js";
import { RequestIdMiddleware } from "./common/middleware/request-id.middleware.js";
import { RequestLoggerMiddleware } from "./common/middleware/request-logger.middleware.js";
import { TimingInterceptor } from "./common/interceptors/TimingInterceptor.js";
import { ContactUsModule } from "./modules/contact-us/contact-us.module.js";
import { APP_GUARD } from "@nestjs/core";
import { AuthGuard } from "./modules/auth/auth.guard.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { SaleRequestsModule } from "./modules/sale-requests/sale-requests.module.js";
import { DeliveryModule } from "./modules/delivery/delivery.module.js";
@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    AuthModule,
    UsersModule,
    ChildrenModule,
    SizesModule,
    PickupLocationsModule,
    CatalogModule,
    CartsModule,
    OrderDraftsModule,
    CheckoutModule,
    OrdersModule,
    WalletsModule,
    PointTopupsModule,
    TradeInsModule,
    SubscriptionsModule,
    BoxesModule,
    ExchangesModule,
    InventoryModule,
    GarmentCareModule,
    RentalsModule,
    AdminModule,
    ContactUsModule,
    SaleRequestsModule,
    DeliveryModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    TimingInterceptor,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware, RequestLoggerMiddleware).forRoutes({
      path: "*",
      method: RequestMethod.ALL,
    });
  }
}
