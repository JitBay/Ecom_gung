/**
 * Live Shopify Storefront API Pricing Loader for zvar-shop.com
 *
 * Fetches real `price` and `compareAtPrice` directly from Shopify variants
 * so storefront display prices always stay 100% in sync with Shopify Checkout.
 */

import { SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_TOKEN } from './shopify.js';
import { SHOPIFY_PRODUCT_GIDS } from './shopifyAnalytics.js';
import { getCyberCodePrice, isCyberWeekActive } from '../data/offer.js';

const CACHE_KEY = 'zvar_shopify_pricing_v2';
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes (always revalidated in background on mount)

// Product GID -> canonical local handle mapping
const GID_TO_HANDLE = Object.entries(SHOPIFY_PRODUCT_GIDS).reduce((acc, [handle, gid]) => {
  acc[gid] = handle;
  return acc;
}, {});

/**
 * Fallback defaults used ONLY before the Storefront API responds or if offline.
 * Aligned with the live US storefront pricing table.
 */
export const FALLBACK_PRICING = {
  'vela-sculpt-sans-manches': {
    price: 24.99,
    compareAt: null,
    currency: 'USD',
    variants: {},
    isLive: false,
  },
  'vela-sculpt-demi-manches': {
    price: 27.99,
    compareAt: null,
    currency: 'USD',
    variants: {},
    isLive: false,
  },
  'vela-sculpt-manches-longues': {
    price: 29.99,
    compareAt: null,
    currency: 'USD',
    variants: {},
    isLive: false,
  },
  'pack-decouverte': {
    price: 54.99,
    compareAt: 82.97,
    currency: 'USD',
    variants: {},
    isLive: false,
  },
};

export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function getCleanDomain() {
  const clean = String(SHOPIFY_STORE_DOMAIN || 'checkout.zvar-shop.com')
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
  if (!clean || clean === 'zvar-shop.com' || clean === 'www.zvar-shop.com') {
    return 'checkout.zvar-shop.com';
  }
  return clean;
}

function extractNumericId(gid = '') {
  const parts = String(gid).split('/');
  return parts[parts.length - 1] || '';
}

function parseAmount(moneyObj) {
  if (!moneyObj || moneyObj.amount == null) return null;
  const n = Number(moneyObj.amount);
  return Number.isFinite(n) && n > 0 ? roundMoney(n) : null;
}

export function readCachedPricing() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.data || !parsed.ts) return null;
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedPricing(data) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

let inFlightPromise = null;

/**
 * Fetches live variant prices and compare-at prices for all storefront products
 * in a single lightweight Storefront API GraphQL request.
 */
