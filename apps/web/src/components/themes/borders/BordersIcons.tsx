"use client";

import React from "react";

/* Signature Borders bold geometric arrow (left-pointing default; rotated 180deg for right) */
export function BordersArrowIcon({
  direction = "right",
  className,
}: {
  direction?: "left" | "right";
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 26 20"
      className={className}
      style={direction === "right" ? { transform: "scale(-1)" } : undefined}
      aria-hidden="true"
    >
      <path fill="currentColor" d="M26 11H2V9h24v2Z" />
      <path
        fill="currentColor"
        d="M9.9 19.9 0 10l1.414-1.414 9.9 9.9L9.9 19.898Z"
      />
      <path
        fill="currentColor"
        d="m11.314 1.515-9.9 9.9L0 10 9.9.1l1.414 1.415Z"
      />
    </svg>
  );
}

export function BordersChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg
      fill="none"
      height="9"
      viewBox="0 0 13 9"
      width="13"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g fill="currentColor">
        <path d="m12.6885 1.98144-6.33207 6.33212-1.41422-1.41422 6.33209-6.33211z" />
        <path d="m1.41406.542969 6.35659 6.356591-1.41421 1.41421-6.35659116-6.35659z" />
      </g>
    </svg>
  );
}

export function BordersSearchIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 22 22"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="9" stroke="currentColor" strokeWidth="2" />
      <rect
        x="15.2188"
        y="16.9062"
        width="1.98612"
        height="6.65426"
        transform="rotate(-45 15.2188 16.9062)"
        fill="currentColor"
      />
    </svg>
  );
}

export function BordersBagIcon({ className }: { className?: string }) {
  return (
    <svg
      fill="none"
      viewBox="0 0 22 26"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="m6.57058 6.64336h-2.07139c-1.46959 0-2.68364 1.14627-2.76689 2.61237l-.72776 12.81817c-.090188 1.5886 1.17462 2.9261 2.76689 2.9261h14.45717c1.5922 0 2.857-1.3375 2.7669-2.9261l-.7278-12.81817c-.0833-1.46611-1.2973-2.61237-2.7669-2.61237h-2.0714m-8.85882 0h8.85882m-8.85882 0v-1.95105c0-2.03921 1.65436-3.69231 3.69512-3.69231h1.4686c2.0407 0 3.6951 1.6531 3.6951 3.69231v1.95105"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    </svg>
  );
}

export function BordersBurgerIcon({ className }: { className?: string }) {
  return (
    <svg
      fill="none"
      viewBox="0 0 18 14"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g fill="currentColor">
        <path d="m0 0h18v2h-18z" />
        <path d="m0 6h18v2h-18z" />
        <path d="m0 12h18v2h-18z" />
      </g>
    </svg>
  );
}

export function BordersCloseIcon({ className }: { className?: string }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 21 21"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="5.90405"
        y="5.19678"
        width="14"
        height="1.2"
        transform="rotate(45 5.90405 5.19678)"
        fill="currentColor"
      />
      <rect
        x="15.8035"
        y="5.90381"
        width="14"
        height="1.2"
        transform="rotate(135 15.8035 5.90381)"
        fill="currentColor"
      />
    </svg>
  );
}

export function BordersStarIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 18 17"
      className={className}
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        d="m9 0 2.02 6.219h6.54l-5.29 3.843 2.02 6.22L9 12.437 3.71 16.28l2.02-6.219L.44 6.22h6.54L9 0Z"
      />
    </svg>
  );
}

export function BordersUsFlagIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      className={className}
      aria-hidden="true"
      style={{ borderRadius: "9999px", display: "block" }}
    >
      <clipPath id="bdUsFlagClip">
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath="url(#bdUsFlagClip)">
        <rect width="24" height="24" fill="#ffffff" />
        <rect y="0" width="24" height="2.4" fill="#b22234" />
        <rect y="4.8" width="24" height="2.4" fill="#b22234" />
        <rect y="9.6" width="24" height="2.4" fill="#b22234" />
        <rect y="14.4" width="24" height="2.4" fill="#b22234" />
        <rect y="19.2" width="24" height="2.4" fill="#b22234" />
        <rect width="12.5" height="12" fill="#3c3b6e" />
      </g>
    </svg>
  );
}

