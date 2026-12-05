# Verification and reproducibility

## Submission verification

Local build, lint and dependency checks passed. PostgreSQL 17 checks cover 16 migrations, 6 authentication cases, 20 API workflows, one E2E smoke test and one cleanup worker integration test. The contact form test uses simulated Gmail delivery to check the fixed inbox, Reply-To, validation, throttling and failure handling. The media tests cover uploads, public display and cleanup after replacement. All 40 unit tests passed. Authentication tests cover one-time worker role activation, password-only sign-in after verification, password change without OTP, and recovery with OTP.

The application generates 163 OpenAPI operations. The API suite checks operation IDs, schema references, selected money fields, the error envelope and anonymous and member access to admin GET routes. The schema and ERD were verified against the migrated temporary database.

## Local checks

Use `npm ci`, `npm run lint`, `npm run build`, `npm test`. Unit tests cover exact decimal arithmetic, guards, provider failure behaviour and the private S3 storage adapter. Database tests require PostgreSQL 17 with the migrations applied and a disposable AUTH_TEST_DATABASE_URL.

```sh
export AUTH_TEST_DATABASE_URL=postgresql://test:test@localhost:5432/loobies_test
export DATABASE_URL=$AUTH_TEST_DATABASE_URL
export NODE_ENV=test
export JWT_ACCESS_SECRET=integration-only-secret-at-least-32-characters
export OTP_EMAIL_DRIVER=logger OTP_WHATSAPP_DRIVER=logger
export STORAGE_DRIVER=local STORAGE_ROOT=.temp/test-uploads
npm run build
node --test test/production-startup.integration.mjs
node test/check-migrations.mjs
node --test test/auth.integration.mjs
npm run test:e2e
OPENAPI_VERIFY=1 node --test test/api.integration.mjs
node --test test/storage-cleanup.integration.mjs
```

`check-migrations` requires an empty UTF-8 database. It applies the schema, round-trips the nine latest migrations, preserves BIGINT 9007199254740993 exactly on NUMERIC conversion, and proves a downgrade cannot round away a fractional wallet balance. Migration files already applied are not edited.

The API suite tests real SQL transactions and multiple accounts: malformed inputs/roles/ownership; email-only registration; admin grant/revocation; private receipts and duplicate reference rejection; separate inspection/reward/publication; rollback insufficient funds; idempotent and last-stock concurrent purchase; exact bundle discounts/expiry; shared physical sale/rental stock; monthly rental snapshots/keep/return care; subscription reservations/manual renewal/same-visit exchange rollback/keep once; per-admin notification reads. GET admin routes are enumerated from Swagger and checked for 401/403.

Integration tests simulate OTP delivery and S3 responses. The separate Gmail SMTP smoke test reached the inbox locally. Verify the deployed provider settings and receipt from the host. See [provider verification](delivery/provider-status.md).

The production startup check uses an empty disposable database. It boots the regular production entry point, verifies schema-dependent endpoints, and restarts through the direct Node entry point to confirm that migrations are skipped on the second boot.

The storefront integration test exercises sale-only, rental-only and combined cards, active duration options, stock and price filters, account-owned rental favourites and checkout from a rental cart.

Set `OPENAPI_EXPORT_PATH=docs/openapi/swagger.json` and `SCHEMA_EXPORT_DIR=docs/database` while running API integration to regenerate the contract and schema artifacts. Unset `OPENAPI_VERIFY` for regeneration. On a disposable database, `PERFORMANCE_EXPORT_PATH` also adds catalogue fixtures and records latency.

## CI and release

GitHub CI runs the dependency audit, lint, build and unit tests, then verifies migrations, auth, API, OpenAPI, E2E and the cleanup worker with PostgreSQL. The final job builds the Docker image. The manual Render workflow reuses these checks, migrates through a direct connection and checks the deployed commit and health endpoints.

The [GitHub Actions page](https://github.com/mohammdallou-lab/loobies-backend/actions) shows the status of runs for each commit. Deployment checks include OTP receipt, WhatsApp reconnection after restart and authorization for private receipts.
