import type { MigrationInterface, QueryRunner } from "typeorm";

export class ShamCashQr1796500000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      ALTER TABLE storage_cleanup_jobs DROP CONSTRAINT storage_cleanup_jobs_storage_key_check;
      ALTER TABLE storage_cleanup_jobs ADD CONSTRAINT storage_cleanup_jobs_storage_key_check
        CHECK (storage_key LIKE 'products/%' OR storage_key LIKE 'rental-models/%'
          OR storage_key LIKE 'sale-bundles/%' OR storage_key LIKE 'sham-cash/%');
    `);
  }

  async down(queryRunner: QueryRunner) {
    const [{ used }] = await queryRunner.query(`
      SELECT EXISTS(SELECT 1 FROM system_settings WHERE section='points' AND value ? 'shamCashQrStorageKey')
        OR EXISTS(SELECT 1 FROM storage_cleanup_jobs WHERE storage_key LIKE 'sham-cash/%' AND status<>'completed') AS used
    `);
    if (used)
      throw new Error(
        "A stored Sham Cash QR or cleanup job exists; use a forward migration",
      );
    await queryRunner.query(`
      DELETE FROM storage_cleanup_jobs WHERE storage_key LIKE 'sham-cash/%' AND status='completed';
      ALTER TABLE storage_cleanup_jobs DROP CONSTRAINT storage_cleanup_jobs_storage_key_check;
      ALTER TABLE storage_cleanup_jobs ADD CONSTRAINT storage_cleanup_jobs_storage_key_check
        CHECK (storage_key LIKE 'products/%' OR storage_key LIKE 'rental-models/%' OR storage_key LIKE 'sale-bundles/%');
    `);
  }
}
