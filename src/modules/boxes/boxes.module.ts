import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BoxItemEntity } from './entities/box-item.entity.js';
import { BoxEntity } from './entities/box.entity.js';
import { KeepPurchaseEntity } from './entities/keep-purchase.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([BoxItemEntity, BoxEntity, KeepPurchaseEntity]),
  ],
})
export class BoxesModule {}
