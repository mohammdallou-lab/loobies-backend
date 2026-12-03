import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Test } from "@nestjs/testing";
import { ServiceUnavailableException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import request from "supertest";

if (!process.env.AUTH_TEST_DATABASE_URL) {
  throw new Error(
    "Set AUTH_TEST_DATABASE_URL to a disposable migrated PostgreSQL database.",
  );
}
process.env.DATABASE_URL = process.env.AUTH_TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "integration-only-jwt-secret-for-testing";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "90d";

const { AppModule } = await import("../dist/app.module.js");
const { configureApp } = await import("../dist/app.setup.js");
const { OtpDeliveryService } =
  await import("../dist/modules/auth/otp-delivery.service.js");
const { DataSource } = await import("typeorm");

async function application() {
  const deliveries = [];
  const fixture = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(OtpDeliveryService)
    .useValue({
      send: async (channel, destination, code) => {
        deliveries.push({ channel, destination, code });
      },
    })
    .compile();
  const app = fixture.createNestApplication();
  configureApp(app);
  await app.init();
  return {
    app,
    client: request(app.getHttpServer()),
    db: app.get(DataSource),
    deliveries,
  };
}

function account() {
  return {
    name: "Parent",
    email: randomUUID() + "@example.com",
    phoneNumber:
      "+9639" + String(Math.floor(Math.random() * 100000000)).padStart(8, "0"),
    password: "Example!1234",
  };
}

const root = "/api/v1/auth";

await test("only the two configured accounts become admins after valid email OTP", async () => {
  const accounts = Array.from({ length: 4 }, () => {
    const { name, email, password } = account();
    return { name, email, password };
  });
  const prior = process.env.FRONTEND_TEST_ADMIN_EMAILS;
  process.env.FRONTEND_TEST_ADMIN_EMAILS = accounts
    .slice(0, 2)
    .map((u) => u.email)
    .join(",");
  const { app, client, db, deliveries } = await application();
  try {
    for (const [index, user] of accounts.entries()) {
      const created = await client
        .post(root + "/register")
        .send(user)
        .expect(201);
      assert.equal(created.body.role, "USER");
      const body = created.body.verification;
      const { code } = deliveries.at(-1);
      if (index === 0) {
        await client
          .post(root + "/otp/verify")
          .send({
            challengeId: body.challengeId,
            code: code === "999999" ? "888888" : "999999",
          })
          .expect(401);
        const [stored] = await db.query("SELECT role FROM users WHERE id=$1", [
          created.body.id,
        ]);
        assert.equal(stored.role, "USER");
      }
      const verified = await client
        .post(root + "/otp/verify")
        .send({ challengeId: body.challengeId, code })
        .expect(200);
      assert.equal(verified.body.user.role, index < 2 ? "ADMIN" : "USER");
      const beforeLogin = deliveries.length;
      const signedIn = await client
        .post(root + "/login/email")
        .send({ email: user.email, password: user.password })
        .expect(200);
      assert.equal(signedIn.body.user.role, index < 2 ? "ADMIN" : "USER");
      assert.ok(signedIn.body.accessToken);
      assert.equal(signedIn.body.challengeId, undefined);
      assert.equal(deliveries.length, beforeLogin);
      await client
        .get("/admin/users")
        .set("Authorization", "Bearer " + signedIn.body.accessToken)
        .expect(index < 2 ? 200 : 403);
      const [{ count }] = await db.query(
        "SELECT count(*)::int AS count FROM admin_audit_events WHERE subject_id=$1 AND action='FRONTEND_TEST_ADMIN_GRANTED'",
        [created.body.id],
      );
      assert.equal(count, index < 2 ? 1 : 0);
    }
  } finally {
    await app.close();
    if (prior === undefined) delete process.env.FRONTEND_TEST_ADMIN_EMAILS;
    else process.env.FRONTEND_TEST_ADMIN_EMAILS = prior;
  }
});

await test("configured delivery worker gets the role once and signs in without repeated OTP", async () => {
  const { name, email, password } = account();
  const original = process.env.FRONTEND_TEST_DELIVERY_WORKER_EMAIL;
  process.env.FRONTEND_TEST_DELIVERY_WORKER_EMAIL = email;
  const { app, client, db, deliveries } = await application();
  try {
    const registration = await client
      .post(root + "/register")
      .send({ name, email, password })
      .expect(201);
    assert.equal(registration.body.role, "USER");
    const challengeId = registration.body.verification.challengeId;
    await client
      .post(root + "/otp/verify")
      .send({ challengeId, code: "000000" })
      .expect(401);
    const code = deliveries.at(-1).code;
    assert.equal(deliveries.length, 1);
    const initial = await client
      .post(root + "/otp/verify")
      .send({ challengeId, code })
      .expect(200);
    assert.equal(initial.body.user.role, "DELIVERY_WORKER");

    const signIn = (newPassword = password) =>
      client.post(root + "/login/email").send({ email, password: newPassword });
    const signedIn = await signIn().expect(200);
    assert.equal(signedIn.body.user.role, "DELIVERY_WORKER");
    assert.equal(signedIn.body.challengeId, undefined);
    const token = "Bearer " + signedIn.body.accessToken;
    await client.get("/delivery/tasks").set("Authorization", token).expect(200);
    await client.get("/admin/users").set("Authorization", token).expect(403);
    assert.equal(deliveries.length, 1);

    const changedPassword = "Changed!2026Strong";
    await client
      .post(root + "/password/change")
      .set("Authorization", token)
      .send({ currentPassword: password, newPassword: changedPassword })
      .expect(200);
    await signIn().expect(401);
    await signIn(changedPassword)
      .expect(200)
      .then(({ body }) => assert.ok(body.accessToken));
    assert.equal(deliveries.length, 1);

    const reset = await client
      .post(root + "/password-reset/request")
      .send({ email })
      .expect(201);
    assert.equal(deliveries.length, 2);
    await client
      .post(root + "/password-reset/complete")
      .send({
        challengeId: reset.body.challengeId,
        code: deliveries.at(-1).code,
        newPassword: "Recovered!2026Strong",
      })
      .expect(200);
    await signIn("Recovered!2026Strong")
      .expect(200)
      .then(({ body }) => {
        assert.equal(body.user.role, "DELIVERY_WORKER");
        assert.ok(body.accessToken);
        assert.equal(body.challengeId, undefined);
      });
    assert.equal(deliveries.length, 2);
    const [{ count }] = await db.query(
      "SELECT count(*)::int AS count FROM admin_audit_events WHERE subject_id=$1 AND action='FRONTEND_TEST_DELIVERY_WORKER_GRANTED'",
      [registration.body.id],
    );
    assert.equal(count, 1);
  } finally {
    await app.close();
    if (original === undefined)
      delete process.env.FRONTEND_TEST_DELIVERY_WORKER_EMAIL;
    else process.env.FRONTEND_TEST_DELIVERY_WORKER_EMAIL = original;
  }
});

await test("password then channel-bound OTP, JWT rotation and independent device sessions", async () => {
  const { app, client, db, deliveries } = await application();
  try {
    const user = account();
    await client.get("/").expect(200);
    await client.get("/api/v1/me").expect(401);
    await client
      .post(root + "/register")
      .send({ ...user, role: "ADMIN" })
      .expect(400);
    const registration = await client
      .post(root + "/register")
      .send(user)
      .expect(201);
    const wrongPassword = await client
      .post(root + "/login/email")
      .send({ email: user.email, password: "Wrong!1234" })
      .expect(401);
    const unknownAccount = await client
      .post(root + "/login/email")
      .send({ email: randomUUID() + "@example.com", password: "Wrong!1234" })
      .expect(401);
    assert.deepEqual(unknownAccount.body.message, wrongPassword.body.message);
    assert.equal(deliveries.length, 1);
    const [before] = await db.query(
      "SELECT count(*)::int AS count FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email=$1",
      [user.email],
    );
    assert.equal(before.count, 0);

    const emailLogin = { body: registration.body.verification };
    assert.equal(emailLogin.body.requiresOtp, true);
    assert.equal(emailLogin.body.channel, "email");
    assert.equal(emailLogin.body.accessToken, undefined);
    assert.equal(emailLogin.body.refreshToken, undefined);
    assert.equal(emailLogin.body.code, undefined);
    const emailDelivery = deliveries.at(-1);
    assert.equal(emailDelivery.channel, "email");
    assert.equal(emailDelivery.destination, user.email);
    const [challengeRow] = await db.query(
      "SELECT code_digest FROM otp_challenges WHERE id=$1",
      [emailLogin.body.challengeId],
    );
    assert.notEqual(challengeRow.code_digest, emailDelivery.code);
    const [stillBefore] = await db.query(
      "SELECT count(*)::int AS count FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email=$1",
      [user.email],
    );
    assert.equal(stillBefore.count, 0);
    const emailVerified = await client
      .post(root + "/otp/verify")
      .send({
        challengeId: emailLogin.body.challengeId,
        code: emailDelivery.code,
      })
      .expect(200);
    const deviceA = emailVerified.body;
    const jwt = new JwtService();
    const claimsA = jwt.decode(deviceA.accessToken);
    assert.equal(claimsA.exp - claimsA.iat, 900);
    assert.ok(
      new Date(deviceA.refreshExpiresAt).getTime() - Date.now() > 89 * 86400000,
    );
    assert.equal(deviceA.user.passwordHash, undefined);
    await client
      .post(root + "/otp/verify")
      .send({
        challengeId: emailLogin.body.challengeId,
        code: emailDelivery.code,
      })
      .expect(401);

    const phoneLogins = await Promise.all(
      [0, 1].map(() =>
        client
          .post(root + "/login/phone")
          .send({ phoneNumber: user.phoneNumber, password: user.password }),
      ),
    );
    assert.deepEqual(
      phoneLogins.map((r) => r.status).sort((a, b) => a - b),
      [200, 429],
    );
    const phoneChallenge = phoneLogins.find((r) => r.status === 200).body;
    assert.equal(phoneChallenge.channel, "whatsapp");
    const phoneDelivery = deliveries.at(-1);
    assert.equal(phoneDelivery.channel, "whatsapp");
    assert.equal(phoneDelivery.destination, user.phoneNumber);
    const verified = await Promise.all(
      [0, 1].map(() =>
        client.post(root + "/otp/verify").send({
          challengeId: phoneChallenge.challengeId,
          code: phoneDelivery.code,
        }),
      ),
    );
    assert.deepEqual(
      verified.map((r) => r.status).sort((a, b) => a - b),
      [200, 401],
    );
    const deviceB = verified.find((r) => r.status === 200).body;
    const claimsB = jwt.decode(deviceB.accessToken);
    assert.notEqual(claimsA.sid, claimsB.sid);
    assert.equal(deviceA.user.id, deviceB.user.id);
    const beforePhoneLogin = deliveries.length;
    await client
      .post(root + "/login/phone")
      .send({ phoneNumber: user.phoneNumber, password: user.password })
      .expect(200)
      .then(({ body }) => assert.equal(body.user.id, deviceB.user.id));
    assert.equal(deliveries.length, beforePhoneLogin);
    const [wallet] = await db.query(
      "SELECT balance_points FROM wallets WHERE user_id=$1",
      [deviceA.user.id],
    );
    assert.equal(wallet.balance_points, "0");
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + deviceA.accessToken)
      .expect(200);
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + deviceB.accessToken)
      .expect(200);
    await client
      .get("/admin/products")
      .set("Authorization", "Bearer " + deviceA.accessToken)
      .expect(403);
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + deviceA.refreshToken)
      .expect(401);
    const expiredAccess = jwt.sign(
      { sub: deviceA.user.id, sid: claimsA.sid, type: "access" },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        algorithm: "HS256",
        issuer: "loobies",
        audience: "loobies-api",
        expiresIn: -1,
      },
    );
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + expiredAccess)
      .expect(401);
    const refreshed = await Promise.all(
      [0, 1].map(() =>
        client
          .post(root + "/refresh")
          .send({ refreshToken: deviceA.refreshToken }),
      ),
    );
    assert.deepEqual(
      refreshed.map((r) => r.status).sort((a, b) => a - b),
      [200, 401],
    );
    const rotated = refreshed.find((r) => r.status === 200).body;
    assert.notEqual(rotated.refreshToken, deviceA.refreshToken);
    assert.equal(rotated.refreshExpiresAt, deviceA.refreshExpiresAt);
    await client
      .post(root + "/refresh")
      .send({ refreshToken: deviceA.refreshToken })
      .expect(401);
    await client
      .post(root + "/logout")
      .set("Authorization", "Bearer " + rotated.accessToken)
      .expect(204);
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + rotated.accessToken)
      .expect(401);
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + deviceB.accessToken)
      .expect(200);
    await client
      .post(root + "/refresh")
      .send({ refreshToken: deviceB.refreshToken })
      .expect(200);
    await db.query("UPDATE users SET role=$1 WHERE id=$2", [
      "ADMIN",
      deviceB.user.id,
    ]);
    const catalogPrefix = "Catalog image regression " + randomUUID();
    const fixtureProducts = await db.query(
      "INSERT INTO products (name, seller_id) VALUES ($1,$3),($2,$3) RETURNING id",
      [catalogPrefix + " A", catalogPrefix + " B", deviceB.user.id],
    );
    for (const product of fixtureProducts) {
      await db.query(
        "INSERT INTO product_images (storage_key,sort_order,product_id) VALUES ($1,1,$3),($2,0,$3)",
        [
          `products/${product.id}-second.png`,
          `products/${product.id}-first.png`,
          product.id,
        ],
      );
    }
    const observedProductIds = new Set();
    for (const page of [1, 2]) {
      const catalog = await client
        .get("/admin/products")
        .query({ q: catalogPrefix, page, size: 1 })
        .set("Authorization", "Bearer " + deviceB.accessToken)
        .expect(200);
      assert.equal(catalog.body.total, 2);
      assert.equal(catalog.body.rows.length, 1);
      const product = catalog.body.rows[0];
      observedProductIds.add(product.id);
      assert.deepEqual(product.images, [
        `products/${product.id}-first.png`,
        `products/${product.id}-second.png`,
      ]);
    }
    assert.equal(observedProductIds.size, 2);
    await client
      .get("/admin/products")
      .set("Authorization", "Bearer " + deviceB.accessToken)
      .expect(200);
    await db.query("UPDATE users SET status=$1 WHERE id=$2", [
      "SUSPENDED",
      deviceB.user.id,
    ]);
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + deviceB.accessToken)
      .expect(401);
    await db.query("UPDATE users SET status=$1 WHERE id=$2", [
      "ACTIVE",
      deviceB.user.id,
    ]);
    await db.query(
      "UPDATE sessions SET expires_at=now()-interval '1 second' WHERE id=$1",
      [claimsB.sid],
    );
    await client
      .get("/api/v1/me")
      .set("Authorization", "Bearer " + deviceB.accessToken)
      .expect(401);
  } finally {
    await app.close();
  }
});

