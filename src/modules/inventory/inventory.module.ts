import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GarmentUnitEntity } from './entities/garment-unit.entity.js';
import { GarmentAllocationEntity } from './entities/garment-allocation.entity.js';
import { GarmentModelEntity } from './entities/garment-model.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      GarmentUnitEntity,
      GarmentModelEntity,
      GarmentAllocationEntity,
    ]),
  ],
})
export class InventoryModule {}
