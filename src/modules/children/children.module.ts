import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildEntity } from './entities/child.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ChildEntity])],
})
export class ChildrenModule {}
