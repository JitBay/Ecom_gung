/**
 * Client helper for Full Size Demand tracking (S – 7XL) & restock alert signup.
 *
 * - Tracks ALL 10 sizes (S, M, L, XL, 2XL, 3XL, 4XL, 5XL, 6XL, 7XL):
 *   - 'select': shopper actively selected a size in dropdown or Size Finder
 *   - 'atc': shopper clicked Add to Cart for an in-stock size (S–2XL)
 *   - 'atc_blocked': shopper clicked Add to Cart for an out-of-stock extended size (3XL–7XL)
 *   - 'notify': shopper submitted their email for a restock alert (3XL–7XL)
 * - Deduplicates repeated clicks of the same kind within the same browser session.
 * - Sends real-time count to /api/size-demand (Vercel Serverless + Upstash Redis/KV + instant alerts).
 * - Fires Meta Pixel + CAPI custom events, Microsoft Clarity tags, and GA4 events.
 */

import { allSizes } from '../data/product.js';
import { trackSizeDemand } from './analytics.js';
import { subscribeToShopifyNewsletter } from './shopify.js';

const SESSION_DEDUP_PREFIX = 'zvar_sz_req_v3:';
const DEDUP_COOLDOWN_MS = 10 * 1000; // 10s cooldown (prevents double-click spam while allowing re-testing)
const LOCAL_LOG_KEY = 'zvar_size_demand_local_v1';

function isTrackedSize(size) {
  return allSizes.includes(String(size || '').trim().toUpperCase());
}

function hasRecordedRecently(kind, product, size) {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(`${SESSION_DEDUP_PREFIX}${kind}:${product}:${size}`);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DEDUP_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markRecordedNow(kind, product, size) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(`${SESSION_DEDUP_PREFIX}${kind}:${product}:${size}`, String(Date.now()));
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
 * Records a demand signal for any size (S – 7XL).
 *
 * @param {Object} params
 * @param {string} params.size - 'S'..'7XL'
 * @param {string} [params.product] - product handle
 * @param {string} [params.color] - selected color
 * @param {'select'|'atc'|'atc_blocked'|'notify'} [params.action='select']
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
  if (!isTrackedSize(cleanSize)) {
    return { ok: false, skipped: true };
  }

  const cleanProduct = String(product || 'vela-sculpt-sans-manches').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const alreadySelected = hasRecordedRecently('select', cleanProduct, cleanSize);
  const alreadyAtc = hasRecordedRecently(action, cleanProduct, cleanSize);

  // Deduplicate rapid duplicate clicks within 10 seconds
  if (action === 'select' && alreadySelected) {
    return { ok: true, deduplicated: true, size: cleanSize };
  }
  if ((action === 'atc' || action === 'atc_blocked') && alreadyAtc) {
    return { ok: true, deduplicated: true, size: cleanSize };
  }

  if (action === 'select') {
    markRecordedNow('select', cleanProduct, cleanSize);
  }
  if (action === 'atc' || action === 'atc_blocked') {
    markRecordedNow(action, cleanProduct, cleanSize);
  }

  // If the shopper clicked ATC or notify without changing the default size dropdown first,
  // also count it as a size selection so the selection counter reflects true demand.
  const countAsRequest =
    (action === 'notify' || action === 'atc' || action === 'atc_blocked') && !alreadySelected;
  if (countAsRequest) {
    markRecordedNow('select', cleanProduct, cleanSize);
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

  // 4. Persist to Vercel Serverless /api/size-demand (also triggers Telegram/Discord/Email/Webhook alerts)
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
    return { ok: true, offline: true, size: cleanSize };
  }
}
