import { UserService } from "../users/Repo/user.service.js";
import { WalletsService } from "../wallets/wallets.service.js";
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { Inject } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { ConfigType } from "@nestjs/config";
import { authConfig } from "./auth.config.js";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { UserEntity } from "../users/entities/user.entity.js";
import { UserStatus } from "../users/enums/user-status.js";
import { UserRole } from "../users/enums/user-role.js";
import type { RegisterUserDto } from "../users/dto/registeruser.dto.js";
import { SessionEntity } from "./entities/session.entity.js";
import type { OtpChannel } from "./entities/otp-challenge.entity.js";
import { updateReturning } from "../../common/update-returning.js";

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
    private readonly users: UserService,
    private readonly wallets: WalletsService,
    private readonly db: DataSource,
    private readonly jwt: JwtService,
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {}

  profile(user: UserEntity) {
    const { id, name, email, phoneNumber, role, locale, city, theme } = user;
    return { id, name, email, phoneNumber, role, locale, city, theme };
  }
  async currentProfile(user: UserEntity) {
    return { ...this.profile(user), isSeller: await this.users.isSeller(user.id) };
  }
  async securityLock(m: EntityManager, id: string) {
    await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, [
      "auth-security:" + id,
    ]);
  }
  async hashPassword(password: string) {
    const salt = randomBytes(16).toString("hex");
    return salt + ":" + (await derive(password, salt, 64)).toString("hex");
  }
  async reauthenticate(id: string, password: string) {
    const user = await this.users.credentialsById(id),
      [salt, hash] = user?.passwordHash?.split(":") ?? [],
      actual = await derive(password, salt ?? "invalid", 64),
      expected = hash ? Buffer.from(hash, "hex") : Buffer.alloc(64);
    if (
      !user ||
      !hash ||
      expected.length !== actual.length ||
      !timingSafeEqual(expected, actual)
    )
      throw new UnauthorizedException("Invalid credentials");
    return user;
  }
  async revokeAll(m: EntityManager, id: string) {
    await m
      .getRepository(SessionEntity)
      .createQueryBuilder()
      .update()
      .set({ revokedAt: new Date() })
      .where("user_id=:id AND revoked_at IS NULL", { id })
      .execute();
    await m.query(
      `UPDATE otp_challenges SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL`,
      [id],
    );
  }

  async register(dto: RegisterUserDto) {
    const salt = randomBytes(16).toString("hex");
    const hash = (await derive(dto.password, salt, 64)).toString("hex");
    const phoneNumber = dto.phoneNumber ? phoneKey(dto.phoneNumber) : null;
    const email = dto.email?.trim().toLowerCase() ?? null;
    if (!phoneNumber && !email)
      throw new BadRequestException("An email or phone number is required");
    try {
      return await this.db.transaction(async (manager) => {
        const user = await this.users.createAccount(manager, {
          name: dto.name.trim(),
          email,
          phoneNumber,
          passwordHash: salt + ":" + hash,
          ...(dto.locale ? { locale: dto.locale } : {}),
        });
        await this.wallets.open(manager, user.id);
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
    const user = await this.users.credentials(identifier);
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

  async signInIfVerified(user: UserEntity, channel: OtpChannel) {
    return this.db.transaction(async (manager) => {
      await this.securityLock(manager, user.id);
      const current = await this.users.active(manager, user.id);
      if (!current || current.authVersion !== user.authVersion)
        throw new UnauthorizedException("Invalid credentials");
      const verified =
        channel === "email" ? current.emailVerifiedAt : current.phoneVerifiedAt;
      if (!verified) return null;
      return this.createContactSession(manager, current, channel);
    });
  }

  async createContactSession(
    manager: EntityManager,
    user: UserEntity,
    channel: OtpChannel,
    confirmContact = false,
  ) {
    const email = channel === "email" ? user.email?.toLowerCase() : undefined;
    let grant: { role: UserRole; action: string } | undefined;
    if (user.role === UserRole.USER && email) {
      if (this.config.frontendTestAdminEmails.has(email)) {
        grant = { role: UserRole.ADMIN, action: "FRONTEND_TEST_ADMIN_GRANTED" };
      } else if (email === this.config.frontendTestDeliveryWorkerEmail) {
        grant = {
          role: UserRole.DELIVERY_WORKER,
          action: "FRONTEND_TEST_DELIVERY_WORKER_GRANTED",
        };
      }
    }
    if (grant) {
      await manager.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('administrator-membership',0))",
      );
    }
    if (confirmContact) {
      await this.users.markContactVerified(manager, user.id, channel);
    }
    if (grant) {
      const [granted] = await updateReturning(
        manager,
        `UPDATE users SET role=$3, "updatedAt"=now()
        WHERE id=$1 AND lower(email)=$2 AND email_verified_at IS NOT NULL
          AND role='USER' AND status='ACTIVE' AND "deletedAt" IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM admin_audit_events
            WHERE subject_id=$1 AND action=$4
          )
        RETURNING id`,
        [user.id, email, grant.role, grant.action],
      );
      if (granted) {
        await manager.query(
          "INSERT INTO admin_audit_events(actor_id,action,subject_id) VALUES($1,$2,$1)",
          [user.id, grant.action],
        );
        user.role = grant.role;
      }
    }
    return this.createSession(manager, user);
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
