import { updateReturning } from "../../common/update-returning.js";
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { points } from "../../common/decimal.js";
import { ListQueryDto, paginated } from "../../common/dto/list-query.dto.js";
const sourceKinds = {
  point_topup_id: "TOPUP",
  sale_request_id: "TRADE_IN",
  order_id: "ORDER_PAYMENT",
  rental_id: "RENTAL",
  subscription_cycle_id: "SUBSCRIPTION",
  keep_purchase_id: "KEEP_PURCHASE",
} as const;
export type PaymentSource = keyof typeof sourceKinds;
@Injectable()
export class WalletsService {
  constructor(private readonly db: DataSource) {}
  async lockedBalance(m: EntityManager, user: string) {
    const [w] = await m.query(
      `SELECT balance_points AS balance FROM wallets WHERE user_id=$1 FOR UPDATE`,
      [user],
    );
    if (!w) throw new NotFoundException("Wallet not found");
    return w.balance as string;
  }
  async open(m: EntityManager, user: string) {
    await m.query(`INSERT INTO wallets(user_id,balance_points) VALUES($1,0)`, [
      user,
    ]);
  }
  async balance(user: string) {
    const [wallet] = await this.db.query(
      `SELECT id,balance_points AS "balancePoints" FROM wallets WHERE user_id=$1`,
      [user],
    );
    if (!wallet) throw new NotFoundException("Wallet not found");
    return wallet;
  }
  async transactions(user: string, q: ListQueryDto) {
    const rows = await this.db.query(
      `SELECT e.id,e.kind,e.delta_points AS "deltaPoints",e.created_at AS "createdAt",COALESCE(e.sale_request_id,e.point_topup_id,e.order_id,e.rental_id,e.subscription_cycle_id,e.keep_purchase_id) AS "referenceId" FROM wallet_entries e JOIN wallets w ON w.id=e.wallet_id WHERE w.user_id=$1 ORDER BY e.created_at DESC,e.id LIMIT $2 OFFSET $3`,
      [user, q.size, (q.page - 1) * q.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM wallet_entries e JOIN wallets w ON w.id=e.wallet_id WHERE w.user_id=$1`,
      [user],
    );
    return paginated(rows, total, q.page, q.size);
  }
  async change(
    m: EntityManager,
    user: string,
    source: PaymentSource,
    reference: string,
    amount: string,
    credit = false,
    event = "base",
  ) {
    const value = points(amount);
    if (
      credit !== (source === "point_topup_id" || source === "sale_request_id")
    )
      throw new ConflictException("Invalid accounting direction");
    const [wallet] = await m.query(
      `SELECT id,balance_points FROM wallets WHERE user_id=$1 FOR UPDATE`,
      [user],
    );
    if (!wallet) throw new NotFoundException("Wallet not found");
    const eventKey = `${source}:${reference}:${event}`;
    const [previous] = await m.query(
      `SELECT id FROM wallet_entries WHERE event_key=$1 AND wallet_id=$2`,
      [eventKey, wallet.id],
    );
    if (previous) return;
    const changed = await updateReturning(
      m,
      `UPDATE wallets SET balance_points=balance_points+($2::numeric) WHERE id=$1 AND balance_points+($2::numeric)>=0 RETURNING id`,
      [wallet.id, credit ? value : `-${value}`],
    );
    if (!changed.length) throw new ConflictException("Insufficient points");
    await m.query(
      `INSERT INTO wallet_entries(wallet_id,kind,delta_points,"${source}",event_key) VALUES($1,$2,$3::numeric,$4,$5)`,
      [
        wallet.id,
        sourceKinds[source],
        credit ? value : `-${value}`,
        reference,
        eventKey,
      ],
    );
  }
}
