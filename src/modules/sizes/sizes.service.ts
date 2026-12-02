import { updateReturning } from "../../common/update-returning.js";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import type { SizeSettingsItemDto } from "./dto/size-settings.dto.js";
@Injectable()
export class SizesService {
  constructor(private readonly db: DataSource) {}
  active(){return this.db.query(`SELECT id,code,label,min_age_months AS "minAge",max_age_months AS "maxAge",min_height_cm AS "minHeight",max_height_cm AS "maxHeight" FROM sizes WHERE is_active ORDER BY size_rank LIMIT 100`);}
  list(manager: EntityManager = this.db.manager) {
    return manager.query(
      `SELECT id,label AS name,min_age_months AS min,max_age_months AS max,min_height_cm AS "minHeight",max_height_cm AS "maxHeight",is_active AS enabled FROM sizes ORDER BY size_rank`,
    );
  }
  async configure(rows: SizeSettingsItemDto[], m: EntityManager) {
    const names = new Set<string>(),
      ids = new Set<string>();
    await m.query(
      `SELECT pg_advisory_xact_lock(hashtextextended('size-settings',0))`,
    );
    for (const row of rows) {
      const name = row.name.trim();
      if (
        !name ||
        row.max <= row.min ||
        (row.minHeight !== undefined &&
          row.maxHeight !== undefined &&
          row.minHeight > row.maxHeight) ||
        names.has(name.toLowerCase()) ||
        (row.id && ids.has(row.id))
      )
        throw new BadRequestException("Invalid or duplicate size");
      names.add(name.toLowerCase());
      if (row.id) ids.add(row.id);
      if (row.id) {
        const changed = await updateReturning(
          m,
          `UPDATE sizes SET label=$2,min_age_months=$3,max_age_months=$4,is_active=$5,min_height_cm=COALESCE($6,min_height_cm),max_height_cm=COALESCE($7,max_height_cm) WHERE id=$1 RETURNING id`,
          [
            row.id,
            name,
            row.min,
            row.max,
            row.enabled,
            row.minHeight,
            row.maxHeight,
          ],
        );
        if (!changed.length) throw new NotFoundException("Size not found");
      } else
        await m.query(
          `INSERT INTO sizes(code,label,min_age_months,max_age_months,is_active,min_height_cm,max_height_cm,size_rank) VALUES(gen_random_uuid()::text,$1,$2,$3,$4,$5,$6,(SELECT COALESCE(max(size_rank),0)+1 FROM sizes))`,
          [name, row.min, row.max, row.enabled, row.minHeight, row.maxHeight],
        );
    }
    return this.list(m);
  }
}
