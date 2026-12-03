import type { MigrationInterface, QueryRunner } from "typeorm";

export class VerifiedLoginContacts1796340000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE users
      ADD COLUMN email_verified_at timestamptz,
      ADD COLUMN phone_verified_at timestamptz`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE users
      DROP COLUMN email_verified_at,
      DROP COLUMN phone_verified_at`);
  }
}
