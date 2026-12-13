/**
 * Unified E-Commerce Marketing & Analytics Layer for ZVAR
 * Supports Meta (Facebook/Instagram) Pixel & Conversions API (CAPI),
 * TikTok Pixel, Google Analytics 4, and Microsoft Clarity.
 *
 * All Meta events implement dual-tagging (browser + server CAPI)
 * with deduplication via event_id and SHA-256 Advanced Matching.
 */

import {
  META_PIXEL_ID as DEFAULT_META_PIXEL_ID,
  captureMetaCookies,
  generateEventId,
  getStoredCustomerProfile,
  saveCustomerProfile,
  sendMetaServerEvent,
  updatePixelAdvancedMatching,
} from './metaTracking.js';
import { isThirdPartyTrackingAllowed } from './shopifyAnalytics.js';

const META_PIXEL_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_META_PIXEL_ID) || DEFAULT_META_PIXEL_ID;
const TIKTOK_PIXEL_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TIKTOK_PIXEL_ID) || '';
const GA4_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GA4_ID) || '';
const CLARITY_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CLARITY_ID) || 'zgp7k9bahj';

let analyticsInitialized = false;

export function hasActivePixels() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    META_PIXEL_ID ||
      TIKTOK_PIXEL_ID ||
      GA4_ID ||
      typeof window.fbq === 'function' ||
      typeof window.ttq === 'object' ||
      typeof window.gtag === 'function'
  );
}

function injectMetaPixel(id) {
  if (!id || !isThirdPartyTrackingAllowed()) return;
  if (typeof window.fbq !== 'function') {
    /* eslint-disable */
    !(function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */

    window.fbq('set', 'autoConfig', false, id);
    window.fbq('init', id);

    if (!window.__fbq_initial_pageview_fired) {
      const pvId = generateEventId('pv');
      window.fbq('track', 'PageView', {}, { eventID: pvId });
      window.__fbq_initial_pageview_fired = true;
      window.__fbq_initial_pv_id = pvId;
      isInitialPageView = false;
      sendMetaServerEvent({
        eventName: 'PageView',
        eventId: pvId,
      });
    }
  }

  // Refresh Advanced Matching if customer profile is present
  updatePixelAdvancedMatching();
}

function injectTikTokPixel(id) {
  if (!id || window.ttq) return;
  /* eslint-disable */
  !(function (w, d, t) {
    w.TiktokAnalyticsObject = t;
    var ttq = (w[t] = w[t] || []);
    ttq.methods = [
      'page',
      'track',
      'identify',
      'instances',
      'debug',
      'on',
      'off',
      'once',
      'ready',
      'alias',
      'group',
      'enableCookie',
      'disableCookie',
      'holdConsent',
      'revokeConsent',
      'grantConsent',
    ];
    ttq.setAndDefer = function (t, e) {
      t[e] = function () {
        t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
      };
    };
    for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
    ttq.instance = function (t) {
      for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]);
      return e;
    };
    ttq.load = function (e, n) {
      var r = 'https://analytics.tiktok.com/i18n/pixel/events.js';
      ttq._i = ttq._i || {};
      ttq._i[e] = [];
      ttq._i[e]._u = r;
      ttq._t = ttq._t || {};
      ttq._t[e] = +new Date();
      ttq._o = ttq._o || {};
      ttq._o[e] = n || {};
      var o = d.createElement('script');
      o.type = 'text/javascript';
      o.async = !0;
      o.src = r + '?sdkid=' + e + '&lib=' + t;
      var a = d.getElementsByTagName('script')[0];
      a.parentNode.insertBefore(o, a);
    };
    ttq.load(id);
  })(window, document, 'ttq');
  /* eslint-enable */
}

function injectGA4(id) {
  if (!id || typeof window.gtag === 'function') return;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });
}

