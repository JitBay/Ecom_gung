import { useEffect } from 'react';
import {
  sendShopifyAnalytics,
  getClientBrowserParameters,
  getTrackingValues,
  AnalyticsEventName,
  AnalyticsPageType,
  ShopifySalesChannel,
  useShopifyCookies,
} from '@shopify/hydrogen-react';

export const SHOPIFY_SHOP_ID = 'gid://shopify/Shop/109890175310';
export const SHOPIFY_STORE_DOMAIN = 'msxkej-wu.myshopify.com';
export const SHOPIFY_CHECKOUT_DOMAIN = 'checkout.zvar-shop.com';
export const SHOPIFY_STOREFRONT_TOKEN =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SHOPIFY_STOREFRONT_TOKEN) ||
  '06705ec8a9335df76b9e68a23ee31bf5';
export const SHOPIFY_STOREFRONT_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SHOPIFY_STOREFRONT_ID) || '44204366';
export const SHOPIFY_CURRENCY = 'USD';
export const SHOPIFY_COOKIE_DOMAIN =
  typeof window !== 'undefined' && window.location.hostname.includes('zvar-shop.com')
    ? 'zvar-shop.com'
    : undefined;

export const SHOPIFY_PRODUCT_GIDS = {
  'vela-sculpt-sans-manches': 'gid://shopify/Product/16228231905614',
  'vela-sculpt-demi-manches': 'gid://shopify/Product/16228233380174',
  'vela-sculpt-manches-longues': 'gid://shopify/Product/16228245340494',
  'pack-decouverte': 'gid://shopify/Product/16228308484430',
};

/**
 * Reads Shopify's authoritative tracking tokens (`uniqueToken`, `visitToken`)
 * via `@shopify/hydrogen-react`'s `getTrackingValues()`.
 * Never fabricates custom UUIDs — relies on Shopify Customer Privacy API & Storefront API cookies.
 */
export function ensureShopifyTrackingTokens() {
  if (typeof window === 'undefined') return { uniqueToken: '', visitToken: '' };
  try {
    const { uniqueToken = '', visitToken = '' } = getTrackingValues();
    return { uniqueToken, visitToken };
  } catch {
    return { uniqueToken: '', visitToken: '' };
  }
}

// ──────────────────────────────────────────────────────────────
// Capture the initial referrer at module load time.
// In an SPA, document.referrer is only present on the very first page load.
// ──────────────────────────────────────────────────────────────
const _initialReferrer =
  typeof document !== 'undefined' ? document.referrer : '';

// ──────────────────────────────────────────────────────────────
// Cookie readiness gate & pending analytics queue
// Ensures initial direct-load page views wait for useShopifyCookies({ fetchTrackingValues: true })
// so real Shopify _shopify_y / _shopify_s tokens are present before produce_batch fires.
// ──────────────────────────────────────────────────────────────
let _cookiesReady = typeof window === 'undefined';
let _pendingCallbacks = [];
let _fallbackFlushTimer = null;

function markCookiesReady() {
  if (_cookiesReady) return;
  _cookiesReady = true;
  if (_fallbackFlushTimer) {
    clearTimeout(_fallbackFlushTimer);
    _fallbackFlushTimer = null;
  }
  const queued = _pendingCallbacks.splice(0);
  for (const fn of queued) {
    try {
      fn();
    } catch (err) {
      console.warn('[Shopify Analytics] Queued event error:', err);
    }
  }
}

function whenCookiesReady(fn) {
  if (_cookiesReady || typeof window === 'undefined') {
    fn();
    return;
  }
  _pendingCallbacks.push(fn);
  if (!_fallbackFlushTimer) {
    _fallbackFlushTimer = setTimeout(() => {
      markCookiesReady();
    }, 1500);
  }
}

// ──────────────────────────────────────────────────────────────
// Dedup guard: prevent sending the same page view twice
// within a 500ms window (React StrictMode or multiple triggers).
// ──────────────────────────────────────────────────────────────
let _lastPageViewKey = '';
let _lastPageViewTime = 0;
const DEDUP_WINDOW_MS = 500;

function isDuplicatePageView(key) {
  const now = Date.now();
  if (key === _lastPageViewKey && now - _lastPageViewTime < DEDUP_WINDOW_MS) {
    return true;
  }
  _lastPageViewKey = key;
  _lastPageViewTime = now;
  return false;
}

/**
 * Loads and initializes the official Shopify Customer Privacy API.
 * For US visitors (no banner required), tracking consent is granted by default.
 */
