import { Entity, Column, Index, Check } from "typeorm";
import { DateEntity } from "../../../common/base/base-date-entity.js";
import { UserRole } from "../enums/user-role.js";
import { UserStatus } from "../enums/user-status.js";

@Entity("users")
@Check(
  "users_identity_present",
  "email IS NOT NULL OR phone_number IS NOT NULL",
)
@Index("users_email_casefold", { synchronize: false })
@Index("UQ_users_email", ["email"], { unique: true })
@Index("UQ_users_phone_number", ["phoneNumber"], { unique: true })
export class UserEntity extends DateEntity {
  @Column({ name: "auth_version", type: "integer", default: 0 })
  authVersion!: number;
  @Column({ type: "text", default: "system" }) theme!: string;
  @Column({
    name: "phone_number",
    type: "varchar",
    length: 20,
    nullable: true,
    unique: true,
  })
  phoneNumber: string | null;

  @Column({
    type: "varchar",
    length: 100,
    nullable: false,
  })
  name: string;

  @Column({
    type: "varchar",
    length: 255,
    nullable: true,
  })
  email: string | null;

  @Column({
    name: "email_verified_at",
    type: "timestamptz",
    nullable: true,
    select: false,
  })
  emailVerifiedAt!: Date | null;

  @Column({
    name: "phone_verified_at",
    type: "timestamptz",
    nullable: true,
    select: false,
  })
  phoneVerifiedAt!: Date | null;

  @Column({ type: "text", nullable: true }) city!: string | null;

  @Column({
    name: "password_hash",
    type: "varchar",
    length: 255,
    select: false,
    nullable: false,
  })
  passwordHash: string;

  @Column({
    type: "enum",
    enum: UserRole,
    enumName: "user_role_enum",
    default: UserRole.USER,
  })
  role: UserRole;

  @Column({
    type: "enum",
    enum: UserStatus,
    enumName: "user_status_enum",
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  @Column({
    name: "locale",
    type: "varchar",
    length: 10,
    default: "en",
  })
  locale: string;
}
