"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, Lock, MessageCircle, Package, RotateCcw } from "lucide-react";
import { apiPost } from "@/lib/api";
import { PRESTIGE_STAGE1_DATA } from "./prestigeData";

export function PrestigeSocialAndIcons({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const social = PRESTIGE_STAGE1_DATA.socialGrid;
  const icons = PRESTIGE_STAGE1_DATA.textWithIcons;
  const [iconIdx, setIconIdx] = useState(0);
  const activeIcon = icons[iconIdx] ?? icons[0];
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  function renderIcon(kind: string) {
    switch (kind) {
      case "box":
        return <Package size={24} strokeWidth={1.15} />;
      case "return":
        return <RotateCcw size={24} strokeWidth={1.15} />;
      case "support":
        return <MessageCircle size={24} strokeWidth={1.15} />;
      default:
        return <Lock size={24} strokeWidth={1.15} />;
    }
  }

  return (
    <>
      {/* 25. @leoetviolette 5-column Social Photo Strip */}
      <section className="pr-section pr-scheme-1">
        <div className="pr-container">
          <div className="pr-stack">
            <div className="pr-sec-header">
              <p className="pr-h6">{social.subheading}</p>
              <h2 className="pr-h2">{social.heading}</h2>
            </div>

            <div className="pr-social-5">
              {social.images.map((src, idx) =>
                previewMode ? (
                  <div
                    key={src}
                    style={{ aspectRatio: "1 / 1", overflow: "hidden", scrollSnapAlign: "start" }}
                  >
                    <img
                      src={src}
                      alt={`Community ${idx + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <Link
                    key={src}
                    href={catalogHref}
                    style={{ aspectRatio: "1 / 1", overflow: "hidden", scrollSnapAlign: "start", display: "block" }}
                  >
                    <img
                      src={src}
                      alt={`Community ${idx + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      loading="lazy"
                    />
                  </Link>
                ),
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 26. 4-Column Desktop / 1-Slide Mobile Text With Icons Value Props */}
      <section className="pr-icons-sec pr-section--bordered pr-scheme-1">
        <div className="pr-container pr-container--lg">
          <div className="pr-icons-desktop">
            {icons.map((item) => (
              <div
                key={item.title}
                style={{ display: "grid", justifyItems: "center", alignContent: "start", gap: "0.75rem" }}
              >
                {renderIcon(item.icon)}
                <p className="pr-h6">{item.title}</p>
                <p style={{ fontSize: "0.8125rem", color: "rgba(28, 28, 28, 0.7)" }}>
                  {item.body}
                </p>
              </div>
            ))}
          </div>

          <div className="pr-icons-mobile">
            {renderIcon(activeIcon.icon)}
            <p className="pr-h6">{activeIcon.title}</p>
            <p style={{ fontSize: "0.8125rem", color: "rgba(28, 28, 28, 0.7)" }}>
              {activeIcon.body}
            </p>
            <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.25rem" }}>
              {icons.map((it, idx) => (
                <button
                  key={it.title}
                  type="button"
                  aria-label={`View guarantee ${idx + 1}`}
                  onClick={() => setIconIdx(idx)}
                  style={{
                    width: "7px",
                    height: "7px",
                    borderRadius: "999px",
                    border: "1px solid #1c1c1c",
                    padding: 0,
                    cursor: "pointer",
                    background: idx === iconIdx ? "#1c1c1c" : "transparent",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export function PrestigeFooter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;
  const aboutHref = `/s/${encodeURIComponent(slug)}/pages/o-nas`;
  const shippingHref = `/s/${encodeURIComponent(slug)}/pages/dostavka-i-oplata`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode || !email.trim()) return;
    setDone(true);
    setEmail("");
    await apiPost(
      `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
      { email: email.trim(), consent: true },
      { skipAuthRefresh: true },
    ).catch(() => undefined);
  }

  return (
    <footer className="pr-footer">
      <div className="pr-container">
        <div className="pr-footer__grid">
          {/* Col 1: Newsletter */}
          <div style={{ display: "grid", alignContent: "start", gap: "1rem" }}>
            <p className="pr-h6">Newsletter</p>
            <p style={{ color: "rgba(28, 28, 28, 0.72)", fontSize: "0.875rem" }}>
              Subscribe to receive updates, access to exclusive deals, and more.
            </p>
            {done ? (
              <p className="pr-h6">Thank you for subscribing</p>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.85rem", maxWidth: "320px" }}>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail"
                  className="pr-input pr-input--light"
                />
                <div>
                  <button type="submit" className="pr-btn pr-btn--dark">
                    Subscribe
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Col 2: Shop */}
          <div style={{ display: "grid", alignContent: "start", gap: "0.85rem" }}>
            <p className="pr-h6">Shop</p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.5rem" }}>
              {[
                { label: "Women", href: `/s/${encodeURIComponent(slug)}/collections/women` },
                { label: "Men", href: `/s/${encodeURIComponent(slug)}/collections/men` },
                { label: "Small Leather Goods", href: `/s/${encodeURIComponent(slug)}/collections/accessories` },
                { label: "Collaboration", href: catalogHref },
              ].map((item) => (
                <li key={item.label}>
                  {previewMode ? (
                    <span style={{ color: "rgba(28, 28, 28, 0.72)" }}>{item.label}</span>
                  ) : (
                    <Link
                      href={item.href}
                      style={{ color: "rgba(28, 28, 28, 0.72)", textDecoration: "none" }}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Information */}
          <div style={{ display: "grid", alignContent: "start", gap: "0.85rem" }}>
            <p className="pr-h6">Information</p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.5rem" }}>
              {[
                { label: "Theme Features", href: aboutHref },
                { label: "About us", href: aboutHref },
                { label: "Contact us", href: shippingHref },
                { label: "FAQ", href: shippingHref },
                { label: "Maintenance Tips", href: aboutHref },
              ].map((item) => (
                <li key={item.label}>
                  {previewMode ? (
                    <span style={{ color: "rgba(28, 28, 28, 0.72)" }}>{item.label}</span>
                  ) : (
                    <Link
                      href={item.href}
                      style={{ color: "rgba(28, 28, 28, 0.72)", textDecoration: "none" }}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: About the shop */}
          <div style={{ display: "grid", alignContent: "start", gap: "0.85rem" }}>
            <p className="pr-h6">About the shop</p>
            <p style={{ color: "rgba(28, 28, 28, 0.72)", fontSize: "0.875rem" }}>
              The story of Leo and Violette, it&apos;s ours. We are Léo Dominguez &amp; Violette
              Polchi. Two Parisian lovers sharing our lives for more than 8 years. Since the early
              days of our meeting, we always had the dream to develop a project together. Here it
              is!
            </p>
          </div>
        </div>

        <div className="pr-footer__bottom">
          <button
            type="button"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              background: "transparent",
              border: "none",
              color: "#1c1c1c",
              fontSize: "0.75rem",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            <span>United States (USD $)</span>
            <ChevronDown size={13} />
          </button>

          <p>© 2026 - Prestige - Allure</p>

          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            {["VISA", "MC", "AMEX", "PayPal", "Apple Pay"].map((badge) => (
              <span
                key={badge}
                style={{
                  border: "1px solid #e2e2e2",
                  borderRadius: "3px",
                  padding: "0.15rem 0.45rem",
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  color: "#4a4a4a",
                  letterSpacing: "0.04em",
                }}
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
