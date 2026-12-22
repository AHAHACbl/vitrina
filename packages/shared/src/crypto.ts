import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

const AES_ALGORITHM = "aes-256-gcm";
const AES_IV_BYTES = 12;
const AES_TAG_BYTES = 16;
const PAYLOAD_VERSION = "v1";

const DEV_FALLBACK_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function resolveEncryptionKey(secretKey?: string): Buffer {
  const rawKey = secretKey ?? process.env["CREDENTIALS_ENCRYPTION_KEY"];

  if (!rawKey || rawKey.trim().length === 0) {
    if (process.env["NODE_ENV"] === "production") {
      throw new Error(
        "CREDENTIALS_ENCRYPTION_KEY обязателен в production-окружении для шифрования ключей интеграций",
      );
    }
    return Buffer.from(DEV_FALLBACK_KEY, "hex");
  }

  const trimmed = rawKey.trim();

  // 64 hex chars = exact 32-byte AES-256 key
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }

  // Try base64 decoding to exact 32 bytes
  try {
    const b64 = Buffer.from(trimmed, "base64");
    if (b64.length === 32 && b64.toString("base64").replace(/=+$/, "") === trimmed.replace(/=+$/, "")) {
      return b64;
    }
  } catch {
    // Fall through to SHA-256 derivation
  }

  // Deterministic 32-byte key derivation from arbitrary passphrase
  return createHash("sha256").update(trimmed, "utf8").digest();
}

/**
 * Encrypts a JSON-serializable object using authenticated AES-256-GCM.
 * Format: "v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>"
 */
export function encryptJson<T>(data: T, secretKey?: string): string {
  const key = resolveEncryptionKey(secretKey);
  const iv = randomBytes(AES_IV_BYTES);
  const cipher = createCipheriv(AES_ALGORITHM, key, iv, {
    authTagLength: AES_TAG_BYTES,
  });

  const plaintext = Buffer.from(JSON.stringify(data), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    PAYLOAD_VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * Decrypts and parses a payload previously encrypted with `encryptJson`.
 */
export function decryptJson<T>(payload: string, secretKey?: string): T {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
    throw new Error("Некорректный формат зашифрованных данных");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Неполная структура зашифрованного блока");
  }

  const key = resolveEncryptionKey(secretKey);
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(dataB64, "base64");

  if (iv.length !== AES_IV_BYTES || authTag.length !== AES_TAG_BYTES) {
    throw new Error("Повреждены метаданные AES-256-GCM");
  }

  const decipher = createDecipheriv(AES_ALGORITHM, key, iv, {
    authTagLength: AES_TAG_BYTES,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(decrypted.toString("utf8")) as T;
}

/**
 * Masks an API key or secret for safe display in the merchant dashboard.
 * Example: "live_sk_9812734abc9f2a" -> "live_••••••9f2a".
 */
export function maskSecret(secret: string, visibleTail = 4): string {
  const clean = secret.trim();
  if (clean.length === 0) {
    return "";
  }
  if (clean.length <= visibleTail + 2) {
    return "•".repeat(Math.max(6, clean.length));
  }
  const prefix = clean.length >= 12 ? clean.slice(0, 4) : "";
  const tail = clean.slice(-visibleTail);
  return `${prefix}••••••${tail}`;
}

/**
 * Computes HMAC-SHA256 hex signature for outgoing webhook payloads.
 */
export function signWebhookPayload(payload: string | Buffer, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Constant-time verification of an incoming HMAC-SHA256 webhook signature.
 */
export function verifyWebhookSignature(
  payload: string | Buffer,
  signature: string,
  secret: string,
): boolean {
  const expected = signWebhookPayload(payload, secret);
  const normalized = signature.replace(/^sha256=/i, "").trim().toLowerCase();
  if (normalized.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(normalized, "utf8"));
}

const SCRYPT_SALT_BYTES = 16;
const SCRYPT_KEY_BYTES = 64;

/**
 * Hashes a user password with Node's native `crypto.scrypt` and random 16-byte salt.
 * Output format: "scrypt$<salt_hex>$<derivedKey_hex>"
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SCRYPT_SALT_BYTES).toString("hex");
  const derived = (await scryptAsync(password, salt, SCRYPT_KEY_BYTES)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

/**
 * Verifies a plaintext password against a stored `hashPassword` string using timing-safe comparison.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }
  const expected = Buffer.from(expectedHex, "hex");
  const actual = (await scryptAsync(password, salt, expected.length)) as Buffer;
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

/**
 * Generates a cryptographically strong URL-safe random token.
 */
export function generateSecureToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Computes SHA-256 hex digest (used for storing session/invitation token hashes).
 */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
