import { Injectable, NotFoundException } from "@nestjs/common";
import { DataSource } from "typeorm";
import type { AdminTask } from "./admin-dashboard.dto.js";
const tasksSql = `
 SELECT 'order:'||id::text AS id,'طلب شراء'::text AS title,id::text AS reference,'order'::text AS type,status IN ('PICKED_UP','DELIVERED','CANCELLED') AS completed,created_at AS timestamp,'/admin/orders'::text AS href,status::text AS description FROM orders
 UNION ALL SELECT 'sale:'||id::text,'مراجعة قطعة',id::text,'sale',status IN ('PUBLISHED','REJECTED','PRICE_REJECTED','PICKUP_REFUSED'),"createdAt",'/admin/orders',status::text FROM sale_requests
 UNION ALL SELECT 'rental:'||id::text,'متابعة إيجار',id::text,'rental',status IN ('RETURNED','CANCELLED') OR purchased_at IS NOT NULL,created_at,'/admin/services?tab=rentals',status::text FROM rentals
 UNION ALL SELECT 'box:'||b.id::text,'متابعة صندوق اشتراك',b.id::text,'box',b.status::text IN ('RETURNED','CANCELLED'),COALESCE(b.ready_at,b.picked_up_at,b.returned_at,c.period_start::timestamptz,c.created_at),'/admin/services',b.status::text FROM boxes b JOIN subscription_cycles c ON c.id=b.subscription_cycle_id
 UNION ALL SELECT 'care:'||id::text,'عناية قطعة',id::text,'care',condition_status::text IN ('NEW','GOOD'),created_at,'/admin/services',condition_status::text FROM garment_units WHERE sold_at IS NULL`;
@Injectable()
export class AdminDashboardService {
  constructor(private readonly db: DataSource) {}
  tasks(completed?: boolean): Promise<AdminTask[]> {
    return this.db.query(
      `SELECT * FROM (${tasksSql}) t WHERE ($1::boolean IS NULL OR completed=$1) ORDER BY timestamp DESC,id LIMIT 100`,
      [completed ?? null],
    );
  }
  async notifications(user: string, read?: boolean) {
    const rows = await this.db.query(
      `SELECT t.*,r.read_at IS NOT NULL AS read FROM (${tasksSql}) t LEFT JOIN admin_notification_reads r ON r.notification_id=t.id AND r.user_id=$1 WHERE ($2::boolean IS NULL OR (r.read_at IS NOT NULL)=$2) ORDER BY timestamp DESC,t.id LIMIT 100`,
      [user, read ?? null],
    );
    const [{ count }] = await this.db.query(
      `SELECT count(*)::int AS count FROM (${tasksSql}) t WHERE NOT EXISTS(SELECT 1 FROM admin_notification_reads r WHERE r.user_id=$1 AND r.notification_id=t.id)`,
      [user],
    );
    return { rows, unreadCount: count };
  }
  async markRead(user: string, ids: string[]) {
    await this.db.transaction(async (m) => {
      const matches = await m.query(
        `SELECT id FROM (${tasksSql}) t WHERE id=ANY($1::text[])`,
        [ids],
      );
      if (matches.length !== ids.length)
        throw new NotFoundException("Notification not found");
      await m.query(
        `INSERT INTO admin_notification_reads(user_id,notification_id) SELECT $1,unnest($2::text[]) ON CONFLICT DO NOTHING`,
        [user, ids],
      );
    });
  }
  async overview(days: number) {
    const start = `((now() AT TIME ZONE 'Asia/Damascus')::date-($1::int-1))::timestamp AT TIME ZONE 'Asia/Damascus'`;
    const [summary] = await this.db.query(
      `SELECT
      (SELECT count(*)::int FROM orders WHERE status IN ('CONFIRMED','PROCESSING','READY_FOR_PICKUP','PICKED_UP','PENDING_DELIVERY','OUT_FOR_DELIVERY','DELIVERED') AND created_at>=${start}) AS confirmed,
      (SELECT COALESCE(sum(i.quantity),0)::int FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status IN ('CONFIRMED','PROCESSING','READY_FOR_PICKUP','PICKED_UP','PENDING_DELIVERY','OUT_FOR_DELIVERY','DELIVERED') AND o.created_at>=${start}) AS items,
      (SELECT COALESCE(sum(total_points),0)::text FROM orders WHERE status IN ('CONFIRMED','PROCESSING','READY_FOR_PICKUP','PICKED_UP','PENDING_DELIVERY','OUT_FOR_DELIVERY','DELIVERED') AND created_at>=${start}) AS points,
      (SELECT count(*)::int FROM users WHERE "deletedAt" IS NULL) AS users,
      (SELECT count(*)::int FROM products WHERE status='ACTIVE' AND "deletedAt" IS NULL) AS listings,
      (SELECT count(*)::int FROM subscriptions WHERE status::text='ACTIVE') AS active`,
      [days],
    );
    const daysData = await this.db.query(
      `SELECT to_char(d,'YYYY-MM-DD') AS day,count(o.id)::int AS count FROM generate_series((now() AT TIME ZONE 'Asia/Damascus')::date-($1::int-1),(now() AT TIME ZONE 'Asia/Damascus')::date,'1 day') d LEFT JOIN orders o ON (o.created_at AT TIME ZONE 'Asia/Damascus')::date=d::date AND o.status IN ('CONFIRMED','PROCESSING','READY_FOR_PICKUP','PICKED_UP','PENDING_DELIVERY','OUT_FOR_DELIVERY','DELIVERED') GROUP BY d ORDER BY d`,
      [days],
    );
    const recent = await this.db.query(
      `SELECT o.id,o.created_at AS "createdAt",o.status,o.total_points AS "totalPoints",u.name AS customer,COALESCE(sum(i.quantity),0)::int AS quantity FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN order_items i ON i.order_id=o.id WHERE o.status IN ('CONFIRMED','PROCESSING','READY_FOR_PICKUP','PICKED_UP','PENDING_DELIVERY','OUT_FOR_DELIVERY','DELIVERED') GROUP BY o.id,u.name ORDER BY o.created_at DESC,o.id DESC LIMIT 5`,
    );
    const conditions = await this.db.query(
      `SELECT p.condition::text AS name,COALESCE(sum(i.quantity),0)::int AS count FROM order_items i JOIN orders o ON o.id=i.order_id JOIN product_variants v ON v.id=i.product_variant_id JOIN products p ON p.id=v.product_id WHERE o.status IN ('CONFIRMED','PROCESSING','READY_FOR_PICKUP','PICKED_UP','PENDING_DELIVERY','OUT_FOR_DELIVERY','DELIVERED') AND o.created_at>=${start} GROUP BY p.condition`,
      [days],
    );
    const services = await this.db.query(
      `SELECT 'rentals' AS type,count(*)::int AS count FROM rentals WHERE returned_at IS NULL AND purchased_at IS NULL UNION ALL SELECT 'subscriptions',count(*)::int FROM subscriptions WHERE status::text='ACTIVE' UNION ALL SELECT 'bundles',count(*)::int FROM sale_bundles WHERE active AND ends_at>now()`,
    );
    return {
      ...summary,
      daysData,
      recent,
      tasks: await this.tasks(false),
      conditions: conditions.map((r: { name: string; count: number }) => [
        r.name,
        r.count,
      ]),
      services,
    };
  }
}
