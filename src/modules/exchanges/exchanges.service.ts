import { Injectable, NotFoundException } from "@nestjs/common";
import type { EntityManager } from "typeorm";
@Injectable()
export class ExchangesService {
  async get(m: EntityManager, id: string) {
    const [r] = await m.query(
      `SELECT id,status,old_box_id AS "oldBoxId",replacement_box_id AS "replacementBoxId",requested_size_id AS "sizeId",fee_points AS "feePoints",requested_at AS "requestedAt",completed_at AS "completedAt" FROM exchanges WHERE id=$1`,
      [id],
    );
    if (!r) throw new NotFoundException("Exchange not found");
    return r;
  }
  async request(m: EntityManager, box: string, size: string, fee: string) {
    const [r] = await m.query(
      `INSERT INTO exchanges(old_box_id,requested_size_id,fee_points) VALUES($1,$2,$3) RETURNING id`,
      [box, size, fee],
    );
    return this.get(m, r.id);
  }
  async prepared(m: EntityManager, id: string, box: string) {
    await m.query(
      `UPDATE exchanges SET status='APPROVED',replacement_box_id=$2 WHERE id=$1`,
      [id, box],
    );
  }
  async complete(m: EntityManager, id: string) {
    await m.query(
      `UPDATE exchanges SET status='COMPLETED',completed_at=now() WHERE id=$1`,
      [id],
    );
  }
  async reject(m: EntityManager, id: string) {
    await m.query(`UPDATE exchanges SET status='REJECTED' WHERE id=$1`, [id]);
  }
}
