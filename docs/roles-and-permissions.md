# Roles and permissions

![Loobies request authorization](diagrams/authorization.svg)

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

AuthGuard is global and routes annotated Public can be accessed without a session. AuthGuard checks the JWT subject and session against the database. AdminAuthGuard uses the current database role to authorize admin routes. An account must verify its email before it can receive admin access. Deactivation revokes sessions, and administrators cannot deactivate themselves or the last active administrator.

Delivery worker accounts use `DELIVERY_WORKER`. A worker can see and update only their assigned tasks. Workers can record final points for an in-progress sale pickup, refuse an intake with a reason, and complete assigned deliveries or returns. The role has no access to admin routes, customer wallet operations or unassigned task data. See the [delivery worker API](delivery-worker-api.md).

Record ownership is checked in queries/transactions; an unowned user resource responds 404 like a missing resource. DTOs never accept role, wallet balance, client-controlled final totals or another customer ID on user checkout. Monetary actions have database row/advisory locks, ledger source references and uniqueness constraints.

Storage is private at the provider. Public image requests require an ACTIVE published product reference; receipt/sale submission images require ownership or admin rights. S3 credentials stay on the backend. Evolution's service key is a separate secret, not a customer's JWT.
