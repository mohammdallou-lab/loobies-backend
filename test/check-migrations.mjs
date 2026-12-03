import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
if (!process.env.AUTH_TEST_DATABASE_URL)
  throw new Error(
    "Use AUTH_TEST_DATABASE_URL pointing to a fresh disposable database",
  );
process.env.DATABASE_URL = process.env.AUTH_TEST_DATABASE_URL;
process.env.NODE_ENV = "production";
const { AppDataSource: db } = await import("../dist/database/data-source.js");
await db.initialize();
try {
  const [{ existing }] = await db.query(
    `SELECT to_regclass('public.users') AS existing`,
  );
  if (existing) {
    const [{ count }] = await db.query(
      `SELECT count(*)::int AS count FROM users`,
    );
    if (count)
      throw new Error(
        "Migration round-trip requires an empty disposable database",
      );
  }
  const applied = await db.runMigrations();
  console.log("Applied migrations: " + applied.length);
  await db.undoLastMigration({ transaction: "all" });
  await db.undoLastMigration({ transaction: "all" });
  await db.undoLastMigration({ transaction: "all" });
  await db.undoLastMigration({ transaction: "all" });
  await db.undoLastMigration({ transaction: "all" });
  await db.undoLastMigration({ transaction: "all" });
  assert.equal(await db.showMigrations(), true);
  const [user] = await db.query(
    `INSERT INTO users(name,email,phone_number,password_hash) VALUES('Migration fixture',$1,'+963911111111','fixture-only-not-a-real-password') RETURNING id`,
    [randomUUID() + "@example.test"],
  );
  try {
    await db.query(
      `INSERT INTO wallets(user_id,balance_points) VALUES($1,9007199254740993)`,
      [user.id],
    );
    const reapplied = await db.runMigrations();
    assert.equal(reapplied.length, 6);
    const [verification] = await db.query(
      "SELECT email_verified_at, phone_verified_at FROM users WHERE id=$1",
      [user.id],
    );
    assert.deepEqual(verification, {
      email_verified_at: null,
      phone_verified_at: null,
    });
    const [legacy] = await db.query(
      `SELECT balance_points::text AS amount FROM wallets WHERE user_id=$1`,
      [user.id],
    );
    assert.equal(legacy.amount, "9007199254740993");
    console.log("Fresh API schema downgrade and reapply: passed");
    console.log("Existing BIGINT balance converted to NUMERIC exactly: passed");
    await db.query(`UPDATE wallets SET balance_points=0.125 WHERE user_id=$1`, [
      user.id,
    ]);
    await db.undoLastMigration({ transaction: "all" });
    await db.undoLastMigration({ transaction: "all" });
    await db.undoLastMigration({ transaction: "all" });
    await db.undoLastMigration({ transaction: "all" });
    await db.undoLastMigration({ transaction: "all" });
    await assert.rejects(
      () => db.undoLastMigration({ transaction: "all" }),
      /without rounding or overflow/,
    );
    const [wallet] = await db.query(
      `SELECT balance_points::text AS amount FROM wallets WHERE user_id=$1`,
      [user.id],
    );
    assert.equal(wallet.amount, "0.125");
    await db.runMigrations();
    assert.equal(await db.showMigrations(), false);
    console.log("Fractional-balance downgrade protection: passed");
  } finally {
    await db.query(`DELETE FROM wallets WHERE user_id=$1`, [user.id]);
    await db.query(`DELETE FROM users WHERE id=$1`, [user.id]);
  }
} finally {
  await db.destroy();
}
