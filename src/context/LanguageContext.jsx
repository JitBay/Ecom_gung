import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from '../data/translations.js';

const LanguageContext = createContext(null);

// Country codes where French is the primary or official language
const FR_COUNTRIES = new Set([
  'FR', 'BE', 'CH', 'LU', 'MC',
  'DZ', 'MA', 'TN', 'SN', 'CI', 'MG', 'CM', 'BF', 'NE', 'ML', 'CD', 'CG', 'GA', 'TG', 'BJ', 'GN', 'HT'
]);

/**
 * Returns 'fr' if country is French-speaking, otherwise 'en' (USA, UK, and rest of world)
 */
export function getLanguageFromCountry(countryCode) {
  if (!countryCode) return 'en';
  const c = String(countryCode).toUpperCase().trim();
  return FR_COUNTRIES.has(c) ? 'fr' : 'en';
}

/**
 * Synchronous immediate detection before network response (0ms):
 * 1. Checks localStorage if user already visited
 * 2. Checks browser TimeZone (America/ = USA -> EN; Europe/Paris = France -> FR)
 * 3. Checks navigator.language (en-US -> EN, fr-FR -> FR)
 */
function detectInitialLanguage() {
  try {
    const saved = localStorage.getItem('zvar_lang') || localStorage.getItem('velalabs_lang');
    if (saved === 'fr' || saved === 'en') return saved;
  } catch {
    // fallback
  }
  // English is always the default for the US storefront; visitors can switch to FR manually
  return 'en';
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLanguage);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = (newLang, isManual = true) => {
    if (newLang !== 'fr' && newLang !== 'en') return;
    setLangState(newLang);
    try {
      localStorage.setItem('zvar_lang', newLang);
      if (isManual) {
        localStorage.setItem('zvar_lang_manual', 'true');
      }
      document.documentElement.lang = newLang;
    } catch {
      // ignore
    }
  };

  const toggleLang = () => {
    setLang(lang === 'fr' ? 'en' : 'fr', true);
  };

  useEffect(() => {
    try {
      document.documentElement.lang = lang;
    } catch {
      // ignore
    }
  }, [lang]);

  const value = useMemo(() => {
    const dict = translations[lang] || translations.fr;

    // Helper to get nested keys like t('nav.home') or t('cart.free_shipping_left', { amount: '10€' })
    const t = (path, params = {}) => {
      const keys = path.split('.');
      let current = dict;
      for (const k of keys) {
        if (current && typeof current === 'object' && k in current) {
          current = current[k];
        } else {
          // fallback to french if missing
          let fallback = translations.fr;
          for (const fbKey of keys) {
            if (fallback && typeof fallback === 'object' && fbKey in fallback) {
              fallback = fallback[fbKey];
            } else {
              fallback = path;
              break;
            }
          }
          current = fallback;
          break;
        }
      }

      if (typeof current === 'string' && Object.keys(params).length > 0) {
        return Object.entries(params).reduce(
          (str, [k, v]) => str.replaceAll(`{${k}}`, v),
          current
        );
      }

      return current;
    };

    return {
      lang,
      setLang,
      toggleLang,
      t,
      dict,
    };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
};
