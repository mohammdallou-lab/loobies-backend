import { Module } from '@nestjs/common';
import { RentalEntity } from './entities/rental.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([RentalEntity])],
})
export class RentalsModule {}
