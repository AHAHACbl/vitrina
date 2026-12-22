import dns from "node:dns/promises";
import net from "node:net";
import { badRequest } from "./errors.js";

export interface SafeOutboundUrlOptions {
  /** Allow loopback / private / link-local targets (defaults to ALLOW_PRIVATE_WEBHOOKS === "true"). */
  allowPrivate?: boolean;
  /**
   * When true (default), DNS lookup failures (ENOTFOUND / EAI_AGAIN) abort the request.
   * Set false only when pre-validating a saved URL without making an outbound network request yet
   * (any resolved private IP is STILL rejected immediately).
   */
  requireDnsResolution?: boolean;
}

const DNS_LOOKUP_TIMEOUT_MS = 3_000;

const FORBIDDEN_EXACT_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.goog",
  "metadata.google.internal",
  "instance-data",
]);

const FORBIDDEN_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localdomain",
  ".home.arpa",
];

function stripBracketsAndTrailingDot(hostname: string): string {
  let clean = hostname.trim().toLowerCase();
  if (clean.startsWith("[") && clean.endsWith("]")) {
    clean = clean.slice(1, -1);
  }
  while (clean.endsWith(".")) {
    clean = clean.slice(0, -1);
  }
  return clean;
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const val = Number.parseInt(part, 10);
    if (val < 0 || val > 255) {
      return null;
    }
    nums.push(val);
  }
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!];
}

export function isPrivateOrReservedIpv4(ip: string): boolean {
  const octets = parseIpv4Octets(ip);
  if (!octets) {
    return true;
  }
  const [a, b, c] = octets;

  // 0.0.0.0/8 ("This network" / unspecified)
  if (a === 0) return true;
  // 10.0.0.0/8 (RFC1918 private)
  if (a === 10) return true;
  // 100.64.0.0/10 (RFC6598 CGNAT / shared address space)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata IMDS 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (RFC1918 private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 (IETF protocol assignments)
  if (a === 192 && b === 0 && c === 0) return true;
  // 192.168.0.0/16 (RFC1918 private)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (benchmarking / internal testing)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved / broadcast 255.255.255.255)
  if (a >= 224) return true;

  return false;
}

