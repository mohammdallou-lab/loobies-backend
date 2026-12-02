import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule, getSchemaPath } from "@nestjs/swagger";
import {
  GeneralSettingsDto,
  MarketSettingsDto,
  PointsSettingsDto,
} from "./modules/admin/settings.dto.js";
import { SizeSettingsItemDto } from "./modules/sizes/dto/size-settings.dto.js";
import { PickupSettingsItemDto } from "./modules/pickup-locations/dto/pickup-settings.dto.js";
const publicOperations = new Set([
  "get /",
  "get /health",
  "get /health/live",
  "get /version",
  "post /api/v1/auth/register",
  "post /api/v1/auth/password-reset/request",
  "post /api/v1/auth/password-reset/complete",
  "post /api/v1/auth/login/email",
  "post /api/v1/auth/login/phone",
  "post /api/v1/auth/otp/resend",
  "post /api/v1/auth/otp/verify",
  "post /api/v1/auth/refresh",
  "get /products",
  "get /products/{id}",
  "get /bundles",
  "get /bundles/{id}",
  "get /rentals/catalog",
  "get /media/{collection}/{filename}",
  "get /plans",
  "get /contact-links",
  "get /sizes",
  "get /pickup-locations",
]);
export function buildOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("Loobies Backend API")
    .setVersion("0.2.0-integration-preview")
    .setDescription(
      "Frontend integration preview. Money and points are exact decimal STRINGS, never rounded; 1 SYP = 1 point. Pickup at Loobies only. Rental durations are months and start on physical pickup. API workflows have passed isolated integration checks; apply the new migration before connecting a development frontend. Production email delivery is not activated yet.",
    )
    .addBearerAuth(
      { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      "access-token",
    )
    .addServer(
      "http://localhost:3000",
      "Default local backend; replace with the deployed backend URL",
    )
    .build();
  const document = SwaggerModule.createDocument(app, config, {
    extraModels: [
      GeneralSettingsDto,
      MarketSettingsDto,
      PointsSettingsDto,
      SizeSettingsItemDto,
      PickupSettingsItemDto,
    ],
  });
  for (const [path, methods] of Object.entries(document.paths))
    for (const [method, operation] of Object.entries(methods ?? {})) {
      if (
        !operation ||
        !["get", "post", "put", "patch", "delete", "head", "options"].includes(
          method,
        )
      )
        continue;
      operation.security = publicOperations.has(`${method} ${path}`)
        ? []
        : [{ "access-token": [] }];
    }
  const registration = document.components?.schemas?.RegisterUserDto;
  if (registration && "properties" in registration)
    registration.anyOf = [
      { required: ["email"] },
      { required: ["phoneNumber"] },
    ];
  const settings = document.paths["/admin/settings/{section}"]?.put;
  if (settings) {
    settings.description =
      "Body is determined by section: general → GeneralSettingsDto; marketplace → MarketSettingsDto; points → PointsSettingsDto; sizes → SizeSettingsItemDto[]; pickup/delivery → PickupSettingsItemDto[]. delivery is a compatibility name for Loobies pickup locations, not home delivery. Existing locations and sizes are disabled rather than deleted.";
    settings.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            oneOf: [
              { $ref: getSchemaPath(GeneralSettingsDto) },
              { $ref: getSchemaPath(MarketSettingsDto) },
              { $ref: getSchemaPath(PointsSettingsDto) },
              {
                type: "array",
                items: { $ref: getSchemaPath(SizeSettingsItemDto) },
              },
              {
                type: "array",
                items: { $ref: getSchemaPath(PickupSettingsItemDto) },
              },
            ],
          },
        },
      },
    };
    for (const parameter of settings.parameters ?? [])
      if ("name" in parameter && parameter.name === "section")
        parameter.schema = {
          type: "string",
          enum: [
            "general",
            "marketplace",
            "points",
            "sizes",
            "pickup",
            "delivery",
          ],
        };
  }
  return document;
}
