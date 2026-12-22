import { NextResponse, type NextRequest } from "next/server";

const RESERVED_SUBDOMAINS = new Set(["www", "api", "app"]);

const SKIP_PATH_PREFIXES = [
  "/_next",
  "/api",
  "/demo",
  "/shopify-demos",
  "/s/",
  "/admin",
  "/platform",
  "/auth",
  "/onboarding",
  "/checkout",
  "/pricing",
  "/themes",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
];

function shouldSkipPathname(pathname: string): boolean {
  if (pathname === "/s") return true;
  for (const prefix of SKIP_PATH_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(prefix)) {
      return true;
    }
  }
  // Skip direct static asset requests with file extensions
  if (/\.[a-z0-9]{2,6}$/i.test(pathname)) {
    return true;
  }
  return false;
}

function normalizeHost(raw: string): string {
  const first = raw.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.replace(/:\d+$/, "");
}

function isIpAddress(host: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":");
}

function buildStorefrontRewrite(
  request: NextRequest,
  slug: string,
  host: string,
): NextResponse {
  const url = request.nextUrl.clone();
  const suffix = url.pathname === "/" ? "" : url.pathname;
  url.pathname = `/s/${slug}${suffix}`;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-vitrina-store-slug", slug);
  requestHeaders.set("x-vitrina-tenant-host", host);

  return NextResponse.rewrite(url, {
    request: {
      headers: requestHeaders,
    },
  });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (shouldSkipPathname(pathname)) {
    return NextResponse.next();
  }

  const rawHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";
  const host = normalizeHost(rawHost);

  if (!host || host === "localhost" || isIpAddress(host)) {
    return NextResponse.next();
  }

  const platformDomain = (
    process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "vitrina.ru"
  )
    .trim()
    .toLowerCase();

  if (
    host === platformDomain ||
    host === `www.${platformDomain}` ||
    host === `api.${platformDomain}` ||
    host === `app.${platformDomain}`
  ) {
    return NextResponse.next();
  }

  // 1. Check <slug>.localhost (local multi-tenant development)
  if (host.endsWith(".localhost")) {
    const slug = host.slice(0, -".localhost".length);
    if (slug && !slug.includes(".") && !RESERVED_SUBDOMAINS.has(slug)) {
      return buildStorefrontRewrite(request, slug, host);
    }
    return NextResponse.next();
  }

  // 2. Check <slug>.<platformDomain> (e.g. severforma.vitrina.ru)
  const platformSuffix = `.${platformDomain}`;
  if (host.endsWith(platformSuffix)) {
    const slug = host.slice(0, -platformSuffix.length);
    if (slug && !slug.includes(".") && !RESERVED_SUBDOMAINS.has(slug)) {
      return buildStorefrontRewrite(request, slug, host);
    }
    return NextResponse.next();
  }

  // 3. Custom merchant domain -> resolve via @vitrina/api
  const apiBase = (
    process.env.API_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:4000"
  ).replace(/\/+$/, "");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(
      `${apiBase}/api/public/resolve-host?host=${encodeURIComponent(host)}`,
      {
        headers: {
          Accept: "application/json",
        },
        signal: controller.signal,
        cache: "no-store",
      },
    );
    clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as {
        resolved?: boolean;
        store?: { slug?: string } | null;
      };
      if (data.resolved && data.store?.slug) {
        return buildStorefrontRewrite(request, data.store.slug, host);
      }
    }
  } catch {
    // Fall through cleanly if API is unreachable during local bootstrap
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|demo/|shopify-demos/).*)",
  ],
};
