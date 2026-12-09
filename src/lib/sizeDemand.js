/**
 * Client helper for Extended Size (3XL – 7XL) demand tracking & optional waitlist signup.
 *
 * - Deduplicates repeated 'select' clicks for the same product+size within the same browser session
 *   so one shopper tapping 4XL five times only counts as 1 genuine demand request.
 * - Sends real-time count to /api/size-demand (Vercel Serverless + Upstash Redis/KV when connected).
 * - Fires Meta Pixel + CAPI custom events, Microsoft Clarity tags, and GA4 events.
 * - When an optional email is submitted, also registers the shopper with Shopify Customer Marketing.
 */

import { isExtendedSize } from '../data/product.js';
import { trackSizeDemand } from './analytics.js';
import { subscribeToShopifyNewsletter } from './shopify.js';

const SESSION_DEDUP_PREFIX = 'zvar_sz_req_v1:';
const LOCAL_LOG_KEY = 'zvar_size_demand_local_v1';

function hasRecordedInSession(kind, product, size) {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(`${SESSION_DEDUP_PREFIX}${kind}:${product}:${size}`) === '1';
  } catch {
    return false;
  }
}

function markRecordedInSession(kind, product, size) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(`${SESSION_DEDUP_PREFIX}${kind}:${product}:${size}`, '1');
  } catch {
    // Ignore storage error
  }
}

function appendLocalMirror(entry) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(LOCAL_LOG_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? [entry, ...list].slice(0, 100) : [entry];
    localStorage.setItem(LOCAL_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

/**
 * Records a demand signal for an extended size (3XL – 7XL).
 *
 * @param {Object} params
 * @param {string} params.size - '3XL' | '4XL' | '5XL' | '6XL' | '7XL'
 * @param {string} [params.product] - product handle
 * @param {string} [params.color] - selected color
 * @param {'select'|'atc_blocked'|'notify'} [params.action='select']
 * @param {string} [params.email] - optional email for restock alert
 * @param {string} [params.source='product']
 * @param {string} [params.lang='en']
 */
export async function recordSizeDemand({
  size,
  product = 'vela-sculpt-sans-manches',
  color = '',
  action = 'select',
  email = '',
  source = 'product',
  lang = 'en',
} = {}) {
  const cleanSize = String(size || '').trim().toUpperCase();
  if (!isExtendedSize(cleanSize)) {
    return { ok: false, skipped: true };
  }

  const cleanProduct = String(product || 'vela-sculpt-sans-manches').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const alreadySelected = hasRecordedInSession('select', cleanProduct, cleanSize);
  const alreadyAtc = hasRecordedInSession('atc_blocked', cleanProduct, cleanSize);

  // Deduplicate repeated clicks of the same kind within the same session
  if (action === 'select' && alreadySelected) {
    return { ok: true, deduplicated: true, size: cleanSize };
  }
  if (action === 'atc_blocked' && alreadyAtc) {
    return { ok: true, deduplicated: true, size: cleanSize };
  }

  if (action === 'select') {
    markRecordedInSession('select', cleanProduct, cleanSize);
  }
  if (action === 'atc_blocked') {
    markRecordedInSession('atc_blocked', cleanProduct, cleanSize);
  }

  // If the shopper jumped straight to 'atc_blocked' or 'notify' without a prior 'select', count it as a selection too
  const countAsRequest = (action === 'notify' || action === 'atc_blocked') && !alreadySelected;
  if (countAsRequest) {
    markRecordedInSession('select', cleanProduct, cleanSize);
  }

  // 1. Fire Meta Pixel + CAPI + Clarity + GA4 tracking
  trackSizeDemand({
    size: cleanSize,
    product: cleanProduct,
    color,
    action,
    email: cleanEmail,
  });

  // 2. Mirror locally for dev visibility
  appendLocalMirror({
    ts: new Date().toISOString(),
    size: cleanSize,
    product: cleanProduct,
    color,
    action,
    email: cleanEmail,
    source,
    lang,
  });

  // 3. Optional Shopify marketing registration when email is provided
  if (action === 'notify' && cleanEmail) {
    subscribeToShopifyNewsletter(cleanEmail).catch(() => {});
  }

  // 4. Persist to Vercel Serverless /api/size-demand
  try {
    const res = await fetch('/api/size-demand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        size: cleanSize,
        product: cleanProduct,
        color,
        action,
        email: cleanEmail,
        source,
        lang,
        countAsRequest,
      }),
    });
    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    return await res.json();
  } catch {
    // Non-blocking in offline / Vite local dev mode
    return { ok: true, offline: true, size: cleanSize };
  }
}
