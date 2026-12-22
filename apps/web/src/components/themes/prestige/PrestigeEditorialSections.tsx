"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { apiPost } from "@/lib/api";
import { PRESTIGE_STAGE1_DATA } from "./prestigeData";

export function PrestigeOverlayBanner({
  slug,
  variant,
  previewMode = false,
}: {
  slug: string;
  variant: "backpack" | "couple";
  previewMode?: boolean;
}) {
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;
  const isBackpack = variant === "backpack";
  const d = isBackpack ? PRESTIGE_STAGE1_DATA.overlay1 : PRESTIGE_STAGE1_DATA.overlay2;

  return (
    <section className="pr-overlay-banner pr-scheme-4">
      <picture>
        <source media="(max-width: 699px)" srcSet={d.mobile} />
        <img src={d.desktop} alt={d.heading} loading="lazy" />
      </picture>

      <div
        className="pr-overlay-banner__scrim"
        style={{ background: d.overlay }}
      />

      <div
        className={`pr-overlay-banner__content ${
          isBackpack
            ? "pr-overlay-banner__content--bottom-left"
            : "pr-overlay-banner__content--center"
        }`}
      >
        <div
          style={{
            maxWidth: isBackpack ? "680px" : "580px",
            display: "grid",
            gap: "1rem",
            justifyItems: isBackpack ? "start" : "center",
          }}
        >
          <p className="pr-h6">{d.subheading}</p>
          <h2 className="pr-h1">{d.heading}</h2>
          {"body" in d && d.body ? (
            <p style={{ fontSize: "0.9375rem", lineHeight: 1.7, opacity: 0.94 }}>
              {d.body}
            </p>
          ) : null}
          {"buttonLabel" in d && d.buttonLabel ? (
            <div style={{ marginTop: "0.5rem" }}>
              {previewMode ? (
                <span className="pr-btn pr-btn--white">{d.buttonLabel}</span>
              ) : (
                <Link href={catalogHref} className="pr-btn pr-btn--white">
                  {d.buttonLabel}
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function PrestigeRichText({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.richText;
  const aboutHref = `/s/${encodeURIComponent(slug)}/pages/o-nas`;

  return (
    <section className="pr-richtext-sec pr-scheme-1">
      <div className="pr-container pr-container--xs">
        <div className="pr-richtext">
          {d.icon ? (
            <img
              src={d.icon}
              alt="Emblem"
              style={{ width: "44px", height: "auto", display: "block" }}
              loading="lazy"
            />
          ) : null}
          <h2 className="pr-h3">{d.heading}</h2>
          <div style={{ display: "flex", gap: "1.75rem", flexWrap: "wrap", justifyContent: "center" }}>
            {d.links.map((label) =>
              previewMode ? (
                <span key={label} className="pr-link">
                  {label}
                </span>
              ) : (
                <Link key={label} href={aboutHref} className="pr-link">
                  {label}
                </Link>
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeMediaGrid({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const items = PRESTIGE_STAGE1_DATA.mediaGrid;
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  return (
    <section className="pr-section pr-section--flush-top pr-scheme-1">
      <div className="pr-container pr-container--lg">
        <div className="pr-media-grid">
          {items.map((item, idx) => {
            const tileClass =
              idx === 0
                ? "pr-media-grid__tile pr-media-grid__tile--tall pr-media-grid__tile--8x2"
                : "pr-media-grid__tile pr-media-grid__tile--4x1";

            const tileHref =
              idx === 0
                ? `/s/${encodeURIComponent(slug)}/collections/women`
                : idx === 1
                  ? `/s/${encodeURIComponent(slug)}/collections/men`
                  : `/s/${encodeURIComponent(slug)}/collections/accessories`;

            return previewMode ? (
              <div key={item.heading} className={tileClass}>
                <img src={item.image} alt={item.heading} loading="lazy" />
                <div className="pr-media-grid__label">
                  <p className="pr-h2">{item.heading}</p>
                </div>
              </div>
            ) : (
              <Link key={item.heading} href={tileHref} className={tileClass}>
                <img src={item.image} alt={item.heading} loading="lazy" />
                <div className="pr-media-grid__label">
                  <p className="pr-h2">{item.heading}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PrestigeMarquees() {
  return (
    <>
      {PRESTIGE_STAGE1_DATA.marquees.map((mq, idx) => (
        <div
          key={mq.text}
          className={`pr-marquee${mq.direction === "right" ? " pr-marquee--right" : ""}${
            mq.muted ? " pr-marquee--muted" : ""
          }`}
          aria-hidden={idx === 1 ? undefined : undefined}
        >
          <div className="pr-marquee__track">
            {Array.from({ length: 8 }).map((_, rep) => (
              <span key={rep} className="pr-marquee__item">
                <span>{mq.text}</span>
                {mq.image ? (
                  <img
                    src={mq.image}
                    alt=""
                    className="pr-marquee__thumb"
                    loading="lazy"
                  />
                ) : null}
              </span>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

export function PrestigeVideoBanner() {
  const d = PRESTIGE_STAGE1_DATA.videoBanner;
  const [playing, setPlaying] = useState(false);

  return (
    <section className="pr-video-banner">
      {playing ? (
        <video src={d.mp4} autoPlay controls playsInline />
      ) : (
        <>
          <img src={d.poster} alt={d.heading} loading="lazy" />
          <div className="pr-video-banner__scrim" />
          <div className="pr-video-banner__content">
            <p className="pr-h6">{d.subheading}</p>
            <h2 className="pr-h1">{d.heading}</h2>
            <button
              type="button"
              className="pr-play-btn"
              aria-label="Play video"
              onClick={() => setPlaying(true)}
            >
              <Play size={20} fill="currentColor" strokeWidth={1} style={{ marginLeft: "2px" }} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function PrestigeCountdownBanner({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.countdownBanner;
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  return (
    <section className="pr-cd-hero">
      <picture>
        <source media="(max-width: 699px)" srcSet={d.mobile} />
        <img src={d.desktop} alt="Super Sale" loading="lazy" />
      </picture>
      <div className="pr-cd-hero__scrim" />

      <div className="pr-cd-hero__inner">
        <div style={{ display: "grid", gap: "1rem", justifyItems: "start" }}>
          <p className="pr-h6">{d.subheading}</p>
          <h2 className="pr-h1" style={{ whiteSpace: "pre-line" }}>
            {d.heading}
          </h2>
          <p style={{ maxWidth: "460px", opacity: 0.92 }}>{d.body}</p>
          <div style={{ marginTop: "0.35rem" }}>
            {previewMode ? (
              <span className="pr-btn pr-btn--white">{d.buttonLabel}</span>
            ) : (
              <Link href={catalogHref} className="pr-btn pr-btn--white">
                {d.buttonLabel}
              </Link>
            )}
          </div>
        </div>

        <div className="pr-cd-flip-row" aria-label="Super Sale countdown">
          {[
            { num: "00", unit: "Day" },
            { num: "00", unit: "Hours" },
            { num: "00", unit: "Min" },
            { num: "00", unit: "Sec" },
          ].map((item, i) => (
            <React.Fragment key={item.unit}>
              {i > 0 ? (
                <span style={{ fontSize: "1.4rem", paddingBottom: "1.4rem", opacity: 0.7 }}>
                  :
                </span>
              ) : null}
              <div className="pr-cd-flip-box">
                <span className="pr-cd-flip-num">{item.num}</span>
                <span className="pr-cd-flip-unit">{item.unit}</span>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PrestigeMultipleMedia({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.multipleMedia;
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  return (
    <section className="pr-section pr-scheme-1">
      <div className="pr-container pr-container--lg">
        <div className="pr-multi-media">
          <div className="pr-multi-media__photos">
            <img
              src={d.images[0]}
              alt={d.heading}
              className="pr-multi-media__p1"
              loading="lazy"
            />
            <img
              src={d.images[1]}
              alt=""
              className="pr-multi-media__p2"
              loading="lazy"
            />
          </div>

          <div style={{ display: "grid", gap: "1.15rem", justifyItems: "start" }}>
            <p className="pr-h6">{d.subheading}</p>
            <h2 className="pr-h2">{d.heading}</h2>
            <p style={{ color: "rgba(28, 28, 28, 0.78)" }}>{d.body}</p>
            <div style={{ marginTop: "0.35rem" }}>
              {previewMode ? (
                <span className="pr-btn pr-btn--dark">{d.buttonLabel}</span>
              ) : (
                <Link href={catalogHref} className="pr-btn pr-btn--dark">
                  {d.buttonLabel}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeImageWithTextBlock({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.imageWithTextBlock;
  const aboutHref = `/s/${encodeURIComponent(slug)}/pages/o-nas`;

  return (
    <section className="pr-img-block">
      <picture>
        <source media="(max-width: 699px)" srcSet={d.mobile} />
        <img src={d.desktop} alt={d.heading} loading="lazy" />
      </picture>

      <div className="pr-img-block__wrap">
        <div className="pr-img-block__card">
          <h2 className="pr-h2">{d.heading}</h2>
          <p style={{ color: "rgba(28, 28, 28, 0.78)" }}>{d.body}</p>
          {previewMode ? (
            <span className="pr-link">{d.linkLabel}</span>
          ) : (
            <Link href={aboutHref} className="pr-link">
              {d.linkLabel}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

export function PrestigeMultiColumnAbout() {
  const d = PRESTIGE_STAGE1_DATA.multiColAbout;

  return (
    <section className="pr-section pr-section--bordered pr-scheme-1">
      <div className="pr-container">
        <div className="pr-stack">
          <div className="pr-sec-header">
            <p className="pr-h6">{d.subheading}</p>
            <h2 className="pr-h2">{d.heading}</h2>
          </div>

          <div className="pr-multicol-3">
            {d.items.map((item) => (
              <article
                key={item.heading}
                style={{
                  scrollSnapAlign: "start",
                  display: "grid",
                  alignContent: "start",
                  gap: "1.5rem",
                  textAlign: "center",
                }}
              >
                <div style={{ overflow: "hidden", aspectRatio: "4 / 5" }}>
                  <img
                    src={item.image}
                    alt={item.heading}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    loading="lazy"
                  />
                </div>
                <div style={{ display: "grid", gap: "0.75rem" }}>
                  <h3 className="pr-h4">{item.heading}</h3>
                  <p style={{ color: "rgba(28, 28, 28, 0.76)" }}>{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeNewsletterBanner({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.newsletterBanner;
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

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
    <section className="pr-overlay-banner pr-scheme-4">
      <picture>
        <source media="(max-width: 699px)" srcSet={d.mobile} />
        <img src={d.desktop} alt={d.heading} loading="lazy" />
      </picture>
      <div className="pr-overlay-banner__scrim" style={{ background: "rgba(0, 0, 0, 0.34)" }} />

      <div className="pr-overlay-banner__content pr-overlay-banner__content--center">
        <div style={{ maxWidth: "560px", display: "grid", justifyItems: "center", gap: "1rem" }}>
          <p className="pr-h6">{d.subheading}</p>
          <h2 className="pr-h2">{d.heading}</h2>
          <p style={{ opacity: 0.92 }}>{d.body}</p>

          {submitted ? (
            <p className="pr-h6" style={{ marginTop: "0.5rem" }}>
              Thank you for subscribing
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="pr-newsletter-form" style={{ marginTop: "0.5rem" }}>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={d.placeholder}
                className="pr-input"
              />
              <button type="submit" className="pr-btn pr-btn--white">
                {d.buttonLabel}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
