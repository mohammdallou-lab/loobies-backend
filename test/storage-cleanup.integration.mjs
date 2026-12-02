import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { DataSource } from "typeorm";
import { StorageCleanupWorker } from "../dist/modules/catalog/storage-cleanup.worker.js";

if (!process.env.AUTH_TEST_DATABASE_URL)
  throw new Error("A disposable AUTH_TEST_DATABASE_URL is required");
const db = new DataSource({
  type: "postgres",
  url: process.env.AUTH_TEST_DATABASE_URL,
});

await test("cleanup retries and recovers an expired lease without duplicate claims", async () => {
  await db.initialize();
  const key = `products/test-${randomUUID()}`;
  try {
    await db.query("INSERT INTO storage_cleanup_jobs(storage_key) VALUES($1)", [
      key,
    ]);
    let calls = 0;
    const storage = {
      delete: async () => {
        calls++;
        if (calls === 1) throw new Error("simulated failure");
      },
    };
    const worker = new StorageCleanupWorker(db, storage);
    await worker.poll();
    let [job] = await db.query(
      "SELECT status,attempts FROM storage_cleanup_jobs WHERE storage_key=$1",
      [key],
    );
    assert.equal(job.status, "pending");
    assert.equal(job.attempts, 1);
    await db.query(
      "UPDATE storage_cleanup_jobs SET status='processing', lease_until=now()-interval '1 minute', lease_token=$2 WHERE storage_key=$1",
      [key, randomUUID()],
    );
    await Promise.all([
      worker.poll(),
      new StorageCleanupWorker(db, storage).poll(),
    ]);
    [job] = await db.query(
      "SELECT status,attempts FROM storage_cleanup_jobs WHERE storage_key=$1",
      [key],
    );
    assert.equal(job.status, "completed");
    assert.equal(job.attempts, 2);
    assert.equal(calls, 2);
    await db.query(
      "UPDATE storage_cleanup_jobs SET status='processing', attempts=8, lease_until=now()-interval '1 minute', lease_token=$2 WHERE storage_key=$1",
      [key, randomUUID()],
    );
    await worker.poll();
    [job] = await db.query(
      "SELECT status,attempts FROM storage_cleanup_jobs WHERE storage_key=$1",
      [key],
    );
    assert.equal(job.status, "failed");
    assert.equal(job.attempts, 8);
    assert.equal(calls, 2);
  } finally {
    await db.query("DELETE FROM storage_cleanup_jobs WHERE storage_key=$1", [
      key,
    ]);
    await db.destroy();
  }
});
