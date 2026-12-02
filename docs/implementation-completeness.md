# Implementation status — 2026-12-02

## Implemented and tested locally

Auth with password, channel OTP, multiple sessions, password recovery and verified identity changes; own profile and child records; product catalogue, private images and contact links; saved cart/favourites and mixed checkout; exact points, manual topups and audit ledger; garment submissions, inspection and publication; orders, sale bundles, monthly rentals, subscriptions, box curation, exchange and keep; administrator settings, users, notifications and task views.

The integration suite checks user ownership, identity changes and session revocation, child edits/archiving, contact-link permissions, box selection and rollback, wallet debit/idempotency, competing stock and mixed checkout rollback. A disposable UTF-8 PostgreSQL database was used, not the project database. Ten migrations, downgrade safeguards, four auth tests, thirteen API scenarios and the existing E2E pass; 37 unit tests and lint pass.

## Still required for an end-to-end delivery

- Gmail SMTP was accepted and a test message received locally; test OTP delivery is mocked in integration. Verify real login and delivery in the deployed environment. Brevo account activation was rejected.
- Connect the real frontend and perform joint acceptance: role routing, OTP, all forms, points, media access, checkout and error handling. The existing frontend prototype used local/mock data; no integration is claimed here.
- Configure the actual application database and JWT secrets, review backups and apply migrations for the target environment. Cloud setup remains with the owner.
- WhatsApp cloud Evolution deployment, pairing and restart recovery require separate real verification.
- User account password recovery currently uses a generic response for both existing and non-existing accounts; verify UI does not reveal account existence.
- Existing draft/quote tables have no public endpoints; current checkout reprices at confirmation. The approved MVP does not require worker/delivery or order cancellation routes.
- npm audit reports three moderate advisories involving TypeORM's glob/minimatch dependency chain; its suggested fix is a major TypeORM upgrade, which requires separate compatibility and migration testing.

This status describes verified backend behaviour and explicitly does not assert complete production readiness or frontend acceptance.
