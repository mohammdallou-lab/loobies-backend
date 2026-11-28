import { Module } from '@nestjs/common';
import { SizeEntity } from './entities/size.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([SizeEntity])],
})
export class SizesModule {}
