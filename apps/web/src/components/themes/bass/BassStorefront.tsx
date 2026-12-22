"use client";

import React, { useCallback } from "react";
import "./bass.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
  type StorefrontStore,
} from "../../storefront/types";
import type { ThemeConfig } from "@vitrina/shared";
import { BassHeader } from "./BassHeader";
import {
  BassCategoryGallery,
  BassCollectionTabs,
  BassHero,
  BassMarquee,
  BassWaveBand,
} from "./BassHeroAndCatalog";
import {
  BassBentoGrid,
  BassFullscreenVideoProduct,
  BassLineUpScroll,
  BassProductSlides,
  BassShopTheLineup,
} from "./BassEditorialSections";
import {
  BassBeforeAfter,
  BassBlogPosts,
  BassBundleBuilder,
  BassComparisonTable,
  BassFaqSection,
  BassPreorderSpotlight,
  BassReviewsSlider,
  BassStatsSection,
  BassWorksWith,
} from "./BassInteractiveSections";
import { BassFooter } from "./BassFooter";

export interface BassStorefrontProps {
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

export function BassStorefront({
  store,
  products,
  previewMode = false,
  onSelectHeader,
  onOpenTrackModal,
}: BassStorefrontProps) {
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

  const handleAddMultiple = useCallback(
    (handles: string[]) => {
      if (previewMode || !cart || handles.length === 0) return;
      void (async () => {
        for (let i = 0; i < handles.length; i++) {
          const h = handles[i];
          if (!h) continue;
          const matched = resolveRealProduct(h);
          const variant = matched ? getDefaultVariant(matched) : null;
          if (variant) {
            await cart.addItem(variant.id, 1, { openDrawer: i === handles.length - 1 });
          }
        }
        cart.openDrawer();
      })();
    },
    [cart, previewMode, resolveRealProduct],
  );

  return (
    <div className="bs-root" id="top">
      {/* 1 & 2. Promotion Marquee + Header */}
      <BassHeader
        slug={slug}
        itemCount={cart?.itemCount ?? 0}
        previewMode={previewMode}
        onOpenCart={() => cart?.openDrawer()}
        onOpenTrackModal={onOpenTrackModal}
        onSelectHeader={onSelectHeader}
      />

      <main>
        {/* 3. Advanced Hero Slideshow */}
        <BassHero slug={slug} previewMode={previewMode} />

        {/* 4. Technical Spec Marquee */}
        <BassMarquee slug={slug} previewMode={previewMode} />

        {/* 5. Signal Wave Band (Interactive Waveform + Readouts) */}
        <BassWaveBand slug={slug} previewMode={previewMode} />

        {/* 6. 5-Column Portrait Category Gallery */}
        <BassCategoryGallery slug={slug} previewMode={previewMode} />

        {/* 7. Collection Tabs (Best sellers / Wireless / Hi-fi) */}
        <BassCollectionTabs
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 8. Product Slides Media (50/50 Macro + Stone Product Showcase) */}
        <BassProductSlides
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 9. Bento Grid (Why Bass — Engineered, not decorated.) */}
        <BassBentoGrid slug={slug} previewMode={previewMode} />

        {/* 10. Fullscreen Video + Floating Bass One Card */}
        <BassFullscreenVideoProduct
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 11. Horizontal Line-Up Scroll (Every room, covered.) */}
        <BassLineUpScroll
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 12. Interactive Hero Product Hotspots (Shop the line-up) */}
        <BassShopTheLineup
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
          onAddMultiple={handleAddMultiple}
        />

        {/* 13. Crisp White Stats Section (By the numbers) */}
        <BassStatsSection />

        {/* 14. Works With Partner Hardware Strip */}
        <BassWorksWith />

        {/* 15. Comparison Table (Which Bass is yours?) */}
        <BassComparisonTable slug={slug} previewMode={previewMode} />

        {/* 16. Pre-order Spotlight (Bass Sub — The low end is almost here) */}
        <BassPreorderSpotlight
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 17. Interactive Audio Bundle Builder (Better together — Save 20%) */}
        <BassBundleBuilder
          slug={slug}
          previewMode={previewMode}
          onAddBundle={handleAddMultiple}
        />

        {/* 18. Before / After Finish Comparison (Carbon or bone) */}
        <BassBeforeAfter slug={slug} previewMode={previewMode} />

        {/* 19. Crisp White Testimonials Slider */}
        <BassReviewsSlider slug={slug} previewMode={previewMode} />

        {/* 20. Support FAQ Accordions */}
        <BassFaqSection />

        {/* 21. Editorial Journal (Sticky Split + Tucked 32px Radius) */}
        <BassBlogPosts slug={slug} previewMode={previewMode} />
      </main>

      {/* 22 & 23. Charcoal Footer + Matte Obsidian Bottom Panel */}
      <BassFooter slug={slug} previewMode={previewMode} tuckedUnderMain />
    </div>
  );
}
