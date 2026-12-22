"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { apiPost } from "@/lib/api";
import { BLAZE_STAGE1_DATA } from "./blazeData";
import { BlazeButtonArrow, BlazeSocialIconsRow } from "./blazeIcons";

export function BlazeFooter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [openCol, setOpenCol] = useState<"store" | "info" | null>(null);

  const data = BLAZE_STAGE1_DATA.footer;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  function resolveLink(target: string): string {
    switch (target) {
      case "catalog":
      case "collections":
        return `${baseHref}/catalog`;
      case "blog":
        return `${baseHref}/pages/blog`;
      case "about":
        return `${baseHref}/pages/about`;
      case "contact":
      case "faq":
        return `${baseHref}/pages/faq`;
      default:
        return `${baseHref}/catalog`;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode || !email.trim()) return;
    setSubscribed(true);
    const val = email.trim();
    setEmail("");
    await apiPost(
      `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
      { email: val, consent: true },
      { skipAuthRefresh: true },
    ).catch(() => undefined);
  }

  return (
    <footer className="bz-footer bz-scheme-1">
      <div className="bz-container bz-footer__inner">
        {/* Giant Full-Width Blaze Wordmark */}
        {previewMode ? (
          <div className="bz-footer__hero-logo">
            <img src={data.giantWordmark} alt="Blaze" loading="lazy" />
          </div>
        ) : (
          <Link href={baseHref} className="bz-footer__hero-logo" aria-label="Blaze home">
            <img src={data.giantWordmark} alt="Blaze" loading="lazy" />
          </Link>
        )}

        {/* Top Row: Sunny Yellow Creamy Club Newsletter + Store & Info Menus */}
        <div className="bz-footer__top">
          <div className="bz-footer__newsletter bz-scheme-5">
            <h2 className="bz-h3">{data.newsletterHeading}</h2>
            <p className="bz-body-base" style={{ maxWidth: "480px" }}>
              {data.newsletterSub}
            </p>

            {subscribed ? (
              <p
                className="bz-h5"
                style={{
                  background: "#fbf6e3",
                  padding: "16px 24px",
                  borderRadius: "12px",
                  width: "100%",
                }}
              >
                Welcome to the Creamy Club!
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="bz-footer__form">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your Email"
                  aria-label="Email"
                  className="bz-input"
                  style={{ flex: 1 }}
                />
                <button type="submit" className="bz-btn bz-btn--primary">
                  <span>Subscribe</span>
                  <BlazeButtonArrow />
                </button>
              </form>
            )}
          </div>

          <div className="bz-footer__menus">
            {/* Store Column */}
            <div className="bz-footer__nav-col">
              <button
                type="button"
                className="bz-footer__nav-heading"
                aria-expanded={openCol === "store"}
                onClick={() => setOpenCol(openCol === "store" ? null : "store")}
              >
                <span className="bz-h5">Store</span>
                <ChevronDown
                  size={20}
                  style={{
                    transform: openCol === "store" ? "rotate(180deg)" : "none",
                    transition: "transform 0.2s ease",
                  }}
                />
              </button>
              <nav
                aria-label="Store"
                className={openCol === "store" ? "" : "bz-footer-mobile-hidden"}
              >
                <ul className="bz-footer__nav-list">
                  {data.storeLinks.map((item) => (
                    <li key={item.label}>
                      {previewMode ? (
                        <span className="bz-footer__nav-link">{item.label}</span>
                      ) : (
                        <Link
                          href={resolveLink(item.target)}
                          className="bz-footer__nav-link"
                        >
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            {/* Information Column */}
            <div className="bz-footer__nav-col">
              <button
                type="button"
                className="bz-footer__nav-heading"
                aria-expanded={openCol === "info"}
                onClick={() => setOpenCol(openCol === "info" ? null : "info")}
              >
                <span className="bz-h5">Information</span>
                <ChevronDown
                  size={20}
                  style={{
                    transform: openCol === "info" ? "rotate(180deg)" : "none",
                    transition: "transform 0.2s ease",
                  }}
                />
              </button>
              <nav
                aria-label="Information"
                className={openCol === "info" ? "" : "bz-footer-mobile-hidden"}
              >
                <ul className="bz-footer__nav-list">
                  {data.infoLinks.map((item) => (
                    <li key={item.label}>
                      {previewMode ? (
                        <span className="bz-footer__nav-link">{item.label}</span>
                      ) : (
                        <Link
                          href={resolveLink(item.target)}
                          className="bz-footer__nav-link"
                        >
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </div>

        {/* Bottom Legal, Socials & Payment Badges */}
        <div className="bz-footer__bottom">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "18px 28px" }}>
            <BlazeSocialIconsRow size={24} />
            <p className="bz-body-xs bz-subdued">
              © 2026 Blaze. Crafted for Joyful Scooping.
            </p>
          </div>

          <div className="bz-footer__payments" aria-label="Accepted payment methods">
            {[
              { label: "VISA", bg: "#1434CB", fg: "#ffffff" },
              { label: "MC", bg: "#1c1c1c", fg: "#ff9f1c" },
              { label: "AMEX", bg: "#0071CE", fg: "#ffffff" },
              { label: "PayPal", bg: "#ffffff", fg: "#003087" },
              { label: "Diners", bg: "#ffffff", fg: "#3086C8" },
              { label: "Discover", bg: "#ffffff", fg: "#F48120" },
            ].map((pm) => (
              <span
                key={pm.label}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: "46px",
                  height: "30px",
                  padding: "0 8px",
                  borderRadius: "6px",
                  backgroundColor: pm.bg,
                  color: pm.fg,
                  border: "1px solid rgba(13, 63, 72, 0.14)",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.02em",
                }}
              >
                {pm.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
