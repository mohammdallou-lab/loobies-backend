import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { UserService } from './Repo/user.service.js';
import { UserRepository } from './Repo/user.repository.js';
import { UserController } from './user.controller.js';
import { UserEntity } from './entities/user.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [UserRepository, UserService],
  controllers: [UserController],
  exports: [],
})
export class UsersModule {}
