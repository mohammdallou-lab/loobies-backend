import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule, getSchemaPath } from "@nestjs/swagger";
import {
  GeneralSettingsDto,
  MarketSettingsDto,
  PointsSettingsDto,
} from "./modules/admin/settings.dto.js";
import { SizeSettingsItemDto } from "./modules/sizes/dto/size-settings.dto.js";
import { PickupSettingsItemDto } from "./modules/pickup-locations/dto/pickup-settings.dto.js";
import { documentApiContracts } from "./openapi-contract.js";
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
  "get /catalog",
  "get /products/{id}",
  "get /bundles",
  "get /bundles/{id}",
  "get /rentals/catalog",
  "get /media/{collection}/{filename}",
  "get /plans",
  "get /contact-links",
  "post /contact",
  "get /sizes",
  "get /pickup-locations",
]);
export function buildOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("Loobies Backend API")
    .setVersion("0.6.0")
    .setDescription(
      "Money and points are exact decimal strings. One Syrian pound equals one point. Orders and rentals support Loobies pickup or assigned home delivery. Rental durations are measured in months from the customer's physical handover. Authentication uses the /api/v1 prefix.",
    )
    .addBearerAuth(
      { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      "access-token",
    )
    .addServer("/", "Same host as Swagger UI")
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
  document.components ??= {};
  document.components.schemas ??= {};
  document.components.schemas.ApiError = {
    type: "object",
    required: ["success", "statusCode", "timestamp", "path", "message"],
    properties: {
      success: { type: "boolean", enum: [false] },
      statusCode: { type: "integer" },
      timestamp: { type: "string", format: "date-time" },
      path: { type: "string" },
      requestId: { type: "string" },
      message: {
        oneOf: [
          { type: "string" },
          { type: "object", additionalProperties: true },
        ],
      },
    },
  };
  document.components.responses ??= {};
  document.components.responses.ApiError = {
    description: "Error details and request identifier for troubleshooting.",
    content: {
      "application/json": { schema: { $ref: getSchemaPath("ApiError") } },
    },
  };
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
      operation.responses.default ??= {
        $ref: "#/components/responses/ApiError",
      };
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
  documentApiContracts(document);
  return document;
}
