import type { MigrationInterface, QueryRunner } from "typeorm";
export class SubscriptionWorkflows1796310000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
      ALTER TABLE plans ADD COLUMN period_months integer NOT NULL DEFAULT 1 CHECK(period_months BETWEEN 1 AND 24), ADD COLUMN exchange_limit integer NOT NULL DEFAULT 1 CHECK(exchange_limit BETWEEN 0 AND 24), ADD COLUMN exchange_fee_points numeric NOT NULL DEFAULT 0 CHECK(exchange_fee_points>=0);
      ALTER TABLE subscriptions ADD COLUMN request_hash text;
      ALTER TABLE subscription_cycles ALTER COLUMN period_start DROP NOT NULL, ALTER COLUMN period_end DROP NOT NULL, ADD COLUMN idempotency_key uuid, ADD COLUMN request_hash text, ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN period_months integer NOT NULL DEFAULT 1, ADD COLUMN item_count integer NOT NULL DEFAULT 1, ADD COLUMN exchange_limit integer NOT NULL DEFAULT 1, ADD COLUMN exchange_fee_points numeric NOT NULL DEFAULT 0, ADD COLUMN allowed_size_ids uuid[] NOT NULL DEFAULT '{}';
      ALTER TABLE subscription_cycles ADD CONSTRAINT cycle_dates_together CHECK((period_start IS NULL AND period_end IS NULL) OR (period_start IS NOT NULL AND period_end IS NOT NULL AND period_start<period_end));
      CREATE UNIQUE INDEX cycle_request_key ON subscription_cycles(subscription_id,idempotency_key) WHERE idempotency_key IS NOT NULL;
      ALTER TABLE garment_units ADD COLUMN keep_price_points numeric CHECK(keep_price_points>0);
      ALTER TABLE box_items ADD COLUMN keep_price_points numeric CHECK(keep_price_points>0);
      ALTER TABLE exchanges ADD COLUMN fee_points numeric NOT NULL DEFAULT 0 CHECK(fee_points>=0);
      CREATE UNIQUE INDEX exchange_open_box ON exchanges(old_box_id) WHERE status IN ('REQUESTED','APPROVED','PROCESSING');
      CREATE INDEX subscriptions_child ON subscriptions(child_id);
      CREATE INDEX boxes_cycle ON boxes(subscription_cycle_id);
      CREATE INDEX box_items_box ON box_items(box_id);
      CREATE INDEX children_owner ON children(user_id);
      CREATE INDEX orders_owner_created ON orders(user_id,created_at DESC);
      CREATE INDEX topups_owner_created ON point_topups(user_id,created_at DESC);
      CREATE INDEX wallet_entries_wallet_created ON wallet_entries(wallet_id,created_at DESC);
    `);
  }
  async down(q: QueryRunner) {
    if (!q.isTransactionActive)
      throw new Error("Downgrade requires a transaction");
    await q.query(
      "LOCK TABLE plans,subscriptions,subscription_cycles,garment_units,box_items,exchanges IN ACCESS EXCLUSIVE MODE",
    );
    const [{ used }] = await q.query(
      `SELECT EXISTS(SELECT 1 FROM subscriptions WHERE request_hash IS NOT NULL) OR EXISTS(SELECT 1 FROM subscription_cycles WHERE idempotency_key IS NOT NULL OR period_start IS NULL) OR EXISTS(SELECT 1 FROM garment_units WHERE keep_price_points IS NOT NULL) OR EXISTS(SELECT 1 FROM box_items WHERE keep_price_points IS NOT NULL) OR EXISTS(SELECT 1 FROM exchanges WHERE fee_points<>0) OR EXISTS(SELECT 1 FROM plans WHERE period_months<>1 OR exchange_limit<>1 OR exchange_fee_points<>0) AS used`,
    );
    if (used)
      throw new Error(
        "Subscription feature data exists; use a forward migration",
      );
    await q.query(`DROP INDEX cycle_request_key; DROP INDEX exchange_open_box; DROP INDEX subscriptions_child; DROP INDEX boxes_cycle; DROP INDEX box_items_box; DROP INDEX children_owner; DROP INDEX orders_owner_created; DROP INDEX topups_owner_created; DROP INDEX wallet_entries_wallet_created;
      ALTER TABLE plans DROP COLUMN period_months,DROP COLUMN exchange_limit,DROP COLUMN exchange_fee_points;
      ALTER TABLE subscriptions DROP COLUMN request_hash;
      ALTER TABLE subscription_cycles DROP CONSTRAINT cycle_dates_together,ALTER COLUMN period_start SET NOT NULL,ALTER COLUMN period_end SET NOT NULL,DROP COLUMN idempotency_key,DROP COLUMN request_hash,DROP COLUMN created_at,DROP COLUMN allowed_size_ids,DROP COLUMN period_months,DROP COLUMN item_count,DROP COLUMN exchange_limit,DROP COLUMN exchange_fee_points;
      ALTER TABLE garment_units DROP COLUMN keep_price_points;
      ALTER TABLE box_items DROP COLUMN keep_price_points;
      ALTER TABLE exchanges DROP COLUMN fee_points;`);
  }
}
