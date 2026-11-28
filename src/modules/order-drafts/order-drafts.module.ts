import { Module } from '@nestjs/common';
import { OrderDraftItemEntity } from './entities/order-draft-item.entity.js';
import { OrderDraftEntity } from './entities/order-draft.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([OrderDraftEntity, OrderDraftItemEntity])],
})
export class OrderDraftsModule {}
