import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ExchangeEntity } from "./entities/exchange.entity.js";
import { ExchangesService } from "./exchanges.service.js";

@Module({
  imports: [TypeOrmModule.forFeature([ExchangeEntity])],
  providers: [ExchangesService],
  exports: [ExchangesService],
})
export class ExchangesModule {}
