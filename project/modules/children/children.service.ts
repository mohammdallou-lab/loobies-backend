import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import type { ChildInputDto, ChildUpdateDto } from "./dto/child-input.dto.js";
@Injectable()
export class ChildrenService {
  constructor(private readonly db: DataSource) {}
  list(user: string, includeArchived = false) {
    return this.db.query(
      `SELECT id,nickname,to_char(birth_month,'YYYY-MM-DD') AS "birthMonth",height_cm AS "heightCm",style,archived_at AS "archivedAt" FROM children WHERE user_id=$1 AND ($2 OR archived_at IS NULL) ORDER BY created_at,id LIMIT 1000`,
      [user, includeArchived],
    );
  }
  async requireOwned(m: EntityManager, id: string, user: string) {
    const [child] = await m.query(
      `SELECT id FROM children WHERE id=$1 AND user_id=$2 AND archived_at IS NULL FOR SHARE`,
      [id, user],
    );
    if (!child) throw new NotFoundException("Child not found");
  }
  async update(user: string, id: string, d: ChildUpdateDto) {
    if (
      (d.nickname !== undefined && !d.nickname.trim()) ||
      (d.birthMonth !== undefined &&
        d.birthMonth > new Date().toISOString().slice(0, 10))
    )
      throw new BadRequestException("Invalid child information");
    return this.db.transaction(async (m) => {
      const [child] = await m.query(
        `SELECT id FROM children WHERE id=$1 AND user_id=$2 AND archived_at IS NULL FOR UPDATE`,
        [id, user],
      );
      if (!child) throw new NotFoundException("Child not found");
      const [updated] = await m.query(
        `WITH changed AS (UPDATE children SET nickname=COALESCE($3,nickname),birth_month=COALESCE($4::date,birth_month),height_cm=COALESCE($5,height_cm),style=COALESCE($6,style) WHERE id=$1 AND user_id=$2 RETURNING *) SELECT id,nickname,to_char(birth_month,'YYYY-MM-DD') AS "birthMonth",height_cm AS "heightCm",style,archived_at AS "archivedAt" FROM changed`,
        [
          id,
          user,
          d.nickname?.trim() ?? null,
          d.birthMonth ?? null,
          d.heightCm ?? null,
          d.style ?? null,
        ],
      );
      return updated;
    });
  }
  async archive(user: string, id: string) {
    await this.db.transaction(async (m) => {
      const [child] = await m.query(
        `SELECT id,archived_at FROM children WHERE id=$1 AND user_id=$2 FOR UPDATE`,
        [id, user],
      );
      if (!child) throw new NotFoundException("Child not found");
      if (child.archived_at) return;
      const [open] = await m.query(
        `SELECT 1 WHERE EXISTS(SELECT 1 FROM subscriptions WHERE child_id=$1 AND closed_at IS NULL) OR EXISTS(SELECT 1 FROM rentals WHERE child_id=$1 AND status NOT IN ('RETURNED','CANCELLED') AND purchased_at IS NULL)`,
        [id],
      );
      if (open)
        throw new ConflictException(
          "Close the subscription or return the rental before archiving this child",
        );
      await m.query(`UPDATE children SET archived_at=now() WHERE id=$1`, [id]);
    });
  }
  async create(user: string, d: ChildInputDto) {
    if (
      !d.nickname.trim() ||
      d.birthMonth > new Date().toISOString().slice(0, 10)
    )
      throw new BadRequestException("Invalid child information");
    const [child] = await this.db.query(
      `INSERT INTO children(user_id,nickname,birth_month,height_cm,style) VALUES($1,$2,$3,$4,$5) RETURNING id,nickname,to_char(birth_month,'YYYY-MM-DD') AS "birthMonth",height_cm AS "heightCm",style`,
      [
        user,
        d.nickname.trim(),
        d.birthMonth,
        d.heightCm ?? null,
        d.style ?? null,
      ],
    );
    return child;
  }
}
