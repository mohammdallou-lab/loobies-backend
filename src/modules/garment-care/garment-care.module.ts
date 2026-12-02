import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CareEventEntity } from "./entities/care-event.entity.js";
import { GarmentCareService } from "./garment-care.service.js";

@Module({
  imports: [TypeOrmModule.forFeature([CareEventEntity])],
  providers: [GarmentCareService],
  exports: [GarmentCareService],
})
export class GarmentCareModule {}
