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
import type { ProfileUpdateDto } from "../dto/profile.dto.js";
import type { OtpChannel } from "../../auth/entities/otp-challenge.entity.js";
import { sellerStatus } from "../seller-status.js";

@Injectable()
export class UserService {
  constructor(private readonly userrepositoy: UserRepository) {}
  async isSeller(id: string): Promise<boolean> {
    const [row] = await this.userrepositoy.scoped().query(
      `SELECT ${sellerStatus} AS "isSeller" FROM users u WHERE u.id=$1`,
      [id],
    );
    return row?.isSeller ?? false;
  }
  credentialsById(id: string, m?: EntityManager) {
    return this.userrepositoy
      .scoped(m)
      .createQueryBuilder("u")
      .addSelect("u.passwordHash")
      .where("u.id=:id AND u.status=:status", { id, status: UserStatus.ACTIVE })
      .getOne();
  }
  async updateProfile(id: string, d: ProfileUpdateDto) {
    if (d.name !== undefined && d.name.trim().length < 2)
      throw new BadRequestException(
        "Name must contain at least two characters",
      );
    const repo = this.userrepositoy.scoped();
    const user = await repo.findOneBy({ id, status: UserStatus.ACTIVE });
    if (!user) throw new NotFoundException("User not found");
    const patch: Partial<typeof user> = {};
    if (d.name !== undefined) patch.name = d.name.trim();
    if (d.city !== undefined) {
      if (!d.city.trim()) throw new BadRequestException("City cannot be blank");
      patch.city = d.city.trim();
    }
    if (d.theme !== undefined) patch.theme = d.theme;
    if (d.locale !== undefined) patch.locale = d.locale;
    if (Object.keys(patch).length)
      await repo.update({ id, status: UserStatus.ACTIVE }, patch);
    const fresh = await repo.findOneByOrFail({ id, status: UserStatus.ACTIVE });
    return {
      id: fresh.id,
      name: fresh.name,
      email: fresh.email,
      phoneNumber: fresh.phoneNumber,
      city: fresh.city,
      theme: fresh.theme,
      locale: fresh.locale,
      role: fresh.role,
      isSeller: await this.isSeller(fresh.id),
    };
  }
  async replacePassword(m: EntityManager, id: string, hash: string) {
    await m.query(
      `UPDATE users SET password_hash=$2,auth_version=auth_version+1,"updatedAt"=now() WHERE id=$1`,
      [id, hash],
    );
  }
  async markContactVerified(m: EntityManager, id: string, channel: OtpChannel) {
    const field =
      channel === "email" ? "email_verified_at" : "phone_verified_at";
    await m.query(
      `UPDATE users SET ${field}=COALESCE(${field},now()) WHERE id=$1`,
      [id],
    );
  }
  async replaceIdentity(
    m: EntityManager,
    id: string,
    purpose: string,
    destination: string,
  ) {
    const field = purpose === "change-email" ? "email" : "phone_number";
    const verifiedField =
      field === "email" ? "email_verified_at" : "phone_verified_at";
    if (field === "phone_number") {
      const [legacy] = await m.query(
        `SELECT id FROM users WHERE id<>$1 AND phone_number=$2`,
        [id, "0" + destination.slice(4)],
      );
      if (legacy)
        throw new ConflictException("Identifier is already registered");
    }
    await m.query(
      `UPDATE users SET ${field}=$2,${verifiedField}=now(),auth_version=auth_version+1,"updatedAt"=now() WHERE id=$1`,
      [id, destination],
    );
  }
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
      .createQueryBuilder("user")
      .addSelect(["user.emailVerifiedAt", "user.phoneVerifiedAt"])
      .where({ id, status: UserStatus.ACTIVE })
      .getOne();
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
      `SELECT id FROM users WHERE ($1::uuid IS NOT NULL AND id=$1 OR $1::uuid IS NULL AND phone_number IN ($2,$3)) AND role<>'DELIVERY_WORKER' AND status='ACTIVE' AND "deletedAt" IS NULL FOR SHARE`,
      [id ?? null, canonical ?? null, phone ?? null],
    );
    if (rows.length !== 1)
      throw new NotFoundException("Active registered customer not found");
    return rows[0].id as string;
  }
}
