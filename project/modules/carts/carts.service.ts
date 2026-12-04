import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import { createHash } from "node:crypto";
import { ChildrenService } from "../children/children.service.js";
import { SaleBundlesService } from "../boxes/sale-bundles.service.js";
import { addPoints, multiplyPoints } from "../../common/decimal.js";
import type { CartLineDto, CartMergeDto, CartLineViewDto } from "./cart.dto.js";
@Injectable()
export class CartsService {
  constructor(
    private readonly db: DataSource,
    private readonly children: ChildrenService,
    private readonly bundles: SaleBundlesService,
  ) {}
  private hash(v: unknown) {
    return createHash("sha256").update(JSON.stringify(v)).digest("hex");
  }
  private async cart(m: EntityManager, user: string) {
    await m.query(
      `INSERT INTO carts(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING`,
      [user],
    );
    const [c] = await m.query(
      `SELECT id FROM carts WHERE user_id=$1 FOR UPDATE`,
      [user],
    );
    return c.id as string;
  }
  async checkoutLines(m: EntityManager, user: string) {
    const id = await this.cart(m, user);
    return m.query(
      `SELECT id,kind,selection,quantity FROM cart_lines WHERE cart_id=$1 ORDER BY id`,
      [id],
    );
  }
  async clearIn(m: EntityManager, user: string) {
    const id = await this.cart(m, user);
    await m.query(`DELETE FROM cart_lines WHERE cart_id=$1`, [id]);
  }
  private async selection(m: EntityManager, user: string, d: CartLineDto) {
    const allowed: Record<string, string[]> = {
      sale: ["variantId", "productId"],
      bundle: ["bundleId"],
      rental: ["priceOptionId", "sizeId", "childId"],
      subscription: ["planId", "sizeId", "childId"],
    };
    const required: Record<string, string[]> = {
      sale: ["variantId"],
      bundle: ["bundleId"],
      rental: ["priceOptionId", "sizeId"],
      subscription: ["planId", "sizeId"],
    };
    const body = d as unknown as Record<string, unknown>,
      selection: Record<string, string> = {};
    for (const [field, value] of Object.entries(body)) {
      if (value === undefined || field === "kind" || field === "quantity")
        continue;
      if (!allowed[d.kind].includes(field) || typeof value !== "string")
        throw new BadRequestException(
          "Field does not belong to this cart item",
        );
      selection[field] = value.toLowerCase();
    }
    if (required[d.kind].some((f) => !selection[f]))
      throw new BadRequestException("Cart item selection is incomplete");
    if (d.kind !== "sale" && d.quantity !== undefined && d.quantity !== 1)
      throw new BadRequestException("Services and bundles have quantity one");
    if (selection.childId)
      await this.children.requireOwned(m, selection.childId, user);
    if (d.kind === "sale") {
      const [variant] = await m.query(
        `SELECT v.product_id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p.status='ACTIVE' AND p."deletedAt" IS NULL`,
        [selection.variantId],
      );
      if (
        !variant ||
        (selection.productId && selection.productId !== variant.product_id)
      )
        throw new NotFoundException("Product variant not found");
      selection.productId = variant.product_id;
    }
    const candidate = {
      id: "",
      kind: d.kind,
      selection,
      quantity: d.quantity ?? 1,
    };
    const priced = await this.price(m, candidate);
    if (!priced.available)
      throw new ConflictException("Selection is not currently available");
    return selection;
  }
  async put(user: string, d: CartLineDto) {
    await this.db.transaction(async (m) => {
      const cart = await this.cart(m, user),
        selection = await this.selection(m, user, d);
      await this.upsert(m, cart, d.kind, selection, d.quantity ?? 1, false);
    });
    return this.get(user);
  }
  private async upsert(
    m: EntityManager,
    cart: string,
    kind: string,
    selection: Record<string, string>,
    quantity: number,
    merge: boolean,
  ) {
    const ordered = Object.fromEntries(
        Object.entries(selection).sort(([a], [b]) => a.localeCompare(b)),
      ),
      fingerprint = this.hash([kind, ordered]);
    const [existing] = await m.query(
      `SELECT id,quantity FROM cart_lines WHERE cart_id=$1 AND fingerprint=$2`,
      [cart, fingerprint],
    );
    if (existing) {
      const next =
        merge && kind === "sale" ? existing.quantity + quantity : quantity;
      if (next > 1000)
        throw new BadRequestException("Cart quantity limit exceeded");
      await m.query(`UPDATE cart_lines SET quantity=$2 WHERE id=$1`, [
        existing.id,
        next,
      ]);
    } else {
      const [{ count }] = await m.query(
        `SELECT count(*)::int AS count FROM cart_lines WHERE cart_id=$1`,
        [cart],
      );
      if (count >= 100)
        throw new BadRequestException("Cart line limit reached");
      await m.query(
        `INSERT INTO cart_lines(cart_id,kind,selection,fingerprint,quantity) VALUES($1,$2,$3::jsonb,$4,$5)`,
        [cart, kind, JSON.stringify(ordered), fingerprint, quantity],
      );
    }
    await m.query(`UPDATE carts SET updated_at=now() WHERE id=$1`, [cart]);
  }
  async merge(user: string, d: CartMergeDto, key: string) {
    await this.db.transaction(async (m) => {
      const cart = await this.cart(m, user),
        hash = this.hash(d.lines),
        [previous] = await m.query(
          `SELECT request_hash FROM cart_merges WHERE cart_id=$1 AND request_key=$2`,
          [cart, key],
        );
      if (previous) {
        if (previous.request_hash !== hash)
          throw new ConflictException("Merge key belongs to another payload");
        return;
      }
      for (const line of d.lines)
        await this.upsert(
          m,
          cart,
          line.kind,
          await this.selection(m, user, line),
          line.quantity ?? 1,
          true,
        );
      await m.query(
        `INSERT INTO cart_merges(cart_id,request_key,request_hash) VALUES($1,$2,$3)`,
        [cart, key, hash],
      );
    });
    return this.get(user);
  }
  async replace(user: string, id: string, d: CartLineDto) {
    await this.db.transaction(async (m) => {
      const cart = await this.cart(m, user),
        [old] = await m.query(
          `SELECT id FROM cart_lines WHERE id=$1 AND cart_id=$2`,
          [id, cart],
        );
      if (!old) throw new NotFoundException("Cart item not found");
      const selection = await this.selection(m, user, d),
        ordered = Object.fromEntries(
          Object.entries(selection).sort(([a], [b]) => a.localeCompare(b)),
        ),
        fingerprint = this.hash([d.kind, ordered]);
      await m.query(
        `UPDATE cart_lines SET kind=$2,selection=$3::jsonb,fingerprint=$4,quantity=$5 WHERE id=$1`,
        [id, d.kind, JSON.stringify(ordered), fingerprint, d.quantity ?? 1],
      );
    });
    return this.get(user);
  }
  async remove(user: string, id: string) {
    await this.db.transaction(async (m) => {
      const cart = await this.cart(m, user),
        [line] = await m.query(
          `SELECT id FROM cart_lines WHERE cart_id=$1 AND id=$2`,
          [cart, id],
        );
      if (!line) throw new NotFoundException("Cart item not found");
      await m.query(`DELETE FROM cart_lines WHERE id=$1`, [id]);
    });
  }
  async clear(user: string) {
    await this.db.transaction((m) => this.clearIn(m, user));
  }
  async get(user: string) {
    const rows = await this.db.query(
      `SELECT l.id,l.kind,l.selection,l.quantity FROM cart_lines l JOIN carts c ON c.id=l.cart_id WHERE c.user_id=$1 ORDER BY l.id LIMIT 100`,
      [user],
    );
    const lines: CartLineViewDto[] = await Promise.all(
      rows.map(
        (r: {
          id: string;
          kind: string;
          selection: Record<string, string>;
          quantity: number;
        }) => this.price(this.db.manager, r),
      ),
    );
    return {
      lines,
      totalPoints: lines.reduce(
        (sum, r) => addPoints(sum, r.subtotalPoints ?? "0"),
        "0",
      ),
      hasUnavailable: lines.some((r) => !r.available),
    };
  }
  private async price(
    m: EntityManager,
    line: {
      id: string;
      kind: string;
      selection: Record<string, string>;
      quantity: number;
    },
  ): Promise<CartLineViewDto> {
    const s = line.selection;
    let row: { name: string; price: string; available: boolean } | undefined;
    if (line.kind === "sale") {
      [row] = await m.query(
        `SELECT p.name,v.price_points AS price,v.available_qty>=$2 AS available FROM product_variants v JOIN products p ON p.id=v.product_id JOIN sizes z ON z.id=v.size_id WHERE v.id=$1 AND ($3::uuid IS NULL OR p.id=$3) AND p.status='ACTIVE' AND p."deletedAt" IS NULL AND z.is_active`,
        [s.variantId, line.quantity, s.productId ?? null],
      );
    } else if (line.kind === "bundle") {
      try {
        const b = await this.bundles.detail(s.bundleId, m);
        row = { name: b.name, price: b.finalPrice, available: b.available };
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
      }
    } else if (line.kind === "rental") {
      [row] = await m.query(
        `SELECT g.name,o.price_points AS price,EXISTS(SELECT 1 FROM garment_units u WHERE u.garment_model_id=g.id AND u.size_id=$2 AND u.sold_at IS NULL AND u.condition_status IN ('NEW','GOOD') AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE'))) AS available FROM rental_price_options o JOIN garment_models g ON g.id=o.garment_model_id JOIN sizes z ON z.id=$2 WHERE o.id=$1 AND o.active AND g.status='ACTIVE' AND z.is_active`,
        [s.priceOptionId, s.sizeId],
      );
    } else {
      [row] = await m.query(
        `SELECT p.name,p.period_price_points AS price,(SELECT count(*) FROM garment_units u JOIN garment_models g ON g.id=u.garment_model_id WHERE u.size_id=$2 AND g.status='ACTIVE' AND u.sold_at IS NULL AND u.condition_status IN ('NEW','GOOD') AND NOT EXISTS(SELECT 1 FROM garment_allocations a WHERE a.garment_unit_id=u.id AND a.status IN ('RESERVED','ACTIVE')))>=p.item_count AS available FROM plans p JOIN plan_sizes ps ON ps.plan_id=p.id JOIN sizes z ON z.id=ps.size_id WHERE p.id=$1 AND ps.size_id=$2 AND p.status='ACTIVE' AND z.is_active`,
        [s.planId, s.sizeId],
      );
    }
    return {
      ...line,
      title: row?.name ?? null,
      unitPricePoints: row?.price ?? null,
      subtotalPoints: row ? multiplyPoints(row.price, line.quantity) : null,
      available: row?.available ?? false,
    };
  }
  favorites(user: string) {
    return this.db.query(
      `SELECT f.product_id AS "productId",CASE WHEN p.status='ACTIVE' AND p."deletedAt" IS NULL THEN p.name ELSE NULL END AS name,p.status='ACTIVE' AND p."deletedAt" IS NULL AS available FROM favorite_products f JOIN products p ON p.id=f.product_id WHERE f.user_id=$1 ORDER BY f.created_at DESC,f.product_id LIMIT 1000`,
      [user],
    );
  }
  async favorite(user: string, product: string) {
    const [p] = await this.db.query(
      `SELECT id FROM products WHERE id=$1 AND status='ACTIVE' AND "deletedAt" IS NULL`,
      [product],
    );
    if (!p) throw new NotFoundException("Product not found");
    await this.db.query(
      `INSERT INTO favorite_products(user_id,product_id) VALUES($1,$2) ON CONFLICT DO NOTHING`,
      [user, product],
    );
    return { productId: product };
  }
  async unfavorite(user: string, product: string) {
    await this.db.query(
      `DELETE FROM favorite_products WHERE user_id=$1 AND product_id=$2`,
      [user, product],
    );
  }

