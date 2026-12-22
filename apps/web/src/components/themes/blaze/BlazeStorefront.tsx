"use client";

import React, { useCallback } from "react";
import "./blaze.css";
import type { ThemeConfig } from "@vitrina/shared";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
  type StorefrontStore,
} from "../../storefront/types";
import { BlazeHeader } from "./BlazeHeader";
import {
  BlazeBrandsMarquee,
  BlazeHero,
  BlazeImageWithTextPanels,
  BlazePopularProducts,
} from "./BlazeHeroAndProducts";
import {
  BlazeBenefitsSection,
  BlazeComparisonTable,
  BlazeFeaturedBlog,
  BlazeFeatureHotspots,
  BlazeMediaTabs,
  BlazeMediaTestimonials,
  BlazeSocialMedia,
} from "./BlazeInteractiveSections";
import { BlazeFooter } from "./BlazeFooter";

export interface BlazeStorefrontProps {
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

export function BlazeStorefront({
  store,
  products,
  previewMode = false,
  onSelectHeader,
  onOpenTrackModal,
}: BlazeStorefrontProps) {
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
    <div className="bz-root">
      {/* 1 & 2. Announcement Bar + Overlay/Sticky Header */}
      <BlazeHeader
        slug={slug}
        itemCount={cart?.itemCount ?? 0}
        previewMode={previewMode}
        onOpenCart={() => cart?.openDrawer()}
        onOpenTrackModal={onOpenTrackModal}
        onSelectHeader={onSelectHeader}
      />

      <main>
        {/* 3. Full-Bleed Hero Slideshow */}
        <BlazeHero slug={slug} previewMode={previewMode} />

        {/* 4. As Featured In Brand Marquee */}
        <BlazeBrandsMarquee />

        {/* 5. Popular Products ("Crowd-Pleaser") */}
        <BlazePopularProducts
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 6. Image With Text Collection Panels (Yellow / Deep Teal / Pink) */}
        <BlazeImageWithTextPanels slug={slug} previewMode={previewMode} />

        {/* 7. Comparison Table ("See the difference") */}
        <BlazeComparisonTable />

        {/* 8. Benefits Wavy Band (120 kcal / 0 added sugar / 8g protein) */}
        <BlazeBenefitsSection />

        {/* 9. Media Testimonials ("Love at First Scoop" Videos + Linked Pints) */}
        <BlazeMediaTestimonials slug={slug} previewMode={previewMode} />

        {/* 10. Media Tabs Deep Teal Wavy Feature Switcher */}
        <BlazeMediaTabs />

        {/* 11. Feature Hotspots ("Sweetest Crush" Yellow Banner + 4 Pins) */}
        <BlazeFeatureHotspots slug={slug} previewMode={previewMode} />

        {/* 12. Featured Blog ("Bite Me, I'm Delicious") */}
        <BlazeFeaturedBlog slug={slug} previewMode={previewMode} />

        {/* 13. Social Media ("Share your #Blaze" Pink Wavy Flip Strip) */}
        <BlazeSocialMedia />
      </main>

      {/* 14. Giant Wordmark + Creamy Club Newsletter Footer */}
      <BlazeFooter slug={slug} previewMode={previewMode} />
    </div>
  );
}
