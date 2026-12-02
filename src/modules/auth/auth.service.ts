import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { Inject } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { ConfigType } from "@nestjs/config";
import { authConfig } from "./auth.config.js";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { UserEntity } from "../users/entities/user.entity.js";
import { UserStatus } from "../users/enums/user-status.js";
import { UserRole } from "../users/enums/user-role.js";
import type { RegisterUserDto } from "../users/dto/registeruser.dto.js";
import { WalletEntity } from "../wallets/entities/wallet.entity.js";
import { SessionEntity } from "./entities/session.entity.js";

function derive(password: string, salt: string, length: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, length, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function phoneKey(phone: string) {
  return phone.startsWith("0") ? "+963" + phone.slice(1) : phone;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DataSource,
    private readonly jwt: JwtService,
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {}

  profile(user: UserEntity) {
    const { id, name, email, phoneNumber, role, locale } = user;
    return { id, name, email, phoneNumber, role, locale };
  }

  async register(dto: RegisterUserDto) {
    const salt = randomBytes(16).toString("hex");
    const hash = (await derive(dto.password, salt, 64)).toString("hex");
    const phoneNumber = phoneKey(dto.phoneNumber);
    const email = dto.email.trim().toLowerCase();
    try {
      return await this.db.transaction(async (manager) => {
        const users = manager.getRepository(UserEntity);
        if (await users.existsBy({ phoneNumber: "0" + phoneNumber.slice(4) })) {
          throw new ConflictException("Account already exists");
        }
        const user = await users.save(
          users.create({
            name: dto.name.trim(),
            email,
            phoneNumber,
            passwordHash: salt + ":" + hash,
            role: UserRole.USER,
            ...(dto.locale ? { locale: dto.locale } : {}),
          }),
        );
        await manager
          .getRepository(WalletEntity)
          .save({ user, balancePoints: "0" });
        return this.profile(user);
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        throw new ConflictException("Account already exists");
      }
      throw error;
    }
  }

  async validateCredentials(
    password: string,
    identifier: { email: string } | { phoneNumber: string },
  ) {
    const query = this.db
      .getRepository(UserEntity)
      .createQueryBuilder("user")
      .addSelect("user.passwordHash");
    if ("email" in identifier) {
      query.where("LOWER(user.email) = :email", {
        email: identifier.email.trim().toLowerCase(),
      });
    } else {
      const phone = phoneKey(identifier.phoneNumber);
      query.where("user.phoneNumber IN (:...phones)", {
        phones: [phone, "0" + phone.slice(4)],
      });
    }
    const users = await query.take(2).getMany();
    const user = users.length === 1 ? users[0] : undefined;
    const [salt, hash] = user?.passwordHash?.split(":") ?? [];
    const expected = Buffer.from(
      hash && /^[a-f0-9]{128}$/.test(hash) ? hash : "00".repeat(64),
      "hex",
    );
    const actual = await derive(password, salt ?? "0".repeat(32), 64);
    if (
      !timingSafeEqual(expected, actual) ||
      !user ||
      !salt ||
      !hash ||
      user.status !== UserStatus.ACTIVE
    ) {
      throw new UnauthorizedException("Invalid credentials");
    }
    return user;
  }

  async createSession(manager: EntityManager, user: UserEntity) {
    const refreshToken = this.newRefreshToken();
    const expiresAt = new Date(Date.now() + this.config.refreshSeconds * 1000);
    const repository = manager.getRepository(SessionEntity);
    const session = await repository.save(
      repository.create({ user, tokenDigest: digest(refreshToken), expiresAt }),
    );
    return this.tokens(session, refreshToken);
  }

  private newRefreshToken() {
    return "r1." + randomBytes(32).toString("base64url");
  }

  private async tokens(session: SessionEntity, refreshToken: string) {
    const accessExpiresIn = Math.min(
      this.config.accessSeconds,
      Math.floor((session.expiresAt.getTime() - Date.now()) / 1000),
    );
    if (accessExpiresIn <= 0) throw new UnauthorizedException();
    const accessToken = await this.jwt.signAsync(
      { sub: session.user.id, sid: session.id, type: "access" },
      {
        secret: this.config.accessSecret,
        algorithm: "HS256",
        issuer: "loobies",
        audience: "loobies-api",
        expiresIn: accessExpiresIn,
      },
    );
    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresAt: new Date(Date.now() + accessExpiresIn * 1000),
      refreshExpiresAt: session.expiresAt,
      user: this.profile(session.user),
    };
  }

  async refresh(refreshToken: string) {
    if (!/^r1\.[A-Za-z0-9_-]{43}$/.test(refreshToken))
      throw new UnauthorizedException();
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(SessionEntity);
      const session = await repo
        .createQueryBuilder("session")
        .innerJoinAndSelect("session.user", "user")
        .where("session.tokenDigest = :hash", { hash: digest(refreshToken) })
        .setLock("pessimistic_write", undefined, ["session"])
        .getOne();
      if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= new Date() ||
        session.user.status !== UserStatus.ACTIVE
      ) {
        throw new UnauthorizedException("Invalid or expired refresh token");
      }
      const replacement = this.newRefreshToken();
      session.tokenDigest = digest(replacement);
      await repo.save(session);
      return this.tokens(session, replacement);
    });
  }

  async authenticate(header?: string) {
    const token =
      /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(
        header ?? "",
      )?.[1];
    if (!token) throw new UnauthorizedException();
    let payload: { sub: string; sid: string; type: string; exp: number };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: this.config.accessSecret,
        algorithms: ["HS256"],
        issuer: "loobies",
        audience: "loobies-api",
      });
    } catch {
      throw new UnauthorizedException();
    }
    if (
      typeof payload.exp !== "number" ||
      payload.type !== "access" ||
      typeof payload.sid !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        payload.sid,
      ) ||
      typeof payload.sub !== "string"
    ) {
      throw new UnauthorizedException();
    }
    const session = await this.db.getRepository(SessionEntity).findOne({
      where: { id: payload.sid },
      relations: { user: true },
    });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.user.id !== payload.sub ||
      session.user.status !== UserStatus.ACTIVE
    ) {
      throw new UnauthorizedException();
    }
    return session;
  }

  async logout(sessionId: string) {
    await this.db
      .getRepository(SessionEntity)
      .update(sessionId, { revokedAt: new Date() });
  }
}
