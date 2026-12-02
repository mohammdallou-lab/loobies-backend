# Loobies Backend

NestJS 12 / TypeScript ESM / PostgreSQL 17 / TypeORM. A contest prototype for a company-operated children's clothing platform, using internal points for purchases, rentals and subscriptions.

## Start here

- [Delivery index](docs/delivery/README.md): required outputs, evidence and remaining external setup.
- [System design](SYSTEM-DESIGN.md): approved rules, boundaries and transaction flows.
- [Frontend integration](docs/frontend-api-handoff.md) and [subscription contract](docs/subscriptions-api.md).
- [OpenAPI JSON](docs/openapi/loopie-api.openapi.json); running Swagger `/api/docs`, JSON `/api/docs-json`.
- [Deployment](docs/deployment.md), [testing](docs/testing.md), [permissions](docs/roles-and-permissions.md).

## Development

Use Node 24 LTS (24.15+ for the installed Nest CLI) and PostgreSQL 17. `npm ci`, copy `.env.example` to private `.env`, configure a real database and random JWT/OTP secrets, then `npm run build` and `npm run migration:run:prod`. Start with `npm run start:dev` or `node dist/main.js`. No migration runs on application startup.

Auth accepts email or Syrian phone + password, then channel-bound OTP. Configure Brevo and Evolution separately; do not use the development logger as a delivery test. Secrets under `infra/**/.env` are setup files; production reads injected environment variables.

## Validation

```sh
npm run lint
npm run build
npm test
```

Database tests require a **disposable** PostgreSQL database in `AUTH_TEST_DATABASE_URL`. Never point them at project/customer data. Run `npm run test:migrations` on an empty test database, then `npm run test:auth`, `npm run test:e2e`, and `npm run test:api`. See the testing guide for environment settings.

## Deployment state

GitHub remains the agreed repository host. Render/Neon/Upstash configuration is prepared; no live deployment is claimed. Brevo accepts the key after IP authorization but currently rejects sending because the account's SMTP/transactional sending is not activated (403). See [provider evidence](docs/delivery/provider-status.md).
