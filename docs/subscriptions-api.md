# Subscription API contract

All money is an exact decimal string. All non-public endpoints use the existing Bearer JWT. `/admin/boxes` remains sale bundles; `/subscription-boxes` is a different resource.

## Configuration and subscription

- Public `GET /plans`; admin `GET/POST /admin/plans`, `PUT /admin/plans/{id}`. Fields: `name,periodPricePoints,itemCount,periodMonths,exchangeLimit,exchangeFeePoints,sizeIds,status?`. Exchange fee can be `"0"`; cycle price must be positive. Plan items 1–20; period 1–24 months; exchange limit 0–24.
- Admin physical assets use `/admin/rentals/models` and `/admin/rentals/units`. A unit optionally has `keepPricePoints`; `PATCH /admin/rentals/units/{id}/keep-price` changes future allocations only. Without a configured keep price, its box item cannot be purchased.
- `POST /subscriptions` needs UUID `Idempotency-Key` and `childId,planId,sizeId,pickupLocationId`. Child ownership is mandatory. One open subscription per child. A confirmed cycle reserves actual units and debits points in one transaction; insufficient stock or points rolls everything back.
- `GET /subscriptions`, `GET /subscriptions/{id}` return only the customer's records. Admin equivalents are `/admin/subscriptions` and `/admin/subscriptions/{id}`.
- Prices, item count, allowed sizes, months and exchange rules are snapshotted for the cycle. `periodStart/periodEnd` stay null until first physical pickup. Subscription `startedAt` records creation; cycle dates record the paid use period in Asia/Damascus calendar dates.

## Box and exchange lifecycle

- `PATCH /admin/subscription-boxes/{id}` with `status`: `PREPARING → READY_FOR_PICKUP → PICKED_UP → RETURNED`. First pickup starts the cycle; replacement pickup does not extend it.
- `POST /subscription-boxes/{id}/exchanges` with `sizeId` requests an exchange while the box is picked up and the cycle remains valid. Repeating the same open request returns it; changing its size conflicts. The cycle limit includes pending/approved/completed requests, excludes rejected requests.
- `POST /admin/exchanges/{id}/actions` with `action:PREPARE` allocates a separate replacement box. Old units remain unavailable while the customer has them. Mark the replacement READY_FOR_PICKUP via its box endpoint.
- `action:COMPLETE` atomically returns the old box, marks non-kept old units NEEDS_CLEANING, releases their allocations, hands over the ready replacement, and charges the snapshotted fee once. A failed debit rolls back both handovers. Do not directly pick up a replacement through the generic box endpoint.
- `action:REJECT` rejects an uncompleted exchange. A prepared replacement is discarded and its unused reservations released. It is not a cancellation/refund of the original paid cycle.
- Returned garments need care before reuse. Existing care endpoint records their inspection/cleaning and makes them ready.

## Keep, renew and close

- `POST /subscription-boxes/{box}/items/{item}/keep`: only the owning account while picked up, using the item's snapshotted independent price. Creates keep_purchase and one wallet entry, marks physical unit sold, and removes that item from the return obligation. Retries do not charge again. Subscription payment is not deducted from the keep price.
- Returning a box with all its items KEPT is still recorded, so the lifecycle can close cleanly.
- `POST /subscriptions/{id}/renew` with UUID Idempotency-Key and `sizeId,pickupLocationId`: only after the previous cycle ends and all its boxes have been returned/discarded. It uses current active plan pricing, with a new snapshot and explicit debit. No cron or automatic renewal.
- `POST /subscriptions/{id}/close`: after all boxes are returned. This stops further manual renewal; it does not refund a period.

Compatibility: the old schema contains PAUSED/CANCELLED enums, but this API does not expose a cancellation/refund or pause policy. Physical unit selection is currently automatic among ready units of the requested size; an administrator may choose available units of the correct size using PUT /admin/subscription-boxes/{id}/items before the box is ready.
