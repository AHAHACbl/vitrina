"use client";

import React, { useCallback } from "react";
import "./borders.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
  type StorefrontStore,
} from "../../storefront/types";
import type { ThemeConfig } from "@vitrina/shared";
import { BordersHeader } from "./BordersHeader";
import {
  BordersCategoryColumns,
  BordersFeaturedCollection,
  BordersMarquee,
  BordersShopTheLook,
  BordersStatementRichText,
  BordersVerticalHero,
} from "./BordersHeroAndProductSections";
import {
  BordersExploreList,
  BordersFooter,
  BordersNewsletter,
  BordersPopularCategories,
  BordersRawGraphic,
  BordersRotatingImages,
  BordersSocialButtons,
  BordersTestimonials,
  BordersValueProps,
} from "./BordersEditorialAndFooter";

export interface BordersStorefrontProps {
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

export function BordersStorefront({
  store,
  products,
  previewMode = false,
  onSelectHeader,
  onOpenTrackModal,
}: BordersStorefrontProps) {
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
    <div className="bd-root">
      <div className="bd-frame">
        {/* 1-4. Sticky Bordered Header + Mega Menu + Search / Nav / Currency Sidebars */}
        <BordersHeader
          slug={slug}
          itemCount={cart?.itemCount ?? 0}
          previewMode={previewMode}
          solidByDefault
          onOpenCart={() => cart?.openDrawer()}
          onOpenTrackModal={onOpenTrackModal}
          onSelectHeader={onSelectHeader}
        />

        <main className="bd-main">
          {/* 5. Vertical Stacked Hero Slider (3 Slides) */}
          <BordersVerticalHero slug={slug} previewMode={previewMode} />

          {/* 6. Shop by category (6 Shaped Cards Slider) */}
          <BordersCategoryColumns slug={slug} previewMode={previewMode} />

          {/* 7. Dark Typographic Brand Manifesto */}
          <BordersStatementRichText
            slug={slug}
            variant="dark"
            previewMode={previewMode}
          />

          {/* 8. FINAL AUTUMN SALE + GRAB IT! Scrolling Marquee */}
          <BordersMarquee slug={slug} previewMode={previewMode} />

          {/* 9. Featured Products (12-Item 4-Col Grid) */}
          <BordersFeaturedCollection
            slug={slug}
            variant="featured"
            previewMode={previewMode}
            onQuickAdd={handleQuickAdd}
          />

          {/* 10. Explore Interactive Collection List */}
          <BordersExploreList slug={slug} previewMode={previewMode} />

          {/* 11. Popular Categories (3 Dark Shaped Cards) */}
          <BordersPopularCategories slug={slug} previewMode={previewMode} />

          {/* 12. Yellow Jutland Heritage Statement */}
          <BordersStatementRichText
            slug={slug}
            variant="light"
            previewMode={previewMode}
          />

          {/* 13. On Sale! (8-Item Horizontal Slider) */}
          <BordersFeaturedCollection
            slug={slug}
            variant="sale"
            previewMode={previewMode}
            onQuickAdd={handleQuickAdd}
          />

          {/* 14. By REVOLUTION Dark Circular Split Feature */}
          <BordersStatementRichText
            slug={slug}
            variant="split"
            previewMode={previewMode}
          />

          {/* 15. Goes Well Together — Sticky Shop The Look */}
          <BordersShopTheLook
            slug={slug}
            previewMode={previewMode}
            onQuickAdd={handleQuickAdd}
          />

          {/* 16. What They Say — Testimonials Slider */}
          <BordersTestimonials />

          {/* 17. Full-Bleed RAW Graphic Banner */}
          <BordersRawGraphic />

          {/* 18. HEY YOU! JOIN US NOW! Dark Newsletter */}
          <BordersNewsletter slug={slug} previewMode={previewMode} />

          {/* 19. 4-Column Conscious Streetwear Value Props (Dark) */}
          <BordersValueProps />

          {/* 20. Rotating 8-Photo Lookbook Reel */}
          <BordersRotatingImages />

          {/* 21. Huge Outlined Social Pill Buttons (Dark) */}
          <BordersSocialButtons slug={slug} previewMode={previewMode} />
        </main>

        {/* 22 & 23. 4-Col Bordered Dark Footer + Copyright Bar */}
        <BordersFooter slug={slug} previewMode={previewMode} />
      </div>
    </div>
  );
}