export function useCustomerPrivacy({
  checkoutDomain = SHOPIFY_CHECKOUT_DOMAIN,
  storefrontAccessToken = SHOPIFY_STOREFRONT_TOKEN,
  onVisitorConsentCollected,
  onReady,
} = {}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const grantConsent = () => {
      try {
        const privacy = window.Shopify?.customerPrivacy;
        if (privacy && typeof privacy.setTrackingConsent === 'function') {
          privacy.setTrackingConsent(
            {
              analytics: true,
              marketing: true,
              preferences: true,
              sale_of_data: true,
              headlessStorefront: true,
              rootDomain: SHOPIFY_COOKIE_DOMAIN || 'zvar-shop.com',
            },
            (err) => {
              if (err) console.warn('[Shopify Customer Privacy] Consent error:', err);
            }
          );
          if (onReady) onReady();
        }
      } catch (err) {
        console.warn('[Shopify Customer Privacy] Init error:', err);
      }
    };

    if (onVisitorConsentCollected && typeof document !== 'undefined') {
      document.addEventListener('visitorConsentCollected', onVisitorConsentCollected);
    }

    if (window.Shopify?.customerPrivacy?.setTrackingConsent) {
      grantConsent();
    } else {
      let script = document.querySelector('script[src*="consent-tracking-api.js"]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.1/consent-tracking-api.js';
        script.async = true;
        document.head.appendChild(script);
      }
      const handleLoad = () => grantConsent();
      script.addEventListener('load', handleLoad);
      return () => {
        script.removeEventListener('load', handleLoad);
        if (onVisitorConsentCollected && typeof document !== 'undefined') {
          document.removeEventListener('visitorConsentCollected', onVisitorConsentCollected);
        }
      };
    }

    return () => {
      if (onVisitorConsentCollected && typeof document !== 'undefined') {
        document.removeEventListener('visitorConsentCollected', onVisitorConsentCollected);
      }
    };
  }, [checkoutDomain, storefrontAccessToken]);
}

/**
 * Root cookies hook:
 * 1. Loads Customer Privacy API and grants consent.
 * 2. Fetches real Shopify tracking cookies via same-origin `/api/unstable/graphql.json` proxy.
 * 3. Unblocks queued page-view events once Shopify cookies are ready.
 */
export function useZvarShopifyCookies(hasUserConsent = true) {
  useCustomerPrivacy();
  const cookiesReady = useShopifyCookies({
    hasUserConsent,
    domain: SHOPIFY_COOKIE_DOMAIN,
    checkoutDomain: `https://${SHOPIFY_CHECKOUT_DOMAIN}`,
    storefrontAccessToken: SHOPIFY_STOREFRONT_TOKEN,
    fetchTrackingValues: true,
  });

  useEffect(() => {
    if (cookiesReady) {
      markCookiesReady();
    }
  }, [cookiesReady]);

  return cookiesReady;
}

function getConsentValues() {
  const privacy = typeof window !== 'undefined' ? window.Shopify?.customerPrivacy : null;
  const isAnalyticsAllowed = privacy?.analyticsProcessingAllowed
    ? privacy.analyticsProcessingAllowed()
    : true;
  const isMarketingAllowed = privacy?.marketingAllowed
    ? privacy.marketingAllowed()
    : true;
  const isSaleOfDataAllowed = privacy?.saleOfDataAllowed
    ? privacy.saleOfDataAllowed()
    : true;

  return {
    hasUserConsent: true,
    analyticsAllowed: isAnalyticsAllowed !== false,
    marketingAllowed: isMarketingAllowed !== false,
    saleOfDataAllowed: isSaleOfDataAllowed !== false,
  };
}

/**
 * Build the base payload with authoritative Shopify tokens (`getTrackingValues()`),
 * UTM search query, referrer, storefront language, and consent flags.
 */
function base(hasUserConsent = true) {
  const consent = getConsentValues();
  const browser = getClientBrowserParameters();
  const { uniqueToken, visitToken } = getTrackingValues();

  if (typeof window !== 'undefined') {
    browser.url = window.location.href;
    browser.path = window.location.pathname;
    browser.search = window.location.search;
    browser.title = document.title;
    if (!browser.referrer && _initialReferrer) {
      browser.referrer = _initialReferrer;
    }
  }

  // Match the storefront's active display language (never navigator.language)
  let storedLang = '';
  try {
    storedLang = localStorage.getItem('zvar_lang') || localStorage.getItem('velalabs_lang') || '';
  } catch {
    // Ignore storage error
  }
  const docLang = typeof document !== 'undefined' ? document.documentElement?.lang || '' : '';
  const resolvedLang = (docLang || storedLang || 'en').toLowerCase();
  const activeLang = resolvedLang.startsWith('fr') ? 'FR' : 'EN';

  return {
    shopId: SHOPIFY_SHOP_ID,
    currency: SHOPIFY_CURRENCY,
    shopifySalesChannel: ShopifySalesChannel.headless,
    hasUserConsent: true,
    analyticsAllowed: consent.analyticsAllowed && hasUserConsent,
    marketingAllowed: consent.marketingAllowed && hasUserConsent,
    saleOfDataAllowed: consent.saleOfDataAllowed && hasUserConsent,
    storefrontId: SHOPIFY_STOREFRONT_ID || '0',
    hydrogenSubchannelId: SHOPIFY_STOREFRONT_ID || '0',
    acceptedLanguage: activeLang,
    ...browser,
    uniqueToken: uniqueToken || browser.uniqueToken || '',
    visitToken: visitToken || browser.visitToken || '',
  };
}

