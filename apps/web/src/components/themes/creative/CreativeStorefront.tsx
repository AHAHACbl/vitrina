"use client";

import React, { useCallback } from "react";
import "./creative.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
  type StorefrontStore,
} from "../../storefront/types";
import type { ThemeConfig } from "@vitrina/shared";
import { CreativeHeader } from "./CreativeHeader";
import {
  CreativeDemoBanner,
  CreativeGetTheGoods,
  CreativeHero,
  CreativePerfectPants,
} from "./CreativeHeroAndCollections";
import {
  CreativeCollectionList,
  CreativeEditorialRows,
  CreativeMultiColumnIcons,
  CreativeSaleBanner,
  CreativeStoreMap,
} from "./CreativeEditorialSections";
import { CreativeFooter, CreativeNewsletter } from "./CreativeFooter";

export interface CreativeStorefrontProps {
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

export function CreativeStorefront({
  store,
  products,
  previewMode = false,
  onSelectHeader,
  onOpenTrackModal,
}: CreativeStorefrontProps) {
  const cart = useOptionalCart();
  const slug = store.slug;

  const resolveRealProduct = useCallback(
    (handle: string): StorefrontProduct | null => {
      if (!products || products.length === 0) return null;
      const clean = handle.trim().toLowerCase();
      const exact = products.find((p) => p.handle.toLowerCase() === clean);
      if (exact) return exact;
      return (
        products[stableHash(clean) % products.length] ?? products[0] ?? null
      );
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
    <div className="cr-root">
      {/* 1 & 2. Announcement Bar + Sticky Transparent/Solid Chalk Header */}
      <CreativeHeader
        slug={slug}
        itemCount={cart?.itemCount ?? 0}
        previewMode={previewMode}
        onOpenCart={() => cart?.openDrawer()}
        onOpenTrackModal={onOpenTrackModal}
        onSelectHeader={onSelectHeader}
      />

      <main>
        {/* 3. Full-Bleed Hero Slideshow */}
        <CreativeHero slug={slug} previewMode={previewMode} />

        {/* 4. Demonstration Store Rich-Text Banner */}
        <CreativeDemoBanner slug={slug} previewMode={previewMode} />

        {/* 5. Tabbed Featured Collection #1 ("Get the goods") */}
        <CreativeGetTheGoods
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 6. Sale Promo Banner ("Up to 40% off") */}
        <CreativeSaleBanner slug={slug} previewMode={previewMode} />

        {/* 7. Multi-Column Icons (4 Chalk Value Props) */}
        <CreativeMultiColumnIcons />

        {/* 8. Alternating Editorial Rows ("Favourite shirts" / "For all occasions") */}
        <CreativeEditorialRows slug={slug} previewMode={previewMode} />

        {/* 9. Featured Collection #2 ("Perfect pants") */}
        <CreativePerfectPants
          slug={slug}
          previewMode={previewMode}
          onQuickAdd={(h) => handleQuickAdd(h, 1)}
        />

        {/* 10. 6-Tile Collection List Grid (Video + 5 Collections) */}
        <CreativeCollectionList slug={slug} previewMode={previewMode} />

        {/* 11. Interactive Store Locations & Map Viewer */}
        <CreativeStoreMap />
      </main>

      {/* 12. Footer Newsletter ("Join our newsletter for 10% off") */}
      <CreativeNewsletter slug={slug} previewMode={previewMode} />

      {/* 13. Multi-Column Chalk White Footer */}
      <CreativeFooter slug={slug} previewMode={previewMode} />
    </div>
  );
}
