import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdateProductOutputFields1795977890464 implements MigrationInterface {
    name = 'UpdateProductOutputFields1795977890464'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "products" ADD "seller_id" uuid NOT NULL`);
        await queryRunner.query(`ALTER TYPE "public"."products_condition_enum" RENAME TO "products_condition_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."products_condition_enum" AS ENUM('NEW', 'USED')`);
        await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "condition" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "condition" TYPE "public"."products_condition_enum" USING "condition"::"text"::"public"."products_condition_enum"`);
        await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "condition" SET DEFAULT 'NEW'`);
        await queryRunner.query(`DROP TYPE "public"."products_condition_enum_old"`);
        await queryRunner.query(`ALTER TABLE "product_variants" DROP CONSTRAINT "CHK_product_variants_price_points_positive"`);
        await queryRunner.query(`ALTER TABLE "product_variants" DROP COLUMN "price_points"`);
        await queryRunner.query(`ALTER TABLE "product_variants" ADD "price_points" integer NOT NULL`);
        await queryRunner.query(`ALTER TABLE "product_variants" ADD CONSTRAINT "CHK_product_variants_price_points_positive" CHECK ("price_points" > 0)`);
        await queryRunner.query(`ALTER TABLE "products" ADD CONSTRAINT "FK_425ee27c69d6b8adc5d6475dcfe" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "products" DROP CONSTRAINT "FK_425ee27c69d6b8adc5d6475dcfe"`);
        await queryRunner.query(`ALTER TABLE "product_variants" DROP CONSTRAINT "CHK_product_variants_price_points_positive"`);
        await queryRunner.query(`ALTER TABLE "product_variants" DROP COLUMN "price_points"`);
        await queryRunner.query(`ALTER TABLE "product_variants" ADD "price_points" bigint NOT NULL`);
        await queryRunner.query(`ALTER TABLE "product_variants" ADD CONSTRAINT "CHK_product_variants_price_points_positive" CHECK ((price_points > 0))`);
        await queryRunner.query(`CREATE TYPE "public"."products_condition_enum_old" AS ENUM('NEW', 'LIKE_NEW', 'GOOD', 'FAIR')`);
        await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "condition" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "condition" TYPE "public"."products_condition_enum_old" USING "condition"::"text"::"public"."products_condition_enum_old"`);
        await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "condition" SET DEFAULT 'NEW'`);
        await queryRunner.query(`DROP TYPE "public"."products_condition_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."products_condition_enum_old" RENAME TO "products_condition_enum"`);
        await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "seller_id"`);
    }

}
