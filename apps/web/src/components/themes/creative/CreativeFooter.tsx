"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { apiPost } from "@/lib/api";
import { CREATIVE_STAGE1_DATA } from "./creativeData";

/* ==========================================================================
   12. FOOTER NEWSLETTER ("Join our newsletter for 10% off")
   ========================================================================== */
export function CreativeNewsletter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const nl = CREATIVE_STAGE1_DATA.newsletter;
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const faqHref = `/s/${encodeURIComponent(slug)}/pages/faq`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode || !email.trim()) return;
    setSubmitted(true);
    setEmail("");
    await apiPost(
      `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
      { email: email.trim(), consent: true },
      { skipAuthRefresh: true },
    ).catch(() => undefined);
  }

  return (
    <section className="cr-newsletter" aria-label="Newsletter signup">
      <div className="cr-container">
        <div className="cr-newsletter__inner">
          <div>
            <h2 className="cr-newsletter__title">{nl.heading}</h2>
            <p className="cr-newsletter__desc">
              {nl.descriptionPrefix}
              {previewMode ? (
                <span>{nl.termsLabel}</span>
              ) : (
                <Link href={faqHref}>{nl.termsLabel}</Link>
              )}
            </p>
          </div>

          <div>
            {submitted ? (
              <p style={{ fontSize: "14px", fontWeight: 500, color: "#212121" }}>
                Thank you for subscribing — your 10% welcome code is on its way.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="cr-newsletter__form">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={nl.placeholder}
                  aria-label="Email address"
                  className="cr-input"
                />
                <button
                  type="submit"
                  className="cr-btn cr-btn--primary cr-btn--full"
                >
                  {nl.buttonLabel}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   13. MULTI-COLUMN CHALK WHITE FOOTER
   ========================================================================== */
export function CreativeFooter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const f = CREATIVE_STAGE1_DATA.footer;
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const resolveHref = (p: string) =>
    p.startsWith("/") ? `${baseHref}${p}` : `${baseHref}/catalog`;

  return (
    <footer className="cr-footer" role="contentinfo">
      <div className="cr-container">
        <div className="cr-footer__top">
          <div className="cr-footer__grid">
            {/* Col 1: Browse */}
            <div>
              <h3 className="cr-footer__col-title">Browse</h3>
              <ul className="cr-footer__links">
                {f.browse.map((item) => (
                  <li key={item.label}>
                    {previewMode ? (
                      <span className="cr-footer__link">{item.label}</span>
                    ) : (
                      <Link
                        href={resolveHref(item.href)}
                        className="cr-footer__link"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 2: Help */}
            <div>
              <h3 className="cr-footer__col-title">Help</h3>
              <ul className="cr-footer__links">
                {f.help.map((item) => (
                  <li key={item.label}>
                    {previewMode ? (
                      <span className="cr-footer__link">{item.label}</span>
                    ) : (
                      <Link
                        href={resolveHref(item.href)}
                        className="cr-footer__link"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 3: About this store */}
            <div>
              <h3 className="cr-footer__col-title">{f.aboutHeading}</h3>
              <p className="cr-footer__text">
                {f.aboutTextPrefix}
                {previewMode ? (
                  <span>{f.aboutLinkLabel}</span>
                ) : (
                  <Link href={`${baseHref}/pages/o-nas`}>{f.aboutLinkLabel}</Link>
                )}
              </p>
            </div>

            {/* Col 4: Contact & Socials */}
            <div>
              <h3 className="cr-footer__col-title">{f.contactHeading}</h3>
              <p className="cr-footer__text">
                <a href={`mailto:${f.contactEmail}`}>{f.contactEmail}</a>
              </p>
              <div className="cr-footer__socials">
                <a
                  href="https://www.tiktok.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok"
                  className="cr-footer__social-btn"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                  </svg>
                </a>
                <a
                  href="https://www.youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  className="cr-footer__social-btn"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.75 15.57V8.43L15.82 12l-6.07 3.57z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="cr-footer__bottom">
        <div className="cr-container">
          <div className="cr-footer__bottom-inner">
            <div className="cr-footer__bottom-left">
              <button type="button" className="cr-footer__locale-btn">
                <span>{f.localeLabel}</span>
                <ChevronDown size={12} strokeWidth={1.5} />
              </button>

              <button type="button" className="cr-footer__locale-btn">
                <span>{f.languageLabel}</span>
                <ChevronDown size={12} strokeWidth={1.5} />
              </button>

              <div className="cr-footer__payments" aria-label="Accepted payment methods">
                {["VISA", "Mastercard", "AMEX", "Apple Pay", "Shop Pay", "PayPal"].map(
                  (pay) => (
                    <span key={pay} className="cr-footer__pay-pill">
                      {pay}
                    </span>
                  ),
                )}
              </div>
            </div>

            <p className="cr-footer__copy">{f.copyright}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