  private readonly publishedRental = `g.status='ACTIVE'
    AND EXISTS (SELECT 1 FROM rental_price_options o WHERE o.garment_model_id=g.id AND o.active)
    AND EXISTS (SELECT 1 FROM garment_units u JOIN sizes s ON s.id=u.size_id
      WHERE u.garment_model_id=g.id AND s.is_active)`;

  rentalFavorites(user: string) {
    return this.db.query(
      `SELECT g.id AS "garmentModelId",'rental' AS "offerType",
         CASE WHEN ${this.publishedRental} THEN g.name END AS name,
         (${this.publishedRental}) AS available
       FROM favorite_rentals f JOIN garment_models g ON g.id=f.garment_model_id
       WHERE f.user_id=$1 ORDER BY f.created_at DESC,g.id LIMIT 1000`,
      [user],
    );
  }

  async favoriteRental(user: string, model: string) {
    const [available] = await this.db.query(
      `WITH visible AS (
         SELECT g.id FROM garment_models g WHERE g.id=$2 AND ${this.publishedRental}
       ), saved AS (
         INSERT INTO favorite_rentals(user_id,garment_model_id)
         SELECT $1,id FROM visible ON CONFLICT DO NOTHING
       )
       SELECT id FROM visible`,
      [user, model],
    );
    if (!available) throw new NotFoundException("Rental model not found");
    return { garmentModelId: model, offerType: "rental" };
  }

  async unfavoriteRental(user: string, model: string) {
    await this.db.query(
      "DELETE FROM favorite_rentals WHERE user_id=$1 AND garment_model_id=$2",
      [user, model],
    );
  }
}
