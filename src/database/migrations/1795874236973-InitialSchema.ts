import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1795874236973 implements MigrationInterface {
    name = 'InitialSchema1795874236973'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."user_role_enum" AS ENUM('USER', 'ADMIN')`);
        await queryRunner.query(`CREATE TYPE "public"."user_status_enum" AS ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "phone_number" character varying(20) NOT NULL, "name" character varying(100) NOT NULL, "email" character varying(255) NOT NULL, "password_hash" character varying(255) NOT NULL, "role" "public"."user_role_enum" NOT NULL DEFAULT 'USER', "status" "public"."user_status_enum" NOT NULL DEFAULT 'ACTIVE', "locale" character varying(10) NOT NULL DEFAULT 'en', CONSTRAINT "UQ_17d1817f241f10a3dbafb169fd2" UNIQUE ("phone_number"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_users_phone_number" ON "users" ("phone_number") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_users_email" ON "users" ("email") `);
        await queryRunner.query(`CREATE TYPE "public"."wallet_entries_kind_enum" AS ENUM('TOPUP', 'TRADE_IN', 'ORDER_PAYMENT', 'SUBSCRIPTION', 'KEEP_PURCHASE', 'RENTAL')`);
        await queryRunner.query(`CREATE TABLE "wallet_entries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "kind" "public"."wallet_entries_kind_enum" NOT NULL, "delta_points" bigint NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "wallet_id" uuid NOT NULL, "point_topup_id" uuid, "trade_in_id" uuid, "order_id" uuid, "subscription_cycle_id" uuid, "keep_purchase_id" uuid, "rental_id" uuid, CONSTRAINT "REL_43c1fb355543103fbe4e541bec" UNIQUE ("point_topup_id"), CONSTRAINT "REL_0223f88ac2fb3baf1df6696a26" UNIQUE ("trade_in_id"), CONSTRAINT "CHK_wallet_entries_exactly_one_source" CHECK (num_nonnulls("point_topup_id", "trade_in_id", "order_id", "subscription_cycle_id", "keep_purchase_id", "rental_id") = 1), CONSTRAINT "CHK_wallet_entries_delta_points_sign" CHECK ((
    ("kind" IN ('TOPUP', 'TRADE_IN') AND "delta_points" > 0) OR
    ("kind" IN (
      'ORDER_PAYMENT',
      'SUBSCRIPTION',
      'KEEP_PURCHASE',
      'RENTAL'
    ) AND "delta_points" < 0)
  )), CONSTRAINT "CHK_wallet_entries_kind_source" CHECK ((
    ("kind" = 'TOPUP' AND "point_topup_id" IS NOT NULL) OR
    ("kind" = 'TRADE_IN' AND "trade_in_id" IS NOT NULL) OR
    ("kind" = 'ORDER_PAYMENT' AND "order_id" IS NOT NULL) OR
    ("kind" = 'SUBSCRIPTION' AND "subscription_cycle_id" IS NOT NULL) OR
    ("kind" = 'KEEP_PURCHASE' AND "keep_purchase_id" IS NOT NULL) OR
    ("kind" = 'RENTAL' AND "rental_id" IS NOT NULL)
  )), CONSTRAINT "PK_43159f70238df34adbec8b05505" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "wallets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "balance_points" bigint NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "REL_92558c08091598f7a4439586cd" UNIQUE ("user_id"), CONSTRAINT "CHK_wallets_balance_points_non_negative" CHECK ("balance_points" >= 0), CONSTRAINT "PK_8402e5df5a30a229380e83e4f7e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "trade_in_placements" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "trade_in_id" uuid NOT NULL, "product_variant_id" uuid, "garment_unit_id" uuid, "placed_by" uuid NOT NULL, CONSTRAINT "REL_fd117aabcb4edc6f09b7553567" UNIQUE ("trade_in_id"), CONSTRAINT "REL_52eafc7ee87862aa8efbf7b0bc" UNIQUE ("garment_unit_id"), CONSTRAINT "CHK_trade_in_placements_exactly_one_destination" CHECK ((CASE WHEN "product_variant_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "garment_unit_id" IS NULL THEN 0 ELSE 1 END) = 1), CONSTRAINT "PK_eb5faed07a4f7a321a9d29be8c4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."trade_ins_condition_enum" AS ENUM('NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR')`);
        await queryRunner.query(`CREATE TYPE "public"."trade_ins_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'RECEIVED', 'COMPLETED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "trade_ins" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "description" text NOT NULL, "condition" "public"."trade_ins_condition_enum" NOT NULL, "status" "public"."trade_ins_status_enum" NOT NULL, "received_at" TIMESTAMP WITH TIME ZONE, "awarded_points" bigint, "reviewed_at" TIMESTAMP WITH TIME ZONE, "rejection_reason" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, "size_id" uuid NOT NULL, "reviewed_by" uuid, CONSTRAINT "CHK_trade_ins_awarded_points_non_negative" CHECK ("awarded_points" IS NULL OR "awarded_points" >= 0), CONSTRAINT "CHK_trade_ins_description_not_empty" CHECK (length(trim("description")) > 0), CONSTRAINT "PK_c8a140d66bfb638010fbfe0b609" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."subscriptions_status_enum" AS ENUM('ACTIVE', 'PAUSED', 'CLOSED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "idempotency_key" uuid NOT NULL, "status" "public"."subscriptions_status_enum" NOT NULL, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "closed_at" TIMESTAMP WITH TIME ZONE, "child_id" uuid NOT NULL, "plan_id" uuid NOT NULL, "requested_size_id" uuid NOT NULL, CONSTRAINT "CHK_subscriptions_closed_at_consistency" CHECK ((status IN ('CLOSED', 'CANCELLED') AND closed_at IS NOT NULL)
   OR
   (status NOT IN ('CLOSED', 'CANCELLED') AND closed_at IS NULL)), CONSTRAINT "PK_a87248d73155605cf782be9ee5e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_subscriptions_child_idempotency" ON "subscriptions" ("child_id", "idempotency_key") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_subscriptions_one_open_per_child" ON "subscriptions" ("child_id") WHERE "closed_at" IS NULL`);
        await queryRunner.query(`CREATE TABLE "trade_in_photos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "storage_key" text NOT NULL, "sort_order" integer NOT NULL, "trade_in_id" uuid NOT NULL, CONSTRAINT "CHK_trade_in_photos_storage_key_not_empty" CHECK (length(trim("storage_key")) > 0), CONSTRAINT "CHK_trade_in_photos_sort_order_non_negative" CHECK ("sort_order" >= 0), CONSTRAINT "PK_e4acfa212a399828c67e04c6939" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."subscription_cycles_status_enum" AS ENUM('PENDING', 'CHARGED', 'FAILED')`);
        await queryRunner.query(`CREATE TABLE "subscription_cycles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "period_start" date NOT NULL, "period_end" date NOT NULL, "charged_points" bigint NOT NULL, "status" "public"."subscription_cycles_status_enum" NOT NULL, "subscription_id" uuid NOT NULL, CONSTRAINT "CHK_subscription_cycles_period_valid" CHECK ("period_start" < "period_end"), CONSTRAINT "CHK_subscription_cycles_charged_points_positive" CHECK ("charged_points" > 0), CONSTRAINT "PK_fd1c05aabb5b13b2563d60f42c1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_subscription_cycles_subscription_period_start" ON "subscription_cycles" ("subscription_id", "period_start") `);
        await queryRunner.query(`CREATE TYPE "public"."plans_status_enum" AS ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED')`);
        await queryRunner.query(`CREATE TABLE "plans" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" text NOT NULL, "period_price_points" bigint NOT NULL, "item_count" integer NOT NULL, "status" "public"."plans_status_enum" NOT NULL, CONSTRAINT "CHK_plans_item_count_positive" CHECK ("item_count" > 0), CONSTRAINT "CHK_plans_period_price_positive" CHECK ("period_price_points" > 0), CONSTRAINT "CHK_plans_name_not_empty" CHECK (length(trim("name")) > 0), CONSTRAINT "PK_3720521a81c7c24fe9b7202ba61" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "plan_sizes" ("plan_id" uuid NOT NULL, "size_id" uuid NOT NULL, CONSTRAINT "PK_696b09df74d2d5804cbc098e6c1" PRIMARY KEY ("plan_id", "size_id"))`);
        await queryRunner.query(`CREATE TYPE "public"."rentals_status_enum" AS ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'PICKED_UP', 'RETURNED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "rentals" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "idempotency_key" uuid NOT NULL, "pickup_address_snapshot" text NOT NULL, "charged_points" bigint NOT NULL, "status" "public"."rentals_status_enum" NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "ready_at" TIMESTAMP WITH TIME ZONE, "picked_up_at" TIMESTAMP WITH TIME ZONE, "returned_at" TIMESTAMP WITH TIME ZONE, "child_id" uuid NOT NULL, "garment_model_id" uuid NOT NULL, "size_id" uuid NOT NULL, "pickup_location_id" uuid NOT NULL, "picked_up_by" uuid, "returned_by" uuid, CONSTRAINT "CHK_rentals_returned_consistency" CHECK ((status <> 'RETURNED' OR
    (returned_at IS NOT NULL AND returned_by IS NOT NULL))), CONSTRAINT "CHK_rentals_picked_up_consistency" CHECK ((status <> 'PICKED_UP' OR
    (picked_up_at IS NOT NULL AND picked_up_by IS NOT NULL))), CONSTRAINT "CHK_rentals_charged_points_positive" CHECK ("charged_points" > 0), CONSTRAINT "PK_2b10d04c95a8bfe85b506ba52ba" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "sizes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" text NOT NULL, "label" text NOT NULL, "min_height_cm" smallint, "max_height_cm" smallint, "size_rank" integer NOT NULL, "is_active" boolean NOT NULL, CONSTRAINT "UQ_f716f1c41ffc0a1f6967825f643" UNIQUE ("code"), CONSTRAINT "UQ_a0c2a19d031cb43bc85c464aeb7" UNIQUE ("size_rank"), CONSTRAINT "CHK_sizes_height_range_valid" CHECK ("min_height_cm" IS NULL OR "max_height_cm" IS NULL OR "min_height_cm" <= "max_height_cm"), CONSTRAINT "CHK_sizes_max_height_non_negative" CHECK ("max_height_cm" IS NULL OR "max_height_cm" >= 0), CONSTRAINT "CHK_sizes_min_height_non_negative" CHECK ("min_height_cm" IS NULL OR "min_height_cm" >= 0), CONSTRAINT "CHK_sizes_label_not_empty" CHECK (length(trim("label")) > 0), CONSTRAINT "CHK_sizes_code_not_empty" CHECK (length(trim("code")) > 0), CONSTRAINT "PK_09ffc681886e25eb5ce3b319fab" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."point_topups_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED')`);
        await queryRunner.query(`CREATE TABLE "point_topups" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "payment_provider" text NOT NULL, "payment_reference" text NOT NULL, "amount_syp" numeric(14,2) NOT NULL, "status" "public"."point_topups_status_enum" NOT NULL, "credited_points" bigint, "reviewed_at" TIMESTAMP WITH TIME ZONE, "rejection_reason" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, "reviewed_by" uuid, CONSTRAINT "CHK_point_topups_credited_points_positive" CHECK ("credited_points" IS NULL OR "credited_points" > 0), CONSTRAINT "CHK_point_topups_amount_positive" CHECK ("amount_syp" > 0), CONSTRAINT "CHK_point_topups_reference_not_empty" CHECK (length(trim("payment_reference")) > 0), CONSTRAINT "CHK_point_topups_provider_not_empty" CHECK (length(trim("payment_provider")) > 0), CONSTRAINT "PK_bc34a5a690202f47a73ea487eb1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "pickup_locations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" text NOT NULL, "address" text NOT NULL, "is_active" boolean NOT NULL, CONSTRAINT "CHK_pickup_locations_address_not_empty" CHECK (length(trim("address")) > 0), CONSTRAINT "CHK_pickup_locations_name_not_empty" CHECK (length(trim("name")) > 0), CONSTRAINT "PK_ae21c8ae3c8da001fb6303b052c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "order_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "product_name_snapshot" text NOT NULL, "size_label_snapshot" text NOT NULL, "quantity" integer NOT NULL, "unit_price_points" bigint NOT NULL, "order_id" uuid NOT NULL, "product_variant_id" uuid NOT NULL, CONSTRAINT "CHK_order_items_unit_price_non_negative" CHECK ("unit_price_points" >= 0), CONSTRAINT "CHK_order_items_quantity_positive" CHECK ("quantity" > 0), CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."orders_status_enum" AS ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'PICKED_UP', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "idempotency_key" uuid NOT NULL, "pickup_address_snapshot" text NOT NULL, "status" "public"."orders_status_enum" NOT NULL DEFAULT 'PENDING', "total_points" bigint NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "ready_at" TIMESTAMP WITH TIME ZONE, "picked_up_at" TIMESTAMP WITH TIME ZONE, "user_id" uuid NOT NULL, "quote_id" uuid, "pickup_location_id" uuid NOT NULL, "picked_up_by" uuid, CONSTRAINT "REL_d6183642a34a405848c4926c11" UNIQUE ("quote_id"), CONSTRAINT "CHK_orders_total_points_non_negative" CHECK ("total_points" >= 0), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."order_drafts_source_enum" AS ENUM('CART', 'DIRECT')`);
        await queryRunner.query(`CREATE TABLE "order_drafts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source" "public"."order_drafts_source_enum" NOT NULL DEFAULT 'CART', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "REL_16f312853a33fc66c02dec260b" UNIQUE ("user_id"), CONSTRAINT "PK_ac50f75150170e6d4015a625cc6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "order_draft_items" ("draft_id" uuid NOT NULL, "product_variant_id" uuid NOT NULL, "quantity" integer NOT NULL, CONSTRAINT "CHK_order_draft_items_quantity_positive" CHECK ("quantity" > 0), CONSTRAINT "PK_08dfb91e71356709d1ad4397570" PRIMARY KEY ("draft_id", "product_variant_id"))`);
        await queryRunner.query(`CREATE TYPE "public"."garment_units_condition_status_enum" AS ENUM('NEW', 'GOOD', 'NEEDS_CLEANING', 'NEEDS_REPAIR', 'DAMAGED')`);
        await queryRunner.query(`CREATE TABLE "garment_units" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "asset_code" text NOT NULL, "condition_status" "public"."garment_units_condition_status_enum" NOT NULL DEFAULT 'NEEDS_CLEANING', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "garment_model_id" uuid NOT NULL, "size_id" uuid NOT NULL, CONSTRAINT "UQ_2dfb5d62c04a43ff718cd9054d6" UNIQUE ("asset_code"), CONSTRAINT "PK_188462c23b28de60e9fbfce2032" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."garment_models_status_enum" AS ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED')`);
        await queryRunner.query(`CREATE TABLE "garment_models" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" text NOT NULL, "description" text, "rental_price_points" bigint, "status" "public"."garment_models_status_enum" NOT NULL DEFAULT 'ACTIVE', CONSTRAINT "PK_b2f70d0e6ba63788b306d527419" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."garment_allocations_status_enum" AS ENUM('RESERVED', 'ACTIVE', 'RELEASED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "garment_allocations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "reserved_period" tstzrange NOT NULL, "status" "public"."garment_allocations_status_enum" NOT NULL DEFAULT 'RESERVED', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "released_at" TIMESTAMP WITH TIME ZONE, "garment_unit_id" uuid NOT NULL, "box_item_id" uuid, "rental_id" uuid, CONSTRAINT "REL_a23ba9ac53f162bbab1264cb7a" UNIQUE ("box_item_id"), CONSTRAINT "REL_0b5ff669215a34dc255ded5790" UNIQUE ("rental_id"), CONSTRAINT "CHK_garment_allocations_exactly_one_owner" CHECK ((CASE WHEN "box_item_id" IS NULL THEN 0 ELSE 1 END + CASE WHEN "rental_id" IS NULL THEN 0 ELSE 1 END) = 1), CONSTRAINT "PK_676125649d875fe997b4b314f84" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."care_events_kind_enum" AS ENUM('WASHED', 'DRY_CLEANED', 'IRONED', 'REPAIRED', 'INSPECTED', 'SANITIZED')`);
        await queryRunner.query(`CREATE TABLE "care_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "kind" "public"."care_events_kind_enum" NOT NULL, "notes" text, "occurred_at" TIMESTAMP WITH TIME ZONE NOT NULL, "garment_unit_id" uuid NOT NULL, "garment_allocation_id" uuid, "performed_by" uuid NOT NULL, CONSTRAINT "PK_c139722f42b8888e65f62c1ce6e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."exchanges_status_enum" AS ENUM('REQUESTED', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "exchanges" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status" "public"."exchanges_status_enum" NOT NULL DEFAULT 'REQUESTED', "requested_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "completed_at" TIMESTAMP WITH TIME ZONE, "old_box_id" uuid NOT NULL, "replacement_box_id" uuid, "requested_size_id" uuid NOT NULL, CONSTRAINT "REL_60df2378f67d50f311781a94ef" UNIQUE ("replacement_box_id"), CONSTRAINT "CHK_exchanges_completed_at_consistency" CHECK ((
    ("status" = 'COMPLETED' AND "completed_at" IS NOT NULL)
    OR
    ("status" <> 'COMPLETED' AND "completed_at" IS NULL)
  )), CONSTRAINT "PK_17ccd29473f939c68de98c2cea3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "children" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nickname" text NOT NULL, "birth_month" date NOT NULL, "height_cm" smallint, "style" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "CHK_children_nickname_not_empty" CHECK (length(trim(nickname)) > 0), CONSTRAINT "CHK_children_height_cm_positive" CHECK ("height_cm" > 0), CONSTRAINT "PK_8c5a7cbebf2c702830ef38d22b0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."products_condition_enum" AS ENUM('NEW', 'LIKE_NEW', 'GOOD', 'FAIR')`);
        await queryRunner.query(`CREATE TYPE "public"."products_status_enum" AS ENUM('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED')`);
        await queryRunner.query(`CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" text NOT NULL, "description" text, "condition" "public"."products_condition_enum" NOT NULL DEFAULT 'NEW', "status" "public"."products_status_enum" NOT NULL DEFAULT 'DRAFT', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."contact_us_platform_enum" AS ENUM('WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'TELEGRAM', 'WEBSITE', 'EMAIL')`);
        await queryRunner.query(`CREATE TABLE "contact_us" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "platform" "public"."contact_us_platform_enum" NOT NULL, "url" text NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "display_order" smallint NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid NOT NULL, "updated_by" uuid, CONSTRAINT "CHK_contact_us_display_order" CHECK ("display_order" >= 0), CONSTRAINT "PK_b61766a4d93470109266b976cfe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_contact_us_active_order" ON "contact_us" ("is_active", "display_order") `);
        await queryRunner.query(`CREATE TABLE "order_quote_items" ("quote_id" uuid NOT NULL, "product_variant_id" uuid NOT NULL, "quantity" integer NOT NULL, "unit_price_points" bigint NOT NULL, CONSTRAINT "PK_de17f47d532f0a392f004cc4a6a" PRIMARY KEY ("quote_id", "product_variant_id"))`);
        await queryRunner.query(`CREATE TYPE "public"."order_quotes_source_enum" AS ENUM('CART', 'DIRECT')`);
        await queryRunner.query(`CREATE TABLE "order_quotes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source" "public"."order_quotes_source_enum" NOT NULL DEFAULT 'CART', "total_points" bigint NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "CHK_order_quotes_expires_after_created" CHECK ("expires_at" > "created_at"), CONSTRAINT "CHK_order_quotes_total_points_non_negative" CHECK ("total_points" >= 0), CONSTRAINT "PK_6db79aeabf1624e9aa513c474ae" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "product_variants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "sku" text NOT NULL, "price_points" bigint NOT NULL, "available_qty" integer NOT NULL, "min_age_months" integer, "max_age_months" integer, "min_height_cm" smallint, "max_height_cm" smallint, "product_id" uuid NOT NULL, "size_id" uuid NOT NULL, CONSTRAINT "UQ_46f236f21640f9da218a063a866" UNIQUE ("sku"), CONSTRAINT "CHK_product_variants_available_qty_non_negative" CHECK ("available_qty" >= 0), CONSTRAINT "CHK_product_variants_price_points_positive" CHECK ("price_points" > 0), CONSTRAINT "PK_281e3f2c55652d6a22c0aa59fd7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_product_variants_product_id" ON "product_variants" ("product_id") `);
        await queryRunner.query(`CREATE TABLE "product_images" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "storage_key" text NOT NULL, "sort_order" integer NOT NULL, "product_id" uuid NOT NULL, CONSTRAINT "PK_1974264ea7265989af8392f63a1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "keep_purchases" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "charged_points" bigint NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "box_item_id" uuid NOT NULL, CONSTRAINT "REL_543103caafac29311cfb4616d0" UNIQUE ("box_item_id"), CONSTRAINT "PK_ced6743fd91bf1a21704d8b1f29" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "cart_items" ("cart_id" uuid NOT NULL, "product_variant_id" uuid NOT NULL, "quantity" integer NOT NULL, CONSTRAINT "PK_82627d8942a4e11a12d064a01f2" PRIMARY KEY ("cart_id", "product_variant_id"))`);
        await queryRunner.query(`CREATE TYPE "public"."boxes_status_enum" AS ENUM('PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP', 'RETURNED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "boxes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "pickup_address_snapshot" text NOT NULL, "status" "public"."boxes_status_enum" NOT NULL DEFAULT 'PREPARING', "ready_at" TIMESTAMP WITH TIME ZONE, "picked_up_at" TIMESTAMP WITH TIME ZONE, "returned_at" TIMESTAMP WITH TIME ZONE, "subscription_cycle_id" uuid NOT NULL, "size_id" uuid NOT NULL, "pickup_location_id" uuid NOT NULL, "picked_up_by" uuid, "returned_by" uuid, CONSTRAINT "PK_749574b01e0038dae8464fcb445" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "carts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "REL_2ec1c94a977b940d85a4f498ae" UNIQUE ("user_id"), CONSTRAINT "PK_b5f695a59f5ebb50af3c8160816" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."box_items_status_enum" AS ENUM('INCLUDED', 'KEPT', 'RETURNED')`);
        await queryRunner.query(`CREATE TABLE "box_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status" "public"."box_items_status_enum" NOT NULL DEFAULT 'INCLUDED', "box_id" uuid NOT NULL, CONSTRAINT "PK_2befcb5c0daf141402248fd2008" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "sessions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "token_digest" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "UQ_bcbdce9ff3c3365206b1022c000" UNIQUE ("token_digest"), CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "otp_challenges" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone_e164" text NOT NULL, "code_digest" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "attempt_count" integer NOT NULL, "consumed_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c34f21df6c8aa51229715452068" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" ADD CONSTRAINT "FK_6ad0981c6f01d566fa989bd3f74" FOREIGN KEY ("wallet_id") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" ADD CONSTRAINT "FK_43c1fb355543103fbe4e541bece" FOREIGN KEY ("point_topup_id") REFERENCES "point_topups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" ADD CONSTRAINT "FK_0223f88ac2fb3baf1df6696a26f" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" ADD CONSTRAINT "FK_8ef36da60f9f3ba35155d22c631" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" ADD CONSTRAINT "FK_31f9f131b48faf2d67696890e7f" FOREIGN KEY ("subscription_cycle_id") REFERENCES "subscription_cycles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" ADD CONSTRAINT "FK_87a355b54a98327ac13fc5dde40" FOREIGN KEY ("keep_purchase_id") REFERENCES "keep_purchases"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" ADD CONSTRAINT "FK_07399b06c7e2b007b9e7bfd1e6a" FOREIGN KEY ("rental_id") REFERENCES "rentals"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wallets" ADD CONSTRAINT "FK_92558c08091598f7a4439586cda" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" ADD CONSTRAINT "FK_fd117aabcb4edc6f09b75535677" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" ADD CONSTRAINT "FK_d8ea0b2919fdee3c3d481e38fad" FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" ADD CONSTRAINT "FK_52eafc7ee87862aa8efbf7b0bc2" FOREIGN KEY ("garment_unit_id") REFERENCES "garment_units"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" ADD CONSTRAINT "FK_6527f61316c2af60e8b5d0a2221" FOREIGN KEY ("placed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_ins" ADD CONSTRAINT "FK_666d23cf1d37d03b156b1759a01" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_ins" ADD CONSTRAINT "FK_dbf0679b07fffef8a316affee26" FOREIGN KEY ("size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_ins" ADD CONSTRAINT "FK_e86e1d174851d05250c1fb0abd8" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_d3d7b1e3ab09a0fa3c488b4d375" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_e45fca5d912c3a2fab512ac25dc" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_c2c17bf82fc09ba294bad3c6df3" FOREIGN KEY ("requested_size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "trade_in_photos" ADD CONSTRAINT "FK_3a845cae846fecd7c195e881263" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscription_cycles" ADD CONSTRAINT "FK_c549f670eaf0ad35f5898d90783" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "plan_sizes" ADD CONSTRAINT "FK_f713fae6102c3054f59a4ca961d" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "plan_sizes" ADD CONSTRAINT "FK_7771893709a6e6eefafeacb35b6" FOREIGN KEY ("size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "rentals" ADD CONSTRAINT "FK_0172e0c31bb2c1f56246701d567" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "rentals" ADD CONSTRAINT "FK_656f593f8288d166bb8af45ce82" FOREIGN KEY ("garment_model_id") REFERENCES "garment_models"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "rentals" ADD CONSTRAINT "FK_2ee452f898eeb0f2f88f2686f37" FOREIGN KEY ("size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "rentals" ADD CONSTRAINT "FK_a81088448a7088724715fcc3b0b" FOREIGN KEY ("pickup_location_id") REFERENCES "pickup_locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "rentals" ADD CONSTRAINT "FK_90f84e4d7c6f4fe379135d16f7b" FOREIGN KEY ("picked_up_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "rentals" ADD CONSTRAINT "FK_3be7551ec910d211bbd63961209" FOREIGN KEY ("returned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "point_topups" ADD CONSTRAINT "FK_f5db3d012ecab7da799e7e60c7b" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "point_topups" ADD CONSTRAINT "FK_5fb84594ff3e074d4e6b1c548e2" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_items" ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_items" ADD CONSTRAINT "FK_11836543386b9135a47d54cab70" FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_a922b820eeef29ac1c6800e826a" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_d6183642a34a405848c4926c116" FOREIGN KEY ("quote_id") REFERENCES "order_quotes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_7f853386819e901e1caafc8e437" FOREIGN KEY ("pickup_location_id") REFERENCES "pickup_locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_8ca827105040963809cd2bce017" FOREIGN KEY ("picked_up_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_drafts" ADD CONSTRAINT "FK_16f312853a33fc66c02dec260b6" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_draft_items" ADD CONSTRAINT "FK_50f584bebe36e7f297687281e36" FOREIGN KEY ("draft_id") REFERENCES "order_drafts"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_draft_items" ADD CONSTRAINT "FK_57ee2361e79ef51846cfa285a61" FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "garment_units" ADD CONSTRAINT "FK_e3bdb2b8f3e0c645f3433d27694" FOREIGN KEY ("garment_model_id") REFERENCES "garment_models"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "garment_units" ADD CONSTRAINT "FK_920b335532bd485f9798fd25dc4" FOREIGN KEY ("size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "garment_allocations" ADD CONSTRAINT "FK_f3ccd4695435421cbfb5c8a0051" FOREIGN KEY ("garment_unit_id") REFERENCES "garment_units"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "garment_allocations" ADD CONSTRAINT "FK_a23ba9ac53f162bbab1264cb7af" FOREIGN KEY ("box_item_id") REFERENCES "box_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "garment_allocations" ADD CONSTRAINT "FK_0b5ff669215a34dc255ded57905" FOREIGN KEY ("rental_id") REFERENCES "rentals"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "care_events" ADD CONSTRAINT "FK_0491c39f131abd9441b05ec975a" FOREIGN KEY ("garment_unit_id") REFERENCES "garment_units"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "care_events" ADD CONSTRAINT "FK_9e83de0d5f50582b5ebd4b5354c" FOREIGN KEY ("garment_allocation_id") REFERENCES "garment_allocations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "care_events" ADD CONSTRAINT "FK_0abf8c2b172a808224f13b744cf" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "exchanges" ADD CONSTRAINT "FK_e7728d1788c4c597f8df9144df6" FOREIGN KEY ("old_box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "exchanges" ADD CONSTRAINT "FK_60df2378f67d50f311781a94eff" FOREIGN KEY ("replacement_box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "exchanges" ADD CONSTRAINT "FK_634d0bfe56a326a78d2123575fd" FOREIGN KEY ("requested_size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "children" ADD CONSTRAINT "FK_644df4cc525729181dbee86a44d" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "contact_us" ADD CONSTRAINT "FK_52f96cee40df76330398c85c2c5" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "contact_us" ADD CONSTRAINT "FK_c1ae62f1a8eacfa639702f8e359" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_quote_items" ADD CONSTRAINT "FK_070c1880cef99cf256b10c45a4e" FOREIGN KEY ("quote_id") REFERENCES "order_quotes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_quote_items" ADD CONSTRAINT "FK_c86dc2956a57a61d2451fa77bb5" FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_quotes" ADD CONSTRAINT "FK_3e22484b5be1fee3953e78c0b56" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "product_variants" ADD CONSTRAINT "FK_6343513e20e2deab45edfce1316" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "product_variants" ADD CONSTRAINT "FK_bf3e96b7fc720a0ea3a81953373" FOREIGN KEY ("size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "product_images" ADD CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "keep_purchases" ADD CONSTRAINT "FK_543103caafac29311cfb4616d09" FOREIGN KEY ("box_item_id") REFERENCES "box_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cart_items" ADD CONSTRAINT "FK_6385a745d9e12a89b859bb25623" FOREIGN KEY ("cart_id") REFERENCES "carts"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cart_items" ADD CONSTRAINT "FK_de29bab7b2bb3b49c07253275f1" FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "boxes" ADD CONSTRAINT "FK_72c866225f203a32fb502fe9bef" FOREIGN KEY ("subscription_cycle_id") REFERENCES "subscription_cycles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "boxes" ADD CONSTRAINT "FK_d60f64d8927c0da1ab61530cd21" FOREIGN KEY ("size_id") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "boxes" ADD CONSTRAINT "FK_56b1ff8a1ba201321e8c913c9f6" FOREIGN KEY ("pickup_location_id") REFERENCES "pickup_locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "boxes" ADD CONSTRAINT "FK_0d3d79e0fb235caad8de73c5ed9" FOREIGN KEY ("picked_up_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "boxes" ADD CONSTRAINT "FK_9b9099ba8b8b3bc6452fdb14934" FOREIGN KEY ("returned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "carts" ADD CONSTRAINT "FK_2ec1c94a977b940d85a4f498aea" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "box_items" ADD CONSTRAINT "FK_657b5daf38e8a6dd1195cf8016a" FOREIGN KEY ("box_id") REFERENCES "boxes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "sessions" ADD CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "sessions" DROP CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19"`);
        await queryRunner.query(`ALTER TABLE "box_items" DROP CONSTRAINT "FK_657b5daf38e8a6dd1195cf8016a"`);
        await queryRunner.query(`ALTER TABLE "carts" DROP CONSTRAINT "FK_2ec1c94a977b940d85a4f498aea"`);
        await queryRunner.query(`ALTER TABLE "boxes" DROP CONSTRAINT "FK_9b9099ba8b8b3bc6452fdb14934"`);
        await queryRunner.query(`ALTER TABLE "boxes" DROP CONSTRAINT "FK_0d3d79e0fb235caad8de73c5ed9"`);
        await queryRunner.query(`ALTER TABLE "boxes" DROP CONSTRAINT "FK_56b1ff8a1ba201321e8c913c9f6"`);
        await queryRunner.query(`ALTER TABLE "boxes" DROP CONSTRAINT "FK_d60f64d8927c0da1ab61530cd21"`);
        await queryRunner.query(`ALTER TABLE "boxes" DROP CONSTRAINT "FK_72c866225f203a32fb502fe9bef"`);
        await queryRunner.query(`ALTER TABLE "cart_items" DROP CONSTRAINT "FK_de29bab7b2bb3b49c07253275f1"`);
        await queryRunner.query(`ALTER TABLE "cart_items" DROP CONSTRAINT "FK_6385a745d9e12a89b859bb25623"`);
        await queryRunner.query(`ALTER TABLE "keep_purchases" DROP CONSTRAINT "FK_543103caafac29311cfb4616d09"`);
        await queryRunner.query(`ALTER TABLE "product_images" DROP CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068"`);
        await queryRunner.query(`ALTER TABLE "product_variants" DROP CONSTRAINT "FK_bf3e96b7fc720a0ea3a81953373"`);
        await queryRunner.query(`ALTER TABLE "product_variants" DROP CONSTRAINT "FK_6343513e20e2deab45edfce1316"`);
        await queryRunner.query(`ALTER TABLE "order_quotes" DROP CONSTRAINT "FK_3e22484b5be1fee3953e78c0b56"`);
        await queryRunner.query(`ALTER TABLE "order_quote_items" DROP CONSTRAINT "FK_c86dc2956a57a61d2451fa77bb5"`);
        await queryRunner.query(`ALTER TABLE "order_quote_items" DROP CONSTRAINT "FK_070c1880cef99cf256b10c45a4e"`);
        await queryRunner.query(`ALTER TABLE "contact_us" DROP CONSTRAINT "FK_c1ae62f1a8eacfa639702f8e359"`);
        await queryRunner.query(`ALTER TABLE "contact_us" DROP CONSTRAINT "FK_52f96cee40df76330398c85c2c5"`);
        await queryRunner.query(`ALTER TABLE "children" DROP CONSTRAINT "FK_644df4cc525729181dbee86a44d"`);
        await queryRunner.query(`ALTER TABLE "exchanges" DROP CONSTRAINT "FK_634d0bfe56a326a78d2123575fd"`);
        await queryRunner.query(`ALTER TABLE "exchanges" DROP CONSTRAINT "FK_60df2378f67d50f311781a94eff"`);
        await queryRunner.query(`ALTER TABLE "exchanges" DROP CONSTRAINT "FK_e7728d1788c4c597f8df9144df6"`);
        await queryRunner.query(`ALTER TABLE "care_events" DROP CONSTRAINT "FK_0abf8c2b172a808224f13b744cf"`);
        await queryRunner.query(`ALTER TABLE "care_events" DROP CONSTRAINT "FK_9e83de0d5f50582b5ebd4b5354c"`);
        await queryRunner.query(`ALTER TABLE "care_events" DROP CONSTRAINT "FK_0491c39f131abd9441b05ec975a"`);
        await queryRunner.query(`ALTER TABLE "garment_allocations" DROP CONSTRAINT "FK_0b5ff669215a34dc255ded57905"`);
        await queryRunner.query(`ALTER TABLE "garment_allocations" DROP CONSTRAINT "FK_a23ba9ac53f162bbab1264cb7af"`);
        await queryRunner.query(`ALTER TABLE "garment_allocations" DROP CONSTRAINT "FK_f3ccd4695435421cbfb5c8a0051"`);
        await queryRunner.query(`ALTER TABLE "garment_units" DROP CONSTRAINT "FK_920b335532bd485f9798fd25dc4"`);
        await queryRunner.query(`ALTER TABLE "garment_units" DROP CONSTRAINT "FK_e3bdb2b8f3e0c645f3433d27694"`);
        await queryRunner.query(`ALTER TABLE "order_draft_items" DROP CONSTRAINT "FK_57ee2361e79ef51846cfa285a61"`);
        await queryRunner.query(`ALTER TABLE "order_draft_items" DROP CONSTRAINT "FK_50f584bebe36e7f297687281e36"`);
        await queryRunner.query(`ALTER TABLE "order_drafts" DROP CONSTRAINT "FK_16f312853a33fc66c02dec260b6"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_8ca827105040963809cd2bce017"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_7f853386819e901e1caafc8e437"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_d6183642a34a405848c4926c116"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_a922b820eeef29ac1c6800e826a"`);
        await queryRunner.query(`ALTER TABLE "order_items" DROP CONSTRAINT "FK_11836543386b9135a47d54cab70"`);
        await queryRunner.query(`ALTER TABLE "order_items" DROP CONSTRAINT "FK_145532db85752b29c57d2b7b1f1"`);
        await queryRunner.query(`ALTER TABLE "point_topups" DROP CONSTRAINT "FK_5fb84594ff3e074d4e6b1c548e2"`);
        await queryRunner.query(`ALTER TABLE "point_topups" DROP CONSTRAINT "FK_f5db3d012ecab7da799e7e60c7b"`);
        await queryRunner.query(`ALTER TABLE "rentals" DROP CONSTRAINT "FK_3be7551ec910d211bbd63961209"`);
        await queryRunner.query(`ALTER TABLE "rentals" DROP CONSTRAINT "FK_90f84e4d7c6f4fe379135d16f7b"`);
        await queryRunner.query(`ALTER TABLE "rentals" DROP CONSTRAINT "FK_a81088448a7088724715fcc3b0b"`);
        await queryRunner.query(`ALTER TABLE "rentals" DROP CONSTRAINT "FK_2ee452f898eeb0f2f88f2686f37"`);
        await queryRunner.query(`ALTER TABLE "rentals" DROP CONSTRAINT "FK_656f593f8288d166bb8af45ce82"`);
        await queryRunner.query(`ALTER TABLE "rentals" DROP CONSTRAINT "FK_0172e0c31bb2c1f56246701d567"`);
        await queryRunner.query(`ALTER TABLE "plan_sizes" DROP CONSTRAINT "FK_7771893709a6e6eefafeacb35b6"`);
        await queryRunner.query(`ALTER TABLE "plan_sizes" DROP CONSTRAINT "FK_f713fae6102c3054f59a4ca961d"`);
        await queryRunner.query(`ALTER TABLE "subscription_cycles" DROP CONSTRAINT "FK_c549f670eaf0ad35f5898d90783"`);
        await queryRunner.query(`ALTER TABLE "trade_in_photos" DROP CONSTRAINT "FK_3a845cae846fecd7c195e881263"`);
        await queryRunner.query(`ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_c2c17bf82fc09ba294bad3c6df3"`);
        await queryRunner.query(`ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_e45fca5d912c3a2fab512ac25dc"`);
        await queryRunner.query(`ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_d3d7b1e3ab09a0fa3c488b4d375"`);
        await queryRunner.query(`ALTER TABLE "trade_ins" DROP CONSTRAINT "FK_e86e1d174851d05250c1fb0abd8"`);
        await queryRunner.query(`ALTER TABLE "trade_ins" DROP CONSTRAINT "FK_dbf0679b07fffef8a316affee26"`);
        await queryRunner.query(`ALTER TABLE "trade_ins" DROP CONSTRAINT "FK_666d23cf1d37d03b156b1759a01"`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" DROP CONSTRAINT "FK_6527f61316c2af60e8b5d0a2221"`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" DROP CONSTRAINT "FK_52eafc7ee87862aa8efbf7b0bc2"`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" DROP CONSTRAINT "FK_d8ea0b2919fdee3c3d481e38fad"`);
        await queryRunner.query(`ALTER TABLE "trade_in_placements" DROP CONSTRAINT "FK_fd117aabcb4edc6f09b75535677"`);
        await queryRunner.query(`ALTER TABLE "wallets" DROP CONSTRAINT "FK_92558c08091598f7a4439586cda"`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" DROP CONSTRAINT "FK_07399b06c7e2b007b9e7bfd1e6a"`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" DROP CONSTRAINT "FK_87a355b54a98327ac13fc5dde40"`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" DROP CONSTRAINT "FK_31f9f131b48faf2d67696890e7f"`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" DROP CONSTRAINT "FK_8ef36da60f9f3ba35155d22c631"`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" DROP CONSTRAINT "FK_0223f88ac2fb3baf1df6696a26f"`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" DROP CONSTRAINT "FK_43c1fb355543103fbe4e541bece"`);
        await queryRunner.query(`ALTER TABLE "wallet_entries" DROP CONSTRAINT "FK_6ad0981c6f01d566fa989bd3f74"`);
        await queryRunner.query(`DROP TABLE "otp_challenges"`);
        await queryRunner.query(`DROP TABLE "sessions"`);
        await queryRunner.query(`DROP TABLE "box_items"`);
        await queryRunner.query(`DROP TYPE "public"."box_items_status_enum"`);
        await queryRunner.query(`DROP TABLE "carts"`);
        await queryRunner.query(`DROP TABLE "boxes"`);
        await queryRunner.query(`DROP TYPE "public"."boxes_status_enum"`);
        await queryRunner.query(`DROP TABLE "cart_items"`);
        await queryRunner.query(`DROP TABLE "keep_purchases"`);
        await queryRunner.query(`DROP TABLE "product_images"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_product_variants_product_id"`);
        await queryRunner.query(`DROP TABLE "product_variants"`);
        await queryRunner.query(`DROP TABLE "order_quotes"`);
        await queryRunner.query(`DROP TYPE "public"."order_quotes_source_enum"`);
        await queryRunner.query(`DROP TABLE "order_quote_items"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_contact_us_active_order"`);
        await queryRunner.query(`DROP TABLE "contact_us"`);
        await queryRunner.query(`DROP TYPE "public"."contact_us_platform_enum"`);
        await queryRunner.query(`DROP TABLE "products"`);
        await queryRunner.query(`DROP TYPE "public"."products_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."products_condition_enum"`);
        await queryRunner.query(`DROP TABLE "children"`);
        await queryRunner.query(`DROP TABLE "exchanges"`);
        await queryRunner.query(`DROP TYPE "public"."exchanges_status_enum"`);
        await queryRunner.query(`DROP TABLE "care_events"`);
        await queryRunner.query(`DROP TYPE "public"."care_events_kind_enum"`);
        await queryRunner.query(`DROP TABLE "garment_allocations"`);
        await queryRunner.query(`DROP TYPE "public"."garment_allocations_status_enum"`);
        await queryRunner.query(`DROP TABLE "garment_models"`);
        await queryRunner.query(`DROP TYPE "public"."garment_models_status_enum"`);
        await queryRunner.query(`DROP TABLE "garment_units"`);
        await queryRunner.query(`DROP TYPE "public"."garment_units_condition_status_enum"`);
        await queryRunner.query(`DROP TABLE "order_draft_items"`);
        await queryRunner.query(`DROP TABLE "order_drafts"`);
        await queryRunner.query(`DROP TYPE "public"."order_drafts_source_enum"`);
        await queryRunner.query(`DROP TABLE "orders"`);
        await queryRunner.query(`DROP TYPE "public"."orders_status_enum"`);
        await queryRunner.query(`DROP TABLE "order_items"`);
        await queryRunner.query(`DROP TABLE "pickup_locations"`);
        await queryRunner.query(`DROP TABLE "point_topups"`);
        await queryRunner.query(`DROP TYPE "public"."point_topups_status_enum"`);
        await queryRunner.query(`DROP TABLE "sizes"`);
        await queryRunner.query(`DROP TABLE "rentals"`);
        await queryRunner.query(`DROP TYPE "public"."rentals_status_enum"`);
        await queryRunner.query(`DROP TABLE "plan_sizes"`);
        await queryRunner.query(`DROP TABLE "plans"`);
        await queryRunner.query(`DROP TYPE "public"."plans_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_subscription_cycles_subscription_period_start"`);
        await queryRunner.query(`DROP TABLE "subscription_cycles"`);
        await queryRunner.query(`DROP TYPE "public"."subscription_cycles_status_enum"`);
        await queryRunner.query(`DROP TABLE "trade_in_photos"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_subscriptions_one_open_per_child"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_subscriptions_child_idempotency"`);
        await queryRunner.query(`DROP TABLE "subscriptions"`);
        await queryRunner.query(`DROP TYPE "public"."subscriptions_status_enum"`);
        await queryRunner.query(`DROP TABLE "trade_ins"`);
        await queryRunner.query(`DROP TYPE "public"."trade_ins_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."trade_ins_condition_enum"`);
        await queryRunner.query(`DROP TABLE "trade_in_placements"`);
        await queryRunner.query(`DROP TABLE "wallets"`);
        await queryRunner.query(`DROP TABLE "wallet_entries"`);
        await queryRunner.query(`DROP TYPE "public"."wallet_entries_kind_enum"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_users_email"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_users_phone_number"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."user_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."user_role_enum"`);
    }

}
