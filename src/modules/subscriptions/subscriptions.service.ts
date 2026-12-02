import { lockFulfilment } from "../../common/fulfilment-lock.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { createHash } from "node:crypto";
import { ChildrenService } from "../children/children.service.js";
import { PickupLocationsService } from "../pickup-locations/pickup-locations.service.js";
import { SubscriptionBoxesService } from "../boxes/subscription-boxes.service.js";
import { ExchangesService } from "../exchanges/exchanges.service.js";
import { WalletsService } from "../wallets/wallets.service.js";
import { AdminAuditService } from "../admin/admin-audit.service.js";
import { points } from "../../common/decimal.js";
import { ListQueryDto, paginated } from "../../common/dto/list-query.dto.js";
import type {
  PlanInputDto,
  SubscribeDto,
  RenewSubscriptionDto,
} from "./subscriptions.dto.js";
const fingerprint = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly db: DataSource,
    private readonly children: ChildrenService,
    private readonly pickups: PickupLocationsService,
    private readonly boxes: SubscriptionBoxesService,
    private readonly exchanges: ExchangesService,
    private readonly wallets: WalletsService,
    private readonly audit: AdminAuditService,
  ) {}
  plans(admin = false) {
    return this.db.query(
      `SELECT p.id,p.name,p.period_price_points AS "periodPricePoints",p.item_count AS "itemCount",p.period_months AS "periodMonths",p.exchange_limit AS "exchangeLimit",p.exchange_fee_points AS "exchangeFeePoints",p.status,ARRAY(SELECT size_id FROM plan_sizes WHERE plan_id=p.id ORDER BY size_id) AS "sizeIds" FROM plans p WHERE ($1 OR p.status='ACTIVE') ORDER BY name,id LIMIT 1000`,
      [admin],
    );
  }
  async savePlan(d: PlanInputDto, id?: string) {
    if (!d.name.trim())
      throw new BadRequestException("Plan name cannot be blank");
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const sizes = await m.query(
        `SELECT id FROM sizes WHERE id=ANY($1::uuid[]) AND is_active FOR SHARE`,
        [d.sizeIds],
      );
      if (sizes.length !== d.sizeIds.length)
        throw new BadRequestException("Choose active sizes");
      const args = [
        d.name.trim(),
        points(d.periodPricePoints),
        d.itemCount,
        d.periodMonths,
        d.exchangeLimit,
        points(d.exchangeFeePoints, true),
        d.status ?? "ACTIVE",
      ];
      let planId = id;
      if (id) {
        const [p] = await m.query(
          `SELECT id FROM plans WHERE id=$1 FOR UPDATE`,
          [id],
        );
        if (!p) throw new NotFoundException("Plan not found");
        await m.query(
          `UPDATE plans SET name=$1,period_price_points=$2,item_count=$3,period_months=$4,exchange_limit=$5,exchange_fee_points=$6,status=$7::plans_status_enum WHERE id=$8`,
          [...args, id],
        );
        await m.query(`DELETE FROM plan_sizes WHERE plan_id=$1`, [id]);
      } else {
        const [p] = await m.query(
          `INSERT INTO plans(name,period_price_points,item_count,period_months,exchange_limit,exchange_fee_points,status) VALUES($1,$2,$3,$4,$5,$6,$7::plans_status_enum) RETURNING id`,
          args,
        );
        planId = p.id;
      }
      await m.query(
        `INSERT INTO plan_sizes(plan_id,size_id) SELECT $1,unnest($2::uuid[])`,
        [planId, d.sizeIds],
      );
      return {
        id: planId,
        name: d.name.trim(),
        periodPricePoints: points(d.periodPricePoints),
        itemCount: d.itemCount,
        periodMonths: d.periodMonths,
        exchangeLimit: d.exchangeLimit,
        exchangeFeePoints: points(d.exchangeFeePoints, true),
        sizeIds: d.sizeIds,
        status: d.status ?? "ACTIVE",
      };
    });
  }
  async list(q: ListQueryDto, user?: string) {
    const rows = await this.db.query(
      `SELECT s.id,s.status,s.child_id AS "childId",s.plan_id AS "planId",s.started_at AS "startedAt" FROM subscriptions s JOIN children c ON c.id=s.child_id WHERE ($1::uuid IS NULL OR c.user_id=$1) ORDER BY s.started_at DESC,s.id LIMIT $2 OFFSET $3`,
      [user ?? null, q.size, (q.page - 1) * q.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM subscriptions s JOIN children c ON c.id=s.child_id WHERE ($1::uuid IS NULL OR c.user_id=$1)`,
      [user ?? null],
    );
    return paginated(rows, total, q.page, q.size);
  }
  private async owned(m: EntityManager, id: string, user?: string) {
    const [s] = await m.query(
      `SELECT s.*,c.user_id AS "userId" FROM subscriptions s JOIN children c ON c.id=s.child_id WHERE s.id=$1 AND ($2::uuid IS NULL OR c.user_id=$2) FOR UPDATE OF s`,
      [id, user ?? null],
    );
    if (!s) throw new NotFoundException("Subscription not found");
    return s;
  }
  async detail(id: string, user?: string) {
    const [s] = await this.db.query(
      `SELECT s.id,s.status,s.child_id AS "childId",s.plan_id AS "planId",s.started_at AS "startedAt",s.closed_at AS "closedAt" FROM subscriptions s JOIN children c ON c.id=s.child_id WHERE s.id=$1 AND ($2::uuid IS NULL OR c.user_id=$2)`,
      [id, user ?? null],
    );
    if (!s) throw new NotFoundException("Subscription not found");
    const cycles = await this.db.query(
      `SELECT id,period_start::text AS "periodStart",period_end::text AS "periodEnd",charged_points AS "chargedPoints",period_months AS "periodMonths",item_count AS "itemCount",exchange_limit AS "exchangeLimit",exchange_fee_points AS "exchangeFeePoints",status FROM subscription_cycles WHERE subscription_id=$1 ORDER BY created_at,id`,
      [id],
    );
    for (const cycle of cycles) {
      const boxes = await this.db.query(
        `SELECT id FROM boxes WHERE subscription_cycle_id=$1 ORDER BY id`,
        [cycle.id],
      );
      cycle.boxes = await Promise.all(
        boxes.map((b: { id: string }) =>
          this.boxes.detail(this.db.manager, b.id),
        ),
      );
    }
    return { ...s, cycles };
  }
  private async cycle(
    m: EntityManager,
    subscription: string,
    planId: string,
    size: string,
    pickupId: string,
    key: string,
    hash: string,
    user: string,
  ) {
    const [p] = await m.query(
      `SELECT p.* FROM plans p JOIN plan_sizes ps ON ps.plan_id=p.id JOIN sizes s ON s.id=ps.size_id WHERE p.id=$1 AND ps.size_id=$2 AND p.status='ACTIVE' AND s.is_active FOR SHARE OF p,ps,s`,
      [planId, size],
    );
    if (!p)
      throw new BadRequestException("Plan or selected size is not available");
    const pickup = await this.pickups.requireActive(m, pickupId);
    const [cycle] = await m.query(
      `INSERT INTO subscription_cycles(subscription_id,charged_points,status,idempotency_key,request_hash,period_months,item_count,exchange_limit,exchange_fee_points,allowed_size_ids) VALUES($1,$2,'CHARGED',$3,$4,$5,$6,$7,$8,ARRAY(SELECT size_id FROM plan_sizes WHERE plan_id=$9)) RETURNING id`,
      [
        subscription,
        p.period_price_points,
        key,
        hash,
        p.period_months,
        p.item_count,
        p.exchange_limit,
        p.exchange_fee_points,
        planId,
      ],
    );
    await this.boxes.create(m, cycle.id, size, pickup, p.item_count);
    await this.wallets.change(
      m,
      user,
      "subscription_cycle_id",
      cycle.id,
      p.period_price_points,
    );
  }
  async subscribe(user: string, d: SubscribeDto, key: string) {
    const id = await this.db.transaction((m) => this.createIn(m, user, d, key));
    return this.detail(id, user);
  }
  async createIn(m: EntityManager, user: string, d: SubscribeDto, key: string) {
    await lockFulfilment(m);

    const hash = fingerprint(d);

    await this.children.requireOwned(m, d.childId, user);
    await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, [
      `subscription:${d.childId}`,
    ]);
    const [old] = await m.query(
      `SELECT id,request_hash FROM subscriptions WHERE child_id=$1 AND idempotency_key=$2`,
      [d.childId, key],
    );
    if (old) {
      if (old.request_hash !== hash)
        throw new ConflictException("Idempotency key payload differs");
      return old.id;
    }
    const [open] = await m.query(
      `SELECT id FROM subscriptions WHERE child_id=$1 AND closed_at IS NULL`,
      [d.childId],
    );
    if (open)
      throw new ConflictException("Child already has an open subscription");
    const [s] = await m.query(
      `INSERT INTO subscriptions(child_id,plan_id,requested_size_id,idempotency_key,request_hash,status,started_at) VALUES($1,$2,$3,$4,$5,'ACTIVE',now()) RETURNING id`,
      [d.childId, d.planId, d.sizeId, key, hash],
    );
    await this.cycle(
      m,
      s.id,
      d.planId,
      d.sizeId,
      d.pickupLocationId,
      key,
      hash,
      user,
    );
    return s.id;
  }
  async renew(user: string, id: string, d: RenewSubscriptionDto, key: string) {
    const hash = fingerprint(d);
    await this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const s = await this.owned(m, id, user);
      const [old] = await m.query(
        `SELECT request_hash FROM subscription_cycles WHERE subscription_id=$1 AND idempotency_key=$2`,
        [id, key],
      );
      if (old) {
        if (old.request_hash !== hash)
          throw new ConflictException("Idempotency key payload differs");
        return;
      }
      if (s.status !== "ACTIVE")
        throw new ConflictException("Subscription is closed");
      const [last] = await m.query(
        `SELECT id,period_end IS NOT NULL AND period_end<=(now() AT TIME ZONE 'Asia/Damascus')::date AS ended FROM subscription_cycles WHERE subscription_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1`,
        [id],
      );
      const [outstanding] = await m.query(
        `SELECT 1 FROM boxes WHERE subscription_cycle_id=$1 AND status NOT IN ('RETURNED','CANCELLED') LIMIT 1`,
        [last?.id],
      );
      if (!last?.ended || outstanding)
        throw new ConflictException(
          "Wait for the period to end and return the previous box before renewing",
        );
      await this.cycle(
        m,
        id,
        s.plan_id,
        d.sizeId,
        d.pickupLocationId,
        key,
        hash,
        user,
      );
    });
    return this.detail(id, user);
  }
  async close(user: string, id: string) {
    await this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const s = await this.owned(m, id, user);
      if (s.status === "CLOSED") return;
      const [open] = await m.query(
        `SELECT 1 FROM boxes b JOIN subscription_cycles c ON c.id=b.subscription_cycle_id WHERE c.subscription_id=$1 AND b.status NOT IN ('RETURNED','CANCELLED') LIMIT 1`,
        [id],
      );
      if (open) throw new ConflictException("Return all boxes before closing");
      await m.query(
        `UPDATE subscriptions SET status='CLOSED',closed_at=now() WHERE id=$1`,
        [id],
      );
    });
    return this.detail(id, user);
  }
  private async boxContext(m: EntityManager, box: string, user?: string) {
    const [ref] = await m.query(
      `SELECT c.subscription_id FROM boxes b JOIN subscription_cycles c ON c.id=b.subscription_cycle_id WHERE b.id=$1`,
      [box],
    );
    if (!ref) throw new NotFoundException("Box not found");
    const sub = await this.owned(m, ref.subscription_id, user);
    const [cycle] = await m.query(
      `SELECT c.*,(c.period_end IS NULL OR c.period_end>(now() AT TIME ZONE 'Asia/Damascus')::date) AS valid FROM subscription_cycles c JOIN boxes b ON b.subscription_cycle_id=c.id WHERE b.id=$1 FOR UPDATE OF c`,
      [box],
    );
    return { sub, cycle };
  }
  async curateBox(id: string, units: string[], actor: string) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const { cycle } = await this.boxContext(m, id);
      const box = await this.boxes.curate(m, id, units, cycle.item_count);
      await this.audit.record(m, actor, "BOX_CURATED", id);
      return box;
    });
  }
  async transitionBox(id: string, target: string, actor: string) {
    await this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const { cycle } = await this.boxContext(m, id);
      if (target === "PICKED_UP") {
        const [pending] = await m.query(
          `SELECT 1 FROM exchanges WHERE replacement_box_id=$1 AND status<>'COMPLETED'`,
          [id],
        );
        if (pending)
          throw new ConflictException(
            "Use exchange completion to return the old box and hand over the replacement together",
          );
      }
      if (target === "PICKED_UP" && !cycle.valid)
        throw new ConflictException("Cycle has expired");
      if (target === "RETURNED") {
        const [pending] = await m.query(
          `SELECT 1 FROM exchanges WHERE old_box_id=$1 AND status IN ('REQUESTED','APPROVED','PROCESSING')`,
          [id],
        );
        if (pending)
          throw new ConflictException(
            "Complete or reject the pending exchange first",
          );
      }
      await this.boxes.transition(m, id, target, actor);
      if (target === "PICKED_UP" && !cycle.period_start)
        await m.query(
          `UPDATE subscription_cycles SET period_start=(now() AT TIME ZONE 'Asia/Damascus')::date,period_end=((now() AT TIME ZONE 'Asia/Damascus')::date+make_interval(months=>period_months))::date WHERE id=$1`,
          [cycle.id],
        );
      await this.audit.record(m, actor, `BOX_${target}`, id);
    });
    return this.boxes.detail(this.db.manager, id);
  }
  async keep(user: string, box: string, item: string) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      await this.boxContext(m, box, user);
      return this.boxes.keep(m, box, item, user);
    });
  }
  async requestExchange(user: string, box: string, size: string) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const { cycle } = await this.boxContext(m, box, user),
        current = await this.boxes.detail(m, box);
      const [previous] = await m.query(
        `SELECT id,requested_size_id FROM exchanges WHERE old_box_id=$1 AND status IN ('REQUESTED','APPROVED','PROCESSING')`,
        [box],
      );
      if (previous) {
        if (previous.requested_size_id !== size)
          throw new ConflictException("Exchange request has another size");
        return this.exchanges.get(m, previous.id);
      }
      if (current.status !== "PICKED_UP" || !cycle.valid)
        throw new ConflictException(
          "Exchange requires an active picked-up box",
        );
      const [{ count }] = await m.query(
        `SELECT count(*)::int AS count FROM exchanges e JOIN boxes b ON b.id=e.old_box_id WHERE b.subscription_cycle_id=$1 AND e.status<>'REJECTED'`,
        [cycle.id],
      );
      if (count >= cycle.exchange_limit)
        throw new ConflictException("Cycle exchange limit reached");
      const [validSize] = await m.query(
        `SELECT 1 FROM sizes WHERE id=$1 AND id=ANY($2::uuid[]) AND is_active`,
        [size, cycle.allowed_size_ids],
      );
      if (!validSize)
        throw new BadRequestException("Size is not available in this plan");
      return this.exchanges.request(m, box, size, cycle.exchange_fee_points);
    });
  }
  async exchangeAction(id: string, action: string, actor: string) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const e = await this.exchanges.get(m, id),
        { sub, cycle } = await this.boxContext(m, e.oldBoxId);
      const fresh = await this.exchanges.get(m, id);
      if (action === "REJECT") {
        if (fresh.status === "REJECTED") return fresh;
        if (!["REQUESTED", "APPROVED"].includes(fresh.status))
          throw new ConflictException("Exchange cannot be rejected");
        if (fresh.replacementBoxId)
          await this.boxes.discardReplacement(m, fresh.replacementBoxId);
        await this.exchanges.reject(m, id);
      } else if (action === "PREPARE") {
        if (fresh.status === "APPROVED") return fresh;
        if (fresh.status !== "REQUESTED" || !cycle.valid)
          throw new ConflictException("Exchange cannot be prepared");
        const old = await this.boxes.detail(m, e.oldBoxId),
          pickup = await this.pickups.requireActive(m, old.pickupLocationId);
        const replacement = await this.boxes.create(
          m,
          cycle.id,
          e.sizeId,
          pickup,
          cycle.item_count,
        );
        await this.exchanges.prepared(m, id, replacement);
      } else {
        if (fresh.status === "COMPLETED") return fresh;
        if (fresh.status !== "APPROVED" || !cycle.valid)
          throw new ConflictException("Exchange is not ready");
        const replacement = await this.boxes.detail(m, fresh.replacementBoxId);
        if (replacement.status !== "READY_FOR_PICKUP")
          throw new ConflictException("Prepare the replacement box first");
        await this.boxes.transition(m, e.oldBoxId, "RETURNED", actor);
        await this.boxes.transition(
          m,
          fresh.replacementBoxId,
          "PICKED_UP",
          actor,
        );
        if (points(fresh.feePoints, true) !== "0")
          await this.wallets.change(
            m,
            sub.userId,
            "subscription_cycle_id",
            cycle.id,
            fresh.feePoints,
            false,
            `exchange:${id}`,
          );
        await this.exchanges.complete(m, id);
      }
      await this.audit.record(m, actor, `EXCHANGE_${action}`, id);
      return this.exchanges.get(m, id);
    });
  }
}
