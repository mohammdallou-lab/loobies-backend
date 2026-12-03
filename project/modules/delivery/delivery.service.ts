import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { lockFulfilment } from "../../common/fulfilment-lock.js";
import { updateReturning } from "../../common/update-returning.js";
import { paginated } from "../../common/dto/list-query.dto.js";
import { AdminAuditService } from "../admin/admin-audit.service.js";
import { RentalsService } from "../rentals/rentals.service.js";
import { SaleRequestsService } from "../sale-requests/sale-requests.service.js";
import type {
  ConfirmDeliveryReceiptDto,
  DeliveryKind,
  DeliveryQueryDto,
} from "./delivery.dto.js";

const sources = {
  sale_pickup: {
    column: "sale_request_id",
    table: "sale_requests",
    pending: "AWAITING_RECEIPT",
    started: "PICKUP_ASSIGNED",
  },
  order_delivery: {
    column: "order_id",
    table: "orders",
    pending: "PENDING_DELIVERY",
    started: "OUT_FOR_DELIVERY",
  },
  rental_delivery: {
    column: "rental_id",
    table: "rentals",
    pending: "PENDING_DELIVERY",
    started: "OUT_FOR_DELIVERY",
  },
  rental_return: {
    column: "rental_id",
    table: "rentals",
    pending: "PICKED_UP",
    started: "RETURN_IN_PROGRESS",
  },
} as const;

const from = `FROM delivery_tasks t
  LEFT JOIN sale_requests s ON s.id=t.sale_request_id
  LEFT JOIN orders o ON o.id=t.order_id
  LEFT JOIN rentals r ON r.id=t.rental_id
  JOIN users customer ON customer.id=COALESCE(s.seller_id,o.user_id,r.user_id)`;
const where = `($1::uuid IS NULL OR t.worker_id=$1)
  AND ($2::text IS NULL OR t.kind=$2)
  AND ($3::text IS NULL OR t.status=$3)
  AND ($4::text IS NULL OR s.delivery_method::text=$4)
  AND ($5::text IS NULL OR customer.name ILIKE $5 OR s.name ILIKE $5
    OR COALESCE(t.sale_request_id,t.order_id,t.rental_id)::text ILIKE $5)`;
const selection = `t.id,t.kind,t.status AS "taskStatus",t.worker_id AS "workerId",
  COALESCE(t.sale_request_id,t.order_id,t.rental_id) AS "referenceId",
  t.assigned_at AS "assignedAt",t.started_at AS "startedAt",t.completed_at AS "completedAt",t.notes,
  COALESCE(s.status::text,o.status::text,r.status::text) AS "referenceStatus",
  COALESCE(s.delivery_information,o.pickup_address_snapshot,r.pickup_address_snapshot) AS address,
  s.delivery_method::text AS method, customer.name AS "customerName",
  CASE WHEN t.status IN ('pending','in_progress') THEN customer.phone_number END AS "customerPhone",
  CASE WHEN s.id IS NOT NULL THEN jsonb_build_object(
    'name',s.name,'description',s.description,'condition',s.condition,'stock',s.stock,
    'minAge',s.min_age_months,'maxAge',s.max_age_months,
    'minHeight',s.min_height_cm,'maxHeight',s.max_height_cm,
    'minPoints',s.estimate_min_points::text,'maxPoints',s.estimate_max_points::text,
    'finalPoints',s.final_points::text,
    'images',COALESCE((SELECT jsonb_agg(i.id ORDER BY i.sort_order)
      FROM sale_request_images i WHERE i.sale_request_id=s.id),'[]'::jsonb)
  ) ELSE NULL END AS "saleRequest"`;

@Injectable()
export class DeliveryService {
  constructor(
    private readonly db: DataSource,
    private readonly audit: AdminAuditService,
    private readonly sales: SaleRequestsService,
    private readonly rentals: RentalsService,
  ) {}

  workers() {
    return this.db.query(
      `SELECT id,name FROM users WHERE role='DELIVERY_WORKER'
       AND status='ACTIVE' AND "deletedAt" IS NULL ORDER BY name,id`,
    );
  }