function injectClarity(id) {
  if (!id || window.clarity) return;
  /* eslint-disable */
  (function (c, l, a, r, i, t, y) {
    c[a] =
      c[a] ||
      function () {
        (c[a].q = c[a].q || []).push(arguments);
      };
    t = l.createElement(r);
    t.async = 1;
    t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0];
    y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', id);
  /* eslint-enable */
}

let consentListenerAttached = false;

/**
 * Injects configured third-party tracking scripts once consent is granted.
 * In Europe/UK, scripts (Meta Pixel, Clarity, TikTok, GA4) remain strictly blocked
 * until the visitor clicks "Accept all" on the cookie banner.
 */
export function initAnalytics({ immediate = false } = {}) {
  if (typeof window === 'undefined') return;

  if (!consentListenerAttached) {
    consentListenerAttached = true;
    window.addEventListener('zvar:consent-granted', () => {
      initAnalytics({ immediate: true });
    });
  }

  if (!isThirdPartyTrackingAllowed()) {
    return;
  }

  if (analyticsInitialized) return;
  analyticsInitialized = true;

  // Capture fbclid and initialize cookies
  captureMetaCookies();
  getStoredCustomerProfile();

  const runInit = () => {
    if (!isThirdPartyTrackingAllowed()) return;
    if (META_PIXEL_ID) injectMetaPixel(META_PIXEL_ID);
    if (TIKTOK_PIXEL_ID) injectTikTokPixel(TIKTOK_PIXEL_ID);
    if (GA4_ID) injectGA4(GA4_ID);
    if (CLARITY_ID) injectClarity(CLARITY_ID);

    const utmContent = new URLSearchParams(window.location.search).get('utm_content');
    if (utmContent && typeof window.clarity === 'function') {
      window.clarity('set', 'utm_content', utmContent);
    }

    document.addEventListener('visitorConsentCollected', () => {
      const privacy = window.Shopify?.customerPrivacy;
      const analyticsAllowed = privacy?.analyticsProcessingAllowed
        ? privacy.analyticsProcessingAllowed()
        : true;

      if (typeof window.clarity === 'function') {
        window.clarity('consentv2', {
          ad_Storage: analyticsAllowed ? 'granted' : 'denied',
          analytics_Storage: analyticsAllowed ? 'granted' : 'denied',
        });
      }
    });

    checkPurchaseConfirmation();
  };

  if (immediate) {
    runInit();
  } else if ('requestIdleCallback' in window) {
    window.requestIdleCallback(runInit, { timeout: 2000 });
  } else {
    setTimeout(runInit, 1200);
  }
}

let isInitialPageView = true;

/**
 * Tracks a virtual SPA page view on route changes.
 */
export function trackPageView(path) {
  if (typeof window === 'undefined' || !isThirdPartyTrackingAllowed()) return;

  const eventId = generateEventId('pv');

  if (typeof window.fbq === 'function') {
    if (isInitialPageView && window.__fbq_initial_pageview_fired) {
      // Synchronize with the initial PageView fired by index.html for CAPI deduplication
      const initialPvId = window.__fbq_initial_pv_id || eventId;
      sendMetaServerEvent({
        eventName: 'PageView',
        eventId: initialPvId,
      });
    } else {
      window.fbq('track', 'PageView', {}, { eventID: eventId });
      sendMetaServerEvent({
        eventName: 'PageView',
        eventId,
      });
    }
  } else {
    sendMetaServerEvent({
      eventName: 'PageView',
      eventId,
    });
  }
  isInitialPageView = false;

  if (window.ttq && typeof window.ttq.page === 'function') {
    window.ttq.page();
  }
  if (typeof window.gtag === 'function' && GA4_ID) {
    window.gtag('event', 'page_view', { page_path: path });
  }
}

/**
 * Tracks a product detail impression.
 */
export function trackViewContent({ id, title, price, currency = 'USD' }) {
  if (typeof window === 'undefined' || !id || !isThirdPartyTrackingAllowed()) return;
  const value = Number(price) || 0;
  const eventId = generateEventId('vc');
  const cleanCurrency = String(currency || 'USD').trim().toUpperCase().slice(0, 3) || 'USD';

  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'ViewContent',
      {
        content_ids: [String(id)],
        content_name: title,
        content_type: 'product',
        value,
        currency: cleanCurrency,
      },
      { eventID: eventId }
    );
  }

  sendMetaServerEvent({
    eventName: 'ViewContent',
    eventId,
    customData: {
      content_ids: [String(id)],
      content_name: title,
      content_type: 'product',
      value,
      currency: cleanCurrency,
    },
  });

  if (window.ttq && typeof window.ttq.track === 'function') {
    window.ttq.track('ViewContent', {
      content_id: id,
      content_name: title,
      content_type: 'product',
      value,
      currency: cleanCurrency,
    });
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'view_item', {
      currency: cleanCurrency,
      value,
      items: [{ item_id: id, item_name: title, price: value }],
    });
  }
}

/**
 * Tracks when a shopper adds an item or bundle to their cart.
 * Dual-tags browser Pixel and server CAPI with synchronized eventID for deduplication.
 */
export function trackAddToCart({ id, title, price, qty = 1, currency = 'USD', eventId }) {
  if (typeof window === 'undefined' || !id || !isThirdPartyTrackingAllowed()) return;
  const value = (Number(price) || 0) * (Number(qty) || 1);
  const event_id = eventId || generateEventId('atc');
  const cleanCurrency = String(currency || 'USD').trim().toUpperCase().slice(0, 3) || 'USD';

  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'AddToCart',
      {
        content_ids: [String(id)],
        content_name: title,
        content_type: 'product',
        value,
        currency: cleanCurrency,
      },
      { eventID: event_id }
    );
  }

  // Server-side Conversions API (CAPI) coverage
  sendMetaServerEvent({
    eventName: 'AddToCart',
    eventId: event_id,
    customData: {
      content_ids: [String(id)],
      content_name: title,
      content_type: 'product',
      value,
      currency: cleanCurrency,
    },
  });

  if (window.ttq && typeof window.ttq.track === 'function') {
    window.ttq.track('AddToCart', {
      content_id: id,
      content_name: title,
      content_type: 'product',
      quantity: qty,
      value,
      currency,
    });
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'add_to_cart', {
      currency,
      value,
      items: [{ item_id: id, item_name: title, price: Number(price) || 0, quantity: qty }],
    });
  }
}

