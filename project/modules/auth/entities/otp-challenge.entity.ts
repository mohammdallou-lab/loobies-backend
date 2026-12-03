import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import type { Relation } from "typeorm";
import { UserEntity } from "../../users/entities/user.entity.js";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";

export type OtpChannel = "email" | "whatsapp";

@Entity({ name: "otp_challenges" })
export class OtpChallengeEntity extends IdEntity {
  @Column({ name: "auth_version", type: "integer", default: 0 })
  authVersion!: number;
  @Column({ name: "phone_e164", type: "text", nullable: true })
  phoneE164!: string | null;

  @Column({ name: "code_digest", type: "text", nullable: false })
  codeDigest!: string;

  @Column({ name: "expires_at", type: TimesTamptz, nullable: false })
  expiresAt!: Date;

  @Column({ name: "attempt_count", type: "integer", nullable: false })
  attemptCount!: number;

  @Column({ name: "consumed_at", type: TimesTamptz, nullable: true })
  consumedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @Column({ name: "user_id", type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne("UserEntity", { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({
    name: "user_id",
    foreignKeyConstraintName: "FK_otp_challenges_user",
  })
  user!: Relation<UserEntity> | null;

  @Column({ type: "text", nullable: true })
  channel!: OtpChannel | null;

  @Column({ type: "text", nullable: true })
  destination!: string | null;
}
