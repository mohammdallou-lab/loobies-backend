import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";

import { Repository } from "typeorm";
import type { EntityManager } from "typeorm";
import { UserEntity } from "../entities/user.entity.js";

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userrepositoy: Repository<UserEntity>,
  ) {}
  scoped(manager?: EntityManager) {
    return manager ? manager.getRepository(UserEntity) : this.userrepositoy;
  }
}
