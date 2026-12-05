import type {
  OpenAPIObject,
  ReferenceObject,
  SchemaObject,
} from "@nestjs/swagger";

type Schema = SchemaObject | ReferenceObject;
const text = { type: "string" } as const;
const integer = { type: "integer" } as const;
const uuid = { ...text, format: "uuid" };
const date = { ...text, format: "date-time" };
const yes = { type: "boolean", enum: [true] } as const;
const points = { ...text, example: "120.75" };
const strings = (...values: string[]): SchemaObject => ({
  ...text,
  enum: values,
});
const nullable = (schema: SchemaObject): SchemaObject => ({
  ...schema,
  nullable: true,
});
const object = (
  properties: Record<string, Schema>,
  required = Object.keys(properties),
): SchemaObject => ({ type: "object", properties, required });
const array = (items: Schema): SchemaObject => ({ type: "array", items });
const ref = (name: string): ReferenceObject => ({
  $ref: "#/components/schemas/" + name,
});

const profile = object({
  id: uuid,
  name: text,
  email: nullable({ ...text, format: "email" }),
  phoneNumber: nullable(text),
  role: strings("USER", "ADMIN", "DELIVERY_WORKER"),
  locale: text,
  city: nullable(text),
  theme: strings("light", "dark", "system"),
});
const challenge = {
  challengeId: uuid,
  expiresAt: date,
  retryAfterSeconds: integer,
};
const rentalModel = object({
  id: uuid,
  name: text,
  description: nullable(text),
  imageUrl: nullable(text),
  status: text,
});
const rentalOption = object({
  id: uuid,
  garmentModelId: uuid,
  months: integer,
  pricePoints: points,
  conversionPricePoints: nullable(points),
  active: { type: "boolean" },
});
const settings = object({
  general: ref("GeneralSettingsDto"),
  marketplace: ref("MarketSettingsDto"),
  points: ref("PointsSettingsDto"),
  sizes: array(
    object({
      id: uuid,
      name: text,
      min: integer,
      max: integer,
      minHeight: nullable(integer),
      maxHeight: nullable(integer),
      enabled: { type: "boolean" },
    }),
  ),
  delivery: array(
    object({
      id: uuid,
      name: text,
      address: text,
      enabled: { type: "boolean" },
    }),
  ),
});
const saleStatus = strings(
  "PENDING_REVIEW",
  "APPROVED",
  "PRICE_REJECTED",
  "AWAITING_RECEIPT",
  "PICKUP_ASSIGNED",
  "PICKUP_REFUSED",
  "RECEIVED",
  "IN_WAREHOUSE",
  "WASHING",
  "PHOTOGRAPHED",
  "PUBLISHED",
  "REJECTED",
);
const saleRequest = {
  id: uuid,
  name: text,
  description: nullable(text),
  condition: strings("NEW", "USED"),
  stock: integer,
  minAgeMonths: integer,
  maxAgeMonths: integer,
  minHeightCm: integer,
  maxHeightCm: integer,
  status: saleStatus,
  createdAt: date,
  updatedAt: date,
  deletedAt: nullable(date),
  receivedAt: nullable(date),
  pricePoints: nullable(points),
  finalPoints: nullable(points),
  estimateMinPoints: nullable(points),
  estimateMaxPoints: nullable(points),
  rejectionReason: nullable(text),
  deliveryMethod: nullable(strings("pickup", "dropoff")),
  deliveryInformation: nullable(text),
};
const otpChallenge = object({
  ...challenge,
  requiresOtp: { ...yes, enum: [true] },
  channel: strings("email", "whatsapp"),
});
const workflowDetails: SchemaObject = {
  type: "object",
  additionalProperties: text,
};
const pageOf = (item: Schema) =>
  object({
    rows: array(item),
    total: integer,
    page: integer,
    pages: integer,
    size: integer,
  });
