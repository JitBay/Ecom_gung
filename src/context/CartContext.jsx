import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  checkShopifyCartCompleted,
  redirectToShopifyCheckout,
  resetCheckoutRedirectState,
  resolveShopifyVariantId,
  syncShopifyCart,
} from '../lib/shopify.js';
import { trackAddToCart } from '../lib/analytics.js';
import { SHOPIFY_PRODUCT_GIDS, trackShopifyAddToCart } from '../lib/shopifyAnalytics.js';
import { getLocalizedProduct, getProduct, products as catalogProducts } from '../data/catalog.js';
import { price as formatPrice } from '../lib/format.js';
import { useLanguage } from './LanguageContext.jsx';
import { usePricing } from './PricingContext.jsx';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'vela_labs_cart_v1';
const CART_TIME_KEY = 'vela_cart_timestamp_v1';
const LEGACY_SESSION_KEY = 'vela_cart_session_v1';
const SHOPIFY_CART_ID_KEY = 'zvar_shopify_cart_id_v1';
const CHECKOUT_STARTED_KEY = 'zvar_checkout_started_v1';
const CART_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days persistent storage

const VALID_HANDLES = new Set(catalogProducts.map((p) => p.handle));

export function getProductCategory(l) {
  if (!l) return 'unknown';
  if (l.handle && VALID_HANDLES.has(l.handle)) return l.handle;
  const id = String(l.id || '');
  if (id.startsWith('vela-sculpt-sans-manches')) return 'vela-sculpt-sans-manches';
  if (id.startsWith('vela-sculpt-demi-manches')) return 'vela-sculpt-demi-manches';
  if (id.startsWith('vela-sculpt-manches-longues')) return 'vela-sculpt-manches-longues';
  if (id.startsWith('pack-decouverte')) return 'pack-decouverte';
  return l.handle || id.split('-')[0] || 'product';
}

function clearPersistedCartStorage() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem(CART_TIME_KEY);
    localStorage.removeItem(SHOPIFY_CART_ID_KEY);
    localStorage.removeItem(CHECKOUT_STARTED_KEY);
    sessionStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Storage unavailable
  }
}

function isReturningFromCompletedOrder() {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('checkout') === 'complete' ||
      params.get('order_completed') === '1' ||
      params.get('thank_you') === '1' ||
      params.get('cart') === 'clear'
    ) {
      return true;
    }
    const ref = String(document.referrer || '').toLowerCase();
    if (
      (ref.includes('zvar-shop.com') || ref.includes('myshopify.com')) &&
      (/\/thank[-_]you|\/orders\/|\/checkouts\/.*\/thank_you/i.test(ref))
    ) {
      return true;
    }
  } catch {
    // Ignore URL/referrer parsing error
  }
  return false;
}

function getInitialCartLines() {
  if (typeof window === 'undefined') return [];
  try {
    // Clean up obsolete session-only key from older builds
    try {
      sessionStorage.removeItem(LEGACY_SESSION_KEY);
    } catch {
      // Ignore
    }

    // 1. Automatically clear cart when returning from a completed Shopify thank-you page
    if (isReturningFromCompletedOrder()) {
      clearPersistedCartStorage();
      return [];
    }

    // 2. Expire persistent cart only after 7 days of inactivity
    const lastSaved = localStorage.getItem(CART_TIME_KEY);
    if (lastSaved && Date.now() - parseInt(lastSaved, 10) > CART_MAX_AGE_MS) {
      clearPersistedCartStorage();
      return [];
    }

    const stored = localStorage.getItem(CART_STORAGE_KEY);
    if (!stored) return [];

    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    // Preserve valid catalog items (including full 3-pack chosenVariants color/size details)
    const valid = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const handle = getProductCategory(item);
      if (!VALID_HANDLES.has(handle)) continue;
      valid.push({
        ...item,
        handle,
        qty: Math.max(1, parseInt(item.qty, 10) || 1),
      });
    }
    return valid;
  } catch {
    return [];
  }
}

function buildFreshLineTitle(line, handle, live, lang) {
  const isFr = lang === 'fr';
  if (line.isDiscoveryPack || handle === 'pack-decouverte') {
    return isFr ? 'Pack Découverte — 3 Coupes' : 'Discovery Pack — 3 Fits';
  }
  const prod = getProduct(handle);
  const loc = getLocalizedProduct(prod, lang || 'en');
  const isTwoPlusOne = Boolean(line.isTwoPlusOne || line.bundleId === 3 || String(line.bundleId) === '3');
  if (isTwoPlusOne) {
    return isFr ? `${loc.title} · Pack 3` : `${loc.title} · 3-Pack`;
  }
  return loc.title;
}

