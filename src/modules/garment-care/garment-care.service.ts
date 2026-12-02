import { Injectable } from "@nestjs/common";
import type { EntityManager } from "typeorm";
@Injectable()
export class GarmentCareService {
  async record(
    m: EntityManager,
    unit: string,
    actor: string,
    kind: string,
    notes?: string,
  ) {
    await m.query(
      `INSERT INTO care_events(kind,notes,occurred_at,garment_unit_id,performed_by) VALUES($1,$2,now(),$3,$4)`,
      [kind, notes ?? null, unit, actor],
    );
  }
}
