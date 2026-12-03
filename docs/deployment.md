# Cloud deployment runbook — 2026-12-02

## Update an existing host

Share the [existing-host deployment handoff](hosting-handoff.md) with the person who operates the service.

On the current host, identify the service, its release command and the database backup/restore procedure. Reuse its private environment and durable storage. Back up PostgreSQL before the release. Prepare the selected `dev` commit with `npm ci` and `npm run build`, then run `npm run migration:run:prod` once using the host's direct `MIGRATION_DATABASE_URL`. Start the same build with `APP_COMMIT` set to the full Git SHA. Docker builds can pass `--build-arg APP_COMMIT=<full-SHA>`.

After the restart, run `npm run check:deployment` with `API_BASE_URL`, the expected `DEPLOY_COMMIT` and `SWAGGER_VERSION=0.3.1`. Set `FRONTEND_ORIGIN` to also check the browser preflight for checkout. The check reads public health, version, OpenAPI and catalogue endpoints. Verify email and WhatsApp separately using test accounts on the host.

## Chosen topology and free-plan limits

The owner requires **no locally running service**, no card, no paid plan, and GitHub as repository host.

| Service | Role | What to verify |
| --- | --- | --- |
| Render Free / loobies-api | NestJS HTTP API | First request may cold-start; no persistent local uploads |
| Neon | Project PostgreSQL + private S3 object bucket | Supported region, TLS, usage quotas, backups/export |
| Render Free / loobies-evolution | Existing pinned Evolution/Baileys image | 512MB memory, reconnect and restart recovery |
| Separate Neon database for Evolution | Prisma tables and primary credentials | Never point it at the application's schema/database |
| Upstash Free Redis | Durable WhatsApp auth keys/cache | TLS Redis URI, command/storage limits, no eviction/data loss |
| Gmail SMTP | Email OTP | App password, reachable SMTP port, real login and receipt in target environment; Render Free blocks outbound SMTP |

