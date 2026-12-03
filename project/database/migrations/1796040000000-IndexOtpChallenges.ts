import type { MigrationInterface, QueryRunner } from "typeorm";

export class IndexOtpChallenges1796040000000 implements MigrationInterface {
  name = "IndexOtpChallenges1796040000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE INDEX "IDX_otp_challenges_phone_created" ON "otp_challenges" ("phone_e164", "created_at")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_sessions_user_id" ON "sessions" ("user_id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "IDX_sessions_user_id"');
    await queryRunner.query('DROP INDEX "IDX_otp_challenges_phone_created"');
  }
}
