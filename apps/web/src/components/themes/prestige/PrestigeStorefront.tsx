"use client";

import React, { useCallback } from "react";
import "./prestige.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
  type StorefrontStore,
} from "../../storefront/types";
import type { ThemeConfig } from "@vitrina/shared";
import { PrestigeHeader } from "./PrestigeHeader";
import {
  PrestigeFeaturedCollections,
  PrestigeHero,
} from "./PrestigeHeroAndCollections";
import {
  PrestigeCountdownBanner,
  PrestigeImageWithTextBlock,
  PrestigeMarquees,
  PrestigeMediaGrid,
  PrestigeMultiColumnAbout,
  PrestigeMultipleMedia,
  PrestigeNewsletterBanner,
  PrestigeOverlayBanner,
  PrestigeRichText,
  PrestigeVideoBanner,
} from "./PrestigeEditorialSections";
import {
  PrestigeBeforeAfter,
  PrestigeBlogPosts,
  PrestigeFeaturedProduct,
  PrestigeScrollStory,
  PrestigeShopTheLook,
  PrestigeTestimonials,
  PrestigeTimeline,
} from "./PrestigeInteractiveSections";
import { PrestigeFooter, PrestigeSocialAndIcons } from "./PrestigeFooter";

export interface PrestigeStorefrontProps {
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

export function PrestigeStorefront({
  store,
  products,
  previewMode = false,
  onSelectHeader,
  onOpenTrackModal,
}: PrestigeStorefrontProps) {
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

  return (
    <div className="pr-root">
      <PrestigeHeader
        slug={slug}
        itemCount={cart?.itemCount ?? 0}
        previewMode={previewMode}
        onOpenCart={() => cart?.openDrawer()}
        onOpenTrackModal={onOpenTrackModal}
        onSelectHeader={onSelectHeader}
      />

      <main>
        {/* 3. Hero Slideshow */}
        <PrestigeHero slug={slug} previewMode={previewMode} />

        {/* 4. Featured Collections #1 (Women / Men) */}
        <PrestigeFeaturedCollections
          slug={slug}
          variant="bestSellers"
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 5. Overlay #1 — Le Backpack */}
        <PrestigeOverlayBanner slug={slug} variant="backpack" previewMode={previewMode} />

        {/* 6. Rich Text Brand Aim */}
        <PrestigeRichText slug={slug} previewMode={previewMode} />

        {/* 7. Asymmetric Bento Media Grid (Women / Men / Accessories) */}
        <PrestigeMediaGrid slug={slug} previewMode={previewMode} />

        {/* 8 & 9. Double Scrolling Marquee */}
        <PrestigeMarquees />

        {/* 10. Featured Collections #2 (Le weekend bag) */}
        <PrestigeFeaturedCollections
          slug={slug}
          variant="weekendBag"
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 11. Video Editorial Banner (Made in Italy) */}
        <PrestigeVideoBanner />

        {/* 12. Shop The Look (Hotspots + Product Sync) */}
        <PrestigeShopTheLook
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 13. Super Sale Countdown Banner */}
        <PrestigeCountdownBanner slug={slug} previewMode={previewMode} />

        {/* 14. Multiple Media With Text (Wendy Swan Collaboration) */}
        <PrestigeMultipleMedia slug={slug} previewMode={previewMode} />

        {/* 15. Before / After Interactive Slider (Almond green vs Blue denim) */}
        <PrestigeBeforeAfter slug={slug} previewMode={previewMode} />

        {/* 16. Images With Text Scroll (#1 The Design / #2 Our commitments) */}
        <PrestigeScrollStory slug={slug} previewMode={previewMode} />

        {/* 17. Blog Posts */}
        <PrestigeBlogPosts slug={slug} previewMode={previewMode} />

        {/* 18. Featured Product (Le Continental Camel Liégé) */}
        <PrestigeFeaturedProduct
          previewMode={previewMode}
          onAddFeatured={(h, q) => handleQuickAdd(h, q)}
        />

        {/* 19. Image With Text Block (Materials Floating Card) */}
        <PrestigeImageWithTextBlock slug={slug} previewMode={previewMode} />

        {/* 20. Press Testimonials (GQ / Farfetch / Forbes) */}
        <PrestigeTestimonials />

        {/* 21. Interactive Brand Timeline (2013 - 2021) */}
        <PrestigeTimeline />

        {/* 22. Overlay #2 — The couple */}
        <PrestigeOverlayBanner slug={slug} variant="couple" previewMode={previewMode} />

        {/* 23. Multi-Column About Us (From A to Z) */}
        <PrestigeMultiColumnAbout />

        {/* 24. Newsletter Full-Bleed Banner */}
        <PrestigeNewsletterBanner slug={slug} previewMode={previewMode} />

        {/* 25 & 26. @leoetviolette 5-col Social Strip + 4-col Text With Icons */}
        <PrestigeSocialAndIcons slug={slug} previewMode={previewMode} />
      </main>

      {/* 27. Multi-Column Footer */}
      <PrestigeFooter slug={slug} previewMode={previewMode} />
    </div>
  );
}
