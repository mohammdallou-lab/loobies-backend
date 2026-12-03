# Implementation status — 2026-12-02

## Implemented and tested locally

Auth with password, channel OTP, multiple sessions, password recovery and verified identity changes; own profile and child records; product catalogue, private images and contact links; saved cart/favourites and mixed checkout; exact points, manual topups and audit ledger; garment submissions, inspection and publication; orders, sale bundles, monthly rentals, subscriptions, box curation, exchange and keep; administrator settings, users, notifications and task views.

The integration suite checks ownership and account changes, box selection and rollback, exact wallet debits, competing stock, mixed checkout and durable image cleanup. A disposable UTF-8 PostgreSQL database was used. Eleven migrations, downgrade safeguards, four auth tests, fourteen API workflows, a cleanup worker integration test and E2E passed. All 40 unit tests and lint passed.

## Still required for an end-to-end delivery

- Gmail SMTP was accepted and a test message received locally; test OTP delivery is mocked in integration. Verify real login and delivery in the deployed environment. Brevo account activation was rejected.
- Connect the real frontend and perform joint acceptance: role routing, OTP, all forms, points, media access, checkout and error handling. The existing frontend prototype used local/mock data; no integration is claimed here.
- Configure the actual application database and JWT secrets, review backups and apply migrations for the target environment. Cloud setup remains with the owner.
- WhatsApp cloud Evolution deployment, pairing and restart recovery require separate real verification.
- User account password recovery currently uses a generic response for both existing and non-existing accounts; verify UI does not reveal account existence.
- Checkout reprices at confirmation. Assigned-worker intake, home delivery for purchases and rentals, and coordinated returns are implemented. The frontend integration steps are in the [delivery worker handoff](delivery-worker-api.md).
- TypeORM 1.1.3 replaced the dependency chain behind the three earlier advisories. Migration and integration checks passed, and npm audit reported zero known vulnerabilities at verification time.

This status describes verified backend behaviour and explicitly does not assert complete production readiness or frontend acceptance.
