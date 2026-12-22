import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { schema } from "./schema.js";

export interface VitrinaQueryResult<TRow> {
  rows: TRow[];
}

export interface VitrinaQueryResultHKT extends PgQueryResultHKT {
  type: VitrinaQueryResult<this["row"]>;
}

export type VitrinaDb = PgDatabase<VitrinaQueryResultHKT, typeof schema>;
export type SchemaDb = VitrinaDb;

export const ALL_TABLE_NAMES = [
  "users",
  "sessions",
  "stores",
  "store_members",
  "store_invitations",
  "subscriptions",
  "billing_invoices",
  "store_themes",
  "store_pages",
  "store_menus",
  "collections",
  "products",
  "product_variants",
  "product_collections",
  "marketplace_connections",
  "import_jobs",
  "delivery_provider_configs",
  "payment_provider_configs",
  "customers",
  "promo_codes",
  "carts",
  "orders",
  "platform_fee_ledger",
  "order_items",
  "shipments",
  "fiscal_receipts",
  "product_reviews",
  "webhooks",
  "audit_logs",
] as const;

const DDL_STATEMENTS: readonly string[] = [
  // 1. users
  `CREATE TABLE IF NOT EXISTS "users" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "email" varchar(255) NOT NULL UNIQUE,
    "password_hash" text NOT NULL,
    "full_name" varchar(255) NOT NULL,
    "phone" varchar(32),
    "platform_role" varchar(32) NOT NULL DEFAULT 'merchant',
    "is_active" boolean NOT NULL DEFAULT true,
    "email_verified_at" timestamptz,
    "last_login_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,

  // 2. sessions
  `CREATE TABLE IF NOT EXISTS "sessions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "token_hash" varchar(128) NOT NULL UNIQUE,
    "user_agent" text,
    "ip_address" varchar(64),
    "expires_at" timestamptz NOT NULL,
    "revoked_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "sessions_user_id_idx" ON "sessions" ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "sessions_expires_at_idx" ON "sessions" ("expires_at")`,

  // 3. stores
  `CREATE TABLE IF NOT EXISTS "stores" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "owner_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "name" varchar(120) NOT NULL,
    "slug" varchar(80) NOT NULL UNIQUE,
    "custom_domain" varchar(255) UNIQUE,
    "custom_domain_verified" boolean NOT NULL DEFAULT false,
    "description" text,
    "logo_url" text,
    "favicon_url" text,
    "contact_email" varchar(255),
    "contact_phone" varchar(32),
    "support_telegram" varchar(120),
    "city" varchar(120) NOT NULL DEFAULT 'Москва',
    "currency" varchar(8) NOT NULL DEFAULT 'RUB',
    "timezone" varchar(64) NOT NULL DEFAULT 'Europe/Moscow',
    "legal_name" varchar(255),
    "inn" varchar(12),
    "ogrn" varchar(15),
    "kpp" varchar(9),
    "legal_address" text,
    "bank_name" varchar(255),
    "bik" varchar(9),
    "checking_account" varchar(20),
    "tax_system" varchar(32) NOT NULL DEFAULT 'usn_income',
    "default_vat_code" integer NOT NULL DEFAULT 1,
    "order_prefix" varchar(12) NOT NULL DEFAULT 'VT',
    "next_order_seq" integer NOT NULL DEFAULT 1001,
    "status" varchar(32) NOT NULL DEFAULT 'active',
    "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "stores_owner_id_idx" ON "stores" ("owner_id")`,
  `CREATE INDEX IF NOT EXISTS "stores_status_idx" ON "stores" ("status")`,

  // 4. store_members
  `CREATE TABLE IF NOT EXISTS "store_members" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "role" varchar(32) NOT NULL DEFAULT 'manager',
    "permissions" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "store_members_store_user_uidx" ON "store_members" ("store_id", "user_id")`,
  `CREATE INDEX IF NOT EXISTS "store_members_user_id_idx" ON "store_members" ("user_id")`,

  // 5. store_invitations
  `CREATE TABLE IF NOT EXISTS "store_invitations" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "invited_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "email" varchar(255) NOT NULL,
    "role" varchar(32) NOT NULL DEFAULT 'manager',
    "token_hash" varchar(128) NOT NULL UNIQUE,
    "status" varchar(32) NOT NULL DEFAULT 'pending',
    "expires_at" timestamptz NOT NULL,
    "accepted_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "store_invitations_store_email_idx" ON "store_invitations" ("store_id", "email")`,

  // 6. subscriptions
  `CREATE TABLE IF NOT EXISTS "subscriptions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL UNIQUE REFERENCES "stores"("id") ON DELETE CASCADE,
    "plan_code" varchar(32) NOT NULL DEFAULT 'starter',
    "billing_cycle" varchar(16) NOT NULL DEFAULT 'monthly',
    "status" varchar(32) NOT NULL DEFAULT 'trialing',
    "price_kopecks" integer NOT NULL,
    "trial_ends_at" timestamptz,
    "current_period_start" timestamptz NOT NULL,
    "current_period_end" timestamptz NOT NULL,
    "cancel_at_period_end" boolean NOT NULL DEFAULT false,
    "auto_renew" boolean NOT NULL DEFAULT true,
    "payment_provider" varchar(32),
    "encrypted_payment_token" text,
    "payment_method_label" varchar(120),
    "dunning_attempts" integer NOT NULL DEFAULT 0,
    "next_retry_at" timestamptz,
    "last_payment_error" text,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,

  // 7. billing_invoices
  `CREATE TABLE IF NOT EXISTS "billing_invoices" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "subscription_id" uuid REFERENCES "subscriptions"("id") ON DELETE SET NULL,
    "invoice_number" varchar(64) NOT NULL UNIQUE,
    "type" varchar(32) NOT NULL DEFAULT 'subscription',
    "status" varchar(32) NOT NULL DEFAULT 'pending',
    "amount_kopecks" integer NOT NULL,
    "currency" varchar(8) NOT NULL DEFAULT 'RUB',
    "description" text NOT NULL,
    "period_start" timestamptz,
    "period_end" timestamptz,
    "due_at" timestamptz,
    "paid_at" timestamptz,
    "external_payment_id" varchar(128),
    "line_items" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "billing_invoices_store_created_idx" ON "billing_invoices" ("store_id", "created_at")`,

  // 8. store_themes
  `CREATE TABLE IF NOT EXISTS "store_themes" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "theme_code" varchar(32) NOT NULL,
    "name" varchar(120) NOT NULL,
    "is_published" boolean NOT NULL DEFAULT false,
    "draft_config" jsonb NOT NULL,
    "published_config" jsonb,
    "custom_css" text,
    "published_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "store_themes_store_published_idx" ON "store_themes" ("store_id", "is_published")`,

  // 9. store_pages
  `CREATE TABLE IF NOT EXISTS "store_pages" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "slug" varchar(120) NOT NULL,
    "title" varchar(200) NOT NULL,
    "body_markdown" text NOT NULL,
    "seo_title" varchar(200),
    "seo_description" varchar(320),
    "is_published" boolean NOT NULL DEFAULT true,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "store_pages_store_slug_uidx" ON "store_pages" ("store_id", "slug")`,

  // 10. store_menus
  `CREATE TABLE IF NOT EXISTS "store_menus" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "location" varchar(32) NOT NULL,
    "title" varchar(120) NOT NULL,
    "items" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "store_menus_store_loc_uidx" ON "store_menus" ("store_id", "location")`,

  // 11. collections
  `CREATE TABLE IF NOT EXISTS "collections" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "handle" varchar(120) NOT NULL,
    "title" varchar(160) NOT NULL,
    "description" text,
    "image_url" text,
    "sort_order" integer NOT NULL DEFAULT 0,
    "is_published" boolean NOT NULL DEFAULT true,
    "seo_title" varchar(200),
    "seo_description" varchar(320),
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "collections_store_handle_uidx" ON "collections" ("store_id", "handle")`,

  // 12. products
  `CREATE TABLE IF NOT EXISTS "products" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "handle" varchar(160) NOT NULL,
    "title" varchar(240) NOT NULL,
    "subtitle" varchar(240),
    "description" text NOT NULL DEFAULT '',
    "status" varchar(24) NOT NULL DEFAULT 'active',
    "product_type" varchar(120),
    "vendor" varchar(120),
    "tags" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "images" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "options" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "attributes" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "price_kopecks" integer NOT NULL,
    "compare_at_price_kopecks" integer,
    "vat_code" integer NOT NULL DEFAULT 1,
    "ozon_product_id" varchar(64),
    "ozon_offer_id" varchar(128),
    "wb_nm_id" varchar(64),
    "wb_vendor_code" varchar(128),
    "yandex_market_offer_id" varchar(128),
    "rating_avg" real NOT NULL DEFAULT 0,
    "reviews_count" integer NOT NULL DEFAULT 0,
    "seo_title" varchar(200),
    "seo_description" varchar(320),
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "products_store_handle_uidx" ON "products" ("store_id", "handle")`,
  `CREATE INDEX IF NOT EXISTS "products_store_status_idx" ON "products" ("store_id", "status")`,
  `CREATE INDEX IF NOT EXISTS "products_store_ozon_idx" ON "products" ("store_id", "ozon_offer_id")`,
  `CREATE INDEX IF NOT EXISTS "products_store_wb_idx" ON "products" ("store_id", "wb_nm_id")`,

  // 13. product_variants
  `CREATE TABLE IF NOT EXISTS "product_variants" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
    "title" varchar(200) NOT NULL,
    "sku" varchar(120) NOT NULL,
    "barcode" varchar(64),
    "option_values" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "price_kopecks" integer NOT NULL,
    "compare_at_price_kopecks" integer,
    "cost_kopecks" integer,
    "inventory_qty" integer NOT NULL DEFAULT 0,
    "reserved_qty" integer NOT NULL DEFAULT 0,
    "track_inventory" boolean NOT NULL DEFAULT true,
    "weight_grams" integer NOT NULL DEFAULT 300,
    "length_mm" integer NOT NULL DEFAULT 200,
    "width_mm" integer NOT NULL DEFAULT 150,
    "height_mm" integer NOT NULL DEFAULT 50,
    "image_url" text,
    "ozon_sku" varchar(64),
    "wb_chrt_id" varchar(64),
    "position" integer NOT NULL DEFAULT 0,
    "is_default" boolean NOT NULL DEFAULT false,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "product_variants_store_sku_uidx" ON "product_variants" ("store_id", "sku")`,
  `CREATE INDEX IF NOT EXISTS "product_variants_product_id_idx" ON "product_variants" ("product_id")`,

  // 14. product_collections
  `CREATE TABLE IF NOT EXISTS "product_collections" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
    "collection_id" uuid NOT NULL REFERENCES "collections"("id") ON DELETE CASCADE,
    "position" integer NOT NULL DEFAULT 0,
    "created_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "product_collections_prod_col_uidx" ON "product_collections" ("product_id", "collection_id")`,
  `CREATE INDEX IF NOT EXISTS "product_collections_col_pos_idx" ON "product_collections" ("collection_id", "position")`,

  // 15. marketplace_connections
  `CREATE TABLE IF NOT EXISTS "marketplace_connections" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "marketplace" varchar(32) NOT NULL,
    "display_name" varchar(120) NOT NULL,
    "status" varchar(32) NOT NULL DEFAULT 'connected',
    "is_sandbox" boolean NOT NULL DEFAULT true,
    "encrypted_credentials" text NOT NULL,
    "credentials_mask" varchar(120),
    "sync_stock_enabled" boolean NOT NULL DEFAULT true,
    "sync_prices_enabled" boolean NOT NULL DEFAULT false,
    "price_markup_percent" integer NOT NULL DEFAULT 0,
    "last_sync_at" timestamptz,
    "last_sync_status" varchar(32),
    "last_sync_summary" jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "marketplace_connections_store_mp_uidx" ON "marketplace_connections" ("store_id", "marketplace")`,

  // 16. import_jobs
  `CREATE TABLE IF NOT EXISTS "import_jobs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
    "source" varchar(32) NOT NULL,
    "status" varchar(32) NOT NULL DEFAULT 'queued',
    "total_items" integer NOT NULL DEFAULT 0,
    "processed_items" integer NOT NULL DEFAULT 0,
    "created_items" integer NOT NULL DEFAULT 0,
    "updated_items" integer NOT NULL DEFAULT 0,
    "failed_items" integer NOT NULL DEFAULT 0,
    "source_meta" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "errors" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "started_at" timestamptz,
    "finished_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "import_jobs_store_created_idx" ON "import_jobs" ("store_id", "created_at")`,

  // 17. delivery_provider_configs
  `CREATE TABLE IF NOT EXISTS "delivery_provider_configs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "provider_code" varchar(32) NOT NULL,
    "display_name" varchar(120) NOT NULL,
    "is_enabled" boolean NOT NULL DEFAULT false,
    "is_sandbox" boolean NOT NULL DEFAULT true,
    "encrypted_credentials" text,
    "credentials_mask" varchar(120),
    "sender_city" varchar(120) NOT NULL DEFAULT 'Москва',
    "sender_address" text,
    "free_shipping_from_kopecks" integer,
    "handling_fee_kopecks" integer NOT NULL DEFAULT 0,
    "eta_offset_days" integer NOT NULL DEFAULT 0,
    "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "delivery_provider_configs_store_prov_uidx" ON "delivery_provider_configs" ("store_id", "provider_code")`,

  // 18. payment_provider_configs
  `CREATE TABLE IF NOT EXISTS "payment_provider_configs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "provider_code" varchar(32) NOT NULL,
    "display_name" varchar(120) NOT NULL,
    "is_enabled" boolean NOT NULL DEFAULT false,
    "is_sandbox" boolean NOT NULL DEFAULT true,
    "encrypted_credentials" text,
    "credentials_mask" varchar(120),
    "fiscal_provider" varchar(32) NOT NULL DEFAULT 'yookassa_54fz',
    "tax_system" varchar(32) NOT NULL DEFAULT 'usn_income',
    "default_vat_code" integer NOT NULL DEFAULT 1,
    "sort_order" integer NOT NULL DEFAULT 0,
    "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "payment_provider_configs_store_prov_uidx" ON "payment_provider_configs" ("store_id", "provider_code")`,

  // 19. customers
  `CREATE TABLE IF NOT EXISTS "customers" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
    "email" varchar(255) NOT NULL,
    "phone" varchar(32),
    "full_name" varchar(255) NOT NULL,
    "city" varchar(120),
    "default_address" jsonb,
    "accepts_marketing" boolean NOT NULL DEFAULT false,
    "orders_count" integer NOT NULL DEFAULT 0,
    "total_spent_kopecks" integer NOT NULL DEFAULT 0,
    "tags" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "note" text,
    "last_order_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "customers_store_email_uidx" ON "customers" ("store_id", "email")`,
  `CREATE INDEX IF NOT EXISTS "customers_store_phone_idx" ON "customers" ("store_id", "phone")`,

  // 20. promo_codes
  `CREATE TABLE IF NOT EXISTS "promo_codes" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "code" varchar(64) NOT NULL,
    "description" varchar(255),
    "discount_type" varchar(24) NOT NULL,
    "discount_value" integer NOT NULL,
    "min_order_kopecks" integer NOT NULL DEFAULT 0,
    "max_discount_kopecks" integer,
    "max_uses" integer,
    "used_count" integer NOT NULL DEFAULT 0,
    "starts_at" timestamptz,
    "ends_at" timestamptz,
    "is_active" boolean NOT NULL DEFAULT true,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "promo_codes_store_code_uidx" ON "promo_codes" ("store_id", "code")`,

  // 21. carts
  `CREATE TABLE IF NOT EXISTS "carts" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "session_token" varchar(128) NOT NULL,
    "customer_id" uuid REFERENCES "customers"("id") ON DELETE SET NULL,
    "items" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "promo_code" varchar(64),
    "delivery_city" varchar(120),
    "selected_delivery_provider" varchar(32),
    "selected_tariff_code" varchar(64),
    "selected_pvz_id" varchar(128),
    "currency" varchar(8) NOT NULL DEFAULT 'RUB',
    "expires_at" timestamptz NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "carts_store_session_uidx" ON "carts" ("store_id", "session_token")`,

  // 22. orders
  `CREATE TABLE IF NOT EXISTS "orders" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "customer_id" uuid REFERENCES "customers"("id") ON DELETE SET NULL,
    "order_number" varchar(64) NOT NULL,
    "status" varchar(32) NOT NULL DEFAULT 'new',
    "payment_status" varchar(32) NOT NULL DEFAULT 'pending',
    "payment_provider" varchar(32) NOT NULL,
    "external_payment_id" varchar(128),
    "payment_url" text,
    "customer_email" varchar(255) NOT NULL,
    "customer_phone" varchar(32) NOT NULL,
    "customer_name" varchar(255) NOT NULL,
    "delivery_provider" varchar(32) NOT NULL,
    "delivery_mode" varchar(32) NOT NULL,
    "delivery_city" varchar(120) NOT NULL,
    "delivery_address" text NOT NULL,
    "delivery_pvz_code" varchar(128),
    "delivery_pvz_name" varchar(255),
    "delivery_tariff_code" varchar(64),
    "delivery_eta_text" varchar(64),
    "promo_code" varchar(64),
    "subtotal_kopecks" integer NOT NULL,
    "discount_kopecks" integer NOT NULL DEFAULT 0,
    "delivery_kopecks" integer NOT NULL DEFAULT 0,
    "total_kopecks" integer NOT NULL,
    "platform_fee_kopecks" integer NOT NULL DEFAULT 0,
    "currency" varchar(8) NOT NULL DEFAULT 'RUB',
    "customer_note" text,
    "internal_note" text,
    "paid_at" timestamptz,
    "cancelled_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "orders_store_number_uidx" ON "orders" ("store_id", "order_number")`,
  `CREATE INDEX IF NOT EXISTS "orders_store_status_idx" ON "orders" ("store_id", "status")`,
  `CREATE INDEX IF NOT EXISTS "orders_store_created_idx" ON "orders" ("store_id", "created_at")`,
  `CREATE INDEX IF NOT EXISTS "orders_customer_id_idx" ON "orders" ("customer_id")`,

  // 23. platform_fee_ledger
  `CREATE TABLE IF NOT EXISTS "platform_fee_ledger" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "order_id" uuid REFERENCES "orders"("id") ON DELETE SET NULL,
    "invoice_id" uuid REFERENCES "billing_invoices"("id") ON DELETE SET NULL,
    "payment_provider" varchar(32) NOT NULL,
    "order_amount_kopecks" integer NOT NULL,
    "fee_rate_bps" integer NOT NULL,
    "fee_amount_kopecks" integer NOT NULL,
    "status" varchar(32) NOT NULL DEFAULT 'accrued',
    "created_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "platform_fee_ledger_store_status_idx" ON "platform_fee_ledger" ("store_id", "status")`,
  `CREATE INDEX IF NOT EXISTS "platform_fee_ledger_order_id_idx" ON "platform_fee_ledger" ("order_id")`,

  // 24. order_items
  `CREATE TABLE IF NOT EXISTS "order_items" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
    "product_id" uuid REFERENCES "products"("id") ON DELETE SET NULL,
    "variant_id" uuid REFERENCES "product_variants"("id") ON DELETE SET NULL,
    "title" varchar(240) NOT NULL,
    "variant_title" varchar(200),
    "sku" varchar(120) NOT NULL,
    "image_url" text,
    "quantity" integer NOT NULL,
    "unit_price_kopecks" integer NOT NULL,
    "total_price_kopecks" integer NOT NULL,
    "vat_code" integer NOT NULL DEFAULT 1,
    "weight_grams" integer NOT NULL DEFAULT 300,
    "created_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "order_items_order_id_idx" ON "order_items" ("order_id")`,
  `CREATE INDEX IF NOT EXISTS "order_items_store_id_idx" ON "order_items" ("store_id")`,

  // 25. shipments
  `CREATE TABLE IF NOT EXISTS "shipments" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
    "provider_code" varchar(32) NOT NULL,
    "mode" varchar(32) NOT NULL,
    "status" varchar(32) NOT NULL DEFAULT 'created',
    "tracking_number" varchar(128) NOT NULL,
    "external_shipment_id" varchar(128),
    "tariff_code" varchar(64),
    "tariff_name" varchar(160),
    "label_url" text,
    "label_html" text,
    "pvz_code" varchar(128),
    "pvz_address" text,
    "recipient_city" varchar(120) NOT NULL,
    "recipient_address" text NOT NULL,
    "weight_grams" integer NOT NULL DEFAULT 500,
    "delivery_cost_kopecks" integer NOT NULL DEFAULT 0,
    "estimated_delivery_at" timestamptz,
    "delivered_at" timestamptz,
    "tracking_history" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "shipments_order_id_idx" ON "shipments" ("order_id")`,
  `CREATE INDEX IF NOT EXISTS "shipments_store_tracking_idx" ON "shipments" ("store_id", "tracking_number")`,

  // 26. fiscal_receipts
  `CREATE TABLE IF NOT EXISTS "fiscal_receipts" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "order_id" uuid REFERENCES "orders"("id") ON DELETE CASCADE,
    "billing_invoice_id" uuid REFERENCES "billing_invoices"("id") ON DELETE CASCADE,
    "provider" varchar(32) NOT NULL,
    "receipt_type" varchar(24) NOT NULL DEFAULT 'sell',
    "status" varchar(24) NOT NULL DEFAULT 'issued',
    "amount_kopecks" integer NOT NULL,
    "tax_system" varchar(32) NOT NULL,
    "fiscal_document_number" varchar(64),
    "fiscal_storage_number" varchar(64),
    "fiscal_sign" varchar(64),
    "ofd_name" varchar(120),
    "ofd_receipt_url" text,
    "payload" jsonb NOT NULL,
    "issued_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "fiscal_receipts_order_id_idx" ON "fiscal_receipts" ("order_id")`,
  `CREATE INDEX IF NOT EXISTS "fiscal_receipts_billing_invoice_id_idx" ON "fiscal_receipts" ("billing_invoice_id")`,
  `CREATE INDEX IF NOT EXISTS "fiscal_receipts_store_created_idx" ON "fiscal_receipts" ("store_id", "created_at")`,

  // 27. product_reviews
  `CREATE TABLE IF NOT EXISTS "product_reviews" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
    "order_id" uuid REFERENCES "orders"("id") ON DELETE SET NULL,
    "author_name" varchar(120) NOT NULL,
    "author_city" varchar(120),
    "rating" integer NOT NULL,
    "title" varchar(200),
    "body" text NOT NULL,
    "is_verified_purchase" boolean NOT NULL DEFAULT false,
    "is_published" boolean NOT NULL DEFAULT true,
    "merchant_reply" text,
    "replied_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "product_reviews_product_pub_idx" ON "product_reviews" ("product_id", "is_published")`,
  `CREATE INDEX IF NOT EXISTS "product_reviews_store_created_idx" ON "product_reviews" ("store_id", "created_at")`,

  // 28. webhooks
  `CREATE TABLE IF NOT EXISTS "webhooks" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid NOT NULL REFERENCES "stores"("id") ON DELETE CASCADE,
    "url" text NOT NULL,
    "events" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "secret" varchar(128) NOT NULL,
    "is_active" boolean NOT NULL DEFAULT true,
    "last_delivered_at" timestamptz,
    "last_status_code" integer,
    "failure_count" integer NOT NULL DEFAULT 0,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "webhooks_store_active_idx" ON "webhooks" ("store_id", "is_active")`,

  // 29. audit_logs
  `CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" uuid REFERENCES "stores"("id") ON DELETE CASCADE,
    "actor_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
    "actor_email" varchar(255),
    "action" varchar(120) NOT NULL,
    "entity_type" varchar(64) NOT NULL,
    "entity_id" varchar(128),
    "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "ip_address" varchar(64),
    "created_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "audit_logs_store_created_idx" ON "audit_logs" ("store_id", "created_at")`,
  `CREATE INDEX IF NOT EXISTS "audit_logs_actor_created_idx" ON "audit_logs" ("actor_user_id", "created_at")`,

  // Forward-compatible idempotent column migrations for existing databases
  `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "payment_provider" varchar(32)`,
  `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "encrypted_payment_token" text`,
  `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "dunning_attempts" integer NOT NULL DEFAULT 0`,
  `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "next_retry_at" timestamptz`,
  `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "last_payment_error" text`,
  `ALTER TABLE "store_themes" ADD COLUMN IF NOT EXISTS "custom_css" text`,
  // Copy legacy styles exactly once. Subsequent starts must not publish a draft.
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name='store_themes' AND column_name='published_css') THEN
      ALTER TABLE "store_themes" ADD COLUMN "published_css" text;
      UPDATE "store_themes" SET "published_css"="custom_css" WHERE "published_config" IS NOT NULL;
    END IF;
  END $$`,
  `ALTER TABLE "shipments" ADD COLUMN IF NOT EXISTS "tariff_code" varchar(64)`,
  `ALTER TABLE "shipments" ADD COLUMN IF NOT EXISTS "tariff_name" varchar(160)`,
  `ALTER TABLE "shipments" ADD COLUMN IF NOT EXISTS "label_html" text`,
  `ALTER TABLE "fiscal_receipts" ALTER COLUMN "order_id" DROP NOT NULL`,
  `ALTER TABLE "fiscal_receipts" ADD COLUMN IF NOT EXISTS "billing_invoice_id" uuid REFERENCES "billing_invoices"("id") ON DELETE CASCADE`,
  `CREATE INDEX IF NOT EXISTS "fiscal_receipts_billing_invoice_id_idx" ON "fiscal_receipts" ("billing_invoice_id")`,
];

/**
 * Idempotently creates all 29 Vitrina tables and indexes on either PostgreSQL or PGlite.
 * Safe to run on startup and in tests; never seeds demo data.
 */
export async function ensureDatabaseSchema(db: SchemaDb): Promise<void> {
  for (const statement of DDL_STATEMENTS) {
    await db.execute(sql.raw(statement));
  }
}
