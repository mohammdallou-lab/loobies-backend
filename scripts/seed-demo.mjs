import { DataSource } from "typeorm";
import { loadDemoData } from "./demo-data.mjs";

const url = process.env.DEMO_DATABASE_URL;
if (!url) {
  console.error("Set DEMO_DATABASE_URL to the development or staging database.");
  process.exit(2);
}

const db = new DataSource({ type: "postgres", url });
try {
  await db.initialize();
  await loadDemoData(db);
  console.log("Demo catalog, pickup locations, rentals, bundle and plan are ready.");
} catch (error) {
  const code = typeof error?.code === "string" ? ` (PostgreSQL ${error.code})` : "";
  console.error(`Demo seeding failed${code}. Check the database connection and apply the migrations first.`);
  process.exitCode = 1;
} finally {
  if (db.isInitialized) await db.destroy();
}
