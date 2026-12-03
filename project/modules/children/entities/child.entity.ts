import {
  Check,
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
@Check("CHK_children_height_cm_positive", '"height_cm" > 0')
@Check("CHK_children_nickname_not_empty", "length(trim(nickname)) > 0")
@Entity({ name: "children" })
export class ChildEntity extends IdEntity {
  @Column({ name: "archived_at", type: TimesTamptz, nullable: true })
  archivedAt!: Date | null;
  @Column({ type: "text", nullable: false })
  nickname!: string;

  @Column({ name: "birth_month", type: "date", nullable: false })
  birthMonth!: string;

  @Column({ name: "height_cm", type: "smallint", nullable: true })
  heightCm!: number | null;

  @Column({ type: "text", nullable: true })
  style!: string | null;

  @CreateDateColumn({ name: "created_at", type: TimesTamptz })
  createdAt!: Date;

  @ManyToOne("UserEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<UserEntity>;
}
