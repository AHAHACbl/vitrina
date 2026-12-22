import type {
  CollectionRow,
  ProductCollectionRow,
  ProductRow,
  ProductVariantRow,
  StorePageRow,
  StoreRow,
} from "@vitrina/db";

export interface StorePublicUrls {
  origin: string;
  storeUrl: string;
}

export interface YmlFeedInput {
  store: StoreRow;
  urls: StorePublicUrls;
  collections: readonly CollectionRow[];
  products: readonly ProductRow[];
  variants: readonly ProductVariantRow[];
  productCollections: readonly ProductCollectionRow[];
  hasDelivery: boolean;
  hasPickup: boolean;
}

export interface SitemapXmlInput {
  urls: StorePublicUrls;
  collections: readonly CollectionRow[];
  products: readonly ProductRow[];
  pages: readonly StorePageRow[];
  storeUpdatedAt: Date;
}

export function resolveStorePublicUrls(
  store: Pick<StoreRow, "slug" | "customDomain" | "customDomainVerified">,
  fallbackOrigin?: string,
): StorePublicUrls {
  if (store.customDomain && store.customDomainVerified) {
    const cleanDomain = store.customDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    const origin = `https://${cleanDomain}`;
    return { origin, storeUrl: origin };
  }

  const rawOrigin =
    fallbackOrigin ??
    process.env["PUBLIC_WEB_URL"] ??
    process.env["WEB_URL"] ??
    "http://localhost:3000";
  const origin = rawOrigin.replace(/\/+$/, "");
  return {
    origin,
    storeUrl: `${origin}/s/${encodeURIComponent(store.slug)}`,
  };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapCdata(value: string): string {
  const safe = value.replace(/]]>/g, "]]]]><![CDATA[>");
  return `<![CDATA[${safe}]]>`;
}

function formatYmlPrice(kopecks: number): string {
  const safe = Math.max(0, Math.round(kopecks));
  if (safe % 100 === 0) {
    return String(safe / 100);
  }
  return (safe / 100).toFixed(2);
}