function expandIpv6ToGroups(rawIp: string): number[] | null {
  // Strip optional zone index (e.g. fe80::1%en0)
  const zoneIdx = rawIp.indexOf("%");
  const ip = (zoneIdx === -1 ? rawIp : rawIp.slice(0, zoneIdx)).toLowerCase();

  // Convert trailing embedded IPv4 (e.g. ::ffff:127.0.0.1) to 2 hex groups
  let normalized = ip;
  const lastColon = ip.lastIndexOf(":");
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes(".")) {
    const ipv4Part = ip.slice(lastColon + 1);
    const octets = parseIpv4Octets(ipv4Part);
    if (!octets) {
      return null;
    }
    const gHigh = ((octets[0] << 8) | octets[1]).toString(16);
    const gLow = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${ip.slice(0, lastColon + 1)}${gHigh}:${gLow}`;
  }

  const doubleColonParts = normalized.split("::");
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseChunk = (chunk: string): number[] | null => {
    if (chunk === "") return [];
    const tokens = chunk.split(":");
    const result: number[] = [];
    for (const token of tokens) {
      if (!/^[0-9a-f]{1,4}$/.test(token)) {
        return null;
      }
      result.push(Number.parseInt(token, 16));
    }
    return result;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseChunk(doubleColonParts[0]!);
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseChunk(doubleColonParts[0]!);
  const right = parseChunk(doubleColonParts[1]!);
  if (!left || !right) {
    return null;
  }
  const missing = 8 - (left.length + right.length);
  if (missing < 1) {
    return null;
  }
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function ipv4FromTwoGroups(hi: number, lo: number): string {
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

export function isPrivateOrReservedIpv6(ip: string): boolean {
  const groups = expandIpv6ToGroups(ip);
  if (!groups || groups.length !== 8) {
    return true;
  }
  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];

  // Unspecified ::
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0 && g7 === 0) {
    return true;
  }
  // Loopback ::1
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0 && g7 === 1) {
    return true;
  }
  // IPv4-mapped ::ffff:0:0/96
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    return isPrivateOrReservedIpv4(ipv4FromTwoGroups(g6, g7));
  }
  // Deprecated IPv4-compatible ::/96
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return true;
  }
  // NAT64 well-known prefix 64:ff9b::/96 & local 64:ff9b:1::/48
  if (g0 === 0x0064 && g1 === 0xff9b) {
    if (g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      return isPrivateOrReservedIpv4(ipv4FromTwoGroups(g6, g7));
    }
    if (g2 === 0x0001) {
      return true;
    }
  }
  // 6to4 2002::/16 (embeds IPv4 in g1:g2)
  if (g0 === 0x2002) {
    return isPrivateOrReservedIpv4(ipv4FromTwoGroups(g1, g2));
  }
  // Unique local addresses fc00::/7 (fc00:: - fdff::)
  if ((g0 & 0xfe00) === 0xfc00) {
    return true;
  }
  // Link-local fe80::/10
  if ((g0 & 0xffc0) === 0xfe80) {
    return true;
  }
  // Deprecated site-local fec0::/10
  if ((g0 & 0xffc0) === 0xfec0) {
    return true;
  }
  // Multicast ff00::/8
  if ((g0 & 0xff00) === 0xff00) {
    return true;
  }
  // Discard-only 100::/64
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) {
    return true;
  }

  return false;
}

export function isBlockedIpAddress(ip: string): boolean {
  const clean = stripBracketsAndTrailingDot(ip);
  const zoneIdx = clean.indexOf("%");
  const withoutZone = zoneIdx === -1 ? clean : clean.slice(0, zoneIdx);
  const ipVersion = net.isIP(withoutZone);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(withoutZone);
  }
  if (ipVersion === 6) {
    return isPrivateOrReservedIpv6(clean);
  }
  return true;
}

function isForbiddenHostname(hostname: string): boolean {
  if (!hostname) {
    return true;
  }
  if (FORBIDDEN_EXACT_HOSTS.has(hostname)) {
    return true;
  }
  return FORBIDDEN_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix));
}

async function resolveAllAddresses(hostname: string): Promise<string[]> {
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timeoutHandle = setTimeout(
      () => reject(new Error("DNS_TIMEOUT")),
      DNS_LOOKUP_TIMEOUT_MS,
    );
  });

  try {
    const records = await Promise.race([
      dns.lookup(hostname, { all: true, verbatim: true }),
      timeoutPromise,
    ]);
    return records.map((record) => record.address);
  } finally {
    if (timeoutHandle !== undefined) {
      clearTimeout(timeoutHandle);
    }
  }
}

/**
 * Validates that an outbound URL is safe against SSRF (blocks loopback, RFC1918 private,
 * link-local/cloud metadata, CGNAT, 0.0.0.0, IPv6 ULA/link-local/mapped-IPv4, and internal hostnames).
 * Resolves DNS via `dns.lookup(..., { all: true })` and validates every returned address.
 */
export async function assertSafeOutboundUrl(
  rawUrl: string,
  options: SafeOutboundUrlOptions = {},
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw badRequest("Укажите корректный URL для внешнего запроса.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw badRequest(
      "Разрешены только протоколы http:// и https:// для внешних URL.",
    );
  }

  if (parsed.username || parsed.password) {
    throw badRequest("Внешний URL не должен содержать встроенный логин или пароль.");
  }

  const allowPrivate =
    options.allowPrivate ?? process.env["ALLOW_PRIVATE_WEBHOOKS"] === "true";

  if (allowPrivate) {
    return parsed;
  }

  const cleanHost = stripBracketsAndTrailingDot(parsed.hostname);
  if (!cleanHost) {
    throw badRequest("Укажите корректное доменное имя в URL.");
  }

  if (isForbiddenHostname(cleanHost)) {
    throw badRequest(
      "Запрещено указывать локальные или внутренние адреса (localhost, .local, .internal).",
    );
  }

  const zoneIdx = cleanHost.indexOf("%");
  const ipCandidate = zoneIdx === -1 ? cleanHost : cleanHost.slice(0, zoneIdx);
  if (net.isIP(ipCandidate) !== 0) {
    if (isBlockedIpAddress(cleanHost)) {
      throw badRequest(
        "Запрещено обращение к локальным, приватным или служебным IP-адресам.",
      );
    }
    return parsed;
  }

  const requireDnsResolution = options.requireDnsResolution ?? true;

  let resolvedAddresses: string[];
  try {
    resolvedAddresses = await resolveAllAddresses(cleanHost);
  } catch {
    if (!requireDnsResolution) {
      return parsed;
    }
    throw badRequest(
      `Не удалось разрешить DNS-имя «${cleanHost}». Проверьте корректность адреса.`,
    );
  }

  if (resolvedAddresses.length === 0) {
    if (!requireDnsResolution) {
      return parsed;
    }
    throw badRequest(
      `DNS-имя «${cleanHost}» не содержит доступных IP-адресов.`,
    );
  }

  for (const address of resolvedAddresses) {
    if (isBlockedIpAddress(address)) {
      throw badRequest(
        "Целевой домен указывает на локальный или приватный IP-адрес. Запрос заблокирован защитой от SSRF.",
      );
    }
  }

  return parsed;
}
