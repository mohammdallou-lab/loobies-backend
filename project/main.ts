import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";
import { SwaggerModule } from "@nestjs/swagger";
import { buildOpenApiDocument } from "./openapi.js";

async function bootstrap() {
  if (process.env.NODE_ENV === "production") {
    const { runProductionMigrations } = await import("../scripts/migrate.mjs");
    await runProductionMigrations();
  }
  const app = await NestFactory.create(AppModule);

  const swaggerDocument = buildOpenApiDocument(app);

  SwaggerModule.setup("api/docs", app, swaggerDocument, {
    jsonDocumentUrl: "api/docs-json",
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      docExpansion: "none",
    },
  });
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000, "0.0.0.0");
}
await bootstrap();
