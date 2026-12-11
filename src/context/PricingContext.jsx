import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  FALLBACK_PRICING,
  computeProductPricing,
  fetchShopifyPricing,
  readCachedPricing,
} from '../lib/shopifyPricing.js';
import { getCyberWeekEndMs, isCyberWeekActive } from '../data/offer.js';

const PricingContext = createContext(null);

export function PricingProvider({ children }) {
  const [pricingMap, setPricingMap] = useState(() => {
    const cached = readCachedPricing();
    return cached ? { ...FALLBACK_PRICING, ...cached } : FALLBACK_PRICING;
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [cyberWeekActive, setCyberWeekActive] = useState(() => isCyberWeekActive());

  useEffect(() => {
    let active = true;
    fetchShopifyPricing().then((live) => {
      if (!active) return;
      if (live) {
        setPricingMap(live);
      }
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Automatically revert Cyber Week display & prices at Dec 21, 11:59:59 PM PT
  useEffect(() => {
    if (!cyberWeekActive) return undefined;
    const endMs = getCyberWeekEndMs();
    const check = () => {
      if (!isCyberWeekActive()) {
        setCyberWeekActive(false);
      }
    };
    const remaining = endMs - Date.now();
    if (remaining <= 0) {
      setCyberWeekActive(false);
      return undefined;
    }
    // Cap timeout delay to safe 32-bit max; re-checks on tab visibility too
    const delay = Math.min(remaining + 250, 2147483000);
    const timer = setTimeout(check, delay);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [cyberWeekActive]);

  const getPricing = useCallback(
    (handle, variantId = null) =>
      computeProductPricing(pricingMap, handle, variantId, { cyberWeekActive }),
    [pricingMap, cyberWeekActive]
  );

  const value = useMemo(
    () => ({
      pricingMap,
      isLoaded,
      cyberWeekActive,
      getPricing,
    }),
    [pricingMap, isLoaded, cyberWeekActive, getPricing]
  );

  return <PricingContext.Provider value={value}>{children}</PricingContext.Provider>;
}

export function usePricing() {
  const ctx = useContext(PricingContext);
  if (ctx) return ctx;
  const active = isCyberWeekActive();
  return {
    pricingMap: FALLBACK_PRICING,
    isLoaded: false,
    cyberWeekActive: active,
    getPricing: (handle, variantId = null) =>
      computeProductPricing(FALLBACK_PRICING, handle, variantId, { cyberWeekActive: active }),
  };
}
