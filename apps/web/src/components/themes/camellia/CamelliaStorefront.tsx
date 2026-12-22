"use client";

import React, { useCallback } from "react";
import "./camellia.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
  type StorefrontStore,
} from "../../storefront/types";
import type { ThemeConfig } from "@vitrina/shared";
import { CamelliaHeader } from "./CamelliaHeader";
import {
  CamelliaFeaturedCollection,
  CamelliaHero,
  CamelliaProductSequence,
} from "./CamelliaHeroAndProducts";
import {
  CamelliaBundleBuilder,
  CamelliaCollectionList,
  CamelliaFeatureTabs,
  CamelliaShopByConcern,
} from "./CamelliaInteractiveSections";
import {
  CamelliaManifestoBanner,
  CamelliaMediaWithContent,
  CamelliaNewsletterBento,
  CamelliaScrollingBanner,
  CamelliaStorySlider,
  CamelliaVideoReels,
} from "./CamelliaEditorialSections";
import { CamelliaFooter } from "./CamelliaFooter";

export interface CamelliaStorefrontProps {
  store: StorefrontStore;
  config: ThemeConfig;
  products: StorefrontProduct[];
  previewMode?: boolean;
  onSelectHeader?: () => void;
  onOpenTrackModal?: () => void;
}

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function CamelliaStorefront({
  store,
  products,
  previewMode = false,
  onSelectHeader,
  onOpenTrackModal,
}: CamelliaStorefrontProps) {
  const cart = useOptionalCart();
  const slug = store.slug;

  const resolveRealProduct = useCallback(
    (handle: string): StorefrontProduct | null => {
      if (!products || products.length === 0) return null;
      const clean = handle.trim().toLowerCase();
      const exact = products.find((p) => p.handle.toLowerCase() === clean);
      if (exact) return exact;
      return products[stableHash(clean) % products.length] ?? products[0] ?? null;
    },
    [products],
  );

  const handleQuickAdd = useCallback(
    (handle: string, quantity = 1) => {
      if (previewMode || !cart) return;
      const matched = resolveRealProduct(handle);
      const variant = matched ? getDefaultVariant(matched) : null;
      if (variant) {
        void cart.addItem(variant.id, quantity, { openDrawer: true });
      } else {
        cart.openDrawer();
      }
    },
    [cart, previewMode, resolveRealProduct],
  );

  const handleAddBundle = useCallback(
    (handles: string[]) => {
      if (previewMode || !cart || handles.length === 0) return;
      void (async () => {
        for (let i = 0; i < handles.length; i++) {
          const handle = handles[i];
          if (!handle) continue;
          const matched = resolveRealProduct(handle);
          const variant = matched ? getDefaultVariant(matched) : null;
          if (variant) {
            await cart.addItem(variant.id, 1, {
              openDrawer: i === handles.length - 1,
            });
          }
        }
        cart.openDrawer();
      })();
    },
    [cart, previewMode, resolveRealProduct],
  );

  return (
    <div className="cm-root">
      {/* 1. Floating Overlay Header */}
      <CamelliaHeader
        slug={slug}
        itemCount={cart?.itemCount ?? 0}
        previewMode={previewMode}
        onOpenCart={() => cart?.openDrawer()}
        onOpenTrackModal={onOpenTrackModal}
        onSelectHeader={onSelectHeader}
      />

      <main>
        {/* 2. Hero Banner */}
        <CamelliaHero slug={slug} previewMode={previewMode} />

        {/* 3. Featured Collection #1 — Premium Skin Care Products */}
        <CamelliaFeaturedCollection
          slug={slug}
          variant="premium"
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 4. Interactive Bundle Builder — Build Your Package */}
        <CamelliaBundleBuilder
          slug={slug}
          previewMode={previewMode}
          onAddBundle={handleAddBundle}
        />

        {/* 5. Routine Sequence — 4 Pastel Routine Step Cards */}
        <CamelliaProductSequence
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 6. Feature Tabs — Hydrate / Brighten / Review / Repair */}
        <CamelliaFeatureTabs />

        {/* 7. Collection List — Eye Care / Cleanser / Moisturizers */}
        <CamelliaCollectionList slug={slug} previewMode={previewMode} />

        {/* 8. Shop By Concern — 5 Concern Cards with Hover Badges */}
        <CamelliaShopByConcern slug={slug} previewMode={previewMode} />

        {/* 9. Story Slider — "why does skincare that works feel so joyless?" */}
        <CamelliaStorySlider slug={slug} previewMode={previewMode} />

        {/* 10. Full-Bleed Manifesto Media Banner */}
        <CamelliaManifestoBanner />

        {/* 11. Media With Content — Stacked Journal Card Deck */}
        <CamelliaMediaWithContent slug={slug} previewMode={previewMode} />

        {/* 12. Featured Collection #2 — Hot Products */}
        <CamelliaFeaturedCollection
          slug={slug}
          variant="hot"
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 13. Newsletter & Sales 80% OFF Bento */}
        <CamelliaNewsletterBento slug={slug} previewMode={previewMode} />

        {/* 14. Social Video Reels */}
        <CamelliaVideoReels slug={slug} previewMode={previewMode} />

        {/* 15. Scrolling Contact Marquee */}
        <CamelliaScrollingBanner />
      </main>

      {/* 16 & 17. Footer Top (Blush 3-Col + Ticker) & Main Dark Footer */}
      <CamelliaFooter
        slug={slug}
        previewMode={previewMode}
        onQuickAdd={(h) => handleQuickAdd(h, 1)}
      />
    </div>
  );
}
