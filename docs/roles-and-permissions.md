# Roles and permissions

| Resource/action | Public | USER | ADMIN |
| --- | --- | --- | --- |
| Products, available bundles, rental catalogue, sizes, pickup locations, plans | Read published/active data | Same | Same plus admin records |
| Registration/password + OTP/refresh | Limited public auth flow | Own session | Own session |
| Wallet, topups and proof images | No | Own account only | Review topups and view proof |
| Purchase orders and rentals | No | Create/read own | Admin create/review and allowed transitions |
| Sale request | No | Submit/edit allowed pending fields, accept own handover, private own images | Estimate, reject, inspect/credit once, publish separately |
| Children | No | Create/read own | No ownership bypass for user checkout |
| Subscriptions/keep/exchange requests | Plans only | Own child/contract/item | Plan config, box handovers, exchange actions |
| Catalogue/configuration/care/user administration | No | No | Explicit admin routes |
| Health/version | Read only | Read only | Read only |

AuthGuard is global; Public opts out exact routes. JWT subject/session are checked against the database, and AdminAuthGuard uses the current database role. Frontend navigation is not authorization. Admin access is granted only to an existing account that completed OTP; deactivation revokes sessions. Last-admin/self-deactivation protections remain.

Record ownership is checked in queries/transactions; an unowned user resource responds 404 like a missing resource. DTOs never accept role, wallet balance, client-controlled final totals or another customer ID on user checkout. Monetary actions have database row/advisory locks, ledger source references and uniqueness constraints.

Storage is private at the provider. Public image requests require an ACTIVE published product reference; receipt/sale submission images require ownership or admin rights. S3 credentials stay on the backend. Evolution's service key is a separate secret, not a customer's JWT.
