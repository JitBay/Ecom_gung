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
    trustLine: 'Free tracked US shipping · Free size exchange · 30-day money-back guarantee',
    shippingLine: 'Free tracked US shipping',
  },
  fr: {
    short: '2 Achetés = 1 OFFERT',
    detail: '2 Achetés = 1 OFFERT — Appliqué automatiquement au paiement',
    trustLine: 'Livraison suivie gratuite · Échange de taille gratuit · Garantie 30 jours',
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
 * Computes the honest 3-pack price (price of 2 units) and per-unit price.
 */
export function getThreePackPricing(unitPrice) {
  const single = Number(unitPrice) || 19.99;
  const threePack = Math.round(single * 2 * 100) / 100;
  const perUnit = Math.round((threePack / 3) * 100) / 100;
  return {
    single,
    threePack,
    perUnit: perUnit.toFixed(2),
    savings: single,
  };
}
