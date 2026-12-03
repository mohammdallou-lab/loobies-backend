import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import { TimesTamptz } from "../../../common/Const/base-date-const.js";
import { UserEntity } from "../../users/entities/user.entity.js";

@Entity({ name: "sessions" })
export class SessionEntity extends IdEntity {
  @Column({ name: "token_digest", type: "text", unique: true, nullable: false })
  tokenDigest!: string;

  @Column({ name: "expires_at", type: TimesTamptz, nullable: false })
  expiresAt!: Date;

  @Column({ name: "revoked_at", type: TimesTamptz, nullable: true })
  revokedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne("UserEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<UserEntity>;
}
