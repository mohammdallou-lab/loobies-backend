import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import type { EntityManager } from "typeorm";

import { UserRepository } from "./user.repository.js";
import { UserRole } from "../enums/user-role.js";
import { UserStatus } from "../enums/user-status.js";

@Injectable()
export class UserService {
  constructor(private readonly userrepositoy: UserRepository) {}
  async createAccount(
    m: EntityManager,
    data: {
      name: string;
      email: string | null;
      phoneNumber: string | null;
      passwordHash: string;
      locale?: string;
    },
  ) {
    if (data.name.trim().length < 2)
      throw new BadRequestException(
        "Name must contain at least two non-whitespace characters",
      );
    const users = this.userrepositoy.scoped(m);
    if (
      data.phoneNumber &&
      (await users.existsBy({ phoneNumber: "0" + data.phoneNumber.slice(4) }))
    )
      throw new ConflictException("Account already exists");
    return users.save(users.create({ ...data, role: UserRole.USER }));
  }
  active(m: EntityManager, id: string) {
    return this.userrepositoy
      .scoped(m)
      .findOneBy({ id, status: UserStatus.ACTIVE });
  }
  async credentials(identifier: { email: string } | { phoneNumber: string }) {
    const query = this.userrepositoy
      .scoped()
      .createQueryBuilder("user")
      .addSelect("user.passwordHash");
    if ("email" in identifier)
      query.where("LOWER(user.email)=:email", {
        email: identifier.email.trim().toLowerCase(),
      });
    else {
      const phone = identifier.phoneNumber.startsWith("0")
        ? "+963" + identifier.phoneNumber.slice(1)
        : identifier.phoneNumber;
      query.where("user.phoneNumber IN (:...phones)", {
        phones: [phone, "0" + phone.slice(4)],
      });
    }
    const rows = await query.take(2).getMany();
    return rows.length === 1 ? rows[0] : undefined;
  }
  async resolveCustomer(m: EntityManager, id?: string, phone?: string) {
    if (!id && !phone)
      throw new NotFoundException("Choose a registered customer account");
    const canonical = phone?.startsWith("0") ? "+963" + phone.slice(1) : phone;
    const rows = await m.query(
      `SELECT id FROM users WHERE ($1::uuid IS NOT NULL AND id=$1 OR $1::uuid IS NULL AND phone_number IN ($2,$3)) AND status='ACTIVE' AND "deletedAt" IS NULL FOR SHARE`,
      [id ?? null, canonical ?? null, phone ?? null],
    );
    if (rows.length !== 1)
      throw new NotFoundException("Active registered customer not found");
    return rows[0].id as string;
  }
}
