> Latest local run: ten migrations, four Auth integration cases, thirteen API scenarios, one E2E, and 35 unit tests passed. Identity-change ownership/session revocation, children, contact links and subscription box curation were added to the integration suite. The historical counts below refer to the prior run.

# Verification and reproducibility

## Observed run on 2026-12-02

Build and lint passed. Unit tests: 35 passed in 6 files. PostgreSQL integration: 4 Auth cases, 10 API workflow subtests (11 including their wrapper) and 1 E2E case passed. Nine migrations applied; downgrade/reapply and exact-value protection passed. Test clusters were stopped and removed.

OpenAPI: 83 paths, 104 operations, 92 schemas, all schema references resolved and monetary fields checked for string types. Generated database metadata covers 45 tables. Render Blueprints both validated against its official JSON Schema; both GitHub workflow YAMLs parsed. Dockerfile static BuildKit check passed with no warnings; the full image was not built here.

This records the local run, not a remote CI execution or production acceptance.

## Local checks

Use `npm ci`, `npm run lint`, `npm run build`, `npm test`. Unit tests cover exact decimal arithmetic, guards, provider failure behaviour and the private S3 storage adapter. Database tests require PostgreSQL 17 with the migrations applied and a disposable AUTH_TEST_DATABASE_URL.

```sh
export AUTH_TEST_DATABASE_URL=postgresql://test:test@localhost:5432/loobies_test
export DATABASE_URL=$AUTH_TEST_DATABASE_URL
export NODE_ENV=test
export JWT_ACCESS_SECRET=integration-only-secret-at-least-32-characters
npm run build
node test/check-migrations.mjs
node --test test/auth.integration.mjs
npm run test:e2e
node --test test/api.integration.mjs
```

`check-migrations` requires an empty database. It applies the schema, round-trips the two latest migrations, preserves BIGINT 9007199254740993 exactly on NUMERIC conversion, and proves a downgrade cannot round away a fractional wallet balance. Migration files already applied are not edited.

The API suite tests real SQL transactions and multiple accounts: malformed inputs/roles/ownership; email-only registration; admin grant/revocation; private receipts and duplicate reference rejection; separate inspection/reward/publication; rollback insufficient funds; idempotent and last-stock concurrent purchase; exact bundle discounts/expiry; shared physical sale/rental stock; monthly rental snapshots/keep/return care; subscription reservations/manual renewal/same-visit exchange rollback/keep once; per-admin notification reads. GET admin routes are enumerated from Swagger and checked for 401/403.

External OTP delivery is mocked in integration tests. These tests do not establish Brevo activation or live WhatsApp delivery. The separate real Brevo smoke test returned an account-activation blocker; see provider-status. The S3 transport test uses signed HTTP requests against a fake provider response, not a real Neon bucket.

Optional exports while running API integration: OPENAPI_EXPORT_PATH, SCHEMA_EXPORT_DIR, PERFORMANCE_EXPORT_PATH. They produce frontend OpenAPI, SQL schema metadata and a local benchmark. Test-created files are removed by their owning fixtures.

## CI and release

GitHub CI executes lint/build/unit first, then a PostgreSQL service job for migration/auth/API/e2e checks. No quality gate uses continue-on-error or auto-fix. Deploy workflow is manual from main/dev after checks, uses the exact tested commit, runs migrations through a direct connection, then polls Render and checks health/version/products.

Local successful checks do not imply GitHub Actions ran. No deployed URL, CI run URL or human acceptance is invented. Run live smoke tests after provider setup and frontend integration, including re-pair/restart recovery for WhatsApp and receipt access from another account.
