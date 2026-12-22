#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const webDir = __dirname;
const rootDir = path.resolve(webDir, "../..");
const outFile = path.join(rootDir, "Vitrina.html");

const esbuild = require("esbuild");

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

function loadBuiltCss() {
  const cssDir = path.join(webDir, ".next/static/css");
  if (!fs.existsSync(cssDir)) {
    throw new Error(
      `Не найдена директория со стилями сборки Next.js: ${cssDir}`,
    );
  }

  const availableFiles = fs
    .readdirSync(cssDir)
    .filter((name) => name.endsWith(".css"));
  if (availableFiles.length === 0) {
    throw new Error(`В ${cssDir} нет скомпилированных CSS-файлов.`);
  }

  const availableSet = new Set(availableFiles);
  const ordered = [];

  // Preserve exact Next.js stylesheet precedence from built app HTML when available.
  const appHtmlCandidates = [
    path.join(webDir, ".next/server/app/index.html"),
    path.join(webDir, ".next/server/app/pricing.html"),
    path.join(webDir, ".next/server/app/onboarding.html"),
  ];
  for (const htmlFile of appHtmlCandidates) {
    if (!fs.existsSync(htmlFile)) continue;
    const html = fs.readFileSync(htmlFile, "utf8");
    const regex = /\/_next\/static\/css\/([^"'?]+\.css)/g;
    let match;
    while ((match = regex.exec(html)) !== null) {
      const fileName = match[1];
      if (availableSet.has(fileName) && !ordered.includes(fileName)) {
        ordered.push(fileName);
      }
    }
    if (ordered.length > 0) break;
  }

  // Fallback if server HTML wasn't present: ensure Tailwind base/preflight loads first.
  if (ordered.length === 0) {
    const remaining = [...availableFiles].sort((a, b) => {
      const aBody = fs.readFileSync(path.join(cssDir, a), "utf8");
      const bBody = fs.readFileSync(path.join(cssDir, b), "utf8");
      const aTw = aBody.includes("tailwindcss") ? 0 : 1;
      const bTw = bBody.includes("tailwindcss") ? 0 : 1;
      return aTw - bTw || a.localeCompare(b);
    });
    ordered.push(...remaining);
  }

  return ordered
    .map((name) => fs.readFileSync(path.join(cssDir, name), "utf8"))
    .join("\n");
}

function loadPublicImages() {
  const imagesDir = path.join(webDir, "public/images");
  if (!fs.existsSync(imagesDir)) {
    throw new Error(`Не найдена директория изображений: ${imagesDir}`);
  }

  /** @type {Record<string, string>} */
  const map = {};

  function walk(dir) {
    const entries = fs
      .readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      const mime = MIME_BY_EXT[ext];
      if (!mime) continue;
      const rel = path
        .relative(path.join(webDir, "public"), fullPath)
        .split(path.sep)
        .join("/");
      const webPath = "/" + rel;
      const b64 = fs.readFileSync(fullPath).toString("base64");
      map[webPath] = `data:${mime};base64,${b64}`;
    }
  }

  walk(imagesDir);
  return map;
}

function loadFaviconDataUri() {
  const iconPath = path.join(webDir, "src/app/icon.svg");
  if (!fs.existsSync(iconPath)) return "";
  const svg = fs.readFileSync(iconPath, "utf8").trim();
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

const DEMO_EXTRA_CSS = `
:root { --v-demo-bar-h: 40px; }
.v-public { position: relative; }
.v-demo-bar {
  position: sticky;
  top: 0;
  z-index: 45;
  background: #181917;
  color: #f8f8f4;
  border-bottom: 1px solid #2d2f2a;
  font: 450 13px/1.35 var(--font-inter), system-ui, sans-serif;
  letter-spacing: -0.01em;
}
.v-demo-bar-inner {
  width: min(92%, 1520px);
  min-height: var(--v-demo-bar-h);
  margin-inline: auto;
  padding-block: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  flex-wrap: wrap;
}
.v-demo-status {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.v-demo-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  background: #e3fa8e;
  color: #181917;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  flex-shrink: 0;
}
.v-demo-text {
  color: #d6d7d0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.v-demo-links {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.v-demo-links a,
.v-demo-links button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 12.5px;
  color: #d7d8d2;
  border: 1px solid transparent;
  transition: background-color 0.15s, color 0.15s, border-color 0.15s;
}
.v-demo-links a:hover,
.v-demo-links button:hover {
  color: #ffffff;
  background: #282a26;
}
.v-demo-links a[aria-current="page"] {
  color: #181917;
  background: #f8f8f4;
  font-weight: 600;
}
.v-demo-links .v-demo-store-pill {
  border-color: #e3fa8e66;
  color: #e3fa8e;
}
.v-demo-links .v-demo-store-pill[aria-current="page"] {
  background: #e3fa8e;
  color: #181917;
}
.setup-body {
  min-height: calc(100dvh - 75px - var(--v-demo-bar-h));
}
.v-demo-studio {
  min-height: calc(100dvh - var(--v-demo-bar-h));
  background: #f8f8f4;
  color: #181917;
  font: 400 16px/1.5 var(--font-inter), system-ui, sans-serif;
  letter-spacing: -0.018em;
}
.v-demo-studio-head {
  background: #ffffff;
  border-bottom: 1px solid #dedfd8;
}
.v-demo-studio-head > div {
  width: min(89%, 1520px);
  margin-inline: auto;
  min-height: 76px;
  padding-block: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.v-demo-studio-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 14px;
}
.v-demo-ghost {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid #c9ccc6;
  background: #ffffff;
  color: #181917;
  font-size: 13.5px;
  font-weight: 520;
  transition: background-color 0.15s, border-color 0.15s;
}
.v-demo-ghost:hover {
  background: #f2f3ee;
  border-color: #181917;
}
.v-demo-studio-main {
  width: min(89%, 1520px);
  margin-inline: auto;
  padding-block: clamp(28px, 4vw, 52px) 68px;
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}
.v-demo-card {
  background: #ffffff;
  border: 1px solid #dedfd8;
  border-radius: 16px;
  padding: 24px;
}
.v-demo-card h1 {
  font-size: clamp(26px, 2.4vw, 36px);
  font-weight: 560;
  letter-spacing: -0.045em;
  line-height: 1.1;
  margin-top: 10px;
}
.v-demo-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 999px;
  background: #eef3dc;
  color: #263117;
  font-size: 12px;
  font-weight: 620;
}
.v-demo-meta {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid #eceee8;
  display: grid;
  gap: 11px;
  font-size: 14px;
}
.v-demo-meta div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.v-demo-meta span {
  color: #666860;
}
.v-demo-meta strong {
  font-weight: 560;
  text-align: right;
  overflow-wrap: anywhere;
}
.v-demo-control-group {
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid #eceee8;
  display: grid;
  gap: 12px;
}
.v-demo-control-group label {
  display: grid;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 540;
  color: #30312d;
}
.v-demo-control-group select,
.v-demo-control-group input {
  width: 100%;
  height: 42px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #c9ccc6;
  background: #ffffff;
  font-size: 14px;
  color: #181917;
}
.v-demo-theme-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.v-demo-theme-pills button {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid #d5d7d0;
  font-size: 13px;
  font-weight: 520;
  background: #ffffff;
}
.v-demo-theme-pills button[aria-pressed="true"] {
  background: #181917;
  border-color: #181917;
  color: #ffffff;
}
.v-demo-stage-card {
  background: #ffffff;
  border: 1px solid #dedfd8;
  border-radius: 16px;
  overflow: hidden;
}
.v-demo-stage-bar {
  padding: 14px 20px;
  border-bottom: 1px solid #dedfd8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.v-demo-url {
  font-size: 13.5px;
  color: #595b55;
  background: #f3f4ef;
  padding: 6px 14px;
  border-radius: 999px;
}
.v-demo-stage-canvas {
  background: #eaeae5;
  padding: clamp(14px, 2.4vw, 28px);
  overflow: auto;
}
.v-demo-stage-canvas > div {
  margin-inline: auto;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 12px 36px rgba(24, 25, 23, 0.12);
  transition: max-width 0.24s ease;
}
.v-demo-notice-wrap {
  min-height: calc(100dvh - var(--v-demo-bar-h));
  background: #f8f8f4;
  display: flex;
  flex-direction: column;
}
.v-demo-notice-box {
  margin: auto;
  width: min(90%, 540px);
  background: #ffffff;
  border: 1px solid #dedfd8;
  border-radius: 18px;
  padding: clamp(26px, 4vw, 42px);
}
.v-demo-notice-box h1 {
  font-size: clamp(28px, 3vw, 40px);
  font-weight: 560;
  letter-spacing: -0.048em;
  line-height: 1.08;
  margin: 14px 0 12px;
}
.v-demo-notice-box p {
  color: #666860;
  font-size: 15.5px;
  line-height: 1.55;
}
.v-demo-notice-actions {
  margin-top: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
@media (max-width: 980px) {
  .v-demo-studio-main {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 680px) {
  .v-demo-text {
    display: none;
  }
  .v-demo-bar-inner {
    gap: 8px;
  }
  .v-demo-links a,
  .v-demo-links button {
    padding: 4px 9px;
    font-size: 12px;
  }
}
`;

const VIRTUAL_JSX_RUNTIME = `
import * as jsxRuntime from "react/jsx-runtime";

function resolveImgProps(type, props) {
  if (type === "img" && props && typeof props.src === "string") {
    const map = typeof window !== "undefined" ? window.__VITRINA_IMAGES__ : undefined;
    const inlined = map ? map[props.src] : undefined;
    if (inlined) {
      return { ...props, src: inlined };
    }
  }
  return props;
}

export const Fragment = jsxRuntime.Fragment;

export function jsx(type, props, key) {
  return jsxRuntime.jsx(type, resolveImgProps(type, props), key);
}

export function jsxs(type, props, key) {
  return jsxRuntime.jsxs(type, resolveImgProps(type, props), key);
}
`;

const VIRTUAL_DEMO_RUNTIME = `
import { startTransition, useSyncExternalStore } from "react";
import { PLANS, TRIAL_DAYS, THEME_CATALOG, isThemeAllowedForPlan } from "@vitrina/shared";

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const DEMO_USER = {
  id: "demo-local-session",
  email: "",
  fullName: "Демо-режим",
  phone: null,
  platformRole: "merchant",
  isActive: true,
  emailVerifiedAt: null,
  lastLoginAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

function normalizeInternalTarget(rawHref) {
  const input = (rawHref || "/").trim() || "/";
  if (input.startsWith("#") && !input.startsWith("#/")) {
    return { pathname: "/", search: "", anchor: input.slice(1) };
  }
  const clean = input.startsWith("#/") ? input.slice(1) : input;
  const url = new URL(clean.startsWith("/") ? clean : "/" + clean, "https://vitrina.local");
  let pathname = url.pathname.replace(/\\/+$/, "") || "/";
  let search = url.search || "";
  const anchor = url.hash ? url.hash.replace(/^#/, "") : "";

  // Direct registration CTAs straight into local personal-data-free trial onboarding.
  if (pathname === "/auth/register") {
    pathname = "/onboarding";
  }

  return { pathname, search, anchor };
}

function readLocationFromHash() {
  if (typeof window === "undefined") {
    return { pathname: "/", search: "", anchor: "" };
  }
  const rawHash = window.location.hash || "";
  if (!rawHash || rawHash === "#") {
    return { pathname: "/", search: "", anchor: "" };
  }
  if (rawHash.startsWith("#/")) {
    return normalizeInternalTarget(rawHash.slice(1));
  }
  // Plain section anchor on landing page, e.g. #features or #faq
  return { pathname: "/", search: "", anchor: rawHash.slice(1) };
}

export function toHashHref(rawHref) {
  const target = normalizeInternalTarget(rawHref);
  const base = "#" + target.pathname + target.search;
  return target.anchor ? base + "#" + target.anchor : base;
}

let routeState = readLocationFromHash();
let demoState = {
  stores: [],
  activeStoreId: null,
};

let snapshot = {
  route: routeState,
  stores: demoState.stores,
  activeStoreId: demoState.activeStoreId,
};

const listeners = new Set();

function emitChange() {
  snapshot = {
    route: routeState,
    stores: demoState.stores,
    activeStoreId: demoState.activeStoreId,
  };
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeDemo(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDemoSnapshot() {
  return snapshot;
}

export function useDemoSnapshot() {
  return useSyncExternalStore(subscribeDemo, getDemoSnapshot, getDemoSnapshot);
}

if (typeof globalThis !== "undefined" && typeof globalThis.structuredClone !== "function") {
  globalThis.structuredClone = function structuredClone(value) {
    return JSON.parse(JSON.stringify(value));
  };
}

if (typeof window !== "undefined") {
  const dialogProto = window.HTMLDialogElement && window.HTMLDialogElement.prototype;
  if (dialogProto && typeof dialogProto.showModal !== "function") {
    dialogProto.showModal = function showModal() {
      this.setAttribute("open", "");
    };
  }
  if (dialogProto && typeof dialogProto.close !== "function") {
    dialogProto.close = function close() {
      this.removeAttribute("open");
    };
  }
  if (window.Element && typeof window.Element.prototype.scrollIntoView !== "function") {
    window.Element.prototype.scrollIntoView = function scrollIntoView() {};
  }
  if (window.navigator && /jsdom/i.test(window.navigator.userAgent || "")) {
    window.scrollTo = function scrollTo() {};
  }
}

function scrollAnchorOrTop(anchor, smooth) {
  if (typeof window === "undefined") return;
  if (anchor) {
    requestAnimationFrame(() => {
      const el = document.getElementById(anchor);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
      }
    });
  } else if (typeof window.scrollTo === "function") {
    window.scrollTo(0, 0);
  }
}

function releaseBodyScrollLockIfNoOpenDialog() {
  if (typeof document === "undefined") return;
  requestAnimationFrame(() => {
    if (!document.querySelector("dialog[open]")) {
      document.body.style.overflow = "";
    }
  });
}

export function navigate(rawHref, options = {}) {
  const next = normalizeInternalTarget(rawHref);
  const hashUrl = "#" + next.pathname + next.search + (next.anchor ? "#" + next.anchor : "");

  if (typeof window !== "undefined") {
    try {
      if (options.replace) {
        window.history.replaceState(null, "", hashUrl);
      } else if (window.location.hash !== hashUrl) {
        window.history.pushState(null, "", hashUrl);
      }
    } catch {
      window.location.hash = hashUrl;
    }
  }

  startTransition(() => {
    routeState = next;
    emitChange();
  });

  releaseBodyScrollLockIfNoOpenDialog();
  scrollAnchorOrTop(next.anchor, Boolean(next.anchor));
}

if (typeof window !== "undefined") {
  const onSyncHash = () => {
    const next = readLocationFromHash();
    if (
      next.pathname === routeState.pathname &&
      next.search === routeState.search &&
      next.anchor === routeState.anchor
    ) {
      return;
    }
    startTransition(() => {
      routeState = next;
      emitChange();
    });
    releaseBodyScrollLockIfNoOpenDialog();
    if (next.anchor) {
      scrollAnchorOrTop(next.anchor, true);
    }
  };
  window.addEventListener("hashchange", onSyncHash);
  window.addEventListener("popstate", onSyncHash);
}

export function setActiveStoreId(storeId) {
  demoState = {
    ...demoState,
    activeStoreId: storeId,
  };
  emitChange();
}

export function createTrialStore(payload) {
  const cleanSlug = String(payload.slug || "").trim().toLowerCase();
  if (demoState.stores.some((item) => item.slug === cleanSlug)) {
    throw new ApiError(
      409,
      "SLUG_TAKEN",
      "Этот адрес уже используется в текущей демо-сессии. Выберите другой адрес.",
    );
  }

  const themeCode = payload.themeCode && THEME_CATALOG[payload.themeCode] ? payload.themeCode : "sever";
  const requestedPlan = payload.planCode && PLANS[payload.planCode] ? payload.planCode : THEME_CATALOG[themeCode].minPlan;
  const planCode = isThemeAllowedForPlan(themeCode, requestedPlan)
    ? requestedPlan
    : THEME_CATALOG[themeCode].minPlan;
  const plan = PLANS[planCode];
  const now = Date.now();
  const trialEndIso = new Date(now + TRIAL_DAYS * 86400000).toISOString();
  const id = "demo-store-" + (demoState.stores.length + 1) + "-" + now.toString(36);

  const store = {
    id,
    name: String(payload.name || "Мой магазин").trim(),
    slug: cleanSlug || "demo-shop",
    privateStore: true,
    catalogSource: payload.catalogSource || "manual",
    customDomain: null,
    customDomainVerified: false,
    city: String(payload.city || "Москва").trim(),
    status: "active",
    logoUrl: null,
    membershipRole: "owner",
    themeCode,
    subscription: {
      id: "sub-" + id,
      planCode,
      planName: plan.name,
      billingCycle: "monthly",
      status: "trialing",
      priceKopecks: plan.monthlyPriceKopecks,
      trialEndsAt: trialEndIso,
      currentPeriodEnd: trialEndIso,
    },
  };

  const nextStores = [...demoState.stores, store];
  demoState = {
    stores: nextStores,
    activeStoreId: store.id,
  };
  emitChange();
  return store;
}

export function updateActiveTrialStore(patch) {
  const targetId = demoState.activeStoreId || demoState.stores[0]?.id;
  if (!targetId) return;

  const nextStores = demoState.stores.map((store) => {
    if (store.id !== targetId) return store;
    const nextTheme = patch.themeCode && THEME_CATALOG[patch.themeCode] ? patch.themeCode : store.themeCode;
    let nextPlanCode = patch.planCode && PLANS[patch.planCode]
      ? patch.planCode
      : store.subscription?.planCode || THEME_CATALOG[nextTheme].minPlan;
    if (!isThemeAllowedForPlan(nextTheme, nextPlanCode)) {
      nextPlanCode = THEME_CATALOG[nextTheme].minPlan;
    }
    const plan = PLANS[nextPlanCode];
    return {
      ...store,
      name: patch.name !== undefined ? patch.name : store.name,
      themeCode: nextTheme,
      subscription: store.subscription
        ? {
            ...store.subscription,
            planCode: nextPlanCode,
            planName: plan.name,
            priceKopecks: plan.monthlyPriceKopecks,
          }
        : null,
    };
  });

  demoState = {
    ...demoState,
    stores: nextStores,
  };
  emitChange();
}

export function resetDemoStores() {
  demoState = {
    stores: [],
    activeStoreId: null,
  };
  emitChange();
}
`;

const VIRTUAL_NEXT_LINK = `
import React from "react";
import { navigate, toHashHref } from "virtual:demo-runtime";

const Link = React.forwardRef(function Link(props, ref) {
  const { href, onClick, replace, scroll, prefetch, children, ...rest } = props;
  const hrefStr = typeof href === "string" ? href : (href?.pathname || "/");
  const isExternal = /^(https?:\\/\\/|mailto:|tel:)/i.test(hrefStr);

  function handleClick(event) {
    if (typeof onClick === "function") {
      onClick(event);
    }
    if (
      event.defaultPrevented ||
      isExternal ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(hrefStr, { replace: Boolean(replace) });
  }

  return React.createElement(
    "a",
    {
      ...rest,
      ref,
      href: isExternal ? hrefStr : toHashHref(hrefStr),
      onClick: handleClick,
    },
    children,
  );
});

export default Link;
`;

const VIRTUAL_NEXT_NAVIGATION = `
import { useMemo } from "react";
import { navigate, useDemoSnapshot } from "virtual:demo-runtime";

const ROUTER = {
  push(href) {
    navigate(href, { replace: false });
  },
  replace(href) {
    navigate(href, { replace: true });
  },
  back() {
    if (typeof window !== "undefined") window.history.back();
  },
  forward() {
    if (typeof window !== "undefined") window.history.forward();
  },
  refresh() {},
  prefetch() {},
};

export function useRouter() {
  return ROUTER;
}

export function usePathname() {
  return useDemoSnapshot().route.pathname;
}

export function useSearchParams() {
  const search = useDemoSnapshot().route.search;
  return useMemo(() => new URLSearchParams(search), [search]);
}

export function useParams() {
  return {};
}

export function redirect(href) {
  navigate(href, { replace: true });
}

export function notFound() {
  navigate("/", { replace: true });
}
`;

const VIRTUAL_AUTH_CONTEXT = `
import React, { useCallback, useMemo } from "react";
import {
  DEMO_USER,
  getDemoSnapshot,
  resetDemoStores,
  setActiveStoreId,
  useDemoSnapshot,
} from "virtual:demo-runtime";

export function AuthProvider({ children }) {
  return React.createElement(React.Fragment, null, children);
}

export function useAuth() {
  const snap = useDemoSnapshot();
  const { pathname } = snap.route;
  const stores = snap.stores;

  const isWorkspaceFlow =
    stores.length > 0 ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/admin");

  const user = isWorkspaceFlow ? DEMO_USER : null;

  const activeStore = useMemo(() => {
    if (stores.length === 0) return null;
    if (snap.activeStoreId) {
      const matched = stores.find((s) => s.id === snap.activeStoreId);
      if (matched) return matched;
    }
    return stores[0] || null;
  }, [stores, snap.activeStoreId]);

  const refreshAuth = useCallback(async () => {
    const current = getDemoSnapshot();
    return {
      user: DEMO_USER,
      stores: current.stores,
    };
  }, []);

  const login = useCallback(async () => {
    const current = getDemoSnapshot();
    return { user: DEMO_USER, stores: current.stores };
  }, []);

  const register = useCallback(async () => {
    const current = getDemoSnapshot();
    return { user: DEMO_USER, stores: current.stores };
  }, []);

  const logout = useCallback(async () => {
    resetDemoStores();
    return true;
  }, []);

  return useMemo(
    () => ({
      user,
      stores,
      activeStore,
      setActiveStoreId,
      loading: false,
      refreshAuth,
      login,
      register,
      logout,
    }),
    [user, stores, activeStore, refreshAuth, login, register, logout],
  );
}
`;

const VIRTUAL_API = `
import {
  ApiError,
  DEMO_USER,
  createTrialStore,
  getDemoSnapshot,
  resetDemoStores,
} from "virtual:demo-runtime";

export { ApiError };

export function getApiBaseUrl() {
  return "";
}

export function clearAuthTokens() {}

export async function apiRequest(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const body =
    typeof options.body === "string" && options.body
      ? JSON.parse(options.body)
      : options.body;

  if (path === "/api/auth/me" && method === "GET") {
    const snap = getDemoSnapshot();
    return { user: DEMO_USER, stores: snap.stores };
  }

  if (path === "/api/stores" && method === "POST") {
    const store = createTrialStore(body || {});
    return { store };
  }

  if (path === "/api/auth/logout" && method === "POST") {
    resetDemoStores();
    return { ok: true };
  }

  throw new ApiError(
    503,
    "DEMO_OFFLINE",
    "В автономном демо-режиме сетевые запросы отключены.",
  );
}

export function apiGet(path, options) {
  return apiRequest(path, { ...options, method: "GET" });
}

export function apiPost(path, body, options) {
  return apiRequest(path, { ...options, method: "POST", body });
}

export function apiPut(path, body, options) {
  return apiRequest(path, { ...options, method: "PUT", body });
}

export function apiPatch(path, body, options) {
  return apiRequest(path, { ...options, method: "PATCH", body });
}

export function apiDelete(path, options) {
  return apiRequest(path, { ...options, method: "DELETE" });
}

export function apiUpload(path, formData, options) {
  return apiRequest(path, { ...options, method: "POST", body: formData });
}
`;

const ENTRY_TSX = `
import React, { Suspense, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Monitor, Plus, RotateCcw, Smartphone } from "lucide-react";
import {
  PLANS,
  PLAN_LIST,
  THEME_CATALOG,
  TRIAL_DAYS,
  formatRub,
  getDefaultThemeConfig,
  isThemeAllowedForPlan,
  themeCodeSchema,
  type PlanCode,
  type ThemeCode,
} from "@vitrina/shared";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ToastProvider } from "@/components/ui";
import { Wordmark } from "@/components/marketing/MarketingHeader";
import { ThemeShowcasePreview } from "@/components/marketing/ThemeShowcasePreview";
import HomePage from "@/app/page";
import ThemesPage from "@/app/themes/page";
import PricingPage from "@/app/pricing/page";
import OnboardingPage from "@/app/onboarding/page";
import {
  navigate,
  resetDemoStores,
  setActiveStoreId,
  updateActiveTrialStore,
  useDemoSnapshot,
} from "virtual:demo-runtime";

const THEME_ORDER: ThemeCode[] = ["sever", "klassika", "techno", "botanika", "urban"];

const CATALOG_SOURCE_LABELS: Record<string, string> = {
  manual: "Добавление вручную",
  ozon: "Импорт из Ozon",
  wildberries: "Импорт из Wildberries",
  file: "Файл CSV / XLSX / YML",
};

function PromiseView({ promise }: { promise: Promise<React.ReactNode> }) {
  return <>{React.use(promise)}</>;
}

function ThemesRoute({ themeParam }: { themeParam?: string }) {
  const pagePromise = useMemo(
    () => ThemesPage({ searchParams: Promise.resolve({ theme: themeParam }) }),
    [themeParam],
  );
  return (
    <Suspense fallback={null} key={themeParam ?? "all"}>
      <PromiseView promise={pagePromise} />
    </Suspense>
  );
}

function DemoBar() {
  const snap = useDemoSnapshot();
  const { pathname } = snap.route;
  const hasStores = snap.stores.length > 0;
  const activeStore =
    snap.stores.find((s: any) => s.id === snap.activeStoreId) || snap.stores[0];

  return (
    <div className="v-demo-bar" role="region" aria-label="Режим интерактивного демо">
      <div className="v-demo-bar-inner">
        <div className="v-demo-status">
          <span className="v-demo-badge">Демо</span>
          <span className="v-demo-text">
            Автономный интерактивный предпросмотр Витрины · работает локально без сети, регистрации и оплаты
          </span>
        </div>
        <nav className="v-demo-links" aria-label="Быстрые переходы демо">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
            Главная
          </Link>
          <Link href="/themes" aria-current={pathname === "/themes" ? "page" : undefined}>
            Шаблоны (5)
          </Link>
          <Link href="/pricing" aria-current={pathname === "/pricing" ? "page" : undefined}>
            Тарифы
          </Link>
          <Link
            href="/onboarding"
            aria-current={pathname === "/onboarding" ? "page" : undefined}
          >
            Пробный онбординг
          </Link>
          {hasStores && activeStore && (
            <Link
              href="/admin"
              className="v-demo-store-pill"
              aria-current={pathname.startsWith("/admin") ? "page" : undefined}
            >
              Витрина «{activeStore.name}»
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}

function DemoOfflineAuthNotice() {
  return (
    <div className="v-demo-notice-wrap">
      <header className="v-demo-studio-head">
        <div>
          <Wordmark />
          <div className="v-demo-studio-actions">
            <Link href="/" className="v-demo-ghost">
              <ArrowLeft size={16} /> На главную
            </Link>
          </div>
        </div>
      </header>
      <div className="v-demo-notice-box">
        <span className="v-demo-kicker">Автономное демо без аккаунтов</span>
        <h1>Регистрация и вход не требуются</h1>
        <p>
          Эта демонстрационная сборка работает полностью офлайн в вашем браузере, не запрашивает
          персональные данные и не имитирует платежи. Вы можете сразу протестировать пробную
          настройку магазина и примерить все пять шаблонов.
        </p>
        <div className="v-demo-notice-actions">
          <Link href="/onboarding" className="v-pill v-small">
            Открыть пробный онбординг <ArrowUpRight size={16} />
          </Link>
          <Link href="/themes" className="v-demo-ghost">
            Смотреть шаблоны
          </Link>
        </div>
      </div>
    </div>
  );
}

function DemoTrialStudio() {
  const { stores, activeStore } = useAuth();
  const snap = useDemoSnapshot();
  const [mobile, setMobile] = useState(false);

  const requestedTheme = useMemo(() => {
    const params = new URLSearchParams(snap.route.search);
    const parsed = themeCodeSchema.safeParse(params.get("theme"));
    return parsed.success ? parsed.data : null;
  }, [snap.route.search]);

  const appliedQueryRef = React.useRef<string | null>(null);

  useEffect(() => {
    if (!requestedTheme) {
      appliedQueryRef.current = null;
      return;
    }
    const queryToken = snap.route.pathname + snap.route.search;
    if (appliedQueryRef.current === queryToken) return;
    appliedQueryRef.current = queryToken;
    updateActiveTrialStore({ themeCode: requestedTheme });
  }, [requestedTheme, snap.route.pathname, snap.route.search]);

  const activeThemeCode: ThemeCode = (activeStore as any)?.themeCode ?? "sever";
  const activeStoreName: string = activeStore?.name ?? "";
  const previewConfig = useMemo(
    () => getDefaultThemeConfig(activeThemeCode, activeStoreName),
    [activeThemeCode, activeStoreName],
  );

  if (!activeStore) {
    return (
      <div className="v-demo-notice-wrap">
        <header className="v-demo-studio-head">
          <div>
            <Wordmark />
            <Link href="/" className="v-demo-ghost">
              <ArrowLeft size={16} /> На главную
            </Link>
          </div>
        </header>
        <div className="v-demo-notice-box">
          <span className="v-demo-kicker">Пробный режим</span>
          <h1>Пробная витрина ещё не создана</h1>
          <p>
            Пройдите два коротких шага локального онбординга: укажите название магазина, город
            отправки и выберите один из пяти шаблонов оформления.
          </p>
          <div className="v-demo-notice-actions">
            <Link href="/onboarding" className="v-pill v-small">
              Настроить пробный магазин <ArrowUpRight size={16} />
            </Link>
            <Link href="/" className="v-demo-ghost">
              Вернуться на главную
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const store = activeStore as typeof activeStore & { themeCode?: ThemeCode };
  const themeCode: ThemeCode = store.themeCode ?? "sever";
  const preset = THEME_CATALOG[themeCode];
  const planCode: PlanCode = store.subscription?.planCode ?? preset.minPlan;
  const plan = PLANS[planCode];

  return (
    <div className="v-demo-studio">
      <header className="v-demo-studio-head">
        <div>
          <Wordmark />
          <div className="v-demo-studio-actions">
            {stores.length > 1 && (
              <select
                aria-label="Выбрать пробный магазин"
                className="v-demo-ghost"
                value={store.id}
                onChange={(e) => setActiveStoreId(e.target.value)}
              >
                {stores.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.slug}.vitrina.ru)
                  </option>
                ))}
              </select>
            )}
            <Link href="/onboarding" className="v-demo-ghost">
              <Plus size={15} /> Ещё магазин
            </Link>
            <button
              type="button"
              className="v-demo-ghost"
              onClick={() => {
                resetDemoStores();
                navigate("/");
              }}
            >
              <RotateCcw size={15} /> Сбросить демо
            </button>
          </div>
        </div>
      </header>

      <main className="v-demo-studio-main">
        <section className="v-demo-card" aria-label="Параметры пробной витрины">
          <span className="v-demo-kicker">Локальный предпросмотр · Демо</span>
          <h1>{store.name}</h1>
          <p style={{ marginTop: 8, fontSize: 14.5, color: "#666860" }}>
            Настройки хранятся только в памяти текущей вкладки — без регистрации, отправки данных и
            подключения оплаты.
          </p>

          <div className="v-demo-meta">
            <div>
              <span>Адрес витрины</span>
              <strong>{store.slug}.vitrina.ru</strong>
            </div>
            <div>
              <span>Город отправки</span>
              <strong>{store.city}</strong>
            </div>
            <div>
              <span>Каталог</span>
              <strong>{CATALOG_SOURCE_LABELS[store.catalogSource] ?? store.catalogSource}</strong>
            </div>
            <div>
              <span>Пробный период</span>
              <strong>
                {TRIAL_DAYS} дней · «{plan.name}» ({formatRub(plan.monthlyPriceKopecks)}/мес.)
              </strong>
            </div>
          </div>

          <div className="v-demo-control-group">
            <label>
              Название на витрине
              <input
                type="text"
                maxLength={80}
                value={store.name}
                onChange={(e) => updateActiveTrialStore({ name: e.target.value })}
              />
            </label>

            <div>
              <div style={{ fontSize: 13.5, fontWeight: 540, marginBottom: 8, color: "#30312d" }}>
                Примерка шаблона (все 5 тем)
              </div>
              <div className="v-demo-theme-pills">
                {THEME_ORDER.map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={code === themeCode}
                    onClick={() => {
                      updateActiveTrialStore({ themeCode: code });
                      if (requestedTheme) {
                        const params = new URLSearchParams(snap.route.search);
                        params.delete("theme");
                        const qs = params.toString();
                        navigate(snap.route.pathname + (qs ? "?" + qs : ""), {
                          replace: true,
                        });
                      }
                    }}
                  >
                    {THEME_CATALOG[code].name}
                  </button>
                ))}
              </div>
            </div>

            <label>
              Тариф для сравнения квот
              <select
                value={planCode}
                onChange={(e) =>
                  updateActiveTrialStore({ planCode: e.target.value as PlanCode })
                }
              >
                {PLAN_LIST.map((p) => {
                  const allowed = isThemeAllowedForPlan(themeCode, p.code);
                  return (
                    <option key={p.code} value={p.code} disabled={!allowed}>
                      {p.name} · {formatRub(p.monthlyPriceKopecks)}/мес.
                      {!allowed ? " · недоступен для шаблона" : ""}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          <div style={{ marginTop: 20, display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link href="/themes" className="v-demo-ghost">
              Галерея шаблонов
            </Link>
            <Link href="/pricing" className="v-demo-ghost">
              Калькулятор тарифов
            </Link>
          </div>
        </section>

        <section className="v-demo-stage-card" aria-label="Предпросмотр оформления магазина">
          <div className="v-demo-stage-bar">
            <span className="v-demo-url">
              https://{store.slug}.vitrina.ru · шаблон «{preset.name}»
            </span>
            <div className="v-switch">
              <button
                type="button"
                aria-pressed={!mobile}
                onClick={() => setMobile(false)}
                aria-label="Вид на компьютере"
              >
                <Monitor size={16} /> Компьютер
              </button>
              <button
                type="button"
                aria-pressed={mobile}
                onClick={() => setMobile(true)}
                aria-label="Мобильная примерка"
              >
                <Smartphone size={16} /> Телефон
              </button>
            </div>
          </div>
          <div className="v-demo-stage-canvas">
            <div style={{ maxWidth: mobile ? 375 : 1160 }}>
              <ThemeShowcasePreview
                themeCode={themeCode}
                config={previewConfig}
                mobile={mobile}
              />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function DemoRouterApp() {
  const snap = useDemoSnapshot();
  const { pathname, search } = snap.route;

  useEffect(() => {
    const titleByPath: Record<string, string> = {
      "/": "Витрина — Интерактивное демо",
      "/themes": "Шаблоны магазинов — Витрина (Демо)",
      "/pricing": "Тарифы — Витрина (Демо)",
      "/onboarding": "Пробный онбординг — Витрина (Демо)",
      "/auth/login": "Автономный режим — Витрина (Демо)",
    };
    document.title = pathname.startsWith("/admin")
      ? "Пробная витрина — Витрина (Демо)"
      : titleByPath[pathname] || "Витрина — Интерактивное демо";
  }, [pathname]);

  const themeParam = useMemo(() => {
    const p = new URLSearchParams(search).get("theme");
    return p ?? undefined;
  }, [search]);

  let content: React.ReactNode;
  if (pathname === "/themes") {
    content = <ThemesRoute themeParam={themeParam} />;
  } else if (pathname === "/pricing") {
    content = <PricingPage />;
  } else if (pathname === "/onboarding") {
    content = <OnboardingPage />;
  } else if (pathname.startsWith("/admin")) {
    content = <DemoTrialStudio />;
  } else if (pathname.startsWith("/auth")) {
    content = <DemoOfflineAuthNotice />;
  } else {
    content = <HomePage />;
  }

  return (
    <>
      <DemoBar />
      {content}
    </>
  );
}

const container = document.getElementById("vitrina-demo-root");
if (container) {
  createRoot(container).render(
    <AuthProvider>
      <ToastProvider>
        <DemoRouterApp />
      </ToastProvider>
    </AuthProvider>,
  );
}
`;

function createVirtualShimsPlugin() {
  const authContextFull = path.join(webDir, "src/lib/auth-context.tsx");
  const apiFull = path.join(webDir, "src/lib/api.ts");

  return {
    name: "vitrina-virtual-shims",
    setup(build) {
      build.onResolve({ filter: /^vitrina-jsx\/jsx-runtime$/ }, () => ({
        path: "vitrina-jsx/jsx-runtime",
        namespace: "vitrina-shim",
      }));

      build.onResolve({ filter: /^virtual:demo-runtime$/ }, () => ({
        path: "virtual:demo-runtime",
        namespace: "vitrina-shim",
      }));

      build.onResolve({ filter: /^next\/link$/ }, () => ({
        path: "next/link",
        namespace: "vitrina-shim",
      }));

      build.onResolve({ filter: /^next\/navigation$/ }, () => ({
        path: "next/navigation",
        namespace: "vitrina-shim",
      }));

      build.onResolve({ filter: /^@\/lib\/auth-context$/ }, () => ({
        path: "shim:auth-context",
        namespace: "vitrina-shim",
      }));

      build.onResolve({ filter: /^@\/lib\/api$/ }, () => ({
        path: "shim:api",
        namespace: "vitrina-shim",
      }));

      // Also catch any relative imports resolving to src/lib/auth-context or src/lib/api
      build.onLoad({ filter: /\.(ts|tsx)$/ }, (args) => {
        if (args.path === authContextFull) {
          return { contents: VIRTUAL_AUTH_CONTEXT, loader: "tsx", resolveDir: webDir };
        }
        if (args.path === apiFull) {
          return { contents: VIRTUAL_API, loader: "ts", resolveDir: webDir };
        }
        return null;
      });

      build.onLoad({ filter: /.*/, namespace: "vitrina-shim" }, (args) => {
        switch (args.path) {
          case "vitrina-jsx/jsx-runtime":
            return { contents: VIRTUAL_JSX_RUNTIME, loader: "js", resolveDir: webDir };
          case "virtual:demo-runtime":
            return { contents: VIRTUAL_DEMO_RUNTIME, loader: "js", resolveDir: webDir };
          case "next/link":
            return { contents: VIRTUAL_NEXT_LINK, loader: "js", resolveDir: webDir };
          case "next/navigation":
            return { contents: VIRTUAL_NEXT_NAVIGATION, loader: "js", resolveDir: webDir };
          case "shim:auth-context":
            return { contents: VIRTUAL_AUTH_CONTEXT, loader: "tsx", resolveDir: webDir };
          case "shim:api":
            return { contents: VIRTUAL_API, loader: "ts", resolveDir: webDir };
          default:
            return null;
        }
      });
    },
  };
}

function escapeInlineStyle(css) {
  return css.replace(/<\/style/gi, "<\\/style");
}

function escapeInlineScript(js) {
  return js.replace(/<\/script/gi, "<\\/script");
}

async function buildPreviewHtml() {
  const builtCss = loadBuiltCss();
  const imagesMap = loadPublicImages();
  const faviconUri = loadFaviconDataUri();

  const result = await esbuild.build({
    stdin: {
      contents: ENTRY_TSX,
      resolveDir: webDir,
      sourcefile: "vitrina-preview-entry.tsx",
      loader: "tsx",
    },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    charset: "utf8",
    minify: true,
    jsx: "automatic",
    jsxImportSource: "vitrina-jsx",
    tsconfig: path.join(webDir, "tsconfig.json"),
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_PLATFORM_DOMAIN": '"vitrina.ru"',
      "process.env.NEXT_PUBLIC_API_URL": '""',
    },
    plugins: [createVirtualShimsPlugin()],
  });

  const bundleJs = result.outputFiles[0].text;
  const imagesJson = JSON.stringify(imagesMap).replace(/</g, "\\u003c");
  const fullCss = builtCss + "\n" + DEMO_EXTRA_CSS;

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src data:;" />
  <title>Витрина — Интерактивное демо</title>
  <meta name="description" content="Автономное интерактивное демо платформы Витрина: главная страница, все пять шаблонов с мобильной примеркой, калькулятор тарифов и пробный онбординг без сети." />
  ${faviconUri ? `<link rel="icon" href="${faviconUri}" type="image/svg+xml" />` : ""}
  <style>${escapeInlineStyle(fullCss)}</style>
</head>
<body class="min-h-screen bg-white text-slate-900 antialiased selection:bg-brand-100 selection:text-brand-900">
  <div id="vitrina-demo-root"></div>
  <script>window.__VITRINA_IMAGES__=${imagesJson};</script>
  <script>${escapeInlineScript(bundleJs)}</script>
</body>
</html>
`;

  fs.writeFileSync(outFile, html, "utf8");
  const sizeMb = (Buffer.byteLength(html, "utf8") / (1024 * 1024)).toFixed(2);
  console.log(
    `Готово: ${outFile} (${sizeMb} МБ, фото: ${Object.keys(imagesMap).length}, без дублирования)`,
  );
}

buildPreviewHtml().catch((err) => {
  console.error("Ошибка генерации Vitrina.html:", err);
  process.exit(1);
});