Neon currently advertises no fixed free-plan expiry, 1GB database storage, 100 CU-hours/month/project and 5GB object storage. CU-hours are compute usage, not 100 hours of website publication. Source: [pricing](https://neon.com/pricing), [storage](https://neon.com/docs/storage/overview).

Render Free sleeps after 15 minutes without incoming traffic, can take around a minute to wake, loses local files, and shares 750 free instance-hours per workspace/month. Two services share that allowance. This topology is a prototype option, not guaranteed free always-on WhatsApp. Do not use artificial keepalive traffic as a substitute for appropriate hosting. Source: [Render Free](https://render.com/docs/free).

Upstash's Free tier currently advertises 250MB/500K commands per month and is separate from its paid plans. Do not upgrade to Pay As You Go for this zero-cost setup. Check console quota usage; stopping at quota is preferable to unapproved billing. [Pricing](https://upstash.com/pricing/redis), [TLS client connection](https://upstash.com/docs/redis/overall/getstarted).

Oracle Always Free was evaluated but rejected for this setup because the owner has no verification card. Koyeb Free also sleeps and lacks persistent volumes, so does not remove the session-storage issue. Neon Functions are request-driven JS/TS functions, not a drop-in Docker deployment of this Evolution image. [Oracle signup](https://www.oracle.com/cloud/free/faq/), [Koyeb limitations](https://www.koyeb.com/docs/reference/instances), [Neon Functions limits](https://neon.com/docs/compute/functions/reference/runtime-limits).

## 1. Prepare Neon without exposing secrets

Create a project in supported AWS Frankfurt (or another object-storage-supported region), PostgreSQL 17 for consistency with tests. Use an app database/user for NestJS, and a separate `evolution` database/user for Evolution. Keep credentials private. Use a pooled TLS URL for the application; use the **direct unpooled URL** for migrations and Evolution's Prisma lifecycle. Do not disable certificate validation.

Create a **private** bucket such as `loobies-private` and a branch-scoped credential with storage read/write access. Obtain the actual S3 endpoint, region, access ID and secret from Neon. Put them into Render's backend environment as S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and STORAGE_DRIVER=s3. The server uses NestJS's native S3Disk in path-style mode. All files remain private; the API exposes product photos only after checking publication and protects private receipts.

[Neon storage setup](https://neon.com/docs/storage/get-started), [auth scopes](https://neon.com/docs/storage/authentication), [pooling](https://neon.com/docs/connect/connection-pooling), [Nest storage](https://docs.nestjs.com/application/file-storage).

Local uploads from an existing dataset must be copied to the private bucket preserving their storage keys before switching that dataset to remote storage. Keep the source backup and verify reads; switching the env variable alone does not migrate files. This continuation did not upload real customer data to an external provider.

## 2. Prepare Upstash

Create one Free Redis database in a nearby region. Copy its **TLS Redis TCP URL** (`rediss://...`), not the HTTP REST URL, into Evolution's CACHE_REDIS_URI. It is not a frontend variable. Avoid eviction settings that discard auth keys. Keep the existing non-Redis primary credentials in the isolated Neon Evolution database.

Source inspection of Evolution 2.3.8 showed credentials are stored with Prisma and non-credential auth keys go to Redis when enabled; disabling Redis falls back to local key files. Thus CACHE_REDIS_ENABLED=true, CACHE_REDIS_SAVE_INSTANCES=false, DATABASE_SAVE_DATA_INSTANCE=true. Do not switch to a memory-only cache to claim persistence. [Versioned source](https://github.com/evolution-foundation/evolution-api/blob/2.3.8/src/utils/use-multi-file-auth-state-prisma.ts).

## 3. Deploy Evolution as a separate Render service

Use `infra/evolution/render.yaml` as Blueprint path, or create a Free Docker web service with Dockerfile `infra/evolution/Dockerfile` and context `infra/evolution`. Do not deploy the local compose file's PostgreSQL/Redis as extra paid Render resources. The Dockerfile keeps the reviewed pinned Evolution base and Baileys 7.0.0 fix.

Set SERVER_URL to its actual HTTPS Render URL. Set the isolated DATABASE_CONNECTION_URI (direct TLS URL, appropriate Prisma connection_limit) and the rediss:// URL. Render generates AUTHENTICATION_API_KEY; copy that value privately into the Nest service EVOLUTION_API_KEY. Never expose it to frontend code. No persistent local volume is required *only when both database and Redis auth storage are confirmed working*.

Pair the company's WhatsApp through the manager's live QR after deployment. A local existing pairing is not automatically moved to this new database/cache. Disconnect the old instance before operating the same company pairing from both hosts. Do not delete the old volumes until cloud recovery is proven.

Restart/redeploy the service, check `/instance/connectionState/loobies` with the service API key, then send another code. Only an observed `open` state plus real delivery after restart establishes cloud pairing persistence. The local memory sample (~199MiB at one time) is encouraging for 512MB but does not guarantee peak memory or startup success.

## 4. Deploy NestJS

The root `render.yaml` is an optional Render configuration. Set the database, CORS origin, private storage and Evolution settings in the backend environment. For Gmail SMTP set `OTP_EMAIL_DRIVER=gmail`, `GMAIL_USER` and `GMAIL_APP_PASSWORD` on a host with outbound access to `smtp.gmail.com:465`. Render Free blocks this port and needs an email provider using HTTPS before it can send email OTP.

For the first deployment, run `npm ci && npm run build`, then `npm run migration:run:prod` from a trusted environment with MIGRATION_DATABASE_URL set to the **direct** Neon app connection. The command serializes migration runners with a session advisory lock. Back up existing data and inspect duplicate-case emails/approved transfer references/open allocations before applying unique constraints. The command is not run in application startup. Never reuse the Evolution database URL here.

Verify `/health/live`, `/health`, `/version`, `/products`, `/api/docs-json`, public media, protected topup proofs and real Gmail receipt from the host.

## CI/CD and rollback

GitHub CI checks every PR and main/dev/feature push. The manual Deploy workflow from main/dev first reuses CI, then uses production environment secrets MIGRATION_DATABASE_URL, RENDER_API_KEY and RENDER_SERVICE_ID, and the API_BASE_URL variable. It migrates once, deploys the exact tested Git commit through Render's API, polls until live and smoke-checks the live commit. Autodeploy is off in the Blueprint so a faster unverified push cannot overtake the selected release. Do not run deployment workflow before reviewing these values.

Render Free lacks the paid pre-deploy job facility; migration is explicitly a separate release step. An existing version must remain compatible with an additive migration. A code rollback does not reverse database data. Restore service first with a tested previous compatible commit; use a forward migration if data needs correction. Do not run destructive migration down on customer data. [Render commit deployment API](https://api-docs.render.com/reference/create-deploy).

## Actual status

The repository contains a tested deployment image and a manual Render workflow. The live host configuration, provider credentials, migrations and OTP delivery are deployment checks. Gmail was verified locally. See [provider status](delivery/provider-status.md).
