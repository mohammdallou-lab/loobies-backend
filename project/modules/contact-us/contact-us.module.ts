import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ContactUsEntity } from "./entities/contact-us.entity.js";
import { ContactMessageController } from "./contact-message.controller.js";
import { ContactMessageService } from "./contact-message.service.js";
import {
  ContactLinksService,
  ContactLinksController,
  AdminContactLinksController,
} from "./contact-links.controller.js";

@Module({
  providers: [ContactLinksService, ContactMessageService],
  controllers: [
    ContactLinksController,
    AdminContactLinksController,
    ContactMessageController,
  ],
  imports: [TypeOrmModule.forFeature([ContactUsEntity])],
})
export class ContactUsModule {}
