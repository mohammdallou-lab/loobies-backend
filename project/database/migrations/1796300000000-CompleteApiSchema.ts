import type { MigrationInterface, QueryRunner } from "typeorm";
const moneyColumns = [
  ["wallets", "balance_points"],
  ["wallet_entries", "delta_points"],
  ["product_variants", "price_points"],
  ["orders", "total_points"],
  ["order_items", "unit_price_points"],
  ["order_quotes", "total_points"],
  ["order_quote_items", "unit_price_points"],
  ["point_topups", "amount_syp"],
  ["point_topups", "credited_points"],
  ["trade_ins", "awarded_points"],
  ["plans", "period_price_points"],
  ["subscription_cycles", "charged_points"],
  ["keep_purchases", "charged_points"],
  ["garment_models", "rental_price_points"],
  ["rentals", "charged_points"],
  ...[
    "price_points",
    "final_points",
    "estimate_min_points",
    "estimate_max_points",
  ].map((c) => ["sale_requests", c]),
];
export class CompleteApiSchema1796300000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    for (const [table, column] of moneyColumns)
      await q.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE numeric USING "${column}"::numeric`,
      );
    await q.query(`ALTER TABLE users ADD COLUMN city text, ALTER COLUMN email DROP NOT NULL, ALTER COLUMN phone_number DROP NOT NULL;
      ALTER TABLE users ADD CONSTRAINT users_identity_present CHECK(email IS NOT NULL OR phone_number IS NOT NULL);
      ALTER TABLE otp_challenges ALTER COLUMN phone_e164 DROP NOT NULL;
      CREATE UNIQUE INDEX users_email_casefold ON users(lower(email)) WHERE email IS NOT NULL;
      ALTER TYPE rentals_status_enum ADD VALUE IF NOT EXISTS 'INSPECTION';
      ALTER TABLE sizes ADD COLUMN min_age_months integer, ADD COLUMN max_age_months integer;
      ALTER TABLE sizes ADD CONSTRAINT sizes_age_range CHECK (min_age_months >= 0 AND max_age_months >= min_age_months);
      ALTER TABLE sale_requests ADD COLUMN received_at timestamptz, ADD COLUMN reviewed_by uuid REFERENCES users(id), ADD COLUMN published_product_id uuid REFERENCES products(id);
      ALTER TABLE sale_requests ADD CONSTRAINT sale_request_published_product_unique UNIQUE(published_product_id);
      ALTER TYPE sale_request_status_enum ADD VALUE IF NOT EXISTS 'RECEIVED';
      CREATE TABLE system_settings (section text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid REFERENCES users(id));
      CREATE TABLE admin_notification_reads (user_id uuid NOT NULL REFERENCES users(id), notification_id text NOT NULL, read_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,notification_id));
      CREATE TABLE admin_audit_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL REFERENCES users(id), action text NOT NULL, subject_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE sale_bundles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(trim(name))>0), price numeric NOT NULL CHECK(price>0), discount integer NOT NULL CHECK(discount BETWEEN 1 AND 99), height integer NOT NULL CHECK(height>0), size_id uuid NOT NULL REFERENCES sizes(id), audience text NOT NULL CHECK(audience IN ('girls','boys','unisex')), image text, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), CHECK(ends_at>starts_at));
      CREATE TABLE sale_bundle_items (bundle_id uuid NOT NULL REFERENCES sale_bundles(id) ON DELETE CASCADE, variant_id uuid NOT NULL REFERENCES product_variants(id), PRIMARY KEY(bundle_id,variant_id));
      CREATE TABLE rental_price_options (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), garment_model_id uuid NOT NULL REFERENCES garment_models(id), months integer NOT NULL CHECK(months BETWEEN 1 AND 120), price_points numeric NOT NULL CHECK(price_points>0), conversion_price_points numeric CHECK(conversion_price_points>0), active boolean NOT NULL DEFAULT true, UNIQUE(garment_model_id,months));
      ALTER TABLE garment_units ADD COLUMN product_variant_id uuid REFERENCES product_variants(id), ADD COLUMN sold_at timestamptz;
      CREATE INDEX unit_catalog_identity ON garment_units(product_variant_id) WHERE product_variant_id IS NOT NULL;
      ALTER TABLE rentals ADD COLUMN price_option_id uuid REFERENCES rental_price_options(id), ADD COLUMN duration_months integer CHECK(duration_months BETWEEN 1 AND 120), ADD COLUMN conversion_price_points numeric CHECK(conversion_price_points>0), ADD COLUMN due_at timestamptz, ADD COLUMN inspection_at timestamptz, ADD COLUMN purchased_at timestamptz, ADD COLUMN request_hash text, ADD COLUMN user_id uuid REFERENCES users(id);
      UPDATE rentals r SET user_id=c.user_id FROM children c WHERE c.id=r.child_id;
      ALTER TABLE rentals ALTER COLUMN user_id SET NOT NULL;
      CREATE UNIQUE INDEX rentals_user_key ON rentals(user_id,idempotency_key);
      ALTER TABLE orders ADD COLUMN request_hash text, ADD COLUMN bundle_id uuid REFERENCES sale_bundles(id), ADD COLUMN bundle_name_snapshot text, ADD COLUMN bundle_price_snapshot numeric;
      CREATE UNIQUE INDEX orders_user_key ON orders(user_id,idempotency_key);
      ALTER TABLE point_topups ADD COLUMN proof_key text, ADD COLUMN receiving_account text NOT NULL DEFAULT 'loobie-shamcash';
      CREATE UNIQUE INDEX topup_approved_reference ON point_topups(payment_provider,receiving_account,lower(trim(payment_reference))) WHERE status='APPROVED';
      ALTER TABLE wallet_entries ADD COLUMN sale_request_id uuid UNIQUE REFERENCES sale_requests(id), ADD COLUMN event_key text UNIQUE;
      ALTER TABLE wallet_entries DROP CONSTRAINT "CHK_wallet_entries_kind_source", DROP CONSTRAINT "CHK_wallet_entries_exactly_one_source";
      ALTER TABLE wallet_entries ADD CONSTRAINT "CHK_wallet_entries_exactly_one_source" CHECK(num_nonnulls(point_topup_id,trade_in_id,order_id,subscription_cycle_id,keep_purchase_id,rental_id,sale_request_id)=1);
      ALTER TABLE wallet_entries ADD CONSTRAINT "CHK_wallet_entries_kind_source" CHECK(
        (kind='TOPUP' AND point_topup_id IS NOT NULL) OR (kind='TRADE_IN' AND (trade_in_id IS NOT NULL OR sale_request_id IS NOT NULL)) OR
        (kind='ORDER_PAYMENT' AND order_id IS NOT NULL) OR (kind='SUBSCRIPTION' AND subscription_cycle_id IS NOT NULL) OR
        (kind='KEEP_PURCHASE' AND keep_purchase_id IS NOT NULL) OR (kind='RENTAL' AND rental_id IS NOT NULL));
      CREATE UNIQUE INDEX allocations_open_unit ON garment_allocations(garment_unit_id) WHERE status IN ('RESERVED','ACTIVE');
      CREATE INDEX rental_options_model ON rental_price_options(garment_model_id);
      CREATE INDEX bundles_ends ON sale_bundles(ends_at) WHERE active;
    `);
  }
  async down(q: QueryRunner) {
    if (!q.isTransactionActive)
      throw new Error("Safe downgrade requires a transaction");
    const addedTables = [
      "system_settings",
      "admin_notification_reads",
      "admin_audit_events",
      "sale_bundles",
      "sale_bundle_items",
      "rental_price_options",
    ];
    const locked = [
      ...new Set([
        ...moneyColumns.map(([table]) => table),
        ...addedTables,
        "users",
        "sizes",
        "otp_challenges",
        "garment_units",
      ]),
    ];
    await q.query(
      `LOCK TABLE ${locked.map((table) => `"${table}"`).join(",")} IN ACCESS EXCLUSIVE MODE`,
    );
    const checks = [
      ...addedTables.map((table) => `EXISTS(SELECT 1 FROM "${table}")`),
      `EXISTS(SELECT 1 FROM users WHERE email IS NULL OR phone_number IS NULL OR city IS NOT NULL)`,
      `EXISTS(SELECT 1 FROM otp_challenges WHERE phone_e164 IS NULL)`,
      `EXISTS(SELECT 1 FROM sizes WHERE min_age_months IS NOT NULL OR max_age_months IS NOT NULL)`,
      `EXISTS(SELECT 1 FROM garment_units WHERE product_variant_id IS NOT NULL OR sold_at IS NOT NULL)`,
      `EXISTS(SELECT 1 FROM wallet_entries WHERE event_key IS NOT NULL OR sale_request_id IS NOT NULL)`,
      `EXISTS(SELECT 1 FROM point_topups WHERE proof_key IS NOT NULL OR receiving_account<>'loobie-shamcash')`,
      `EXISTS(SELECT 1 FROM orders WHERE request_hash IS NOT NULL OR bundle_id IS NOT NULL)`,
      `EXISTS(SELECT 1 FROM rentals WHERE request_hash IS NOT NULL OR price_option_id IS NOT NULL OR duration_months IS NOT NULL OR inspection_at IS NOT NULL OR purchased_at IS NOT NULL OR status::text='INSPECTION')`,
      `EXISTS(SELECT 1 FROM sale_requests WHERE received_at IS NOT NULL OR reviewed_by IS NOT NULL OR published_product_id IS NOT NULL OR status::text='RECEIVED')`,
    ];
    const [{ used }] = await q.query(`SELECT (${checks.join(" OR ")}) AS used`);
    if (used)
      throw new Error(
        "Unsafe downgrade: feature data exists; preserve it with a reviewed forward migration or restore a verified backup",
      );
    for (const [table, column] of moneyColumns) {
      const amount = table === "point_topups" && column === "amount_syp";
      const integer32 =
        table === "sale_requests" || table === "product_variants";
      const invalid = amount
        ? `"${column}"<>trunc("${column}",2) OR abs("${column}")>999999999999.99`
        : `"${column}"<>trunc("${column}") OR "${column}"<${integer32 ? "-2147483648" : "-9223372036854775808"} OR "${column}">${integer32 ? "2147483647" : "9223372036854775807"}`;
      const [{ invalid: hasInvalid }] = await q.query(
        `SELECT EXISTS(SELECT 1 FROM "${table}" WHERE ${invalid}) AS invalid`,
      );
      if (hasInvalid)
        throw new Error(
          `Unsafe downgrade: ${table}.${column} cannot be represented without rounding or overflow`,
        );
    }
    await q.query(`
      DROP INDEX users_email_casefold; DROP INDEX rentals_user_key; DROP INDEX orders_user_key;
      DROP INDEX unit_catalog_identity; DROP INDEX topup_approved_reference; DROP INDEX allocations_open_unit;
      ALTER TABLE wallet_entries DROP CONSTRAINT "CHK_wallet_entries_kind_source", DROP CONSTRAINT "CHK_wallet_entries_exactly_one_source";
      ALTER TABLE wallet_entries DROP COLUMN sale_request_id, DROP COLUMN event_key;
      ALTER TABLE wallet_entries ADD CONSTRAINT "CHK_wallet_entries_exactly_one_source" CHECK(num_nonnulls(point_topup_id,trade_in_id,order_id,subscription_cycle_id,keep_purchase_id,rental_id)=1);
      ALTER TABLE wallet_entries ADD CONSTRAINT "CHK_wallet_entries_kind_source" CHECK(
        (kind='TOPUP' AND point_topup_id IS NOT NULL) OR (kind='TRADE_IN' AND trade_in_id IS NOT NULL) OR
        (kind='ORDER_PAYMENT' AND order_id IS NOT NULL) OR (kind='SUBSCRIPTION' AND subscription_cycle_id IS NOT NULL) OR
        (kind='KEEP_PURCHASE' AND keep_purchase_id IS NOT NULL) OR (kind='RENTAL' AND rental_id IS NOT NULL));
      ALTER TABLE orders DROP COLUMN bundle_id, DROP COLUMN bundle_name_snapshot, DROP COLUMN bundle_price_snapshot, DROP COLUMN request_hash;
      ALTER TABLE rentals DROP COLUMN price_option_id, DROP COLUMN duration_months, DROP COLUMN conversion_price_points, DROP COLUMN due_at, DROP COLUMN inspection_at, DROP COLUMN purchased_at, DROP COLUMN request_hash, DROP COLUMN user_id;
      ALTER TABLE garment_units DROP COLUMN product_variant_id, DROP COLUMN sold_at;
      ALTER TABLE point_topups DROP COLUMN proof_key, DROP COLUMN receiving_account;
      ALTER TABLE sale_requests DROP COLUMN received_at, DROP COLUMN reviewed_by, DROP COLUMN published_product_id;
      ALTER TABLE sizes DROP COLUMN min_age_months, DROP COLUMN max_age_months;
      ALTER TABLE users DROP COLUMN city, DROP CONSTRAINT users_identity_present, ALTER COLUMN email SET NOT NULL, ALTER COLUMN phone_number SET NOT NULL;
      ALTER TABLE otp_challenges ALTER COLUMN phone_e164 SET NOT NULL;
      DROP TABLE sale_bundle_items; DROP TABLE sale_bundles; DROP TABLE rental_price_options;
      DROP TABLE admin_notification_reads; DROP TABLE admin_audit_events; DROP TABLE system_settings;
    `);
    for (const [table, column] of moneyColumns) {
      const previous =
        table === "point_topups" && column === "amount_syp"
          ? "numeric(14,2)"
          : table === "sale_requests" || table === "product_variants"
            ? "integer"
            : "bigint";
      await q.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE ${previous} USING "${column}"::${previous}`,
      );
    }
    // Unused additive enum labels are retained; no row uses them, and up() can safely run again.
  }
}
