import { useEffect, useState } from 'react';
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
export const SHOPIFY_STOREFRONT_DOMAIN = 'www.zvar-shop.com';
export const SHOPIFY_ROOT_DOMAIN = 'zvar-shop.com';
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

const CONSENT_API_V02_URL =
  'https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.2/consent-tracking-api.js';
const CONSENT_STORAGE_KEY = 'zvar_cookie_consent_v1';

export const SHOPIFY_PRODUCT_GIDS = {
  'vela-sculpt-sans-manches': 'gid://shopify/Product/16228231905614',
  'vela-sculpt-demi-manches': 'gid://shopify/Product/16228233380174',
  'vela-sculpt-manches-longues': 'gid://shopify/Product/16228245340494',
  'pack-decouverte': 'gid://shopify/Product/16228308484430',
};

/**
 * Reads Shopify's authoritative tracking tokens (`uniqueToken`, `visitToken`)
 * via `@shopify/hydrogen-react`'s `getTrackingValues()`.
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

function isEuropeOrUkTimezone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return tz.startsWith('Europe/') || tz === 'Atlantic/Reykjavik' || tz === 'Atlantic/Canary';
  } catch {
    return false;
  }
}

export function getStoredCookieConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'declined') return val;
  } catch {
    // Ignore storage error
  }
  return null;
}

/**
 * Single source of truth for third-party tracking consent (Meta Pixel, CAPI, Clarity, TikTok, GA4).
 * - Returns false immediately if the visitor clicked Decline anywhere.
 * - Returns false in Europe/UK until the visitor explicitly clicks Accept.
 * - Returns true outside Europe/UK unless declined.
 */
export function isThirdPartyTrackingAllowed() {
  if (typeof window === 'undefined') return false;
  const stored = getStoredCookieConsent();
  if (stored === 'declined') return false;
  if (stored === 'accepted') return true;
  if (_shouldShowBannerState || isEuropeOrUkTimezone()) return false;
  const privacy = window.Shopify?.customerPrivacy;
  if (typeof privacy?.shouldShowBanner === 'function' && privacy.shouldShowBanner()) {
    return false;
  }
  return true;
}

// ──────────────────────────────────────────────────────────────
// Capture the initial referrer at module load time.
// ──────────────────────────────────────────────────────────────
const _initialReferrer =
  typeof document !== 'undefined' ? document.referrer : '';

// ──────────────────────────────────────────────────────────────
// Consent & Cookie Readiness Gate
// Ensures produce_batch waits until BOTH consent-tracking-api/v0.2
// and useShopifyCookies({ fetchTrackingValues: true }) have settled.
// ──────────────────────────────────────────────────────────────
let _consentSettled = typeof window === 'undefined';
let _cookiesSettled = typeof window === 'undefined';
let _pendingCallbacks = [];
let _fallbackFlushTimer = null;
const _bannerListeners = new Set();
let _shouldShowBannerState = false;

function notifyBannerListeners() {
  for (const fn of _bannerListeners) {
    try {
      fn(_shouldShowBannerState);
    } catch {
      // Ignore
    }
  }
}

export function subscribeCookieBanner(fn) {
  _bannerListeners.add(fn);
  fn(_shouldShowBannerState);
  return () => _bannerListeners.delete(fn);
}

