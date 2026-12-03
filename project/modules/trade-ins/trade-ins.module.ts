import { Module } from '@nestjs/common';
import { TradeInEntity } from './entities/trade-in.entity.js';
import { TradeInPhotoEntity } from './entities/trade-in-photo.entity.js';
import { TradeInPlacementEntity } from './entities/trade-in-placement.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TradeInEntity,
      TradeInPhotoEntity,
      TradeInPlacementEntity,
    ]),
  ],
})
export class TradeInsModule {}
