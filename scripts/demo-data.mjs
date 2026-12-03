import { readFile } from "node:fs/promises";

const demoSellerId = "10000000-0000-4000-8000-000000000001";

export async function loadDemoData(db, { once = false } = {}) {
  const sql = await readFile(new URL("./seed-demo.sql", import.meta.url), "utf8");
  return db.transaction(async (manager) => {
    await manager.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('loobies-demo-seed', 0))",
    );
    if (once) {
      const [{ initialized }] = await manager.query(
        "SELECT EXISTS (SELECT 1 FROM users WHERE id=$1) AS initialized",
        [demoSellerId],
      );
      if (initialized) return false;
    }
    await manager.query(sql);
    return true;
  });
}
