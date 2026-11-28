import { Module } from '@nestjs/common';
import { CartEntity } from './entities/cart.entity.js';
import { CartItemEntity } from './entities/cart-item.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({ imports: [TypeOrmModule.forFeature([CartEntity, CartItemEntity])] })
export class CartsModule {}
