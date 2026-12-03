import { Entity, Column, PrimaryGeneratedColumn } from "typeorm";
@Entity("auth_actions")
export class AuthActionEntity {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "user_id", type: "uuid" }) userId!: string;
  @Column({ type: "text" }) purpose!: string;
  @Column({ type: "text" }) channel!: string;
  @Column({ type: "text" }) destination!: string;
  @Column({ name: "auth_version", type: "integer" }) authVersion!: number;
  @Column({ name: "code_digest", type: "text" }) codeDigest!: string;
  @Column({ type: "integer", default: 0 }) attempts!: number;
  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;
  @Column({ name: "expires_at", type: "timestamptz" }) expiresAt!: Date;
  @Column({ name: "consumed_at", type: "timestamptz", nullable: true })
  consumedAt!: Date | null;
}
