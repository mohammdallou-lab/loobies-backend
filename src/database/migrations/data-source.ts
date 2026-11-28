import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { resolve } from 'node:path';

if (process.env.NODE_ENV !== 'production') {
  process.loadEnvFile('.env');
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not defined');
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: databaseUrl,

  //   entities: [resolve('dist/modules/**/*.entity.js')],
  entities: [resolve('dist/modules/**/*.entity.js')],
  //   migrations: [resolve('dist/database/migrations/*.js')],
  migrations: [resolve('dist/database/migrations/[0-9]*.js')],

  synchronize: false,
  migrationsRun: false,

  migrationsTableName: 'typeorm_migrations',
});
