import { Module } from "@nestjs/common";
import { InventoryService } from "./inventory.service.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { GarmentUnitEntity } from "./entities/garment-unit.entity.js";
import { GarmentAllocationEntity } from "./entities/garment-allocation.entity.js";
import { GarmentModelEntity } from "./entities/garment-model.entity.js";

@Module({
  providers: [InventoryService],
  exports: [InventoryService],
  imports: [
    TypeOrmModule.forFeature([
      GarmentUnitEntity,
      GarmentModelEntity,
      GarmentAllocationEntity,
    ]),
  ],
})
export class InventoryModule {}
