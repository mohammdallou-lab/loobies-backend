import { AdminModule } from "../admin/admin.module.js";
import { Module } from "@nestjs/common";
import { RentalEntity } from "./entities/rental.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { InventoryModule } from "../inventory/inventory.module.js";
import { ChildrenModule } from "../children/children.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { WalletsModule } from "../wallets/wallets.module.js";
import { PickupLocationsModule } from "../pickup-locations/pickup-locations.module.js";
import { GarmentCareModule } from "../garment-care/garment-care.module.js";
import { RentalsService } from "./rentals.service.js";
import {
  RentalsController,
  AdminRentalsController,
} from "./rentals.controller.js";
import { RentalPriceOptionEntity } from "./entities/rental-price-option.entity.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([RentalEntity, RentalPriceOptionEntity]),
    InventoryModule,
    ChildrenModule,
    CatalogModule,
    WalletsModule,
    PickupLocationsModule,
    GarmentCareModule,
    AdminModule,
  ],
  providers: [RentalsService],
  exports: [RentalsService],
  controllers: [RentalsController, AdminRentalsController],
})
export class RentalsModule {}
