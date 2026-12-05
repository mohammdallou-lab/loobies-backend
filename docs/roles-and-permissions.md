# Roles and permissions

![Loobies request authorization](diagrams/authorization.svg)

| Resource/action | Public | USER | ADMIN | DELIVERY_WORKER |
| --- | --- | --- | --- | --- |
| Products, available bundles, rental catalogue, sizes, pickup locations, plans | Published/active data | Same | Same plus admin records | Published/active data |
| Registration/password + OTP/refresh | Limited public auth flow | Own session | Own session | Own session |
| Contact form | Send to the configured Loobies inbox, subject to rate limits | Same | Same | Same |
| Wallet, topups and proof images | No | Own account only | Review topups and view proof | No |
| Sham Cash payment QR | View the configured QR image | Read payment instructions | Upload and replace the image | View the configured QR image |
| Purchase orders and rentals | No | Create/read own | Review and assign delivery or return tasks | Start and complete assigned delivery or return tasks |
| Sale request | No | Submit, accept or reject own estimate, read own history and images | Estimate, reject, assign, prepare, publish | Read images, inspect, set final points or refuse assigned pickup |
| Children | No | Create/read own | No ownership bypass for user checkout | No |
| Subscriptions/keep/exchange requests | Plans only | Own child/contract/item | Plan config, box handovers, exchange actions | Plans only |
| Catalogue/configuration/care/user administration | No | No | Explicit admin routes | No |
| Rental model and sale bundle covers | View published covers | Same | Upload, replace and preview covers | View published covers |
| Health/version | Read only | Read only | Read only | Read only |

AuthGuard is global and routes annotated Public can be accessed without a session. AuthGuard checks the JWT subject and session against the database. AdminAuthGuard uses the current database role to authorize admin routes. An account must verify its email before it can receive admin access. Deactivation revokes sessions, and administrators cannot deactivate themselves or the last active administrator.

Delivery worker accounts use `DELIVERY_WORKER`. A worker can see and update only their assigned tasks. Workers can record final points for an in-progress sale pickup, refuse an intake with a reason, and complete assigned deliveries or returns. The role has no access to admin routes, customer wallet operations or unassigned task data. See the [delivery worker API](delivery-worker-api.md).

The test environment can assign the approved admin or worker role after email verification. The configured worker address is stored in the environment. The grant creates an audit record and the session returns the resulting role. In subsequent logins with a verified identifier, the same role is returned with the tokens and no login OTP.

Record ownership is checked in queries/transactions; an unowned user resource responds 404 like a missing resource. DTOs never accept role, wallet balance, client-controlled final totals or another customer ID on user checkout. Monetary actions have database row/advisory locks, ledger source references and uniqueness constraints.

Storage is private at the provider. The public media endpoint checks the published product, listed rental model or active, unexpired bundle that owns the file. Admin cover previews require an administrator session. Private receipts and sale submissions use the existing ownership and assigned-task rules. S3 and Evolution credentials stay on the backend.
