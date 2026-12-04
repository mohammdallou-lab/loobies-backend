import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { DataSource } from "typeorm";

const database = process.env.AUTH_TEST_DATABASE_URL;
if (!database) {
  throw new Error(
    "Set AUTH_TEST_DATABASE_URL to a fresh disposable PostgreSQL database.",
  );
}

async function unusedPort() {
  const listener = createServer().listen(0, "127.0.0.1");
  await once(listener, "listening");
  const { port } = listener.address();
  await new Promise((resolve, reject) =>
    listener.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}

async function verifyBoot(entry, expectedMigrations) {
  const port = await unusedPort();
  const child = spawn(process.execPath, [entry], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      DATABASE_URL: database,
      MIGRATION_DATABASE_URL: "",
      JWT_ACCESS_SECRET: "integration-only-secret-at-least-32-characters",
      FRONTEND_TEST_ADMIN_EMAILS: "",
      FRONTEND_TEST_DELIVERY_WORKER_EMAIL: "",
      OTP_EMAIL_DRIVER: "disabled",
      OTP_WHATSAPP_DRIVER: "disabled",
      STORAGE_DRIVER: "local",
      STORAGE_ROOT: ".temp/production-startup-qa",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  const exited = once(child, "exit");
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8").on("data", (chunk) => {
      output += chunk;
    });
  }
  try {
    const base = `http://127.0.0.1:${port}`;
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline && child.exitCode === null) {
      const response = await fetch(base + "/health", {
        signal: AbortSignal.timeout(1000),
      }).catch(() => undefined);
      if (response?.ok) {
        assert.match(
          output,
          new RegExp(`Applied ${expectedMigrations} migration\\(s\\)`),
        );
        const catalog = await fetch(base + "/catalog?mode=rental");
        assert.equal(catalog.status, 200);
        assert.deepEqual((await catalog.json()).rows, []);
        return;
      }
      await delay(100);
    }
    assert.fail(`Production API did not become ready.\n${output}`);
  } finally {
    child.kill();
    await exited;
  }
}

await test("production startup migrates before serving and skips applied migrations on restart", async () => {
  const db = new DataSource({ type: "postgres", url: database });
  await db.initialize();
  try {
    const [{ schema }] = await db.query(
      "SELECT to_regclass('public.users') AS schema",
    );
    assert.equal(schema, null, "Run this test before applying migrations");
    const migrations = (await readdir("dist/database/migrations")).filter(
      (file) => file.endsWith(".js"),
    );
    assert.ok(migrations.length > 0);
    await verifyBoot("scripts/start-prod.mjs", migrations.length);
    await verifyBoot("dist/main.js", 0);
    const [{ count }] = await db.query(
      "SELECT count(*)::int AS count FROM typeorm_migrations",
    );
    assert.equal(count, migrations.length);
  } finally {
    await db.destroy();
  }
});
