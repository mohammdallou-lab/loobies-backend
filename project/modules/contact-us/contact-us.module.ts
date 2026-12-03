import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ContactUsEntity } from "./entities/contact-us.entity.js";
import {
  ContactLinksService,
  ContactLinksController,
  AdminContactLinksController,
} from "./contact-links.controller.js";

@Module({
  providers: [ContactLinksService],
  controllers: [ContactLinksController, AdminContactLinksController],
  imports: [TypeOrmModule.forFeature([ContactUsEntity])],
})
export class ContactUsModule {}
