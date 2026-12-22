"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  SHOPIFY_DEMO_KEYS,
  THEME_CATALOG,
  type SectionType,
  type ThemeConfig,
  type ThemeSection,
} from "@vitrina/shared";
import { apiPost } from "@/lib/api";
import { useOptionalCart } from "./CartProvider";
import type { PreviewViewport } from "./StorefrontShell";
import {
  getDefaultVariant,
  type StorefrontProduct,
  type StorefrontStore,
} from "./types";

export interface ShopifyVerbatimStorefrontProps {
  store: StorefrontStore;
  config: ThemeConfig;
  products: StorefrontProduct[];
  previewMode?: boolean;
  previewViewport?: PreviewViewport;
  isEditorInteractive?: boolean;
  onSelectHeader?: () => void;
  onSelectSection?: (sectionId: string) => void;
  onOpenTrackModal?: () => void;
}

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function ShopifyVerbatimStorefront({
  store,
  config,
  products,
  previewMode = false,
  previewViewport,
  isEditorInteractive = false,
  onSelectHeader,
  onSelectSection,
  onOpenTrackModal,
}: ShopifyVerbatimStorefrontProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const router = useRouter();
  const cart = useOptionalCart();

  const shopifyKey = SHOPIFY_DEMO_KEYS[config.themeCode] ?? "creative";
  const slug = store.slug;

  const iframeSrc = useMemo(() => {
    const q = new URLSearchParams();
    q.set("slug", slug);
    q.set("v", "v3m");
    if (previewMode && !isEditorInteractive) {
      q.set("preview", "1");
    }
    if (isEditorInteractive) {
      q.set("editor", "1");
    }
    if (previewViewport === "mobile") {
      q.set("mobile", "1");
    }
    return `/shopify-demos/${shopifyKey}/index.html?${q.toString()}`;
  }, [shopifyKey, slug, previewMode, isEditorInteractive, previewViewport]);

  const resolveRealProduct = useCallback(
    (requestedHandle?: string | null): StorefrontProduct | null => {
      if (!products || products.length === 0) return null;
      if (requestedHandle) {
        const clean = requestedHandle.trim().toLowerCase();
        const exact = products.find((p) => p.handle.toLowerCase() === clean);
        if (exact) return exact;
        const idx = stableHash(clean) % products.length;
        return products[idx] ?? products[0] ?? null;
      }
      return products.find((p) => p.inStock) ?? products[0] ?? null;
    },
    [products],
  );

  const findSectionIdByType = useCallback(
    (type: SectionType): string | null => {
      const match =
        config.sections.find((s) => s.enabled && s.type === type) ??
        config.sections.find((s) => s.type === type);
      return match?.id ?? null;
    },
    [config.sections],
  );

  const pushThemeSync = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;

    const catalogDefault = THEME_CATALOG[config.themeCode].defaultConfig;
    const logoText = (config.header.logoText || store.name).trim();
    const customBrand =
      logoText.toLowerCase() !== catalogDefault.header.logoText.toLowerCase() &&
      !slug.endsWith("-demo");

    const heroSec = config.sections.find(
      (s): s is Extract<ThemeSection, { type: "hero_banner" }> =>
        s.enabled && s.type === "hero_banner",
    );
    const defaultHeroSec = catalogDefault.sections.find(
      (s): s is Extract<ThemeSection, { type: "hero_banner" }> =>
        s.type === "hero_banner",
    );
    const customHero = Boolean(
      heroSec &&
        defaultHeroSec &&
        heroSec.settings.heading !== defaultHeroSec.settings.heading,
    );

    const annSec = config.sections.find(
      (s): s is Extract<ThemeSection, { type: "announcement_bar" }> =>
        s.enabled && s.type === "announcement_bar",
    );
    const defaultAnnSec = catalogDefault.sections.find(
      (s): s is Extract<ThemeSection, { type: "announcement_bar" }> =>
        s.type === "announcement_bar",
    );
    const customAnnouncement = Boolean(
      annSec &&
        defaultAnnSec &&
        annSec.settings.text !== defaultAnnSec.settings.text,
    );

    win.postMessage(
      {
        type: "VITRINA_THEME_SYNC",
        slug,
        itemCount: cart?.itemCount ?? 0,
        customBrand,
        logoText,
        customHero,
        heroHeading: heroSec?.settings.heading ?? "",
        customAnnouncement,
        announcementText: annSec?.settings.text ?? "",
      },
      "*",
    );
  }, [cart?.itemCount, config, slug, store.name]);

  useEffect(() => {
    pushThemeSync();
  }, [pushThemeSync]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (
        !iframeRef.current ||
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }
      const payload = event.data as Record<string, unknown> | null;
      if (!payload || typeof payload.type !== "string") return;

      if (payload.type === "VITRINA_EDITOR_SELECT") {
        const secType = payload.sectionType;
        if (secType === "header") {
          onSelectHeader?.();
          return;
        }
        if (typeof secType === "string") {
          const id = findSectionIdByType(secType as SectionType);
          if (id) onSelectSection?.(id);
        }
        return;
      }

      if (previewMode) return;

      if (payload.type === "VITRINA_OPEN_CART") {
        cart?.openDrawer();
        return;
      }

      if (payload.type === "VITRINA_OPEN_TRACK") {
        onOpenTrackModal?.();
        return;
      }

      if (payload.type === "VITRINA_ADD_TO_CART") {
        const rawList = Array.isArray(payload.productHandles)
          ? payload.productHandles.filter(
              (h): h is string => typeof h === "string" && h.trim().length > 0,
            )
          : [];
        const singleHandle =
          typeof payload.productHandle === "string"
            ? payload.productHandle
            : null;
        const handlesToAdd =
          rawList.length > 0 ? rawList : singleHandle ? [singleHandle] : [null];
        const qty =
          typeof payload.quantity === "number" && payload.quantity > 0
            ? Math.min(20, Math.round(payload.quantity))
            : 1;
        if (cart) {
          void (async () => {
            let addedAny = false;
            for (let idx = 0; idx < handlesToAdd.length; idx++) {
              const matched = resolveRealProduct(handlesToAdd[idx]);
              const variant = matched ? getDefaultVariant(matched) : null;
              if (variant) {
                addedAny = true;
                await cart.addItem(variant.id, qty, {
                  openDrawer: idx === handlesToAdd.length - 1,
                });
              }
            }
            if (!addedAny) {
              cart.openDrawer();
            }
          })();
        }
        return;
      }

      if (payload.type === "VITRINA_NAVIGATE") {
        const rawHref = typeof payload.href === "string" ? payload.href : "";
        if (!rawHref) return;

        // Ensure /products/<handle> maps to an existing product in this store
        const prodMatch = rawHref.match(/^\/s\/[^/]+\/products\/([^/?#]+)/);
        if (prodMatch) {
          const decoded = decodeURIComponent(prodMatch[1]!);
          const targetProd = resolveRealProduct(decoded);
          if (targetProd) {
            router.push(
              `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(targetProd.handle)}`,
            );
            return;
          }
          router.push(`/s/${encodeURIComponent(slug)}/catalog`);
          return;
        }

        if (rawHref.startsWith("/")) {
          router.push(rawHref);
        }
        return;
      }

      if (payload.type === "VITRINA_NEWSLETTER") {
        const email =
          typeof payload.email === "string" ? payload.email.trim() : "";
        if (email && email.includes("@")) {
          void apiPost(
            `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
            { email, consent: true },
            { skipAuthRefresh: true },
          ).catch(() => undefined);
        }
      }
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [
    cart,
    findSectionIdByType,
    onOpenTrackModal,
    onSelectHeader,
    onSelectSection,
    previewMode,
    resolveRealProduct,
    router,
    slug,
  ]);

  return (
    <div className="relative w-full h-full flex-1 min-h-0 flex flex-col">
      <iframe
        ref={iframeRef}
        src={iframeSrc}
        title={store.name}
        onLoad={pushThemeSync}
        className="w-full h-full flex-1 min-h-[680px] border-0 block"
      />
    </div>
  );
}
