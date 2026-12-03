import { Module } from "@nestjs/common";
import { SizeEntity } from "./entities/size.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SizesService } from "./sizes.service.js";
import { SizesController } from './sizes.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([SizeEntity])],
  providers: [SizesService],
  controllers:[SizesController],
  exports: [SizesService],
})
export class SizesModule {}
