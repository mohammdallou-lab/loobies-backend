import { AdminModule } from "../admin/admin.module.js";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { UserService } from "./Repo/user.service.js";
import { UserRepository } from "./Repo/user.repository.js";
import { UserController } from "./user.controller.js";
import { UserEntity } from "./entities/user.entity.js";
import { AdminUsersService } from "./admin-users.service.js";
import { AdminUsersController } from "./admin-users.controller.js";

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity]), AdminModule],
  providers: [UserRepository, UserService, AdminUsersService],
  controllers: [UserController, AdminUsersController],
  exports: [UserService],
})
export class UsersModule {}
