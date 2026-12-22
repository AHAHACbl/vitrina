"use client";
import { createElement, useEffect, useState, type ReactNode } from "react";

// Only semantic formatting crosses the boundary from merchant HTML to the DOM.
// No scriptable attributes, styles, forms, embeds or custom elements are copied.
const tags = new Set([
  "p",
  "br",
  "hr",
  "b",
  "strong",
  "i",
  "em",
  "s",
  "small",
  "u",
  "span",
  "div",
  "section",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "a",
  "figure",
  "figcaption",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);
function content(node: Node, key: number, depth = 0): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (!(node instanceof Element) || depth > 24 || !tags.has(node.localName))
    return null;
  const name = node.localName;
  const props: Record<string, string | number> = { key };
  if (name === "a" || name === "img") {
    const attr = name === "a" ? "href" : "src",
      value = node.getAttribute(attr)?.trim() ?? "";
    if (
      value &&
      /^(?:https:\/\/|\/(?!\/)|#)/i.test(value) &&
      !/[\\\u0000-\u001f]/.test(value)
    )
      props[attr] = value;
    if (name === "img") {
      if (!props.src) return null;
      props.alt = node.getAttribute("alt") ?? "";
      props.loading = "lazy";
    } else props.rel = "noopener noreferrer";
  }
  return createElement(
    name,
    props,
    ...Array.from(node.childNodes, (child, i) => content(child, i, depth + 1)),
  );
}
export function ShopContent({ html }: { html: string }) {
  const [nodes, setNodes] = useState<ReactNode>(null);
  useEffect(() => {
    const template = document.createElement("template");
    template.innerHTML = html;
    setNodes(Array.from(template.content.childNodes, (n, i) => content(n, i)));
  }, [html]);
  return <>{nodes}</>;
}

// Parse with the browser CSSOM and reconstruct local presentation rules only.
export function ShopStyles({ css }: { css: string }) {
  const [safe, setSafe] = useState("");
  useEffect(() => {
    setSafe("");
    if (!css.trim() || typeof CSSStyleSheet === "undefined") return;
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      const rules: string[] = [];
      for (const rule of Array.from(sheet.cssRules)) {
        if (
          !(rule instanceof CSSStyleRule) ||
          !/^[\w\s.#,:*>+~()-]+$/.test(rule.selectorText)
        )
          continue;
        const declarations: string[] = [];
        for (const property of Array.from(rule.style)) {
          if (
            !/^(?:color|background-color|font(?:-family|-size|-weight|-style)?|letter-spacing|line-height|text-(?:align|transform|decoration)|border(?:-(?:radius|color|width|style))?|(?:padding|margin)(?:-(?:top|bottom|left|right))?|gap|align-items|justify-content|display|grid-template-columns|object-fit|max-width|width|height|opacity|box-shadow)$/.test(
              property,
            )
          )
            continue;
          const value = rule.style.getPropertyValue(property);
          if (/[<>@{};\\]|url\s*\(|var\s*\(/i.test(value)) continue;
          declarations.push(
            property +
              ":" +
              value +
              (rule.style.getPropertyPriority(property) ? "!important" : ""),
          );
        }
        if (declarations.length)
          rules.push(
            ".shop-style-scope :is(" +
              rule.selectorText +
              "){" +
              declarations.join(";") +
              "}",
          );
      }
      setSafe(rules.join("\n"));
    } catch {
      /* Invalid draft rules are ignored. */
    }
  }, [css]);
  return safe ? <style>{safe}</style> : null;
}
