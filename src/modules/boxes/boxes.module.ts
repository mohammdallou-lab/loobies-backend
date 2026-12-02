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

@Module({
  providers: [SaleBundlesService],
  exports: [SaleBundlesService],
  controllers: [AdminSaleBundlesController, SaleBundlesController],
  imports: [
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
