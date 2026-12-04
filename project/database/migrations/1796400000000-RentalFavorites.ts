import type { MigrationInterface, QueryRunner } from "typeorm";

export class RentalFavorites1796400000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      CREATE TABLE favorite_rentals (
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        garment_model_id uuid NOT NULL REFERENCES garment_models(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(user_id, garment_model_id)
      );`);
  }

  async down(queryRunner: QueryRunner) {
    const [{ used }] = await queryRunner.query(
      "SELECT EXISTS(SELECT 1 FROM favorite_rentals) AS used",
    );
    if (used)
      throw new Error("Rental favourites exist; use a forward migration");
    await queryRunner.query("DROP TABLE favorite_rentals");
  }
}
