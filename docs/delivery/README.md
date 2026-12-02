# Submission index — 2026-12-02

The owner explicitly chose GitHub instead of the GitLab label in the supplied competition screenshots. This index maps the visible required outputs; expanded requirements hidden behind collapsed screenshot sections were not supplied.

| Required output | Review entry | Status |
| --- | --- | --- |
| Repository | Root README, modular `src/`, `test/`, `infra/`, `scripts/`, `docs/` | Prepared locally on feature branch; repository publication/merge not performed here |
| System Design | [SYSTEM-DESIGN](../../SYSTEM-DESIGN.md) | Updated to implemented flows |
| Swagger | [OpenAPI](../openapi/loopie-api.openapi.json), `/api/docs` | Generated from the application |
| Project Overview | [Overview](project-overview.md) | Written |
| Database Design | [Schema](../database/database-schema.md), [ERD](../database/database.erd.mmd), `src/database/migrations/` | Exported from disposable migrated DB |
| Testing | [Testing](../testing.md) | Local build/unit/integration evidence; remote CI awaits a push |
| CI/CD | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, [deployment](../deployment.md) | Configured, not executed on GitHub/Render |
| Project Code | `src/`, `test/`, `package-lock.json`, Dockerfile | Committed source after verification |
| Performance Optimization | [Performance](../performance.md), [measurement](../evidence/performance-local.json) | Focused local measurement; no production load claim |
| Role & Permission Design | [Permissions](../roles-and-permissions.md) | Explicit permissions and ownership checks |
| AI Tools | [AI use](ai-tools.md) | Disclosed |

## Feature completeness

[Current gap audit](../implementation-completeness.md) lists user-facing functionality that is not implemented and distinguishes it from intentional scope exclusions. This is not a claim that the entire product is finished. Deployment work is paused by the owner.

## Verification snapshot

104 OpenAPI operations, 45 database tables, 35 unit tests, 4 auth integration cases, 10 API workflow scenarios and the existing E2E case. Full local evidence and limits are in the testing/performance/provider files. Both Render Blueprints passed the published schema check; Docker static checks passed. There is still no live URL or remote CI run to submit.

## External setup still required

Gmail production environment configuration and live login tests, cloud project credentials, first cloud migrations and live smoke tests, WhatsApp cloud pairing and restart verification. Docker runtime build and remote CI execution are not implied by local TypeScript test success. Account signup/provider access cannot be replaced with invented credentials.
