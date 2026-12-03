import { Module } from "@nestjs/common";
import { CartEntity } from "./entities/cart.entity.js";
import { CartItemEntity } from "./entities/cart-item.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  CartLineEntity,
  CartMergeEntity,
  FavoriteProductEntity,
} from "./entities/customer-state.entity.js";
import { CartsService } from "./carts.service.js";
import { CartsController } from "./carts.controller.js";
import { ChildrenModule } from "../children/children.module.js";
import { BoxesModule } from "../boxes/boxes.module.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CartEntity,
      CartItemEntity,
      CartLineEntity,
      CartMergeEntity,
      FavoriteProductEntity,
    ]),
    ChildrenModule,
    BoxesModule,
  ],
  providers: [CartsService],
  exports: [CartsService],
  controllers: [CartsController],
})
export class CartsModule {}
