import { Module } from '@nestjs/common';
import { PointTopupEntity } from './entities/point-topup.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([PointTopupEntity])],
})
export class PointTopupsModule {}