/* Exact 64px stroke value-prop icons extracted from Section 19 */
export function BordersValuePropIcon({
  kind,
}: {
  kind: "star" | "globe" | "shield" | "tag";
}) {
  if (kind === "star") {
    return (
      <svg viewBox="0 0 64 64" width="64" height="64" fill="none" aria-hidden="true">
        <path
          d="m32 48-17 10 4-19-14-13 19-2 8-18 8 18 19 2-14 13 4 19z"
          stroke="currentColor"
          strokeWidth="2"
          strokeMiterlimit="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === "globe") {
    return (
      <svg viewBox="0 0 64 64" width="64" height="64" fill="none" aria-hidden="true">
        <g
          stroke="currentColor"
          strokeWidth="2"
          strokeMiterlimit="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m57.7 16.5a30 30 0 1 1 -14.3-12.2" />
          <path d="m32 12c0 4.2 6 1.7 6 6s-4.6 7.3-8 5-7.9-3.5-11.9 2.1-1.3 12 1.5 11.9 5.5-2.8 6.7.6 1.5 3.4 2.8 4.2 1.3 2.2.9 4.1 2 8 4 8 3.8-.8 4-4 2.6-3.3 3.8-4.2-.9-4.3 1.3-6.5 6.6-6.2 2.8-7.2-3.5-1.8-4-3.4-2-3.2 1-3.3a11.9 11.9 0 0 0 8.7-3.6c2.5-2.6 3.8-5.2 6.1-5.2a25.6 25.6 0 0 0 -6.5-7.5 30 30 0 0 0 -7.8-4.7c-6.7 3.2-11.4 3.5-11.4 7.7z" />
        </g>
      </svg>
    );
  }
  if (kind === "shield") {
    return (
      <svg viewBox="0 0 64 64" width="64" height="64" fill="none" aria-hidden="true">
        <g
          stroke="currentColor"
          strokeWidth="2"
          strokeMiterlimit="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 2h52v22.064a41.973 41.973 0 0 1 -26.006 37.936 41.97 41.97 0 0 1 -25.994-37.936z" />
          <path d="m22 27 9 9 15-16" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" fill="none" aria-hidden="true">
      <g
        stroke="currentColor"
        strokeWidth="2"
        strokeMiterlimit="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m24.5 62-22.5-22.5 29.6-29.6 21.1 1.4 1.4 21.1z" />
        <circle cx="42.8" cy="21.2" r="2" />
        <path d="m45.7 5.7c4.2-4.3 10.5-4.9 14-1.4s2.9 9.8-1.4 14.1-10.6 4.9-14.1 1.4" />
      </g>
    </svg>
  );
}

/* Crisp SVG Payment Method Badges matching Section 22 */
export function BordersPaymentIcons() {
  return (
    <div className="bd-payment-icons" aria-label="Supported payment methods">
      <span className="bd-pay-badge bd-pay-badge--amex" title="American Express">
        AMEX
      </span>
      <span className="bd-pay-badge bd-pay-badge--apple" title="Apple Pay">
        Apple Pay
      </span>
      <span className="bd-pay-badge bd-pay-badge--bancontact" title="Bancontact">
        Bancontact
      </span>
      <span className="bd-pay-badge bd-pay-badge--diners" title="Diners Club">
        Diners
      </span>
      <span className="bd-pay-badge bd-pay-badge--discover" title="Discover">
        DISCOVER
      </span>
      <span className="bd-pay-badge bd-pay-badge--gpay" title="Google Pay">
        G Pay
      </span>
      <span className="bd-pay-badge bd-pay-badge--mc" title="Mastercard">
        <span className="bd-mc-dots" aria-hidden="true">
          <i />
          <i />
        </span>
      </span>
      <span className="bd-pay-badge bd-pay-badge--shop" title="Shop Pay">
        Shop Pay
      </span>
      <span className="bd-pay-badge bd-pay-badge--visa" title="Visa">
        VISA
      </span>
    </div>
  );
}
