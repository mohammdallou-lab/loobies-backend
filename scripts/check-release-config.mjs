import { existsSync } from "node:fs";
import { DotEnvSchema } from "../dist/common/config/env.schema.js";

if (existsSync(".env")) process.loadEnvFile(".env");

// Only report key names. Joi error messages can include values supplied by the host.
const { value: config, error } = DotEnvSchema.validate(process.env, {
  allowUnknown: true,
  abortEarly: false,
});
const problems = new Set(error?.details.map(({ path }) => path.join(".")));
if (config.NODE_ENV !== "production")
  problems.add("NODE_ENV (must be production)");
try {
  const origin = new URL(config.CORS_ORIGIN);
  if (origin.protocol !== "https:" || origin.origin !== config.CORS_ORIGIN) {
    problems.add(
      "CORS_ORIGIN (use the exact HTTPS origin without a trailing slash)",
    );
  }
} catch {
  problems.add("CORS_ORIGIN (use the exact HTTPS origin)");
}
for (const key of ["DATABASE_URL", "MIGRATION_DATABASE_URL"]) {
  if (key === "MIGRATION_DATABASE_URL" && !process.argv.includes("--migration"))
    continue;
  try {
    const database = new URL(config[key]);
    if (
      !["postgres:", "postgresql:"].includes(database.protocol) ||
      !database.hostname ||
      database.hostname.toLowerCase() === "host" ||
      database.pathname.length < 2
    )
      problems.add(key);
  } catch {
    problems.add(key);
  }
}
for (const key of ["JWT_ACCESS_SECRET", "OTP_SECRET"]) {
  if (typeof config[key] === "string" && config[key].startsWith("replace_with"))
    problems.add(key);
}
if (config.OTP_EMAIL_DRIVER === "logger")
  problems.add("OTP_EMAIL_DRIVER (logger cannot deliver in production)");
if (config.OTP_WHATSAPP_DRIVER === "logger")
  problems.add("OTP_WHATSAPP_DRIVER (logger cannot deliver in production)");

if (problems.size) {
  console.error("Fix release configuration: " + [...problems].join(", "));
  process.exitCode = 1;
} else {
  console.log("Release configuration validated.");
  if (config.OTP_EMAIL_DRIVER === "disabled")
    console.log("Email OTP is disabled.");
  if (config.OTP_WHATSAPP_DRIVER === "disabled")
    console.log("WhatsApp OTP is disabled.");
  if (config.STORAGE_DRIVER === "local")
    console.log(
      "Local storage requires the same persistent uploads directory across releases.",
    );
}
