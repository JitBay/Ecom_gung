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
  const checkoutTimerRef = useRef(null);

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

    const resetCheckoutUi = () => {
      if (checkoutTimerRef.current) {
        clearTimeout(checkoutTimerRef.current);
        checkoutTimerRef.current = null;
      }
      resetCheckoutRedirectState();
      if (active) {
        setIsCheckingOut(false);
      }
    };

    const onPageShow = () => {
      resetCheckoutUi();
      verifyCheckoutCompletion();
    };

    const onReturn = () => {
      if (document.visibilityState === 'visible') {
        resetCheckoutUi();
        verifyCheckoutCompletion();
      }
    };

    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', resetCheckoutUi);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      active = false;
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('pagehide', resetCheckoutUi);
      document.removeEventListener('visibilitychange', onReturn);
      if (checkoutTimerRef.current) {
        clearTimeout(checkoutTimerRef.current);
        checkoutTimerRef.current = null;
      }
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

  // Synchronize cart with Shopify Storefront API on load and on any cart change
  useEffect(() => {
    if (lines.length === 0) {
      setShopifyCart(null);
      return;
    }
    let cancelled = false;
    syncShopifyCart(lines, { locale: activeLang }).then((result) => {
      if (!cancelled && result) {
        setShopifyCart(result);
        try {
          if (result.cartId) {
            localStorage.setItem(SHOPIFY_CART_ID_KEY, result.cartId);
          }
        } catch {
          // Ignore storage error
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [lines, activeLang]);

  const value = useMemo(() => {
    const add = (line, options = {}) => {
      const lineQty = line.qty || 1;
      const shouldReplace = options.replace ?? false;

      try {
        localStorage.removeItem(CHECKOUT_STARTED_KEY);
      } catch {
        // Ignore
      }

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
        trackShopifyAddToCart(shopifyCart?.cartId || '', [
          {
            handle: line.handle,
            productGid: SHOPIFY_PRODUCT_GIDS[line.handle] || SHOPIFY_PRODUCT_GIDS['vela-sculpt-sans-manches'],
            variantGid: `gid://shopify/ProductVariant/${vId}`,
            name: line.title || 'Vela Sculpt™',
            variantName: line.detail || 'Standard',
            price: String(line.price || '24.99'),
            quantity: lineQty,
          },
        ]);
      } catch (err) {
        console.warn('[Shopify Analytics] Add to cart track error:', err);
      }

      setOpen(true);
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
          shopifyCart,
          checkoutUrl: shopifyCart?.checkoutUrl,
          ...options,
        });
      } finally {
        if (checkoutTimerRef.current) clearTimeout(checkoutTimerRef.current);
        checkoutTimerRef.current = setTimeout(() => {
          checkoutTimerRef.current = null;
          setIsCheckingOut(false);
        }, 3500);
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
      shopifyCart && typeof shopifyCart.subtotal === 'number' && shopifyCart.subtotal > 0
        ? shopifyCart.subtotal
        : localTotal;

    return {
      lines: resolvedLines,
      open,
      setOpen,
      add,
      setQty,
      removeLine,
      clearCart,
      checkout,
      isCheckingOut,
      count,
      total: localTotal,
      displayTotal,
      shopifyCart,
      shopifySubtotal: shopifyCart?.subtotal ?? null,
    };
  }, [lines, open, isCheckingOut, activeLang, shopifyCart, getPricing]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
