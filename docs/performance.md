# Performance decisions and measured scope

The modular monolith uses short PostgreSQL transactions and a bounded connection pool. A PostgreSQL-backed cleanup queue handles obsolete product images, avoiding a Redis dependency for that task. Redis belongs to the separate Evolution service.

Product image removals are enqueued in the same transaction as their database changes. A worker claims one job at a time with `SKIP LOCKED`, uses a two-minute lease to recover after interruption, retries failures up to eight attempts, and retains failed records for operator review. Apply migration `1796330000000` before starting the new application. Files uploaded before a transaction fails still use best-effort cleanup and are not covered by this queue. Free hosts that sleep may delay background work until the application wakes.

Implemented optimizations: select product IDs before joining images/variants; bounded page sizes; stable ordering; cap CSV exports; index owner/date ledger, orders and topups; index child/subscription/box joins; unique partial open-unit allocation index; reuse one DB pool; avoid provider HTTP/file uploads while wallet/inventory locks are held. Native S3 adapter has bounded image size, signed requests, timeouts and transient retries. No claim is made that an unmeasured optimization reduced p95 by a specific percentage.

[performance-local.json](evidence/performance-local.json) records 240 first-page catalogue requests at concurrency 12, against a warm local instance with more than 5,000 published products. The API integration suite seeds 5,000 synthetic products when `PERFORMANCE_EXPORT_PATH` is set. Use a disposable database. For a smaller smoke run against a running application, set `API_BASE_URL` and run `npm run benchmark`.

Measure cold starts, checkout contention, page depth and external provider latency separately on the deployment host. The local sample covers catalogue reads on one instance.
