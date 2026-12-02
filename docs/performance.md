# Performance decisions and measured scope

The modular monolith uses short PostgreSQL transactions and a bounded connection pool. No speculative cache or queue was added to the NestJS application. Its Redis dependency belongs to the separate Evolution service.

Implemented optimizations: select product IDs before joining images/variants; bounded page sizes; stable ordering; cap CSV exports; index owner/date ledger, orders and topups; index child/subscription/box joins; unique partial open-unit allocation index; reuse one DB pool; avoid provider HTTP/file uploads while wallet/inventory locks are held. Native S3 adapter has bounded image size, signed requests, timeouts and transient retries. No claim is made that an unmeasured optimization reduced p95 by a specific percentage.

[performance-local.json](evidence/performance-local.json) records 60 HTTP requests at concurrency 5 against the product list, using a local warm application and disposable PostgreSQL fixtures. Observed sample: zero failures, p50 9.44ms, p95 21.97ms, max 54.91ms. It is a small reproducible smoke measurement, not a capacity/SLA estimate for Render Free. The script is `API_BASE_URL=... npm run benchmark`. Run the same case after deployment, including a separate cold-start measurement, before comparing providers.

Next measurement-driven work: representative catalogue size, EXPLAIN ANALYZE for actual slow queries, realistic upload concurrency and external provider latency. A first-page fixture benchmark cannot justify Redis caching or microservices.
