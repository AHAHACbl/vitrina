"use client";

import React, { useMemo } from "react";
import {
  SECTION_TYPE_LABELS_RU,
  type ThemeConfig,
  type ThemeSection,
} from "@vitrina/shared";
import { ShopContent, ShopStyles } from "./ShopContent";
import { getThemeCssVars, type PreviewViewport } from "./StorefrontShell";
import { ShopifyVerbatimStorefront } from "./ShopifyVerbatimStorefront";
import { PrestigeStorefront } from "../themes/prestige/PrestigeStorefront";
import { CamelliaStorefront } from "../themes/camellia";
import { CreativeStorefront } from "../themes/creative";
import { BordersStorefront } from "../themes/borders";
import { BassStorefront } from "../themes/bass";
import { BlazeStorefront } from "../themes/blaze";
import {
  getEffectiveTokens,
  isDarkColor,
  type StorefrontCollection,
  type StorefrontMenu,
  type StorefrontPageSummary,
  type StorefrontPaymentProvider,
  type StorefrontProduct,
  type StorefrontReview,
  type StorefrontStore,
} from "./types";

export interface ThemeRendererProps {
  store: StorefrontStore;
  config: ThemeConfig;
  customCss?: string | null;
  menusByLocation: Record<string, StorefrontMenu>;
  pages: StorefrontPageSummary[];
  collections: StorefrontCollection[];
  products: StorefrontProduct[];
  reviews: StorefrontReview[];
  paymentProviders?: StorefrontPaymentProvider[];
  previewMode?: boolean;
  previewViewport?: PreviewViewport;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  selectedHeader?: boolean;
  onSelectHeader?: () => void;
  onOpenTrackModal?: () => void;
  /** When false, skips injecting <style> for customCss (e.g. when StorefrontShell already injects it). */
  injectCustomCss?: boolean;
}

export function ThemeRenderer({
  store,
  config,
  customCss,
  products,
  previewMode = false,
  previewViewport,
  selectedSectionId = null,
  onSelectSection,
  selectedHeader = false,
  onSelectHeader,
  onOpenTrackModal,
  injectCustomCss,
}: ThemeRendererProps) {
  const tokens = useMemo(() => getEffectiveTokens(config), [config]);
  const themeCode = config.themeCode;
  const isDark = isDarkColor(tokens.colorBg);
  const isMobileVp = previewViewport === "mobile";
  const isEditorInteractive = Boolean(
    previewMode && (onSelectHeader || onSelectSection),
  );

  const customHtmlSections = useMemo(
    () =>
      config.sections.filter(
        (s): s is Extract<ThemeSection, { type: "custom_html" }> =>
          s.enabled &&
          s.type === "custom_html" &&
          Boolean(s.settings.html?.trim()),
      ),
    [config.sections],
  );

  const selectedEditorSection = useMemo(
    () =>
      selectedSectionId
        ? config.sections.find((s) => s.id === selectedSectionId) ?? null
        : null,
    [config.sections, selectedSectionId],
  );

  const activeEditorBadge = selectedHeader
    ? "Шапка сайта"
    : selectedEditorSection
      ? SECTION_TYPE_LABELS_RU[selectedEditorSection.type]
      : null;

  return (
    <div
      className={
        "vitrina-theme-canvas relative w-full h-full flex-1 min-h-0 flex flex-col " +
        (isMobileVp ? "sf-mobile " : "") +
        (previewMode ? "shop-style-scope" : "sf-live") +
        (isEditorInteractive && activeEditorBadge
          ? " ring-2 ring-inset ring-[#005BD3]/65"
          : "")
      }
      data-theme={themeCode}
      data-dark={isDark ? "true" : "false"}
      style={getThemeCssVars(tokens)}
    >
      {injectCustomCss !== false && customCss && customCss.trim().length > 0 ? (
        <ShopStyles css={customCss} />
      ) : null}

      {isEditorInteractive && activeEditorBadge ? (
        <div className="pointer-events-none sticky top-2 left-2 z-50 self-start ml-2 mt-2 -mb-7 inline-flex items-center gap-1.5 rounded-md bg-[#005BD3] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
          <span>{activeEditorBadge}</span>
        </div>
      ) : null}

      {themeCode === "prestige" ? (
        <PrestigeStorefront
          store={store}
          config={config}
          products={products}
          previewMode={previewMode}
          onSelectHeader={onSelectHeader}
          onOpenTrackModal={onOpenTrackModal}
        />
      ) : themeCode === "botanika" ? (
        <CamelliaStorefront
          store={store}
          config={config}
          products={products}
          previewMode={previewMode}
          onSelectHeader={onSelectHeader}
          onOpenTrackModal={onOpenTrackModal}
        />
      ) : themeCode === "sever" ? (
        <CreativeStorefront
          store={store}
          config={config}
          products={products}
          previewMode={previewMode}
          onSelectHeader={onSelectHeader}
          onOpenTrackModal={onOpenTrackModal}
        />
      ) : themeCode === "borders" ? (
        <BordersStorefront
          store={store}
          config={config}
          products={products}
          previewMode={previewMode}
          onSelectHeader={onSelectHeader}
          onOpenTrackModal={onOpenTrackModal}
        />
      ) : themeCode === "techno" ? (
        <BassStorefront
          store={store}
          config={config}
          products={products}
          previewMode={previewMode}
          onSelectHeader={onSelectHeader}
          onOpenTrackModal={onOpenTrackModal}
        />
      ) : themeCode === "urban" ? (
        <BlazeStorefront
          store={store}
          config={config}
          products={products}
          previewMode={previewMode}
          onSelectHeader={onSelectHeader}
          onOpenTrackModal={onOpenTrackModal}
        />
      ) : (
        <ShopifyVerbatimStorefront
          store={store}
          config={config}
          products={products}
          previewMode={previewMode}
          previewViewport={previewViewport}
          isEditorInteractive={isEditorInteractive}
          onSelectHeader={onSelectHeader}
          onSelectSection={onSelectSection}
          onOpenTrackModal={onOpenTrackModal}
        />
      )}

      {customHtmlSections.map((section) => (
        <section
          key={section.id}
          data-editor-section={section.id}
          onClick={
            isEditorInteractive
              ? () => onSelectSection?.(section.id)
              : undefined
          }
          className="sf-sec"
        >
          <div className={section.settings.fullWidth ? "w-full" : "sf-in"}>
            {section.settings.title?.trim() ? (
              <div className="sf-sec-head">
                <div className="sf-sec-title">
                  <h2>{section.settings.title}</h2>
                </div>
              </div>
            ) : null}
            <div
              className={
                section.settings.fullWidth ? "sf-html-full" : "sf-html-box"
              }
            >
              <div className="sf-html">
                <ShopContent html={section.settings.html} />
              </div>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
