# Loobies system design — 2026-12-02

This file records the current approved product rules and implemented boundaries. Historical investigations are archived in [the previous design snapshot](docs/archive/system-design-before-subscriptions.md); current behaviour takes precedence over stale prototype/workflow documents.

## Approved decisions

| Decision | Approved behaviour |
| --- | --- |
| 1. التملك بعد الإيجار | conversionPricePoints مبلغ إضافي نهائي يحدده الأدمن، يظهر قبل تأكيد الإيجار ويثبت بالعقد. لا يخصم منه الإيجار مرة أخرى. قطعة صندوق الاشتراك لها مبلغ احتفاظ مستقل؛ لا نطرح قيمة الاشتراك كلها من قطعة واحدة |
| 2. تجديد الاشتراك | يدوي بطلب المستخدم ومعاينة التكلفة ثم تأكيد الخصم؛ لا تجديد أو خصم دوري تلقائي |
| 3. استبدال الصندوق | بنفس الزيارة لنقطة لوبي: استلام القديم وفحصه ثم تسليم بديل جاهز. القديم يدخل العناية قبل إتاحته من جديد |
| 4. التأخير والتلف | لا غرامات تأخير تلقائية. تظل القطعة غير متاحة حتى إرجاعها. التلف والفقدان متابعة إدارية موثقة دون خصم تلقائي أو فلو تعويضات مالية آلي ضمن MVP |
| 5. مجموعة الشراء | قطعها تباع وتؤجر منفردة أيضاً. المجموعة متاحة فقط إذا تكفي الكميات المتاحة لكل بنودها؛ نقص أي بند يوقف شراءها تلقائياً، ولا يوقفها بيع وحدة مع بقاء كمية كافية |
| 6. الكسور والتطابق | الكسور مسموحة، ولا تقريب إطلاقاً عند الشحن أو الخصم أو عرض الرصيد. كل1 ليرة=1 نقطة؛10.5 ليرة=10.5 نقطة. التخزين والحساب عشريان دقيقان وليسا أعداداً صحيحة فقط أو floating-point |
| 7. إثبات الشحن | داخل المنصة، بطلب من حساب المستخدم مع رقم العملية أو صورتها. الأدمن يتحقق من وصول التحويل إلى QR شام كاش ويعتمد الرصيد يدوياً، مع مرجع يمنع التكرار |
| 8. السلة والمخزون | الإضافة للسلة لا تحجز. التخصيص/الخصم من المخزون عند تأكيد عملية ناجحة في transaction تعيد التحقق من السعر والرصيد والتوفر |
| 9. الزائر | سلة ومفضلة محليتان متاحتان. بعد الدخول يدمج المحتوى مع الحساب ويعاد التحقق من الأسعار والتوفر. إتمام الدفع يحتاج جلسة، والطفل إلزامي للإيجار والاشتراك |

Loobies is the seller; no customer-to-customer settlement. Orders and rentals support Loobies pickup or assigned home delivery. Users and admins sign in with a verified email or Syrian phone number and a password. OTP verifies initial ownership of each contact and also confirms password recovery and contact changes. Money and points are exact decimal strings, 1 SYP = 1 point, with fractions and no rounding. Manual admin verification of Sham Cash; no withdrawals. The admin sets a garment estimate. The seller accepts or declines it. The assigned delivery worker evaluates the garment within that range on receipt, which credits the wallet once. The admin prepares and publishes the garment separately. Two separate box models exist: discounted sale bundle and subscription cycle box.

## Architecture

![Loobies backend architecture and component communication](docs/diagrams/system-architecture.svg)

```mermaid
flowchart LR
  WEB[Customer and admin web interfaces] --> API[NestJS modular monolith]
  WORKER_UI[Delivery worker dashboard] --> API
  API --> PG[(Neon PostgreSQL)]
  API --> FILES[Private Neon S3 storage]
  API --> MAIL[Gmail SMTP]
  API --> WORKER[Image cleanup worker]
  WORKER --> PG
  WORKER --> FILES
  API --> EVO[Evolution separate web service]
  EVO --> EVOPG[(Isolated Evolution PostgreSQL database)]
  EVO --> REDIS[Durable Upstash Redis]
  EVO --> WA[Company WhatsApp account]
```

The deployment target uses cloud-hosted services. Runtime source is ESM. Controllers validate DTOs, services own table mutations, and cross-domain orchestration passes the same EntityManager. Production startup runs versioned migrations before serving requests. TypeORM schema synchronization is disabled.

## Boundaries

| Owner | Tables/responsibility |
| --- | --- |
| Users/Auth | Account provisioning through Users; password/OTP/sessions through Auth |
| Wallets | Wallet and immutable-source ledger, exact debit/credit |
| Catalogue | Products, variants, images, sale stock and the durable image cleanup queue |
| Inventory/Care | Physical garment units, allocations and care events |
| Orders | Server-priced purchase snapshots and pickup transitions |
| PointTopups/SaleRequests | Manual settlement and inspected garment intake |
| Delivery | Worker assignments, home delivery and returns, and customer workflow notifications |
| Subscriptions | Plans, allowed sizes, child subscriptions and paid cycle snapshots |
| Boxes/Exchanges | Distinct sale bundles; subscription box items/keep purchases; exchange records |
| Admin | Settings, audit events and per-admin notification reads |

