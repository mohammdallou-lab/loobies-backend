import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import type { ChildInputDto } from "./dto/child-input.dto.js";
@Injectable()
export class ChildrenService {
  constructor(private readonly db: DataSource) {}
  list(user: string) {
    return this.db.query(
      `SELECT id,nickname,to_char(birth_month,'YYYY-MM-DD') AS "birthMonth",height_cm AS "heightCm",style FROM children WHERE user_id=$1 ORDER BY created_at,id`,
      [user],
    );
  }
  async requireOwned(m: EntityManager, id: string, user: string) {
    const [child] = await m.query(
      `SELECT id FROM children WHERE id=$1 AND user_id=$2 FOR SHARE`,
      [id, user],
    );
    if (!child) throw new NotFoundException("Child not found");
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
