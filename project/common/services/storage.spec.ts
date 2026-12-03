import { afterEach, describe, expect, it, vi } from "vitest";
import { StorageService } from "./Storage Service.js";
import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
const config = {
  driver: "s3",
  root: "uploads",
  endpoint: "https://storage.example.test",
  region: "eu-central-1",
  bucket: "private-fixture",
  accessKeyId: "fixture-access-key",
  secretAccessKey: "fixture-secret-key",
};
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB9sAAAAASUVORK5CYII=",
  "base64",
);
afterEach(() => vi.unstubAllGlobals());
describe("Private S3 storage through the existing file API", () => {
  it("signs uploads and reads without exposing credentials or public bucket URLs", async () => {
    const objects = new Map<string, Uint8Array>();
    const transport = vi.fn(
      async (input: URL | RequestInfo, init?: RequestInit) => {
        const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url).pathname;
        expect(path.startsWith("/private-fixture/")).toBe(true);
        expect(new Headers(init?.headers).get("authorization")).toMatch(
          /^AWS4-HMAC-SHA256 /,
        );
        if (init?.method === "PUT") {
          objects.set(path, new Uint8Array(init.body as Uint8Array));
          return new Response(null, {
            status: 200,
            headers: { etag: '"fixture"' },
          });
        }
        if (init?.method === "DELETE") {
          objects.delete(path);
          return new Response(null, { status: 204 });
        }
        const bytes = objects.get(path);
        if (!bytes)
          return new Response("<Error><Code>NoSuchKey</Code></Error>", {
            status: 404,
          });
        return new Response(new Uint8Array(bytes), {
          headers: {
            "content-type": "image/png",
            "content-length": String(bytes.length),
            "last-modified": new Date(0).toUTCString(),
          },
        });
      },
    );
    vi.stubGlobal("fetch", transport);
    const service = new StorageService(config),
      key = await service.upload(
        { buffer: png } as Express.Multer.File,
        "private/topups",
      );
    expect(key).toMatch(/^private\/topups\/[a-f0-9-]+\.png$/);
    expect(await service.read(key)).toEqual(png);
    await service.delete(key);
    await expect(service.read(key)).rejects.toBeInstanceOf(NotFoundException);
  });
  it("rejects path traversal and fake image bytes before a network request", async () => {
    const transport = vi.fn();
    vi.stubGlobal("fetch", transport);
    const service = new StorageService(config);
    await expect(service.read("../secret")).rejects.toThrow(
      "Invalid storage key",
    );
    await expect(
      service.upload(
        { buffer: Buffer.from("fake") } as Express.Multer.File,
        "products",
      ),
    ).rejects.toThrow("Unsupported image content");
    expect(transport).not.toHaveBeenCalled();
  });
  it("bounds downloaded images before buffering the response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("too large", {
            headers: {
              "content-length": String(6 * 1024 * 1024),
              "content-type": "image/png",
            },
          }),
      ),
    );
    await expect(
      new StorageService(config).read("products/fixture.png"),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
