import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactUsEntity } from './entities/contact-us.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ContactUsEntity])],
})
export class ContactUsModule {}
