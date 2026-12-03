import { Module } from "@nestjs/common";
import { PickupLocationEntity } from "./entities/pickup-location.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PickupLocationsService } from "./pickup-locations.service.js";
import { PickupLocationsController } from './pickup-locations.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([PickupLocationEntity])],
  providers: [PickupLocationsService],
  controllers:[PickupLocationsController],
  exports: [PickupLocationsService],
})
export class PickupLocationsModule {}
