> Update: cart, favourites, account security, child editing, contact links, mixed checkout and box curation are implemented; live frontend/provider acceptance remains. The table below describes the earlier audit.

# Implementation completeness audit — 2026-12-02

Deployment work is paused at the owner's explicit request. This audit is about feature completeness; provider signup/deployment is a separate concern.

## Supplied endpoint contract

The supplied loopie-api-endpoints.md contains 50 unique HTTP route declarations. Current generated OpenAPI has 104 operations on 83 paths. Thirty-nine original route/method pairs match exactly. Five auth paths differ because the previously approved channel-bound password→OTP→JWT/session API lives under /api/v1; semantics are documented in the frontend handoff. Six routes were intentionally excluded under explicit owner decisions: order DELETE/cancellation and the five delivery-worker/assignment/task routes. These omissions must not be described as unfinished worker/cancellation features.

This path-level comparison does not prove that the frontend currently uses the new fields or statuses. Monetary strings, OTP, pickup-only behaviour, separate inspection/publication, independent bundle/subscription types and monthly rental options intentionally supersede old prototype contract details.

## Implemented and exercised

Auth and device sessions; public/admin catalogue and media; exact wallet/manual topups/private proof; sale submission/estimate/customer acceptance/admin receipt/one-time reward/separate publication; orders with server prices/idempotency and last-stock concurrency; sale bundles; physical-unit rental options/pickup/return/care/purchase; manual subscriptions/cycle snapshots/stock reservations/exchanges/keep; settings/users/admin tasks and notification read state.

Local verification: 35 unit tests, 4 Auth integration tests, 10 API workflow subtests and existing E2E passed; 9 migrations were exercised on disposable PostgreSQL. That is evidence about covered backend scenarios, not a declaration that all product screens or failure cases have been accepted by a human.

## Not implemented or not accepted end-to-end

| Item | Observed state | Scope implication |
| --- | --- | --- |
| Account cart persistence/synchronization | carts/cart_items entities only; no controller/service | Required if logged-in cart is to persist across devices; guest state alone remains local |
| Account favourites | No backend favourites model/API | Required if favourites must follow the logged-in account |
| Password recovery | No reset/request/verify flow | Product functionality to specify/implement; normal login OTP is not a reset token |
| Profile editing/credential changes | Current authenticated profile read exists; own-profile edit/change-identifier APIs do not | Name/preferences editing and verified email/phone changes need separate contracts |
| Children editing/removal | Own child create/list exists; no update/archive API | Needed for editing a child's measurements; removal must preserve past contracts |
| Contact links | contact_us entity/module only | No public read or admin management API for stored social/contact links |
| Persisted draft/quote modules | Entities only; orders confirm current server prices directly | A dormant table is not automatically a required user endpoint; use only if an approved quote/draft journey needs it |
| Single mixed checkout | Current purchase/rental/subscription confirmations are independent | A unified financial cart is an extra orchestration contract, not part of the partner's 50-route list |
| Curated subscription boxes | Automatically selects ready physical units of requested size | Style/season curation beyond this is not implemented |
| Frontend integration | Backend tests only; frontend source/release not updated here | Real login, every form, field mapping, images and full journeys need joint acceptance |
| Real email delivery | Brevo 403 SMTP account not activated | External blocker; coding the endpoint does not make message delivery operational |

## Honest completion statement

The current endpoint file's implemented business scope is substantially covered and extended with customer subscription flows. The entire product cannot yet be labelled complete. First finalize which remaining account/user-facing journeys belong in this contest MVP, implement those contracts, and run joint frontend/backend acceptance. Do not silently add mixed checkout/refunds/identity recovery policy while saying it was already agreed.
