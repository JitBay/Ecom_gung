/**
 * Single source of truth for active storefront promotions.
 *
 * - Permanent offer: Buy 2, Get 1 FREE (Shopify automatic discount "2+1").
 */

export const CYBER_WEEK = {
  name: '',
  code: '',
  endIso: '',
  discountPercent: 0,
  en: { bar: '', badge: '', endsIn: '', copyBtn: '', copiedBtn: '' },
  fr: { bar: '', badge: '', endsIn: '', copyBtn: '', copiedBtn: '' },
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
  return 0;
}

export function isCyberWeekActive() {
  return false;
}

export function getCyberWeekCountdown() {
  return { active: false, days: 0, hours: 0, minutes: 0, seconds: 0, labelEn: '', labelFr: '' };
}

export function getCyberCodePrice() {
  return null;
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
