import { UsersModule } from "../users/users.module.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SaleRequestEntity } from "./entities/sale-request.entity.js";
import { SaleRequestImageEntity } from "./entities/sale-request-image.entity.js";
import { SaleRequestsController } from "./sale-requests.controller.js";
import { SaleRequestsService } from "./sale-requests.service.js";
import { CommonModule } from "../../common/common.module.js";
import { Module } from "@nestjs/common";
import { AdminSaleRequestsController } from "./admin-sale-requests.controller.js";
import { WalletsModule } from "../wallets/wallets.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([SaleRequestEntity, SaleRequestImageEntity]),
    CommonModule,
    UsersModule,
    WalletsModule,
    CatalogModule,
  ],
  controllers: [SaleRequestsController, AdminSaleRequestsController],
  providers: [SaleRequestsService],
  exports: [SaleRequestsService],
})
export class SaleRequestsModule {}
