# Loobies Backend

NestJS 12 / TypeScript ESM / PostgreSQL 17 / TypeORM. A contest prototype for a company-operated children's clothing platform, using internal points for purchases, rentals and subscriptions.

## Start here

- [Demo Day submission](docs/delivery/README.md) — all 11 backend requirements with direct links.
- [Project code](project/) and [tests](test/).
- [System design](SYSTEM-DESIGN.md), [architecture diagram](docs/diagrams/system-architecture.svg), [database ERD](docs/database/database.erd.svg), and [authorization diagram](docs/diagrams/authorization.svg).
- [Frontend integration](docs/frontend-api-handoff.md), [delivery worker API](docs/delivery-worker-api.md), and [subscription contract](docs/subscriptions-api.md).
- [OpenAPI JSON](docs/openapi/swagger.json); running Swagger `/api/docs`, JSON `/api/docs-json`.
- [Deployment](docs/deployment.md), [testing](docs/testing.md), [permissions](docs/roles-and-permissions.md).

## Development

Use Node 24 LTS (24.15+ for the installed Nest CLI) and PostgreSQL 17. `npm ci`, copy `.env.example` to private `.env`, configure a real database and random JWT/OTP secrets, then `npm run build` and `npm run migration:run:prod`. Start with `npm run start:dev` or `node dist/main.js`. No migration runs on application startup.

Auth accepts a verified email or Syrian phone number and a password. OTP confirms contact ownership and password recovery. Configure an email provider and Evolution separately; the development logger is for local tests. Production reads injected environment variables.

The normal release command initializes [frontend demo data](docs/frontend-api-handoff.md#بيانات-تجربة-الفرونت) once when the environment already configures `FRONTEND_TEST_ADMIN_EMAILS`. For a separate local or staging database, `npm run seed:demo` is also available.

Email OTP supports Gmail SMTP: set `OTP_EMAIL_DRIVER=gmail`, `GMAIL_USER` and `GMAIL_APP_PASSWORD` in the runtime environment. Enable two-step verification and create a Google app password; never use the main account password or commit credentials. Gmail SMTP needs outbound TLS access to smtp.gmail.com:465; Render free web services block that port. One local provider test was accepted and received; the deployed environment and full login flow still need verification.

## Validation

```sh
npm run lint
npm run build
npm test
```

Database tests require a **disposable** PostgreSQL database in `AUTH_TEST_DATABASE_URL`. Never point them at project/customer data. Run `npm run test:migrations` on an empty test database, then `npm run test:auth`, `npm run test:e2e`, and `npm run test:api`. See the testing guide for environment settings.

## Deployment state

GitHub remains the agreed repository host. A backend URL has been observed, but its host, release configuration, database migrations and frontend integration have not been verified here. Brevo rejected account activation; Gmail is the selected email option. See [provider evidence](docs/delivery/provider-status.md).
