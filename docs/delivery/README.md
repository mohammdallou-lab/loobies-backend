# Loobies backend — Demo Day submission

The submission is on the repository's default `main` branch. Start with the repository README or open any deliverable below.

| Requirement | Deliverable |
| --- | --- |
| 01 Repository | [Root README](../../README.md) |
| 02 System Design | [Architecture image (SVG)](../diagrams/system-architecture.svg) and [system design](../../SYSTEM-DESIGN.md) |
| 03 Swagger | [swagger.json](../openapi/swagger.json), OpenAPI 0.4.0 |
| 04 Project Overview | [Project overview](project-overview.md) |
| 05 Database Design | [Full ERD (SVG)](../database/database.erd.svg), [schema](../database/database-schema.md), and [migrations](../../project/database/migrations/) |
| 06 Testing | [Tests](../../test/) and [scope and commands](../testing.md) |
| 07 CI/CD | [CI workflow](../../.github/workflows/ci.yml), [manual deployment workflow](../../.github/workflows/deploy.yml), and [deployment runbook](../deployment.md) |
| 08 Project Code | [Source code in project/](../../project/) |
| 09 Performance Optimization | [Implemented optimizations](../performance.md) and [local benchmark](../evidence/performance-local.json) |
| 10 Role & Permission Design | [Authorization diagram (SVG)](../diagrams/authorization.svg) and [permission matrix](../roles-and-permissions.md) |
| 11 AI Tools | [AI use and human decisions](ai-tools.md) |

## Feature completeness

The [implementation status](../implementation-completeness.md) separates verified backend behaviour from deployment checks. The [engineering review](../engineering-review.md) records the repository quality checks and background worker design.

## Verification snapshot

Local verification includes 40 unit tests, 5 authentication cases, 14 API workflows, an E2E smoke test, a cleanup worker integration test and round-trip checks for 12 PostgreSQL migrations. Swagger contains 131 operations. [GitHub Actions](https://github.com/mohammdallou-lab/loobies-backend/actions) reports CI separately.

## External setup still required

Live acceptance includes the deployed commit, migration and demo data, browser CORS and real OTP delivery through Gmail and Evolution. See the [hosting handoff](../hosting-handoff.md).