function flushQueuedAnalytics() {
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

function tryMarkAnalyticsReady() {
  if (_consentSettled && _cookiesSettled) {
    flushQueuedAnalytics();
  }
}

function whenAnalyticsReady(fn) {
  if ((_consentSettled && _cookiesSettled) || typeof window === 'undefined') {
    fn();
    return;
  }
  _pendingCallbacks.push(fn);
  if (!_fallbackFlushTimer) {
    _fallbackFlushTimer = setTimeout(() => {
      _consentSettled = true;
      _cookiesSettled = true;
      flushQueuedAnalytics();
    }, 2000);
  }
}

function applyShopifyConsent(granted, storefrontAccessToken = SHOPIFY_STOREFRONT_TOKEN) {
  return new Promise((resolve) => {
    try {
      const privacy = typeof window !== 'undefined' ? window.Shopify?.customerPrivacy : null;
      if (privacy && typeof privacy.setTrackingConsent === 'function') {
        privacy.setTrackingConsent(
          {
            analytics: granted,
            marketing: granted,
            preferences: granted,
            sale_of_data: granted,
            headlessStorefront: true,
            checkoutRootDomain: SHOPIFY_STOREFRONT_DOMAIN,
            storefrontRootDomain: SHOPIFY_ROOT_DOMAIN,
            storefrontAccessToken,
          },
          (err) => {
            if (err) console.warn('[Shopify Customer Privacy] Consent error:', err);
            resolve();
          }
        );
        return;
      }
    } catch (err) {
      console.warn('[Shopify Customer Privacy] Init error:', err);
    }
    resolve();
  });
}

/**
 * Called by the EU/UK Cookie Consent Banner when the visitor clicks Accept or Decline.
 */
export async function submitCookieConsentChoice(accepted) {
  const choice = accepted ? 'accepted' : 'declined';
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Ignore storage error
  }
  _shouldShowBannerState = false;
  notifyBannerListeners();

  await applyShopifyConsent(Boolean(accepted));
  _consentSettled = true;
  tryMarkAnalyticsReady();
}

// ──────────────────────────────────────────────────────────────
// Dedup guard: prevent sending the same page view twice within 500ms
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
 * Loads Shopify Customer Privacy API v0.2 (`consent-tracking-api/v0.2`),
 * asks for consent in Europe/UK if not yet stored, and auto-grants outside EU/UK.
 */
export function useCustomerPrivacy({
  storefrontAccessToken = SHOPIFY_STOREFRONT_TOKEN,
  onVisitorConsentCollected,
  onReady,
} = {}) {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const initConsent = async () => {
      const stored = getStoredCookieConsent();
      const privacy = window.Shopify?.customerPrivacy;
      const shopifySaysBanner =
        typeof privacy?.shouldShowBanner === 'function' ? Boolean(privacy.shouldShowBanner()) : false;
      const needsBanner = stored === null && (shopifySaysBanner || isEuropeOrUkTimezone());

      if (needsBanner) {
        _shouldShowBannerState = true;
        notifyBannerListeners();
        // Do not auto-grant tracking while waiting for EU/UK visitor decision
        _consentSettled = true;
        tryMarkAnalyticsReady();
        return;
      }

      const granted = stored !== 'declined';
      _shouldShowBannerState = false;
      notifyBannerListeners();
      await applyShopifyConsent(granted, storefrontAccessToken);
      _consentSettled = true;
      tryMarkAnalyticsReady();
      if (onReady) onReady();
    };

    if (onVisitorConsentCollected && typeof document !== 'undefined') {
      document.addEventListener('visitorConsentCollected', onVisitorConsentCollected);
    }

    if (window.Shopify?.customerPrivacy?.setTrackingConsent) {
      initConsent();
    } else {
      let script = document.querySelector('script[src*="consent-tracking-api"]');
      if (!script) {
        script = document.createElement('script');
        script.src = CONSENT_API_V02_URL;
        script.async = true;
        document.head.appendChild(script);
      }
      const handleLoad = () => initConsent();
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
  }, [storefrontAccessToken]);
}

/**
 * Root cookies hook:
 * 1. Loads Customer Privacy API v0.2 and manages EU/UK consent.
 * 2. Fetches real Shopify tracking cookies via same-origin `/api/unstable/graphql.json` proxy.
 * 3. Releases queued page-view events once both consent & Shopify cookies are ready.
 */
