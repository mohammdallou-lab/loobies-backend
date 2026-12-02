import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSaleRequestWorkflowFields1796203598100 implements MigrationInterface {
    name = 'AddSaleRequestWorkflowFields1796203598100'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "sale_requests" ADD "estimate_min_points" integer`);
        await queryRunner.query(`ALTER TABLE "sale_requests" ADD "estimate_max_points" integer`);
        await queryRunner.query(`ALTER TABLE "sale_requests" ADD "rejection_reason" character varying(500)`);
        await queryRunner.query(`CREATE TYPE "public"."sale_request_delivery_method_enum" AS ENUM('pickup', 'dropoff')`);
        await queryRunner.query(`ALTER TABLE "sale_requests" ADD "delivery_method" "public"."sale_request_delivery_method_enum"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" ADD "delivery_information" character varying(500)`);
        await queryRunner.query(`ALTER TABLE "sale_requests" ADD CONSTRAINT "CHK_sale_requests_estimate_range" CHECK (("estimate_min_points" IS NULL AND "estimate_max_points" IS NULL)
   OR
   ("estimate_min_points" > 0
    AND "estimate_max_points" >= "estimate_min_points"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "sale_requests" DROP CONSTRAINT "CHK_sale_requests_estimate_range"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" DROP COLUMN "delivery_information"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" DROP COLUMN "delivery_method"`);
        await queryRunner.query(`DROP TYPE "public"."sale_request_delivery_method_enum"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" DROP COLUMN "rejection_reason"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" DROP COLUMN "estimate_max_points"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" DROP COLUMN "estimate_min_points"`);
    }

}
