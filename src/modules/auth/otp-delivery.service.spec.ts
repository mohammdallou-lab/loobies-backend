import { OtpDeliveryService } from "./otp-delivery.service.js";
import { authConfig } from "./auth.config.js";
import { Logger } from "@nestjs/common";
import type { MockInstance } from "vitest";
import nodemailer from "nodemailer";
import dns from "node:dns/promises";

describe("OTP delivery", () => {
  let warning: MockInstance;
  beforeEach(() => {
    warning = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends a Gmail OTP to the intended recipient", async () => {
    vi.spyOn(dns, "lookup").mockResolvedValue({
      address: "192.0.2.1",
      family: 4,
    } as never);
    const sendMail = vi
      .fn()
      .mockResolvedValue({ accepted: ["parent@example.com"] });
    const create = vi
      .spyOn(nodemailer, "createTransport")
      .mockReturnValue({ sendMail } as never);
    const service = new OtpDeliveryService({
      ...authConfig(),
      emailDriver: "gmail",
      gmailUser: "sender@gmail.com",
      gmailAppPassword: "test-secret",
    });
    await service.send("email", "parent@example.com", "123456");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "192.0.2.1",
        port: 465,
        secure: true,
        tls: { servername: "smtp.gmail.com" },
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "parent@example.com",
        text: expect.stringContaining("123456"),
      }),
    );
  });

  it("does not expose Gmail credentials or recipient on failure", async () => {
    vi.spyOn(dns, "lookup").mockResolvedValue({
      address: "192.0.2.1",
      family: 4,
    } as never);
    const sendMail = vi.fn().mockRejectedValue(new Error("private SMTP error"));
    vi.spyOn(nodemailer, "createTransport").mockReturnValue({
      sendMail,
    } as never);
    const service = new OtpDeliveryService({
      ...authConfig(),
      emailDriver: "gmail",
      gmailUser: "sender@gmail.com",
      gmailAppPassword: "private-secret",
    });
    await expect(
      service.send("email", "parent@example.com", "123456"),
    ).rejects.toThrow("OTP delivery failed. Try again later.");
    expect(warning).toHaveBeenCalledWith({
      event: "otp_delivery_failed",
      provider: "gmail",
      reason: "delivery_failed",
    });
  });

  it("sends the code to Brevo with the intended recipient", async () => {
    const send = vi
      .fn()
      .mockResolvedValue(new Response('{"messageId":"test"}', { status: 201 }));
    vi.stubGlobal("fetch", send);
    const service = new OtpDeliveryService({
      ...authConfig(),
      emailDriver: "brevo",
      brevoApiKey: "test-key",
      emailFrom: "sender@example.com",
    });
    await service.send("email", "parent@example.com", "123456");
    const [url, options] = send.mock.calls[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(options.headers["api-key"]).toBe("test-key");
    const payload = JSON.parse(options.body);
    expect(payload.to).toEqual([{ email: "parent@example.com" }]);
    expect(payload.htmlContent).toContain("123456");
    expect(payload.htmlContent).toContain("رمز تسجيل الدخول");
    expect(payload.subject).toBe("رمز تسجيل الدخول إلى Loobies");
    expect(payload.sender.email).toBe("sender@example.com");
  });

  it.each([
    [400, "private sender error"],
    [401, "private API key error"],
    [403, "private account activation error"],
    [429, "private quota error"],
    [503, "private provider error"],
    [200, '{"error":"not accepted"}'],
    [201, '{"messageId":""}'],
    [200, "invalid JSON response"],
  ])(
    "rejects Brevo failure %s without exposing provider details",
    async (status, body) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(new Response(body, { status })),
      );
      const service = new OtpDeliveryService({
        ...authConfig(),
        emailDriver: "brevo",
        brevoApiKey: "test-key",
        emailFrom: "sender@example.com",
      });
      await expect(
        service.send("email", "parent@example.com", "123456"),
      ).rejects.toThrow("OTP delivery failed. Try again later.");
      expect(warning).toHaveBeenCalledWith({
        event: "otp_delivery_failed",
        provider: "brevo",
        httpStatus: status,
        reason: status < 300 ? "invalid_response" : "provider_rejection",
      });
    },
  );

  it("handles a Brevo timeout without leaking recipient, code or credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValue(
          new DOMException("private transport detail", "TimeoutError"),
        ),
    );
    const service = new OtpDeliveryService({
      ...authConfig(),
      emailDriver: "brevo",
      brevoApiKey: "private-key",
      emailFrom: "sender@example.com",
    });
    await expect(
      service.send("email", "parent@example.com", "123456"),
    ).rejects.toThrow("OTP delivery failed. Try again later.");
    expect(warning).toHaveBeenCalledWith({
      event: "otp_delivery_failed",
      provider: "brevo",
      httpStatus: null,
      reason: "timeout",
    });
  });

  it("rejects the development logger in production", async () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    const service = new OtpDeliveryService({
      ...authConfig(),
      production: true,
      emailDriver: "logger",
      whatsappDriver: "logger",
    });
    await expect(
      service.send("email", "parent@example.com", "123456"),
    ).rejects.toThrow();
    await expect(
      service.send("whatsapp", "+963912345678", "123456"),
    ).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });
  it("sends a WhatsApp OTP to the configured Evolution instance", async () => {
    const send = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ key: { id: "message-1" }, status: "PENDING" }),
          { status: 201 },
        ),
      );
    vi.stubGlobal("fetch", send);
    const service = new OtpDeliveryService({
      ...authConfig(),
      whatsappDriver: "evolution",
      evolutionBaseUrl: "http://127.0.0.1:8081",
      evolutionApiKey: "local-test-key-for-evolution",
      evolutionInstance: "loobies",
    });
    await service.send("whatsapp", "+963912345678", "123456");
    const [url, options] = send.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:8081/message/sendText/loobies");
    expect(options.headers.apikey).toBe("local-test-key-for-evolution");
    const body = JSON.parse(options.body);
    expect(body.number).toBe("963912345678");
    expect(body.text).toContain("123456");
    expect(body.text).toContain("رمز تسجيل الدخول");
    expect(body.linkPreview).toBe(false);
  });

  it.each([
    [401, "Invalid API key"],
    [400, "Instance disconnected"],
    [200, '{"error":"not accepted"}'],
    [200, '{"key":{"id":"message-1"},"status":"ERROR"}'],
  ])(
    "rejects Evolution failure %s without exposing provider details",
    async (status, body) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(new Response(body, { status })),
      );
      const service = new OtpDeliveryService({
        ...authConfig(),
        whatsappDriver: "evolution",
        evolutionBaseUrl: "http://127.0.0.1:8081",
        evolutionApiKey: "local-test-key-for-evolution",
      });
      await expect(
        service.send("whatsapp", "+963912345678", "123456"),
      ).rejects.toThrow("OTP delivery failed. Try again later.");
    },
  );

  it("handles an Evolution connection timeout as a failed delivery", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("private connection error")),
    );
    const service = new OtpDeliveryService({
      ...authConfig(),
      whatsappDriver: "evolution",
      evolutionBaseUrl: "http://127.0.0.1:8081",
      evolutionApiKey: "local-test-key-for-evolution",
    });
    await expect(
      service.send("whatsapp", "+963912345678", "123456"),
    ).rejects.toThrow("OTP delivery failed. Try again later.");
  });
});
