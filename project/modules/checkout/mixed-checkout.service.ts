import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { createHash } from "node:crypto";
import { lockFulfilment } from "../../common/fulfilment-lock.js";
import { addPoints, comparePoints } from "../../common/decimal.js";
import { OrderCheckoutService } from "../orders/order-checkout.service.js";
import { CreateAdminOrderDto } from "../orders/dto/create/create-admin-order.dto.js";
import { RentalsService } from "../rentals/rentals.service.js";
import { RentalInputDto } from "../rentals/rentals.dto.js";
import { SubscriptionsService } from "../subscriptions/subscriptions.service.js";
import { SubscribeDto } from "../subscriptions/subscriptions.dto.js";
import { CartsService } from "../carts/carts.service.js";
import { WalletsService } from "../wallets/wallets.service.js";
import type { MixedCheckoutDto } from "./mixed-checkout.dto.js";
@Injectable()
export class MixedCheckoutService {
  constructor(
    private readonly db: DataSource,
    private readonly orders: OrderCheckoutService,
    private readonly rentals: RentalsService,
    private readonly subscriptions: SubscriptionsService,
    private readonly carts: CartsService,
    private readonly wallets: WalletsService,
  ) {}
  private childKey(parent: string, kind: string, index: number) {
    const bytes = createHash("sha256")
      .update([parent, kind, index].join(":"))
      .digest()
      .subarray(0, 16);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const h = bytes.toString("hex");
    return [
      h.slice(0, 8),
      h.slice(8, 12),
      h.slice(12, 16),
      h.slice(16, 20),
      h.slice(20),
    ].join("-");
  }
  async create(user: string, d: MixedCheckoutDto, key: string) {
    if (
      d.useCart &&
      (d.items?.length ||
        d.bundleIds?.length ||
        d.rentals?.length ||
        d.subscriptions?.length)
    )
      throw new BadRequestException("Choose the saved cart or explicit items");
    const hash = createHash("sha256").update(JSON.stringify(d)).digest("hex");
    const id = await this.db.transaction(async (m) => {
      await lockFulfilment(m);
      await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, [
        `checkout:${user}:${key}`,
      ]);
      const [old] = await m.query(
        `SELECT id,request_hash FROM unified_checkouts WHERE user_id=$1 AND request_key=$2`,
        [user, key],
      );
      if (old) {
        if (old.request_hash !== hash)
          throw new ConflictException("Idempotency key payload differs");
        return old.id;
      }
      let items = d.items ?? [],
        bundles = d.bundleIds ?? [],
        rentals = d.rentals ?? [],
        subscriptions = d.subscriptions ?? [];
      if (d.useCart) {
        const lines = await this.carts.checkoutLines(m, user);
        items = [];
        bundles = [];
        rentals = [];
        subscriptions = [];
        for (const l of lines) {
          const s = l.selection;
          if (l.kind === "sale")
            items.push({
              productId: s.productId,
              variantId: s.variantId,
              quantity: l.quantity,
            });
          else if (l.kind === "bundle") bundles.push(s.bundleId);
          else if (l.kind === "rental") {
            if (!s.childId)
              throw new BadRequestException("Choose a child for each rental");
            rentals.push({
              priceOptionId: s.priceOptionId,
              sizeId: s.sizeId,
              childId: s.childId,
            });
          } else {
            if (!s.childId)
              throw new BadRequestException(
                "Choose a child for each subscription",
              );
            subscriptions.push({
              planId: s.planId,
              sizeId: s.sizeId,
              childId: s.childId,
            });
          }
        }
      }
      if (
        !items.length &&
        !bundles.length &&
        !rentals.length &&
        !subscriptions.length
      )
        throw new BadRequestException("Checkout is empty");
      if (subscriptions.length && !d.pickupLocationId)
        throw new BadRequestException(
          "Choose a pickup point for subscriptions",
        );
      if (
        items.length > 100 ||
        bundles.length > 10 ||
        rentals.length > 10 ||
        subscriptions.length > 10
      )
        throw new BadRequestException("Checkout size limit exceeded");
      await this.wallets.lockedBalance(m, user);
      const results: { kind: string; id: string; amount: string }[] = [];
      if (items.length) {
        const order = await this.orders.createIn(
          m,
          Object.assign(new CreateAdminOrderDto(), {
            items,
            userId: user,
            pickupLocationId: d.pickupLocationId,
            deliveryAddress: d.deliveryAddress,
          }),
          this.childKey(key, "sale", 0),
          user,
        );
        const [row] = await m.query(
          `SELECT total_points AS amount FROM orders WHERE id=$1`,
          [order],
        );
        results.push({ kind: "order", id: order, amount: row.amount });
      }
      for (const [i, bundleId] of bundles.entries()) {
        const order = await this.orders.createIn(
          m,
          Object.assign(new CreateAdminOrderDto(), {
            bundleId,
            userId: user,
            pickupLocationId: d.pickupLocationId,
            deliveryAddress: d.deliveryAddress,
          }),
          this.childKey(key, "bundle", i),
          user,
        );
        const [row] = await m.query(
          `SELECT total_points AS amount FROM orders WHERE id=$1`,
          [order],
        );
        results.push({ kind: "order", id: order, amount: row.amount });
      }
      for (const [i, r] of rentals.entries()) {
        const rental = await this.rentals.createIn(
          m,
          user,
          Object.assign(new RentalInputDto(), r, {
            pickupLocationId: d.pickupLocationId,
            deliveryAddress: d.deliveryAddress,
          }),
          this.childKey(key, "rental", i),
        );
        const [row] = await m.query(
          `SELECT charged_points AS amount FROM rentals WHERE id=$1`,
          [rental],
        );
        results.push({ kind: "rental", id: rental, amount: row.amount });
      }
      for (const [i, s] of subscriptions.entries()) {
        const sub = await this.subscriptions.createIn(
          m,
          user,
          Object.assign(new SubscribeDto(), s, {
            pickupLocationId: d.pickupLocationId,
          }),
          this.childKey(key, "subscription", i),
        );
        const [row] = await m.query(
          `SELECT charged_points AS amount FROM subscription_cycles WHERE subscription_id=$1 AND idempotency_key=$2`,
          [sub, this.childKey(key, "subscription", i)],
        );
        results.push({ kind: "subscription", id: sub, amount: row.amount });
      }
      const total = results.reduce((sum, r) => addPoints(sum, r.amount), "0");
      if (
        d.expectedTotalPoints !== undefined &&
        comparePoints(d.expectedTotalPoints, total) !== 0
      )
        throw new ConflictException(
          "Prices changed; refresh the checkout preview",
        );
      const [checkout] = await m.query(
        `INSERT INTO unified_checkouts(user_id,request_key,request_hash,total_points) VALUES($1,$2,$3,$4) RETURNING id`,
        [user, key, hash, total],
      );
      for (const [i, r] of results.entries())
        await m.query(
          `INSERT INTO checkout_results(checkout_id,ordinal,charged_points,order_id,rental_id,subscription_id) VALUES($1,$2,$3,$4,$5,$6)`,
          [
            checkout.id,
            i,
            r.amount,
            r.kind === "order" ? r.id : null,
            r.kind === "rental" ? r.id : null,
            r.kind === "subscription" ? r.id : null,
          ],
        );
      if (d.useCart) await this.carts.clearIn(m, user);
      return checkout.id;
    });
    return this.detail(user, id);
  }
  async detail(user: string, id: string) {
    const [c] = await this.db.query(
      `SELECT id,total_points AS "totalPoints",created_at AS "createdAt" FROM unified_checkouts WHERE id=$1 AND user_id=$2`,
      [id, user],
    );
    if (!c) throw new NotFoundException("Checkout not found");
    const results = await this.db.query(
      `SELECT CASE WHEN order_id IS NOT NULL THEN 'order' WHEN rental_id IS NOT NULL THEN 'rental' ELSE 'subscription' END AS kind,COALESCE(order_id,rental_id,subscription_id) AS "referenceId",charged_points AS "chargedPoints" FROM checkout_results WHERE checkout_id=$1 ORDER BY ordinal`,
      [id],
    );
    return { ...c, results };
  }
}
