import { updateReturning } from "../../common/update-returning.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { randomUUID } from "node:crypto";
import { StorageService } from "../../common/services/Storage Service.js";
import { WalletsService } from "../wallets/wallets.service.js";
import { SettingsService } from "../admin/settings.service.js";
import { comparePoints, points } from "../../common/decimal.js";
import { paginated } from "../../common/dto/list-query.dto.js";
import type {
  CreateTopupDto,
  ReviewTopupDto,
  TopupQueryDto,
} from "./point-topups.dto.js";
@Injectable()
export class PointTopupsService {
  constructor(
    private readonly db: DataSource,
    private readonly wallets: WalletsService,
    private readonly settings: SettingsService,
    private readonly storage: StorageService,
  ) {}
  options(){return this.settings.paymentInstructions();}
  async create(user: string, d: CreateTopupDto, file?: Express.Multer.File) {
    const amount = points(d.amountSyp),
      reference = d.reference?.trim();
    if (!reference && !file)
      throw new BadRequestException(
        "Provide a transfer reference or receipt image",
      );
    if (comparePoints(amount, await this.settings.minimumTopup()) < 0)
      throw new BadRequestException("Below the minimum top-up");
    const proof = file
      ? await this.storage.upload(file, "private/topups")
      : null;
    let result;
    try {
      [result] = await this.db.query(
        `INSERT INTO point_topups(payment_provider,payment_reference,amount_syp,status,user_id,proof_key) VALUES('SHAM_CASH',$1,$2,'PENDING',$3,$4) RETURNING id,status,amount_syp AS "amountSyp",created_at AS "createdAt"`,
        [reference ?? `proof:${randomUUID()}`, amount, user, proof],
      );
    } catch (error) {
      if (proof) await this.storage.delete(proof);
      throw error;
    }
    return result;
  }
  async list(q: TopupQueryDto, user?: string) {
    const args = [user ?? null, q.status ?? null];
    const filter = `($1::uuid IS NULL OR user_id=$1) AND ($2::text IS NULL OR status::text=$2)`;
    const rows = await this.db.query(
      `SELECT id,user_id AS "userId",payment_reference AS reference,amount_syp AS "amountSyp",status,credited_points AS "creditedPoints",reviewed_at AS "reviewedAt",rejection_reason AS "rejectionReason",created_at AS "createdAt",proof_key IS NOT NULL AS "hasProof" FROM point_topups WHERE ${filter} ORDER BY created_at DESC,id LIMIT $3 OFFSET $4`,
      [...args, q.size, (q.page - 1) * q.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM point_topups WHERE ${filter}`,
      args,
    );
    return paginated(rows, total, q.page, q.size);
  }
  async approve(id: string, actor: string, d: ReviewTopupDto) {
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        `SELECT * FROM point_topups WHERE id=$1 FOR UPDATE`,
        [id],
      );
      if (!r) throw new NotFoundException("Top-up not found");
      if (r.status === "APPROVED")
        return { id, status: r.status, creditedPoints: r.credited_points };
      if (r.status !== "PENDING")
        throw new ConflictException("Top-up has already been reviewed");
      const reference = d.reference?.trim() ?? r.payment_reference;
      if (!reference || reference.startsWith("proof:"))
        throw new BadRequestException("Enter the verified transfer reference");
      const amount = points(d.amountSyp ?? r.amount_syp);
      await m.query(
        `UPDATE point_topups SET payment_reference=$2,amount_syp=$3,credited_points=$3,status='APPROVED',reviewed_by=$4,reviewed_at=now() WHERE id=$1`,
        [id, reference, amount, actor],
      );
      await this.wallets.change(
        m,
        r.user_id,
        "point_topup_id",
        id,
        amount,
        true,
      );
      return { id, status: "APPROVED", creditedPoints: amount };
    });
  }
  async reject(id: string, actor: string, reason: string) {
    if (!reason.trim())
      throw new BadRequestException("Rejection reason is required");
    const rows = await updateReturning(
      this.db,
      `UPDATE point_topups SET status='REJECTED',reviewed_at=now(),reviewed_by=$2,rejection_reason=$3 WHERE id=$1 AND status='PENDING' RETURNING id,status`,
      [id, actor, reason.trim()],
    );
    if (!rows.length)
      throw new ConflictException("Top-up not found or already reviewed");
    return rows[0];
  }
  async proof(id: string, user: string, admin: boolean) {
    const [r] = await this.db.query(
      `SELECT proof_key FROM point_topups WHERE id=$1 AND ($2::boolean OR user_id=$3)`,
      [id, admin, user],
    );
    if (!r?.proof_key) throw new NotFoundException("Receipt not found");
    return this.storage.read(r.proof_key);
  }
}
