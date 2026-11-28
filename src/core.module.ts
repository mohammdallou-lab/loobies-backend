import { ConfigModule, ConfigType } from '@nestjs/config';

import { TypeOrmModule } from '@nestjs/typeorm';
import { Module } from '@nestjs/common';
import { DotEnvSchema } from './config/env.schema.js';
import { databaseconfigr } from './common/database.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validationSchema: DotEnvSchema,
      load: [databaseconfigr],
    }),
    TypeOrmModule.forRootAsync({
      inject: [databaseconfigr.KEY],
      useFactory: (db: ConfigType<typeof databaseconfigr>) => ({
        type: 'postgres',
        url: db.url,
        autoLoadEntities: true,
        migrationsRun: false,
        synchronize: false,
      }),
    }),
  ],
})
export class DatabaseModule {}
