import { Injectable } from "@nestjs/common";
import type { EntityManager } from "typeorm";
@Injectable()
export class AdminAuditService {
  record(m: EntityManager, actor: string, action: string, subject: string) {
    return m.query(
      `INSERT INTO admin_audit_events(actor_id,action,subject_id) VALUES($1,$2,$3)`,
      [actor, action, subject],
    );
  }
}
