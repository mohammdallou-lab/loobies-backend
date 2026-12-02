import { TypeOrmModule } from "@nestjs/typeorm";
import { SaleRequestEntity } from "./entities/sale-request.entity.js";
import { SaleRequestImageEntity } from "./entities/sale-request-image.entity.js";
import { SaleRequestsController } from "./sale-requests.controller.js";
import { SaleRequestsService } from "./sale-requests.service.js";
import { CommonModule } from "../../common/common.module.js";
import { Module } from "@nestjs/common";
import { AdminSaleRequestsController } from "./admin-sale-requests.controller.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([SaleRequestEntity, SaleRequestImageEntity]),
    CommonModule,
  ],
  controllers: [SaleRequestsController, AdminSaleRequestsController],
  providers: [SaleRequestsService],
  exports: [SaleRequestsService],
})
export class SaleRequestsModule {}
