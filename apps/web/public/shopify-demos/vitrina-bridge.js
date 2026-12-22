/* Vitrina 1:1 Shopify Verbatim Interactive Cart, Bundle, Checkout & Navigation Bridge v3 */
(function () {
  function postToParent(payload) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, "*");
      }
    } catch (e) {}
  }

  function findProductHandleFromElement(el) {
    if (!el || !el.closest) return null;
    var tagged = el.closest("[data-vitrina-product]");
    if (tagged && tagged.getAttribute("data-vitrina-product")) {
      return tagged.getAttribute("data-vitrina-product");
    }
    var card = el.closest(
      "product-card, .product-card, .product-card-new, .card-wrapper, .product-item, .grid-product, .product-grid-item, .hdt-card-product, .js-product-item, article, li, .shopify-section"
    );
    if (card) {
      var prodEl = card.querySelector("[data-vitrina-product]");
      if (prodEl) return prodEl.getAttribute("data-vitrina-product");
      var prodLink = card.querySelector('a[href*="/products/"]');
      if (prodLink) {
        var m = prodLink.getAttribute("href").match(/\/products\/([a-zA-Z0-9_-]+)/);
        if (m) return m[1];
      }
    }
    return null;
  }

  function collectBundleProductHandles(btnEl) {
    var bundleRoot = btnEl.closest("bundle-product, .bundle-product, [class*='bundle-product'], .shopify-section");
    if (!bundleRoot) return [];
    var handles = [];
    bundleRoot.querySelectorAll("article, .bundle-product_item, [data-variant-price]").forEach(function (item) {
      var cb = item.querySelector("input[type='checkbox']");
      if (cb && !cb.checked) return;
      var link = item.querySelector("[data-vitrina-product], a[href*='/products/']");
      if (link) {
        var h = link.getAttribute("data-vitrina-product");
        if (!h) {
          var m = (link.getAttribute("href") || "").match(/\/products\/([a-zA-Z0-9_-]+)/);
          if (m) h = m[1];
        }
        if (h && handles.indexOf(h) === -1) handles.push(h);
      }
    });
    return handles;
  }

  function updateCartBadges(count) {
    window.__vitrinaCartCount = count;
    var selectors = [
      "[data-header-cart-count]",
      ".cart-button__quantity",
      ".cart-count-bubble span",
      ".cart-count-bubble",
      "[data-cart-count]",
      ".header__cart-count",
      ".cart-count",
      "cart-count",
      ".js-cart-count",
      ".site-header__cart-count span",
      ".hdt-cart-count"
    ];
    selectors.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (node) {
        if (node.children.length === 0) {
          node.textContent = String(count);
        }
      });
    });
  }

  document.addEventListener("pointerdown", function (e) {
    var h = findProductHandleFromElement(e.target);
    if (h) window.__lastClickedProductHandle = h;
  }, true);

  document.addEventListener("click", function (e) {
    var target = e.target;
    if (!target || !target.closest) return;

    if (window.__vitrinaPreview && !window.__vitrinaEditor) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (window.__vitrinaEditor) {
      e.preventDefault();
      e.stopPropagation();
      if (target.closest("header, .header-section-shell, .shopify-section-group-header-group")) {
        var isAnn = target.closest('[class*="announcement"], [class*="promo"], .section-promotion');
        postToParent({ type: "VITRINA_EDITOR_SELECT", sectionType: isAnn ? "announcement_bar" : "header" });
        return;
      }
      if (target.closest("footer, .shopify-section-group-footer-group")) {
        postToParent({ type: "VITRINA_EDITOR_SELECT", sectionType: "footer" });
        return;
      }
      if (target.closest('form[action*="contact"], [class*="newsletter"]')) {
        postToParent({ type: "VITRINA_EDITOR_SELECT", sectionType: "newsletter_signup" });
        return;
      }
      var allMainSections = Array.from(document.querySelectorAll("main .shopify-section, #MainContent .shopify-section"));
      var clickedSec = target.closest(".shopify-section");
      if (clickedSec && allMainSections.indexOf(clickedSec) === 0) {
        postToParent({ type: "VITRINA_EDITOR_SELECT", sectionType: "hero_banner" });
        return;
      }
      postToParent({ type: "VITRINA_EDITOR_SELECT", sectionType: "featured_products" });
      return;
    }

    var cartTrigger = target.closest(
      'a[href="/cart"], a[href$="/cart"], a[href="#cart-drawer"], #cart-icon-bubble, .button--cart-handle, .cart-button, .header_cart-btn, [data-cart-toggle], [data-drawer-open="cart"], [aria-label*="open cart" i], [aria-label*="открыть корзин" i], [aria-label*="bag, open" i], [aria-controls="site-cart-sidebar"], [data-cart-drawer], [data-action*="open-cart"], .header__icon--cart, .site-header__cart, .js-drawer-open-cart, [aria-controls*="cart-drawer" i], [aria-controls*="CartDrawer" i], cart-drawer-opener, [href*="cart-drawer"]'
    );
    if (cartTrigger) {
      e.preventDefault();
      e.stopImmediatePropagation();
      postToParent({ type: "VITRINA_OPEN_CART", slug: window.__vitrinaSlug });
      return;
    }

    var accountTrigger = target.closest(
      'a[href*="/account"], .header__icon--account, .button--account-handle, [data-vitrina-track]'
    );
    if (accountTrigger) {
      e.preventDefault();
      e.stopImmediatePropagation();
      postToParent({ type: "VITRINA_OPEN_TRACK", slug: window.__vitrinaSlug });
      return;
    }

    var addBtn = target.closest(
      'button[name="add"], input[name="add"], [data-atc-button], [data-quick-add-button], [data-add-to-cart], [data-quick-add], .quick-add__submit, .quick-add-to-cart-button button, .quick-add-to-cart, .product-card__atc, .product-card__quick-add, .product-card__quick-add-button, .js-quick-add, product-form button, form[action*="/cart/add"] button, form[action*="/cart/add"] [type="submit"], bundle-product button[type="submit"], .bundle-product_btn, bundle-component button[type="submit"], .bundle__button, .shopify-payment-button__button'
    );
    if (!addBtn) {
      var candidateBtn = target.closest("button, [role='button']");
      if (candidateBtn) {
        var btnLabel = (candidateBtn.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
        if (
          btnLabel === "в корзину" ||
          btnLabel === "+ в корзину" ||
          btnLabel === "быстрая покупка" ||
          btnLabel === "добавить в корзину" ||
          btnLabel === "добавить набор в корзину" ||
          btnLabel === "добавить комплект в корзину" ||
          btnLabel === "купить сейчас" ||
          btnLabel === "купить" ||
          btnLabel === "add to cart" ||
          btnLabel === "add bundle to cart" ||
          btnLabel === "quick add" ||
          btnLabel === "quick buy" ||
          btnLabel === "+ quick add"
        ) {
          addBtn = candidateBtn;
        }
      }
    }
    if (addBtn && !addBtn.disabled) {
      e.preventDefault();
      e.stopImmediatePropagation();
      document.querySelectorAll("#site-overlay, .site-overlay, .cart-drawer-overlay").forEach(function (ov) {
        ov.classList.remove("is-open", "active", "is-active", "open");
      });
      document.documentElement.classList.remove("overflow-hidden", "lock-scroll", "drawer-open", "cart-open");
      document.body.classList.remove("overflow-hidden", "lock-scroll", "drawer-open", "cart-open", "sidebar-opened");

      var isBundleBtn =
        Boolean(addBtn.closest("bundle-product, .bundle-product, [class*='bundle-product']")) ||
        /набор|комплект|bundle/i.test(addBtn.textContent || "");
      if (isBundleBtn) {
        var bHandles = collectBundleProductHandles(addBtn);
        if (bHandles.length > 0) {
          postToParent({
            type: "VITRINA_ADD_TO_CART",
            slug: window.__vitrinaSlug,
            productHandles: bHandles,
            productHandle: bHandles[0],
            quantity: 1
          });
        } else {
          postToParent({
            type: "VITRINA_ADD_TO_CART",
            slug: window.__vitrinaSlug,
            productHandle: findProductHandleFromElement(addBtn) || window.__lastClickedProductHandle,
            quantity: 1
          });
        }
      } else {
        var handle = findProductHandleFromElement(addBtn) || window.__lastClickedProductHandle;
        postToParent({
          type: "VITRINA_ADD_TO_CART",
          slug: window.__vitrinaSlug,
          productHandle: handle,
          quantity: 1
        });
      }
      var origText = addBtn.textContent;
      if (origText && origText.trim().length > 1 && origText.trim().length < 34 && addBtn.children.length === 0) {
        addBtn.textContent = "✓ В корзине";
        setTimeout(function () { addBtn.textContent = origText; }, 1600);
      }
      return;
    }

    var drawerOpener = target.closest('[data-js-open-search-drawer], [aria-controls="site-search-sidebar"], [aria-controls="site-menu-sidebar"], .header__icon--search, details summary');
    if (drawerOpener) {
      return;
    }

    var link = target.closest("a[href]");
    if (link) {
      var rawHref = (link.getAttribute("href") || "").trim();
      if (!rawHref || rawHref === "#" || rawHref.startsWith("javascript:")) {
        return;
      }
      if (rawHref.startsWith("#")) {
        if (/cart/i.test(rawHref)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          postToParent({ type: "VITRINA_OPEN_CART", slug: window.__vitrinaSlug });
        }
        return;
      }

      e.preventDefault();
      e.stopImmediatePropagation();

      var slug = window.__vitrinaSlug;
      var base = slug ? "/s/" + encodeURIComponent(slug) : "";

      if (rawHref.startsWith("/s/")) {
        var rewritten = slug ? rawHref.replace(/^\/s\/[^/]+/, base) : rawHref;
        postToParent({ type: "VITRINA_NAVIGATE", href: rewritten });
        return;
      }

      var prodAttr = link.getAttribute("data-vitrina-product");
      if (prodAttr) {
        postToParent({ type: "VITRINA_NAVIGATE", href: base + "/products/" + encodeURIComponent(prodAttr) });
        return;
      }

      var pm = rawHref.match(/\/products\/([a-zA-Z0-9_-]+)/);
      if (pm) {
        postToParent({ type: "VITRINA_NAVIGATE", href: base + "/products/" + encodeURIComponent(pm[1]) });
        return;
      }

      if (/^\/?$/i.test(rawHref)) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (/\/pages\/|\/policies\/|\/blogs\//i.test(rawHref)) {
        var pageSlug = /shipping|delivery|return|refund|payment|policy/i.test(rawHref)
          ? "dostavka-i-oplata"
          : "o-nas";
        postToParent({ type: "VITRINA_NAVIGATE", href: base + "/pages/" + pageSlug });
        return;
      }

      postToParent({ type: "VITRINA_NAVIGATE", href: base + "/catalog" });
    }
  }, true);

  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (!form || !form.getAttribute) return;
    var action = (form.getAttribute("action") || "").toLowerCase();

    if (action.indexOf("/cart/add") !== -1) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var handle = findProductHandleFromElement(form) || window.__lastClickedProductHandle;
      postToParent({
        type: "VITRINA_ADD_TO_CART",
        slug: window.__vitrinaSlug,
        productHandle: handle,
        quantity: 1
      });
      return;
    }

    if (action.indexOf("/search") !== -1) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var qInput = form.querySelector('input[name="q"], input[type="search"], input[type="text"]');
      var q = qInput ? qInput.value.trim() : "";
      var slug = window.__vitrinaSlug;
      var base = slug ? "/s/" + encodeURIComponent(slug) : "";
      postToParent({
        type: "VITRINA_NAVIGATE",
        href: base + "/catalog" + (q ? "?search=" + encodeURIComponent(q) : "")
      });
      return;
    }

    if (action.indexOf("/contact") !== -1) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var emailInput = form.querySelector('input[type="email"]');
      var email = emailInput ? emailInput.value.trim() : "";
      if (email) {
        postToParent({ type: "VITRINA_NEWSLETTER", slug: window.__vitrinaSlug, email: email });
        if (emailInput) emailInput.value = "";
        var btn = form.querySelector('button[type="submit"], input[type="submit"]');
        if (btn && btn.tagName === "BUTTON") {
          btn.textContent = "✓ Вы подписаны";
        }
      }
      return;
    }
  }, true);

  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.type !== "VITRINA_THEME_SYNC") return;
    if (d.slug) window.__vitrinaSlug = d.slug;
    if (typeof d.itemCount === "number") {
      updateCartBadges(d.itemCount);
    }
    if (d.customBrand && d.logoText) {
      document.querySelectorAll("[data-vitrina-brand-logo]").forEach(function (img) {
        var span = document.createElement("span");
        span.className = "vitrina-dynamic-wordmark";
        span.textContent = d.logoText;
        span.style.cssText = "font-weight:700;font-size:20px;letter-spacing:0.08em;text-transform:uppercase;";
        img.replaceWith(span);
      });
      document.querySelectorAll(".vitrina-dynamic-wordmark").forEach(function (el) {
        el.textContent = d.logoText;
      });
    }
    if (d.customHero && d.heroHeading) {
      var heroH = document.querySelector("main h1, main h2, #MainContent h1, #MainContent h2");
      if (heroH) heroH.textContent = d.heroHeading;
    }
    if (d.customAnnouncement && d.announcementText) {
      var annP = document.querySelector('[class*="announcement"] p, .section-promotion p');
      if (annP) annP.textContent = d.announcementText;
    }
  });

  function unlockStuckHiddenSections() {
    if (document.body) {
      document.body.classList.add("is-loaded");
    }
    document.querySelectorAll(
      ".scroll-trigger--offscreen, [data-aos], .animate--slide-in, [gsap-reveal]"
    ).forEach(function (el) {
      el.classList.remove("scroll-trigger--offscreen");
      if (el.hasAttribute("data-aos")) {
        el.classList.add("aos-animate");
      }
    });
    document.querySelectorAll("[data-frames], [data-reveal-item], .splide:not(.is-initialized)").forEach(function (el) {
      if (window.getComputedStyle(el).opacity === "0") {
        el.style.opacity = "1";
        el.style.transform = "none";
      }
    });
  }
  unlockStuckHiddenSections();
  setTimeout(unlockStuckHiddenSections, 500);
  setTimeout(unlockStuckHiddenSections, 1500);
})();
