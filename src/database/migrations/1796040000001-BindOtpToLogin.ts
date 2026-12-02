import type { MigrationInterface, QueryRunner } from "typeorm";

export class BindOtpToLogin1796040000001 implements MigrationInterface {
  name = "BindOtpToLogin1796040000001";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "otp_challenges"
        ADD COLUMN "user_id" uuid,
        ADD COLUMN "channel" text,
        ADD COLUMN "destination" text,
        ADD CONSTRAINT "FK_otp_challenges_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE RESTRICT,
        ADD CONSTRAINT "CHK_otp_login_destination" CHECK (
          "user_id" IS NULL OR (
            "channel" IS NOT NULL AND "channel" IN ('email', 'whatsapp')
            AND "destination" IS NOT NULL AND length("destination") > 0
          )
        )
    `);
    await queryRunner.query(`
      UPDATE "otp_challenges" SET "consumed_at" = now() WHERE "consumed_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_otp_challenges_user_channel_created"
        ON "otp_challenges" ("user_id", "channel", "created_at")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX "IDX_otp_challenges_user_channel_created"',
    );
    await queryRunner.query(`
      ALTER TABLE "otp_challenges"
        DROP CONSTRAINT "CHK_otp_login_destination",
        DROP CONSTRAINT "FK_otp_challenges_user",
        DROP COLUMN "destination",
        DROP COLUMN "channel",
        DROP COLUMN "user_id"
    `);
  }
}
