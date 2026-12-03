import { existsSync } from "node:fs";
import { loadDemoData } from "./demo-data.mjs";
if (existsSync(".env")) process.loadEnvFile(".env");
process.env.NODE_ENV = "production";
process.env.DATABASE_URL =
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
const { AppDataSource: db } = await import("../dist/database/data-source.js");
await db.initialize();
const runner = db.createQueryRunner();
try {
  await runner.connect();
  // Use a direct PostgreSQL connection: this is a session advisory lock.
  await runner.query(
    "SELECT pg_advisory_lock(hashtextextended('loobies-schema-migrations',0))",
  );
  const done = await db.runMigrations({ transaction: "all" });
  console.log(`Applied ${done.length} migration(s).`);
  const frontendTestAccounts = (process.env.FRONTEND_TEST_ADMIN_EMAILS ?? "")
    .split(",")
    .some((email) => email.trim());
  if (frontendTestAccounts && await loadDemoData(db, { once: true })) {
    console.log("Frontend demo data initialized.");
  }
} finally {
  await runner
    .query(
      "SELECT pg_advisory_unlock(hashtextextended('loobies-schema-migrations',0))",
    )
    .catch(() => {});
  await runner.release();
  await db.destroy();
}
