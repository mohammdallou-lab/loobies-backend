import { Module } from '@nestjs/common';
import { PickupLocationEntity } from './entities/pickup-location.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([PickupLocationEntity])],
})
export class PickupLocationsModule {}