// Cart lines: { id, variantId, title, detail, price, compareAt, qty, image, freeShipping, chosenVariants }
export function CartProvider({ children }) {
  const languageCtx = useLanguage();
  const activeLang = languageCtx?.lang || 'en';
  const { getPricing } = usePricing();
  const [lines, setLines] = useState(getInitialCartLines);

  const [open, setOpen] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [shopifyCart, setShopifyCart] = useState(null);
  const [returnVersion, setReturnVersion] = useState(0);
  // Last in-place variant change ({ previous, currentId }) so the drawer can offer "Keep both"
  const [lastReplace, setLastReplace] = useState(null);
  const checkoutTimerRef = useRef(null);
  const pendingShopifyAtcRef = useRef([]);

  // Deterministic fingerprint of current cart contents so stale Shopify sync responses
  // from a previous cart state are NEVER used for Subtotal or Checkout URL.
  const cartSignature = useMemo(() => {
    if (!lines || lines.length === 0) return '';
    return JSON.stringify({
      lang: activeLang,
      items: lines.map((l) => ({
        id: l.id,
        h: l.handle || getProductCategory(l),
        q: l.qty || 1,
        b: l.bundleId ?? null,
        t: Boolean(l.isTwoPlusOne),
        d: Boolean(l.isDiscoveryPack),
        v: l.variantId ?? null,
        cv: Array.isArray(l.chosenVariants)
          ? l.chosenVariants.map((c) => `${c.handle || ''}:${c.color || ''}:${c.size || ''}`)
          : null,
      })),
    });
  }, [lines, activeLang]);

  const activeShopifyCart =
    shopifyCart && shopifyCart.signature === cartSignature ? shopifyCart : null;

  // Handle ?cart=open or ?checkout=complete / ?cart=clear URL parameters cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    let dirty = false;

    if (
      params.get('checkout') === 'complete' ||
      params.get('order_completed') === '1' ||
      params.get('thank_you') === '1' ||
      params.get('cart') === 'clear'
    ) {
      clearPersistedCartStorage();
      setLines([]);
      setShopifyCart(null);
      params.delete('checkout');
      params.delete('order_completed');
      params.delete('thank_you');
      if (params.get('cart') === 'clear') params.delete('cart');
      dirty = true;
    } else if (params.get('cart') === 'open') {
      setOpen(true);
      params.delete('cart');
      dirty = true;
    }

    if (dirty) {
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Automatically check Shopify Storefront API if customer returned after starting checkout
  // (Shopify invalidates the cart GID once an order is completed, returning cart: null)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let active = true;

    const verifyCheckoutCompletion = async () => {
      try {
        if (isReturningFromCompletedOrder()) {
          clearPersistedCartStorage();
          if (active) {
            setLines([]);
            setShopifyCart(null);
          }
          return;
        }
        const started = localStorage.getItem(CHECKOUT_STARTED_KEY);
        const savedCartId = localStorage.getItem(SHOPIFY_CART_ID_KEY);
        if (!started || !savedCartId) return;

        const completed = await checkShopifyCartCompleted(savedCartId);
        if (completed && active) {
          clearPersistedCartStorage();
          setLines([]);
          setShopifyCart(null);
        }
      } catch {
        // Non-blocking
      }
    };

    verifyCheckoutCompletion();

    const clearTimersOnly = () => {
      if (checkoutTimerRef.current) {
        clearTimeout(checkoutTimerRef.current);
        checkoutTimerRef.current = null;
      }
      resetCheckoutRedirectState();
    };

    const resetCheckoutUi = () => {
      clearTimersOnly();
      if (active) {
        setIsCheckingOut(false);
      }
    };

    const onPageShow = (event) => {
      resetCheckoutUi();
      // Force fresh footer/button DOM + fresh Shopify checkoutUrl when restored from
      // browser bfcache (e.g. clicking Back from checkout.zvar-shop.com on Firefox/Safari)
      if (event?.persisted && active) {
        setReturnVersion((v) => v + 1);
      }
      verifyCheckoutCompletion();
    };

    const onReturn = () => {
      if (document.visibilityState === 'visible') {
        resetCheckoutUi();
        verifyCheckoutCompletion();
      }
    };

    // Important: on pagehide, only clear timers (do NOT call setIsCheckingOut(false)
    // during pagehide, as Firefox/Safari can freeze the DOM mid-commit in bfcache and
    // skip repainting on pageshow). Reset React UI state on pageshow/focus/visibilitychange.
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', clearTimersOnly);
    window.addEventListener('focus', resetCheckoutUi);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      active = false;
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('pagehide', clearTimersOnly);
      window.removeEventListener('focus', resetCheckoutUi);
      document.removeEventListener('visibilitychange', onReturn);
      clearTimersOnly();
    };
  }, []);

  // Persist to localStorage for 7 days (survives closing tab & Facebook/Instagram app)
  useEffect(() => {
    try {
      if (lines.length > 0) {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
        localStorage.setItem(CART_TIME_KEY, String(Date.now()));
      } else {
        localStorage.removeItem(CART_STORAGE_KEY);
        localStorage.removeItem(CART_TIME_KEY);
        localStorage.removeItem(SHOPIFY_CART_ID_KEY);
        localStorage.removeItem(CHECKOUT_STARTED_KEY);
      }
    } catch {
      // Storage unavailable / quota exceeded
    }
  }, [lines]);

  // Synchronize cart with Shopify Storefront API on load, on any cart change, or on bfcache return
  useEffect(() => {
    // Always invalidate previous shopifyCart immediately when cart contents change
    // so UI never displays stale subtotal/savings or redirects to a stale checkoutUrl.
    setShopifyCart(null);
    if (lines.length === 0) {
      return;
    }
    let cancelled = false;
    const targetSignature = cartSignature;
    syncShopifyCart(lines, { locale: activeLang }).then((result) => {
      if (!cancelled && result) {
        setShopifyCart({ ...result, signature: targetSignature });
        try {
          if (result.cartId) {
            localStorage.setItem(SHOPIFY_CART_ID_KEY, result.cartId);
            // Flush any queued Shopify Add-to-Cart analytics now that we have the real cart GID
            if (pendingShopifyAtcRef.current.length > 0) {
              const queued = pendingShopifyAtcRef.current.splice(0);
              trackShopifyAddToCart(result.cartId, queued);
            }
          }
        } catch {
          // Ignore storage error
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [lines, activeLang, cartSignature, returnVersion]);

  // "Keep both" is only offered while the drawer stays open after the change
  useEffect(() => {
    if (!open) setLastReplace(null);
  }, [open]);

  const value = useMemo(() => {
    const add = (line, options = {}) => {
      const lineQty = line.qty || 1;
      const shouldReplace = options.replace ?? false;

      try {
        localStorage.removeItem(CHECKOUT_STARTED_KEY);
      } catch {
        // Ignore
      }

      // Customer went back and changed size/color of an item already in the cart:
      // swap that line in place (same position, same quantity) instead of adding a second one.
      const replaced = options.replaceId ? lines.find((l) => l.id === options.replaceId) : null;
      if (replaced && replaced.id !== line.id) {
        const targetCategory = line.handle || getProductCategory(line);
        const keptQty = replaced.qty || lineQty;
        setLines((prev) => {
          const duplicate = prev.find((l) => l.id === line.id);
          if (duplicate) {
            // New choice already in the cart: merge quantities into it
            return prev
              .filter((l) => l.id !== replaced.id)
              .map((l) => (l.id === line.id ? { ...l, qty: l.qty + keptQty } : l));
          }
          return prev.map((l) =>
            l.id === replaced.id ? { ...line, handle: targetCategory, qty: keptQty } : l
          );
        });
        setLastReplace({ previous: replaced, currentId: line.id });
        setOpen(true);
        return;
      }
      setLastReplace(null);

      setLines((prev) => {
        const targetCategory = line.handle || getProductCategory(line);
        if (shouldReplace && targetCategory) {
          const others = prev.filter((l) => getProductCategory(l) !== targetCategory);
          return [...others, { ...line, handle: targetCategory, qty: lineQty }];
        }
        const found = prev.find((l) => l.id === line.id);
        if (found) return prev.map((l) => (l.id === line.id ? { ...l, qty: l.qty + lineQty } : l));
        return [...prev, { ...line, handle: targetCategory, qty: lineQty }];
      });

      trackAddToCart({
        id: line.handle || line.id,
        title: line.title,
        price: line.price,
        qty: lineQty,
      });

      try {
        const vId = resolveShopifyVariantId(line);
        const isTwoPlusOne = Boolean(line.isTwoPlusOne || line.bundleId === 3 || String(line.bundleId) === '3');
        const unitCount = isTwoPlusOne ? 3 * lineQty : lineQty;
        const unitPrice = isTwoPlusOne
          ? String(Math.round((Number(line.price || 49.98) / 3) * 100) / 100)
          : String(line.price || '24.99');

        // Queue until syncShopifyCart resolves with the real gid://shopify/Cart/... ID
        // (Shopify Monorail drops ADD_TO_CART events sent with an empty cartId).
        pendingShopifyAtcRef.current.push({
          handle: line.handle,
          productGid: SHOPIFY_PRODUCT_GIDS[line.handle] || SHOPIFY_PRODUCT_GIDS['vela-sculpt-sans-manches'],
          variantGid: `gid://shopify/ProductVariant/${vId}`,
          name: line.title || 'Vela Sculpt™',
          variantName: line.detail || 'Standard',
          price: unitPrice,
          quantity: unitCount,
        });
      } catch (err) {
        console.warn('[Shopify Analytics] Add to cart track error:', err);
      }

      setOpen(true);
    };

    // Undo an in-place change by putting the previous item back next to the new one
    const keepBoth = () => {
      if (!lastReplace) return;
      const prevLine = lastReplace.previous;
      setLines((prev) => {
        if (prev.some((l) => l.id === prevLine.id)) return prev;
        const idx = prev.findIndex((l) => l.id === lastReplace.currentId);
        const next = [...prev];
        next.splice(idx >= 0 ? idx : next.length, 0, prevLine);
        return next;
      });
      trackAddToCart({
        id: prevLine.handle || prevLine.id,
        title: prevLine.title,
        price: prevLine.price,
        qty: prevLine.qty || 1,
      });
      setLastReplace(null);
    };

    const setQty = (id, qty) =>
      setLines((prev) =>
        qty <= 0 ? prev.filter((l) => l.id !== id) : prev.map((l) => (l.id === id ? { ...l, qty } : l))
      );

    const removeLine = (id) => setLines((prev) => prev.filter((l) => l.id !== id));

    const clearCart = () => {
      clearPersistedCartStorage();
      setLines([]);
      setShopifyCart(null);
    };

    const checkout = (options = {}) => {
      if (lines.length === 0 || isCheckingOut) return;
      setIsCheckingOut(true);
      try {
        redirectToShopifyCheckout(lines, {
          locale: activeLang,
          shopifyCart: activeShopifyCart,
          checkoutUrl: activeShopifyCart?.checkoutUrl,
          ...options,
        });
      } finally {
        if (checkoutTimerRef.current) clearTimeout(checkoutTimerRef.current);
        checkoutTimerRef.current = setTimeout(() => {
          checkoutTimerRef.current = null;
          setIsCheckingOut(false);
        }, 5000);
      }
    };

    // Hydrate every stored cart line with fresh Shopify live prices, compareAt, and updated titles
    const resolvedLines = lines.map((l) => {
      const handle = l.isDiscoveryPack ? 'pack-decouverte' : (l.handle || getProductCategory(l));
      const vId = resolveShopifyVariantId(l);
      const live = getPricing(handle, vId);
      const isTwoPlusOne = Boolean(l.isTwoPlusOne || l.bundleId === 3 || String(l.bundleId) === '3');
      const freshTitle = buildFreshLineTitle(l, handle, live, activeLang);

      if (l.isDiscoveryPack || handle === 'pack-decouverte') {
        return {
          ...l,
          handle: 'pack-decouverte',
          isDiscoveryPack: true,
          title: freshTitle,
          price: live.price,
          unitPrice: live.price,
          compareAt: live.compareAt,
          unitCompareAt: live.compareAt,
        };
      }
      if (isTwoPlusOne) {
        return {
          ...l,
          handle,
          isTwoPlusOne: true,
          title: freshTitle,
          price: live.threePackPrice,
          unitPrice: live.price,
          compareAt: live.threePackCompareAt,
          unitCompareAt: live.compareAt,
        };
      }
      return {
        ...l,
        handle,
        title: freshTitle,
        price: live.price,
        unitPrice: live.price,
        compareAt: live.compareAt,
        unitCompareAt: live.compareAt,
      };
    });

    const count = resolvedLines.reduce((n, l) => {
      let multiplier = 1;
      if (l.isDiscoveryPack || l.isTwoPlusOne || l.bundleId === 3 || String(l.bundleId) === '3') {
        multiplier = 3;
      } else if (l.bundleId === 2 || String(l.bundleId) === '2' || (Array.isArray(l.chosenVariants) && l.chosenVariants.length === 2)) {
        multiplier = 2;
      } else if (l.paidQty && l.paidQty > 1) {
        multiplier = l.paidQty;
      } else if (Array.isArray(l.chosenVariants) && l.chosenVariants.length > 0) {
        multiplier = l.chosenVariants.length;
      }
      return n + multiplier * (l.qty || 1);
    }, 0);
    const localTotal = Math.round(resolvedLines.reduce((n, l) => n + l.qty * l.price, 0) * 100) / 100;
    const displayTotal =
      activeShopifyCart && typeof activeShopifyCart.subtotal === 'number' && activeShopifyCart.subtotal > 0
        ? activeShopifyCart.subtotal
        : localTotal;

    return {
      lines: resolvedLines,
      open,
      setOpen,
      add,
      keepBoth,
      lastReplace,
      setQty,
      removeLine,
      clearCart,
      checkout,
      isCheckingOut,
      returnVersion,
      count,
      total: localTotal,
      displayTotal,
      shopifyCart: activeShopifyCart,
      shopifySubtotal: activeShopifyCart?.subtotal ?? null,
    };
  }, [lines, open, isCheckingOut, returnVersion, activeLang, activeShopifyCart, getPricing, lastReplace]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
