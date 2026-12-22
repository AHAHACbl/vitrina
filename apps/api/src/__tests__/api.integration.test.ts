import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { SignJWT } from "jose";
import {
  and,
  deliveryProviderConfigs,
  eq,
  getDb,
  marketplaceConnections,
  paymentProviderConfigs,
  platformFeeLedger,
  products,
  productVariants,
  sessions,
  shipments,
} from "@vitrina/db";
import {
  PLANS,
  calculatePlanPriceKopecks,
  getDefaultThemeConfig,
  signWebhookPayload,
} from "@vitrina/shared";
import { buildApp } from "../app.js";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME, getEnv } from "../lib/env.js";

process.env["VITRINA_TEST"] = "1";
process.env["FIRST_USER_SUPER_ADMIN"] = "true";
process.env["VITRINA_PAY_SANDBOX"] = "true";

interface AuthSession {
  userId: string;
  email: string;
  platformRole: string;
  accessToken: string;
  refreshToken: string;
  storeId: string;
  storeSlug: string;
  storeName: string;
}

function bearerHeader(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

function extractCookieValue(
  setCookieHeader: string | string[] | undefined,
  cookieName: string,
): string | null {
  if (!setCookieHeader) return null;
  const headers = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : [setCookieHeader];
  for (const raw of headers) {
    const firstPart = raw.split(";")[0]?.trim() ?? "";
    const eqIdx = firstPart.indexOf("=");
    if (eqIdx === -1) continue;
    const name = firstPart.slice(0, eqIdx).trim();
    const val = firstPart.slice(eqIdx + 1).trim();
    if (name === cookieName) {
      return decodeURIComponent(val);
    }
  }
  return null;
}

function findSetCookieRaw(
  setCookieHeader: string | string[] | undefined,
  cookieName: string,
): string | null {
  if (!setCookieHeader) return null;
  const headers = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : [setCookieHeader];
  return headers.find((h) => h.trim().startsWith(`${cookieName}=`)) ?? null;
}

describe("@vitrina/api end-to-end integration & security suite", () => {
  let app: FastifyInstance;

  // Shared state across sequential end-to-end production scenarios
  let merchantA: AuthSession; // First registered user -> super_admin, owns Store A
  let merchantB: AuthSession; // Second registered user -> merchant, owns Store B
  let merchantC: AuthSession; // Third registered user -> merchant, owns Store C

  // Plaintext secrets configured for Store A (must NEVER leak in API responses)
  const SECRET_OZON_KEY = "ozon_live_secret_token_9988776655";
  const SECRET_WB_TOKEN = "wb_super_secret_jwt_token_11223344";
  const SECRET_CDEK_PASS = "cdek_ultra_secret_password_778899";
  const SECRET_YOOKASSA_KEY = "test_yookassa_secret_key_aabbccdd99";

  // Tracked across scenarios 5 -> 9
  let b2bInvoiceId = "";
  let b2bInvoiceNumber = "";
  let firstOzonCreatedCount = 0;
  let order1Id = "";
  let order1Number = "";
  let order1TotalKopecks = 0;
  let order1PlatformFeeKopecks = 0;
  let order1ProductId = "";
  let order1ProductHandle = "";
  let order1VariantId = "";
  let order1ReceiptId = "";
  let order2Id = "";
  let order2ReceiptId = "";
  let shipment1Id = "";
  let shipment1Tracking = "";

  before(async () => {
    app = await buildApp({ databaseUrl: "memory://", logger: false });
  });

  after(async () => {
    if (app) {
      await app.close();
    }
  });

  // ==========================================================================
  // 1. Empty-DB Boot & Atomic Onboarding
  // ==========================================================================
  describe("1. Empty-DB Boot & Onboarding", () => {
    it("boots cleanly on empty PGlite and reports healthy status", async () => {
      const res = await app.inject({ method: "GET", url: "/api/health" });
      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.status, "ok");
      assert.equal(body.service, "vitrina-api");
      assert.equal(body.driver, "pglite");
    });

    it("promotes first user to super_admin and atomically provisions store with trial, theme, 5 pages, 3 menus, 7 delivery & 3 payment providers", async () => {
      const regRes = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          email: "founder@severforma.ru",
          password: "StrongPassword123!",
          fullName: "Анна Соколова",
          phone: "+7 (999) 111-22-33",
          storeName: "Северная Форма",
          storeSlug: "sever-forma",
        },
      });
      assert.equal(regRes.statusCode, 201, regRes.body);
      const body = regRes.json();

      assert.equal(body.user.platformRole, "super_admin");
      assert.equal(body.user.email, "founder@severforma.ru");
      assert.ok(body.accessToken);
      assert.ok(body.refreshToken);
      assert.ok(body.store?.id);
      assert.equal(body.store.slug, "sever-forma");
      assert.equal(body.store.status, "active");

      // 14-day trial on starter plan
      assert.equal(body.subscription.planCode, "starter");
      assert.equal(body.subscription.billingCycle, "monthly");
      assert.equal(body.subscription.status, "trialing");
      assert.ok(body.subscription.trialEndsAt);
      const trialDiffDays =
        (new Date(body.subscription.trialEndsAt).getTime() - Date.now()) /
        (24 * 60 * 60 * 1000);
      assert.ok(
        trialDiffDays > 13 && trialDiffDays <= 14.1,
        `Expected ~14-day trial, got ${trialDiffDays.toFixed(2)} days`,
      );

      merchantA = {
        userId: body.user.id,
        email: body.user.email,
        platformRole: body.user.platformRole,
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
        storeId: body.store.id,
        storeSlug: body.store.slug,
        storeName: body.store.name,
      };

      const headers = bearerHeader(merchantA.accessToken);

      // Active published theme
      const themesRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/themes`,
        headers,
      });
      assert.equal(themesRes.statusCode, 200);
      const themesBody = themesRes.json();
      assert.equal(themesBody.themes.length, 1);
      assert.equal(themesBody.themes[0].themeCode, "sever");
      assert.equal(themesBody.themes[0].isPublished, true);
      assert.ok(themesBody.themes[0].publishedConfig);

      // 5 Russian static pages
      const pagesRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/pages`,
        headers,
      });
      assert.equal(pagesRes.statusCode, 200);
      const pagesBody = pagesRes.json();
      assert.equal(pagesBody.items.length, 5);
      const pageSlugs = pagesBody.items
        .map((p: { slug: string }) => p.slug)
        .sort();
      assert.deepEqual(pageSlugs, [
        "dostavka-i-oplata",
        "o-nas",
        "oferta",
        "politika-konfidentsialnosti",
        "vozvrat",
      ]);

      // 3 menus
      const menusRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/menus`,
        headers,
      });
      assert.equal(menusRes.statusCode, 200);
      const menusBody = menusRes.json();
      assert.equal(menusBody.items.length, 3);
      const menuLocations = menusBody.items
        .map((m: { location: string }) => m.location)
        .sort();
      assert.deepEqual(menuLocations, ["footer_info", "footer_shop", "header"]);

      // 7 delivery providers provisioned and enabled
      const deliveryRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/delivery/providers`,
        headers,
      });
      assert.equal(deliveryRes.statusCode, 200);
      const deliveryBody = deliveryRes.json();
      assert.equal(deliveryBody.providers.length, 7);
      const enabledDelivery = deliveryBody.providers.filter(
        (p: { isEnabled: boolean }) => p.isEnabled,
      );
      assert.equal(enabledDelivery.length, 7);

      // 3 default enabled payment providers (vitrina_pay, sbp, cod)
      const paymentsRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/payments/providers`,
        headers,
      });
      assert.equal(paymentsRes.statusCode, 200);
      const paymentsBody = paymentsRes.json();
      const enabledPayments = paymentsBody.providers
        .filter((p: { isEnabled: boolean }) => p.isEnabled)
        .map((p: { providerCode: string }) => p.providerCode)
        .sort();
      assert.deepEqual(enabledPayments, ["cod", "sbp", "vitrina_pay"]);
    });

    it("assigns merchant (NOT super_admin) role to second and subsequent registered users, and rejects duplicate emails", async () => {
      const regB = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          email: "owner@balticcraft.ru",
          password: "MerchantBPass123!",
          fullName: "Дмитрий Волков",
          phone: "+7 (921) 555-66-77",
          storeName: "Балтийский Крафт",
          storeSlug: "baltic-craft",
        },
      });
      assert.equal(regB.statusCode, 201, regB.body);
      const bodyB = regB.json();
      assert.equal(bodyB.user.platformRole, "merchant");
      assert.notEqual(bodyB.user.platformRole, "super_admin");

      merchantB = {
        userId: bodyB.user.id,
        email: bodyB.user.email,
        platformRole: bodyB.user.platformRole,
        accessToken: bodyB.accessToken,
        refreshToken: bodyB.refreshToken,
        storeId: bodyB.store.id,
        storeSlug: bodyB.store.slug,
        storeName: bodyB.store.name,
      };

      const regC = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          email: "owner@uralstyle.ru",
          password: "MerchantCPass123!",
          fullName: "Ольга Морозова",
          storeName: "Урал Стиль",
          storeSlug: "ural-style",
        },
      });
      assert.equal(regC.statusCode, 201, regC.body);
      const bodyC = regC.json();
      assert.equal(bodyC.user.platformRole, "merchant");

      merchantC = {
        userId: bodyC.user.id,
        email: bodyC.user.email,
        platformRole: bodyC.user.platformRole,
        accessToken: bodyC.accessToken,
        refreshToken: bodyC.refreshToken,
        storeId: bodyC.store.id,
        storeSlug: bodyC.store.slug,
        storeName: bodyC.store.name,
      };

      // Duplicate registration rejected with 409
      const dupRes = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          email: "owner@balticcraft.ru",
          password: "AnotherPassword123!",
          fullName: "Дубликат",
        },
      });
      assert.equal(dupRes.statusCode, 409);
    });
  });

  // ==========================================================================
  // 2. Auth & Session Security
  // ==========================================================================
  describe("2. Auth & Session Security", () => {
    it("supports login with Bearer & HttpOnly cookies, refresh token rotation, logout revocation, and rejects invalid/expired JWTs", async () => {
      // Wrong password -> 401
      const badLogin = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: {
          email: merchantB.email,
          password: "WrongPassword999!",
        },
      });
      assert.equal(badLogin.statusCode, 401);

      // Valid login -> 200 + HttpOnly cookies + tokens
      const loginRes = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: {
          email: merchantB.email,
          password: "MerchantBPass123!",
        },
      });
      assert.equal(loginRes.statusCode, 200, loginRes.body);
      const loginBody = loginRes.json();
      assert.ok(loginBody.accessToken);
      assert.ok(loginBody.refreshToken);

      const rawAccessCookie = findSetCookieRaw(
        loginRes.headers["set-cookie"],
        ACCESS_COOKIE_NAME,
      );
      const rawRefreshCookie = findSetCookieRaw(
        loginRes.headers["set-cookie"],
        REFRESH_COOKIE_NAME,
      );
      assert.ok(rawAccessCookie, "Expected HttpOnly access cookie");
      assert.ok(rawRefreshCookie, "Expected HttpOnly refresh cookie");
      assert.match(rawAccessCookie, /HttpOnly/i);
      assert.match(rawRefreshCookie, /HttpOnly/i);

      const accessCookieVal = extractCookieValue(
        loginRes.headers["set-cookie"],
        ACCESS_COOKIE_NAME,
      );
      const refreshCookieVal = extractCookieValue(
        loginRes.headers["set-cookie"],
        REFRESH_COOKIE_NAME,
      );
      assert.equal(accessCookieVal, loginBody.accessToken);
      assert.equal(refreshCookieVal, loginBody.refreshToken);

      // Bearer auth works
      const meBearer = await app.inject({
        method: "GET",
        url: "/api/auth/me",
        headers: bearerHeader(loginBody.accessToken),
      });
      assert.equal(meBearer.statusCode, 200);
      assert.equal(meBearer.json().user.email, merchantB.email);

      // HttpOnly cookie auth works without Authorization header
      const meCookie = await app.inject({
        method: "GET",
        url: "/api/auth/me",
        headers: {
          cookie: `${ACCESS_COOKIE_NAME}=${accessCookieVal}`,
        },
      });
      assert.equal(meCookie.statusCode, 200);
      assert.equal(meCookie.json().user.email, merchantB.email);

      // Reject missing auth
      const noAuth = await app.inject({ method: "GET", url: "/api/auth/me" });
      assert.equal(noAuth.statusCode, 401);

      // Reject malformed JWT
      const garbageJwt = await app.inject({
        method: "GET",
        url: "/api/auth/me",
        headers: bearerHeader("not.a.valid.jwt.token"),
      });
      assert.equal(garbageJwt.statusCode, 401);

      // Reject refresh token presented as Bearer access token
      const refreshAsAccess = await app.inject({
        method: "GET",
        url: "/api/auth/me",
        headers: bearerHeader(loginBody.refreshToken),
      });
      assert.equal(refreshAsAccess.statusCode, 401);

      // Reject expired JWT signed with real secret
      const secretKey = new TextEncoder().encode(getEnv().jwtSecret);
      const expiredToken = await new SignJWT({
        email: merchantB.email,
        fullName: "Дмитрий Волков",
        platformRole: "merchant",
        typ: "access",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(merchantB.userId)
        .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
        .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
        .sign(secretKey);

      const expiredRes = await app.inject({
        method: "GET",
        url: "/api/auth/me",
        headers: bearerHeader(expiredToken),
      });
      assert.equal(expiredRes.statusCode, 401);

      // Reject JWT signed with wrong secret
      const forgedToken = await new SignJWT({
        email: merchantA.email,
        fullName: "Forged Admin",
        platformRole: "super_admin",
        typ: "access",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(merchantA.userId)
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode("wrong-secret-key-for-forgery-attempt"));

      const forgedRes = await app.inject({
        method: "GET",
        url: "/api/auth/me",
        headers: bearerHeader(forgedToken),
      });
      assert.equal(forgedRes.statusCode, 401);

      // Refresh token rotation
      const firstRefreshToken = loginBody.refreshToken as string;
      const refreshRes = await app.inject({
        method: "POST",
        url: "/api/auth/refresh",
        payload: { refreshToken: firstRefreshToken },
      });
      assert.equal(refreshRes.statusCode, 200, refreshRes.body);
      const rotatedBody = refreshRes.json();
      assert.ok(rotatedBody.accessToken);
      assert.ok(rotatedBody.refreshToken);
      assert.notEqual(rotatedBody.refreshToken, firstRefreshToken);

      // Replaying rotated (old) refresh token MUST fail with 401
      const replayRes = await app.inject({
        method: "POST",
        url: "/api/auth/refresh",
        payload: { refreshToken: firstRefreshToken },
      });
      assert.equal(replayRes.statusCode, 401);

      // Logout revokes active session
      const logoutRes = await app.inject({
        method: "POST",
        url: "/api/auth/logout",
        headers: bearerHeader(rotatedBody.accessToken),
        payload: { refreshToken: rotatedBody.refreshToken },
      });
      assert.equal(logoutRes.statusCode, 200);
      assert.equal(logoutRes.json().ok, true);

      // Refresh with logged-out token MUST fail with 401
      const afterLogoutRefresh = await app.inject({
        method: "POST",
        url: "/api/auth/refresh",
        payload: { refreshToken: rotatedBody.refreshToken },
      });
      assert.equal(afterLogoutRefresh.statusCode, 401);

      // Verify revokedAt persisted in DB
      const db = await getDb();
      const userSessions = await db
        .select()
        .from(sessions)
        .where(eq(sessions.userId, merchantB.userId));
      const revokedSessions = userSessions.filter((s) => s.revokedAt !== null);
      assert.ok(
        revokedSessions.length >= 2,
        "Expected rotated and logged-out sessions to have revokedAt timestamp",
      );
    });
  });

  // ==========================================================================
  // 3. Strict Multi-Tenant Isolation & AES-256-GCM Secret Masking
  // ==========================================================================
  describe("3. Strict Multi-Tenant Isolation & Secret Masking", () => {
    it("encrypts Ozon, Wildberries, CDEK, and YooKassa credentials with AES-256-GCM and NEVER leaks plaintext secrets", async () => {
      const headersA = bearerHeader(merchantA.accessToken);

      // Configure Ozon credentials (sandbox mode + secret key)
      const ozonPut = await app.inject({
        method: "PUT",
        url: `/api/stores/${merchantA.storeId}/marketplaces/ozon`,
        headers: headersA,
        payload: {
          displayName: "Ozon Seller Северная Форма",
          isSandbox: true,
          credentials: {
            clientId: "918273",
            apiKey: SECRET_OZON_KEY,
          },
          syncStockEnabled: true,
          syncPricesEnabled: true,
          priceMarkupPercent: -15,
        },
      });
      assert.equal(ozonPut.statusCode, 200, ozonPut.body);
      assert.ok(
        !ozonPut.body.includes(SECRET_OZON_KEY),
        "Ozon secret leaked in PUT response!",
      );
      assert.equal(ozonPut.json().connection.hasCredentials, true);
      assert.match(ozonPut.json().connection.credentialsMask, /••••/);

      // Configure Wildberries credentials
      const wbPut = await app.inject({
        method: "PUT",
        url: `/api/stores/${merchantA.storeId}/marketplaces/wildberries`,
        headers: headersA,
        payload: {
          displayName: "WB Seller Северная Форма",
          isSandbox: true,
          credentials: {
            apiToken: SECRET_WB_TOKEN,
          },
          syncStockEnabled: true,
        },
      });
      assert.equal(wbPut.statusCode, 200, wbPut.body);
      assert.ok(
        !wbPut.body.includes(SECRET_WB_TOKEN),
        "WB secret leaked in PUT response!",
      );
      assert.equal(wbPut.json().connection.hasCredentials, true);
      assert.match(wbPut.json().connection.credentialsMask, /••••/);

      // Configure CDEK credentials
      const cdekPut = await app.inject({
        method: "PUT",
        url: `/api/stores/${merchantA.storeId}/delivery/providers/cdek`,
        headers: headersA,
        payload: {
          isEnabled: true,
          isSandbox: true,
          senderCity: "Москва",
          credentials: {
            clientId: "cdek_acc_42",
            clientSecret: SECRET_CDEK_PASS,
          },
          settings: {
            enabledModes: ["pvz", "courier", "postamat"],
          },
        },
      });
      assert.equal(cdekPut.statusCode, 200, cdekPut.body);
      assert.ok(
        !cdekPut.body.includes(SECRET_CDEK_PASS),
        "CDEK secret leaked in PUT response!",
      );
      assert.equal(cdekPut.json().provider.hasCredentials, true);
      assert.match(cdekPut.json().provider.credentialsMask, /••••/);

      // Configure & enable YooKassa credentials (also needed for Scenario 8 external gateway checkout)
      const ykPut = await app.inject({
        method: "PUT",
        url: `/api/stores/${merchantA.storeId}/payments/providers/yookassa`,
        headers: headersA,
        payload: {
          isEnabled: true,
          isSandbox: true,
          credentials: {
            shopId: "394812",
            secretKey: SECRET_YOOKASSA_KEY,
          },
          fiscalProvider: "yookassa_54fz",
          taxSystem: "usn_income",
          defaultVatCode: 1,
          sortOrder: 2,
        },
      });
      assert.equal(ykPut.statusCode, 200, ykPut.body);
      assert.ok(
        !ykPut.body.includes(SECRET_YOOKASSA_KEY),
        "YooKassa secret leaked in PUT response!",
      );
      assert.equal(ykPut.json().provider.hasCredentials, true);
      assert.match(ykPut.json().provider.credentialsMask, /••••/);

      // Verify GET endpoints NEVER leak any plaintext secret or encrypted blob
      const [mpGet, delGet, payGet, sfGet] = await Promise.all([
        app.inject({
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/marketplaces`,
          headers: headersA,
        }),
        app.inject({
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/delivery/providers`,
          headers: headersA,
        }),
        app.inject({
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/payments/providers`,
          headers: headersA,
        }),
        app.inject({
          method: "GET",
          url: `/api/storefront/${merchantA.storeSlug}`,
        }),
      ]);

      for (const res of [mpGet, delGet, payGet, sfGet]) {
        assert.equal(res.statusCode, 200);
        for (const secret of [
          SECRET_OZON_KEY,
          SECRET_WB_TOKEN,
          SECRET_CDEK_PASS,
          SECRET_YOOKASSA_KEY,
        ]) {
          assert.ok(
            !res.body.includes(secret),
            `Plaintext secret leaked in response body!`,
          );
        }
        assert.ok(
          !res.body.includes("encryptedCredentials"),
          "Raw encryptedCredentials field must not be serialized in API responses",
        );
      }

      // Verify database stores real AES-256-GCM "v1:" ciphertext, NOT plaintext
      const db = await getDb();
      const mpRows = await db
        .select()
        .from(marketplaceConnections)
        .where(eq(marketplaceConnections.storeId, merchantA.storeId));
      assert.equal(mpRows.length, 2);
      for (const row of mpRows) {
        assert.ok(row.encryptedCredentials.startsWith("v1:"));
        assert.ok(!row.encryptedCredentials.includes(SECRET_OZON_KEY));
        assert.ok(!row.encryptedCredentials.includes(SECRET_WB_TOKEN));
      }

      const [cdekRow] = await db
        .select()
        .from(deliveryProviderConfigs)
        .where(
          and(
            eq(deliveryProviderConfigs.storeId, merchantA.storeId),
            eq(deliveryProviderConfigs.providerCode, "cdek"),
          ),
        );
      assert.ok(cdekRow);
      assert.ok(cdekRow.encryptedCredentials);
      assert.ok(cdekRow.encryptedCredentials.startsWith("v1:"));
      assert.ok(!cdekRow.encryptedCredentials.includes(SECRET_CDEK_PASS));

      const [ykRow] = await db
        .select()
        .from(paymentProviderConfigs)
        .where(
          and(
            eq(paymentProviderConfigs.storeId, merchantA.storeId),
            eq(paymentProviderConfigs.providerCode, "yookassa"),
          ),
        );
      assert.ok(ykRow);
      assert.ok(ykRow.encryptedCredentials);
      assert.ok(ykRow.encryptedCredentials.startsWith("v1:"));
      assert.ok(!ykRow.encryptedCredentials.includes(SECRET_YOOKASSA_KEY));
    });

    it("enforces strict 403 multi-tenant isolation across all store resources", async () => {
      const headersB = bearerHeader(merchantB.accessToken);
      const headersC = bearerHeader(merchantC.accessToken);

      const forbiddenChecks: Array<{
        method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
        url: string;
        payload?: Record<string, unknown>;
      }> = [
        // Store read/write
        { method: "GET", url: `/api/stores/${merchantA.storeId}` },
        {
          method: "PATCH",
          url: `/api/stores/${merchantA.storeId}`,
          payload: { name: "Взломанный магазин" },
        },
        // Products read/write
        { method: "GET", url: `/api/stores/${merchantA.storeId}/products` },
        {
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/products`,
          payload: {
            title: "Чужой товар",
            priceKopecks: 100_000,
            variants: [
              { title: "Default", sku: "HACK-1", priceKopecks: 100_000 },
            ],
          },
        },
        // Orders
        { method: "GET", url: `/api/stores/${merchantA.storeId}/orders` },
        // Customers
        { method: "GET", url: `/api/stores/${merchantA.storeId}/customers` },
        // Billing read/write
        { method: "GET", url: `/api/stores/${merchantA.storeId}/billing` },
        {
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/billing/change-plan`,
          payload: { planCode: "business", billingCycle: "annual" },
        },
        // Delivery configs read/write
        {
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/delivery/providers`,
        },
        {
          method: "PUT",
          url: `/api/stores/${merchantA.storeId}/delivery/providers/cdek`,
          payload: { isEnabled: false, isSandbox: true, senderCity: "Москва" },
        },
        // Marketplace connections read/write
        { method: "GET", url: `/api/stores/${merchantA.storeId}/marketplaces` },
        {
          method: "PUT",
          url: `/api/stores/${merchantA.storeId}/marketplaces/ozon`,
          payload: { isSandbox: true },
        },
        // Shipments
        { method: "GET", url: `/api/stores/${merchantA.storeId}/shipments` },
        // Webhooks read/write
        { method: "GET", url: `/api/stores/${merchantA.storeId}/webhooks` },
        {
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/webhooks`,
          payload: {
            url: "https://attacker.example/hook",
            events: ["order.paid"],
          },
        },
        // Payments & receipts
        {
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/payments/providers`,
        },
        {
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/payments/receipts`,
        },
        { method: "GET", url: `/api/stores/${merchantA.storeId}/analytics` },
      ];

      for (const check of forbiddenChecks) {
        const res = await app.inject({
          method: check.method,
          url: check.url,
          headers: headersB,
          ...(check.payload ? { payload: check.payload } : {}),
        });
        assert.equal(
          res.statusCode,
          403,
          `Expected 403 for Merchant B calling ${check.method} ${check.url}, got ${res.statusCode}: ${res.body}`,
        );
      }

      // Bidirectional isolation between two regular merchants (Merchant C -> Store B, Merchant B -> Store C)
      const cToB = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantB.storeId}`,
        headers: headersC,
      });
      assert.equal(cToB.statusCode, 403);

      const bToC = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantC.storeId}`,
        headers: headersB,
      });
      assert.equal(bToC.statusCode, 403);
    });
  });

  // ==========================================================================
  // 4. Plan Quota Enforcement (402 Payment Required)
  // ==========================================================================
  describe("4. Plan Quota Enforcement (402 Payment Required)", () => {
    it("blocks 2nd store, grow-only themes (urban/botanika), staff beyond maxStaff=1, and webhooks on starter plan", async () => {
      const headersA = bearerHeader(merchantA.accessToken);

      // 1. Creating a 2nd store -> 402
      const secondStoreRes = await app.inject({
        method: "POST",
        url: "/api/stores",
        headers: headersA,
        payload: {
          name: "Второй Магазин Старт",
          slug: "second-store-starter",
        },
      });
      assert.equal(secondStoreRes.statusCode, 402, secondStoreRes.body);
      assert.equal(secondStoreRes.json().code, "PAYMENT_REQUIRED");

      // 2. Installing grow-only themes: urban & botanika -> 402
      for (const themeCode of ["urban", "botanika"] as const) {
        const themeRes = await app.inject({
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/themes`,
          headers: headersA,
          payload: { themeCode, publish: false },
        });
        assert.equal(
          themeRes.statusCode,
          402,
          `Expected 402 installing ${themeCode} on starter, got ${themeRes.statusCode}`,
        );
        assert.equal(themeRes.json().code, "PAYMENT_REQUIRED");
      }

      // 3. Inviting staff beyond maxStaff=1 (owner already counts as 1) -> 402
      const inviteRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/staff/invite`,
        headers: headersA,
        payload: {
          email: "manager@severforma.ru",
          role: "manager",
        },
      });
      assert.equal(inviteRes.statusCode, 402, inviteRes.body);
      assert.equal(inviteRes.json().code, "PAYMENT_REQUIRED");

      // 4. Creating webhooks when webhooksAllowed=false -> 402
      const webhookRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/webhooks`,
        headers: headersA,
        payload: {
          url: "https://crm.severforma.ru/hooks/vitrina",
          events: ["order.paid"],
          isActive: false,
        },
      });
      assert.equal(webhookRes.statusCode, 402, webhookRes.body);
      assert.equal(webhookRes.json().code, "PAYMENT_REQUIRED");
    });
  });

  // ==========================================================================
  // 5. SaaS Billing, Proration, B2B Documents, Dunning & 54-ФЗ
  // ==========================================================================
  describe("5. SaaS Billing, Proration, B2B Documents, Dunning & 54-ФЗ", () => {
    it("upgrades starter monthly -> grow annual with real proration, unlocks grow quotas, generates B2B invoice/UPD HTML, handles dunning -> recovery, and issues 54-ФЗ receipt", async () => {
      const headersA = bearerHeader(merchantA.accessToken);

      // Step A: Activate paid starter monthly first so Store A has an active paid period to prorate against
      const activateStarterRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/billing/change-plan`,
        headers: headersA,
        payload: {
          planCode: "starter",
          billingCycle: "monthly",
          paymentProvider: "yookassa",
          instantSandboxPay: true,
        },
      });
      assert.equal(activateStarterRes.statusCode, 201, activateStarterRes.body);
      const starterBody = activateStarterRes.json();
      assert.equal(starterBody.subscription.status, "active");
      assert.equal(starterBody.subscription.planCode, "starter");
      assert.equal(starterBody.subscription.billingCycle, "monthly");
      assert.equal(starterBody.invoice.status, "paid");
      assert.equal(
        starterBody.invoice.amountKopecks,
        PLANS.starter.monthlyPriceKopecks,
      );

      // Step B: Upgrade starter monthly -> grow annual and verify mid-cycle proration
      const upgradeRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/billing/change-plan`,
        headers: headersA,
        payload: {
          planCode: "grow",
          billingCycle: "annual",
          paymentProvider: "yookassa",
          instantSandboxPay: true,
        },
      });
      assert.equal(upgradeRes.statusCode, 201, upgradeRes.body);
      const upgradeBody = upgradeRes.json();

      const expectedGrowAnnual = calculatePlanPriceKopecks("grow", "annual");
      assert.equal(expectedGrowAnnual, 7_191_000);
      assert.equal(upgradeBody.proration.fromPlanCode, "starter");
      assert.equal(upgradeBody.proration.toPlanCode, "grow");
      assert.equal(upgradeBody.proration.billingCycle, "annual");
      assert.equal(upgradeBody.proration.fullPriceKopecks, expectedGrowAnnual);
      assert.ok(
        upgradeBody.proration.prorationCreditKopecks > 0,
        "Expected positive proration credit when upgrading active starter monthly -> grow annual",
      );
      assert.equal(
        upgradeBody.proration.netAmountKopecks,
        expectedGrowAnnual - upgradeBody.proration.prorationCreditKopecks,
      );
      assert.equal(
        upgradeBody.invoice.amountKopecks,
        upgradeBody.proration.netAmountKopecks,
      );
      assert.equal(upgradeBody.subscription.status, "active");
      assert.equal(upgradeBody.subscription.planCode, "grow");
      assert.equal(upgradeBody.subscription.billingCycle, "annual");
      assert.equal(upgradeBody.subscription.hasSavedPaymentMethod, true);

      // Verify 54-ФЗ subscription receipt created and renderable as HTML with FNS QR SVG
      assert.ok(upgradeBody.fiscalReceipt?.id);
      assert.equal(upgradeBody.fiscalReceipt.receiptType, "subscription");
      assert.equal(upgradeBody.fiscalReceipt.status, "issued");

      const subReceiptHtmlRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/payments/receipts/${upgradeBody.fiscalReceipt.id}/html`,
        headers: headersA,
      });
      assert.equal(subReceiptHtmlRes.statusCode, 200);
      assert.match(
        String(subReceiptHtmlRes.headers["content-type"]),
        /text\/html/i,
      );
      assert.ok(subReceiptHtmlRes.body.includes("КАССОВЫЙ ЧЕК"));
      assert.ok(subReceiptHtmlRes.body.includes("54-ФЗ"));
      assert.ok(subReceiptHtmlRes.body.includes("QR-код проверки чека ФНС"));
      assert.ok(subReceiptHtmlRes.body.includes("<svg"));
      assert.ok(subReceiptHtmlRes.body.includes("ООО «Витрина Технолоджис»"));

      // Step C: Verify increased quotas on grow -> urban theme & webhooks now succeed!
      const urbanRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/themes`,
        headers: headersA,
        payload: { themeCode: "urban", publish: true },
      });
      assert.equal(urbanRes.statusCode, 201, urbanRes.body);
      assert.equal(urbanRes.json().theme.themeCode, "urban");
      assert.equal(urbanRes.json().theme.isPublished, true);

      const hookCreateRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/webhooks`,
        headers: headersA,
        payload: {
          url: "https://crm.severforma.ru/hooks/vitrina",
          events: ["order.created", "order.paid"],
          isActive: false, // keep inactive so subsequent tests never make outbound HTTP calls
        },
      });
      assert.equal(hookCreateRes.statusCode, 201, hookCreateRes.body);
      const hookSecret = hookCreateRes.json().secret as string;
      assert.ok(hookSecret.startsWith("whsec_"));

      const hooksListRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/webhooks`,
        headers: headersA,
      });
      assert.equal(hooksListRes.statusCode, 200);
      assert.equal(hooksListRes.json().items.length, 1);
      assert.ok(
        !hooksListRes.body.includes(hookSecret),
        "Webhook signing secret must only be shown once on creation",
      );

      // Step D: Generate B2B Invoice (Счёт на оплату) for grow annual + verify HTML invoice & UPD
      const b2bRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/billing/b2b-invoice`,
        headers: headersA,
        payload: {
          planCode: "grow",
          billingCycle: "annual",
          legalName: "ООО «Северная Форма»",
          inn: "7810452311",
          kpp: "781001001",
          legalAddress: "191186, г. Санкт-Петербург, Невский пр., д. 28",
          saveRequisitesToStore: true,
        },
      });
      assert.equal(b2bRes.statusCode, 201, b2bRes.body);
      const b2bBody = b2bRes.json();
      b2bInvoiceId = b2bBody.invoice.id;
      b2bInvoiceNumber = b2bBody.invoice.invoiceNumber;
      assert.equal(b2bBody.invoice.status, "pending");
      assert.equal(b2bBody.invoice.amountKopecks, 7_191_000);

      // Verify ?kind=invoice HTML
      const invoiceHtmlRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/billing/invoices/${b2bInvoiceId}/document?kind=invoice`,
        headers: headersA,
      });
      assert.equal(invoiceHtmlRes.statusCode, 200);
      assert.match(
        String(invoiceHtmlRes.headers["content-type"]),
        /text\/html/i,
      );
      assert.ok(invoiceHtmlRes.body.includes("Счёт на оплату"));
      assert.ok(invoiceHtmlRes.body.includes(b2bInvoiceNumber));
      assert.ok(
        invoiceHtmlRes.body.includes(
          "Семьдесят одна тысяча девятьсот десять рублей 00 копеек",
        ),
        "Expected exact Russian amount-in-words in B2B invoice HTML",
      );
      assert.ok(invoiceHtmlRes.body.includes("7810452311")); // buyer INN
      assert.ok(invoiceHtmlRes.body.includes("ООО «Северная Форма»"));
      assert.ok(invoiceHtmlRes.body.includes("ООО «Витрина Технолоджис»")); // supplier
      assert.ok(invoiceHtmlRes.body.includes("7707489124")); // supplier INN
      assert.ok(invoiceHtmlRes.body.includes("044525974")); // supplier BIK

      // Verify ?kind=upd HTML
      const updHtmlRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/billing/invoices/${b2bInvoiceId}/document?kind=upd`,
        headers: headersA,
      });
      assert.equal(updHtmlRes.statusCode, 200);
      assert.match(String(updHtmlRes.headers["content-type"]), /text\/html/i);
      assert.ok(
        updHtmlRes.body.includes("Универсальный передаточный документ"),
      );
      assert.ok(
        updHtmlRes.body.includes(
          "Семьдесят одна тысяча девятьсот десять рублей 00 копеек",
        ),
      );
      assert.ok(updHtmlRes.body.includes("7810452311"));
      assert.ok(updHtmlRes.body.includes("ООО «Витрина Технолоджис»"));

      // Step E: Simulate dunning -> verify past_due + dunningAttempts -> recover after paying invoice
      const dunningRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/billing/simulate-dunning`,
        headers: headersA,
        payload: {
          mode: "fail_once",
          reason: "Недостаточно средств на карте",
        },
      });
      assert.equal(dunningRes.statusCode, 200, dunningRes.body);
      const dunningBody = dunningRes.json();
      assert.equal(dunningBody.subscription.status, "past_due");
      assert.equal(dunningBody.subscription.dunningAttempts, 1);
      assert.ok(dunningBody.subscription.nextRetryAt);
      assert.equal(dunningBody.invoice.status, "overdue");

      // While past_due, quota-gated operation must be blocked with 402
      const blockedWhilePastDue = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/staff/invite`,
        headers: headersA,
        payload: { email: "blocked@severforma.ru", role: "manager" },
      });
      assert.equal(blockedWhilePastDue.statusCode, 402);

      // Recover by paying the overdue invoice
      const payOverdueRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/billing/invoices/${dunningBody.invoice.id}/pay`,
        headers: headersA,
        payload: {
          paymentProvider: "yookassa",
          instantSandboxPay: true,
        },
      });
      assert.equal(payOverdueRes.statusCode, 200, payOverdueRes.body);
      const recoveredBody = payOverdueRes.json();
      assert.equal(recoveredBody.invoice.status, "paid");
      assert.equal(recoveredBody.subscription.status, "active");
      assert.equal(recoveredBody.subscription.planCode, "grow");
      assert.equal(recoveredBody.subscription.dunningAttempts, 0);
      assert.equal(recoveredBody.subscription.lastPaymentError, null);
      assert.ok(recoveredBody.fiscalReceipt?.id);
      assert.equal(recoveredBody.fiscalReceipt.receiptType, "subscription");

      // Verify billing overview lists invoices and subscription 54-ФЗ receipts
      const billingOverviewRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/billing`,
        headers: headersA,
      });
      assert.equal(billingOverviewRes.statusCode, 200);
      const billingOverview = billingOverviewRes.json();
      assert.equal(billingOverview.subscription.status, "active");
      assert.equal(billingOverview.subscription.planCode, "grow");
      assert.ok(billingOverview.invoices.length >= 3);
      assert.ok(billingOverview.receipts.length >= 3);
    });
  });

  // ==========================================================================
  // 6. Ozon, Wildberries & File (CSV + YML) Fast Import
  // ==========================================================================
  describe("6. Ozon, Wildberries & File Fast Import", () => {
    it("imports Ozon sandbox catalog with -15% markup & to_90 rounding, proves idempotency, imports WB sizes, and previews/executes CSV & YML", async () => {
      const headersA = bearerHeader(merchantA.accessToken);

      // Test Ozon sandbox connection
      const ozonTestRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/marketplaces/ozon/test`,
        headers: headersA,
        payload: { isSandbox: true },
      });
      assert.equal(ozonTestRes.statusCode, 200, ozonTestRes.body);
      assert.equal(ozonTestRes.json().ok, true);
      assert.equal(ozonTestRes.json().isSandbox, true);

      // Run fast Ozon import with -15% markup and to_90 rounding
      const ozonImport1 = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/imports/marketplace`,
        headers: headersA,
        payload: {
          marketplace: "ozon",
          isSandbox: true,
          priceMarkupPercent: -15,
          roundingMode: "to_90",
          autoPublish: true,
          overwriteExisting: true,
          createCollections: true,
        },
      });
      assert.equal(ozonImport1.statusCode, 201, ozonImport1.body);
      const ozonJob1 = ozonImport1.json().job;
      assert.equal(ozonJob1.status, "completed");
      assert.ok(ozonJob1.createdItems > 0, "Expected Ozon products created");
      assert.equal(ozonJob1.failedItems, 0);
      firstOzonCreatedCount = ozonJob1.createdItems;

      // Verify Ozon products, variants, attributes, collections, and ...90 ₽ pricing
      const productsAfterOzon1 = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/products?limit=100`,
        headers: headersA,
      });
      assert.equal(productsAfterOzon1.statusCode, 200);
      const ozonProducts = productsAfterOzon1.json().items;
      assert.equal(ozonProducts.length, firstOzonCreatedCount);

      let checkedVariantCount = 0;
      for (const p of ozonProducts) {
        assert.ok(
          p.ozonProductId || p.ozonOfferId,
          "Expected Ozon IDs on imported product",
        );
        assert.ok(
          Object.keys(p.attributes ?? {}).length > 0,
          `Expected attributes on Ozon product ${p.title}`,
        );
        assert.ok(p.variants.length > 0);
        for (const v of p.variants) {
          checkedVariantCount += 1;
          assert.equal(
            v.priceKopecks % 100,
            0,
            `Expected whole rubles for to_90 rounding, got ${v.priceKopecks} kopecks`,
          );
          const rubles = v.priceKopecks / 100;
          assert.equal(
            rubles % 100,
            90,
            `Expected price ending in 90 ₽ for ${v.sku}, got ${rubles} ₽`,
          );
        }
      }
      assert.ok(
        checkedVariantCount > firstOzonCreatedCount,
        "Expected multi-variant Ozon items",
      );

      // Specifically check first product KeyForge 75% Red: 8990 ₽ * 0.85 = 7641.50 ₽ -> 7690 ₽
      const keyForge = ozonProducts.find(
        (p: { ozonOfferId?: string }) => p.ozonOfferId === "OZ-KF75-PRO",
      );
      assert.ok(keyForge, "Expected KeyForge 75% product in Ozon import");
      const redVariant = keyForge.variants.find(
        (v: { sku: string }) => v.sku === "OZ-KF75-RED",
      );
      assert.equal(redVariant.priceKopecks, 769_000);

      const colsRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/collections`,
        headers: headersA,
      });
      assert.equal(colsRes.statusCode, 200);
      assert.ok(
        colsRes.json().items.length > 0,
        "Expected collections created from Ozon categories",
      );

      // Re-run Ozon import -> verify idempotency (createdItems: 0, updatedItems > 0, zero duplicates)
      const ozonImport2 = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/imports/marketplace`,
        headers: headersA,
        payload: {
          marketplace: "ozon",
          isSandbox: true,
          priceMarkupPercent: -15,
          roundingMode: "to_90",
          autoPublish: true,
          overwriteExisting: true,
          createCollections: true,
        },
      });
      assert.equal(ozonImport2.statusCode, 201, ozonImport2.body);
      const ozonJob2 = ozonImport2.json().job;
      assert.equal(ozonJob2.status, "completed");
      assert.equal(
        ozonJob2.createdItems,
        0,
        "Idempotent re-import must create 0 duplicates",
      );
      assert.equal(ozonJob2.updatedItems, firstOzonCreatedCount);

      const productsAfterOzon2 = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/products?limit=100`,
        headers: headersA,
      });
      assert.equal(
        productsAfterOzon2.json().items.length,
        firstOzonCreatedCount,
        "Product count must stay identical after Ozon re-import",
      );

      // Wildberries import -> verify wbNmId & wbChrtId on size variants
      const wbImport = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/imports/marketplace`,
        headers: headersA,
        payload: {
          marketplace: "wildberries",
          isSandbox: true,
          priceMarkupPercent: 0,
          roundingMode: "none",
          autoPublish: true,
          createCollections: true,
        },
      });
      assert.equal(wbImport.statusCode, 201, wbImport.body);
      const wbJob = wbImport.json().job;
      assert.equal(wbJob.status, "completed");
      assert.ok(wbJob.createdItems > 0);

      const db = await getDb();
      const allStoreProducts = await db
        .select()
        .from(products)
        .where(eq(products.storeId, merchantA.storeId));
      const wbProducts = allStoreProducts.filter((p) => Boolean(p.wbNmId));
      assert.equal(wbProducts.length, wbJob.createdItems);

      const allStoreVariants = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.storeId, merchantA.storeId));
      const wbVariants = allStoreVariants.filter((v) => Boolean(v.wbChrtId));
      assert.ok(
        wbVariants.length >= wbProducts.length,
        "Expected Wildberries size variants with wbChrtId",
      );

      // CSV Preview & Execute Import
      const csvText = [
        "Артикул;Название;Цена;Остаток;Категория;Бренд;Описание",
        "CSV-THERM-01;Термокружка Арктика 450 мл;1890;15;Посуда;Арктика;Двойные стенки из нержавеющей стали",
        "CSV-MAT-02;Коврик для йоги Пробковый;3290;12;Спорт;Север;Натуральная пробка и каучук 5 мм",
      ].join("\n");

      const csvPreviewRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/imports/file/preview`,
        headers: headersA,
        payload: {
          format: "csv",
          fileName: "catalog.csv",
          text: csvText,
        },
      });
      assert.equal(csvPreviewRes.statusCode, 200, csvPreviewRes.body);
      const csvPreview = csvPreviewRes.json();
      assert.equal(csvPreview.format, "csv");
      assert.equal(csvPreview.totalRows, 2);
      assert.equal(csvPreview.suggestedMapping.title, "Название");
      assert.equal(csvPreview.suggestedMapping.sku, "Артикул");
      assert.equal(csvPreview.suggestedMapping.price, "Цена");

      const csvExecRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/imports/file`,
        headers: headersA,
        payload: {
          format: "csv",
          fileName: "catalog.csv",
          text: csvText,
          autoPublish: true,
          createCollections: true,
        },
      });
      assert.equal(csvExecRes.statusCode, 201, csvExecRes.body);
      assert.equal(csvExecRes.json().job.status, "completed");
      assert.equal(csvExecRes.json().job.createdItems, 2);

      // YML XML Preview & Execute Import
      const ymlXml = `<?xml version="1.0" encoding="UTF-8"?>
