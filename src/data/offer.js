/**
 * Single source of truth for active storefront promotions.
 *
 * - Permanent offer: Buy 2, Get 1 FREE (Shopify automatic discount "2+1").
 * - Timed promo: CYBER WEEK — 20% OFF with code CYBER20.
 *   Ends Tuesday Dec 22, 2026, 8:59 AM Paris time (2026-12-22T08:59:00+01:00).
 *   After that timestamp, all CYBER20 mentions hide automatically.
 */

export const CYBER_WEEK_END_ISO =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CYBER_WEEK_END_DATE) ||
  '2026-12-22T08:59:00+01:00';

export const CYBER_WEEK = {
  name: 'CYBER WEEK',
  code: 'CYBER20',
  endIso: CYBER_WEEK_END_ISO,
  discountPercent: 20,
  en: {
    bar: 'Extra 20% OFF with code CYBER20 · works on packs too',
    badge: 'Extra 20% OFF with code CYBER20 · works on packs too',
    endsIn: 'Ends in',
    copyBtn: 'Copy CYBER20',
    copiedBtn: 'Copied!',
  },
  fr: {
    bar: '-20% supplémentaires avec le code CYBER20 · valable aussi sur les packs',
    badge: '-20% supplémentaires avec le code CYBER20 · valable aussi sur les packs',
    endsIn: 'Fin dans',
    copyBtn: 'Copier CYBER20',
    copiedBtn: 'Copié !',
  },
};

export const OFFER = {
  code: null, // Applied automatically by Shopify "2+1" Buy X Get Y discount
  buyQty: 2,
  freeQty: 1,
  totalQty: 3,
  endDate:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_OFFER_END_DATE) ||
    null,
  en: {
    short: 'Buy 2, Get 1 FREE',
    detail: 'Buy 2, Get 1 FREE — Applied automatically at checkout',
    trustLine: 'Free tracked US shipping · Free size exchange · 90-day money-back guarantee',
    shippingLine: 'Free tracked US shipping',
  },
  fr: {
    short: '2 Achetés = 1 OFFERT',
    detail: '2 Achetés = 1 OFFERT — Appliqué automatiquement au paiement',
    trustLine: 'Livraison suivie gratuite · Échange de taille gratuit · Garantie 90 jours',
    shippingLine: 'Livraison suivie gratuite',
  },
};

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function getCyberWeekEndMs() {
  const parsed = Date.parse(CYBER_WEEK.endIso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Returns true strictly while Cyber Week is active (before Dec 22, 8:59 AM Paris time).
 */
export function isCyberWeekActive(nowMs = Date.now()) {
  const endMs = getCyberWeekEndMs();
  return endMs > 0 && nowMs < endMs;
}

/**
 * Computes live countdown breakdown to Cyber Week end (Dec 22, 8:59 AM Paris time).
 */
export function getCyberWeekCountdown(nowMs = Date.now()) {
  const endMs = getCyberWeekEndMs();
  const diff = endMs - nowMs;
  if (!endMs || diff <= 0) {
    return { active: false, days: 0, hours: 0, minutes: 0, seconds: 0, labelEn: '', labelFr: '' };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (v) => String(v).padStart(2, '0');
  const labelEn =
    days > 0
      ? `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  const labelFr =
    days > 0
      ? `${days}j ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  return { active: true, days, hours, minutes, seconds, labelEn, labelFr };
}

/**
 * Computes the preview price with 20% off code CYBER20:
 * $24.99 -> $19.99, $27.99 -> $22.39, $29.99 -> $23.99, $54.99 -> $43.99.
 */
export function getCyberCodePrice(regularPrice) {
  return round2((Number(regularPrice) || 0) * (1 - CYBER_WEEK.discountPercent / 100));
}

/**
 * Returns the real offer end Date only if configured AND still in the future.
 */
export function getActiveOfferEndDate() {
  if (!OFFER.endDate) return null;
  const parsed = new Date(OFFER.endDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getTime() > Date.now() ? parsed : null;
}

/**
 * Computes the normal 3-pack price (price of 2 units), honest 3-pack compare-at (3 x single),
 * savings, and per-unit price.
 */
export function getThreePackPricing(unitPrice, unitCompareAt = null) {
  const single = round2(unitPrice || 24.99);
  const compareAt =
    unitCompareAt && Number(unitCompareAt) > single ? round2(unitCompareAt) : null;
  const threePack = round2(single * 2);
  const threePackCompareAt = round2((compareAt || single) * 3);
  const perUnit = (threePack / 3).toFixed(2);
  const savings = round2(Math.max(0, threePackCompareAt - threePack));
  return {
    single,
    compareAt,
    threePack,
    threePackCompareAt,
    perUnit,
    savings,
  };
}
