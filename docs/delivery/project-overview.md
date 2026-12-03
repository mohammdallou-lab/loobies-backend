# Project overview

Loobies is the seller. A family can browse clothes, purchase with points, rent by an administrator-defined number of months, or subscribe to boxes for a child's size. Customers can offer used garments to Loobies; the administrator inspects the actual garment and grants an agreed points reward once. Points stay inside the platform and cannot be withdrawn.

A Sham Cash transfer is checked manually: the customer transfers money externally to the company's QR/account, submits a reference or private receipt, and an administrator verifies the real transfer. One SYP equals one point exactly, including fractions. Receipt images alone do not prove settlement.

The prototype has company pickup locations, USER and ADMIN accounts, email/WhatsApp OTP, device sessions, catalogue, exact wallet ledger, orders, sale submissions, sale bundles, rentals, manual subscriptions, box exchanges and item retention. It has no home-delivery worker, order cancellation, automatic renewal or automatic damage/late fees.

The frontend decides its route from the authenticated role; the backend independently enforces permissions. Demo frontend values are not price authority. Runtime business settings come from the administrator and contracts keep their confirmed price snapshots.

## Architecture and components

The web storefront and admin dashboard share a NestJS REST API organized as a modular monolith. Auth handles session issuance and contact verification. Catalog and inventory provide sellable stock and physical allocations. Orders, rentals and subscriptions coordinate checkout with the wallet ledger. PostgreSQL stores application records and enforces transactional constraints. Media uses a persistent local volume or S3-compatible storage. Gmail SMTP and Evolution handle email and WhatsApp verification. The image cleanup worker reads durable jobs in PostgreSQL.

See the [architecture image](../diagrams/system-architecture.svg), [system design](../../SYSTEM-DESIGN.md) and [API contract](../openapi/swagger.json).