/**
 * Page view: call on every route change for NON-PRODUCT pages.
 * @param {string} pageType - AnalyticsPageType (home, collection, page)
 * @param {boolean} hasUserConsent
 */
export function trackShopifyPageView(pageType = AnalyticsPageType.page, hasUserConsent = true) {
  const key = `pv:${typeof window !== 'undefined' ? window.location.pathname + window.location.search : ''}`;
  if (isDuplicatePageView(key)) {
    return;
  }
  whenCookiesReady(() => {
    try {
      sendShopifyAnalytics(
        {
          eventName: AnalyticsEventName.PAGE_VIEW,
          payload: { ...base(hasUserConsent), pageType },
        },
        SHOPIFY_CHECKOUT_DOMAIN
      );
    } catch (err) {
      console.warn('[Shopify Analytics] page_view error:', err);
    }
  });
}

/**
 * Product view: call on the product page.
 * Sends PAGE_VIEW with pageType=product AND products[] filled.
 *
 * @param {Object} product - { productGid, variantGid, name, variantName, brand, price, quantity, handle }
 * @param {boolean} hasUserConsent
 */
export function trackShopifyProductView(product, hasUserConsent = true) {
  const key = `pv:${typeof window !== 'undefined' ? window.location.pathname + window.location.search : ''}`;
  if (isDuplicatePageView(key)) {
    return;
  }
  whenCookiesReady(() => {
    try {
      const handle = product.handle || 'vela-sculpt-sans-manches';
      const productGid = product.productGid || SHOPIFY_PRODUCT_GIDS[handle] || SHOPIFY_PRODUCT_GIDS['vela-sculpt-sans-manches'];
      const rawVariant = product.variantGid || product.variantId || '61545454993742';
      const variantGid = String(rawVariant).startsWith('gid://')
        ? String(rawVariant)
        : `gid://shopify/ProductVariant/${rawVariant}`;

      const productData = {
        productGid,
        variantGid,
        name: product.name || product.title || 'Vela Sculpt™',
        variantName: product.variantName || product.variantTitle || 'Standard',
        brand: product.brand ?? 'ZVAR',
        price: String(product.price || '24.99'),
        quantity: product.quantity ?? 1,
      };

      sendShopifyAnalytics(
        {
          eventName: AnalyticsEventName.PAGE_VIEW,
          payload: {
            ...base(hasUserConsent),
            pageType: AnalyticsPageType.product,
            resourceId: productGid,
            totalValue: parseFloat(productData.price),
            products: [productData],
          },
        },
        SHOPIFY_CHECKOUT_DOMAIN
      );
    } catch (err) {
      console.warn('[Shopify Analytics] product_view error:', err);
    }
  });
}

/**
 * Add to cart: call right after the Storefront API cart creation/mutation.
 * @param {string} cartId - Full Shopify Cart GID
 * @param {Array} products - Array of { productGid, variantGid, name, variantName, brand, price, quantity }
 * @param {boolean} hasUserConsent
 */
export function trackShopifyAddToCart(cartId, products = [], hasUserConsent = true) {
  if (!cartId || typeof cartId !== 'string') {
    return;
  }
  whenCookiesReady(() => {
    try {
      const list = Array.isArray(products) ? products : [products];
      if (list.length === 0) return;

      const totalValue = list.reduce(
        (sum, p) => sum + parseFloat(p.price || '0') * (p.quantity || 1),
        0
      );

      sendShopifyAnalytics(
        {
          eventName: AnalyticsEventName.ADD_TO_CART,
          payload: {
            ...base(hasUserConsent),
            cartId,
            totalValue,
            products: list.map((p) => {
              const handle = p.handle || 'vela-sculpt-sans-manches';
              const productGid = p.productGid || SHOPIFY_PRODUCT_GIDS[handle] || SHOPIFY_PRODUCT_GIDS['vela-sculpt-sans-manches'];
              const rawVariant = p.variantGid || p.variantId || '61545454993742';
              const variantGid = String(rawVariant).startsWith('gid://')
                ? String(rawVariant)
                : `gid://shopify/ProductVariant/${rawVariant}`;

              return {
                productGid,
                variantGid,
                name: p.name || p.title || 'Vela Sculpt™',
                variantName: p.variantName || p.variantTitle || 'Standard',
                brand: p.brand ?? 'ZVAR',
                price: String(p.price || '24.99'),
                quantity: p.quantity ?? 1,
              };
            }),
          },
        },
        SHOPIFY_CHECKOUT_DOMAIN
      );
    } catch (err) {
      console.warn('[Shopify Analytics] add_to_cart error:', err);
    }
  });
}

export { AnalyticsPageType, AnalyticsEventName, getTrackingValues };
