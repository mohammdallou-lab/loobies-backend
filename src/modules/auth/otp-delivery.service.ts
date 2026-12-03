import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  Inject,
} from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { authConfig } from "./auth.config.js";
import type { OtpChannel } from "./entities/otp-challenge.entity.js";
import nodemailer from "nodemailer";
import dns from "node:dns/promises";

@Injectable()
export class OtpDeliveryService {
  private readonly logger = new Logger(OtpDeliveryService.name);

  constructor(
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {}

  async send(
    channel: OtpChannel,
    destination: string,
    code: string,
    purpose: "contact-verification" | "password-reset" | "identity-change" =
      "contact-verification",
  ): Promise<void> {
    const label =
      purpose === "contact-verification"
        ? "تأكيد الحساب"
        : purpose === "password-reset"
          ? "استعادة كلمة المرور"
          : "تغيير بيانات الحساب";
    const driver =
      channel === "email"
        ? this.config.emailDriver
        : this.config.whatsappDriver;
    if (driver === "logger" && !this.config.production) {
      this.logger.log(`Development ${channel} OTP for ${destination}: ${code}`);
      return;
    }
    if (
      channel === "email" &&
      driver === "gmail" &&
      this.config.gmailUser &&
      this.config.gmailAppPassword
    ) {
      try {
        const { address } = await dns.lookup("smtp.gmail.com", { family: 4 });
        const transport = nodemailer.createTransport({
          host: address,
          port: 465,
          secure: true,
          tls: { servername: "smtp.gmail.com" },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
          auth: {
            user: this.config.gmailUser,
            pass: this.config.gmailAppPassword,
          },
        });
        const result = await transport.sendMail({
          from: { name: "Loobies", address: this.config.gmailUser },
          to: destination,
          subject: `رمز ${label} إلى Loobies`,
          text: `رمز ${label} إلى لوبي: ${code}\nتنتهي صلاحيته بعد ٥ دقائق.`,
        });
        if (!result.accepted.length) throw new Error("Recipient not accepted");
        return;
      } catch {
        this.logger.warn({
          event: "otp_delivery_failed",
          provider: "gmail",
          reason: "delivery_failed",
        });
        throw new ServiceUnavailableException(
          "OTP delivery failed. Try again later.",
        );
      }
    }
    if (
      channel === "email" &&
      driver === "brevo" &&
      this.config.brevoApiKey &&
      this.config.emailFrom
    ) {
      let providerStatus: number | undefined;
      let failureReason = "network";
      try {
        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": this.config.brevoApiKey,
          },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            sender: { name: "Loobies", email: this.config.emailFrom },
            to: [{ email: destination }],
            subject: `رمز ${label} إلى Loobies`,
            htmlContent: `<div dir="rtl"><p>رمز ${label} إلى لوبي</p><p><strong>${code}</strong></p><p>تنتهي صلاحيته بعد ٥ دقائق.</p></div>`,
          }),
        });
        providerStatus = response.status;
        failureReason = response.ok ? "invalid_response" : "provider_rejection";
        if (!response.ok) throw new Error("Provider rejected OTP delivery");
        const result: { messageId?: unknown } = await response.json();
        if (typeof result?.messageId !== "string" || !result.messageId.trim()) {
          throw new Error("Brevo did not acknowledge the message");
        }
        return;
      } catch (error) {
        this.logger.warn({
          event: "otp_delivery_failed",
          provider: "brevo",
          httpStatus: providerStatus ?? null,
          reason:
            error instanceof Error && error.name === "TimeoutError"
              ? "timeout"
              : failureReason,
        });
        throw new ServiceUnavailableException(
          "OTP delivery failed. Try again later.",
        );
      }
    }
    if (
      channel === "whatsapp" &&
      driver === "evolution" &&
      this.config.evolutionBaseUrl &&
      this.config.evolutionApiKey
    ) {
      try {
        const response = await fetch(
          this.config.evolutionBaseUrl +
            "/message/sendText/" +
            encodeURIComponent(this.config.evolutionInstance),
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: this.config.evolutionApiKey,
            },
            signal: AbortSignal.timeout(
              this.config.evolutionTimeoutMs ?? 10000,
            ),
            body: JSON.stringify({
              number: destination.replace(/^\+/, ""),
              text:
                `رمز ${label} إلى Loobies: ` +
                code +
                "\nتنتهي صلاحيته بعد ٥ دقائق.",
              linkPreview: false,
            }),
          },
        );
        if (!response.ok) throw new Error("Evolution rejected OTP delivery");
        const result: { key?: { id?: string }; status?: string } =
          await response.json();
        if (
          typeof result.key?.id !== "string" ||
          !result.key.id ||
          result.status === "ERROR"
        ) {
          throw new Error("Evolution did not acknowledge the message");
        }
        return;
      } catch {
        throw new ServiceUnavailableException(
          "OTP delivery failed. Try again later.",
        );
      }
    }
    throw new ServiceUnavailableException(
      "OTP delivery is not configured for this channel",
    );
  }
}
