import { createHash } from "node:crypto";
import type { MigrationInterface, QueryRunner } from "typeorm";
export class CustomerJourneys1796320000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
    ALTER TABLE users ADD COLUMN auth_version integer NOT NULL DEFAULT 0, ADD COLUMN theme text NOT NULL DEFAULT 'system' CHECK(theme IN ('light','dark','system'));
    ALTER TABLE otp_challenges ADD COLUMN auth_version integer NOT NULL DEFAULT 0;
    ALTER TABLE children ADD COLUMN archived_at timestamptz;
    CREATE TABLE auth_actions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id),purpose text NOT NULL CHECK(purpose IN ('password-reset','change-email','change-phone')),channel text NOT NULL CHECK(channel IN ('email','whatsapp')),destination text NOT NULL,auth_version integer NOT NULL,code_digest text NOT NULL,attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),created_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,consumed_at timestamptz);
    CREATE INDEX auth_actions_limits ON auth_actions(user_id,purpose,created_at DESC);
    CREATE TABLE favorite_products(user_id uuid NOT NULL REFERENCES users(id),product_id uuid NOT NULL REFERENCES products(id),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,product_id));
    CREATE TABLE cart_lines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),cart_id uuid NOT NULL REFERENCES carts(id),kind text NOT NULL CHECK(kind IN ('sale','bundle','rental','subscription')),selection jsonb NOT NULL,fingerprint text NOT NULL,quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 1000),UNIQUE(cart_id,fingerprint));
    CREATE TABLE cart_merges(cart_id uuid NOT NULL REFERENCES carts(id),request_key uuid NOT NULL,request_hash text NOT NULL,PRIMARY KEY(cart_id,request_key));
    CREATE TABLE unified_checkouts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id),request_key uuid NOT NULL,request_hash text NOT NULL,total_points numeric NOT NULL CHECK(total_points>0),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(user_id,request_key));
    CREATE TABLE checkout_results(checkout_id uuid NOT NULL REFERENCES unified_checkouts(id),ordinal integer NOT NULL,charged_points numeric NOT NULL CHECK(charged_points>0),order_id uuid REFERENCES orders(id),rental_id uuid REFERENCES rentals(id),subscription_id uuid REFERENCES subscriptions(id),PRIMARY KEY(checkout_id,ordinal),CHECK(num_nonnulls(order_id,rental_id,subscription_id)=1));
    ALTER TYPE box_items_status_enum ADD VALUE IF NOT EXISTS 'REPLACED';
  `);
    for (const old of await q.query(
      `SELECT i.cart_id,i.product_variant_id,v.product_id,i.quantity FROM cart_items i JOIN product_variants v ON v.id=i.product_variant_id`,
    )) {
      const selection = {
          productId: old.product_id,
          variantId: old.product_variant_id,
        },
        fingerprint = createHash("sha256")
          .update(JSON.stringify(["sale", selection]))
          .digest("hex");
      await q.query(
        `INSERT INTO cart_lines(cart_id,kind,selection,fingerprint,quantity) VALUES($1,'sale',$2::jsonb,$3,$4) ON CONFLICT DO NOTHING`,
        [old.cart_id, JSON.stringify(selection), fingerprint, old.quantity],
      );
    }
  }
  async down(q: QueryRunner) {
    if (!q.isTransactionActive)
      throw new Error("Downgrade requires a transaction");
    await q.query(
      "LOCK TABLE users,otp_challenges,children,auth_actions,favorite_products,cart_lines,cart_merges,unified_checkouts,checkout_results,box_items IN ACCESS EXCLUSIVE MODE",
    );
    const [{ used }] = await q.query(
      `SELECT EXISTS(SELECT 1 FROM users WHERE auth_version<>0 OR theme<>'system') OR EXISTS(SELECT 1 FROM children WHERE archived_at IS NOT NULL) OR EXISTS(SELECT 1 FROM auth_actions) OR EXISTS(SELECT 1 FROM favorite_products) OR EXISTS(SELECT 1 FROM cart_lines) OR EXISTS(SELECT 1 FROM unified_checkouts) OR EXISTS(SELECT 1 FROM cart_merges) OR EXISTS(SELECT 1 FROM box_items WHERE status::text='REPLACED') AS used`,
    );
    if (used)
      throw new Error("Customer feature data exists; use a forward migration");
    await q.query(
      `DROP TABLE checkout_results,unified_checkouts,cart_merges,cart_lines,favorite_products,auth_actions;ALTER TABLE children DROP COLUMN archived_at;ALTER TABLE otp_challenges DROP COLUMN auth_version;ALTER TABLE users DROP COLUMN auth_version,DROP COLUMN theme;`,
    );
  }
}
