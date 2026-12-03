import { Module } from "@nestjs/common";
import { OrderQuoteItemEntity } from "./entities/order-quote-item.entity.js";
import { OrderQuoteEntity } from "./entities/order-quote.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  UnifiedCheckoutEntity,
  CheckoutResultEntity,
} from "./entities/unified-checkout.entity.js";
import { MixedCheckoutService } from "./mixed-checkout.service.js";
import { MixedCheckoutController } from "./mixed-checkout.controller.js";
import { OrdersModule } from "../orders/orders.module.js";
import { RentalsModule } from "../rentals/rentals.module.js";
import { SubscriptionsModule } from "../subscriptions/subscriptions.module.js";
import { CartsModule } from "../carts/carts.module.js";
import { WalletsModule } from "../wallets/wallets.module.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      OrderQuoteItemEntity,
      OrderQuoteEntity,
      UnifiedCheckoutEntity,
      CheckoutResultEntity,
    ]),
    OrdersModule,
    RentalsModule,
    SubscriptionsModule,
    CartsModule,
    WalletsModule,
  ],
  providers: [MixedCheckoutService],
  controllers: [MixedCheckoutController],
})
export class CheckoutModule {}