## Auth and permissions

The global AuthGuard loads the active session and the current database role. Admin routes require `ADMIN` and worker routes require `DELIVERY_WORKER` plus assignment to the task. Password login through a verified contact opens a session without OTP for all three roles. Account registration establishes contact ownership with a channel-bound OTP. Existing accounts missing verification can complete it once. Password recovery requires OTP. An approved test role can be granted automatically after the specified email is verified, and the grant is audited. Access JWT is 15 minutes by default, and hashed refresh credentials rotate during a 90-day session. Disabling an account revokes sessions. [Permission matrix](docs/roles-and-permissions.md).

## Money and concurrency

All persisted monetary columns are unscaled NUMERIC and all API monetary values are strings. Input bounds reject excess precision instead of rounding; computed discounts preserve their exact additional digits. PostgreSQL arithmetic and bigint-based decimal helpers avoid JavaScript floating-point money.

A manual topup locks its pending request and wallet and writes a uniquely sourced ledger credit. Approved transfer reference is unique for provider/receiving account. Order/rental/subscription confirmations validate current availability, reserve/decrement stock and debit in the same transaction. UUID idempotency keys and stored payload hashes distinguish retries from changed requests. A failed debit rolls back allocations/status/stock.

Physical units linked to a sale variant share one availability pool across sale, rental and subscription. One open allocation per unit is enforced. Locks are taken in stable variant/unit order, followed by wallet; care only runs after active allocation release. A returned unit stays NEEDS_CLEANING until care makes it ready.

The public storefront catalog lists sale variants and rental options together with explicit offer types and shared search, size, price and availability filters. A rental offer is grouped with a sale product only when its model and size pool maps to that product. Sale and rental cart selection continues to use their existing identifiers. Rental favourites are keyed by user and garment model.

Administrators can upload or replace cover images on rental models and sale bundles. Images are stored through the same private media service as product images. The public API serves published covers, and administrators can preview covers before publication. Replacing a cover saves the new storage key and queues the old file for cleanup in the same transaction.

## Lifecycle flows

```mermaid
flowchart LR
  SUBMIT[Customer garment submission] --> ESTIMATE[Admin estimate]
  ESTIMATE --> ACCEPT[Customer accepts handover]
  ACCEPT --> ASSIGN[Admin assigns worker]
  ASSIGN --> INSPECT[Assigned worker receives and inspects]
  INSPECT --> CREDIT[Credit final reward once]
  CREDIT --> PREPARE[Prepare garment]
  PREPARE --> PUBLISH[Publish with independent retail price]
```

Pickup orders move through CONFIRMED → PROCESSING → READY_FOR_PICKUP → PICKED_UP. Home orders move through PENDING_DELIVERY → OUT_FOR_DELIVERY → DELIVERED. No order cancellation/delete/refund route in this MVP. Sale bundles have exact discount/expiry and derive availability from all components. Individual components remain purchasable when sufficient stock remains.

Rentals: independent admin total price for each month option; own child and pickup required; snapshot price/months/additional conversion amount. Actual pickup starts the calendar-month duration. Return requires inspection/care. Additional purchase charge is independent and applied once, without subtracting rent again. No automatic late/damage fee.

Subscriptions: one open contract per child; explicit cycle payment with actual reserved units; period starts on first pickup. Manual renewal only after expiry and return. Each cycle snapshots price/months/item count/allowed sizes/exchange limits and fee. An exchange prepares distinct stock, then atomically returns the old box and hands over the ready replacement at the same visit, charging its snapshotted fee once. Kept items use independent per-item prices, leave the return obligation, and are sold once. [Detailed contract](docs/subscriptions-api.md).

## Data, operations and evidence

[Actual schema and ERD](docs/database/database-schema.md) are exported from migrated disposable PostgreSQL. [OpenAPI](docs/openapi/swagger.json) is generated from the same application. [Testing](docs/testing.md), [performance scope](docs/performance.md) and [deployment/runbook](docs/deployment.md) distinguish prepared configuration from observed live outcomes.

Health liveness avoids DB calls and readiness checks PostgreSQL. The release runner applies pending migrations and records them under a transaction-scoped PostgreSQL advisory lock. The startup and standalone commands use the same runner. Hosts with ephemeral filesystems use private remote storage. Gmail and Evolution credentials stay in the backend environment.

## Explicit limits

The global fulfilment transaction lock serializes stock changes across sales, rentals and subscriptions. Measure checkout throughput on the target host before scaling writes. The catalogue benchmark covers reads on a warm local instance. Real frontend acceptance, Gmail delivery from the target host and Evolution pairing and restart recovery are deployment checks.
