import { OtpDeliveryService } from "./otp-delivery.service.js";
import { authConfig } from "./auth.config.js";

describe("OTP delivery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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

  it("returns a generic failure when the provider rejects the message", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("private provider detail", { status: 401 }),
        ),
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
