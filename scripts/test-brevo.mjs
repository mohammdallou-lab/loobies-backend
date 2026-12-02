import "reflect-metadata";
import { randomInt } from "node:crypto";
import { existsSync } from "node:fs";
const envFile = process.env.BREVO_ENV_FILE || "infra/brevo/.env";
if (existsSync(envFile)) process.loadEnvFile(envFile);
const recipient = process.argv[2];
if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))
  throw new Error(
    "Usage: npm run test:brevo -- your-controlled-email@example.com",
  );
const key = process.env.BREVO_API_KEY,
  from = process.env.OTP_EMAIL_FROM;
if (!key || !from)
  throw new Error("Configure BREVO_API_KEY and OTP_EMAIL_FROM privately");
const code = String(randomInt(100000, 1000000));
const response = await fetch("https://api.brevo.com/v3/smtp/email", {
  method: "POST",
  headers: { "api-key": key, "content-type": "application/json" },
  signal: AbortSignal.timeout(10000),
  body: JSON.stringify({
    sender: { name: "Loobies", email: from },
    to: [{ email: recipient }],
    subject: "Loobies — اختبار وصول البريد",
    textContent: `رمز تجربة Loobies: ${code}. هذه رسالة اختبار إرسال فقط.`,
  }),
});
const result = await response.json();
if (!response.ok) {
  console.error(
    JSON.stringify({
      accepted: false,
      status: response.status,
      code: result.code,
      reason:
        typeof result.message === "string"
          ? result.message.replaceAll(key, "[REDACTED]")
          : undefined,
    }),
  );
  process.exitCode = 1;
} else if (typeof result.messageId === "string" && result.messageId) {
  console.log(
    JSON.stringify({
      accepted: true,
      messageId: result.messageId,
      at: new Date().toISOString(),
      note: "Provider acceptance; recipient confirmation is still required.",
    }),
  );
} else {
  console.error("Provider did not acknowledge a message ID");
  process.exitCode = 1;
}