export async function fetchShopifyPricing() {
  if (inFlightPromise) return inFlightPromise;

  const ids = Object.values(SHOPIFY_PRODUCT_GIDS);
  const query = `
    query StorefrontProductPricing($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Product {
          id
          handle
          variants(first: 50) {
            nodes {
              id
              price {
                amount
                currencyCode
              }
              compareAtPrice {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  `;

  const domain = getCleanDomain();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 5000) : null;

  inFlightPromise = (async () => {
    try {
      const graphqlUrl =
        typeof window !== 'undefined' &&
        window.location?.hostname &&
        window.location.hostname.includes('zvar-shop.com')
          ? '/api/2026-10/graphql.json'
          : `https://${domain}/api/2026-10/graphql.json`;

      const res = await fetch(graphqlUrl, {
        method: 'POST',
        signal: controller ? controller.signal : undefined,
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Storefront-Access-Token': SHOPIFY_STOREFRONT_TOKEN,
        },
        body: JSON.stringify({ query, variables: { ids } }),
      });

      if (!res.ok) return null;
      const json = await res.json();
      const nodes = json?.data?.nodes;
      if (!Array.isArray(nodes)) return null;

      const result = {};

      for (const node of nodes) {
        if (!node || !node.id) continue;
        const handle = GID_TO_HANDLE[node.id];
        if (!handle) continue;

        const variantNodes = node.variants?.nodes || [];
        const variantsMap = {};
        let defaultPrice = null;
        let defaultCompareAt = null;
        let currency = 'USD';

        for (const v of variantNodes) {
          const vPrice = parseAmount(v.price);
          const vCompareRaw = parseAmount(v.compareAtPrice);
          const vCompare = vCompareRaw && vPrice && vCompareRaw > vPrice ? vCompareRaw : null;
          if (v.price?.currencyCode) currency = v.price.currencyCode;

          const numId = extractNumericId(v.id);
          if (numId && vPrice) {
            variantsMap[numId] = { price: vPrice, compareAt: vCompare };
          }
          if (defaultPrice === null && vPrice) {
            defaultPrice = vPrice;
            defaultCompareAt = vCompare;
          }
        }

        if (defaultPrice !== null) {
          result[handle] = {
            price: defaultPrice,
            compareAt: defaultCompareAt,
            currency,
            variants: variantsMap,
            isLive: true,
          };
        }
      }

      if (Object.keys(result).length > 0) {
        const merged = { ...FALLBACK_PRICING, ...result };
        writeCachedPricing(merged);
        return merged;
      }
      return null;
    } catch (err) {
      console.warn('[Shopify Pricing] Using fallback prices:', err?.message || err);
      return null;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

/**
 * Computes all derived display prices for a product (and optional variantId):
 * - single price & single compareAt
 * - 3-pack price (2 x single), 3-pack compareAt (3 x single compareAt), 3-pack per-unit price
 * - discovery pack per-piece price (price / 3) and savings percentage
 */
export function computeProductPricing(pricingMap, handle, variantId = null, options = {}) {
  const safeHandle = handle && FALLBACK_PRICING[handle] ? handle : 'vela-sculpt-sans-manches';
  const entry = (pricingMap && pricingMap[safeHandle]) || FALLBACK_PRICING[safeHandle];
  const variantEntry =
    variantId && entry?.variants && entry.variants[String(variantId)]
      ? entry.variants[String(variantId)]
      : null;

  const cyberWeek =
    typeof options.cyberWeekActive === 'boolean' ? options.cyberWeekActive : isCyberWeekActive();

  // Keep normal Shopify prices everywhere; CYBER20 is shown as a promo-code preview price
  const singlePrice = roundMoney(variantEntry?.price ?? entry.price);
  const rawCompareAt = variantEntry ? variantEntry.compareAt : entry.compareAt;
  const singleCompareAt =
    rawCompareAt && Number(rawCompareAt) > singlePrice ? roundMoney(rawCompareAt) : null;

  const threePackPrice = roundMoney(singlePrice * 2);
  // Honest 3-pack compare-at: 3 x single compareAtPrice if set in Shopify, otherwise 3 x single real price
  const threePackCompareAt = roundMoney((singleCompareAt || singlePrice) * 3);
  const threePackSavings = roundMoney(Math.max(0, threePackCompareAt - threePackPrice));
  const threePackPerUnit = (threePackPrice / 3).toFixed(2);
  const discoveryPerUnit = (singlePrice / 3).toFixed(2);

  const singleSavings = singleCompareAt ? roundMoney(Math.max(0, singleCompareAt - singlePrice)) : 0;
  const singleSavingsPct =
    singleCompareAt && singleCompareAt > singlePrice
      ? Math.round(((singleCompareAt - singlePrice) / singleCompareAt) * 100)
      : 0;

  const cyberCodePrice = cyberWeek ? getCyberCodePrice(singlePrice) : null;
  const threePackCyberCodePrice = cyberWeek ? getCyberCodePrice(threePackPrice) : null;

  return {
    handle: safeHandle,
    price: singlePrice,
    compareAt: singleCompareAt,
    threePackPrice,
    threePackCompareAt,
    threePackSavings,
    threePackPerUnit,
    discoveryPerUnit,
    singleSavings,
    singleSavingsPct,
    cyberCodePrice,
    threePackCyberCodePrice,
    cyberWeekActive: cyberWeek,
    currency: entry.currency || 'USD',
    isLive: Boolean(entry.isLive),
  };
}
