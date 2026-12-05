# Engineering review

## API compatibility

[Swagger 0.6.0](openapi/swagger.json) is generated from the application and documents 161 operations, request and response schemas, and the shared error envelope. Authentication uses `/api/v1`; other domains retain their published routes. Login returns session tokens when the contact is verified or an OTP challenge when it still needs verification. CI compares the checked-in artifact with the generated document and checks its references.

## Background processing

Obsolete product image cleanup is persisted in PostgreSQL as part of the product update transaction. A worker claims jobs with a lease and retries failures; after eight unsuccessful attempts jobs remain in `failed` for operator review. See [performance](performance.md). Deployments must apply migration `1796330000000` before starting the new application. A sleeping free service will not process jobs while asleep. There is no automatic redrive UI, dead-letter dashboard, or durable cleanup for new uploads when their enclosing transaction fails.

## Security and dependencies

The test worker role is granted after the approved email is verified and records an audit event. The worker's task queries enforce assignment ownership. Verified users, administrators and workers sign in with a password and get session tokens. The authentication integration suite checks worker registration, ordinary sign-in, password change and OTP-based recovery.

The TypeORM upgrade from 0.3.31 to 1.1.3 removed the dependency chain that produced three npm advisories. The build, migration round trip, authentication and API suites passed with TypeORM 1.1.3. npm audit reported zero known vulnerabilities for the installed dependency tree. CI now fails on moderate and higher advisories.

Never commit `.env` or provider credentials. Production hosting must configure secrets, restricted CORS and storage, backups, monitoring and provider-specific network access. Verify the remote CI run and real frontend, email and WhatsApp workflows in the deployment environment.
