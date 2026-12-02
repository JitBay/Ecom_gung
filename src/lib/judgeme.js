/**
 * Client-side Judge.me headless loader.
 *
 * - Fetches real review count/average + public config from /api/judgeme (reads JUDGEME_PUBLIC_TOKEN in Vercel).
 * - Defers loading the third-party cdn.judge.me widget script until after page load / first interaction
 *   so it never hurts mobile LCP or INP.
 */

export const JUDGEME_SHOP_DOMAIN = 'msxkej-wu.myshopify.com';

export const SHOPIFY_NUMERIC_PRODUCT_IDS = {
  'vela-sculpt-sans-manches': '16228231905614',
  'vela-sculpt-demi-manches': '16228233380174',
  'vela-sculpt-manches-longues': '16228245340494',
  'pack-decouverte': '16228308484430',
};

const summaryCache = new Map();
let scriptPromise = null;

export function getShopifyNumericProductId(handle) {
  return SHOPIFY_NUMERIC_PRODUCT_IDS[handle] || SHOPIFY_NUMERIC_PRODUCT_IDS['vela-sculpt-sans-manches'];
}

export async function fetchJudgeMeSummary(productId) {
  const cleanId = String(productId || '').replace(/\D/g, '');
  if (summaryCache.has(cleanId)) {
    return summaryCache.get(cleanId);
  }

  const req = fetch(`/api/judgeme${cleanId ? `?productId=${encodeURIComponent(cleanId)}` : ''}`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((data) => {
      if (!data) {
        return {
          configured: false,
          shopDomain: JUDGEME_SHOP_DOMAIN,
          publicToken: '',
          reviewCount: 0,
          averageRating: null,
        };
      }
      return data;
    });

  summaryCache.set(cleanId, req);
  return req;
}

export function loadJudgeMeScript(shopDomain, publicToken) {
  if (typeof window === 'undefined' || !publicToken) return Promise.resolve(false);

  window.jdgm = window.jdgm || {};
  window.jdgm.SHOP_DOMAIN = shopDomain || JUDGEME_SHOP_DOMAIN;
  window.jdgm.PLATFORM = 'shopify';
  window.jdgm.PUBLIC_TOKEN = publicToken;

  if (scriptPromise) {
    return scriptPromise.then((ok) => {
      if (ok) triggerJudgeMeRender();
      return ok;
    });
  }

  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-judgeme-preloader="true"]');
    if (existing) {
      triggerJudgeMeRender();
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.judge.me/widget_preloader.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.judgemePreloader = 'true';
    script.onload = () => {
      triggerJudgeMeRender();
      resolve(true);
    };
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function triggerJudgeMeRender() {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.jdgm?.initializeWidgets === 'function') {
      window.jdgm.initializeWidgets();
    }
    if (typeof window.jdgm?.reload === 'function') {
      window.jdgm.reload();
    }
  } catch {
    // Non-blocking
  }
}