  async provision(email: string, actor: string) {
    return this.db.transaction(async (m) => {
      await m.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('administrator-membership',0))",
      );
      const [admin] = await m.query(
        `SELECT id FROM users WHERE id=$1 AND role='ADMIN' AND status='ACTIVE'
        AND "deletedAt" IS NULL FOR SHARE`,
        [actor],
      );
      if (!admin) throw new ForbiddenException();
      const [account] = await m.query(
        `SELECT id,name,role,email_verified_at FROM users WHERE lower(email)=$1
         AND status='ACTIVE' AND "deletedAt" IS NULL FOR UPDATE`,
        [email.trim().toLowerCase()],
      );
      if (!account) throw new NotFoundException("Worker account not found");
      if (!account.email_verified_at || account.role === "ADMIN")
        throw new ConflictException(
          "Assign this role to a registered account with verified email",
        );
      if (account.role !== "DELIVERY_WORKER") {
        await m.query(
          "UPDATE users SET role='DELIVERY_WORKER',\"updatedAt\"=now() WHERE id=$1",
          [account.id],
        );
        await this.audit.record(
          m,
          actor,
          "DELIVERY_WORKER_GRANTED",
          account.id,
        );
      }
      return { id: account.id, name: account.name };
    });
  }

  async list(q: DeliveryQueryDto, worker?: string) {
    const args = [
      worker ?? null,
      q.kind ?? null,
      q.taskStatus ?? null,
      q.method ?? null,
      q.q?.trim() ? `%${q.q.trim()}%` : null,
    ];
    const rows = await this.db.query(
      `SELECT ${selection} ${from} WHERE ${where}
       ORDER BY t.assigned_at DESC,t.id LIMIT $6 OFFSET $7`,
      [...args, q.size, (q.page - 1) * q.size],
    );
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total ${from} WHERE ${where}`,
      args,
    );
    return paginated(rows, total, q.page, q.size);
  }

  async detail(id: string, worker?: string, manager = this.db.manager) {
    const [task] = await manager.query(
      `SELECT ${selection} ${from} WHERE t.id=$1 AND ($2::uuid IS NULL OR t.worker_id=$2)`,
      [id, worker ?? null],
    );
    if (!task) throw new NotFoundException("Delivery task not found");
    return task;
  }

  async assign(
    kind: DeliveryKind,
    referenceId: string,
    worker: string,
    actor: string,
  ) {
    return this.db.transaction(async (m) => {
      await lockFulfilment(m);
      const [candidate] = await m.query(
        `SELECT id FROM users WHERE id=$1 AND role='DELIVERY_WORKER'
         AND status='ACTIVE' AND "deletedAt" IS NULL FOR SHARE`,
        [worker],
      );
      if (!candidate)
        throw new NotFoundException("Active delivery worker not found");
      const source = sources[kind];
      const [task] = await m.query(
        `SELECT id,status FROM delivery_tasks WHERE kind=$1 AND ${source.column}=$2 FOR UPDATE`,
        [kind, referenceId],
      );
      if (task && task.status !== "pending")
        throw new ConflictException("A started task cannot be reassigned");
      const [reference] = await m.query(
        `SELECT status::text,
          ${kind === "rental_return" ? "purchased_at IS NULL AND pickup_location_id IS NULL" : "true"} AS eligible
          FROM ${source.table} WHERE id=$1
          ${kind === "sale_pickup" ? 'AND "deletedAt" IS NULL' : ""} FOR UPDATE`,
        [referenceId],
      );
      if (!reference) throw new NotFoundException("Task reference not found");
      if (
        !reference.eligible ||
        reference.status !==
          (task && kind === "sale_pickup" ? source.started : source.pending)
      )
        throw new ConflictException("Reference is not awaiting assignment");
      const [saved] = task
        ? await updateReturning(
            m,
            "UPDATE delivery_tasks SET worker_id=$2,assigned_by=$3,assigned_at=now() WHERE id=$1 RETURNING id",
            [task.id, worker, actor],
          )
        : await m.query(
            `INSERT INTO delivery_tasks(kind,${source.column},worker_id,assigned_by) VALUES($1,$2,$3,$4) RETURNING id`,
            [kind, referenceId, worker, actor],
          );
      if (kind === "sale_pickup" && !task)
        await this.setReferenceStatus(m, kind, referenceId, "PICKUP_ASSIGNED");
      await this.audit.record(m, actor, "DELIVERY_ASSIGNED", saved.id);
      return this.detail(saved.id, undefined, m);
    });
  }

  async start(id: string, worker: string) {
    return this.db.transaction(async (m) => {
      const task = await this.lockTask(m, id, worker);
      if (task.status !== "pending")
        throw new ConflictException("Only a pending task can be started");
      const source = sources[task.kind];
      if (task.kind !== "sale_pickup") {
        const [reference] = await m.query(
          `SELECT status::text,
           ${task.kind === "rental_return" ? "purchased_at IS NULL" : "true"} AS eligible
           FROM ${source.table} WHERE id=$1 FOR UPDATE`,
          [task.referenceId],
        );
        if (!reference.eligible || reference.status !== source.pending)
          throw new ConflictException("Reference is not ready to start");
        await this.setReferenceStatus(
          m,
          task.kind,
          task.referenceId,
          source.started,
        );
      }
      await m.query(
        "UPDATE delivery_tasks SET status='in_progress',started_at=now() WHERE id=$1",
        [id],
      );
      await this.audit.record(m, worker, "DELIVERY_STARTED", id);
      return this.detail(id, worker, m);
    });
  }

  async receipt(id: string, worker: string, input: ConfirmDeliveryReceiptDto) {
    return this.db.transaction(async (m) => {
      const task = await this.lockTask(m, id, worker);
      if (
        task.kind !== "sale_pickup" ||
        !["in_progress", "completed"].includes(task.status)
      )
        throw new ConflictException(
          "Start the item pickup before confirming receipt",
        );
      const result = await this.sales.receiveIn(
        m,
        task.referenceId,
        worker,
        input.finalPoints,
      );
      if (task.status === "in_progress")
        await this.finish(m, id, worker, "completed", input.notes);
      return result;
    });
  }

  async refuse(id: string, worker: string, reason: string) {
    return this.db.transaction(async (m) => {
      const task = await this.lockTask(m, id, worker);
      if (task.kind !== "sale_pickup" || task.status !== "in_progress")
        throw new ConflictException(
          "Only an active sale pickup can be refused",
        );
      await m.query(
        `UPDATE sale_requests SET status='PICKUP_REFUSED',rejection_reason=$2,"updatedAt"=now() WHERE id=$1`,
        [task.referenceId, reason],
      );
      await this.finish(m, id, worker, "refused", reason);
      return this.detail(id, worker, m);
    });
  }

  async complete(id: string, worker: string) {
    return this.db.transaction(async (m) => {
      const task = await this.lockTask(m, id, worker);
      if (
        task.kind === "sale_pickup" ||
        !["in_progress", "completed"].includes(task.status)
      )
        throw new ConflictException(
          "Start the delivery or return before completing it",
        );
      if (task.status === "completed") return this.detail(id, worker, m);
      if (task.kind === "order_delivery") {
        await m.query(
          "UPDATE orders SET status='DELIVERED',picked_up_at=now(),picked_up_by=$2 WHERE id=$1",
          [task.referenceId, worker],
        );
      } else {
        const status =
          task.kind === "rental_delivery" ? "PICKED_UP" : "INSPECTION";
        await this.rentals.transitionIn(
          m,
          task.referenceId,
          status,
          worker,
          true,
        );
      }
      await this.finish(m, id, worker, "completed");
      return this.detail(id, worker, m);
    });
  }

  async image(id: string, imageId: string, worker: string) {
    return this.sales.imageForDeliveryTask(id, imageId, worker);
  }

  private async lockTask(m: EntityManager, id: string, worker: string) {
    await lockFulfilment(m);
    const [active] = await m.query(
      `SELECT id FROM users WHERE id=$1 AND role='DELIVERY_WORKER'
      AND status='ACTIVE' AND "deletedAt" IS NULL FOR SHARE`,
      [worker],
    );
    if (!active) throw new ForbiddenException();
    const [task] = await m.query(
      `SELECT kind,status,COALESCE(sale_request_id,order_id,rental_id) AS "referenceId"
       FROM delivery_tasks WHERE id=$1 AND worker_id=$2 FOR UPDATE`,
      [id, worker],
    );
    if (!task) throw new NotFoundException("Delivery task not found");
    return task as { kind: DeliveryKind; status: string; referenceId: string };
  }

  private async setReferenceStatus(
    m: EntityManager,
    kind: DeliveryKind,
    id: string,
    status: string,
  ) {
    const updateTime = kind === "sale_pickup" ? ',"updatedAt"=now()' : "";
    await m.query(
      `UPDATE ${sources[kind].table} SET status=$2${updateTime} WHERE id=$1`,
      [id, status],
    );
  }

  private async finish(
    m: EntityManager,
    id: string,
    worker: string,
    status: "completed" | "refused",
    notes?: string,
  ) {
    await m.query(
      "UPDATE delivery_tasks SET status=$2,completed_at=now(),notes=$3 WHERE id=$1",
      [id, status, notes ?? null],
    );
    await this.audit.record(
      m,
      worker,
      status === "completed" ? "DELIVERY_COMPLETED" : "DELIVERY_REFUSED",
      id,
    );
  }
}
