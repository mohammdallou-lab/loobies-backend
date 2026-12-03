import { registerAs } from "@nestjs/config";

function seconds(value: string) {
  const match = /^([1-9]\d*)([smhd])$/.exec(value);
  if (!match) throw new Error("Invalid token lifetime");
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };
  return Number(match[1]) * multipliers[match[2]];
}

export const authConfig = registerAs("auth", () => ({
  emailDriver: process.env.OTP_EMAIL_DRIVER ?? "disabled",
  whatsappDriver: process.env.OTP_WHATSAPP_DRIVER ?? "disabled",
  evolutionBaseUrl: process.env.EVOLUTION_BASE_URL?.replace(/\/+$/, ""),
  evolutionApiKey: process.env.EVOLUTION_API_KEY,
  evolutionInstance: process.env.EVOLUTION_INSTANCE ?? "loobies",
  evolutionTimeoutMs: Number(process.env.EVOLUTION_TIMEOUT_MS ?? 10000),
  brevoApiKey: process.env.BREVO_API_KEY,
  gmailUser: process.env.GMAIL_USER,
  gmailAppPassword: process.env.GMAIL_APP_PASSWORD,
  frontendTestAdminEmails: new Set(
    (process.env.FRONTEND_TEST_ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  ),
  frontendTestDeliveryWorkerEmail:
    process.env.FRONTEND_TEST_DELIVERY_WORKER_EMAIL?.trim().toLowerCase(),
  emailFrom: process.env.OTP_EMAIL_FROM,
  production: process.env.NODE_ENV === "production",
  otpSecret: process.env.OTP_SECRET ?? process.env.JWT_ACCESS_SECRET!,
  otpLifetimeSeconds: 300,
  otpResendSeconds: 60,
  otpMaxAttempts: 5,
  otpMaxRequestsPerHour: 5,
  accessSecret: process.env.JWT_ACCESS_SECRET!,
  accessSeconds: seconds(process.env.JWT_ACCESS_EXPIRES_IN ?? "15m"),
  refreshSeconds: seconds(process.env.JWT_REFRESH_EXPIRES_IN ?? "90d"),
}));
