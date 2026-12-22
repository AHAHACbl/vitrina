"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import type { BordersProductItem } from "./bordersData";
import {
  BordersBagIcon,
  BordersCloseIcon,
  BordersStarIcon,
} from "./BordersIcons";

export interface BordersProductCardProps {
  slug: string;
  product: BordersProductItem;
  previewMode?: boolean;
  onQuickAdd?: (handle: string, quantity?: number) => void;
}

export function BordersProductCard({
  slug,
  product,
  previewMode = false,
  onQuickAdd,
}: BordersProductCardProps) {
  const [quickBuyOpen, setQuickBuyOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] ?? "");
  const [selectedColor, setSelectedColor] = useState(
    product.colors[0]?.name ?? "",
  );
  const [qty, setQty] = useState(1);

  const productHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(product.handle)}`;
  const hasVariants = product.sizes.length > 0 || product.colors.length > 0;
  const hasSecondImg =
    Boolean(product.secondaryImage) &&
    product.secondaryImage !== product.primaryImage;

  function handleOpenQuickBuy(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode || product.soldOut) return;
    if (!hasVariants) {
      onQuickAdd?.(product.handle, 1);
      return;
    }
    setQuickBuyOpen(true);
  }

  function handleConfirmAdd(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode || product.soldOut) return;
    onQuickAdd?.(product.handle, qty);
    setQuickBuyOpen(false);
    setQty(1);
  }

  return (
    <article
      className={`bd-product-card${quickBuyOpen ? " is-quick-buy-open" : ""}`}
    >
      <div className="bd-product-card__hover-bg" aria-hidden="true" />

      <div className="bd-product-card__inner">
        {/* Image Frame (5:6 ratio, 16px rounded corners) */}
        <div className="bd-product-card__media">
          {previewMode ? (
            <div className="bd-product-card__img-link">
              <img
                src={product.primaryImage}
                alt={product.title}
                className="bd-product-card__img bd-product-card__img--primary"
                loading="lazy"
              />
              {hasSecondImg ? (
                <img
                  src={product.secondaryImage}
                  alt={product.title}
                  className="bd-product-card__img bd-product-card__img--secondary"
                  loading="lazy"
                />
              ) : null}
            </div>
          ) : (
            <Link
              href={productHref}
              className="bd-product-card__img-link"
              aria-label={product.title}
            >
              <img
                src={product.primaryImage}
                alt={product.title}
                className="bd-product-card__img bd-product-card__img--primary"
                loading="lazy"
              />
              {hasSecondImg ? (
                <img
                  src={product.secondaryImage}
                  alt={product.title}
                  className="bd-product-card__img bd-product-card__img--secondary"
                  loading="lazy"
                />
              ) : null}
            </Link>
          )}

          {/* Top-Left Compact Rating Pill (visible on hover on desktop) */}
          {product.rating ? (
            <span className="bd-product-card__rating" aria-label={`Rated ${product.rating} out of 5`}>
              <BordersStarIcon className="bd-product-card__rating-star" />
              <span>{product.rating}</span>
            </span>
          ) : null}

          {/* Top-Right Badges Stack */}
          {product.badges.length > 0 ? (
            <div className="bd-product-card__badges">
              {product.badges.map((badge) => (
                <span
                  key={badge.label}
                  className={`bd-product-card__badge bd-product-card__badge--${badge.variant}`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
          ) : null}

          {/* Bottom-Center Circular Quick-Buy Bag Trigger */}
          {!product.soldOut ? (
            <div className="bd-product-card__quick-trigger">
              <button
                type="button"
                className="bd-go bd-go--cart"
                title="Add to cart"
                aria-label={`Quick add ${product.title}`}
                onClick={handleOpenQuickBuy}
              >
                <BordersBagIcon />
              </button>
            </div>
          ) : null}
        </div>

        {/* Title & Price */}
        <div className="bd-product-card__meta">
          <h3 className="bd-product-card__title">
            {previewMode ? (
              <span className="bd-italic-hover">{product.title}</span>
            ) : (
              <Link href={productHref} className="bd-italic-hover">
                {product.title}
              </Link>
            )}
          </h3>
          <div className="bd-product-card__price">
            <span className="bd-product-card__price-now">{product.price}</span>
            {product.compareAtPrice ? (
              <del className="bd-product-card__price-was">
                {product.compareAtPrice}
              </del>
            ) : null}
          </div>
        </div>
      </div>

      {/* Inline Quick-Buy Variant Panel (Exact Borders UX) */}
      {quickBuyOpen ? (
        <form
          className="bd-quick-buy"
          onSubmit={handleConfirmAdd}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="bd-quick-buy__close"
            aria-label="Close quick buy"
            onClick={() => setQuickBuyOpen(false)}
          >
            <BordersCloseIcon />
          </button>

          <div className="bd-quick-buy__scroll">
            {product.sizes.length > 0 ? (
              <div className="bd-quick-buy__group">
                <span className="bd-quick-buy__label">Choose size</span>
                <div className="bd-quick-buy__sizes">
                  {product.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`bd-size-pill${selectedSize === sz ? " is-active" : ""}`}
                      onClick={() => setSelectedSize(sz)}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {product.colors.length > 0 ? (
              <div className="bd-quick-buy__group">
                <span className="bd-quick-buy__label">Choose color</span>
                <div className="bd-quick-buy__colors">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      title={c.name}
                      aria-label={c.name}
                      className={`bd-swatch-dot${selectedColor === c.name ? " is-active" : ""}`}
                      onClick={() => setSelectedColor(c.name)}
                    >
                      <span style={{ backgroundColor: c.hex }} />
                    </button>
                  ))}
                </div>
                <span className="bd-quick-buy__color-note">
                  {selectedColor || `${product.colors.length} colors available`}
                </span>
              </div>
            ) : null}
          </div>

          <div className="bd-quick-buy__footer">
            <div className="bd-quick-buy__actions">
              <div className="bd-qty-pill bd-qty-pill--compact">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  <Minus size={13} strokeWidth={2} />
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                >
                  <Plus size={13} strokeWidth={2} />
                </button>
              </div>
              <button
                type="submit"
                className="bd-btn bd-btn--solid bd-btn--medium bd-quick-buy__submit"
              >
                <span className="bd-btn__text">Add · {product.price}</span>
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </article>
  );
}
