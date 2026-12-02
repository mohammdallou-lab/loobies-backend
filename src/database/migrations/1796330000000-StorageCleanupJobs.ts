import type { MigrationInterface, QueryRunner } from "typeorm";

export class StorageCleanupJobs1796330000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE storage_cleanup_jobs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      storage_key text NOT NULL UNIQUE CHECK (storage_key LIKE 'products/%'),
      status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
      attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
      available_at timestamptz NOT NULL DEFAULT now(),
      lease_until timestamptz,
      lease_token uuid,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK (
        (status = 'processing' AND lease_until IS NOT NULL AND lease_token IS NOT NULL) OR
        (status <> 'processing' AND lease_until IS NULL AND lease_token IS NULL)
      )
    );
    CREATE INDEX storage_cleanup_jobs_ready ON storage_cleanup_jobs(available_at)
      WHERE status = 'pending';
    CREATE INDEX storage_cleanup_jobs_expired ON storage_cleanup_jobs(lease_until)
      WHERE status = 'processing';
    CREATE INDEX product_images_storage_key ON product_images(storage_key)`);
  }
  async down(q: QueryRunner) {
    await q.query("DROP TABLE storage_cleanup_jobs");
    await q.query("DROP INDEX product_images_storage_key");
  }
}