/**
 * Tracks when a shopper initiates redirect to Shopify Checkout.
 * Dual-tags browser Pixel and server CAPI with customer user data and synchronized eventID.
 */
export function trackInitiateCheckout({ items = [], total = 0, currency = 'USD', customerData, eventId }) {
  if (typeof window === 'undefined' || !isThirdPartyTrackingAllowed()) return;
  const value = Number(total) || 0;
  const event_id = eventId || generateEventId('ic');
  const cleanCurrency = String(currency || 'USD').trim().toUpperCase().slice(0, 3) || 'USD';

  if (customerData && Object.keys(customerData).length > 0) {
    saveCustomerProfile(customerData);
    updatePixelAdvancedMatching(customerData);
  }

  try {
    sessionStorage.setItem(
      'zvar_pending_checkout',
      JSON.stringify({
        items,
        total: value,
        currency: cleanCurrency,
        eventId: event_id,
        startedAt: Date.now(),
      })
    );
  } catch {
    // Session storage unavailable; tracking can continue normally.
  }

  const ids = items.map((l) => l.handle || l.id).filter(Boolean);
  const numItems = items.reduce((sum, l) => sum + (Number(l.qty) || 1), 0);

  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'InitiateCheckout',
      {
        content_ids: ids.map(String),
        content_type: 'product',
        num_items: numItems,
        value,
        currency: cleanCurrency,
      },
      { eventID: event_id }
    );
  }

  // Server-side Conversions API (CAPI) coverage with hashed customer data
  sendMetaServerEvent({
    eventName: 'InitiateCheckout',
    eventId: event_id,
    userData: customerData || {},
    customData: {
      content_ids: ids.map(String),
      content_type: 'product',
      num_items: numItems,
      value,
      currency: cleanCurrency,
    },
  });

  if (window.ttq && typeof window.ttq.track === 'function') {
    window.ttq.track('InitiateCheckout', {
      contents: items.map((l) => ({
        content_id: l.handle || l.id,
        content_name: l.title,
        quantity: Number(l.qty) || 1,
        price: Number(l.price) || 0,
      })),
      value,
      currency: cleanCurrency,
    });
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'begin_checkout', {
      currency: cleanCurrency,
      value,
      items: items.map((l) => ({
        item_id: l.handle || l.id,
        item_name: l.title,
        price: Number(l.price) || 0,
        quantity: Number(l.qty) || 1,
      })),
    });
  }
}

/**
 * Tracks a completed Shopify purchase.
 * Call only after an order confirmation.
 * Attaches customer data (em, ph, etc.) and synchronizes event_id for 10/10 EMQ & deduplication.
 */
export function trackPurchase({ orderId, items = [], total = 0, currency = 'USD', customerData, eventId }) {
  if (typeof window === 'undefined' || !isThirdPartyTrackingAllowed()) return;
  const value = Number(total) || 0;
  const ids = items.map((l) => l.handle || l.id).filter(Boolean);
  const numItems = items.reduce((sum, l) => sum + (Number(l.qty) || 1), 0);
  const cleanCurrency = String(currency || 'USD').trim().toUpperCase().slice(0, 3) || 'USD';

  // Standard deduplication event_id: orderId when available, or unique hash
  const event_id = eventId || (orderId ? String(orderId) : generateEventId('pur'));

  if (customerData && Object.keys(customerData).length > 0) {
    saveCustomerProfile(customerData);
    updatePixelAdvancedMatching(customerData);
  }

  if (typeof window.fbq === 'function') {
    window.fbq(
      'track',
      'Purchase',
      {
        content_ids: ids.map(String),
        content_type: 'product',
        num_items: numItems,
        value,
        currency: cleanCurrency,
        order_id: orderId || undefined,
      },
      { eventID: event_id }
    );
  }

  // Server-side Conversions API (CAPI) coverage with hashed customer data
  sendMetaServerEvent({
    eventName: 'Purchase',
    eventId: event_id,
    userData: customerData || {},
    customData: {
      content_ids: ids.map(String),
      content_type: 'product',
      num_items: numItems,
      value,
      currency: cleanCurrency,
      order_id: orderId || undefined,
    },
  });

  if (window.ttq && typeof window.ttq.track === 'function') {
    window.ttq.track('CompletePayment', {
      contents: items.map((l) => ({
        content_id: l.handle || l.id,
        content_name: l.title,
        quantity: Number(l.qty) || 1,
        price: Number(l.price) || 0,
      })),
      value,
      currency,
    });
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'purchase', {
      transaction_id: orderId || undefined,
      currency,
      value,
      items: items.map((l) => ({
        item_id: l.handle || l.id,
        item_name: l.title,
        price: Number(l.price) || 0,
        quantity: Number(l.qty) || 1,
      })),
    });
  }
}

