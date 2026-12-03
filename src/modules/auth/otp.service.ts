import { UserService } from "../users/Repo/user.service.js";
import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { DataSource, IsNull, MoreThan } from "typeorm";
import type { EntityManager } from "typeorm";
import { authConfig } from "./auth.config.js";
import { AuthService } from "./auth.service.js";
import { OtpChallengeEntity } from "./entities/otp-challenge.entity.js";
import type { OtpChannel } from "./entities/otp-challenge.entity.js";
import { OtpDeliveryService } from "./otp-delivery.service.js";
import type { UserEntity } from "../users/entities/user.entity.js";
import { UserRole } from "../users/enums/user-role.js";
import { updateReturning } from "../../common/update-returning.js";

@Injectable()
export class OtpService {
  constructor(
    private readonly users: UserService,
    private readonly db: DataSource,
    private readonly auth: AuthService,
    private readonly delivery: OtpDeliveryService,
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {}

  private destination(user: UserEntity, channel: OtpChannel) {
    if (channel === "email") {
      if (!user.email)
        throw new UnauthorizedException(
          "Email is not available for this account",
        );
      return user.email.trim().toLowerCase();
    }
    if (!user.phoneNumber)
      throw new UnauthorizedException(
        "Phone is not available for this account",
      );
    return user.phoneNumber.startsWith("0")
      ? "+963" + user.phoneNumber.slice(1)
      : user.phoneNumber;
  }

  private async grantConfiguredTestAdmin(
    manager: EntityManager,
    user: UserEntity,
    email: string,
  ) {
    if (
      user.role !== UserRole.USER ||
      !this.config.frontendTestAdminEmails.has(email)
    )
      return;
    await manager.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('administrator-membership',0))",
    );
    const [granted] = await updateReturning(
      manager,
      `
      UPDATE users SET role='ADMIN', "updatedAt"=now()
      WHERE id=$1 AND lower(email)=$2 AND role='USER' AND status='ACTIVE'
        AND "deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM admin_audit_events
          WHERE subject_id=$1 AND action='FRONTEND_TEST_ADMIN_GRANTED'
        )
      RETURNING id
    `,
      [user.id, email],
    );
    if (!granted) return;
    await manager.query(
      "INSERT INTO admin_audit_events(actor_id,action,subject_id) VALUES($1,'FRONTEND_TEST_ADMIN_GRANTED',$1)",
      [user.id],
    );
    user.role = UserRole.ADMIN;
  }

  private codeDigest(
    id: string,
    userId: string,
    channel: OtpChannel,
    destination: string,
    code: string,
  ) {
    return createHmac("sha256", this.config.otpSecret)
      .update(
        ["loobies-login-otp", id, userId, channel, destination, code].join(":"),
      )
      .digest("hex");
  }

  private async lockAccount(
    manager: EntityManager,
    userId: string,
    channel: OtpChannel,
  ) {
    await manager.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      ["otp:" + userId + ":" + channel],
    );
  }

  async request(userId: string, channel: OtpChannel, expectedVersion?: number) {
    const id = randomUUID();
    const code = String(randomInt(100000, 1000000));
    const challenge = await this.db.transaction(async (manager) => {
      await this.auth.securityLock(manager, userId);
      await this.lockAccount(manager, userId, channel);
      const user = await this.users.active(manager, userId);
      if (
        !user ||
        (expectedVersion !== undefined && user.authVersion !== expectedVersion)
      )
        throw new UnauthorizedException("Invalid credentials");
      const destination = this.destination(user, channel);
      const repository = manager.getRepository(OtpChallengeEntity);
      const now = new Date();
      const recent = await repository.find({
        where: {
          userId,
          channel,
          createdAt: MoreThan(new Date(now.getTime() - 3600000)),
        },
        order: { createdAt: "DESC" },
        take: this.config.otpMaxRequestsPerHour,
      });
      const latest = recent[0];
      if (
        recent.length >= this.config.otpMaxRequestsPerHour ||
        (latest &&
          now.getTime() - latest.createdAt.getTime() <
            this.config.otpResendSeconds * 1000)
      ) {
        throw new HttpException(
          "Too many OTP requests. Try again later.",
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      await repository.update(
        { userId, channel, consumedAt: IsNull() },
        { consumedAt: now },
      );
      return repository.save(
        repository.create({
          id,
          userId,
          authVersion: user.authVersion,
          channel,
          destination,
          phoneE164: user.phoneNumber
            ? this.destination(user, "whatsapp")
            : null,
          codeDigest: this.codeDigest(id, userId, channel, destination, code),
          expiresAt: new Date(
            now.getTime() + this.config.otpLifetimeSeconds * 1000,
          ),
          attemptCount: 0,
        }),
      );
    });
    try {
      await this.delivery.send(channel, challenge.destination!, code);
    } catch (error) {
      await this.db
        .getRepository(OtpChallengeEntity)
        .update(id, { consumedAt: new Date() });
      throw error;
    }
    return {
      requiresOtp: true,
      challengeId: challenge.id,
      channel,
      expiresAt: challenge.expiresAt,
      retryAfterSeconds: this.config.otpResendSeconds,
    };
  }

  async resend(challengeId: string) {
    const challenge = await this.db
      .getRepository(OtpChallengeEntity)
      .findOneBy({ id: challengeId });
    if (
      !challenge?.userId ||
      !challenge.channel ||
      challenge.consumedAt ||
      challenge.expiresAt.getTime() + 600000 <= Date.now()
    ) {
      throw new UnauthorizedException(
        "Invalid or expired verification request",
      );
    }
    return this.request(
      challenge.userId,
      challenge.channel,
      challenge.authVersion,
    );
  }

  async verify(challengeId: string, code: string) {
    const result = await this.db.transaction(async (manager) => {
      const repository = manager.getRepository(OtpChallengeEntity);
      const initial = await repository.findOneBy({ id: challengeId });
      if (!initial?.userId || !initial.channel) return null;
      await this.auth.securityLock(manager, initial.userId);
      await this.lockAccount(manager, initial.userId, initial.channel);
      const challenge = await repository.findOne({
        where: { id: challengeId },
        lock: { mode: "pessimistic_write" },
      });
      if (
        !challenge?.userId ||
        !challenge.channel ||
        !challenge.destination ||
        challenge.consumedAt ||
        challenge.expiresAt <= new Date() ||
        challenge.attemptCount >= this.config.otpMaxAttempts
      )
        return null;
      const actual = Buffer.from(
        this.codeDigest(
          challenge.id,
          challenge.userId,
          challenge.channel,
          challenge.destination,
          code,
        ),
        "hex",
      );
      const expected = Buffer.from(challenge.codeDigest, "hex");
      challenge.attemptCount += 1;
      if (
        expected.length !== actual.length ||
        !timingSafeEqual(expected, actual)
      ) {
        if (challenge.attemptCount >= this.config.otpMaxAttempts)
          challenge.consumedAt = new Date();
        await repository.save(challenge);
        return null;
      }
      const user = await this.users.active(manager, challenge.userId);
      challenge.consumedAt = new Date();
      await repository.save(challenge);
      if (
        !user ||
        user.authVersion !== challenge.authVersion ||
        this.destination(user, challenge.channel) !== challenge.destination
      )
        return null;
      if (challenge.channel === "email") {
        await this.grantConfiguredTestAdmin(
          manager,
          user,
          challenge.destination,
        );
      }
      return this.auth.createSession(manager, user);
    });
    // Throw after committing failed attempts so every wrong code counts.
    if (!result)
      throw new UnauthorizedException("Invalid or expired verification code");
    return result;
  }
}