await test("password attempts are limited per source IP before OTP delivery", async () => {
  const { app, client, deliveries } = await application();
  try {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await client
        .post(root + "/login/email")
        .set("X-Forwarded-For", "192.0.2." + (attempt + 1))
        .send({ email: randomUUID() + "@example.com", password: "Wrong!1234" })
        .expect(401);
    }
    const limited = await client
      .post(root + "/login/email")
      .set("X-Forwarded-For", "192.0.2.100")
      .send({ email: randomUUID() + "@example.com", password: "Wrong!1234" })
      .expect(429);
    assert.ok(Number(limited.headers["retry-after"]) > 0);
    assert.equal(deliveries.length, 0);
  } finally {
    await app.close();
  }
});

await test("OTP retries persist, resend invalidates older code and expiry limits are enforced", async () => {
  const { app, client, db, deliveries } = await application();
  try {
    const user = account();
    const registration = await client
      .post(root + "/register")
      .send(user)
      .expect(201);
    const login = () =>
      client
        .post(root + "/login/email")
        .send({ email: user.email, password: user.password });
    const age = (id) =>
      db.query(
        "UPDATE otp_challenges SET created_at=now()-interval '61 seconds' WHERE id=$1",
        [id],
      );
    const first = { body: registration.body.verification };
    await client
      .post(root + "/otp/verify")
      .send({ challengeId: first.body.challengeId, code: "000000" })
      .expect(401);
    const [guess] = await db.query(
      "SELECT attempt_count FROM otp_challenges WHERE id=$1",
      [first.body.challengeId],
    );
    assert.equal(guess.attempt_count, 1);
    await client
      .post(root + "/otp/resend")
      .send({ challengeId: first.body.challengeId })
      .expect(429);
    await age(first.body.challengeId);
    const oldCode = deliveries.at(-1).code;
    const resent = await client
      .post(root + "/otp/resend")
      .send({ challengeId: first.body.challengeId })
      .expect(201);
    await client
      .post(root + "/otp/verify")
      .send({ challengeId: first.body.challengeId, code: oldCode })
      .expect(401);
    const correctCode = deliveries.at(-1).code;
    for (let i = 0; i < 5; i += 1) {
      await client
        .post(root + "/otp/verify")
        .send({ challengeId: resent.body.challengeId, code: "000000" })
        .expect(401);
    }
    await client
      .post(root + "/otp/verify")
      .send({ challengeId: resent.body.challengeId, code: correctCode })
      .expect(401);
    const [exhausted] = await db.query(
      "SELECT attempt_count, consumed_at FROM otp_challenges WHERE id=$1",
      [resent.body.challengeId],
    );
    assert.equal(exhausted.attempt_count, 5);
    assert.ok(exhausted.consumed_at);
    await age(resent.body.challengeId);
    const expired = await login().expect(200);
    await db.query(
      "UPDATE otp_challenges SET expires_at=now()-interval '1 second' WHERE id=$1",
      [expired.body.challengeId],
    );
    await client
      .post(root + "/otp/verify")
      .send({
        challengeId: expired.body.challengeId,
        code: deliveries.at(-1).code,
      })
      .expect(401);
    await age(expired.body.challengeId);
    const suspended = await login().expect(200);
    const [owner] = await db.query("SELECT id FROM users WHERE email=$1", [
      user.email,
    ]);
    await db.query("UPDATE users SET status=$1 WHERE id=$2", [
      "SUSPENDED",
      owner.id,
    ]);
    await client
      .post(root + "/otp/verify")
      .send({
        challengeId: suspended.body.challengeId,
        code: deliveries.at(-1).code,
      })
      .expect(401);
    await db.query("UPDATE users SET status=$1 WHERE id=$2", [
      "ACTIVE",
      owner.id,
    ]);
    await age(suspended.body.challengeId);
    const last = await login().expect(200);
    await age(last.body.challengeId);
    await login().expect(429);
    await client
      .post(root + "/otp/verify")
      .send({ challengeId: randomUUID(), code: "123456" })
      .expect(401);
  } finally {
    await app.close();
  }
});

await test("failed delivery invalidates the OTP and never establishes a session", async () => {
  const fixture = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(OtpDeliveryService)
    .useValue({
      send: async () => {
        throw new ServiceUnavailableException("Provider unavailable");
      },
    })
    .compile();
  const app = fixture.createNestApplication();
  configureApp(app);
  await app.init();
  try {
    const user = account();
    const client = request(app.getHttpServer());
    const db = app.get(DataSource);
    await client
      .post(root + "/register")
      .send(user)
      .expect(201)
      .then(({ body }) => assert.equal(body.verification, null));
    await db.query(
      "UPDATE otp_challenges SET created_at=now()-interval '61 seconds' WHERE destination=$1",
      [user.email],
    );
    await client
      .post(root + "/login/email")
      .send({ email: user.email, password: user.password })
      .expect(503);
    const [challenge] = await db.query(
      "SELECT consumed_at FROM otp_challenges WHERE destination=$1",
      [user.email],
    );
    assert.ok(challenge.consumed_at);
    const [sessions] = await db.query(
      "SELECT count(*)::int AS count FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email=$1",
      [user.email],
    );
    assert.equal(sessions.count, 0);
  } finally {
    await app.close();
  }
});