function formatIsoDateMoscow(date: Date): string {
  // Moscow time UTC+3 formatted as YYYY-MM-DDTHH:mm:ss+03:00 per YML 2.0 spec
  const ms = date.getTime() + 3 * 60 * 60 * 1000;
  const shifted = new Date(ms);
  const yyyy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mi = String(shifted.getUTCMinutes()).padStart(2, "0");
  const ss = String(shifted.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+03:00`;
}

function resolveAbsoluteAssetUrl(rawUrl: string, origin: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }
  if (trimmed.startsWith("/")) {
    return `${origin}${trimmed}`;
  }
  return `${origin}/${trimmed}`;
}

function sanitizeOfferId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "");
  if (cleaned.length >= 1 && cleaned.length <= 64) {
    return cleaned;
  }
  if (cleaned.length > 64) {
    return cleaned.slice(0, 64);
  }
  return fallback.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}

/**
 * Generates a valid Yandex Market / Yandex Товары YML 2.0 XML catalog feed
 * for all active in-stock products and their variants.
 */
export function generateYmlFeed(input: YmlFeedInput): string {
  const { store, urls, collections, products, variants, productCollections, hasDelivery, hasPickup } =
    input;
  const currencyId = (store.currency || "RUB").toUpperCase();

  // Build deterministic integer category IDs for collections and product types
  const categoryList: Array<{ id: number; name: string }> = [];
  const collectionIdToCatId = new Map<string, number>();
  const productTypeToCatId = new Map<string, number>();

  let nextCatId = 1;
  const registerCategory = (name: string): number => {
    const id = nextCatId;
    nextCatId += 1;
    categoryList.push({ id, name });
    return id;
  };

  for (const col of collections) {
    if (!col.isPublished) {
      continue;
    }
    const catId = registerCategory(col.title);
    collectionIdToCatId.set(col.id, catId);
  }

  // Map product -> primary published collection category
  const productToCatId = new Map<string, number>();
  for (const link of productCollections) {
    if (productToCatId.has(link.productId)) {
      continue;
    }
    const catId = collectionIdToCatId.get(link.collectionId);
    if (catId !== undefined) {
      productToCatId.set(link.productId, catId);
    }
  }

  const activeProducts = products.filter((p) => p.status === "active");

  let fallbackCategoryId: number | null = null;
  for (const product of activeProducts) {
    if (productToCatId.has(product.id)) {
      continue;
    }
    const typeLabel = product.productType?.trim();
    if (typeLabel) {
      let typeCatId = productTypeToCatId.get(typeLabel);
      if (typeCatId === undefined) {
        typeCatId = registerCategory(typeLabel);
        productTypeToCatId.set(typeLabel, typeCatId);
      }
      productToCatId.set(product.id, typeCatId);
    } else {
      if (fallbackCategoryId === null) {
        fallbackCategoryId = registerCategory("Каталог");
      }
      productToCatId.set(product.id, fallbackCategoryId);
    }
  }

  if (categoryList.length === 0) {
    registerCategory("Каталог");
  }

  // Group variants by productId
  const variantsByProduct = new Map<string, ProductVariantRow[]>();
  for (const variant of variants) {
    const list = variantsByProduct.get(variant.productId);
    if (list) {
      list.push(variant);
    } else {
      variantsByProduct.set(variant.productId, [variant]);
    }
  }
  for (const list of variantsByProduct.values()) {
    list.sort((a, b) => a.position - b.position);
  }

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(`<yml_catalog date="${formatIsoDateMoscow(new Date())}">`);
  lines.push("  <shop>");
  lines.push(`    <name>${escapeXml(store.name)}</name>`);
  lines.push(`    <company>${escapeXml(store.legalName?.trim() || store.name)}</company>`);
  lines.push(`    <url>${escapeXml(urls.storeUrl)}</url>`);
  lines.push("    <platform>Витрина</platform>");
  lines.push("    <version>1.0</version>");
  if (store.contactEmail) {
    lines.push(`    <email>${escapeXml(store.contactEmail)}</email>`);
  }
  lines.push("    <currencies>");
  lines.push(`      <currency id="${escapeXml(currencyId)}" rate="1"/>`);
  lines.push("    </currencies>");

  lines.push("    <categories>");
  for (const cat of categoryList) {
    lines.push(`      <category id="${cat.id}">${escapeXml(cat.name)}</category>`);
  }
  lines.push("    </categories>");

  lines.push("    <offers>");

  const usedOfferIds = new Set<string>();
  let productGroupIndex = 0;

  for (const product of activeProducts) {
    const productVariants = variantsByProduct.get(product.id) ?? [];
    const inStockVariants = productVariants.filter(
      (v) => !v.trackInventory || v.inventoryQty > 0,
    );
    if (inStockVariants.length === 0) {
      continue;
    }

    productGroupIndex += 1;
    const categoryId = productToCatId.get(product.id) ?? 1;
    const hasMultipleVariants = productVariants.length > 1;
    const sortedProductImages = [...product.images].sort((a, b) => a.position - b.position);

    for (const variant of inStockVariants) {
      let offerId = sanitizeOfferId(variant.sku, variant.id);
      if (usedOfferIds.has(offerId)) {
        offerId = sanitizeOfferId(`${offerId}_${variant.id.slice(0, 6)}`, variant.id);
      }
      usedOfferIds.add(offerId);

      const groupAttr = hasMultipleVariants ? ` group_id="${productGroupIndex}"` : "";
      lines.push(`      <offer id="${escapeXml(offerId)}" available="true"${groupAttr}>`);

      const variantSuffix =
        hasMultipleVariants &&
        variant.title.trim().length > 0 &&
        variant.title.trim().toLowerCase() !== "базовый" &&
        variant.title.trim().toLowerCase() !== "по умолчанию"
          ? ` (${variant.title.trim()})`
          : "";
      const fullOfferName = `${product.title}${variantSuffix}`;

      lines.push(`        <name>${escapeXml(fullOfferName)}</name>`);
      if (product.vendor?.trim()) {
        lines.push(`        <vendor>${escapeXml(product.vendor.trim())}</vendor>`);
      }
      lines.push(`        <vendorCode>${escapeXml(variant.sku)}</vendorCode>`);

      const offerUrl = hasMultipleVariants
        ? `${urls.storeUrl}/products/${encodeURIComponent(product.handle)}?variant=${encodeURIComponent(variant.id)}`
        : `${urls.storeUrl}/products/${encodeURIComponent(product.handle)}`;
      lines.push(`        <url>${escapeXml(offerUrl)}</url>`);

      const priceKopecks = variant.priceKopecks > 0 ? variant.priceKopecks : product.priceKopecks;
      lines.push(`        <price>${formatYmlPrice(priceKopecks)}</price>`);

      const compareAt =
        variant.compareAtPriceKopecks ?? product.compareAtPriceKopecks ?? null;
      if (compareAt !== null && compareAt > priceKopecks) {
        lines.push(`        <oldprice>${formatYmlPrice(compareAt)}</oldprice>`);
      }

      lines.push(`        <currencyId>${escapeXml(currencyId)}</currencyId>`);
      lines.push(`        <categoryId>${categoryId}</categoryId>`);

      // Collect unique absolute picture URLs (variant image first, then product gallery)
      const pictureUrls: string[] = [];
      const seenPictures = new Set<string>();
      const pushPicture = (raw?: string | null): void => {
        if (!raw) {
          return;
        }
        const resolved = resolveAbsoluteAssetUrl(raw, urls.origin);
        if (resolved && !seenPictures.has(resolved)) {
          seenPictures.add(resolved);
          pictureUrls.push(resolved);
        }
      };

      pushPicture(variant.imageUrl);
      for (const img of sortedProductImages) {
        pushPicture(img.url);
      }
      for (const picUrl of pictureUrls.slice(0, 10)) {
        lines.push(`        <picture>${escapeXml(picUrl)}</picture>`);
      }

      lines.push(`        <delivery>${hasDelivery ? "true" : "false"}</delivery>`);
      lines.push(`        <pickup>${hasPickup ? "true" : "false"}</pickup>`);

      const descText = (product.description || product.subtitle || product.title).trim();
      lines.push(`        <description>${wrapCdata(descText)}</description>`);

      if (variant.barcode?.trim()) {
        lines.push(`        <barcode>${escapeXml(variant.barcode.trim())}</barcode>`);
      }

      const weightKg = Math.max(0.01, variant.weightGrams / 1000).toFixed(3);
      lines.push(`        <weight>${weightKg}</weight>`);

      const lCm = Math.max(0.1, variant.lengthMm / 10).toFixed(1);
      const wCm = Math.max(0.1, variant.widthMm / 10).toFixed(1);
      const hCm = Math.max(0.1, variant.heightMm / 10).toFixed(1);
      lines.push(`        <dimensions>${lCm}/${wCm}/${hCm}</dimensions>`);

      if (variant.trackInventory) {
        lines.push(`        <count>${Math.max(0, variant.inventoryQty)}</count>`);
      }

      // Emit variant option values as <param>
      const emittedParams = new Set<string>();
      for (const [paramName, paramVal] of Object.entries(variant.optionValues)) {
        const cleanName = paramName.trim();
        const cleanVal = paramVal.trim();
        if (cleanName && cleanVal) {
          emittedParams.add(cleanName.toLowerCase());
          lines.push(
            `        <param name="${escapeXml(cleanName)}">${escapeXml(cleanVal)}</param>`,
          );
        }
      }

      // Emit product attributes as <param>
      for (const [attrName, attrVal] of Object.entries(product.attributes)) {
        const cleanName = attrName.trim();
        const cleanVal = attrVal.trim();
        if (cleanName && cleanVal && !emittedParams.has(cleanName.toLowerCase())) {
          lines.push(
            `        <param name="${escapeXml(cleanName)}">${escapeXml(cleanVal)}</param>`,
          );
        }
      }

      lines.push("      </offer>");
    }
  }

  lines.push("    </offers>");
  lines.push("  </shop>");
  lines.push("</yml_catalog>");

  return lines.join("\n");
}

/**
 * Generates a valid XML Sitemap 0.9 for the storefront (home, catalog, collections, products, pages).
 */
export function generateSitemapXml(input: SitemapXmlInput): string {
  const { urls, collections, products, pages, storeUpdatedAt } = input;
  const lines: string[] = [];

  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

  const pushUrl = (
    loc: string,
    lastmod: Date,
    changefreq: "daily" | "weekly" | "monthly",
    priority: string,
  ): void => {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    lines.push(`    <lastmod>${lastmod.toISOString()}</lastmod>`);
    lines.push(`    <changefreq>${changefreq}</changefreq>`);
    lines.push(`    <priority>${priority}</priority>`);
    lines.push("  </url>");
  };

  pushUrl(urls.storeUrl, storeUpdatedAt, "daily", "1.0");
  pushUrl(`${urls.storeUrl}/catalog`, storeUpdatedAt, "daily", "0.9");

  for (const col of collections) {
    if (!col.isPublished) {
      continue;
    }
    pushUrl(
      `${urls.storeUrl}/collections/${encodeURIComponent(col.handle)}`,
      col.updatedAt,
      "weekly",
      "0.8",
    );
  }

  for (const prod of products) {
    if (prod.status !== "active") {
      continue;
    }
    pushUrl(
      `${urls.storeUrl}/products/${encodeURIComponent(prod.handle)}`,
      prod.updatedAt,
      "daily",
      "0.8",
    );
  }

  for (const page of pages) {
    if (!page.isPublished) {
      continue;
    }
    pushUrl(
      `${urls.storeUrl}/pages/${encodeURIComponent(page.slug)}`,
      page.updatedAt,
      "monthly",
      "0.5",
    );
  }

  lines.push("</urlset>");
  return lines.join("\n");
}

/**
 * Generates robots.txt for the storefront pointing search engines (Yandex, Google) to sitemap.xml.
 */
export function generateRobotsTxt(urls: StorePublicUrls, apiSitemapUrl?: string): string {
  const sitemapLoc = apiSitemapUrl ?? `${urls.storeUrl}/sitemap.xml`;
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /checkout",
    "Disallow: /cart",
    "Disallow: /track",
    `Host: ${urls.origin}`,
    `Sitemap: ${sitemapLoc}`,
    "",
  ].join("\n");
}
