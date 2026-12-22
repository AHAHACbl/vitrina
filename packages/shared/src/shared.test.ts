import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PLANS,
  PLAN_LIST,
  THEME_CATALOG_LIST,
  DELIVERY_PROVIDER_LIST,
  PAYMENT_PROVIDER_LIST,
  RUSSIAN_CITIES,
  calculatePlanPriceKopecks,
  calculatePlatformFeeKopecks,
  getDefaultThemeConfig,
  themeConfigSchema,
  formatRub,
  formatDateRu,
  slugifyRu,
  pluralizeRu,
  validateInn,
  encryptJson,
  decryptJson,
  maskSecret,
  signWebhookPayload,
  verifyWebhookSignature,
  hashPassword,
  verifyPassword,
  registerSchema,
} from "./index.js";

describe("@vitrina/shared", () => {
  it("defines 4 Russian SaaS plans with exact -25% annual pricing and fee bps", () => {
    assert.equal(PLAN_LIST.length, 4);
    for (const plan of PLAN_LIST) {
      assert.equal(plan.annualMonthlyPriceKopecks, Math.round(plan.monthlyPriceKopecks * 0.75));
      assert.equal(plan.annualTotalKopecks, plan.annualMonthlyPriceKopecks * 12);
      assert.equal(calculatePlanPriceKopecks(plan.code, "monthly"), plan.monthlyPriceKopecks);
      assert.equal(calculatePlanPriceKopecks(plan.code, "annual"), plan.annualTotalKopecks);
      assert.equal(plan.vitrinaPayFeeBps, 0);
    }
    assert.equal(PLANS.starter.externalGatewayFeeBps, 200);
    assert.equal(PLANS.basic.externalGatewayFeeBps, 100);
    assert.equal(PLANS.grow.externalGatewayFeeBps, 50);
    assert.equal(PLANS.business.externalGatewayFeeBps, 20);

    const vpFee = calculatePlatformFeeKopecks(1_000_000, "starter", "vitrina_pay");
    assert.equal(vpFee.feeAmountKopecks, 0);

    const extFee = calculatePlatformFeeKopecks(1_000_000, "grow", "yookassa");
    assert.equal(extFee.feeRateBps, 50);
    assert.equal(extFee.feeAmountKopecks, 5_000);
  });

  it("validates all 15 default theme configs against themeConfigSchema", () => {
    assert.equal(THEME_CATALOG_LIST.length, 15);
    for (const entry of THEME_CATALOG_LIST) {
      const cfg = getDefaultThemeConfig(entry.code, "Тестовый Магазин");
      const parsed = themeConfigSchema.parse(cfg);
      assert.equal(parsed.themeCode, entry.code);
      assert.equal(parsed.header.logoText, "Тестовый Магазин");
    }
  });

  it("exposes Russian delivery/payment catalogs and 25+ Russian cities", () => {
    assert.equal(DELIVERY_PROVIDER_LIST.length, 7);
    assert.equal(PAYMENT_PROVIDER_LIST.length, 6);
    assert.ok(RUSSIAN_CITIES.length >= 25);
  });

  it("formats RUB, Russian dates, Cyrillic slugs, plurals, and ФНС INN checksums", () => {
    assert.match(formatRub(299_000), /2\s990\u00A0₽/);
    assert.match(formatRub(299_050), /2\s990,50\u00A0₽/);
    assert.ok(formatDateRu(new Date("2026-12-09T12:00:00Z")).includes("2026"));
    assert.equal(slugifyRu("Пальто шерстяное «Фьорд»"), "palto-sherstyanoe-ford");
    assert.equal(pluralizeRu(1, ["товар", "товара", "товаров"]), "товар");
    assert.equal(pluralizeRu(3, ["товар", "товара", "товаров"]), "товара");
    assert.equal(pluralizeRu(11, ["товар", "товара", "товаров"]), "товаров");
    assert.equal(validateInn("772816897110"), true);
    assert.equal(validateInn("7810452311"), true);
    assert.equal(validateInn("7810452312"), false);
  });

  it("encrypts/decrypts JSON with AES-256-GCM, signs webhooks, and hashes passwords via scrypt", async () => {
    const encrypted = encryptJson({ shopId: "394812", secret: "live_abc123" });
    assert.ok(encrypted.startsWith("v1:"));
    const decrypted = decryptJson<{ shopId: string; secret: string }>(encrypted);
    assert.deepEqual(decrypted, { shopId: "394812", secret: "live_abc123" });

    assert.equal(maskSecret("live_sk_9812734abc9f2a"), "live••••••9f2a");

    const sig = signWebhookPayload('{"event":"order.paid"}', "whsec_test");
    assert.equal(verifyWebhookSignature('{"event":"order.paid"}', sig, "whsec_test"), true);
    assert.equal(verifyWebhookSignature('{"event":"order.paid"}', sig, "wrong"), false);

    const hash = await hashPassword("Demo123!");
    assert.equal(await verifyPassword("Demo123!", hash), true);
    assert.equal(await verifyPassword("WrongPass!", hash), false);
  });

  it("validates shared Zod schemas cleanly", () => {
    const parsed = registerSchema.parse({
      email: "Owner@Brand.RU",
      password: "Password123!",
      fullName: "Иван Петров",
      storeName: "Мой Бренд",
    });
    assert.equal(parsed.email, "owner@brand.ru");
  });
});
