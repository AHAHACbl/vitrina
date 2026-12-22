const DEV_JWT_SECRET = "vitrina-dev-jwt-secret-change-me-in-production-32bytes";
const DEV_WEBHOOK_SECRET = "vitrina-dev-webhook-secret-change-me";
const DEV_TLS_CHECK_TOKEN = "vitrina-caddy-tls-verify-token";

export const ACCESS_COOKIE_NAME = "vitrina_access";
export const REFRESH_COOKIE_NAME = "vitrina_refresh";

export interface ApiEnv {
  readonly nodeEnv: string;
  readonly isProduction: boolean;
  readonly isTest: boolean;
  readonly apiHost: string;
  readonly apiPort: number;
  readonly apiUrl: string;
  readonly webUrl: string;
  readonly platformDomain: string;
  readonly databaseUrl: string;
  readonly jwtSecret: string;
  readonly accessTokenTtlSeconds: number;
  readonly refreshTokenTtlSeconds: number;
  readonly webhookSigningSecret: string;
  readonly internalTlsCheckToken: string;
  readonly firstUserSuperAdmin: boolean;
  readonly disableBackgroundWorkers: boolean;
  readonly corsOrigins: readonly string[];
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getEnv(): ApiEnv {
  const nodeEnv = (process.env["NODE_ENV"] ?? "development").trim();
  const isProduction = nodeEnv === "production";
  const isTest = nodeEnv === "test" || process.env["VITRINA_TEST"] === "1";

  const rawJwtSecret = process.env["JWT_SECRET"]?.trim();
  if (isProduction) {
    const values = [
      rawJwtSecret,
      process.env["WEBHOOK_SIGNING_SECRET"]?.trim(),
      process.env["CREDENTIALS_ENCRYPTION_KEY"]?.trim(),
    ];
    const defaults = [
      DEV_JWT_SECRET,
      DEV_WEBHOOK_SECRET,
      "0123456789abcdef".repeat(4),
    ];
    if (
      values.some((v) => !v || v.length < 32 || defaults.includes(v)) ||
      new Set(values).size !== values.length
    )
      throw new Error(
        "В production задайте отдельные JWT_SECRET, WEBHOOK_SIGNING_SECRET и CREDENTIALS_ENCRYPTION_KEY длиной не менее 32 символов. Значения из примера запрещены.",
      );
  }
  if (isProduction && (!rawJwtSecret || rawJwtSecret.length < 24)) {
    throw new Error(
      "JWT_SECRET (минимум 24 символа) обязателен в production-окружении",
    );
  }

  const webUrl = (process.env["WEB_URL"] ?? "http://localhost:3000")
    .trim()
    .replace(/\/+$/, "");
  const apiUrl = (process.env["API_URL"] ?? "http://localhost:4000")
    .trim()
    .replace(/\/+$/, "");
  const platformDomain = (process.env["PLATFORM_DOMAIN"] ?? "vitrina.ru")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");

  const extraOrigins = (process.env["CORS_ORIGINS"] ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const sessionTtlHours = parsePositiveInt(
    process.env["SESSION_TTL_HOURS"],
    24 * 30,
  );

  return {
    nodeEnv,
    isProduction,
    isTest,
    apiHost: (process.env["API_HOST"] ?? "0.0.0.0").trim(),
    apiPort: parsePositiveInt(process.env["API_PORT"], 4000),
    apiUrl,
    webUrl,
    platformDomain,
    databaseUrl: (process.env["DATABASE_URL"] ?? "").trim(),
    jwtSecret: rawJwtSecret || DEV_JWT_SECRET,
    accessTokenTtlSeconds: parsePositiveInt(
      process.env["JWT_ACCESS_TTL_SECONDS"],
      60 * 60 * 2, // 2 hours
    ),
    refreshTokenTtlSeconds: sessionTtlHours * 3600,
    webhookSigningSecret:
      process.env["WEBHOOK_SIGNING_SECRET"]?.trim() || DEV_WEBHOOK_SECRET,
    internalTlsCheckToken:
      process.env["INTERNAL_TLS_CHECK_TOKEN"]?.trim() || DEV_TLS_CHECK_TOKEN,
    firstUserSuperAdmin:
      !isProduction && process.env["FIRST_USER_SUPER_ADMIN"] === "true",
    disableBackgroundWorkers:
      process.env["DISABLE_BACKGROUND_WORKERS"] === "true" || isTest,
    corsOrigins: Array.from(
      new Set([
        webUrl,
        apiUrl,
        ...(!isProduction
          ? ["http://localhost:3000", "http://127.0.0.1:3000"]
          : []),
        `https://${platformDomain}`,
        `https://www.${platformDomain}`,
        ...extraOrigins,
      ]),
    ),
  };
}

export const env: ApiEnv = new Proxy({} as ApiEnv, {
  get(_target, prop: keyof ApiEnv) {
    return getEnv()[prop];
  },
});
