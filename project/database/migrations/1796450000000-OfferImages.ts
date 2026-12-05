import type { MigrationInterface, QueryRunner } from "typeorm";

export class OfferImages1796450000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      ALTER TABLE garment_models ADD COLUMN image_storage_key text UNIQUE;
      ALTER TABLE sale_bundles ADD COLUMN image_storage_key text UNIQUE;
      ALTER TABLE storage_cleanup_jobs DROP CONSTRAINT storage_cleanup_jobs_storage_key_check;
      ALTER TABLE storage_cleanup_jobs ADD CONSTRAINT storage_cleanup_jobs_storage_key_check
        CHECK (storage_key LIKE 'products/%' OR storage_key LIKE 'rental-models/%' OR storage_key LIKE 'sale-bundles/%');
    `);
  }

  async down(queryRunner: QueryRunner) {
    const [{ used }] = await queryRunner.query(`
      SELECT EXISTS(SELECT 1 FROM garment_models WHERE image_storage_key IS NOT NULL)
        OR EXISTS(SELECT 1 FROM sale_bundles WHERE image_storage_key IS NOT NULL)
        OR EXISTS(SELECT 1 FROM storage_cleanup_jobs WHERE storage_key NOT LIKE 'products/%' AND status<>'completed') AS used
    `);
    if (used)
      throw new Error("Uploaded offer images exist; use a forward migration");
    await queryRunner.query(`
      ALTER TABLE sale_bundles DROP COLUMN image_storage_key;
      ALTER TABLE garment_models DROP COLUMN image_storage_key;
      DELETE FROM storage_cleanup_jobs WHERE storage_key NOT LIKE 'products/%' AND status='completed';
      ALTER TABLE storage_cleanup_jobs DROP CONSTRAINT storage_cleanup_jobs_storage_key_check;
      ALTER TABLE storage_cleanup_jobs ADD CONSTRAINT storage_cleanup_jobs_storage_key_check CHECK (storage_key LIKE 'products/%');
    `);
  }
}
