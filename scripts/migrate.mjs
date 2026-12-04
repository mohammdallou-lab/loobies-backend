import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { MigrationExecutor } from "typeorm";
import { loadDemoData } from "./demo-data.mjs";

export async function runProductionMigrations() {
  const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
  if (!url)
    throw new Error(
      "Set DATABASE_URL or MIGRATION_DATABASE_URL for migrations.",
    );

  const { createDataSource } = await import("../dist/database/data-source.js");
  const db = createDataSource(url);
  try {
    await db.initialize();
    const done = await db.transaction(async (manager) => {
      // Keep inspection, migration and bookkeeping on the connection holding the lock.
      await manager.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('loobies-schema-migrations',0))",
      );
      const executor = new MigrationExecutor(db, manager.queryRunner);
      executor.transaction = "all";
      return executor.executePendingMigrations();
    });
    console.log(`Applied ${done.length} migration(s).`);

    const frontendTestAccounts = (process.env.FRONTEND_TEST_ADMIN_EMAILS ?? "")
      .split(",")
      .some((email) => email.trim());
    if (frontendTestAccounts && (await loadDemoData(db, { once: true }))) {
      console.log("Frontend demo data initialized.");
    }
  } finally {
    if (db.isInitialized) await db.destroy();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (existsSync(".env")) process.loadEnvFile(".env");
  process.env.NODE_ENV = "production";
  await runProductionMigrations();
}
