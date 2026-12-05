import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

export async function checkDeployment({
  base,
  commit,
  swaggerVersion,
  origin,
}) {
  const url = new URL(base);
  assert.equal(url.protocol, "https:", "Use the public HTTPS API URL");
  assert.ok(
    !url.username && !url.password,
    "Do not put credentials in API_BASE_URL",
  );
  async function get(path, { method = "GET", headers, expectedStatus } = {}) {
    const response = await fetch(new URL(path, url), {
      method,
      headers,
      signal: AbortSignal.timeout(20000),
    });
    const outcome = `${method} ${path}: HTTP ${response.status}`;
    if (expectedStatus === undefined) assert.ok(response.ok, outcome);
    else
      assert.equal(
        response.status,
        expectedStatus,
        `${outcome}, expected ${expectedStatus}`,
      );
    return response;
  }

  const live = await (await get("/health/live")).json();
  assert.equal(live.status, "ok", "The API is not live");
  const ready = await (await get("/health")).json();
  assert.equal(ready.database, "up", "The API is not connected to PostgreSQL");
  const version = await (await get("/version")).json();
  if (commit)
    assert.equal(
      version.commit,
      commit,
      "The deployed commit differs from the release",
    );
  const swagger = await (await get("/api/docs-json")).json();
  console.log(
    `API ${version.version}, commit ${version.commit}, Swagger ${swagger.info.version}`,
  );
  if (swaggerVersion) {
    assert.equal(
      swagger.info.version,
      swaggerVersion,
      "The public Swagger contract differs from the release",
    );
  }
  assert.ok(
    swagger.paths["/api/v1/auth/login/email"]?.post,
    "Login route missing from OpenAPI",
  );
  const protectedRoutes = [
    "/api/v1/me",
    "/point-topups/options",
    "/notifications",
    "/notifications/unread-count",
    "/admin/notifications",
    "/delivery/tasks",
    "/favorites/rentals",
  ];
  for (const path of ["/catalog", ...protectedRoutes])
    assert.ok(
      swagger.paths[path]?.get,
      `GET ${path} missing from deployed OpenAPI`,
    );

  const coverRoutes = [
    "/admin/rentals/models/{id}/image",
    "/admin/boxes/{id}/image",
  ];
  for (const path of [...coverRoutes, "/admin/settings/points/sham-cash-qr"]) {
    const upload =
      swagger.paths[path]?.put?.requestBody?.content?.["multipart/form-data"]
        ?.schema;
    assert.equal(
      upload?.properties?.image?.format,
      "binary",
      `Missing image upload for PUT ${path}`,
    );
  }
  for (const path of coverRoutes) {
    assert.ok(
      swagger.paths[path]?.get,
      `GET ${path} missing from deployed OpenAPI`,
    );
    protectedRoutes.push(path.replace("{id}", randomUUID()));
  }

  const contact = swagger.paths["/contact"]?.post;
  assert.deepEqual(contact?.security, [], "Contact form must be public");
  assert.ok(
    contact.responses["200"],
    "Contact success response missing from OpenAPI",
  );
  const profile =
    swagger.paths["/api/v1/me"].get.responses["200"]?.content?.[
      "application/json"
    ]?.schema;
  const profileName = profile?.$ref?.split("/").at(-1);
  assert.equal(
    swagger.components?.schemas?.[profileName]?.properties?.isSeller?.type,
    "boolean",
    "Profile isSeller missing from OpenAPI",
  );

  const [unifiedCatalog, sizesResponse] = await Promise.all([
    get("/catalog?mode=rental&size=1"),
    get("/sizes"),
    ...protectedRoutes.map((path) => get(path, { expectedStatus: 401 })),
  ]);
  assert.ok(
    Array.isArray(await sizesResponse.json()),
    "Invalid public sizes response",
  );
  const rentals = await unifiedCatalog.json();
  assert.ok(Array.isArray(rentals.rows), "Invalid unified catalog response");
  assert.ok(
    rentals.rows.every((row) => row.isForRent === true),
    "Rental catalog returned a row without an eligible rental offer",
  );
  const catalogResponse = await get("/products?size=1", {
    headers: origin ? { Origin: origin } : undefined,
  });
  const products = await catalogResponse.json();
  assert.ok(Array.isArray(products.rows), "Invalid product list response");

  if (origin) {
    const preflight = await get("/checkout", {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers":
          "authorization,content-type,idempotency-key",
      },
    });
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      origin,
      "CORS preflight must return the configured frontend origin",
    );
    const headers = (
      preflight.headers.get("access-control-allow-headers") ?? ""
    )
      .toLowerCase()
      .split(/\s*,\s*/);
    for (const name of ["authorization", "content-type", "idempotency-key"]) {
      assert.ok(headers.includes(name), `Missing CORS header: ${name}`);
    }
    assert.equal(
      catalogResponse.headers.get("access-control-allow-origin"),
      origin,
      "Catalog responses must return the configured frontend origin",
    );
    assert.match(
      catalogResponse.headers.get("access-control-expose-headers") ?? "",
      /\bx-request-id\b/i,
      "Frontend cannot read the request ID from catalog responses",
    );
  }
  console.log("Deployment smoke checks passed.");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await checkDeployment({
    base: process.env.API_BASE_URL,
    commit: process.env.DEPLOY_COMMIT,
    swaggerVersion: process.env.SWAGGER_VERSION,
    origin: process.env.FRONTEND_ORIGIN,
  });
}
