import "reflect-metadata";
import { DataSource } from "typeorm";

if (process.env.NODE_ENV !== "production") {
  process.loadEnvFile(".env");
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not defined");
}

const isProduction = process.env.NODE_ENV === "production";

export const AppDataSource = new DataSource({
  type: "postgres",
  url: databaseUrl,

  entities: [
    isProduction ? "dist/modules/**/*.entity.js" : "project/modules/**/*.entity.ts",
  ],

  migrations: [
    isProduction
      ? "dist/database/migrations/*.js"
      : "project/database/migrations/*.ts",
  ],

  synchronize: false,
  migrationsRun: false,
  migrationsTableName: "typeorm_migrations",
});
