# Engineering review

## API compatibility

[Swagger 0.6.0](openapi/swagger.json) is generated from the application and documents 163 operations, request and response schemas, and the shared error envelope. Authentication uses `/api/v1`; other domains retain their published routes. Login returns session tokens when the contact is verified or an OTP challenge when it still needs verification. CI compares the checked-in artifact with the generated document and checks its references.

## Background processing

Product image removals and replaced rental or bundle covers are queued in PostgreSQL in the same transaction as the associated database update. If saving an uploaded cover fails, the backend attempts to queue the unattached file for cleanup. The cleanup worker checks references before deleting, claims jobs with a lease, and retries failures. After eight unsuccessful attempts, jobs remain in `failed` for operator review. Production startup applies migrations `1796330000000` and `1796450000000` when pending. A sleeping service resumes cleanup when it wakes. See [performance](performance.md).

## Security and dependencies

The test worker role is granted after the approved email is verified and records an audit event. The worker's task queries enforce assignment ownership. Verified users, administrators and workers sign in with a password and get session tokens. The authentication integration suite checks worker registration, ordinary sign-in, password change and OTP-based recovery.

The TypeORM upgrade from 0.3.31 to 1.1.3 removed the dependency chain that produced three npm advisories. The build, migration round trip, authentication and API suites passed with TypeORM 1.1.3. npm audit reported zero known vulnerabilities for the installed dependency tree. CI now fails on moderate and higher advisories.

The release pins `minimatch` to `11.0.10` under the Nest CLI to resolve [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w). The CLI pins the affected version directly, so the override can be removed once the CLI updates its dependency.

Never commit `.env` or provider credentials. Production hosting must configure secrets, restricted CORS and storage, backups, monitoring and provider-specific network access. Verify the remote CI run and real frontend, email and WhatsApp workflows in the deployment environment.
