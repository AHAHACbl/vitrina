import { SignJWT, jwtVerify } from "jose";
import "@fastify/cookie";
import type { FastifyReply } from "fastify";
import type { PlatformRole } from "@vitrina/db";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME, getEnv } from "./env.js";

export interface AccessTokenPayload {
  sid: string;
  sub: string;
  email: string;
  fullName: string;
  platformRole: PlatformRole;
  typ: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  sid: string;
  typ: "refresh";
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().jwtSecret);
}

export async function signAccessToken(payload: {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string;
  platformRole: PlatformRole;
}): Promise<string> {
  const config = getEnv();
  return new SignJWT({
    sid: payload.sessionId,
    email: payload.email,
    fullName: payload.fullName,
    platformRole: payload.platformRole,
    typ: "access",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${config.accessTokenTtlSeconds}s`)
    .sign(getSecretKey());
}

export async function signRefreshToken(payload: {
  userId: string;
  sessionId: string;
}): Promise<string> {
  const config = getEnv();
  return new SignJWT({
    sid: payload.sessionId,
    typ: "refresh",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${config.refreshTokenTtlSeconds}s`)
    .sign(getSecretKey());
}

export async function verifyAccessToken(
  token: string,
): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      payload["typ"] !== "access" ||
      typeof payload.sub !== "string" ||
      typeof payload["sid"] !== "string" ||
      typeof payload["email"] !== "string" ||
      typeof payload["fullName"] !== "string" ||
      typeof payload["platformRole"] !== "string"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      sid: payload["sid"],
      email: payload["email"],
      fullName: payload["fullName"],
      platformRole: payload["platformRole"] as PlatformRole,
      typ: "access",
    };
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(
  token: string,
): Promise<RefreshTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      payload["typ"] !== "refresh" ||
      typeof payload.sub !== "string" ||
      typeof payload["sid"] !== "string"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      sid: payload["sid"],
      typ: "refresh",
    };
  } catch {
    return null;
  }
}

export function setAuthCookies(
  reply: FastifyReply,
  tokens: { accessToken: string; refreshToken: string },
): void {
  const config = getEnv();
  const baseOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.isProduction,
    path: "/",
  };

  reply.setCookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
    ...baseOptions,
    maxAge: config.accessTokenTtlSeconds,
  });

  reply.setCookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    ...baseOptions,
    maxAge: config.refreshTokenTtlSeconds,
  });
}

export function clearAuthCookies(reply: FastifyReply): void {
  const config = getEnv();
  const baseOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.isProduction,
    path: "/",
  };

  reply.clearCookie(ACCESS_COOKIE_NAME, baseOptions);
  reply.clearCookie(REFRESH_COOKIE_NAME, baseOptions);
}
