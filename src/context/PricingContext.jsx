import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  FALLBACK_PRICING,
  computeProductPricing,
  fetchShopifyPricing,
  readCachedPricing,
} from '../lib/shopifyPricing.js';

const PricingContext = createContext(null);

export function PricingProvider({ children }) {
  const [pricingMap, setPricingMap] = useState(() => {
    const cached = readCachedPricing();
    return cached ? { ...FALLBACK_PRICING, ...cached } : FALLBACK_PRICING;
  });
  const [isLoaded, setIsLoaded] = useState(false);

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

  const getPricing = useCallback(
    (handle, variantId = null) => computeProductPricing(pricingMap, handle, variantId),
    [pricingMap]
  );

  const value = useMemo(
    () => ({
      pricingMap,
      isLoaded,
      getPricing,
    }),
    [pricingMap, isLoaded, getPricing]
  );

  return <PricingContext.Provider value={value}>{children}</PricingContext.Provider>;
}

export function usePricing() {
  const ctx = useContext(PricingContext);
  if (ctx) return ctx;
  return {
    pricingMap: FALLBACK_PRICING,
    isLoaded: false,
    getPricing: (handle, variantId = null) =>
      computeProductPricing(FALLBACK_PRICING, handle, variantId),
  };
}
