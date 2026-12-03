import { ValidationPipe } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpExceptionFilter } from "./common/filters/HttpExceptionFilter.js";

export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);
  app.enableCors({
    origin: config.getOrThrow<string>("CORS_ORIGIN"),
    exposedHeaders: ["X-Request-Id"],
  });
  app.enableShutdownHooks();
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
}