/**
 * Checks for order confirmation URL parameters and fires Purchase tracking with full customer data.
 */
export function checkPurchaseConfirmation() {
  if (typeof window === 'undefined') return;

  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('order_id') || params.get('order') || params.get('checkout_id');
  const isConfirmation = params.get('thank_you') === '1' || params.has('order_id') || params.has('order');
  if (!isConfirmation) return;

  const customerData = {
    email: params.get('email') || params.get('em') || params.get('contact[email]'),
    phone: params.get('phone') || params.get('ph'),
    fn: params.get('first_name') || params.get('fn'),
    ln: params.get('last_name') || params.get('ln'),
    ct: params.get('city') || params.get('ct'),
    st: params.get('state') || params.get('st'),
    zp: params.get('zip') || params.get('zp'),
    country: params.get('country') || 'us',
    external_id: params.get('customer_id') || params.get('external_id'),
  };

  try {
    const raw = sessionStorage.getItem('zvar_pending_checkout');
    const pending = raw ? JSON.parse(raw) : {};

    const confirmationKey = `zvar_purchase_${orderId || 'confirmed'}`;
    if (sessionStorage.getItem(confirmationKey)) return;

    trackPurchase({
      orderId,
      items: pending.items || [],
      total: pending.total || Number(params.get('total')) || 0,
      currency: pending.currency || 'USD',
      customerData,
      eventId: orderId ? String(orderId) : pending.eventId,
    });

    sessionStorage.setItem(confirmationKey, '1');
    sessionStorage.removeItem('zvar_pending_checkout');
  } catch {
    // Invalid or unavailable session data.
  }
}

/**
 * Tracks size demand (S–7XL) across Meta Pixel + CAPI, Microsoft Clarity, and GA4.
 * Fired on active size selection, Add to Cart (in-stock or out-of-stock), and restock email signup.
 */
export function trackSizeDemand({
  size,
  product = 'vela-sculpt-sans-manches',
  color = '',
  action = 'select',
  email = '',
} = {}) {
  if (typeof window === 'undefined' || !size || !isThirdPartyTrackingAllowed()) return;

  const cleanSize = String(size).trim().toUpperCase();
  const isWaitlist = action === 'notify' && Boolean(email);
  const isAtcBlocked = action === 'atc_blocked';
  const isAtc = action === 'atc';
  const eventName = isWaitlist
    ? 'SizeDemandWaitlist'
    : isAtcBlocked
      ? 'SizeOutOfStockATC'
      : isAtc
        ? 'SizeAddToCart'
        : 'SizeSelected';
  const event_id = generateEventId('sz');

  if (email) {
    saveCustomerProfile({ email });
    updatePixelAdvancedMatching();
  }

  const customData = {
    size: cleanSize,
    content_id: product,
    content_category: ['3XL', '4XL', '5XL', '6XL', '7XL'].includes(cleanSize) ? 'Extended Sizes' : 'Standard Sizes',
    color: color || undefined,
    action,
    has_email: isWaitlist,
  };

  if (typeof window.fbq === 'function') {
    try {
      window.fbq('trackCustom', eventName, customData, { eventID: event_id });
    } catch {
      // Ignore pixel errors
    }
  }

  sendMetaServerEvent({
    eventName,
    eventId: event_id,
    userData: email ? { email } : {},
    customData,
  });

  if (typeof window.clarity === 'function') {
    try {
      window.clarity('set', 'selected_size', cleanSize);
      window.clarity('set', 'selected_size_product', product);
      window.clarity(
        'event',
        isAtcBlocked
          ? `size_oos_atc_${cleanSize.toLowerCase()}`
          : isAtc
            ? `size_atc_${cleanSize.toLowerCase()}`
            : `size_select_${cleanSize.toLowerCase()}`
      );
    } catch {
      // Ignore Clarity errors
    }
  }

  if (typeof window.gtag === 'function') {
    try {
      window.gtag(
        'event',
        isWaitlist
          ? 'size_demand_waitlist'
          : isAtcBlocked
            ? 'size_oos_atc'
            : isAtc
              ? 'size_atc'
              : 'size_select',
        {
          size: cleanSize,
          product_handle: product,
          color: color || undefined,
        }
      );
    } catch {
      // Ignore GA4 errors
    }
  }
}
