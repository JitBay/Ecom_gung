/**
 * Single source of truth for the active storefront offer.
 *
 * - Offer is permanent unless VITE_OFFER_END_DATE (ISO string, e.g. "2026-12-31T23:59:59Z")
 *   is configured in Vercel environment variables.
 * - If an end date is configured and has passed, countdown/date badges hide automatically.
 */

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
 * Computes the 3-pack price (price of 2 units), 3-pack compare-at (3 x single compare-at),
 * and per-unit price rounded to 2 decimals.
 */
export function getThreePackPricing(unitPrice, unitCompareAt = null) {
  const single = Number(unitPrice) || 24.99;
  const compareAt =
    unitCompareAt && Number(unitCompareAt) > single
      ? Math.round(Number(unitCompareAt) * 100) / 100
      : null;
  const threePack = Math.round(single * 2 * 100) / 100;
  // Honest 3-pack compare-at: 3 x single compare-at if set, otherwise 3 x single real price
  const threePackCompareAt = Math.round((compareAt || single) * 3 * 100) / 100;
  const perUnit = (threePack / 3).toFixed(2);
  const savings = Math.round((threePackCompareAt - threePack) * 100) / 100;
  return {
    single,
    compareAt,
    threePack,
    threePackCompareAt,
    perUnit,
    savings,
  };
}
