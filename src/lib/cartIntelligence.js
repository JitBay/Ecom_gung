// Rule-based "smart cart" helpers: no network calls, no AI, never invents prices.
// Prices always come from PricingContext / the synced Shopify cart.
import { getColorImages, getLocalizedProduct, getProduct, matchProductColor } from '../data/catalog.js';

const SIZE_ORDER = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL', '7XL'];
const SIZE_RE = /\b(7XL|6XL|5XL|4XL|3XL|2XL|XXL|XL|L|M|S)\b/i;

// Cuts that can be bought individually and count towards the automatic Buy 2, Get 1 offer
export const SINGLE_CUTS = [
  'vela-sculpt-sans-manches',
  'vela-sculpt-demi-manches',
  'vela-sculpt-manches-longues',
];

const normSize = (s) => {
  const m = String(s || '').match(SIZE_RE);
  if (!m) return null;
  const up = m[1].toUpperCase();
  return up === 'XXL' ? '2XL' : up;
};

const isBundleLine = (l) =>
  Boolean(l.isDiscoveryPack || l.isTwoPlusOne || l.bundleId === 3 || String(l.bundleId) === '3');

/**
 * Expands a cart line into individual garments: [{ handle, color, size }].
 * Single-item lines (from the product page) have the id `${handle}-${color}-${size}`.
 */
export function lineGarments(line) {
  if (!line) return [];
  const qty = line.qty || 1;
  let base = [];

  if (Array.isArray(line.chosenVariants) && line.chosenVariants.length > 0) {
    base = line.chosenVariants.map((cv) => ({
      handle: cv.handle && cv.handle !== 'pack-decouverte' ? cv.handle : line.handle,
      color: cv.color || '',
      size: normSize(cv.size),
    }));
  } else {
    const id = String(line.id || '');
    const handle = line.handle || '';
    let color = '';
    let size = null;
    if (handle && id.startsWith(`${handle}-`)) {
      const rest = id.slice(handle.length + 1);
      const cut = rest.lastIndexOf('-');
      if (cut > 0) {
        color = rest.slice(0, cut);
        size = normSize(rest.slice(cut + 1));
      }
    }
    if (!size) size = normSize(line.detail);
    base = [{ handle, color, size }];
  }

  const out = [];
  for (let i = 0; i < qty; i += 1) out.push(...base);
  return out;
}

/** Single units eligible for the automatic Buy 2, Get 1 (3-packs and Discovery Pack excluded). */
export function countSingleUnits(lines = []) {
  return lines.reduce((n, l) => (isBundleLine(l) ? n : n + (l.paidQty || 1) * (l.qty || 1)), 0);
}

/**
 * Picks one-tap suggestions to reach the next free item.
 * Returns null when no nudge applies.
 *   { unitsToFree: 1 | 2, options: [{ handle, color, size, kind: 'cross' | 'same' }] }
 */
export function getOfferNudge(lines = []) {
  const singles = countSingleUnits(lines);
  if (singles <= 0) return null;
  const remainder = singles % 3;
  if (remainder === 0) return null;

  const singleLines = lines.filter((l) => !isBundleLine(l) && SINGLE_CUTS.includes(l.handle));
  const anchorGarment = lineGarments(singleLines[singleLines.length - 1])[0];
  if (!anchorGarment || !anchorGarment.size) return null;

  const allGarments = lines.flatMap(lineGarments);
  const ownedCuts = new Set(allGarments.map((g) => g.handle));
  const crossHandle = SINGLE_CUTS.find((h) => !ownedCuts.has(h));

  const options = [];
  if (crossHandle) {
    const p = getProduct(crossHandle);
    options.push({
      handle: crossHandle,
      color: matchProductColor(p.colors, anchorGarment.color),
      size: anchorGarment.size,
      kind: 'cross',
    });
  }
  const anchorProduct = getProduct(anchorGarment.handle);
  options.push({
    handle: anchorGarment.handle,
    color: matchProductColor(anchorProduct.colors, anchorGarment.color),
    size: anchorGarment.size,
    kind: 'same',
  });

  return { unitsToFree: 3 - remainder, options };
}

/** Distinct sizes in the cart, in size order (used for the "mixed sizes" check). */
export function getDistinctSizes(lines = []) {
  const set = new Set(lines.flatMap(lineGarments).map((g) => g.size).filter(Boolean));
  return SIZE_ORDER.filter((s) => set.has(s));
}

/** Builds a cart line identical in shape to the product page's single-item Add to Cart. */
export function buildSingleLine({ handle, color, size }, { lang, t, pricing, colorHex }) {
  const product = getProduct(handle);
  const localized = getLocalizedProduct(product, lang);
  const images = getColorImages(product, color);
  return {
    id: `${handle}-${color}-${size}`,
    handle,
    title: localized.title,
    detail: `${t('color_names.' + color, color)} / ${size}`,
    image: images[0] || product.images?.[0],
    color: colorHex[color] || '#1a1a1a',
    price: pricing.price,
    compareAt: pricing.compareAt || null,
    unitPrice: pricing.price,
    unitCompareAt: pricing.compareAt || null,
    freeShipping: true,
    qty: 1,
  };
}

// Same Buy 2, Get 1 estimate as CartDrawer's local subtotal: cheapest third of single units is free.
function singlesSubtotal(unitPrices) {
  const sorted = [...unitPrices].sort((a, b) => a - b);
  const free = Math.floor(sorted.length / 3);
  return sorted.slice(free).reduce((s, p) => s + p, 0);
}

/** Extra amount the cart total goes up by if one more single unit at `unitPrice` is added. */
export function marginalCost(lines = [], unitPrice = 0) {
  const prices = [];
  lines.forEach((l) => {
    if (isBundleLine(l)) return;
    for (let i = 0; i < (l.qty || 1); i += 1) prices.push(Number(l.price) || 0);
  });
  const delta = singlesSubtotal([...prices, unitPrice]) - singlesSubtotal(prices);
  return Math.max(0, Math.round(delta * 100) / 100);
}