const deliveryWorker = object({ id: uuid, name: text });
const saleState = object({ id: uuid, status: saleStatus });
const schemas: Record<string, SchemaObject> = {
  AccountProfile: profile,
  CurrentAccountProfile: object({
    ...profile.properties,
    isSeller: {
      type: "boolean",
      description:
        "Whether Loobies has received and credited at least one sale, or has a previously published sale.",
    },
  }),
  DeliveryTask: object({
    id: uuid,
    referenceId: uuid,
    referenceStatus: text,
    workerId: uuid,
    kind: strings(
      "sale_pickup",
      "order_delivery",
      "rental_delivery",
      "rental_return",
    ),
    taskStatus: strings("pending", "in_progress", "completed", "refused"),
    assignedAt: date,
    startedAt: nullable(date),
    completedAt: nullable(date),
    notes: nullable(text),
    address: text,
    method: nullable(strings("pickup", "dropoff")),
    customerName: text,
    customerPhone: nullable(text),
    saleRequest: nullable(
      object({
        name: text,
        description: nullable(text),
        condition: strings("NEW", "USED"),
        stock: integer,
        minAge: integer,
        maxAge: integer,
        minHeight: integer,
        maxHeight: integer,
        minPoints: points,
        maxPoints: points,
        finalPoints: nullable(points),
        images: array(uuid),
      }),
    ),
  }),
  WorkflowNotification: object({
    id: uuid,
    kind: strings("sale_request", "order", "rental", "topup"),
    referenceId: uuid,
    status: text,
    details: workflowDetails,
    createdAt: date,
    readAt: nullable(date),
  }),
  OtpChallenge: otpChallenge,
  RegistrationResult: {
    allOf: [
      ref("AccountProfile"),
      object({
        verification: {
          ...nullable(otpChallenge),
          description:
            "Initial contact verification. If delivery is unavailable, retry using password login after the OTP cooldown.",
        },
      }),
    ],
  },
  LoginResult: {
    description:
      "Returns session tokens for a verified contact, or a one-time registration verification challenge for an unverified contact.",
    oneOf: [ref("SessionTokens"), ref("OtpChallenge")],
  },
  AccountActionChallenge: object({ ...challenge, message: text }),
  AccountChanged: object({
    changed: { ...yes, enum: [true] },
    signInRequired: { ...yes, enum: [true] },
  }),
  SessionTokens: object({
    accessToken: text,
    refreshToken: text,
    tokenType: strings("Bearer"),
    expiresAt: date,
    refreshExpiresAt: date,
    user: ref("AccountProfile"),
  }),
  SaleRequestEntity: object(
    {
      ...saleRequest,
      images: array(object({ id: uuid, storageKey: text, sortOrder: integer })),
      seller: {
        allOf: [
          ref("AccountProfile"),
          object({
            status: strings("ACTIVE", "INACTIVE", "SUSPENDED"),
            createdAt: date,
            updatedAt: date,
            deletedAt: nullable(date),
            authVersion: integer,
          }),
        ],
      },
    },
    Object.keys(saleRequest),
  ),
  MySaleRequests: object({
    requests: array(ref("SaleRequestEntity")),
    transactions: array(ref("WalletTransactionDto")),
    balance: points,
  }),
  AdminSaleRequests: object({
    rows: array(ref("SaleRequestEntity")),
    total: integer,
    page: integer,
    pages: integer,
    size: integer,
  }),
  SaleReceipt: object({
    id: uuid,
    status: strings("RECEIVED"),
    finalPoints: points,
  }),
  SalePublication: object({
    id: uuid,
    status: strings("PUBLISHED"),
    productId: uuid,
  }),
  BundleOptions: object({
    ages: array(object({ id: uuid, name: text, min: integer, max: integer })),
    products: array(
      object({
        id: uuid,
        name: text,
        variantId: uuid,
        price: points,
        availableStock: integer,
        ageId: uuid,
        minHeight: nullable(integer),
        maxHeight: nullable(integer),
      }),
    ),
  }),
};

