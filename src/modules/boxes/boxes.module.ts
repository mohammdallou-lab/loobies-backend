import { Module } from "@nestjs/common";
import { SaleBundlesService } from "./sale-bundles.service.js";
import {
  AdminSaleBundlesController,
  SaleBundlesController,
} from "./sale-bundles.controller.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BoxItemEntity } from "./entities/box-item.entity.js";
import { BoxEntity } from "./entities/box.entity.js";
import { KeepPurchaseEntity } from "./entities/keep-purchase.entity.js";
import { SaleBundleEntity } from "./entities/sale-bundle.entity.js";
import { SaleBundleItemEntity } from "./entities/sale-bundle-item.entity.js";
import { SubscriptionBoxesService } from "./subscription-boxes.service.js";
import { InventoryModule } from "../inventory/inventory.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { WalletsModule } from "../wallets/wallets.module.js";

@Module({
  providers: [SaleBundlesService, SubscriptionBoxesService],
  exports: [SaleBundlesService, SubscriptionBoxesService],
  controllers: [AdminSaleBundlesController, SaleBundlesController],
  imports: [
    InventoryModule,
    CatalogModule,
    WalletsModule,
    TypeOrmModule.forFeature([
      BoxItemEntity,
      BoxEntity,
      KeepPurchaseEntity,
      SaleBundleEntity,
      SaleBundleItemEntity,
    ]),
  ],
})
export class BoxesModule {}
