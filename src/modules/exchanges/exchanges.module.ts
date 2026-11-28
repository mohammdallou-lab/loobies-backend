import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExchangeEntity } from './entities/exchange.entity.js';

@Module({ imports: [TypeOrmModule.forFeature([ExchangeEntity])] })
export class ExchangesModule {}
