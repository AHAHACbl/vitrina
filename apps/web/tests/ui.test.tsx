import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync } from "node:fs";
import { THEME_CODES, getDefaultThemeConfig } from "@vitrina/shared";
import { ThemeShowcasePreview } from "../src/components/marketing/ThemeShowcasePreview";
import { accountReturn } from "../src/lib/navigation";
import {
  getProductPrimaryImage,
  type StorefrontProduct,
} from "../src/components/storefront/types";

// Next compiles JSX automatically. The workspace test command uses tsx with JSX preserve.
Object.assign(globalThis, { React });

test("Каждый шаблон имеет свой макет, мобильный вид, изображения и независимые настройки", () => {
  const layouts = new Set();
  for (const themeCode of THEME_CODES) {
    const config = getDefaultThemeConfig(themeCode, "Мой магазин");
    const secondary = getDefaultThemeConfig(themeCode, "Другая студия");
    config.tokens.colorBg = "#772202";
    assert.notEqual(secondary.tokens.colorBg, config.tokens.colorBg);
    for (const mobile of [false, true]) {
      const html = renderToStaticMarkup(
        <ThemeShowcasePreview
          themeCode={themeCode}
          config={config}
          mobile={mobile}
        />,
      );
      assert.match(html, /Мой магазин/);
      assert.equal(html.includes("sf-mobile"), mobile);
      assert.ok(!html.includes("Другая студия"));
      const layout = html.match(/data-layout="([^"]+)"/)?.[1];
      assert.ok(layout);
      layouts.add(layout);
      const images = Array.from(html.matchAll(/<img [^>]*src="([^"]+)"/g));
      assert.ok(images.length >= 5);
      for (const [, url] of images) assert.ok(existsSync("public" + url), url);
    }
  }
  assert.equal(layouts.size, 5);
});
test("Переход после авторизации ограничен страницами платформы", () => {
  assert.equal(
    accountReturn("/admin/products?create=1"),
    "/admin/products?create=1",
  );
  assert.equal(accountReturn("/invitations/demo"), "/invitations/demo");
  for (const path of [
    "https://example.org",
    "//example.org",
    "/admin/../auth/login",
    "/administer",
    "/shop",
  ])
    assert.equal(accountReturn(path), null);
});
test("У товара без фото нейтральная заглушка", () => {
  const product = {
    images: [],
    variants: [],
    title: "Крем",
    handle: "cream",
  } as unknown as StorefrontProduct;
  const url = getProductPrimaryImage(product, "botanika");
  assert.equal(url, "/product-placeholder.svg");
  assert.ok(existsSync("public" + url));
});
