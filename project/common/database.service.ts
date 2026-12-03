import { registerAs } from '@nestjs/config';

export const databaseconfigr = registerAs('databas', () => ({
  url: process.env.DATABASE_URL as string,
}));