const jsonResponses: Record<string, Schema> = {
  "get /admin/settings": settings,
  "put /admin/settings/{section}": settings,
  "get /admin/overview": object({
    confirmed: integer,
    items: integer,
    points,
    users: integer,
    listings: integer,
    active: integer,
    daysData: array(
      object({ day: { ...text, format: "date" }, count: integer }),
    ),
    recent: array(
      object({
        id: uuid,
        createdAt: date,
        status: text,
        totalPoints: points,
        customer: text,
        quantity: integer,
      }),
    ),
    tasks: array(ref("AdminTaskDto")),
    conditions: array({
      type: "array",
      items: { oneOf: [text, integer] },
      minItems: 2,
      maxItems: 2,
      description: "Pairs of condition name and item count, in that order.",
    }),
    services: array(
      object({
        type: strings("rentals", "subscriptions", "bundles"),
        count: integer,
      }),
    ),
  }),
  "get /sizes": array(
    object({
      id: uuid,
      code: text,
      label: text,
      minAge: integer,
      maxAge: integer,
      minHeight: nullable(integer),
      maxHeight: nullable(integer),
    }),
  ),
  "get /pickup-locations": array(
    object({ id: uuid, name: text, address: text }),
  ),
  "patch /me/children/{id}": object({
    id: uuid,
    nickname: text,
    birthMonth: { ...text, format: "date" },
    heightCm: nullable(integer),
    style: nullable(text),
    archivedAt: nullable(date),
  }),
  "get /favorites": array(
    object({
      productId: uuid,
      name: nullable(text),
      available: { type: "boolean" },
    }),
  ),
  "get /admin/rentals/models": array(rentalModel),
  "post /admin/rentals/models": rentalModel,
  "get /admin/rentals/options": array(rentalOption),
  "post /admin/rentals/options": rentalOption,
  "get /admin/rentals/units": array(
    object({
      id: uuid,
      assetCode: text,
      garmentModelId: uuid,
      sizeId: uuid,
      productVariantId: nullable(uuid),
      condition: text,
      soldAt: nullable(date),
    }),
  ),
  "post /admin/rentals/units": object({ id: uuid }),
  "patch /admin/sale-requests/{id}": ref("SaleRequestEntity"),
  "get /health/live": object({ status: strings("ok") }),
  "get /health": object({ status: strings("ok"), database: strings("up") }),
  "get /version": object({ version: text, commit: text }),
  "post /api/v1/auth/register": ref("RegistrationResult"),
  "get /api/v1/me": ref("CurrentAccountProfile"),
  "patch /api/v1/me": ref("CurrentAccountProfile"),
  "post /api/v1/auth/login/email": ref("LoginResult"),
  "post /api/v1/auth/login/phone": ref("LoginResult"),
  "post /api/v1/auth/otp/resend": ref("OtpChallenge"),
  "post /api/v1/auth/otp/verify": ref("SessionTokens"),
  "post /api/v1/auth/refresh": ref("SessionTokens"),
  ...Object.fromEntries(
    [
      "password-reset/request",
      "email-change/request",
      "phone-change/request",
    ].map((path) => [
      "post /api/v1/auth/" + path,
      ref("AccountActionChallenge"),
    ]),
  ),
  ...Object.fromEntries(
    [
      "password-reset/complete",
      "password/change",
      "email-change/complete",
      "phone-change/complete",
    ].map((path) => ["post /api/v1/auth/" + path, ref("AccountChanged")]),
  ),
  "post /cart/merge": ref("CartViewDto"),
  "put /favorites/{id}": object({ productId: uuid }),
  "get /favorites/rentals": array(
    object({
      garmentModelId: uuid,
      offerType: strings("rental"),
      name: nullable(text),
      available: { type: "boolean" },
    }),
  ),
  "put /favorites/rentals/{id}": object({
    garmentModelId: uuid,
    offerType: strings("rental"),
  }),
  "get /admin/boxes/options": ref("BundleOptions"),
  "patch /admin/rentals/units/{id}/keep-price": object({
    id: uuid,
    keepPricePoints: points,
  }),
  "post /admin/rentals/units/{id}/care": object({ id: uuid, condition: text }),
  "get /me/sale-requests": ref("MySaleRequests"),
  "post /me/sale-requests": ref("SaleRequestEntity"),
  "get /me/sale-requests/{id}": ref("SaleRequestEntity"),
  "get /me/sale-requests/{id}/history": array(
    object({
      status: saleStatus,
      details: workflowDetails,
      createdAt: date,
    }),
  ),
  "post /me/sale-requests/{id}/accept-price": ref("SaleRequestEntity"),
  "post /me/sale-requests/{id}/reject-price": saleState,
  "put /admin/sale-requests/{id}/preparation": saleState,
  "get /admin/delivery-workers": array(deliveryWorker),
  "post /admin/delivery-workers": deliveryWorker,
  "get /admin/delivery-tasks": pageOf(ref("DeliveryTask")),
  "get /delivery/tasks": pageOf(ref("DeliveryTask")),
  "get /delivery/tasks/{id}": ref("DeliveryTask"),
  "post /delivery/tasks/{id}/start": ref("DeliveryTask"),
  "post /delivery/tasks/{id}/confirm-receipt": ref("SaleReceipt"),
  "post /delivery/tasks/{id}/refuse-receipt": ref("DeliveryTask"),
  "post /delivery/tasks/{id}/complete": ref("DeliveryTask"),
  "put /admin/sale-requests/{id}/assignment": ref("DeliveryTask"),
  "put /admin/orders/{id}/assignment": ref("DeliveryTask"),
  "put /admin/rentals/{id}/assignment": ref("DeliveryTask"),
  "put /admin/rentals/{id}/return-assignment": ref("DeliveryTask"),
  "get /notifications": pageOf(ref("WorkflowNotification")),
  "get /notifications/unread-count": object({ unreadCount: integer }),
  "post /admin/sale-requests/{id}/publish": ref("SalePublication"),
  "get /admin/sale-requests": ref("AdminSaleRequests"),
  "get /admin/sale-requests/{id}": ref("SaleRequestEntity"),
};

