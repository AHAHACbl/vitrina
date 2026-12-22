/* Vitrina 1:1 Shopify Verbatim Runtime Head Shim v3 */
(function () {
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get("preview") === "1") {
      document.documentElement.setAttribute("data-vitrina-preview", "1");
    }
    if (params.get("mobile") === "1") {
      document.documentElement.setAttribute("data-vitrina-mobile", "1");
    }
    window.__vitrinaSlug = params.get("slug") || document.documentElement.getAttribute("data-vitrina-slug") || "";
    window.__vitrinaPreview = params.get("preview") === "1";
    window.__vitrinaEditor = params.get("editor") === "1";
    window.__vitrinaCartCount = 0;
  } catch (e) {}

  window.__sections__ = new Proxy({}, { get: function () { return true; } });
  window.__snippets__ = new Proxy({}, { get: function () { return true; } });
  window.require = window.require || function () { return {}; };
  window.theme = Object.assign(
    {
      settings: {},
      sizes: { small: 480, medium: 768, large: 1024, widescreen: 1400 },
      routes: {
        root: "/",
        root_url: "/",
        cart: "/cart",
        cart_url: "/cart",
        cart_add_url: "/cart/add",
        cart_change_url: "/cart/change",
        cart_update_url: "/cart/update",
        search_url: "/search",
        predictive_search_url: "/search/suggest",
      },
      strings: { labels: {} },
      moneyFormat: "{{amount_no_decimals}} ₽",
    },
    window.theme || {}
  );
  window.theme.strings = Object.assign({ labels: {} }, window.theme.strings || {});

  // Prevent replaced-<video> -> <img> TypeErrors across Prestige (theme.js duration), Nuxio (global.js play/pause), etc.
  if (typeof HTMLImageElement !== "undefined") {
    if (!HTMLImageElement.prototype.play) {
      HTMLImageElement.prototype.play = function () { return Promise.resolve(); };
    }
    if (!HTMLImageElement.prototype.pause) {
      HTMLImageElement.prototype.pause = function () {};
    }
    if (!HTMLImageElement.prototype.load) {
      HTMLImageElement.prototype.load = function () {};
    }
    if (!("duration" in HTMLImageElement.prototype)) {
      Object.defineProperty(HTMLImageElement.prototype, "duration", {
        get: function () { return 10; },
        configurable: true
      });
    }
  }

  window.Shopify = window.Shopify || {};
  window.Shopify.shop = "vitrina.local";
  window.Shopify.locale = "ru";
  window.Shopify.currency = { active: "RUB", rate: "1.0" };
  window.Shopify.country = "RU";
  window.Shopify.routes = { root: "/" };
  window.Shopify.designMode = false;
  window.Shopify.PaymentButton = { init: function () {}, isStorefrontPortableWallets: false };
  window.Shopify.formatMoney = function (cents) {
    var n = Math.round((Number(cents) || 0) / 100);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  };

  function makeJsonResponse(obj) {
    return new Response(JSON.stringify(obj), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  if (typeof XMLHttpRequest !== "undefined" && XMLHttpRequest.prototype.open) {
    var origXhrOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      var uStr = String(url || "");
      if (/[?&]view=filters|[?&]section_id=/i.test(uStr)) {
        arguments[1] = "data:text/html;charset=utf-8,%3Cdiv%3E%3C%2Fdiv%3E";
      }
      return origXhrOpen.apply(this, arguments);
    };
  }

  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (origFetch) {
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && (input.url || input.href)) || String(input || "");
      if (/\/cart\/add/i.test(url)) {
        try {
          window.parent.postMessage({
            type: "VITRINA_ADD_TO_CART",
            slug: window.__vitrinaSlug,
            productHandle: window.__lastClickedProductHandle || null,
            quantity: 1
          }, "*");
        } catch (e) {}
        return Promise.resolve(makeJsonResponse({
          id: 1,
          quantity: 1,
          title: "Товар",
          price: 0,
          sections: {}
        }));
      }
      if (/\/cart\.js|\/cart\/change|\/cart\/update|\/cart\/clear/i.test(url)) {
        return Promise.resolve(makeJsonResponse({
          token: "vitrina-local",
          note: null,
          attributes: {},
          total_price: 0,
          total_weight: 0,
          item_count: window.__vitrinaCartCount || 0,
          items: [],
          requires_shipping: true,
          currency: "RUB",
          sections: {}
        }));
      }
      if (/[?&]section_id=|[?&]view=filters/i.test(url)) {
        return Promise.resolve(new Response("<div></div>", {
          status: 200,
          headers: { "Content-Type": "text/html" }
        }));
      }
      if (
        /\/api\/|graphql|\/search\?|\/search\/suggest|\/meta\.json|\/recommendations\/|\/browsing_context_suggestions|\/localization|myshopify\.com|cdn\.shopify\.com|monorail|shopifycloud/i.test(url)
      ) {
        return Promise.resolve(makeJsonResponse({
          data: {
            countries: [
              {
                code: "RU",
                name: "Россия",
                labels: {
                  address1: "Адрес",
                  address2: "Квартира / офис",
                  city: "Город",
                  company: "Компания",
                  country: "Страна",
                  firstName: "Имя",
                  lastName: "Фамилия",
                  phone: "Телефон",
                  province: "Регион",
                  zip: "Индекс"
                },
                formatting: { edit: "{country}_{firstName}{lastName}_{address1}_{zip}{city}" },
                zones: []
              }
            ],
            localization: { availableCountries: [] }
          },
          resources: { results: { products: [], collections: [], pages: [], queries: [] } },
          sections: {}
        }));
      }
      return origFetch(input, init);
    };
  }
})();
