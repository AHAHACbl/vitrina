"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, ChevronDown } from "lucide-react";
import { apiPost } from "@/lib/api";
import { BASS_STAGE1_DATA } from "./bassData";

export function BassFooter({
  slug,
  previewMode = false,
  tuckedUnderMain = false,
}: {
  slug: string;
  previewMode?: boolean;
  tuckedUnderMain?: boolean;
}) {
  const data = BASS_STAGE1_DATA.footer;
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [country, setCountry] = useState<string>(data.countries[0]);

  const baseHref = `/s/${encodeURIComponent(slug)}`;

  function hrefForPage(page: string): string {
    if (page === "search") return `${baseHref}/catalog`;
    return `${baseHref}/pages/${encodeURIComponent(page)}`;
  }

  async function handleNewsletter(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode || !email.trim()) return;
    setSubscribed(true);
    const submitted = email.trim();
    setEmail("");
    await apiPost(
      `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
      { email: submitted, consent: true },
      { skipAuthRefresh: true },
    ).catch(() => undefined);
  }

  return (
    <div
      className="bs-footer-shell"
      style={tuckedUnderMain ? undefined : { marginTop: 0 }}
    >
      {/* 22. Main Dark Charcoal Footer */}
      <footer
        className="bs-footer bs-scheme-footer"
        style={tuckedUnderMain ? undefined : { paddingTop: "56px" }}
      >
        <div className="bs-container">
          <div className="bs-footer__top">
            {/* Menus: HELP & COMPANY */}
            <div className="bs-footer__menus">
              <nav className="bs-footer__col" aria-label="HELP">
                <h2 className="bs-type-caption bs-footer__col-title">HELP</h2>
                <ul className="bs-footer__links">
                  {data.helpLinks.map((item) => (
                    <li key={item.label}>
                      {previewMode ? (
                        <span className="bs-footer__link">{item.label}</span>
                      ) : (
                        <Link href={hrefForPage(item.page)} className="bs-footer__link">
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>

              <nav className="bs-footer__col" aria-label="COMPANY">
                <h2 className="bs-type-caption bs-footer__col-title">COMPANY</h2>
                <ul className="bs-footer__links">
                  {data.companyLinks.map((item) => (
                    <li key={item.label}>
                      {previewMode ? (
                        <span className="bs-footer__link">{item.label}</span>
                      ) : (
                        <Link href={hrefForPage(item.page)} className="bs-footer__link">
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            {/* Newsletter */}
            <section className="bs-footer__newsletter" aria-label="Newsletter">
              <h2 className="bs-type-section-heading" style={{ fontSize: "clamp(22px, 2.2vw, 32px)" }}>
                {data.newsletterHeading}
              </h2>
              <p className="bs-type-body" style={{ color: "rgba(255, 255, 255, 0.76)" }}>
                {data.newsletterText}
              </p>

              {subscribed ? (
                <p className="bs-type-caption" style={{ color: "#ff5a1f", paddingBlock: "10px" }}>
                  You&apos;re on the list — welcome to Bass.
                </p>
              ) : (
                <form onSubmit={handleNewsletter} className="bs-footer__nl-form">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email *"
                    aria-label="Email address"
                    className="bs-footer__nl-input"
                  />
                  <button
                    type="submit"
                    className="bs-footer__nl-submit"
                    aria-label="Subscribe"
                  >
                    <ArrowRight size={18} strokeWidth={1.6} />
                  </button>
                </form>
              )}
            </section>

            {/* Social Icons */}
            <div className="bs-footer__socials" aria-label="Social media">
              <a href="#top" className="bs-footer__social" aria-label="Facebook" onClick={(e) => e.preventDefault()}>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M12 3h-2a3 3 0 00-3 3v2H5v3h2v6h3v-6h2l1-3h-3V6a1 1 0 011-1h2V3z" />
                </svg>
              </a>
              <a href="#top" className="bs-footer__social" aria-label="Instagram" onClick={(e) => e.preventDefault()}>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="3" y="3" width="14" height="14" rx="4" />
                  <circle cx="10" cy="10" r="3" />
                  <circle cx="14.5" cy="5.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a href="#top" className="bs-footer__social" aria-label="YouTube" onClick={(e) => e.preventDefault()}>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M17.5 6s-.2-1.4-.8-2c-.8-.8-1.7-.8-2-.9C12.8 3 10 3 10 3s-2.8 0-4.7.1c-.4.1-1.3.1-2 .9-.6.6-.8 2-.8 2S2.3 7.6 2.3 9.3v1.5c0 1.6.2 3.3.2 3.3s.2 1.4.8 2c.7.8 1.7.7 2.2.8C6.7 17 10 17 10 17s2.8 0 4.7-.1c.4-.1 1.3-.1 2-.9.6-.6.8-2 .8-2s.2-1.6.2-3.3V9.3C17.7 7.6 17.5 6 17.5 6zM8.3 12.5v-5l5.3 2.5-5.3 2.5z" />
                </svg>
              </a>
              <a href="#top" className="bs-footer__social" aria-label="TikTok" onClick={(e) => e.preventDefault()}>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M16.5 7.5A4.5 4.5 0 0112 3v1.5a3 3 0 003 3V9a6 6 0 01-3-.8v4.3a4.2 4.2 0 11-4.2-4.2h.7V9.9h-.7a2.6 2.6 0 100 5.2 2.6 2.6 0 002.6-2.6V3H12a4.5 4.5 0 004.5 4.5v-1z" />
                </svg>
              </a>
              <a href="#top" className="bs-footer__social" aria-label="X" onClick={(e) => e.preventDefault()}>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M12.1 8.6L18 2h-1.4l-5.1 5.7L7.4 2H2.7l6.2 8.7L2.7 18h1.4l5.5-6.3 4.4 6.3h4.7l-6.6-9.4zm-2 2.3-.6-.9-5-6.9h2.2l4 5.6.6.9 5.3 7.4h-2.2l-4.3-6.1z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Oversized BASS Display Wordmark */}
          <div className="bs-footer__wordmark-wrap" aria-hidden="true">
            <span className="bs-footer__wordmark">{data.wordmark}</span>
          </div>
        </div>
      </footer>

      {/* 23. Footer Bottom Utility Panel */}
      <div className="bs-footer-bottom">
        <div className="bs-container">
          <div className="bs-footer-bottom__row">
            <div className="bs-footer-bottom__loc">
              <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                <select
                  className="vitrina-select bs-footer-bottom__select"
                  aria-label="Country/region"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                >
                  {data.countries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  style={{ position: "absolute", right: "10px", pointerEvents: "none", color: "#a3a3a3" }}
                />
              </div>
            </div>

            <div className="bs-footer-bottom__payments" aria-label="Accepted payment methods">
              {data.payments.map((p) => (
                <span key={p} className="bs-payment-pill">
                  {p}
                </span>
              ))}
            </div>

            <div className="bs-footer-bottom__legal">
              <span>{data.copyright}</span>
              {previewMode ? (
                <>
                  <span>Privacy policy</span>
                  <span>Cookie preferences</span>
                </>
              ) : (
                <>
                  <Link href={hrefForPage("shipping-returns")}>Privacy policy</Link>
                  <Link href={hrefForPage("warranty")}>Cookie preferences</Link>
                </>
              )}
              <button
                type="button"
                className="bs-arrow-btn"
                aria-label="Back to top"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                style={{ width: "30px", height: "30px" }}
              >
                <ArrowUp size={13} strokeWidth={1.8} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
