"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FileText, Loader2 } from "lucide-react";
import { formatDateRu } from "@vitrina/shared";
import { ApiError, apiGet } from "@/lib/api";
import { PrestigeInfoPageView } from "@/components/themes/prestige/PrestigeSubpages";
import { CamelliaInfoPageView } from "@/components/themes/camellia";
import { CreativeInfoPageView } from "@/components/themes/creative";
import { BordersInfoPageView } from "@/components/themes/borders";
import { BassInfoPageView } from "@/components/themes/bass";
import { BlazeInfoPageView } from "@/components/themes/blaze";
import {
  resolveFontFamily,
  useStorefront,
  type StorefrontPageFull,
} from "@/components/storefront/types";

interface StorePageApiResponse {
  page: StorefrontPageFull;
}

/** Renders inline **bold** segments safely without dangerouslySetInnerHTML. */
function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function MarkdownBlocks({
  markdown,
  headingFont,
  textColor,
  mutedColor,
  borderColor,
}: {
  markdown: string;
  headingFont: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
}) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="pt-4 text-lg font-bold"
          style={{ fontFamily: headingFont, color: textColor }}
        >
          {renderInlineMarkdown(trimmed.slice(4))}
        </h3>,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="pt-5 pb-1.5 text-xl sm:text-2xl font-bold border-b"
          style={{
            fontFamily: headingFont,
            color: textColor,
            borderColor,
          }}
        >
          {renderInlineMarkdown(trimmed.slice(3))}
        </h2>,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h1
          key={`h1-${i}`}
          className="text-3xl sm:text-4xl font-bold tracking-tight"
          style={{ fontFamily: headingFont, color: textColor }}
        >
          {renderInlineMarkdown(trimmed.slice(2))}
        </h1>,
      );
      i += 1;
      continue;
    }

    // Bullet list
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length) {
        const cur = (lines[i] ?? "").trim();
        if (cur.startsWith("- ") || cur.startsWith("* ")) {
          items.push(cur.slice(2));
          i += 1;
        } else {
          break;
        }
      }
      blocks.push(
        <ul
          key={`ul-${start}`}
          className="list-disc pl-6 space-y-2 text-sm sm:text-base leading-relaxed"
          style={{ color: mutedColor }}
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length) {
        const cur = (lines[i] ?? "").trim();
        const match = cur.match(/^\d+\.\s+(.*)$/);
        if (match && match[1] !== undefined) {
          items.push(match[1]);
          i += 1;
        } else {
          break;
        }
      }
      blocks.push(
        <ol
          key={`ol-${start}`}
          className="list-decimal pl-6 space-y-2 text-sm sm:text-base leading-relaxed"
          style={{ color: mutedColor }}
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph (join consecutive text lines)
    const paraLines: string[] = [];
    const start = i;
    while (i < lines.length) {
      const cur = (lines[i] ?? "").trim();
      if (
        !cur ||
        cur.startsWith("#") ||
        cur.startsWith("- ") ||
        cur.startsWith("* ") ||
        /^\d+\.\s+/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    blocks.push(
      <p
        key={`p-${start}`}
        className="text-sm sm:text-base leading-relaxed"
        style={{ color: mutedColor }}
      >
        {renderInlineMarkdown(paraLines.join(" "))}
      </p>,
    );
  }

  return <div className="space-y-4">{blocks}</div>;
}

export default function StorefrontStaticPage() {
  const params = useParams<{ pageSlug: string }>();
  const pageSlug = typeof params?.pageSlug === "string" ? params.pageSlug : "";
  const { slug, data } = useStorefront();

  switch (data.theme.config.themeCode) {
    case "prestige":
      return <PrestigeInfoPageView slug={slug} pageSlug={pageSlug} />;
    case "botanika":
      return <CamelliaInfoPageView slug={slug} pageSlug={pageSlug} />;
    case "sever":
      return <CreativeInfoPageView slug={slug} pageSlug={pageSlug} />;
    case "borders":
      return <BordersInfoPageView slug={slug} pageSlug={pageSlug} />;
    case "techno":
      return <BassInfoPageView slug={slug} pageSlug={pageSlug} />;
    case "urban":
      return (
        <Suspense fallback={null}>
          <BlazeInfoPageView slug={slug} pageSlug={pageSlug} />
        </Suspense>
      );
    default:
      return <GenericStorefrontStaticPage />;
  }
}

function GenericStorefrontStaticPage() {
  const params = useParams<{ pageSlug: string }>();
  const pageSlug = typeof params?.pageSlug === "string" ? params.pageSlug : "";
  const { slug, data, tokens } = useStorefront();

  const [page, setPage] = useState<StorefrontPageFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pageSlug) return;
    let cancelled = false;
    async function loadPage() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiGet<StorePageApiResponse>(
          `/api/storefront/${encodeURIComponent(slug)}/pages/${encodeURIComponent(pageSlug)}`,
          { skipAuthRefresh: true },
        );
        if (!cancelled) setPage(res.page);
      } catch (err) {
        // Friendly alias fallback for default "about" -> "o-nas"
        if (pageSlug === "about") {
          try {
            const fallbackRes = await apiGet<StorePageApiResponse>(
              `/api/storefront/${encodeURIComponent(slug)}/pages/o-nas`,
              { skipAuthRefresh: true },
            );
            if (!cancelled) {
              setPage(fallbackRes.page);
              return;
            }
          } catch {
            // Fall through to error
          }
        }
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Страница не найдена.",
          );
          setPage(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPage();
    return () => {
      cancelled = true;
    };
  }, [slug, pageSlug]);

  const headingFont = resolveFontFamily(tokens.fontHeading);

  return (
    <main className="flex-1 py-8 sm:py-14">
      <div
        className="mx-auto px-4 sm:px-6 space-y-6"
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        <nav
          className="flex items-center gap-2 text-xs"
          style={{ color: tokens.colorMuted }}
        >
          <Link href={`/s/${encodeURIComponent(slug)}`} className="hover:underline">
            Главная
          </Link>
          <span>/</span>
          <span style={{ color: tokens.colorText }}>
            {page?.title ?? pageSlug}
          </span>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Sidebar Static Pages List */}
          {data.pages.length > 0 ? (
            <aside className="lg:col-span-3 order-2 lg:order-1">
              <div
                className="p-4 space-y-2"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <p
                  className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: tokens.colorMuted }}
                >
                  Разделы информации
                </p>
                <div className="flex flex-col gap-1">
                  {data.pages.map((p) => {
                    const active = p.slug === (page?.slug ?? pageSlug);
                    return (
                      <Link
                        key={p.id}
                        href={`/s/${encodeURIComponent(slug)}/pages/${encodeURIComponent(p.slug)}`}
                        className="px-3 py-2 text-xs sm:text-sm font-medium transition-colors"
                        style={{
                          backgroundColor: active
                            ? `${tokens.colorPrimary}1A`
                            : "transparent",
                          color: active ? tokens.colorPrimary : tokens.colorText,
                          fontWeight: active ? 700 : 500,
                          borderRadius: tokens.radiusButton,
                        }}
                      >
                        {p.title}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </aside>
          ) : null}

          {/* Page Article Body */}
          <div
            className={
              data.pages.length > 0
                ? "lg:col-span-9 order-1 lg:order-2"
                : "lg:col-span-12"
            }
          >
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2
                  className="h-7 w-7 animate-spin"
                  style={{ color: tokens.colorPrimary }}
                />
              </div>
            ) : error || !page ? (
              <div
                className="p-10 text-center space-y-4"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <FileText className="mx-auto h-10 w-10 opacity-30" />
                <h1 className="text-xl font-bold">Страница не найдена</h1>
                <p className="text-sm" style={{ color: tokens.colorMuted }}>
                  {error || "Запрошенная страница отсутствует или скрыта."}
                </p>
                <Link
                  href={`/s/${encodeURIComponent(slug)}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: tokens.colorPrimaryText,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />
                  На главную
                </Link>
              </div>
            ) : (
              <article
                className="p-6 sm:p-10 space-y-6"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                {!page.bodyMarkdown.trim().startsWith("# ") ? (
                  <h1
                    className="text-3xl sm:text-4xl font-bold tracking-tight"
                    style={{ fontFamily: headingFont }}
                  >
                    {page.title}
                  </h1>
                ) : null}

                <MarkdownBlocks
                  markdown={page.bodyMarkdown}
                  headingFont={headingFont}
                  textColor={tokens.colorText}
                  mutedColor={tokens.colorMuted}
                  borderColor={tokens.colorBorder}
                />

                <p
                  className="pt-6 text-xs"
                  style={{
                    borderTop: `1px solid ${tokens.colorBorder}`,
                    color: tokens.colorMuted,
                  }}
                >
                  Обновлено: {formatDateRu(page.updatedAt)}
                </p>
              </article>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
