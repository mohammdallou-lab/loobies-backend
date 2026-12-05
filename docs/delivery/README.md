# Loobies backend — Demo Day submission

The submission is on the repository's default `main` branch. Start with the repository README or open any deliverable below.

| Requirement | Deliverable |
| --- | --- |
| 01 Repository | [Root README](../../README.md) |
| 02 System Design | [Architecture image (SVG)](../diagrams/system-architecture.svg) and [system design](../../SYSTEM-DESIGN.md) |
| 03 Swagger | [swagger.json](../openapi/swagger.json), OpenAPI 0.6.0 |
| 04 Project Overview | [Project overview](project-overview.md) |
| 05 Database Design | [Full ERD (SVG)](../database/database.erd.svg), [schema](../database/database-schema.md), and [migrations](../../project/database/migrations/) |
| 06 Testing | [Tests](../../test/) and [scope and commands](../testing.md) |
| 07 CI/CD | [CI workflow](../../.github/workflows/ci.yml), [manual deployment workflow](../../.github/workflows/deploy.yml), and [deployment runbook](../deployment.md) |
| 08 Project Code | [Source code in project/](../../project/) |
| 09 Performance Optimization | [Implemented optimizations](../performance.md) and [local benchmark](../evidence/performance-local.json) |
| 10 Role & Permission Design | [Authorization diagram (SVG)](../diagrams/authorization.svg) and [permission matrix](../roles-and-permissions.md) |
| 11 AI Tools | [AI use and human decisions](ai-tools.md) |

## Engineering evaluation criteria

| Criterion | Evidence in the repository |
| --- | --- |
| API Design | [Swagger 0.6.0](../openapi/swagger.json), [API contract review](../api-contract-review.md) and [request validation and errors](../../project/app.setup.ts). Auth uses `/api/v1`; the other published routes appear as implemented in Swagger. |
| Architecture & Design | [Architecture diagram](../diagrams/system-architecture.svg) and [system design and module boundaries](../../SYSTEM-DESIGN.md#boundaries). |
| Performance & Scalability | [Pagination, query and indexing decisions](../performance.md) and [local catalogue benchmark](../evidence/performance-local.json). Production capacity has yet to be measured. |
| Background Processing | [PostgreSQL-backed image cleanup worker](../../project/modules/catalog/storage-cleanup.worker.ts) and [lease, retry and failure behavior](../engineering-review.md#background-processing). |
| Database Engineering | [ERD](../database/database.erd.svg), [schema and migrations](../../project/database/migrations/) and [transactions, locks and data integrity](../../SYSTEM-DESIGN.md#money-and-concurrency). |
| Security Engineering | [Role and ownership checks](../roles-and-permissions.md), [authorization diagram](../diagrams/authorization.svg) and [dependency review](../engineering-review.md#security-and-dependencies). |
| Testing & Quality Engineering | [Test suite](../../test/) and [unit, integration and end-to-end coverage](../testing.md). |
| CI/CD Pipeline | [Build and test workflow](../../.github/workflows/ci.yml), [manual deployment workflow](../../.github/workflows/deploy.yml) and [release verification](../deployment.md). |

## Feature completeness

The [implementation status](../implementation-completeness.md) separates verified backend behaviour from deployment checks. The [engineering review](../engineering-review.md) records the repository quality checks and background worker design.

The [delivery worker handoff](../delivery-worker-api.md) covers role activation, ownership of assigned tasks, garment estimates, receipt and wallet credit, delivery and rental returns. The [hosting handoff](../hosting-handoff.md#حسابات-تجربة-الفرونت) documents the test account settings and when OTP is sent.

The frontend handoff documents the [unified storefront, filters, cart and rental favourites](../frontend-api-handoff.md#التصفح-والصور-والمقاسات), the [rental and bundle cover API](../frontend-api-handoff.md#صور-الإيجار-وباقات-البيع) and the [customer and administrator notification contracts](../frontend-api-handoff.md#إشعارات-المستخدم-والأدمن).

## Verification snapshot

Local verification includes 40 unit tests, 6 authentication cases, 17 API workflows, an E2E smoke test, a cleanup worker integration test, and PostgreSQL checks that cover 15 migrations and their automatic application on production startup. Swagger contains 161 operations. [GitHub Actions](https://github.com/mohammdallou-lab/loobies-backend/actions) reports CI separately.

## External setup still required

Live acceptance includes the deployed commit, migration and demo data, browser CORS and real OTP delivery through Gmail and Evolution. See the [hosting handoff](../hosting-handoff.md).
