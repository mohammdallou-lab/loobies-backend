import Joi from "joi";
export const DotEnvSchema = Joi.object({
  NOTIFICATION_DRIVER: Joi.valid("logger", "email").default("logger"),
  NODE_ENV: Joi.string()
    .valid("development", "production", "test")
    .default("development"),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  CORS_ORIGIN: Joi.string().default("http://localhost:3000"),
  DATABASE_URL: Joi.string().min(1).required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default("7d"),
  PRODUCT_IMAGE_STORAGE_DIR: Joi.string().trim().min(1).default("./storage"),
  MARKETPLACE_APPROVAL_REQUIRED: Joi.boolean().default(true),
});
