import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { unlink, writeFile, mkdir, readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { Test } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import request from "supertest";
import { DataSource } from "typeorm";
import dns from "node:dns/promises";
import nodemailer from "nodemailer";
if (!process.env.AUTH_TEST_DATABASE_URL)
  throw new Error(
    "AUTH_TEST_DATABASE_URL must point to a disposable migrated PostgreSQL database",
  );
process.env.DATABASE_URL = process.env.AUTH_TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET =
  "api-integration-only-secret-at-least-32-characters";
process.env.GMAIL_USER = "sender@example.com";
process.env.GMAIL_APP_PASSWORD = "smtp-test-password";
process.env.CONTACT_INBOX_EMAIL = "loobies-inbox@example.com";
const { AppModule } = await import("../dist/app.module.js");
const { configureApp } = await import("../dist/app.setup.js");
const { AuthService } = await import("../dist/modules/auth/auth.service.js");
const { OtpService } = await import("../dist/modules/auth/otp.service.js");
const { OtpDeliveryService } =
  await import("../dist/modules/auth/otp-delivery.service.js");
const { UserEntity } =
  await import("../dist/modules/users/entities/user.entity.js");
const { points } = await import("../dist/common/decimal.js");
const { buildOpenApiDocument } = await import("../dist/openapi.js");
const { StorageCleanupWorker } =
  await import("../dist/modules/catalog/storage-cleanup.worker.js");
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB9sAAAAASUVORK5CYII=",
  "base64",
);
await test("API workflows preserve identity, exact points and physical stock", async (t) => {
  const deliveries = [];
  const fixture = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(OtpDeliveryService)
    .useValue({
      send: async (...message) => {
        deliveries.push(message);
      },
    })
    .compile();
  const app = fixture.createNestApplication();
  configureApp(app);
  await app.init();
  const client = request(app.getHttpServer()),
    db = app.get(DataSource),
    auth = app.get(AuthService),
    files = new Set();
  async function account(admin = false) {
    const profile = await auth.register({
      name: "API fixture",
      email: randomUUID() + "@example.com",
      password: "Example!1234",
    });
    if (admin)
      await db.query(`UPDATE users SET role='ADMIN' WHERE id=$1`, [profile.id]);
    const user = await db
      .getRepository(UserEntity)
      .findOneByOrFail({ id: profile.id });
    const session = await db.transaction((m) => auth.createSession(m, user));
    return { ...profile, token: session.accessToken };
  }
  const admin = await account(true),
    buyer = await account(),
    other = await account();
  const as = (req, user = admin) =>
    req.set("Authorization", "Bearer " + user.token);
  async function balance(user) {
    return points(
      (await as(client.get("/wallet"), user).expect(200)).body.balancePoints,
      true,
    );
  }
  async function fund(user, amount = "1000") {
    const topup = await as(client.post("/point-topups"), user)
      .send({ amountSyp: amount, reference: randomUUID() })
      .expect(201);
    await as(client.post(`/admin/point-topups/${topup.body.id}/approve`))
      .send({})
      .expect(201);
    return topup.body.id;
  }
  let sizeId, pickupId, worker, alternateWorker;
  async function provisionWorker() {
    const candidate = await account();
    await db.query("UPDATE users SET email_verified_at=now() WHERE id=$1", [
      candidate.id,
    ]);
    await as(client.post("/admin/delivery-workers"))
      .send({ email: candidate.email })
      .expect(201);
    return candidate;
  }
  async function product(name, price = "10", quantity = 3) {
    const response = await as(client.post("/admin/products"))
      .field("name", name)
      .field("description", "Fixture garment")
      .field("condition", "NEW")
      .field("publicationStatus", "published")
      .field(
        "variants",
        JSON.stringify([
          {
            sizeId,
            pricePoints: price,
            availableQty: quantity,
            minAgeMonths: 6,
            maxAgeMonths: 12,
            minHeightCm: 70,
            maxHeightCm: 100,
          },
        ]),
      )
      .attach("images", png, {
        filename: "fixture.png",
        contentType: "image/png",
      })
      .expect(201);
    for (const key of response.body.images) files.add(key);
    return { id: response.body.id, variant: response.body.variants[0].id };
  }
  function order(user, p, quantity = 1, key = randomUUID()) {
    return as(client.post("/orders"), user)
      .set("Idempotency-Key", key)
      .send({
        pickupLocationId: pickupId,
        items: [{ productId: p.id, variantId: p.variant, quantity }],
      });
  }
  async function stock(id) {
    const [r] = await db.query(
      `SELECT available_qty FROM product_variants WHERE id=$1`,
      [id],
    );
    return r.available_qty;
  }
  try {
    await t.test(
      "settings are strict, pickup-only and preserve active account authorization",
      async () => {
        if (process.env.SCHEMA_EXPORT_DIR) {
          const { exportSchema } = await import("../scripts/export-schema.mjs");
          const exported = await exportSchema(
            db,
            process.env.SCHEMA_EXPORT_DIR,
          );
          assert.ok(exported.tables >= 40);
        }
        const schema = buildOpenApiDocument(app);
        if (process.env.OPENAPI_VERIFY === "1") {
          const committed = JSON.parse(
            await readFile("docs/openapi/swagger.json", "utf8"),
          );
          assert.deepEqual(
            JSON.parse(JSON.stringify(schema)),
            committed,
            "Regenerate OpenAPI from the API integration test",
          );
        }
        const operationIds = new Set();
        for (const [path, methods] of Object.entries(schema.paths)) {
          for (const operation of Object.values(methods)) {
            assert.ok(
              operation.operationId,
              "Missing operation ID for " + path,
            );
            assert.ok(
              !operationIds.has(operation.operationId),
              "Duplicate operation ID " + operation.operationId,
            );
            operationIds.add(operation.operationId);
            assert.ok(
              operation.parameters.some(
                (p) => p.name === "X-Request-Id" && p.in === "header",
              ),
              "Missing tracing header for " + path,
            );
            for (const [status, response] of Object.entries(
              operation.responses,
            )) {
              if (status.startsWith("2") && status !== "204") {
                assert.ok(
                  Object.values(response.content ?? {}).some(
                    (entry) =>
                      entry.schema &&
                      JSON.stringify(entry.schema) !== '{"type":"object"}',
                  ),
                  "Missing success response schema for " +
                    operation.operationId,
                );
              }
            }
          }
        }
        function checkReferences(value) {
          if (!value || typeof value !== "object") return;
          if (typeof value.$ref === "string" && value.$ref.startsWith("#/")) {
            const target = value.$ref
              .slice(2)
              .split("/")
              .reduce(
                (current, part) =>
                  current?.[part.replaceAll("~1", "/").replaceAll("~0", "~")],
                schema,
              );
            assert.ok(target, "Invalid OpenAPI reference " + value.$ref);
          }
          for (const nested of Object.values(value)) checkReferences(nested);
        }
        checkReferences(schema);
        for (const [method, path] of [
          ["post", "/orders"],
          ["post", "/admin/orders"],
          ["post", "/cart/merge"],
          ["post", "/checkout"],
          ["post", "/rentals"],
          ["post", "/subscriptions"],
          ["post", "/subscriptions/{id}/renew"],
        ]) {
          assert.ok(
            schema.paths[path][method].parameters.some(
              (p) =>
                p.in === "header" && p.name === "Idempotency-Key" && p.required,
            ),
            "Missing idempotency header for " + path,
          );
        }
        assert.equal(
          schema.components.schemas.RentalOptionDto.properties.pricePoints.type,
          "string",
        );
        assert.ok(schema.paths["/admin/rentals/{id}"]);
        assert.deepEqual(schema.paths["/rentals/catalog"].get.security, []);
        assert.deepEqual(schema.paths["/admin/rentals"].get.security, [
          { "access-token": [] },
        ]);
        if (process.env.OPENAPI_EXPORT_PATH) {
          await mkdir(resolve("docs/openapi"), { recursive: true });
          await writeFile(
            process.env.OPENAPI_EXPORT_PATH,
            JSON.stringify(schema, null, 2) + "\n",
          );
        }
        for (const [path, methods] of Object.entries(schema.paths)) {
          if (!path.startsWith("/admin/") || !methods.get) continue;
          const url = path.replace(/\{[^}]+\}/g, () => randomUUID());
          await client.get(url).expect(401);
          await as(client.get(url), buyer).expect(403);
        }
        assert.equal(
          schema.paths["/admin/products/{id}"].patch.requestBody.content[
            "application/json"
          ].schema.properties.price.type,
          "string",
        );
        await client.get("/health/live").expect(200);
        await client.get("/health").expect(200);
        await client.get("/version").expect(200);
        const origin = app.get(ConfigService).getOrThrow("CORS_ORIGIN");
        const preflight = await client
          .options("/checkout")
          .set("Origin", origin)
          .set("Access-Control-Request-Method", "POST")
          .set(
            "Access-Control-Request-Headers",
            "authorization,content-type,idempotency-key",
          )
          .expect(204);
        assert.equal(preflight.headers["access-control-allow-origin"], origin);
        assert.match(
          preflight.headers["access-control-allow-headers"],
          /idempotency-key/i,
        );
        const unauthorized = await client
          .get("/admin/settings")
          .set("Origin", origin)
          .expect(401);
        assert.match(
          unauthorized.headers["access-control-expose-headers"],
          /x-request-id/i,
        );
        assert.equal(unauthorized.body.success, false);
        assert.equal(unauthorized.body.statusCode, 401);
        assert.equal(
          unauthorized.body.requestId,
          unauthorized.headers["x-request-id"],
        );
        await as(client.get("/admin/settings"), buyer).expect(403);
        const sizes = await as(client.put("/admin/settings/sizes"))
          .send([
            {
              name: "6–12 months",
              min: 6,
              max: 12,
              minHeight: 70,
              maxHeight: 100,
              enabled: true,
            },
          ])
          .expect(200);
        sizeId = sizes.body.sizes[0].id;
        const pickups = await as(client.put("/admin/settings/pickup"))
          .send([
            {
              name: "Loobies",
              address: "Competition pickup point",
              enabled: true,
            },
          ])
          .expect(200);
        pickupId = pickups.body.delivery[0].id;
        await client
          .get("/pickup-locations")
          .expect(200)
          .then((r) => assert.ok(r.body.some((p) => p.id === pickupId)));
        await client
          .get("/sizes")
          .expect(200)
          .then((r) => assert.ok(r.body.some((s) => s.id === sizeId)));
        await as(client.put("/admin/settings/points"))
          .send({ currency: "SYP", valuePerPoint: "1", minimumTopup: "0.01" })
          .expect(200);
        await as(client.put("/admin/settings/points"))
          .send({ currency: "USD", valuePerPoint: "1", minimumTopup: "1" })
          .expect(400);
        await as(client.put("/admin/settings/marketplace"))
          .send({ approval: false })
          .expect(400);
        await as(client.put("/admin/settings/sizes"))
          .send([{ id: sizeId, name: "bad", min: 12, max: 6, enabled: true }])
          .expect(400);
        await as(client.get("/admin/users"))
          .query({ q: buyer.email })
          .expect(200)
          .then((r) => {
            assert.equal(r.body.rows.length, 1);
            assert.equal(r.body.rows[0].email, buyer.email);
            assert.equal(r.body.rows[0].passwordHash, undefined);
          });
        await as(client.get("/admin/users"))
          .query({ seller: "false", size: 101 })
          .expect(400);
        await as(client.patch("/admin/users/" + buyer.id))
          .send({ city: "دمشق" })
          .expect(200);
        await as(client.patch("/admin/users/" + randomUUID()))
          .send({ city: "دمشق" })
          .expect(404);
        await as(client.delete("/admin/users/" + admin.id)).expect(409);
        await as(client.post("/admin/users/admins"))
          .send({ email: randomUUID() + "@example.com" })
          .expect(404);
        await as(client.get("/admin/delivery-workers")).expect(200);
      },
    );
    await t.test(
      "the public contact form delivers a replyable message to the fixed Loobies inbox",
      async (context) => {
        context.mock.method(dns, "lookup", async () => ({
          address: "192.0.2.1",
          family: 4,
        }));
        const sent = [];
        let smtpAccepts = true;
        context.mock.method(nodemailer, "createTransport", () => ({
          async sendMail(mail) {
            sent.push(mail);
            return { accepted: smtpAccepts ? [mail.to] : [] };
          },
        }));
        const input = {
          name: " نور أحمد ",
          email: "customer@example.com",
          topic: "استفسار عام",
          message: "هل يوجد إيجار لمدة شهر؟\nشكراً لكم.",
        };
        const { body } = await client.post("/contact").send(input).expect(200);
        assert.deepEqual(body, { sent: true });
        assert.deepEqual(sent[0].from, {
          name: "Loobies",
          address: "sender@example.com",
        });
        assert.equal(sent[0].to, "loobies-inbox@example.com");
        assert.equal(sent[0].replyTo.address, input.email);
        assert.equal(
          sent[0].text,
          `الاسم: نور أحمد\nالبريد: ${input.email}\nالموضوع: ${input.topic}\n\n${input.message}`,
        );
        await client
          .post("/contact")
          .send({ ...input, message: "    قصير " })
          .expect(400);
        await client
          .post("/contact")
          .send({ ...input, to: "other@example.com" })
          .expect(400);
        await client
          .post("/contact")
          .send({ ...input, email: "invalid" })
          .expect(400);
        assert.equal(sent.length, 1);

        smtpAccepts = false;
        const failed = await client.post("/contact").send(input).expect(503);
        assert.equal(
          failed.body.message.message,
          "Contact email is temporarily unavailable",
        );
        await client.post("/contact").send(input).expect(429);
        assert.equal(sent.length, 2);
      },
    );
    await t.test(
      "administrator can upload and replace the Sham Cash QR without changing point settings",
      async () => {
        const path = "/admin/settings/points/sham-cash-qr";
        const upload = () =>
          as(client.put(path)).attach("image", png, "qr.png");
        const settings = (extra = {}) => ({
          currency: "SYP",
          valuePerPoint: "1",
          minimumTopup: "0.01",
          ...extra,
        });
        await as(client.put(path), buyer)
          .attach("image", png, "qr.png")
          .expect(403);
        await as(client.put(path)).send({}).expect(400);
        await as(client.put(path))
          .attach("image", Buffer.from("not an image"), "fake.png")
          .expect(400);

        const legacyUrl = "https://example.test/sham-cash.png";
        await as(client.put("/admin/settings/points"))
          .send(settings({ shamCashQrUrl: legacyUrl }))
          .expect(200);
        const beforeUpload = await as(
          client.get("/point-topups/options"),
          buyer,
        ).expect(200);
        assert.equal(beforeUpload.body.shamCashQrUrl, legacyUrl);

        const { body: initial } = await upload().expect(200);
        const firstKey = initial.shamCashQrUrl.slice("/media/".length);
        files.add(firstKey);
        assert.match(initial.shamCashQrUrl, /^\/media\/sham-cash\//);
        const firstImage = await client
          .get(initial.shamCashQrUrl)
          .expect("Content-Type", /image\/png/)
          .expect(200);
        assert.deepEqual(firstImage.body, png);
        const { body: adminSettings } = await as(
          client.get("/admin/settings"),
        ).expect(200);
        assert.equal(adminSettings.points.shamCashQrUrl, initial.shamCashQrUrl);
        assert.equal(adminSettings.points.shamCashQrStorageKey, undefined);
        await as(client.put("/admin/settings/points"))
          .send(settings({ minimumTopup: "2.50" }))
          .expect(200);
        await as(client.put("/admin/settings/points"))
          .send(
            settings({
              minimumTopup: "2.50",
              shamCashQrUrl: initial.shamCashQrUrl,
            }),
          )
          .expect(200);
        const { body: options } = await as(
          client.get("/point-topups/options"),
          buyer,
        ).expect(200);
        assert.equal(options.minimumTopup, "2.50");
        assert.equal(options.shamCashQrUrl, initial.shamCashQrUrl);

        const { body: replacement } = await upload().expect(200);
        files.add(replacement.shamCashQrUrl.slice("/media/".length));
        assert.notEqual(replacement.shamCashQrUrl, initial.shamCashQrUrl);
        await client.get(initial.shamCashQrUrl).expect(404);
        await client.get(replacement.shamCashQrUrl).expect(200);
        await app.get(StorageCleanupWorker).poll();
        await assert.rejects(
          readFile(resolve(process.env.STORAGE_ROOT ?? "uploads", firstKey)),
          { code: "ENOENT" },
        );
        const restored = await as(client.put("/admin/settings/points"))
          .send(settings())
          .expect(200);
        assert.equal(
          restored.body.points.shamCashQrUrl,
          replacement.shamCashQrUrl,
        );
      },
    );
    await t.test(
      "archived products can be restored for preview and published again",
      async () => {
        const item = await product("Product status regression", "27.5", 3);
        const path = `/admin/products/${item.id}/actions`;
        const action = (name) => as(client.post(path)).send({ action: name });

        const archived = await action("archive").expect(200);
        assert.equal(archived.body.status, "ARCHIVED");
        await client.get(`/products/${item.id}`).expect(404);
        await action("publish").expect(409);

        const restored = await action("restore").expect(200);
        assert.equal(restored.body.status, "DRAFT");
        await client.get(`/products/${item.id}`).expect(404);

        const published = await action("publish").expect(200);
        assert.equal(published.body.status, "ACTIVE");
        assert.equal(published.body.stock, archived.body.stock);
        assert.deepEqual(published.body.variants, archived.body.variants);
        assert.deepEqual(published.body.images, archived.body.images);
        await client.get(`/products/${item.id}`).expect(200);

        const hidden = await action("hide").expect(200);
        assert.equal(hidden.body.status, "INACTIVE");
        assert.equal(
          (await action("publish").expect(200)).body.status,
          "ACTIVE",
        );
      },
    );
    await t.test(
      "administrator access requires verified registration and deactivation revokes every session",
      async () => {
        const candidate = await account();
        await as(client.post("/admin/users/admins"))
          .send({ email: candidate.email })
          .expect(409);
        const otp = app.get(OtpService);
        const unused = await otp.request(candidate.id, "email");
        await db.query(
          "UPDATE otp_challenges SET consumed_at=now(), created_at=now()-interval '61 seconds' WHERE id=$1",
          [unused.challengeId],
        );
        await as(client.post("/admin/users/admins"))
          .send({ email: candidate.email })
          .expect(409);
        const challenge = await otp.request(candidate.id, "email");
        await app
          .get(OtpService)
          .verify(challenge.challengeId, deliveries.at(-1)[2]);
        await as(client.post("/admin/users/admins"))
          .send({ email: candidate.email, name: "Verified administrator" })
          .expect(201)
          .then((r) => assert.equal(r.body.role, "admin"));
        await as(client.get("/admin/users"), candidate).expect(200);
        await as(client.delete("/admin/users/" + candidate.id)).expect(204);
        await as(client.delete("/admin/users/" + candidate.id)).expect(204);
        await as(client.get("/api/v1/me"), candidate).expect(401);
      },
    );
    await t.test(
      "email-only and phone-only registration work without losing identifier validation",
      async () => {
        await client
          .post("/api/v1/auth/register")
          .send({
            name: "Email only",
            email: randomUUID() + "@example.com",
            password: "Example!1234",
          })
          .expect(201)
          .then(({ body }) => {
            assert.equal(body.phoneNumber, null);
            assert.equal(body.verification.channel, "email");
          });
        await client
          .post("/api/v1/auth/register")
          .send({
            name: "Phone only",
            phoneNumber:
              "+9639" +
              String(Math.floor(Math.random() * 100000000)).padStart(8, "0"),
            password: "Example!1234",
          })
          .expect(201)
          .then(({ body }) => {
            assert.equal(body.email, null);
            assert.equal(body.verification.channel, "whatsapp");
          });
        await client
          .post("/api/v1/auth/register")
          .send({ name: "Missing identity", password: "Example!1234" })
          .expect(400);
      },
    );
    await t.test(
      "top-ups credit exact decimals once and receipts remain private",
      async () => {
        await as(client.get("/point-topups/options"), buyer)
          .expect(200)
          .then((r) => {
            assert.equal(r.body.currency, "SYP");
            assert.equal(r.body.valuePerPoint, "1");
            assert.equal(r.body.minimumTopup, "0.01");
            assert.equal(r.body.general, undefined);
          });

        const amount = "1000.123456789012345678",
          reference = randomUUID();
        await as(client.post("/point-topups"), buyer)
          .send({ amountSyp: 1.01, reference })
          .expect(400);
        const r = await as(client.post("/point-topups"), buyer)
          .send({ amountSyp: amount, reference })
          .expect(201);
        const approvals = await Promise.all(
          [1, 2].map(() =>
            as(client.post(`/admin/point-topups/${r.body.id}/approve`)).send(
              {},
            ),
          ),
        );
        assert.deepEqual(
          approvals.map((r) => r.status),
          [201, 201],
        );
        assert.equal(await balance(buyer), amount);
        const [entries] = await db.query(
          `SELECT count(*)::int AS count FROM wallet_entries WHERE point_topup_id=$1`,
          [r.body.id],
        );
        assert.equal(entries.count, 1);
        const duplicate = await as(client.post("/point-topups"), other)
          .send({ amountSyp: "1", reference })
          .expect(201);
        await as(
          client.post(`/admin/point-topups/${duplicate.body.id}/approve`),
        )
          .send({})
          .expect(409);
        assert.equal(await balance(other), "0");
        const photo = await as(client.post("/point-topups"), buyer)
          .field("amountSyp", "1.25")
          .attach("proof", png, {
            filename: "receipt.png",
            contentType: "image/png",
          })
          .expect(201);
        const [proof] = await db.query(
          `SELECT proof_key FROM point_topups WHERE id=$1`,
          [photo.body.id],
        );
        files.add(proof.proof_key);
        await as(
          client.get(`/point-topups/${photo.body.id}/proof`),
          buyer,
        ).expect(200);
        await as(
          client.get(`/point-topups/${photo.body.id}/proof`),
          other,
        ).expect(404);
        await as(client.get(`/point-topups/${photo.body.id}/proof`)).expect(
          200,
        );
        await as(client.post(`/admin/point-topups/${photo.body.id}/approve`))
          .send({})
          .expect(400);
        await as(client.post(`/admin/point-topups/${photo.body.id}/approve`))
          .send({ reference: randomUUID() })
          .expect(201);
        await as(client.post("/point-topups"), buyer)
          .field("amountSyp", "1")
          .attach("proof", Buffer.from("<html>bad</html>"), {
            filename: "evil.html",
            contentType: "image/jpeg",
          })
          .expect(400);
        const rejectable = await as(client.post("/point-topups"), other)
          .send({ amountSyp: "2", reference: randomUUID() })
          .expect(201);
        await as(
          client.post(`/admin/point-topups/${rejectable.body.id}/reject`),
        )
          .send({ reason: "Transfer not found" })
          .expect(201)
          .then((r) => assert.equal(r.body.status, "REJECTED"));
        await as(
          client.post(`/admin/point-topups/${rejectable.body.id}/approve`),
        )
          .send({})
          .expect(409);
      },
    );
    await t.test(
      "assigned worker prices sale receipt once and admin publishes after preparation",
      async () => {
        const r = await as(client.post("/me/sale-requests"), buyer)
          .field("name", "Submitted item")
          .field("description", "Fixture")
          .field("condition", "used")
          .field("stock", "1")
          .field("minAge", "6")
          .field("maxAge", "12")
          .field("minHeight", "70")
          .field("maxHeight", "100")
          .attach("images", png, {
            filename: "sale.png",
            contentType: "image/png",
          })
          .expect(201);
        const id = r.body.id;
        assert.equal(r.body.seller.id, buyer.id);
        for (const image of r.body.images) files.add(image.storageKey);
        await client.get("/media/" + r.body.images[0].storageKey).expect(404);
        await as(
          client.get(`/me/sale-requests/${id}/images/${r.body.images[0].id}`),
          buyer,
        ).expect(200);
        await as(
          client.get(`/me/sale-requests/${id}/images/${r.body.images[0].id}`),
          other,
        ).expect(404);
        await as(client.post(`/admin/sale-requests/${id}/approve`))
          .send({ minPoints: "10.25", maxPoints: "20.75" })
          .expect(201);
        worker = await provisionWorker();
        alternateWorker = await provisionWorker();
        await as(client.get("/api/v1/me"), worker)
          .expect(200)
          .then(({ body }) => assert.equal(body.role, "DELIVERY_WORKER"));
        await as(client.get("/admin/users"), worker).expect(403);
        await as(client.get("/wallet"), worker).expect(403);
        await as(client.get("/delivery/tasks"), buyer).expect(403);
        await as(client.post(`/me/sale-requests/${id}/accept-price`), other)
          .send({ handoverMethod: "home_pickup", address: "Test address" })
          .expect(404);
        await as(client.post(`/me/sale-requests/${id}/accept-price`), buyer)
          .send({ handoverMethod: "home_pickup", address: "Test address" })
          .expect(201);
        const beforeReceipt = await as(client.get("/api/v1/me"), buyer).expect(
          200,
        );
        assert.equal(beforeReceipt.body.isSeller, false);
        const assignment = `/admin/sale-requests/${id}/assignment`;
        const { body: assigned } = await as(client.put(assignment))
          .send({ workerId: alternateWorker.id })
          .expect(200);
        const { body: task } = await as(client.put(assignment))
          .send({ workerId: worker.id })
          .expect(200);
        assert.equal(task.id, assigned.id);
        const taskPath = `/delivery/tasks/${task.id}`;
        await as(client.get(taskPath), alternateWorker).expect(404);
        await as(
          client.get(taskPath + "/images/" + r.body.images[0].id),
          worker,
        ).expect(200);
        await as(client.get("/delivery/tasks"), worker)
          .expect(200)
          .then(({ body }) =>
            assert.ok(body.rows.some((row) => row.id === task.id)),
          );
        await as(client.post(taskPath + "/confirm-receipt"), worker)
          .send({ finalPoints: "15.55" })
          .expect(409);
        await as(client.post(taskPath + "/start"), worker).expect(201);
        await as(client.put(assignment))
          .send({ workerId: alternateWorker.id })
          .expect(409);
        await as(client.post(taskPath + "/confirm-receipt"), alternateWorker)
          .send({ finalPoints: "15.55" })
          .expect(404);
        await as(client.post(taskPath + "/confirm-receipt"))
          .send({ finalPoints: "15.55" })
          .expect(403);
        await as(client.post(taskPath + "/confirm-receipt"), worker)
          .send({ finalPoints: "50" })
          .expect(400);
        const receipts = await Promise.all(
          [1, 2].map(() =>
            as(client.post(taskPath + "/confirm-receipt"), worker).send({
              finalPoints: "15.55",
              notes: "Inspected",
            }),
          ),
        );
        assert.deepEqual(
          receipts.map((r) => r.status),
          [201, 201],
        );
        const [reward] = await db.query(
          `SELECT count(*)::int AS count,sum(delta_points)::text AS amount FROM wallet_entries WHERE sale_request_id=$1`,
          [id],
        );
        assert.equal(reward.count, 1);
        assert.equal(points(reward.amount), "15.55");
        const [received] = await db.query(
          `SELECT status,published_product_id FROM sale_requests WHERE id=$1`,
          [id],
        );
        assert.equal(received.status, "RECEIVED");
        assert.equal(received.published_product_id, null);
        const { body: sellerProfile } = await as(
          client.get("/api/v1/me"),
          buyer,
        ).expect(200);
        assert.equal(sellerProfile.isSeller, true);
        assert.equal(sellerProfile.role, "USER");
        const { body: updatedProfile } = await as(
          client.patch("/api/v1/me"),
          buyer,
        )
          .send({ theme: "system" })
          .expect(200);
        assert.equal(updatedProfile.isSeller, true);
        const { body: otherProfile } = await as(
          client.get("/api/v1/me"),
          other,
        ).expect(200);
        assert.equal(otherProfile.isSeller, false);
        const { body: sellerList } = await as(client.get("/admin/users"))
          .query({ q: buyer.email, seller: "true" })
          .expect(200);
        assert.equal(sellerList.total, 1);
        assert.equal(sellerList.rows[0].isSeller, true);
        assert.equal(sellerList.userSummary.sellers, 1);
        await as(client.post(taskPath + "/confirm-receipt"), worker)
          .send({ finalPoints: "15.56" })
          .expect(409);
        for (const status of ["IN_WAREHOUSE", "WASHING", "PHOTOGRAPHED"]) {
          await as(client.put(`/admin/sale-requests/${id}/preparation`))
            .send({ status })
            .expect(200);
        }
        await as(client.get(`/me/sale-requests/${id}/history`), buyer)
          .expect(200)
          .then(({ body }) =>
            assert.ok(body.some((row) => row.status === "RECEIVED")),
          );
        const { body: notifications } = await as(
          client.get("/notifications"),
          buyer,
        ).expect(200);
        const rewardNotice = notifications.rows.find(
          (row) => row.referenceId === id && row.status === "RECEIVED",
        );
        assert.equal(rewardNotice.details.finalPoints, "15.55");
        await as(
          client.patch(`/notifications/${rewardNotice.id}/read`),
          other,
        ).expect(404);
        await as(
          client.patch(`/notifications/${rewardNotice.id}/read`),
          buyer,
        ).expect(204);
        const published = await as(
          client.post(`/admin/sale-requests/${id}/publish`),
        )
          .send({ pricePoints: "90.5", sizeId })
          .expect(201);
        await as(client.post(`/admin/sale-requests/${id}/publish`))
          .send({ pricePoints: "90.5", sizeId })
          .expect(201)
          .then((r) =>
            assert.equal(r.body.productId, published.body.productId),
          );
        await client
          .get("/products/" + published.body.productId)
          .expect(200)
          .then((r) => {
            assert.equal(r.body.price, "90.5");
            assert.equal(r.body.sellerId, undefined);
            assert.equal(r.body.sellerName, undefined);
          });
        await client.get("/media/" + r.body.images[0].storageKey).expect(200);
        const { body: afterPublication } = await as(
          client.get("/api/v1/me"),
          buyer,
        ).expect(200);
        assert.equal(afterPublication.isSeller, true);
        await as(client.get("/me/sale-requests"), buyer).expect(200);
        await as(client.get("/admin/sale-requests"))
          .query({ page: 1, size: 1 })
          .expect(200);
      },
    );
    await t.test(
      "seller can decline a range and worker can refuse a mismatched garment",
      async () => {
        async function submit() {
          const { body } = await as(client.post("/me/sale-requests"), buyer)
            .field("name", "Intake fixture")
            .field("condition", "used")
            .field("stock", "1")
            .field("minAge", "6")
            .field("maxAge", "12")
            .field("minHeight", "70")
            .field("maxHeight", "100")
            .attach("images", png, {
              filename: "intake.png",
              contentType: "image/png",
            })
            .expect(201);
          for (const image of body.images) files.add(image.storageKey);
          await as(client.post(`/admin/sale-requests/${body.id}/approve`))
            .send({ minPoints: "10", maxPoints: "20" })
            .expect(201);
          return body.id;
        }
        const declined = await submit();
        await as(
          client.post(`/me/sale-requests/${declined}/reject-price`),
          other,
        ).expect(404);
        await as(
          client.post(`/me/sale-requests/${declined}/reject-price`),
          buyer,
        )
          .expect(201)
          .then(({ body }) => assert.equal(body.status, "PRICE_REJECTED"));
        const refused = await submit();
        await as(
          client.post(`/me/sale-requests/${refused}/accept-price`),
          buyer,
        )
          .send({ handoverMethod: "drop_off_point", pickupPointId: pickupId })
          .expect(201);
        const { body: task } = await as(
          client.put(`/admin/sale-requests/${refused}/assignment`),
        )
          .send({ workerId: worker.id })
          .expect(200);
        await as(
          client.post(`/delivery/tasks/${task.id}/start`),
          worker,
        ).expect(201);
        await as(
          client.post(`/delivery/tasks/${task.id}/refuse-receipt`),
          worker,
        )
          .send({ reason: "Condition differs from images" })
          .expect(201)
          .then(({ body }) =>
            assert.equal(body.referenceStatus, "PICKUP_REFUSED"),
          );
        const [{ count }] = await db.query(
          "SELECT count(*)::int AS count FROM wallet_entries WHERE sale_request_id=ANY($1::uuid[])",
          [[declined, refused]],
        );
        assert.equal(count, 0);
      },
    );

    await t.test(
      "worker delivers purchases and rentals and collects rental returns",
      async () => {
        const customer = await account();
        await fund(customer, "500");
        const item = await product("Delivery purchase", "30");
        const order = await as(client.post("/orders"), customer)
          .set("Idempotency-Key", randomUUID())
          .send({
            deliveryAddress: "Damascus, test address",
            items: [
              { productId: item.id, variantId: item.variant, quantity: 1 },
            ],
          })
          .expect(201);
        assert.equal(order.body.status, "PENDING_DELIVERY");
        assert.equal(order.body.pickupLocationId, null);
        async function finish(assignment, progress, completion) {
          const { body: task } = await as(client.put(assignment))
            .send({ workerId: worker.id })
            .expect(200);
          await as(client.post(`/delivery/tasks/${task.id}/start`), worker)
            .expect(201)
            .then(({ body }) => assert.equal(body.referenceStatus, progress));
          await as(client.post(`/delivery/tasks/${task.id}/complete`), worker)
            .expect(201)
            .then(({ body }) => assert.equal(body.referenceStatus, completion));
        }
        await finish(
          `/admin/orders/${order.body.id}/assignment`,
          "OUT_FOR_DELIVERY",
          "DELIVERED",
        );
        await as(client.get(`/orders/${order.body.id}`), customer)
          .expect(200)
          .then(({ body }) => assert.equal(body.status, "DELIVERED"));

        const { body: child } = await as(client.post("/me/children"), customer)
          .send({ nickname: "Delivery child", birthMonth: "2025-01-01" })
          .expect(201);
        const { body: model } = await as(client.post("/admin/rentals/models"))
          .send({ name: "Delivery rental model" })
          .expect(201);
        await as(client.post("/admin/rentals/units"))
          .send({ garmentModelId: model.id, sizeId, assetCode: randomUUID() })
          .expect(201);
        const { body: option } = await as(client.post("/admin/rentals/options"))
          .send({ garmentModelId: model.id, months: 2, pricePoints: "18.5" })
          .expect(201);
        const { body: rental } = await as(client.post("/rentals"), customer)
          .set("Idempotency-Key", randomUUID())
          .send({
            priceOptionId: option.id,
            sizeId,
            childId: child.id,
            deliveryAddress: "Damascus, test address",
          })
          .expect(201);
        assert.equal(rental.status, "PENDING_DELIVERY");
        assert.equal(rental.dueAt, null);
        await finish(
          `/admin/rentals/${rental.id}/assignment`,
          "OUT_FOR_DELIVERY",
          "PICKED_UP",
        );
        await as(client.get(`/rentals/${rental.id}`), customer)
          .expect(200)
          .then(({ body }) => assert.ok(body.dueAt));
        await finish(
          `/admin/rentals/${rental.id}/return-assignment`,
          "RETURN_IN_PROGRESS",
          "INSPECTION",
        );
        await as(client.patch(`/admin/rentals/${rental.id}`))
          .send({ status: "RETURNED" })
          .expect(200);
      },
    );

    await t.test(
      "orders preserve snapshots, rollback insufficient funds, and serialize last-stock checkout",
      async () => {
        const p = await product("Exact price", "1.000000000000000001", 5),
          key = randomUUID();
        await as(client.patch("/admin/products/" + p.id))
          .send({ minAge: 20 })
          .expect(400);
        await as(client.patch("/admin/products/" + p.id))
          .send({ price: "1.000000000000000001" })
          .expect(200);
        const created = await order(buyer, p, 2, key).expect(201);
        assert.equal(created.body.totalPoints, "2.000000000000000002");
        assert.equal(
          created.body.items[0].subtotalPoints,
          "2.000000000000000002",
        );
        const after = await balance(buyer);
        await order(buyer, p, 2, key)
          .expect(201)
          .then((r) => assert.equal(r.body.id, created.body.id));
        assert.equal(await balance(buyer), after);
        assert.equal(await stock(p.variant), 3);
        await order(buyer, p, 1, key).expect(409);
        await order(other, p).expect(409);
        assert.equal(await stock(p.variant), 3);
        await as(client.get("/orders/" + created.body.id), other).expect(404);
        await as(client.post("/orders"), buyer)
          .set("Idempotency-Key", randomUUID())
          .send({
            userId: other.id,
            pickupLocationId: pickupId,
            items: [{ productId: p.id, quantity: 1 }],
          })
          .expect(400);
        await as(client.patch("/admin/orders/" + created.body.id))
          .send({ status: "PICKED_UP" })
          .expect(409);
        for (const status of ["PROCESSING", "READY_FOR_PICKUP", "PICKED_UP"])
          await as(client.patch("/admin/orders/" + created.body.id))
            .send({ status })
            .expect(200);
        await as(client.patch("/admin/orders/" + created.body.id))
          .send({ status: "CANCELLED" })
          .expect(409);
        await as(client.delete("/admin/orders/" + created.body.id)).expect(404);
        await fund(other, "100");
        const last = await product("Last unit", "5.25", 1);
        const race = await Promise.all([
          order(buyer, last),
          order(other, last),
        ]);
        assert.deepEqual(
          race.map((r) => r.status).sort((a, b) => a - b),
          [201, 409],
        );
        assert.equal(await stock(last.variant), 0);
        await as(client.get("/admin/orders")).expect(200);
        await as(client.get("/admin/orders/product-options")).expect(200);
        await product("=SUM(1,1)", "1", 1);
        await as(client.get("/admin/products/export"))
          .query({ q: "=SUM(1,1)" })
          .expect(200)
          .then((r) => assert.ok(r.text.includes("'=SUM(1,1)")));
        const replayKey = randomUUID();
        const simultaneous = await Promise.all([
          order(buyer, p, 1, replayKey),
          order(buyer, p, 1, replayKey),
        ]);
        assert.deepEqual(
          simultaneous.map((r) => r.status),
          [201, 201],
        );
        assert.equal(simultaneous[0].body.id, simultaneous[1].body.id);
        const [onePayment] = await db.query(
          `SELECT count(*)::int AS count FROM wallet_entries WHERE order_id=$1`,
          [simultaneous[0].body.id],
        );
        assert.equal(onePayment.count, 1);
        for (const sort of [
          "date-asc",
          "date-desc",
          "price-asc",
          "price-desc",
          "stock-asc",
          "stock-desc",
        ])
          await as(client.get("/admin/products"))
            .query({ sort, size: 1 })
            .expect(200);
      },
    );
    await t.test(
      "sale bundles calculate exact discounts and derive availability from every component",
      async () => {
        const products = await Promise.all(
          ["A", "B", "C"].map((n) => product("Bundle " + n, "10", 3)),
        );
        const b = await as(client.post("/admin/boxes"))
          .send({
            name: "Sale bundle",
            price: "20.25",
            discount: 10,
            hours: 24,
            height: 80,
            ageId: sizeId,
            audience: "unisex",
            productIds: products.map((p) => p.id),
            variantIds: products.map((p) => p.variant),
          })
          .expect(201);
        assert.equal(b.body.finalPrice, "18.225");
        assert.equal(b.body.available, true);
        const bundleImage = `/admin/boxes/${b.body.id}/image`;
        await as(client.put(bundleImage), buyer)
          .attach("image", png, "bundle.png")
          .expect(403);
        const { body: cover } = await as(client.put(bundleImage))
          .attach("image", png, "bundle.png")
          .expect(200);
        files.add(cover.imageUrl.slice("/media/".length));
        await client
          .get(cover.imageUrl)
          .expect("Content-Type", /image\/png/)
          .expect(200);
        await as(client.get(bundleImage)).expect(200);
        const { body: publicBundle } = await client
          .get(`/bundles/${b.body.id}`)
          .expect(200);
        assert.equal(publicBundle.imageUrl, cover.imageUrl);
        const key = randomUUID();
        const bought = await as(client.post("/orders"), buyer)
          .set("Idempotency-Key", key)
          .send({ pickupLocationId: pickupId, bundleId: b.body.id })
          .expect(201);
        assert.equal(bought.body.totalPoints, "18.225");
        assert.equal(bought.body.bundle.chargedPoints, "18.225");
        await order(buyer, products[0]).expect(201);
        await client
          .get("/bundles/" + b.body.id)
          .expect(200)
          .then((r) => assert.equal(r.body.available, true));
        await order(buyer, products[0]).expect(201);
        await client.get("/bundles/" + b.body.id).expect(404);
        await as(client.get("/admin/boxes/" + b.body.id))
          .expect(200)
          .then((r) => assert.equal(r.body.available, false));
        const changed = await as(client.patch("/admin/boxes/" + b.body.id))
          .send({ name: "Updated bundle" })
          .expect(200);
        assert.equal(changed.body.endsAt, b.body.endsAt);
        assert.equal(changed.body.available, false);
        assert.equal(changed.body.imageUrl, cover.imageUrl);
        await as(client.patch("/admin/boxes/" + b.body.id))
          .send({ price: "0.000000000000000001", discount: 1 })
          .expect(200)
          .then((r) =>
            assert.equal(r.body.finalPrice, "0.00000000000000000099"),
          );
      },
    );
    await t.test(
      "storefront combines sale and rental options, filters, and keeps rental cart and favourites usable",
      async () => {
        const fixtureName = "Unified storefront";
        const sale = await product(fixtureName + " sale", "60", 2);
        const standalone = await product(fixtureName + " sale only", "15", 2);
        async function rentalModel(name, productVariantId) {
          const { body: model } = await as(client.post("/admin/rentals/models"))
            .send({ name })
            .expect(201);
          await as(client.post("/admin/rentals/units"))
            .send({
              garmentModelId: model.id,
              sizeId,
              assetCode: randomUUID(),
              productVariantId,
            })
            .expect(201);
          const { body: option } = await as(
            client.post("/admin/rentals/options"),
          )
            .send({ garmentModelId: model.id, months: 2, pricePoints: "18.5" })
            .expect(201);
          await as(client.post("/admin/rentals/options"))
            .send({ garmentModelId: model.id, months: 1, pricePoints: "11.25" })
            .expect(201);
          await as(client.post("/admin/rentals/options"))
            .send({
              garmentModelId: model.id,
              months: 3,
              pricePoints: "21",
              active: false,
            })
            .expect(201);
          return { model, option };
        }
        const linked = await rentalModel(
          fixtureName + " linked rental",
          sale.variant,
        );
        const rental = await rentalModel(fixtureName + " rental only");
        const rentalImage = `/admin/rentals/models/${rental.model.id}/image`;
        await as(client.put(rentalImage))
          .attach("image", Buffer.from("invalid"), "fake.png")
          .expect(400);
        const { body: previousCover } = await as(client.put(rentalImage))
          .attach("image", png, "first.png")
          .expect(200);
        const previousImageKey = previousCover.imageUrl.slice("/media/".length);
        files.add(previousImageKey);
        const { body: rentalCover } = await as(client.put(rentalImage))
          .attach("image", png, "replacement.png")
          .expect(200);
        const rentalImageKey = rentalCover.imageUrl.slice("/media/".length);
        files.add(rentalImageKey);
        assert.notEqual(rentalImageKey, previousImageKey);
        await client.get(previousCover.imageUrl).expect(404);
        await client
          .get(rentalCover.imageUrl)
          .expect("Content-Type", /image\/png/)
          .expect(200);
        await as(client.get(rentalImage))
          .expect("Cache-Control", "no-store")
          .expect(200);
        const [oldImageJob] = await db.query(
          "SELECT status FROM storage_cleanup_jobs WHERE storage_key=$1",
          [previousImageKey],
        );
        assert.equal(oldImageJob.status, "pending");
        await app.get(StorageCleanupWorker).poll();
        await assert.rejects(
          readFile(
            resolve(process.env.STORAGE_ROOT ?? "uploads", previousImageKey),
          ),
          { code: "ENOENT" },
        );
        const modelList = await as(client.get("/admin/rentals/models")).expect(
          200,
        );
        assert.equal(
          modelList.body.find((model) => model.id === rental.model.id).imageUrl,
          rentalCover.imageUrl,
        );
        const rentalList = await client
          .get("/rentals/catalog")
          .query({ garmentModelId: rental.model.id })
          .expect(200);
        assert.equal(rentalList.body[0].imageUrl, rentalCover.imageUrl);
        const catalog = async (filters = {}) =>
          (
            await client
              .get("/catalog")
              .query({ q: fixtureName, ...filters })
              .expect(200)
          ).body;
        const all = await catalog();
        assert.equal(all.total, 3);
        assert.equal(
          all.rows.find((row) => row.id === standalone.id).offerType,
          "sale",
        );
        assert.equal(
          all.rows.find((row) => row.id === rental.model.id).offerType,
          "rental",
        );
        const rentalCard = all.rows.find((row) => row.id === rental.model.id);
        assert.deepEqual(rentalCard.images, [rentalImageKey]);
        assert.equal(rentalCard.rentals[0].imageUrl, rentalCover.imageUrl);
        const both = all.rows.find((row) => row.id === sale.id);
        assert.equal(both.offerType, "both");
        assert.equal(both.saleVariants[0].id, sale.variant);
        assert.equal(both.rentals[0].garmentModelId, linked.model.id);
        assert.equal(both.images.length, 1);
        assert.deepEqual(
          both.rentals[0].options.map((option) => option.months),
          [1, 2],
        );
        assert.equal((await catalog({ mode: "sale" })).total, 2);
        assert.equal(
          (
            await catalog({
              mode: "rental",
              months: 2,
              priceFrom: "18.5",
              priceTo: "18.5",
              sizeId,
            })
          ).total,
          2,
        );
        assert.equal((await catalog({ mode: "rental", months: 3 })).total, 0);
        assert.equal((await catalog({ size: 1, page: 2 })).rows.length, 1);
        assert.equal(
          (await catalog({ sort: "price-asc", mode: "sale" })).rows[0].id,
          standalone.id,
        );
        await client.get("/catalog?ageFrom=12&ageTo=6").expect(400);
        await client
          .get("/rentals/catalog")
          .query({ garmentModelId: rental.model.id, months: 2 })
          .expect(200)
          .then(({ body }) =>
            assert.deepEqual(
              body[0].options.map((option) => option.id),
              [rental.option.id],
            ),
          );

        const customer = await account();
        await fund(customer, "100");
        const rentalFavorite = "/favorites/rentals/" + rental.model.id;
        await as(client.put("/favorites/" + sale.id), customer).expect(200);
        await as(client.put(rentalFavorite), customer).expect(200);
        await as(client.put(rentalFavorite), customer).expect(200);
        await as(client.get("/favorites/rentals"), customer)
          .expect(200)
          .then(({ body }) =>
            assert.deepEqual(
              body.map((row) => row.garmentModelId),
              [rental.model.id],
            ),
          );
        await as(client.get("/favorites/rentals"), other)
          .expect(200)
          .then(({ body }) => assert.deepEqual(body, []));
        await as(client.get("/favorites"), customer)
          .expect(200)
          .then(({ body }) =>
            assert.deepEqual(
              body.map((row) => row.productId),
              [sale.id],
            ),
          );
        const { body: child } = await as(client.post("/me/children"), customer)
          .send({ nickname: "Catalog child", birthMonth: "2025-01-01" })
          .expect(201);
        await as(client.put("/cart/lines"), customer)
          .send({
            kind: "rental",
            priceOptionId: rental.option.id,
            sizeId,
            childId: child.id,
          })
          .expect(200)
          .then(({ body }) => {
            assert.equal(body.lines[0].kind, "rental");
            assert.equal(body.totalPoints, "18.5");
          });
        await as(client.post("/checkout"), customer)
          .set("Idempotency-Key", randomUUID())
          .send({ pickupLocationId: pickupId, useCart: true })
          .expect(201)
          .then(({ body }) => assert.equal(body.results[0].kind, "rental"));
        assert.equal(
          (
            await catalog({
              mode: "rental",
              garmentModelId: rental.model.id,
              availability: "out",
            })
          ).rows[0].rentalStock,
          0,
        );
        await as(client.delete(rentalFavorite), customer).expect(204);
        await as(client.get("/favorites/rentals"), customer)
          .expect(200)
          .then(({ body }) => assert.deepEqual(body, []));
      },
    );

    await t.test(
      "rental options snapshot total monthly prices and require return care before reuse",
      async () => {
        const customer = await account();
        await fund(customer, "300");
        const child = await as(client.post("/me/children"), customer)
          .send({ nickname: "Child", birthMonth: "2026-01-01", heightCm: 80 })
          .expect(201);
        assert.equal(child.body.birthMonth, "2026-01-01");
        const children = await as(client.get("/me/children"), customer).expect(
          200,
        );
        assert.equal(
          children.body.find((c) => c.id === child.body.id).birthMonth,
          "2026-01-01",
        );
        const model = await as(client.post("/admin/rentals/models"))
          .send({ name: "Rental model" })
          .expect(201);
        const p = await product("Shared physical piece", "80", 1);
        const unit = await as(client.post("/admin/rentals/units"))
          .send({
            garmentModelId: model.body.id,
            sizeId,
            assetCode: randomUUID(),
            productVariantId: p.variant,
          })
          .expect(201);
        const option = await as(client.post("/admin/rentals/options"))
          .send({
            garmentModelId: model.body.id,
            months: 2,
            pricePoints: "17.25",
            conversionPricePoints: "55.05",
          })
          .expect(201);
        const data = {
            priceOptionId: option.body.id,
            sizeId,
            childId: child.body.id,
            pickupLocationId: pickupId,
          },
          key = randomUUID();
        const poor = await account();
        const poorChild = await as(client.post("/me/children"), poor)
          .send({ nickname: "Child", birthMonth: "2026-01-01" })
          .expect(201);
        await as(client.post("/rentals"), poor)
          .set("Idempotency-Key", randomUUID())
          .send({ ...data, childId: poorChild.body.id })
          .expect(409);
        assert.equal(await stock(p.variant), 1);
        await as(client.post("/rentals"), other)
          .set("Idempotency-Key", randomUUID())
          .send(data)
          .expect(404);
        await as(client.post("/rentals"), customer)
          .set("Idempotency-Key", randomUUID())
          .send({
            priceOptionId: option.body.id,
            sizeId,
            pickupLocationId: pickupId,
          })
          .expect(400);
        const rental = await as(client.post("/rentals"), customer)
          .set("Idempotency-Key", key)
          .send(data)
          .expect(201);
        assert.equal(rental.body.amount, "17.25");
        assert.equal(rental.body.months, 2);
        assert.equal(rental.body.pickedUpAt, null);
        assert.equal(rental.body.dueAt, null);
        assert.equal(await stock(p.variant), 0);
        await as(client.post("/rentals"), customer)
          .set("Idempotency-Key", key)
          .send(data)
          .expect(201);
        assert.equal(await balance(customer), "282.75");
        await as(client.post("/rentals"), customer)
          .set("Idempotency-Key", randomUUID())
          .send(data)
          .expect(409);
        assert.equal(await balance(customer), "282.75");
        await order(buyer, p).expect(409);
        await as(client.post("/admin/rentals/options"))
          .send({
            garmentModelId: model.body.id,
            months: 2,
            pricePoints: "20",
            conversionPricePoints: "65",
          })
          .expect(201);
        await as(client.get("/rentals/" + rental.body.id), customer)
          .expect(200)
          .then((r) => {
            assert.equal(r.body.amount, "17.25");
            assert.equal(r.body.conversionPricePoints, "55.05");
          });
        await as(client.patch("/admin/products/" + p.id))
          .send({ stock: 99 })
          .expect(409);
        await as(
          client.post(`/rentals/${rental.body.id}/purchase`),
          customer,
        ).expect(409);
        for (const status of ["PROCESSING", "READY_FOR_PICKUP", "PICKED_UP"])
          await as(client.patch("/admin/rentals/" + rental.body.id))
            .send({ status })
            .expect(200);
        const active = await as(
          client.get("/rentals/" + rental.body.id),
          customer,
        ).expect(200);
        assert.ok(active.body.dueAt);
        assert.ok(active.body.pickedUpAt);
        const [due] = await db.query(
          `SELECT due_at=((picked_up_at AT TIME ZONE 'Asia/Damascus')+make_interval(months=>2)) AT TIME ZONE 'Asia/Damascus' AS correct FROM rentals WHERE id=$1`,
          [rental.body.id],
        );
        assert.equal(due.correct, true);
        await as(client.post(`/admin/rentals/units/${unit.body.id}/care`))
          .send({ condition: "GOOD", kind: "INSPECTED" })
          .expect(409);
        for (const status of ["INSPECTION", "RETURNED"])
          await as(client.patch("/admin/rentals/" + rental.body.id))
            .send({ status })
            .expect(200);
        assert.equal(await stock(p.variant), 0);
        await as(client.post(`/admin/rentals/units/${unit.body.id}/care`))
          .send({
            condition: "GOOD",
            kind: "WASHED",
            notes: "Ready after cleaning",
          })
          .expect(201);
        assert.equal(await stock(p.variant), 1);
        const next = await as(client.post("/rentals"), customer)
          .set("Idempotency-Key", randomUUID())
          .send(data)
          .expect(201);
        assert.equal(next.body.amount, "20");
        for (const status of ["PROCESSING", "READY_FOR_PICKUP", "PICKED_UP"])
          await as(client.patch("/admin/rentals/" + next.body.id))
            .send({ status })
            .expect(200);
        await as(
          client.post(`/rentals/${next.body.id}/purchase`),
          other,
        ).expect(404);
        await as(
          client.post(`/rentals/${next.body.id}/purchase`),
          customer,
        ).expect(201);
        await as(
          client.post(`/rentals/${next.body.id}/purchase`),
          customer,
        ).expect(201);
        assert.equal(await balance(customer), "197.75");
        assert.equal(await stock(p.variant), 0);
        await as(client.patch("/admin/rentals/" + next.body.id))
          .send({ status: "INSPECTION" })
          .expect(409);
        const extraUnit = await as(client.post("/admin/rentals/units"))
          .send({
            garmentModelId: model.body.id,
            sizeId,
            assetCode: randomUUID(),
            productVariantId: p.variant,
          })
          .expect(201);
        const competition = await Promise.all([
          order(buyer, p),
          as(client.post("/rentals"), customer)
            .set("Idempotency-Key", randomUUID())
            .send(data),
        ]);
        assert.deepEqual(
          competition.map((r) => r.status).sort((a, b) => a - b),
          [201, 409],
        );
        assert.equal(await stock(p.variant), 0);
        const [ownership] = await db.query(
          `SELECT (sold_at IS NOT NULL)::int+(SELECT count(*)::int FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')) AS owners FROM garment_units u WHERE u.id=$1`,
          [extraUnit.body.id],
        );
        assert.equal(ownership.owners, 1);
        await client.get("/rentals/catalog").expect(200);
        await as(client.get("/admin/rentals")).expect(200);
        await as(client.get("/admin/rentals/options")).expect(200);
        await as(client.get("/admin/rentals/units")).expect(200);
      },
    );
    await t.test(
      "subscriptions reserve physical stock, renew manually, exchange together and keep once",
      async () => {
        const config = await as(client.put("/admin/settings/sizes"))
          .send([
            {
              name: "Subscription fixture",
              min: 36,
              max: 48,
              minHeight: 90,
              maxHeight: 110,
              enabled: true,
            },
          ])
          .expect(200);
        const subscriptionSize = config.body.sizes.find(
          (s) => s.name === "Subscription fixture",
        ).id;
        const customer = await account();
        await fund(customer, "100");
        const child = await as(client.post("/me/children"), customer)
          .send({ nickname: "Subscriber", birthMonth: "2023-01-01" })
          .expect(201);
        const model = await as(client.post("/admin/rentals/models"))
          .send({ name: "Subscription clothes" })
          .expect(201);
        for (let i = 0; i < 3; i++)
          await as(client.post("/admin/rentals/units"))
            .send({
              garmentModelId: model.body.id,
              sizeId: subscriptionSize,
              assetCode: randomUUID(),
              keepPricePoints: "2.5",
            })
            .expect(201);
        const planInput = {
          name: "One-month plan",
          periodPricePoints: "10.125",
          itemCount: 1,
          periodMonths: 1,
          exchangeLimit: 1,
          exchangeFeePoints: "0.25",
          sizeIds: [subscriptionSize],
        };
        const plan = await as(client.post("/admin/plans"))
          .send(planInput)
          .expect(201);
        await client
          .get("/plans")
          .expect(200)
          .then((r) => assert.ok(r.body.some((p) => p.id === plan.body.id)));
        const payload = {
            planId: plan.body.id,
            childId: child.body.id,
            sizeId: subscriptionSize,
            pickupLocationId: pickupId,
          },
          key = randomUUID();
        const buy = () =>
          as(client.post("/subscriptions"), customer)
            .set("Idempotency-Key", key)
            .send(payload);
        const [a, b] = await Promise.all([
          buy().expect(201),
          buy().expect(201),
        ]);
        assert.equal(a.body.id, b.body.id);
        assert.equal(await balance(customer), "89.875");
        const subscription = a.body.id,
          first = a.body.cycles[0],
          box = first.boxes[0];
        assert.equal(first.periodStart, null);
        assert.equal(box.items[0].keepPricePoints, "2.5");
        const available = await db.query(
          `SELECT id FROM garment_units WHERE garment_model_id=$1 AND id<>$2 ORDER BY id LIMIT 1`,
          [model.body.id, box.items[0].unitId],
        );
        const curate = () =>
          as(client.put("/admin/subscription-boxes/" + box.id + "/items")).send(
            { unitIds: [available[0].id] },
          );
        await as(
          client.put("/admin/subscription-boxes/" + box.id + "/items"),
          buyer,
        )
          .send({ unitIds: [available[0].id] })
          .expect(403);
        await as(client.put("/admin/subscription-boxes/" + box.id + "/items"))
          .send({ unitIds: [randomUUID()] })
          .expect(409);
        const unchanged = await as(
          client.get("/admin/subscriptions/" + subscription),
        ).expect(200);
        assert.equal(
          unchanged.body.cycles[0].boxes[0].items[0].unitId,
          box.items[0].unitId,
        );
        const curated = await curate().expect(200);
        assert.equal(curated.body.items[0].unitId, available[0].id);

        await as(client.get("/subscriptions/" + subscription), other).expect(
          404,
        );
        await as(
          client.post(
            "/subscription-boxes/" +
              box.id +
              "/items/" +
              box.items[0].id +
              "/keep",
          ),
          other,
        ).expect(404);
        await as(client.post("/subscriptions"), customer)
          .set("Idempotency-Key", key)
          .send({ ...payload, pickupLocationId: randomUUID() })
          .expect(409);
        await as(client.put("/admin/plans/" + plan.body.id))
          .send({
            ...planInput,
            periodPricePoints: "20.5",
            exchangeFeePoints: "9",
            exchangeLimit: 0,
          })
          .expect(200);
        const move = (id, status) =>
          as(client.patch("/admin/subscription-boxes/" + id)).send({ status });
        await move(box.id, "READY_FOR_PICKUP").expect(200);
        await move(box.id, "PICKED_UP").expect(200);
        const started = (
          await as(
            client.get("/subscriptions/" + subscription),
            customer,
          ).expect(200)
        ).body.cycles[0];
        assert.ok(started.periodStart);
        assert.ok(started.periodEnd);
        const exchange = await as(
          client.post("/subscription-boxes/" + box.id + "/exchanges"),
          customer,
        )
          .send({ sizeId: subscriptionSize })
          .expect(201);
        assert.equal(exchange.body.feePoints, "0.25");
        const act = (action) =>
          as(
            client.post("/admin/exchanges/" + exchange.body.id + "/actions"),
          ).send({ action });
        const prepared = await act("PREPARE").expect(201),
          replacement = prepared.body.replacementBoxId;
        await move(replacement, "READY_FOR_PICKUP").expect(200);
        await move(replacement, "PICKED_UP").expect(409);
        await db.query(`UPDATE wallets SET balance_points=0 WHERE user_id=$1`, [
          customer.id,
        ]);
        await act("COMPLETE").expect(409);
        const rolledBack = (
          await as(
            client.get("/subscriptions/" + subscription),
            customer,
          ).expect(200)
        ).body.cycles[0];
        assert.equal(
          rolledBack.boxes.find((b) => b.id === box.id).status,
          "PICKED_UP",
        );
        assert.equal(
          rolledBack.boxes.find((b) => b.id === replacement).status,
          "READY_FOR_PICKUP",
        );
        await db.query(
          `UPDATE wallets SET balance_points=89.875 WHERE user_id=$1`,
          [customer.id],
        );
        await act("COMPLETE").expect(201);
        await act("COMPLETE").expect(201);
        assert.equal(await balance(customer), "89.625");
        const current = (
          await as(
            client.get("/subscriptions/" + subscription),
            customer,
          ).expect(200)
        ).body.cycles[0];
        assert.equal(current.periodEnd, started.periodEnd);
        assert.equal(
          current.boxes.find((b) => b.id === box.id).status,
          "RETURNED",
        );
        await as(
          client.post("/subscription-boxes/" + replacement + "/exchanges"),
          customer,
        )
          .send({ sizeId: subscriptionSize })
          .expect(409);
        const keepItem = current.boxes.find((b) => b.id === replacement)
          .items[0];
        await as(
          client.patch(
            "/admin/rentals/units/" + keepItem.unitId + "/keep-price",
          ),
        )
          .send({ keepPricePoints: "9.75" })
          .expect(200);
        const keep = () =>
          as(
            client.post(
              "/subscription-boxes/" +
                replacement +
                "/items/" +
                keepItem.id +
                "/keep",
            ),
            customer,
          ).send({});
        await keep().expect(201);
        await keep().expect(201);
        assert.equal(await balance(customer), "87.125");
        await move(replacement, "RETURNED").expect(200);
        const renewalKey = randomUUID(),
          renew = () =>
            as(
              client.post("/subscriptions/" + subscription + "/renew"),
              customer,
            )
              .set("Idempotency-Key", renewalKey)
              .send({ sizeId: subscriptionSize, pickupLocationId: pickupId });
        await renew().expect(409);
        await db.query(
          `UPDATE subscription_cycles SET period_start=current_date-interval '2 months',period_end=current_date-1 WHERE id=$1`,
          [first.id],
        );
        const renewed = await renew().expect(201);
        await renew().expect(201);
        assert.equal(await balance(customer), "66.625");
        assert.equal(renewed.body.cycles.length, 2);
        await as(
          client.post("/subscriptions/" + subscription + "/close"),
          customer,
        ).expect(409);
        const next = renewed.body.cycles.find((c) => c.id !== first.id)
          .boxes[0];
        await move(next.id, "READY_FOR_PICKUP").expect(200);
        await move(next.id, "PICKED_UP").expect(200);
        await move(next.id, "RETURNED").expect(200);
        await as(
          client.post("/subscriptions/" + subscription + "/close"),
          customer,
        )
          .expect(201)
          .then((r) => assert.equal(r.body.status, "CLOSED"));
        const before = await balance(customer);
        await as(client.post("/subscriptions"), customer)
          .set("Idempotency-Key", randomUUID())
          .send(payload)
          .expect(409);
        assert.equal(await balance(customer), before);
      },
    );
    await t.test(
      "mixed sale and rental rolls back as one transaction",
      async () => {
        const customer = await account(),
          p = await product("Mixed sale", "3.25", 1);
        await fund(customer, "20");
        const child = await as(client.post("/me/children"), customer)
          .send({ nickname: "Child", birthMonth: "2024-01-01" })
          .expect(201);
        const model = await as(client.post("/admin/rentals/models"))
          .send({ name: "Mixed rental" })
          .expect(201);
        await as(client.post("/admin/rentals/units"))
          .send({
            garmentModelId: model.body.id,
            sizeId,
            assetCode: randomUUID(),
          })
          .expect(201);
        const option = await as(client.post("/admin/rentals/options"))
          .send({
            garmentModelId: model.body.id,
            months: 1,
            pricePoints: "5.5",
          })
          .expect(201);
        const payload = {
          pickupLocationId: pickupId,
          items: [{ productId: p.id, variantId: p.variant, quantity: 1 }],
          rentals: [
            { priceOptionId: option.body.id, sizeId, childId: child.body.id },
          ],
          expectedTotalPoints: "8.75",
        };
        await as(client.post("/checkout"), customer)
          .set("Idempotency-Key", randomUUID())
          .send({ ...payload, expectedTotalPoints: "1" })
          .expect(409);
        assert.equal(await balance(customer), "20");
        assert.equal(await stock(p.variant), 1);
        const key = randomUUID(),
          send = () =>
            as(client.post("/checkout"), customer)
              .set("Idempotency-Key", key)
              .send(payload);
        const [a, b] = await Promise.all([
          send().expect(201),
          send().expect(201),
        ]);
        assert.equal(a.body.id, b.body.id);
        assert.equal(a.body.results.length, 2);
        assert.equal(await balance(customer), "11.25");
      },
    );
    await t.test(
      "account recovery, profile, cart and atomic checkout",
      async () => {
        const customer = await account(),
          item = await product("Mixed cart fixture", "7.25", 3);
        await fund(customer, "50");
        await as(client.patch("/api/v1/me"), customer)
          .send({ name: "Updated parent", theme: "dark" })
          .expect(200)
          .then((r) => assert.equal(r.body.theme, "dark"));
        await as(client.put("/favorites/" + item.id), customer).expect(200);
        await as(client.get("/favorites"), customer)
          .expect(200)
          .then((r) => assert.equal(r.body.length, 1));
        await as(client.delete("/favorites/" + item.id), other).expect(204);
        const mergeKey = randomUUID(),
          line = {
            kind: "sale",
            productId: item.id,
            variantId: item.variant,
            quantity: 2,
          };
        const merge = () =>
          as(client.post("/cart/merge"), customer)
            .set("Idempotency-Key", mergeKey)
            .send({ lines: [line] });
        await merge().expect(201);
        await merge().expect(201);
        await as(client.get("/cart"), customer)
          .expect(200)
          .then((r) => assert.equal(r.body.totalPoints, "14.5"));
        const checkoutKey = randomUUID(),
          checkout = () =>
            as(client.post("/checkout"), customer)
              .set("Idempotency-Key", checkoutKey)
              .send({
                useCart: true,
                pickupLocationId: pickupId,
                expectedTotalPoints: "14.5",
              });
        const [a, b] = await Promise.all([
          checkout().expect(201),
          checkout().expect(201),
        ]);
        assert.equal(a.body.id, b.body.id);
        assert.equal(await balance(customer), "35.5");
        await as(client.get("/checkouts/" + a.body.id), other).expect(404);
        await as(client.get("/cart"), customer)
          .expect(200)
          .then((r) => assert.equal(r.body.lines.length, 0));
        await as(client.put("/cart/lines"), customer)
          .send({ ...line, quantity: 1 })
          .expect(200);
        await as(client.post("/checkout"), customer)
          .set("Idempotency-Key", randomUUID())
          .send({
            useCart: true,
            pickupLocationId: pickupId,
            expectedTotalPoints: "1",
          })
          .expect(409);
        assert.equal(await balance(customer), "35.5");
        assert.equal(await stock(item.variant), 1);
        const reset = await client
          .post("/api/v1/auth/password-reset/request")
          .send({ email: customer.email })
          .expect(201);
        const code = deliveries.at(-1)[2];
        await client
          .post("/api/v1/auth/password-reset/complete")
          .send({
            challengeId: reset.body.challengeId,
            code: "000000",
            newPassword: "NewPassword!123",
          })
          .expect(401);
        await client
          .post("/api/v1/auth/password-reset/complete")
          .send({
            challengeId: reset.body.challengeId,
            code,
            newPassword: "NewPassword!123",
          })
          .expect(200);
        await as(client.get("/wallet"), customer).expect(401);
        const login = await client
          .post("/api/v1/auth/login/email")
          .send({ email: customer.email, password: "NewPassword!123" })
          .expect(200);
        assert.ok(login.body.accessToken);
        assert.equal(login.body.challengeId, undefined);
      },
    );
    await t.test(
      "identity changes, children and contact links enforce ownership",
      async () => {
        const customer = await account(),
          email = randomUUID() + "@example.com";
        const child = await as(client.post("/me/children"), customer)
          .send({ nickname: "Child", birthMonth: "2024-01-01" })
          .expect(201);
        await as(client.patch("/me/children/" + child.body.id), other)
          .send({ nickname: "Other" })
          .expect(404);
        await as(client.patch("/me/children/" + child.body.id), customer)
          .send({ nickname: "Updated", heightCm: 95 })
          .expect(200)
          .then((r) => assert.equal(r.body.heightCm, 95));
        await as(
          client.delete("/me/children/" + child.body.id),
          customer,
        ).expect(204);
        await as(client.get("/me/children"), customer)
          .expect(200)
          .then((r) => assert.equal(r.body.length, 0));
        await as(client.post("/admin/contact-links"), buyer)
          .send({ platform: "WEBSITE", url: "https://example.com" })
          .expect(403);
        await as(client.post("/admin/contact-links"))
          .send({ platform: "WEBSITE", url: "javascript:alert(1)" })
          .expect(400);
        const link = await as(client.post("/admin/contact-links"))
          .send({ platform: "WEBSITE", url: "https://example.com" })
          .expect(201);
        await client
          .get("/contact-links")
          .expect(200)
          .then((r) => assert.ok(r.body.some((x) => x.id === link.body.id)));
        await as(client.delete("/admin/contact-links/" + link.body.id)).expect(
          204,
        );
        await client
          .get("/contact-links")
          .expect(200)
          .then((r) => assert.ok(!r.body.some((x) => x.id === link.body.id)));
        await as(client.post("/api/v1/auth/email-change/request"), customer)
          .send({ currentPassword: "wrong", email })
          .expect(401);
        const change = await as(
          client.post("/api/v1/auth/email-change/request"),
          customer,
        )
          .send({ currentPassword: "Example!1234", email })
          .expect(201);
        const code = deliveries.at(-1)[2];
        await as(client.post("/api/v1/auth/email-change/complete"), other)
          .send({ challengeId: change.body.challengeId, code })
          .expect(401);
        await as(client.post("/api/v1/auth/email-change/complete"), customer)
          .send({ challengeId: change.body.challengeId, code })
          .expect(200);
        await as(client.get("/wallet"), customer).expect(401);
        const login = await client
          .post("/api/v1/auth/login/email")
          .send({ email, password: "Example!1234" })
          .expect(200);
        assert.ok(login.body.accessToken);
        assert.equal(login.body.user.email, email);
      },
    );
    await t.test(
      "dashboard tasks are derived and notification reads are isolated per account",
      async () => {
        await as(client.get("/admin/overview"))
          .query({ days: 7 })
          .expect(200)
          .then((r) => {
            assert.equal(r.body.daysData.length, 7);
            assert.equal(typeof r.body.points, "string");
          });
        await as(client.get("/admin/overview")).query({ days: 8 }).expect(400);
        const tasks = await as(client.get("/admin/tasks"))
          .query({ completed: "false" })
          .expect(200);
        assert.ok(tasks.body.every((t) => t.completed === false));
        const before = await as(client.get("/admin/notifications")).expect(200);
        assert.ok(before.body.rows.length);
        const id = before.body.rows[0].id;
        await as(client.post("/admin/notifications/read"))
          .send({ ids: [id] })
          .expect(204);
        await as(client.post("/admin/notifications/read"))
          .send({ ids: [id] })
          .expect(204);
        const after = await as(client.get("/admin/notifications"))
          .query({ read: "true" })
          .expect(200);
        assert.ok(after.body.rows.some((r) => r.id === id && r.read));
        assert.equal(after.body.unreadCount, before.body.unreadCount - 1);
        const secondAdmin = await account(true);
        await as(client.get("/admin/notifications"), secondAdmin)
          .query({ read: "true" })
          .expect(200)
          .then((r) => assert.equal(r.body.rows.length, 0));
        await as(client.post("/admin/notifications/read"))
          .send({ ids: ["order:" + randomUUID()] })
          .expect(404);
        const suspended = await account();
        await as(client.delete("/admin/users/" + suspended.id)).expect(204);
        await as(client.get("/wallet"), suspended).expect(401);
      },
    );
    await t.test(
      "replacing a product image commits a cleanup job and deletes the obsolete file",
      async () => {
        const p = await product("Cleanup fixture");
        const [old] = await db.query(
          "SELECT storage_key FROM product_images WHERE product_id=$1",
          [p.id],
        );
        const response = await as(client.patch("/admin/products/" + p.id))
          .field("retainedImages", "[]")
          .attach("newImages", png, {
            filename: "replacement.png",
            contentType: "image/png",
          })
          .expect(200);
        for (const key of response.body.images) files.add(key);
        const [job] = await db.query(
          "SELECT status FROM storage_cleanup_jobs WHERE storage_key=$1",
          [old.storage_key],
        );
        assert.ok(job);
        await app.get(StorageCleanupWorker).poll();
        const [completed] = await db.query(
          "SELECT status FROM storage_cleanup_jobs WHERE storage_key=$1",
          [old.storage_key],
        );
        assert.equal(completed.status, "completed");
        await assert.rejects(
          readFile(
            resolve(process.env.STORAGE_ROOT ?? "uploads", old.storage_key),
          ),
          { code: "ENOENT" },
        );
        await client.get("/media/" + response.body.images[0]).expect(200);
      },
    );
    if (process.env.PERFORMANCE_EXPORT_PATH) {
      const { benchmark } = await import("../scripts/benchmark.mjs");
      await db.query(
        `WITH fixtures AS (
          INSERT INTO products(name,status,seller_id)
          SELECT 'Benchmark garment ' || n,'ACTIVE',$1 FROM generate_series(1,5000) n
          RETURNING id
        )
        INSERT INTO product_variants(sku,available_qty,product_id,size_id,price_points)
        SELECT 'BENCH-' || id,5,id,$2,12.5 FROM fixtures`,
        [admin.id, sizeId],
      );
      await db.query("ANALYZE products");
      await db.query("ANALYZE product_variants");
      await app.listen(0, "127.0.0.1");
      const result = await benchmark(
        "http://127.0.0.1:" + app.getHttpServer().address().port,
        { requests: 240, concurrency: 12 },
      );
      const [{ products }] = await db.query(
        "SELECT count(*)::int AS products FROM products WHERE status='ACTIVE' AND \"deletedAt\" IS NULL",
      );
      result.fixtureProducts = products;
      result.environment = `Node ${process.version}, PostgreSQL 17, disposable local catalogue, warm application`;
      assert.equal(result.failures, 0);
      await writeFile(
        process.env.PERFORMANCE_EXPORT_PATH,
        JSON.stringify(result, null, 2) + "\n",
      );
    }
  } finally {
    await app.close();
    const storageRoot = process.env.STORAGE_ROOT ?? "uploads";
    const uploadRoot = resolve(storageRoot) + sep;
    for (const key of files) {
      const file = resolve(storageRoot, key);
      assert.ok(file.startsWith(uploadRoot));
      await unlink(file).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
    }
  }
});
