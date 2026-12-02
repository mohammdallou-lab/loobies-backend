# Submission index — 2026-12-02

The owner explicitly chose GitHub instead of the GitLab label in the supplied competition screenshots. This index maps the visible required outputs; expanded requirements hidden behind collapsed screenshot sections were not supplied.

| Required output | Review entry | Status |
| --- | --- | --- |
| Repository | Root README, modular `src/`, `test/`, `infra/`, `scripts/`, `docs/` | Published on GitHub dev; confirm the selected commit for delivery |
| System Design | [SYSTEM-DESIGN](../../SYSTEM-DESIGN.md) | Updated to implemented flows |
| Swagger | [OpenAPI](../openapi/loopie-api.openapi.json), `/api/docs` | Generated from the application |
| Project Overview | [Overview](project-overview.md) | Written |
| Database Design | [Schema](../database/database-schema.md), [ERD](../database/database.erd.mmd), `src/database/migrations/` | Exported from disposable migrated DB |
| Testing | [Testing](../testing.md) | Local build/unit/integration evidence; remote CI results require verification |
| CI/CD | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, [deployment](../deployment.md) | CI checks dependencies, artifacts, tests and Docker build. Deployment is manual. |
| Project Code | `src/`, `test/`, `package-lock.json`, Dockerfile | Committed source after verification |
| Performance Optimization | [Performance](../performance.md), [measurement](../evidence/performance-local.json) | Focused local measurement; no production load claim |
| Role & Permission Design | [Permissions](../roles-and-permissions.md) | Explicit permissions and ownership checks |
| AI Tools | [AI use](ai-tools.md) | Disclosed |

## Feature completeness

The [implementation status](../implementation-completeness.md) separates verified backend behaviour from deployment checks. The [engineering review](../engineering-review.md) records the repository quality checks and background worker design.

## Verification snapshot

Local verification includes 40 unit tests, 4 auth cases, 14 API workflows, one E2E, a cleanup worker integration test and 11 PostgreSQL migrations. Swagger contains 131 operations. The schema and ERD include the cleanup queue.

## External setup still required

Gmail production environment configuration and live login tests, cloud project credentials, first cloud migrations and live smoke tests, WhatsApp cloud pairing and restart verification. Docker runtime build and remote CI execution are not implied by local TypeScript test success. Account signup/provider access cannot be replaced with invented credentials.
