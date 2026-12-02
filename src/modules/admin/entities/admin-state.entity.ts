import {
  Entity,
  Column,
  PrimaryColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import type { UserEntity } from "../../users/entities/user.entity.js";
@Entity("system_settings")
export class SystemSettingEntity {
  @PrimaryColumn({ type: "text" }) section!: string;
  @Column({ type: "jsonb" }) value!: Record<string, unknown>;
  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date;
  @ManyToOne("UserEntity", { nullable: true })
  @JoinColumn({ name: "updated_by" })
  updatedBy!: Relation<UserEntity> | null;
}
@Entity("admin_notification_reads")
export class AdminNotificationReadEntity {
  @PrimaryColumn({ name: "user_id", type: "uuid" }) userId!: string;
  @PrimaryColumn({ name: "notification_id", type: "text" })
  notificationId!: string;
  @ManyToOne("UserEntity", { nullable: false })
  @JoinColumn({ name: "user_id" })
  user!: Relation<UserEntity>;
  @CreateDateColumn({ name: "read_at", type: "timestamptz" }) readAt!: Date;
}
@Entity("admin_audit_events")
export class AdminAuditEventEntity extends IdEntity {
  @ManyToOne("UserEntity", { nullable: false })
  @JoinColumn({ name: "actor_id" })
  actor!: Relation<UserEntity>;
  @Column({ type: "text" }) action!: string;
  @Column({ name: "subject_id", type: "uuid" }) subjectId!: string;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
