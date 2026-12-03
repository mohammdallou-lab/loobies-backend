import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ChildEntity } from "./entities/child.entity.js";
import { ChildrenService } from "./children.service.js";
import { ChildrenController } from "./children.controller.js";

@Module({
  imports: [TypeOrmModule.forFeature([ChildEntity])],
  providers: [ChildrenService],
  exports: [ChildrenService],
  controllers: [ChildrenController],
})
export class ChildrenModule {}
