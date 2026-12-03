import {
  BadRequestException,
  Inject,
  Injectable,
  HttpException,
  UnauthorizedException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { ConfigType } from "@nestjs/config";
import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { authConfig } from "./auth.config.js";
import { AuthService } from "./auth.service.js";
import { UserService } from "../users/Repo/user.service.js";
import { OtpDeliveryService } from "./otp-delivery.service.js";
import type { OtpChannel } from "./entities/otp-challenge.entity.js";
import type { ResetRequestDto } from "./account-actions.dto.js";
type Purpose = "password-reset" | "change-email" | "change-phone";
@Injectable()
export class AccountActionsService {
  constructor(
    private readonly db: DataSource,
    private readonly auth: AuthService,
    private readonly users: UserService,
    private readonly delivery: OtpDeliveryService,
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {}
  private digest(
    id: string,
    user: string,
    purpose: Purpose,
    destination: string,
    code: string,
  ) {
    return createHmac("sha256", this.config.otpSecret)
      .update(
        ["loobies-account-action", id, user, purpose, destination, code].join(
          ":",
        ),
      )
      .digest("hex");
  }
  private async issue(
    userId: string | undefined,
    purpose: Purpose,
    channel: OtpChannel,
    destination: string,
    version?: number,
  ) {
    const id = randomUUID(),
      code = String(randomInt(100000, 1000000)),
      expiresAt = new Date(Date.now() + 300000),
      generic = {
        challengeId: id,
        expiresAt,
        retryAfterSeconds: 60,
        message:
          "If the account is eligible, a verification code will be sent.",
      };
    if (!userId) return generic;
    const created = await this.db.transaction(async (m) => {
      await this.auth.securityLock(m, userId);
      const user = await this.users.active(m, userId);
      if (!user || (version !== undefined && version !== user.authVersion))
        throw new UnauthorizedException("Account changed; authenticate again");
      const [{ count, latest }] = await m.query(
        `SELECT count(*)::int AS count,max(created_at) AS latest FROM auth_actions WHERE user_id=$1 AND purpose=$2 AND created_at>now()-interval '1 hour'`,
        [userId, purpose],
      );
      if (
        count >= 5 ||
        (latest && Date.now() - new Date(latest).getTime() < 60000)
      ) {
        if (purpose === "password-reset") return false;
        throw new HttpException("Try again later", 429);
      }
      await m.query(
        `UPDATE auth_actions SET consumed_at=now() WHERE user_id=$1 AND purpose=$2 AND consumed_at IS NULL`,
        [userId, purpose],
      );
      await m.query(
        `INSERT INTO auth_actions(id,user_id,purpose,channel,destination,auth_version,code_digest,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          id,
          userId,
          purpose,
          channel,
          destination,
          user.authVersion,
          this.digest(id, userId, purpose, destination, code),
          expiresAt,
        ],
      );
      return true;
    });
    if (created) {
      try {
        await this.delivery.send(
          channel,
          destination,
          code,
          purpose === "password-reset" ? "password-reset" : "identity-change",
        );
      } catch (error) {
        await this.db.query(
          `UPDATE auth_actions SET consumed_at=now() WHERE id=$1`,
          [id],
        );
        if (purpose !== "password-reset") throw error;
      }
    }
    return generic;
  }
  async requestReset(d: ResetRequestDto) {
    if (Boolean(d.email) === Boolean(d.phoneNumber))
      throw new BadRequestException("Provide exactly one email or phone");
    const user = await this.users.credentials(
      d.email ? { email: d.email } : { phoneNumber: d.phoneNumber! },
    );
    const channel = d.email ? "email" : "whatsapp",
      destination = d.email
        ? d.email.trim().toLowerCase()
        : d.phoneNumber!.startsWith("0")
          ? "+963" + d.phoneNumber!.slice(1)
          : d.phoneNumber!;
    return this.issue(
      user?.status === "ACTIVE" ? user.id : undefined,
      "password-reset",
      channel,
      destination,
      user?.authVersion,
    );
  }
  async requestIdentity(
    userId: string,
    password: string,
    purpose: "change-email" | "change-phone",
    target: string,
  ) {
    const user = await this.auth.reauthenticate(userId, password),
      destination =
        purpose === "change-email"
          ? target.trim().toLowerCase()
          : target.startsWith("0")
            ? "+963" + target.slice(1)
            : target;
    return this.issue(
      user.id,
      purpose,
      purpose === "change-email" ? "email" : "whatsapp",
      destination,
      user.authVersion,
    );
  }
  async complete(
    id: string,
    code: string,
    purpose: Purpose,
    newPassword?: string,
    userId?: string,
  ) {
    const hash = newPassword
      ? await this.auth.hashPassword(newPassword)
      : undefined;
    const ok = await this.db.transaction(async (m) => {
      const [initial] = await m.query(
        `SELECT user_id FROM auth_actions WHERE id=$1 AND purpose=$2 AND ($3::uuid IS NULL OR user_id=$3)`,
        [id, purpose, userId ?? null],
      );
      if (!initial) return false;
      await this.auth.securityLock(m, initial.user_id);
      const [a] = await m.query(
          `SELECT * FROM auth_actions WHERE id=$1 FOR UPDATE`,
          [id],
        ),
        user = await this.users.active(m, initial.user_id);
      if (
        !a ||
        a.consumed_at ||
        a.expires_at <= new Date() ||
        a.attempts >= 5 ||
        !user ||
        user.authVersion !== a.auth_version
      )
        return false;
      const actual = Buffer.from(
          this.digest(id, user.id, purpose, a.destination, code),
          "hex",
        ),
        expected = Buffer.from(a.code_digest, "hex"),
        valid =
          actual.length === expected.length &&
          timingSafeEqual(actual, expected);
      await m.query(
        `UPDATE auth_actions SET attempts=attempts+1,consumed_at=CASE WHEN $2 OR attempts+1>=5 THEN now() ELSE consumed_at END WHERE id=$1`,
        [id, valid],
      );
      if (!valid) return false;
      if (purpose === "password-reset") {
        await this.users.replacePassword(m, user.id, hash!);
        await this.users.markContactVerified(m, user.id, a.channel as OtpChannel);
      } else {
        await this.users.replaceIdentity(m, user.id, purpose, a.destination);
      }
      await this.auth.revokeAll(m, user.id);
      await m.query(
        `UPDATE auth_actions SET consumed_at=COALESCE(consumed_at,now()) WHERE user_id=$1`,
        [user.id],
      );
      return true;
    });
    if (!ok)
      throw new UnauthorizedException("Invalid or expired verification code");
    return { changed: true, signInRequired: true };
  }
  async changePassword(id: string, current: string, next: string) {
    const user = await this.auth.reauthenticate(id, current),
      hash = await this.auth.hashPassword(next);
    await this.db.transaction(async (m) => {
      await this.auth.securityLock(m, id);
      const fresh = await this.users.active(m, id);
      if (!fresh || fresh.authVersion !== user.authVersion)
        throw new UnauthorizedException("Account changed; authenticate again");
      await this.users.replacePassword(m, id, hash);
      await this.auth.revokeAll(m, id);
      await m.query(
        `UPDATE auth_actions SET consumed_at=COALESCE(consumed_at,now()) WHERE user_id=$1`,
        [id],
      );
    });
    return { changed: true, signInRequired: true };
  }
}