const mediaPaths = new Set([
  "/delivery/tasks/{id}/images/{imageId}",
  "/media/{collection}/{filename}",
  "/admin/products/{id}/images/{image}",
  "/admin/rentals/models/{id}/image",
  "/admin/boxes/{id}/image",
  "/me/sale-requests/{id}/images/{image}",
  "/point-topups/{id}/proof",
]);
const imageContent = Object.fromEntries(
  ["jpeg", "png", "webp", "gif"].map((mime) => [
    "image/" + mime,
    { schema: { ...text, format: "binary" } },
  ]),
);

export function documentApiContracts(document: OpenAPIObject) {
  document.components ??= {};
  document.components.schemas ??= {};
  Object.assign(document.components.schemas, schemas);
  document.components.schemas.CartLineDto = {
    oneOf: [
      object(
        {
          kind: strings("sale"),
          variantId: uuid,
          productId: uuid,
          quantity: { ...integer, minimum: 1, maximum: 1000, default: 1 },
        },
        ["kind", "variantId"],
      ),
      object(
        {
          kind: strings("bundle"),
          bundleId: uuid,
          quantity: { ...integer, enum: [1] },
        },
        ["kind", "bundleId"],
      ),
      object(
        {
          kind: strings("rental"),
          priceOptionId: uuid,
          sizeId: uuid,
          childId: uuid,
          quantity: { ...integer, enum: [1] },
        },
        ["kind", "priceOptionId", "sizeId"],
      ),
      object(
        {
          kind: strings("subscription"),
          planId: uuid,
          sizeId: uuid,
          childId: uuid,
          quantity: { ...integer, enum: [1] },
        },
        ["kind", "planId", "sizeId"],
      ),
    ].map((schema) => ({ ...schema, additionalProperties: false })),
    description:
      "Select fields according to kind. A child is required for rental and subscription at checkout.",
  };
  document.components.schemas.ResetRequestDto = {
    oneOf: [
      object({ email: { ...text, format: "email", maxLength: 255 } }),
      object({ phoneNumber: text }),
    ].map((schema) => ({ ...schema, additionalProperties: false })),
    description: "Provide exactly one identifier.",
  };
  const requestId = {
    name: "X-Request-Id",
    in: "header" as const,
    required: false,
    description:
      "Optional tracing ID. The server generates one when omitted or invalid.",
    schema: { ...text, maxLength: 128, pattern: "^[a-zA-Z0-9._-]+$" },
  };
  const traceHeader = { description: "Request correlation ID.", schema: text };
  const errorContent = { "application/json": { schema: ref("ApiError") } };
  const errorResponse = document.components.responses?.ApiError;
  if (errorResponse && !("$ref" in errorResponse)) {
    errorResponse.headers = { "X-Request-Id": traceHeader };
  }
  for (const [path, methods] of Object.entries(document.paths)) {
    for (const method of [
      "get",
      "post",
      "put",
      "patch",
      "delete",
      "head",
      "options",
    ] as const) {
      const operation = methods?.[method];
      if (!operation) continue;
      operation.parameters ??= [];
      operation.parameters.push(requestId);
      for (const parameter of operation.parameters) {
        if (
          "$ref" in parameter ||
          parameter.in !== "query" ||
          !parameter.schema ||
          "$ref" in parameter.schema
        )
          continue;
        if (
          ["page", "size", "days"].includes(parameter.name) &&
          typeof parameter.schema.default === "number"
        ) {
          parameter.schema.type = "integer";
          parameter.required = false;
        }
      }
      const body = operation.requestBody;
      if (body && !("$ref" in body)) {
        if (method === "patch" && path === "/admin/sale-requests/{id}") {
          body.content["multipart/form-data"] = {
            schema: {
              allOf: [
                ref("UpdateAdminSaleRequestDto"),
                object(
                  {
                    images: array({ ...text, format: "binary" }),
                  },
                  [],
                ),
              ],
            },
          };
        }
        if (method === "post" && path === "/point-topups") {
          body.content["application/json"] = {
            schema: object({
              amountSyp: points,
              reference: { ...text, maxLength: 150 },
            }),
          };
        }
      }
      if (
        ["post", "put", "patch", "delete"].includes(method) &&
        !operation.requestBody
      ) {
        operation.description = [operation.description, "No request body."]
          .filter(Boolean)
          .join(" ");
      }
      if (operation.security?.length) {
        operation.responses["401"] ??= {
          description: "A valid Bearer access token is required.",
        };
        if (path.startsWith("/admin/")) {
          operation.responses["403"] ??= {
            description: "Administrator permissions are required.",
          };
        }
      }
      for (const [status, response] of Object.entries(operation.responses)) {
        if (!response || "$ref" in response) continue;
        response.headers = { ...response.headers, "X-Request-Id": traceHeader };
        if (/^[45]/.test(status)) response.content ??= errorContent;
        if (!status.startsWith("2") || status === "204") continue;
        const schema = jsonResponses[method + " " + path];
        if (schema) response.content = { "application/json": { schema } };
        if (method === "get" && path === "/") {
          response.content = { "text/html": { schema: text } };
        }
        if (method === "get" && mediaPaths.has(path)) {
          response.content = imageContent;
          response.headers["Content-Disposition"] = {
            schema: { ...text, example: "inline" },
          };
          response.headers["X-Content-Type-Options"] = {
            schema: { ...text, example: "nosniff" },
          };
          if (path !== "/media/{collection}/{filename}") {
            response.headers["Cache-Control"] = {
              schema: { ...text, example: "no-store" },
            };
          }
        }
      }
    }
  }
}
