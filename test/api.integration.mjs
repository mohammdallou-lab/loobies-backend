import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { unlink, writeFile, mkdir } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { DataSource } from "typeorm";
if (!process.env.AUTH_TEST_DATABASE_URL)
  throw new Error(
    "AUTH_TEST_DATABASE_URL must point to a disposable migrated PostgreSQL database",
  );
process.env.DATABASE_URL = process.env.AUTH_TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET =
  "api-integration-only-secret-at-least-32-characters";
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
  let sizeId, pickupId;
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
        const schema = buildOpenApiDocument(app);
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
        await client.get("/admin/settings").expect(401);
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
        await as(client.get("/admin/delivery-workers")).expect(404);
      },
    );
    await t.test(
      "administrator access requires verified registration and deactivation revokes every session",
      async () => {
        const candidate = await account();
        await as(client.post("/admin/users/admins"))
          .send({ email: candidate.email })
          .expect(409);
        const challenge = await app
          .get(OtpService)
          .request(candidate.id, "email");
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
          .then((r) => assert.equal(r.body.phoneNumber, null));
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
          .then((r) => assert.equal(r.body.email, null));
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
      "sale receipt is administrator-only, rewards once and publishes separately",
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
        await as(client.post(`/admin/sale-requests/${id}/confirm-receipt`))
          .send({ finalPoints: "15.55" })
          .expect(409);
        await as(client.put(`/me/sale-requests/${id}/delivery`), other)
          .send({ method: "dropoff", information: "Loobies" })
          .expect(404);
        await as(client.put(`/me/sale-requests/${id}/delivery`), buyer)
          .send({ method: "pickup", information: "Home" })
          .expect(400);
        await as(client.put(`/me/sale-requests/${id}/delivery`), buyer)
          .send({ method: "dropoff", information: "Loobies pickup point" })
          .expect(200);
        await as(
          client.post(`/admin/sale-requests/${id}/confirm-receipt`),
          buyer,
        )
          .send({ finalPoints: "15.55" })
          .expect(403);
        await as(client.post(`/admin/sale-requests/${id}/confirm-receipt`))
          .send({ finalPoints: "50" })
          .expect(400);
        const receipts = await Promise.all(
          [1, 2].map(() =>
            as(client.post(`/admin/sale-requests/${id}/confirm-receipt`)).send({
              finalPoints: "15.55",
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
        await as(client.get("/me/sale-requests"), buyer).expect(200);
        await as(client.get("/admin/sale-requests"))
          .query({ page: 1, size: 1 })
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
        await as(client.patch("/admin/boxes/" + b.body.id))
          .send({ price: "0.000000000000000001", discount: 1 })
          .expect(200)
          .then((r) =>
            assert.equal(r.body.finalPrice, "0.00000000000000000099"),
          );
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
  } finally {
    await app.close();
    const uploadRoot = resolve("uploads") + sep;
    for (const key of files) {
      const file = resolve("uploads", key);
      assert.ok(file.startsWith(uploadRoot));
      await unlink(file).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
    }
  }
});
