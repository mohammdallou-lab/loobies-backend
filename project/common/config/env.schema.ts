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
  JWT_REFRESH_SECRET: Joi.string().min(32).optional(),
  JWT_ACCESS_EXPIRES_IN: Joi.string()
    .pattern(/^[1-9]\d*[smhd]$/)
    .default("15m"),
  JWT_REFRESH_EXPIRES_IN: Joi.string()
    .pattern(/^[1-9]\d*[smhd]$/)
    .default("90d"),
  OTP_EMAIL_DRIVER: Joi.string()
    .valid("disabled", "logger", "brevo", "gmail")
    .default("disabled"),
  OTP_WHATSAPP_DRIVER: Joi.string()
    .valid("disabled", "logger", "evolution")
    .default("disabled"),
  BREVO_API_KEY: Joi.string()
    .min(1)
    // oxlint-disable-next-line unicorn/no-thenable -- Joi's conditional schema option, not a Promise.
    .when("OTP_EMAIL_DRIVER", { is: "brevo", then: Joi.required() }),
  GMAIL_USER: Joi.string()
    .email()
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional option.
    .when("OTP_EMAIL_DRIVER", { is: "gmail", then: Joi.required() }),
  GMAIL_APP_PASSWORD: Joi.string()
    .min(1)
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional option.
    .when("OTP_EMAIL_DRIVER", { is: "gmail", then: Joi.required() }),
  CONTACT_INBOX_EMAIL: Joi.string()
    .trim()
    .email()
    .default("loobie2026@gmail.com"),
  OTP_EMAIL_FROM: Joi.string()
    .email()
    // oxlint-disable-next-line unicorn/no-thenable -- Joi's conditional schema option, not a Promise.
    .when("OTP_EMAIL_DRIVER", { is: "brevo", then: Joi.required() }),
  EVOLUTION_BASE_URL: Joi.string()
    .uri({ scheme: ["http", "https"] })
    // oxlint-disable-next-line unicorn/no-thenable -- Joi's conditional schema option, not a Promise.
    .when("OTP_WHATSAPP_DRIVER", { is: "evolution", then: Joi.required() }),
  EVOLUTION_API_KEY: Joi.string()
    .min(16)
    // oxlint-disable-next-line unicorn/no-thenable -- Joi's conditional schema option, not a Promise.
    .when("OTP_WHATSAPP_DRIVER", { is: "evolution", then: Joi.required() }),
  EVOLUTION_INSTANCE: Joi.string()
    .pattern(/^[a-zA-Z0-9_-]{1,64}$/)
    .default("loobies"),
  EVOLUTION_TIMEOUT_MS: Joi.number()
    .integer()
    .min(1000)
    .max(120000)
    .default(10000),
  OTP_SECRET: Joi.string().min(32).optional(),
  FRONTEND_TEST_ADMIN_EMAILS: Joi.string()
    .allow("")
    .custom((value: string, helpers) => {
      if (!value.trim()) return value;
      const emails = value
        .split(",")
        .map((email) => email.trim().toLowerCase());
      const schema = Joi.array()
        .items(Joi.string().email())
        .min(1)
        .max(2)
        .unique();
      return schema.validate(emails).error
        ? helpers.error("any.invalid")
        : value;
    }),
  FRONTEND_TEST_DELIVERY_WORKER_EMAIL: Joi.string().trim().email().allow(""),
  STORAGE_DRIVER: Joi.string().valid("local", "s3").default("local"),
  STORAGE_ROOT: Joi.string().min(1).default("uploads"),
  S3_REGION: Joi.string().min(1).default("eu-central-1"),
  S3_ENDPOINT: Joi.string()
    .uri({ scheme: ["https"] })
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema, not a Promise.
    .when("STORAGE_DRIVER", { is: "s3", then: Joi.required() }),
  S3_BUCKET: Joi.string()
    .pattern(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema, not a Promise.
    .when("STORAGE_DRIVER", { is: "s3", then: Joi.required() }),
  S3_ACCESS_KEY_ID: Joi.string()
    .min(1)
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema, not a Promise.
    .when("STORAGE_DRIVER", { is: "s3", then: Joi.required() }),
  S3_SECRET_ACCESS_KEY: Joi.string()
    .min(1)
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema, not a Promise.
    .when("STORAGE_DRIVER", { is: "s3", then: Joi.required() }),
  PRODUCT_IMAGE_STORAGE_DIR: Joi.string().trim().min(1).default("./storage"),
  MARKETPLACE_APPROVAL_REQUIRED: Joi.boolean().default(true),
});
