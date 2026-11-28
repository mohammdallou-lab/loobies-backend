import { Module } from '@nestjs/common';
import { OrderItemEntity } from './entities/order-item.entity.js';
import { OrderEntity } from './entities/order.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({ imports: [TypeOrmModule.forFeature([OrderEntity, OrderItemEntity])] })
export class OrdersModule {}
