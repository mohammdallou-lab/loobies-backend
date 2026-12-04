import "reflect-metadata";
import { DataSource } from "typeorm";
import { existsSync } from "node:fs";

if (process.env.NODE_ENV !== "production" && existsSync(".env")) {
  process.loadEnvFile(".env");
}

const databaseUrl =
  process.env.DATABASE_URL || process.env.MIGRATION_DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not defined");
}

const isProduction = process.env.NODE_ENV === "production";

export function createDataSource(url: string) {
  return new DataSource({
    type: "postgres",
    url,

    entities: [
      isProduction
        ? "dist/modules/**/*.entity.js"
        : "project/modules/**/*.entity.ts",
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
}

export const AppDataSource = createDataSource(databaseUrl);
