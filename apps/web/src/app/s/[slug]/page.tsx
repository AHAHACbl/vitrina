"use client";

import React from "react";
import { ThemeRenderer } from "@/components/storefront/ThemeRenderer";
import { useStorefront } from "@/components/storefront/types";

export default function StorefrontHomePage() {
  const { data, openTrackModal } = useStorefront();

  return (
    <ThemeRenderer
      store={data.store}
      config={data.theme.config}
      menusByLocation={data.menusByLocation}
      pages={data.pages}
      collections={data.collections}
      products={data.featuredProducts}
      reviews={data.reviews}
      onOpenTrackModal={openTrackModal}
    />
  );
}