export function useZvarShopifyCookies() {
  const [hasConsent, setHasConsent] = useState(() => {
    const stored = getStoredCookieConsent();
    if (stored === 'accepted') return true;
    if (stored === 'declined') return false;
    return !isEuropeOrUkTimezone();
  });

  useEffect(() => {
    return subscribeCookieBanner((showing) => {
      const stored = getStoredCookieConsent();
      if (stored === 'accepted') setHasConsent(true);
      else if (stored === 'declined') setHasConsent(false);
      else if (!showing && !isEuropeOrUkTimezone()) setHasConsent(true);
    });
  }, []);

  useCustomerPrivacy();

  const cookiesReady = useShopifyCookies({
    hasUserConsent: hasConsent,
    domain: SHOPIFY_COOKIE_DOMAIN,
    checkoutDomain: `https://${SHOPIFY_CHECKOUT_DOMAIN}`,
    storefrontAccessToken: SHOPIFY_STOREFRONT_TOKEN,
    fetchTrackingValues: true,
  });

  useEffect(() => {
    if (cookiesReady) {
      _cookiesSettled = true;
      tryMarkAnalyticsReady();
    }
  }, [cookiesReady]);

  return cookiesReady;
}

function getConsentValues() {
  const stored = getStoredCookieConsent();
  if (stored === 'declined') {
    return {
      hasUserConsent: false,
      analyticsAllowed: false,
      marketingAllowed: false,
      saleOfDataAllowed: false,
    };
  }
  if (stored === null && isEuropeOrUkTimezone()) {
    return {
      hasUserConsent: false,
      analyticsAllowed: false,
      marketingAllowed: false,
      saleOfDataAllowed: false,
    };
  }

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
    hasUserConsent: isAnalyticsAllowed !== false,
    analyticsAllowed: isAnalyticsAllowed !== false,
    marketingAllowed: isMarketingAllowed !== false,
    saleOfDataAllowed: isSaleOfDataAllowed !== false,
  };
}

/**
 * Build the base payload with authoritative Shopify tokens (`getTrackingValues()`),
 * UTM search query, referrer, storefront language, and consent flags.
 */
function base(hasUserConsentOverride) {
  const consent = getConsentValues();
  const effectiveConsent =
    typeof hasUserConsentOverride === 'boolean'
      ? hasUserConsentOverride && consent.hasUserConsent
      : consent.hasUserConsent;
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
    hasUserConsent: effectiveConsent,
    analyticsAllowed: consent.analyticsAllowed && effectiveConsent,
    marketingAllowed: consent.marketingAllowed && effectiveConsent,
    saleOfDataAllowed: consent.saleOfDataAllowed && effectiveConsent,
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
 */
export function trackShopifyPageView(pageType = AnalyticsPageType.page, hasUserConsent = true) {
  const key = `pv:${typeof window !== 'undefined' ? window.location.pathname + window.location.search : ''}`;
  if (isDuplicatePageView(key)) {
    return;
  }
  whenAnalyticsReady(() => {
    const payload = { ...base(hasUserConsent), pageType };
    if (!payload.hasUserConsent) return;
    try {
      sendShopifyAnalytics(
        {
          eventName: AnalyticsEventName.PAGE_VIEW,
          payload,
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
 */
export function trackShopifyProductView(product, hasUserConsent = true) {
  const key = `pv:${typeof window !== 'undefined' ? window.location.pathname + window.location.search : ''}`;
  if (isDuplicatePageView(key)) {
    return;
  }
  whenAnalyticsReady(() => {
    const basePayload = base(hasUserConsent);
    if (!basePayload.hasUserConsent) return;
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
            ...basePayload,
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
 */
export function trackShopifyAddToCart(cartId, products = [], hasUserConsent = true) {
  if (!cartId || typeof cartId !== 'string') {
    return;
  }
  whenAnalyticsReady(() => {
    const basePayload = base(hasUserConsent);
    if (!basePayload.hasUserConsent) return;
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
            ...basePayload,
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
