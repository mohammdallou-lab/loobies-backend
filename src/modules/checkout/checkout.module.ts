import { Module } from '@nestjs/common';
import { OrderQuoteItemEntity } from './entities/order-quote-item.entity.js';
import { OrderQuoteEntity } from './entities/order-quote.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([OrderQuoteItemEntity, OrderQuoteEntity])],
})
export class CheckoutModule {}
