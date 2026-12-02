import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSaleRequests1796191442995 implements MigrationInterface {
    name = 'CreateSaleRequests1796191442995'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."sale_request_condition_enum" AS ENUM('NEW', 'USED')`);
        await queryRunner.query(`CREATE TYPE "public"."sale_request_status_enum" AS ENUM('PENDING_REVIEW', 'APPROVED', 'AWAITING_RECEIPT', 'PUBLISHED', 'REJECTED')`);
        await queryRunner.query(`CREATE TABLE "sale_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "name" character varying(255) NOT NULL, "description" text, "condition" "public"."sale_request_condition_enum" NOT NULL, "stock" integer NOT NULL, "min_age_months" integer NOT NULL, "max_age_months" integer NOT NULL, "min_height_cm" smallint NOT NULL, "max_height_cm" smallint NOT NULL, "price_points" integer, "final_points" integer, "status" "public"."sale_request_status_enum" NOT NULL DEFAULT 'PENDING_REVIEW', "seller_id" uuid NOT NULL, CONSTRAINT "CHK_sale_requests_final_points_positive" CHECK ("final_points" IS NULL OR "final_points" > 0), CONSTRAINT "CHK_sale_requests_price_positive" CHECK ("price_points" IS NULL OR "price_points" > 0), CONSTRAINT "CHK_sale_requests_height_range" CHECK ("min_height_cm" > 0 AND "max_height_cm" >= "min_height_cm"), CONSTRAINT "CHK_sale_requests_age_range" CHECK ("min_age_months" >= 0 AND "max_age_months" >= "min_age_months"), CONSTRAINT "CHK_sale_requests_stock_positive" CHECK ("stock" > 0), CONSTRAINT "PK_6025479041e4d2355a2a6c9814b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_sale_requests_status_created_at" ON "sale_requests" ("status", "createdAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_sale_requests_seller_id" ON "sale_requests" ("seller_id") `);
        await queryRunner.query(`CREATE TABLE "sale_request_images" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "storage_key" text NOT NULL, "sort_order" integer NOT NULL, "sale_request_id" uuid NOT NULL, CONSTRAINT "PK_183f4f66d810cbd17c93badd75f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_sale_request_images_request_sort" ON "sale_request_images" ("sale_request_id", "sort_order") `);
        await queryRunner.query(`ALTER TYPE "public"."orders_status_enum" RENAME TO "orders_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."orders_status_enum" AS ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'PICKED_UP', 'COMPLETED', 'CANCELLED')`);
        await queryRunner.query(`ALTER TABLE "orders" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "orders" ALTER COLUMN "status" TYPE "public"."orders_status_enum" USING "status"::"text"::"public"."orders_status_enum"`);
        await queryRunner.query(`ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'PENDING'`);
        await queryRunner.query(`DROP TYPE "public"."orders_status_enum_old"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" ADD CONSTRAINT "FK_3571fc506f5bb5d253fc84eac0c" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "sale_request_images" ADD CONSTRAINT "FK_d1e9d3ac1066340d1b324c9266d" FOREIGN KEY ("sale_request_id") REFERENCES "sale_requests"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "sale_request_images" DROP CONSTRAINT "FK_d1e9d3ac1066340d1b324c9266d"`);
        await queryRunner.query(`ALTER TABLE "sale_requests" DROP CONSTRAINT "FK_3571fc506f5bb5d253fc84eac0c"`);
        await queryRunner.query(`CREATE TYPE "public"."orders_status_enum_old" AS ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'PICKED_UP', 'CANCELLED')`);
        await queryRunner.query(`ALTER TABLE "orders" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "orders" ALTER COLUMN "status" TYPE "public"."orders_status_enum_old" USING "status"::"text"::"public"."orders_status_enum_old"`);
        await queryRunner.query(`ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'PENDING'`);
        await queryRunner.query(`DROP TYPE "public"."orders_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."orders_status_enum_old" RENAME TO "orders_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_sale_request_images_request_sort"`);
        await queryRunner.query(`DROP TABLE "sale_request_images"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_sale_requests_seller_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_sale_requests_status_created_at"`);
        await queryRunner.query(`DROP TABLE "sale_requests"`);
        await queryRunner.query(`DROP TYPE "public"."sale_request_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."sale_request_condition_enum"`);
    }

}