<yml_catalog date="2026-12-09 12:00">
  <shop>
    <name>Поставщик РФ</name>
    <categories>
      <category id="101">Освещение</category>
    </categories>
    <offers>
      <offer id="YML-LAMP-77" available="true">
        <name>Настольная лампа Сканди LED</name>
        <vendor>NordLight</vendor>
        <vendorCode>NL-SCANDI-77</vendorCode>
        <price>4590</price>
        <oldprice>5490</oldprice>
        <currencyId>RUR</currencyId>
        <categoryId>101</categoryId>
        <count>18</count>
        <weight>1.1</weight>
        <description>Тёплый свет 3000K с сенсорным диммером.</description>
        <param name="Мощность">12 Вт</param>
      </offer>
    </offers>
  </shop>
</yml_catalog>`;

      const ymlPreviewRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/imports/file/preview`,
        headers: headersA,
        payload: {
          format: "yml",
          fileName: "supplier.yml",
          text: ymlXml,
        },
      });
      assert.equal(ymlPreviewRes.statusCode, 200, ymlPreviewRes.body);
      assert.equal(ymlPreviewRes.json().format, "yml");
      assert.equal(ymlPreviewRes.json().totalRows, 1);

      const ymlExecRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/imports/file`,
        headers: headersA,
        payload: {
          format: "yml",
          fileName: "supplier.yml",
          text: ymlXml,
          autoPublish: true,
          createCollections: true,
        },
      });
      assert.equal(ymlExecRes.statusCode, 201, ymlExecRes.body);
      assert.equal(ymlExecRes.json().job.status, "completed");
      assert.equal(ymlExecRes.json().job.createdItems, 1);

      // Verify CSV + YML products exist in catalog
      const csvSearch = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/products?search=CSV-THERM-01`,
        headers: headersA,
      });
      assert.equal(csvSearch.statusCode, 200);
      assert.equal(csvSearch.json().items.length, 1);
      assert.equal(csvSearch.json().items[0].priceKopecks, 189_000);

      const ymlSearch = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/products?search=NL-SCANDI-77`,
        headers: headersA,
      });
      assert.equal(ymlSearch.statusCode, 200);
      assert.equal(ymlSearch.json().items.length, 1);
      assert.equal(
        ymlSearch.json().items[0].yandexMarketOfferId,
        "YML-LAMP-77",
      );
      assert.equal(ymlSearch.json().items[0].priceKopecks, 459_000);
    });
  });

  // ==========================================================================
  // 7. Unified Russian Delivery Engine (All 7 Carriers)
  // ==========================================================================
  describe("7. Unified Russian Delivery Engine (All 7 Carriers)", () => {
    it("quotes Москва -> Казань and Москва pickup across all 7 Russian carriers, and browses real PVZs in Казань & Санкт-Петербург", async () => {
      const headersA = bearerHeader(merchantA.accessToken);

      // Cities autocomplete
      const citiesRes = await app.inject({
        method: "GET",
        url: "/api/delivery/cities?q=Каз",
      });
      assert.equal(citiesRes.statusCode, 200);
      assert.ok(
        citiesRes
          .json()
          .cities.some((c: { name: string }) => c.name === "Казань"),
      );

      // Quote Москва -> Казань (all 6 interstate carriers automatically)
      const kazanQuoteRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/delivery/quote`,
        headers: headersA,
        payload: {
          toCity: "Казань",
          weightGrams: 1200,
          subtotalKopecks: 200_000,
        },
      });
      assert.equal(kazanQuoteRes.statusCode, 200, kazanQuoteRes.body);
      const kazanQuote = kazanQuoteRes.json();
      assert.equal(kazanQuote.fromCity, "Москва");
      assert.equal(kazanQuote.toCity, "Казань");

      const interstateCarriers = new Set<string>(
        kazanQuote.tariffs.map((t: { providerCode: string }) => t.providerCode),
      );
      for (const expectedCarrier of [
        "ozon_delivery",
        "cdek",
        "yandex_delivery",
        "boxberry",
        "fivepost",
        "russian_post",
      ]) {
        assert.ok(
          interstateCarriers.has(expectedCarrier),
          `Expected tariff for ${expectedCarrier} on Москва -> Казань route`,
        );
      }

      // Quote same-city Москва -> Москва OR explicit custom_pickup -> verifies 7th carrier (Самовывоз)
      const moscowQuoteRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/delivery/quote`,
        headers: headersA,
        payload: {
          toCity: "Москва",
          weightGrams: 1200,
          subtotalKopecks: 200_000,
        },
      });
      assert.equal(moscowQuoteRes.statusCode, 200, moscowQuoteRes.body);
      const all7Carriers = new Set<string>(
        moscowQuoteRes
          .json()
          .tariffs.map((t: { providerCode: string }) => t.providerCode),
      );
      for (const expectedCarrier of [
        "ozon_delivery",
        "cdek",
        "yandex_delivery",
        "boxberry",
        "fivepost",
        "russian_post",
        "custom_pickup",
      ]) {
        assert.ok(
          all7Carriers.has(expectedCarrier),
          `Expected all 7 carriers including ${expectedCarrier} for store home city`,
        );
      }
      const pickupTariff = moscowQuoteRes
        .json()
        .tariffs.find(
          (t: { providerCode: string }) => t.providerCode === "custom_pickup",
        );
      assert.equal(pickupTariff.priceKopecks, 0);

      // Browse PVZ in Казань
      const kazanPvzRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/delivery/pvz?city=${encodeURIComponent("Казань")}`,
        headers: headersA,
      });
      assert.equal(kazanPvzRes.statusCode, 200, kazanPvzRes.body);
      const kazanPoints = kazanPvzRes.json().points;
      assert.ok(
        kazanPoints.length >= 5,
        "Expected multiple PVZ points in Казань",
      );
      for (const pt of kazanPoints) {
        assert.equal(pt.city, "Казань");
        assert.ok(pt.lat > 55 && pt.lat < 56.5, `Invalid Kazan lat: ${pt.lat}`);
        assert.ok(pt.lng > 48.5 && pt.lng < 50, `Invalid Kazan lng: ${pt.lng}`);
        assert.ok(pt.address && pt.address.length > 5);
        assert.ok(pt.workHours && pt.workHours.length > 3);
      }

      // Browse PVZ in Санкт-Петербург
      const spbPvzRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/delivery/pvz?city=${encodeURIComponent("Санкт-Петербург")}`,
        headers: headersA,
      });
      assert.equal(spbPvzRes.statusCode, 200, spbPvzRes.body);
      const spbPoints = spbPvzRes.json().points;
      assert.ok(
        spbPoints.length >= 5,
        "Expected multiple PVZ points in Санкт-Петербург",
      );
      for (const pt of spbPoints) {
        assert.equal(pt.city, "Санкт-Петербург");
        assert.ok(pt.lat > 59 && pt.lat < 60.5, `Invalid SPb lat: ${pt.lat}`);
        assert.ok(pt.lng > 29.5 && pt.lng < 31, `Invalid SPb lng: ${pt.lng}`);
        assert.ok(pt.address && pt.address.length > 5);
        assert.ok(pt.workHours && pt.workHours.length > 3);
      }
    });
  });

  // ==========================================================================
  // 8. Full Public Storefront -> Cart -> Checkout -> Payment -> 54-ФЗ -> Shipment -> Tracking -> Refund
  // ==========================================================================
  describe("8. Full Public Storefront Checkout, Payments, 54-ФЗ, Shipments, Tracking, Refund & SEO", () => {
    it("runs complete D2C buyer + merchant fulfillment lifecycle end-to-end", async () => {
      const headersA = bearerHeader(merchantA.accessToken);
      const slug = merchantA.storeSlug;

      // Setup promo code WELCOME10 (10% discount)
      const promoRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/promo-codes`,
        headers: headersA,
        payload: {
          code: "WELCOME10",
          description: "Скидка 10% на первый заказ",
          discountType: "percent",
          discountValue: 10,
          isActive: true,
        },
      });
      assert.equal(promoRes.statusCode, 201, promoRes.body);

      // 8.1 Public Storefront Bootstrap
      const sfRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}`,
      });
      assert.equal(sfRes.statusCode, 200, sfRes.body);
      const sfBody = sfRes.json();
      assert.equal(sfBody.store.slug, slug);
      assert.equal(sfBody.theme.themeCode, "urban");
      assert.ok(sfBody.featuredProducts.length > 0);
      assert.ok(sfBody.collections.length > 0);
      assert.equal(sfBody.pages.length, 5);
      assert.equal(sfBody.menus.length, 3);
      assert.ok(
        sfBody.paymentProviders.some(
          (p: { providerCode: string }) => p.providerCode === "yookassa",
        ),
      );
      assert.ok(
        sfBody.paymentProviders.some(
          (p: { providerCode: string }) => p.providerCode === "vitrina_pay",
        ),
      );

      // 8.2 Catalog Search, Filter & Facets
      const catalogRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/products?search=${encodeURIComponent("KeyForge")}&inStockOnly=true&sort=price_asc`,
      });
      assert.equal(catalogRes.statusCode, 200, catalogRes.body);
      const catalogBody = catalogRes.json();
      assert.equal(catalogBody.total, 1);
      assert.ok(catalogBody.facets.vendors.length > 0);
      assert.ok(catalogBody.facets.productTypes.length > 0);
      assert.ok(catalogBody.facets.collections.length > 0);
      assert.ok(catalogBody.facets.priceRange.maxKopecks > 0);

      const chosenProduct = catalogBody.products[0];
      order1ProductId = chosenProduct.id;
      order1ProductHandle = chosenProduct.handle;
      const chosenVariant = chosenProduct.variants[0];
      order1VariantId = chosenVariant.id;
      const initialInventoryQty = chosenVariant.inventoryQty as number;
      assert.ok(initialInventoryQty >= 5);

      // 8.3 Product Detail + Submit Review -> verify ratingAvg updated
      const detailBefore = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/products/${order1ProductHandle}`,
      });
      assert.equal(detailBefore.statusCode, 200);
      assert.equal(detailBefore.json().product.id, order1ProductId);

      const review1Res = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/products/${order1ProductHandle}/reviews`,
        payload: {
          authorName: "Алексей Смирнов",
          authorCity: "Казань",
          rating: 5,
          title: "Отличная механика!",
          body: "Очень тихие линейные свитчи и качественный алюминиевый корпус.",
        },
      });
      assert.equal(review1Res.statusCode, 201, review1Res.body);

      const review2Res = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/products/${order1ProductHandle}/reviews`,
        payload: {
          authorName: "Мария Кузнецова",
          authorCity: "Москва",
          rating: 4,
          body: "Красивая подсветка, доставка в срок, всё понравилось.",
        },
      });
      assert.equal(review2Res.statusCode, 201, review2Res.body);
      assert.equal(review2Res.json().productRating.ratingAvg, 4.5);
      assert.equal(review2Res.json().productRating.reviewsCount, 2);

      const detailAfter = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/products/${order1ProductHandle}`,
      });
      assert.equal(detailAfter.statusCode, 200);
      assert.equal(detailAfter.json().product.ratingAvg, 4.5);
      assert.equal(detailAfter.json().product.reviewsCount, 2);
      assert.equal(detailAfter.json().reviews.length, 2);

      // 8.4 Cart CRUD + Promo Code WELCOME10
      const cartAddRes = await app.inject({
        method: "PUT",
        url: `/api/storefront/${slug}/cart`,
        payload: {
          addItem: {
            productId: order1ProductId,
            variantId: order1VariantId,
            quantity: 1,
          },
        },
      });
      assert.equal(cartAddRes.statusCode, 200, cartAddRes.body);
      const cartToken = cartAddRes.json().sessionToken as string;
      assert.ok(cartToken);
      assert.equal(cartAddRes.json().itemsCount, 1);

      const cartUpdateRes = await app.inject({
        method: "PUT",
        url: `/api/storefront/${slug}/cart`,
        headers: { "x-cart-token": cartToken },
        payload: {
          updateItem: {
            variantId: order1VariantId,
            quantity: 2,
          },
          promoCode: "WELCOME10",
          deliveryCity: "Казань",
        },
      });
      assert.equal(cartUpdateRes.statusCode, 200, cartUpdateRes.body);
      const updatedCart = cartUpdateRes.json();
      assert.equal(updatedCart.itemsCount, 2);
      assert.equal(updatedCart.subtotalKopecks, chosenVariant.priceKopecks * 2);
      assert.equal(updatedCart.promoValidation.valid, true);
      assert.equal(
        updatedCart.discountKopecks,
        Math.round(updatedCart.subtotalKopecks * 0.1),
      );
      assert.equal(
        updatedCart.estimatedTotalKopecks,
        updatedCart.subtotalKopecks - updatedCart.discountKopecks,
      );

      const cartGetRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/cart?sessionToken=${encodeURIComponent(cartToken)}`,
      });
      assert.equal(cartGetRes.statusCode, 200);
      assert.equal(cartGetRes.json().itemsCount, 2);
      assert.equal(cartGetRes.json().cart.promoCode, "WELCOME10");

      // 8.5 Fetch CDEK PVZ & Tariff in Казань for Checkout #1
      const cdekPvzRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/delivery/pvz?city=${encodeURIComponent("Казань")}&providerCode=cdek`,
      });
      assert.equal(cdekPvzRes.statusCode, 200);
      const cdekPvz = cdekPvzRes.json().points[0];
      assert.ok(cdekPvz?.code);

      const cdekQuoteRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/delivery/quote`,
        payload: {
          city: "Казань",
          weightGrams: chosenVariant.weightGrams * 2,
          subtotalKopecks: updatedCart.subtotalKopecks,
          providerCode: "cdek",
          mode: "pvz",
        },
      });
      assert.equal(cdekQuoteRes.statusCode, 200);
      const cdekTariff = cdekQuoteRes.json().tariffs[0];
      assert.ok(cdekTariff?.tariffCode);

      // Verify 152-ФЗ consent refusal rejected with 400
      const noConsentRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        headers: { "x-cart-token": cartToken },
        payload: {
          customerName: "Иван Петров",
          customerEmail: "ivan.petrov@example.ru",
          customerPhone: "+7 (917) 222-33-44",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: cdekPvz.address,
          deliveryPvzCode: cdekPvz.code,
          deliveryPvzName: cdekPvz.name,
          deliveryTariffCode: cdekTariff.tariffCode,
          paymentProvider: "yookassa",
          promoCode: "WELCOME10",
          consent152Fz: false,
        },
      });
      assert.equal(noConsentRes.statusCode, 400);

      // Checkout Order #1 via YooKassa (external gateway) + CDEK PVZ
      const checkout1Res = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        headers: { "x-cart-token": cartToken },
        payload: {
          customerName: "Иван Петров",
          customerEmail: "ivan.petrov@example.ru",
          customerPhone: "+7 (917) 222-33-44",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: cdekPvz.address,
          deliveryPvzCode: cdekPvz.code,
          deliveryPvzName: cdekPvz.name,
          deliveryTariffCode: cdekTariff.tariffCode,
          paymentProvider: "yookassa",
          promoCode: "WELCOME10",
          consent152Fz: true,
        },
      });
      assert.equal(checkout1Res.statusCode, 201, checkout1Res.body);
      const checkout1 = checkout1Res.json();

      order1Id = checkout1.order.id;
      order1Number = checkout1.order.orderNumber;
      order1TotalKopecks = checkout1.order.totalKopecks;
      assert.equal(checkout1.order.paymentStatus, "pending");
      assert.equal(checkout1.order.paymentProvider, "yookassa");
      assert.equal(checkout1.order.deliveryProvider, "cdek");
      assert.equal(checkout1.order.promoCode, "WELCOME10");
      assert.equal(
        checkout1.order.discountKopecks,
        Math.round(checkout1.order.subtotalKopecks * 0.1),
      );
      assert.ok(checkout1.externalPaymentId);
      assert.ok(
        checkout1.paymentUrl,
        "Expected sandbox paymentUrl for YooKassa checkout",
      );
      assert.equal(checkout1.isSandbox, true);

      // Verify variant inventory decremented atomically by 2
      const db = await getDb();
      const [variantAfterCheckout1] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, order1VariantId));
      assert.equal(
        variantAfterCheckout1?.inventoryQty,
        initialInventoryQty - 2,
      );

      // 8.6 Complete sandbox payment for Order #1
      const pay1Res = await app.inject({
        method: "POST",
        url: `/api/payments/sandbox/${encodeURIComponent(checkout1.externalPaymentId)}/complete`,
        payload: { method: "bank_card", cardBrand: "Мир", cardLast4: "4421" },
      });
      assert.equal(pay1Res.statusCode, 200, pay1Res.body);
      const pay1Body = pay1Res.json();
      assert.equal(pay1Body.status, "succeeded");
      assert.equal(pay1Body.order.paymentStatus, "paid");
      assert.equal(pay1Body.order.status, "confirmed");

      // Verify 0.5% (50 bps) platform fee accrued on grow plan for external YooKassa gateway
      const expectedOrder1Fee = Math.round((order1TotalKopecks * 50) / 10_000);
      assert.ok(expectedOrder1Fee > 0);
      assert.equal(pay1Body.platformFee.planCode, "grow");
      assert.equal(pay1Body.platformFee.feeRateBps, 50);
      assert.equal(pay1Body.platformFee.feeAmountKopecks, expectedOrder1Fee);
      assert.equal(pay1Body.platformFee.ledgerEntry.status, "accrued");
      order1PlatformFeeKopecks = expectedOrder1Fee;

      // Verify DB platform_fee_ledger entry
      const feeRowsAfter1 = await db
        .select()
        .from(platformFeeLedger)
        .where(eq(platformFeeLedger.orderId, order1Id));
      assert.equal(feeRowsAfter1.length, 1);
      assert.equal(feeRowsAfter1[0]?.feeRateBps, 50);
      assert.equal(feeRowsAfter1[0]?.feeAmountKopecks, expectedOrder1Fee);

      // Verify 54-ФЗ sell receipt issued & publicly viewable at /api/public/receipts/:receiptId
      assert.ok(pay1Body.fiscalReceipt?.id);
      order1ReceiptId = pay1Body.fiscalReceipt.id;
      assert.equal(pay1Body.fiscalReceipt.receiptType, "sell");
      assert.equal(pay1Body.fiscalReceipt.status, "issued");
      assert.equal(pay1Body.fiscalReceipt.amountKopecks, order1TotalKopecks);

      const pubReceipt1Res = await app.inject({
        method: "GET",
        url: `/api/public/receipts/${order1ReceiptId}`,
      });
      assert.equal(pubReceipt1Res.statusCode, 200);
      assert.match(
        String(pubReceipt1Res.headers["content-type"]),
        /text\/html/i,
      );
      assert.ok(pubReceipt1Res.body.includes("КАССОВЫЙ ЧЕК"));
      assert.ok(pubReceipt1Res.body.includes("ПРИХОД"));
      assert.ok(pubReceipt1Res.body.includes("QR-код проверки чека ФНС"));
      assert.ok(pubReceipt1Res.body.includes("<svg"));

      // 8.7 Checkout Order #2 using vitrina_pay -> complete payment -> verify 0 ₽ platform fee!
      const checkout2Res = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        payload: {
          customerName: "Елена Орлова",
          customerEmail: "elena.orlova@example.ru",
          customerPhone: "+7 (903) 777-88-99",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: cdekPvz.address,
          deliveryPvzCode: cdekPvz.code,
          deliveryPvzName: cdekPvz.name,
          deliveryTariffCode: cdekTariff.tariffCode,
          paymentProvider: "vitrina_pay",
          consent152Fz: true,
          items: [
            {
              productId: order1ProductId,
              variantId: order1VariantId,
              quantity: 1,
            },
          ],
        },
      });
      assert.equal(checkout2Res.statusCode, 201, checkout2Res.body);
      const checkout2 = checkout2Res.json();
      order2Id = checkout2.order.id;
      assert.ok(checkout2.externalPaymentId);

      const pay2Res = await app.inject({
        method: "POST",
        url: `/api/payments/sandbox/${encodeURIComponent(checkout2.externalPaymentId)}/complete`,
        payload: { method: "bank_card" },
      });
      assert.equal(pay2Res.statusCode, 200, pay2Res.body);
      const pay2Body = pay2Res.json();
      assert.equal(pay2Body.order.paymentStatus, "paid");
      assert.equal(pay2Body.platformFee.feeRateBps, 0);
      assert.equal(pay2Body.platformFee.feeAmountKopecks, 0);
      assert.equal(pay2Body.platformFee.ledgerEntry, null);
      assert.equal(pay2Body.order.platformFeeKopecks, 0);
      order2ReceiptId = pay2Body.fiscalReceipt.id;
      assert.ok(order2ReceiptId);

      // Confirm platform_fee_ledger has ZERO rows for vitrina_pay order
      const feeRowsOrder2 = await db
        .select()
        .from(platformFeeLedger)
        .where(eq(platformFeeLedger.orderId, order2Id));
      assert.equal(feeRowsOrder2.length, 0);

      // Merchant fees endpoint matches Order #1 fee only
      const feesApiRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/payments/fees`,
        headers: headersA,
      });
      assert.equal(feesApiRes.statusCode, 200);
      assert.equal(
        feesApiRes.json().totals.totalKopecks,
        order1PlatformFeeKopecks,
      );
      assert.equal(feesApiRes.json().totals.ordersCount, 1);

      // 8.8 Merchant creates CDEK shipment -> 100x150mm label with Code128 SVG -> advance to delivered
      const shipRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/orders/${order1Id}/shipments`,
        headers: headersA,
        payload: {},
      });
      assert.equal(shipRes.statusCode, 201, shipRes.body);
      const shipment = shipRes.json().shipment;
      shipment1Id = shipment.id;
      shipment1Tracking = shipment.trackingNumber;
      assert.ok(
        shipment1Tracking.startsWith("CDEK-"),
        `Expected CDEK- tracking prefix, got ${shipment1Tracking}`,
      );
      assert.equal(shipment.providerCode, "cdek");

      // Printable 100x150mm label HTML with inline Code128 SVG
      const labelRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/shipments/${shipment1Id}/label`,
        headers: headersA,
      });
      assert.equal(labelRes.statusCode, 200);
      assert.match(String(labelRes.headers["content-type"]), /text\/html/i);
      assert.ok(labelRes.body.includes("100mm"));
      assert.ok(labelRes.body.includes("150mm"));
      assert.ok(labelRes.body.includes("<svg"));
      assert.ok(labelRes.body.includes(shipment1Tracking));
      assert.ok(labelRes.body.includes("Казань"));

      // Advance tracking through in_transit -> arrived_at_pvz -> delivered
      const adv1 = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/shipments/${shipment1Id}/advance-status`,
        headers: headersA,
        payload: { targetStatus: "in_transit" },
      });
      assert.equal(adv1.statusCode, 200, adv1.body);
      assert.equal(adv1.json().newStatus, "in_transit");

      const adv2 = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/shipments/${shipment1Id}/advance-status`,
        headers: headersA,
        payload: { targetStatus: "delivered" },
      });
      assert.equal(adv2.statusCode, 200, adv2.body);
      assert.equal(adv2.json().newStatus, "delivered");
      assert.ok(adv2.json().shipment.deliveredAt);
      assert.ok(adv2.json().shipment.trackingHistory.length >= 3);

      // Verify order.status automatically synced to "delivered"
      const order1DetailRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/orders/${order1Id}`,
        headers: headersA,
      });
      assert.equal(order1DetailRes.statusCode, 200);
      assert.equal(order1DetailRes.json().order.status, "delivered");

      // 8.9 Public order tracking /api/storefront/:slug/track/:orderNumber
      const trackMaskedRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/track/${encodeURIComponent(order1Number)}`,
      });
      assert.equal(trackMaskedRes.statusCode, 200, trackMaskedRes.body);
      const trackMasked = trackMaskedRes.json();
      assert.equal(trackMasked.isVerifiedContact, false);
      assert.equal(trackMasked.order.status, "delivered");
      assert.equal(trackMasked.order.paymentStatus, "paid");
      assert.ok(trackMasked.order.customerEmail.includes("***"));
      assert.deepEqual(trackMasked.shipments, []);
      assert.deepEqual(trackMasked.fiscalReceipts, []);
      assert.deepEqual(trackMasked.items, []);
      assert.equal(trackMasked.order.paymentUrl, null);
      const trackVerifiedRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/track/${encodeURIComponent(order1Number)}?email=${encodeURIComponent("ivan.petrov@example.ru")}`,
      });
      assert.equal(trackVerifiedRes.statusCode, 200);
      assert.equal(trackVerifiedRes.json().isVerifiedContact, true);
      assert.equal(
        trackVerifiedRes.json().order.customerEmail,
        "ivan.petrov@example.ru",
      );

      assert.equal(trackVerifiedRes.json().shipments.length, 1);
      assert.equal(
        trackVerifiedRes.json().shipments[0].trackingNumber,
        shipment1Tracking,
      );
      assert.ok(
        trackVerifiedRes.json().shipments[0].trackingHistory.length >= 3,
      );
      assert.equal(trackVerifiedRes.json().fiscalReceipts.length, 1);
      assert.equal(
        trackVerifiedRes.json().fiscalReceipts[0].receiptUrl,
        `/api/public/receipts/${order1ReceiptId}`,
      );

      // 8.10 Merchant issues full refund on Order #2 -> verify sell_refund 54-ФЗ receipt
      const refundRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/orders/${order2Id}/refund`,
        headers: headersA,
        payload: {
          reason: "Покупатель передумал до отправки",
        },
      });
      assert.equal(refundRes.statusCode, 200, refundRes.body);
      const refundBody = refundRes.json();
      assert.equal(refundBody.isFullRefund, true);
      assert.equal(refundBody.order.paymentStatus, "refunded");
      assert.equal(refundBody.order.status, "refunded");
      assert.ok(refundBody.fiscalReceipt?.id);
      assert.equal(refundBody.fiscalReceipt.receiptType, "sell_refund");
      assert.equal(refundBody.fiscalReceipt.status, "issued");

      const pubRefundReceiptRes = await app.inject({
        method: "GET",
        url: `/api/public/receipts/${refundBody.fiscalReceipt.id}`,
      });
      assert.equal(pubRefundReceiptRes.statusCode, 200);
      assert.ok(pubRefundReceiptRes.body.includes("ВОЗВРАТ ПРИХОДА"));
      assert.ok(pubRefundReceiptRes.body.includes("<svg"));

      // Over-refund protection: second refund on already fully refunded Order #2 MUST fail with 400
      const doubleRefundRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/orders/${order2Id}/refund`,
        headers: headersA,
        payload: { reason: "Повторный возврат" },
      });
      assert.equal(doubleRefundRes.statusCode, 400);

      // Cross-tenant checkout variant injection: Store B checkout using Store A's variant MUST fail with 400
      const crossTenantCheckoutRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${merchantB.storeSlug}/checkout`,
        payload: {
          customerName: "Атакующий Клиент",
          customerEmail: "attacker@example.ru",
          customerPhone: "+7 (999) 000-00-01",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Москва",
          deliveryAddress: "г. Москва, ул. Тверская, 1",
          deliveryTariffCode: "136",
          paymentProvider: "vitrina_pay",
          consent152Fz: true,
          items: [
            {
              productId: order1ProductId,
              variantId: order1VariantId,
              quantity: 1,
            },
          ],
        },
      });
      assert.equal(crossTenantCheckoutRes.statusCode, 400);

      // Cross-tenant IDOR checks: Merchant B uses own storeId with Merchant A's entity IDs -> MUST return 404
      const headersB = bearerHeader(merchantB.accessToken);
      const idorChecks: Array<{
        method: "GET" | "POST";
        url: string;
        payload?: Record<string, unknown>;
      }> = [
        {
          method: "GET",
          url: `/api/stores/${merchantB.storeId}/orders/${order1Id}`,
        },
        {
          method: "POST",
          url: `/api/stores/${merchantB.storeId}/orders/${order1Id}/refund`,
          payload: { reason: "IDOR" },
        },
        {
          method: "GET",
          url: `/api/stores/${merchantB.storeId}/billing/invoices/${b2bInvoiceId}/document?kind=invoice`,
        },
        {
          method: "GET",
          url: `/api/stores/${merchantB.storeId}/payments/receipts/${order1ReceiptId}/html`,
        },
        {
          method: "GET",
          url: `/api/stores/${merchantB.storeId}/shipments/${shipment1Id}/label`,
        },
        {
          method: "POST",
          url: `/api/stores/${merchantB.storeId}/shipments/${shipment1Id}/advance-status`,
          payload: { targetStatus: "cancelled" },
        },
      ];
      for (const check of idorChecks) {
        const res = await app.inject({
          method: check.method,
          url: check.url,
          headers: headersB,
          ...(check.payload ? { payload: check.payload } : {}),
        });
        assert.equal(
          res.statusCode,
          404,
          `Expected 404 for cross-tenant IDOR ${check.method} ${check.url}, got ${res.statusCode}: ${res.body}`,
        );
      }

      // Order cancellation restores tracked inventory atomically
      const [varBeforeCancel] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, order1VariantId));
      const qtyBeforeCancelOrder = varBeforeCancel!.inventoryQty;

      const codCheckoutRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        payload: {
          customerName: "Павел Отменов",
          customerEmail: "pavel.cancel@example.ru",
          customerPhone: "+7 (905) 333-44-55",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: cdekPvz.address,
          deliveryPvzCode: cdekPvz.code,
          deliveryPvzName: cdekPvz.name,
          deliveryTariffCode: cdekTariff.tariffCode,
          paymentProvider: "cod",
          consent152Fz: true,
          items: [
            {
              productId: order1ProductId,
              variantId: order1VariantId,
              quantity: 1,
            },
          ],
        },
      });
      assert.equal(codCheckoutRes.statusCode, 201, codCheckoutRes.body);
      const codOrderId = codCheckoutRes.json().order.id as string;

      const [varAfterCod] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, order1VariantId));
      assert.equal(varAfterCod?.inventoryQty, qtyBeforeCancelOrder - 1);

      const cancelRes = await app.inject({
        method: "PATCH",
        url: `/api/stores/${merchantA.storeId}/orders/${codOrderId}`,
        headers: headersA,
        payload: {
          status: "cancelled",
          internalNote: "Отменено по просьбе клиента",
        },
      });
      assert.equal(cancelRes.statusCode, 200, cancelRes.body);
      assert.equal(cancelRes.json().order.status, "cancelled");
      assert.equal(cancelRes.json().inventoryRestored, true);
      assert.equal(cancelRes.json().restoredUnits, 1);

      const [varAfterCancel] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, order1VariantId));
      assert.equal(varAfterCancel?.inventoryQty, qtyBeforeCancelOrder);

      // 8.11 YML Feed, Sitemap.xml, Robots.txt
      const ymlFeedRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/feed.yml`,
      });
      assert.equal(ymlFeedRes.statusCode, 200);
      assert.match(
        String(ymlFeedRes.headers["content-type"]),
        /application\/xml/i,
      );
      assert.ok(ymlFeedRes.body.startsWith("<?xml"));
      assert.ok(ymlFeedRes.body.includes("<yml_catalog"));
      assert.ok(ymlFeedRes.body.includes("<offers>"));
      assert.ok(ymlFeedRes.body.includes("<offer "));

      const sitemapRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/sitemap.xml`,
      });
      assert.equal(sitemapRes.statusCode, 200);
      assert.match(
        String(sitemapRes.headers["content-type"]),
        /application\/xml/i,
      );
      assert.ok(sitemapRes.body.includes("<urlset"));
      assert.ok(sitemapRes.body.includes(`/products/${order1ProductHandle}`));
      assert.ok(sitemapRes.body.includes("/pages/dostavka-i-oplata"));

      const robotsRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/robots.txt`,
      });
      assert.equal(robotsRes.statusCode, 200);
      assert.match(String(robotsRes.headers["content-type"]), /text\/plain/i);
      assert.ok(robotsRes.body.includes("User-agent: *"));
      assert.ok(robotsRes.body.includes("Sitemap:"));
    });
  });

  // ==========================================================================
  // 9. Analytics, Platform Super-Admin & Caddy On-Demand TLS
  // ==========================================================================
  describe("9. Analytics, Platform Super-Admin & Caddy TLS Verification", () => {
    it("computes accurate merchant analytics, top products, carrier breakdown, and 7/7 onboardingChecklist", async () => {
      const headersA = bearerHeader(merchantA.accessToken);
      const res = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/analytics?days=30`,
        headers: headersA,
      });
      assert.equal(res.statusCode, 200, res.body);
      const body = res.json();

      // Order #1 is delivered+paid; Order #2 was refunded; Order #3 was cancelled -> revenue strictly equals Order #1
      assert.equal(body.kpis.revenueKopecks, order1TotalKopecks);
      assert.equal(body.kpis.ordersCount, 3);
      assert.equal(body.kpis.paidOrdersCount, 1);
      assert.equal(body.kpis.platformFeesKopecks, order1PlatformFeeKopecks);
      assert.ok(body.kpis.productsCount > firstOzonCreatedCount);
      assert.ok(body.kpis.ozonSyncedCount >= firstOzonCreatedCount);
      assert.ok(body.kpis.wbSyncedCount > 0);
      assert.equal(body.kpis.customersCount, 3);

      // Top products reflects Order #1 product
      assert.ok(body.topProducts.length >= 1);
      const top = body.topProducts[0];
      assert.equal(top.productId, order1ProductId);
      assert.equal(top.unitsSold, 2);

      // Delivery provider breakdown includes СДЭК
      const cdekStat = body.byDeliveryProvider.find(
        (d: { providerCode: string }) => d.providerCode === "cdek",
      );
      assert.ok(cdekStat);
      assert.equal(cdekStat.ordersCount, 3);
      assert.equal(cdekStat.revenueKopecks, order1TotalKopecks);

      // All 7 dynamic onboarding checklist items completed
      assert.equal(body.onboardingChecklist.hasProducts, true);
      assert.equal(body.onboardingChecklist.hasMarketplaceSync, true);
      assert.equal(body.onboardingChecklist.hasCustomizedTheme, true);
      assert.equal(body.onboardingChecklist.hasDeliveryEnabled, true);
      assert.equal(body.onboardingChecklist.hasPaymentEnabled, true);
      assert.equal(body.onboardingChecklist.hasLegalDetails, true);
      assert.equal(body.onboardingChecklist.hasFirstOrder, true);
      assert.equal(body.onboardingChecklist.completedCount, 7);
      assert.equal(body.onboardingChecklist.totalCount, 7);
    });

    it("enforces 403 on /api/platform/overview for non-admin merchants and reports real MRR/ARR/GMV/stores for super_admin", async () => {
      // Non-admin merchant rejected with 403
      const merchantDenied = await app.inject({
        method: "GET",
        url: "/api/platform/overview",
        headers: bearerHeader(merchantB.accessToken),
      });
      assert.equal(merchantDenied.statusCode, 403);
      assert.equal(merchantDenied.json().code, "FORBIDDEN");

      // Super-admin gets real platform-wide metrics
      const adminRes = await app.inject({
        method: "GET",
        url: "/api/platform/overview",
        headers: bearerHeader(merchantA.accessToken),
      });
      assert.equal(adminRes.statusCode, 200, adminRes.body);
      const ov = adminRes.json().overview;

      assert.equal(ov.totalStores, 3);
      assert.equal(ov.activeStores, 3);
      assert.equal(ov.activeSubscriptions, 1); // Store A on grow annual
      assert.equal(ov.trialingSubscriptions, 2); // Store B & Store C on starter trial
      assert.equal(
        ov.mrrKopecks,
        Math.round(PLANS.grow.annualTotalKopecks / 12),
      );
      assert.equal(ov.arrKopecks, ov.mrrKopecks * 12);
      assert.equal(ov.totalGmvKopecks, order1TotalKopecks);
      assert.equal(ov.paidGmvKopecks, order1TotalKopecks);
      assert.equal(ov.platformFeeRevenueKopecks, order1PlatformFeeKopecks);
      assert.ok(ov.paidSubscriptionRevenueKopecks > 0);
      assert.equal(ov.superAdminUsers, 1);
      assert.equal(ov.merchantUsers, 2);
      assert.equal(ov.totalUsers, 3);
    });

    it("verifies Caddy On-Demand TLS domains (/api/internal/domains/verify)", async () => {
      const platformDomain = getEnv().platformDomain;

      // Valid store subdomain -> 200
      const validSub = await app.inject({
        method: "GET",
        url: `/api/internal/domains/verify?domain=${encodeURIComponent(`${merchantA.storeSlug}.${platformDomain}`)}`,
      });
      assert.equal(validSub.statusCode, 200, validSub.body);
      assert.equal(validSub.json().allowed, true);
      assert.equal(validSub.json().reason, "store_subdomain");
      assert.equal(validSub.json().slug, merchantA.storeSlug);

      // Root platform domain -> 200
      const rootDomain = await app.inject({
        method: "GET",
        url: `/api/internal/domains/verify?domain=${encodeURIComponent(platformDomain)}`,
      });
      assert.equal(rootDomain.statusCode, 200);
      assert.equal(rootDomain.json().allowed, true);

      // Unknown subdomain -> 404
      const unknownSub = await app.inject({
        method: "GET",
        url: `/api/internal/domains/verify?domain=${encodeURIComponent(`nonexistent-shop-999.${platformDomain}`)}`,
      });
      assert.equal(unknownSub.statusCode, 404);
      assert.equal(unknownSub.json().allowed, false);

      // Unknown custom domain -> 404
      const unknownCustom = await app.inject({
        method: "GET",
        url: "/api/internal/domains/verify?domain=unknown-external-domain.ru",
      });
      assert.equal(unknownCustom.statusCode, 404);
      assert.equal(unknownCustom.json().allowed, false);

      // Missing domain query -> 400
      const missingDomain = await app.inject({
        method: "GET",
        url: "/api/internal/domains/verify",
      });
      assert.equal(missingDomain.statusCode, 400);
    });
  });

  // ==========================================================================
  // 10. Security Hardening Regression Tests (All 5 Audit Fixes)
  // ==========================================================================
  describe("10. Security Hardening Regression Tests (5 Audit Fixes)", () => {
    it("10.1 rejects b2b_*/cod_*/non-sandbox IDs and isSandbox: false providers on sandbox payment endpoints (403)", async () => {
      const headersA = bearerHeader(merchantA.accessToken);
      const slug = merchantA.storeSlug;

      // Enable invoice_b2b (offline B2B bank transfer, isSandbox: false)
      const b2bEnableRes = await app.inject({
        method: "PUT",
        url: `/api/stores/${merchantA.storeId}/payments/providers/invoice_b2b`,
        headers: headersA,
        payload: {
          isEnabled: true,
          isSandbox: false,
          fiscalProvider: "none",
          taxSystem: "usn_income",
          defaultVatCode: 1,
          sortOrder: 5,
        },
      });
      assert.equal(b2bEnableRes.statusCode, 200, b2bEnableRes.body);

      // Checkout an unpaid B2B order -> generates externalPaymentId "b2b_<orderNumber>"
      const b2bCheckoutRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        payload: {
          customerName: "ООО Покупатель Тест",
          customerEmail: "b2b.buyer@example.ru",
          customerPhone: "+7 (999) 444-55-66",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: "г. Казань, ул. Баумана, 15",
          deliveryTariffCode: "136",
          paymentProvider: "invoice_b2b",
          consent152Fz: true,
          items: [
            {
              productId: order1ProductId,
              variantId: order1VariantId,
              quantity: 1,
            },
          ],
        },
      });
      assert.equal(b2bCheckoutRes.statusCode, 201, b2bCheckoutRes.body);
      const b2bOrder = b2bCheckoutRes.json();
      assert.ok(String(b2bOrder.externalPaymentId).startsWith("b2b_"));

      // Reject b2b_*, cod_*, and arbitrary non-sandbox IDs across GET, /complete, and /fail with 403
      const nonSandboxIds = [
        b2bOrder.externalPaymentId as string,
        "cod_SEV-1099",
        "2e8f1234-000f-5000-a000-111122223333",
        "live_payment_99999",
      ];
      for (const badId of nonSandboxIds) {
        const getRes = await app.inject({
          method: "GET",
          url: `/api/payments/sandbox/${encodeURIComponent(badId)}`,
        });
        assert.equal(
          getRes.statusCode,
          403,
          `Expected 403 for GET sandbox/${badId}, got ${getRes.statusCode}: ${getRes.body}`,
        );

        const completeRes = await app.inject({
          method: "POST",
          url: `/api/payments/sandbox/${encodeURIComponent(badId)}/complete`,
          payload: {},
        });
        assert.equal(
          completeRes.statusCode,
          403,
          `Expected 403 for POST sandbox/${badId}/complete, got ${completeRes.statusCode}: ${completeRes.body}`,
        );

        const failRes = await app.inject({
          method: "POST",
          url: `/api/payments/sandbox/${encodeURIComponent(badId)}/fail`,
          payload: {},
        });
        assert.equal(
          failRes.statusCode,
          403,
          `Expected 403 for POST sandbox/${badId}/fail, got ${failRes.statusCode}: ${failRes.body}`,
        );
      }

      // Verify B2B order remains unpaid
      const b2bOrderCheck = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/orders/${b2bOrder.order.id}`,
        headers: headersA,
      });
      assert.equal(b2bOrderCheck.statusCode, 200);
      assert.equal(b2bOrderCheck.json().order.paymentStatus, "pending");

      // Create an order with yk_sbx_* ID, then switch store's yookassa config to isSandbox: false -> MUST return 403
      const ykCheckoutRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        payload: {
          customerName: "Боевой Клиент",
          customerEmail: "live.buyer@example.ru",
          customerPhone: "+7 (999) 777-11-22",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: "г. Казань, ул. Баумана, 15",
          deliveryTariffCode: "136",
          paymentProvider: "yookassa",
          consent152Fz: true,
          items: [
            {
              productId: order1ProductId,
              variantId: order1VariantId,
              quantity: 1,
            },
          ],
        },
      });
      assert.equal(ykCheckoutRes.statusCode, 201, ykCheckoutRes.body);
      const ykOrder = ykCheckoutRes.json();
      assert.ok(String(ykOrder.externalPaymentId).startsWith("yk_sbx_"));

      try {
        const flipToLiveRes = await app.inject({
          method: "PUT",
          url: `/api/stores/${merchantA.storeId}/payments/providers/yookassa`,
          headers: headersA,
          payload: {
            isEnabled: true,
            isSandbox: false,
            fiscalProvider: "yookassa_54fz",
            taxSystem: "usn_income",
            defaultVatCode: 1,
            sortOrder: 2,
          },
        });
        assert.equal(flipToLiveRes.statusCode, 200, flipToLiveRes.body);

        for (const req of [
          {
            method: "GET" as const,
            url: `/api/payments/sandbox/${encodeURIComponent(ykOrder.externalPaymentId)}`,
          },
          {
            method: "POST" as const,
            url: `/api/payments/sandbox/${encodeURIComponent(ykOrder.externalPaymentId)}/complete`,
            payload: {},
          },
          {
            method: "POST" as const,
            url: `/api/payments/sandbox/${encodeURIComponent(ykOrder.externalPaymentId)}/fail`,
            payload: {},
          },
        ]) {
          const res = await app.inject(req);
          assert.equal(
            res.statusCode,
            403,
            `Expected 403 when provider has isSandbox: false on ${req.method} ${req.url}, got ${res.statusCode}`,
          );
        }

        // Order must remain unpaid
        const liveOrderCheck = await app.inject({
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/orders/${ykOrder.order.id}`,
          headers: headersA,
        });
        assert.equal(liveOrderCheck.json().order.paymentStatus, "pending");
      } finally {
        // Restore yookassa to sandbox mode for subsequent tests
        await app.inject({
          method: "PUT",
          url: `/api/stores/${merchantA.storeId}/payments/providers/yookassa`,
          headers: headersA,
          payload: {
            isEnabled: true,
            isSandbox: true,
            fiscalProvider: "yookassa_54fz",
            taxSystem: "usn_income",
            defaultVatCode: 1,
            sortOrder: 2,
          },
        });
      }

      // Also verify NODE_ENV=production disables sandbox endpoints with 403
      const prevNodeEnv = process.env["NODE_ENV"];
      const prevAllowSandbox = process.env["ALLOW_SANDBOX_PAYMENTS"];
      try {
        process.env["NODE_ENV"] = "production";
        delete process.env["ALLOW_SANDBOX_PAYMENTS"];
        const prodSandboxRes = await app.inject({
          method: "POST",
          url: `/api/payments/sandbox/${encodeURIComponent(ykOrder.externalPaymentId)}/complete`,
          payload: {},
        });
        assert.equal(prodSandboxRes.statusCode, 403);
      } finally {
        if (prevNodeEnv === undefined) delete process.env["NODE_ENV"];
        else process.env["NODE_ENV"] = prevNodeEnv;
        if (prevAllowSandbox === undefined)
          delete process.env["ALLOW_SANDBOX_PAYMENTS"];
        else process.env["ALLOW_SANDBOX_PAYMENTS"] = prevAllowSandbox;
      }
    });

    it("10.2 enforces YOOKASSA_WEBHOOK_SECRET strictly: rejects missing or wrong header (401), accepts valid secret (200)", async () => {
      const headersA = bearerHeader(merchantA.accessToken);
      const slug = merchantA.storeSlug;

      // Create fresh pending YooKassa order
      const coRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        payload: {
          customerName: "Вебхук Покупатель",
          customerEmail: "webhook.buyer@example.ru",
          customerPhone: "+7 (999) 888-22-33",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: "г. Казань, ул. Баумана, 15",
          deliveryTariffCode: "136",
          paymentProvider: "yookassa",
          consent152Fz: true,
          items: [
            {
              productId: order1ProductId,
              variantId: order1VariantId,
              quantity: 1,
            },
          ],
        },
      });
      assert.equal(coRes.statusCode, 201, coRes.body);
      const co = coRes.json();

      const webhookPayload = {
        type: "notification",
        event: "payment.succeeded",
        object: {
          id: co.externalPaymentId,
          status: "succeeded",
          metadata: { orderId: co.order.id },
        },
      };

      const prevSecret = process.env["YOOKASSA_WEBHOOK_SECRET"];
      const testSecret = "yk_prod_webhook_secret_987654321";
      try {
        process.env["YOOKASSA_WEBHOOK_SECRET"] = testSecret;

        // 1. Missing secret header -> MUST fail with 401
        const missingHeaderRes = await app.inject({
          method: "POST",
          url: "/api/webhooks/yookassa",
          payload: webhookPayload,
        });
        assert.equal(missingHeaderRes.statusCode, 401, missingHeaderRes.body);

        // 2. Wrong secret header -> MUST fail with 401
        const wrongHeaderRes = await app.inject({
          method: "POST",
          url: "/api/webhooks/yookassa",
          headers: { "x-yookassa-webhook-secret": "wrong_secret_value" },
          payload: webhookPayload,
        });
        assert.equal(wrongHeaderRes.statusCode, 401, wrongHeaderRes.body);

        // Confirm order is still pending after both rejected webhook calls
        const stillPending = await app.inject({
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/orders/${co.order.id}`,
          headers: headersA,
        });
        assert.equal(stillPending.json().order.paymentStatus, "pending");

        // 3. Valid secret header -> MUST succeed with 200 and mark order paid
        const validHeaderRes = await app.inject({
          method: "POST",
          url: "/api/webhooks/yookassa",
          headers: { "x-yookassa-webhook-secret": testSecret },
          payload: webhookPayload,
        });
        assert.equal(validHeaderRes.statusCode, 200, validHeaderRes.body);
        assert.equal(validHeaderRes.json().ok, true);

        const nowPaid = await app.inject({
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/orders/${co.order.id}`,
          headers: headersA,
        });
        assert.equal(nowPaid.json().order.paymentStatus, "paid");
      } finally {
        if (prevSecret === undefined)
          delete process.env["YOOKASSA_WEBHOOK_SECRET"];
        else process.env["YOOKASSA_WEBHOOK_SECRET"] = prevSecret;
      }
    });

    it("10.3 enforces HMAC-SHA256 signature on POST /api/webhooks/delivery/:providerCode (401 missing/forged, 200 valid)", async () => {
      const headersA = bearerHeader(merchantA.accessToken);
      const slug = merchantA.storeSlug;

      // Create a fresh paid order + CDEK shipment to test webhook status update
      const coRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${slug}/checkout`,
        payload: {
          customerName: "Доставка Вебхук",
          customerEmail: "delivery.wh@example.ru",
          customerPhone: "+7 (999) 333-12-34",
          deliveryProvider: "cdek",
          deliveryMode: "pvz",
          deliveryCity: "Казань",
          deliveryAddress: "г. Казань, ул. Баумана, 15",
          deliveryTariffCode: "136",
          paymentProvider: "cod",
          consent152Fz: true,
          items: [
            {
              productId: order1ProductId,
              variantId: order1VariantId,
              quantity: 1,
            },
          ],
        },
      });
      assert.equal(coRes.statusCode, 201, coRes.body);
      const orderId = coRes.json().order.id as string;

      const shipRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/orders/${orderId}/shipments`,
        headers: headersA,
        payload: {},
      });
      assert.equal(shipRes.statusCode, 201, shipRes.body);
      const shipmentId = shipRes.json().shipment.id as string;
      const trackingNumber = shipRes.json().shipment.trackingNumber as string;

      const rawJsonBody = JSON.stringify({
        trackingNumber,
        status: "in_transit",
        location: "Нижний Новгород",
        description: "Прибыло в магистральный сортировочный центр СДЭК",
      });

      const prevDeliverySecret = process.env["DELIVERY_WEBHOOK_SECRET"];
      const testHmacSecret = "delivery_hmac_secret_test_991122";
      try {
        process.env["DELIVERY_WEBHOOK_SECRET"] = testHmacSecret;

        // 1. Missing signature & secret -> 401
        const missingAuthRes = await app.inject({
          method: "POST",
          url: "/api/webhooks/delivery/cdek",
          headers: { "content-type": "application/json" },
          payload: rawJsonBody,
        });
        assert.equal(missingAuthRes.statusCode, 401, missingAuthRes.body);

        // 2. Forged signature -> 401
        const forgedSigRes = await app.inject({
          method: "POST",
          url: "/api/webhooks/delivery/cdek",
          headers: {
            "content-type": "application/json",
            "x-delivery-webhook-signature": `sha256=${"a".repeat(64)}`,
          },
          payload: rawJsonBody,
        });
        assert.equal(forgedSigRes.statusCode, 401, forgedSigRes.body);

        // 3. Signature computed over different payload (tampered body) -> 401
        const tamperedSig = signWebhookPayload(
          JSON.stringify({ trackingNumber, status: "created" }),
          testHmacSecret,
        );
        const tamperedRes = await app.inject({
          method: "POST",
          url: "/api/webhooks/delivery/cdek",
          headers: {
            "content-type": "application/json",
            "x-delivery-webhook-signature": `sha256=${tamperedSig}`,
          },
          payload: rawJsonBody,
        });
        assert.equal(tamperedRes.statusCode, 401, tamperedRes.body);

        // 4. Valid HMAC-SHA256 signature over exact raw JSON bytes -> 200 & updates shipment
        const validSig = signWebhookPayload(rawJsonBody, testHmacSecret);
        const validRes = await app.inject({
          method: "POST",
          url: "/api/webhooks/delivery/cdek",
          headers: {
            "content-type": "application/json",
            "x-delivery-webhook-signature": `sha256=${validSig}`,
          },
          payload: rawJsonBody,
        });
        assert.equal(validRes.statusCode, 200, validRes.body);
        assert.equal(validRes.json().ok, true);
        assert.equal(validRes.json().processed, true);
        assert.equal(validRes.json().status, "in_transit");

        const db = await getDb();
        const [updatedShipment] = await db
          .select()
          .from(shipments)
          .where(eq(shipments.id, shipmentId));
        assert.equal(updatedShipment?.status, "in_transit");
      } finally {
        if (prevDeliverySecret === undefined)
          delete process.env["DELIVERY_WEBHOOK_SECRET"];
        else process.env["DELIVERY_WEBHOOK_SECRET"] = prevDeliverySecret;
      }
    });

    it("10.4 blocks SSRF targets (loopback, IMDS, localhost, IPv6 ::1, RFC1918) on webhooks and remote YML URL import", async () => {
      const headersA = bearerHeader(merchantA.accessToken);
      const ssrfUrls = [
        "http://127.0.0.1",
        "http://169.254.169.254/latest/meta-data/",
        "http://localhost:4000",
        "http://[::1]",
        "http://10.0.0.1",
      ];

      for (const badUrl of ssrfUrls) {
        // Blocked on webhook creation
        const hookRes = await app.inject({
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/webhooks`,
          headers: headersA,
          payload: {
            url: badUrl,
            events: ["order.paid"],
            isActive: false,
          },
        });
        assert.equal(
          hookRes.statusCode,
          400,
          `Expected 400 SSRF block on webhook creation for ${badUrl}, got ${hookRes.statusCode}: ${hookRes.body}`,
        );

        // Blocked on remote YML URL preview
        const ymlPreviewRes = await app.inject({
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/imports/file/preview`,
          headers: headersA,
          payload: {
            format: "yml",
            ymlUrl: badUrl,
          },
        });
        assert.equal(
          ymlPreviewRes.statusCode,
          400,
          `Expected 400 SSRF block on YML preview for ${badUrl}, got ${ymlPreviewRes.statusCode}: ${ymlPreviewRes.body}`,
        );

        // Blocked on remote YML URL execute
        const ymlExecRes = await app.inject({
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/imports/file`,
          headers: headersA,
          payload: {
            format: "yml",
            ymlUrl: badUrl,
          },
        });
        assert.equal(
          ymlExecRes.statusCode,
          400,
          `Expected 400 SSRF block on YML execute for ${badUrl}, got ${ymlExecRes.statusCode}: ${ymlExecRes.body}`,
        );
      }
    });

    it("10.5 blocks installing, updating, and publishing themes with 402 when subscription is past_due", async () => {
      const headersA = bearerHeader(merchantA.accessToken);

      // Load existing installed theme IDs on Store A
      const themesBeforeRes = await app.inject({
        method: "GET",
        url: `/api/stores/${merchantA.storeId}/themes`,
        headers: headersA,
      });
      assert.equal(themesBeforeRes.statusCode, 200);
      const existingTheme = themesBeforeRes.json().themes[0];
      assert.ok(existingTheme?.id);

      // Trigger dunning failure -> Store A subscription transitions to past_due
      const dunningRes = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/billing/simulate-dunning`,
        headers: headersA,
        payload: {
          mode: "fail_once",
          reason: "Тестовая просрочка для проверки блокировки тем",
        },
      });
      assert.equal(dunningRes.statusCode, 200, dunningRes.body);
      const dunningBody = dunningRes.json();
      assert.equal(dunningBody.subscription.status, "past_due");
      const overdueInvoiceId = dunningBody.invoice.id as string;

      try {
        // Catalog reports themes unavailable while past_due
        const themesPastDueRes = await app.inject({
          method: "GET",
          url: `/api/stores/${merchantA.storeId}/themes`,
          headers: headersA,
        });
        assert.equal(themesPastDueRes.statusCode, 200);
        for (const item of themesPastDueRes.json().catalog) {
          assert.equal(item.availableOnPlan, false);
        }

        // 1. Installing a theme while past_due -> 402
        const installRes = await app.inject({
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/themes`,
          headers: headersA,
          payload: { themeCode: "botanika", publish: false },
        });
        assert.equal(installRes.statusCode, 402, installRes.body);
        assert.equal(installRes.json().code, "PAYMENT_REQUIRED");

        // 2. Updating an existing theme while past_due -> 402
        const updateRes = await app.inject({
          method: "PUT",
          url: `/api/stores/${merchantA.storeId}/themes/${existingTheme.id}`,
          headers: headersA,
          payload: {
            config: getDefaultThemeConfig(
              existingTheme.themeCode,
              merchantA.storeName,
            ),
            publish: false,
          },
        });
        assert.equal(updateRes.statusCode, 402, updateRes.body);
        assert.equal(updateRes.json().code, "PAYMENT_REQUIRED");

        // 3. Publishing a theme while past_due -> 402
        const publishRes = await app.inject({
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/themes/${existingTheme.id}/publish`,
          headers: headersA,
        });
        assert.equal(publishRes.statusCode, 402, publishRes.body);
        assert.equal(publishRes.json().code, "PAYMENT_REQUIRED");
      } finally {
        // Recover subscription cleanly by paying the overdue invoice
        const recoverRes = await app.inject({
          method: "POST",
          url: `/api/stores/${merchantA.storeId}/billing/invoices/${overdueInvoiceId}/pay`,
          headers: headersA,
          payload: {
            paymentProvider: "yookassa",
            instantSandboxPay: true,
          },
        });
        assert.equal(recoverRes.statusCode, 200, recoverRes.body);
        assert.equal(recoverRes.json().subscription.status, "active");
      }

      // After recovery, publishing theme works again (200)
      const publishAfterRecovery = await app.inject({
        method: "POST",
        url: `/api/stores/${merchantA.storeId}/themes/${existingTheme.id}/publish`,
        headers: headersA,
      });
      assert.equal(
        publishAfterRecovery.statusCode,
        200,
        publishAfterRecovery.body,
      );
    });
  });
});
