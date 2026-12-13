import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  submitCookieConsentChoice,
  subscribeCookieBanner,
} from '../../lib/shopifyAnalytics.js';
import './CookieConsentBanner.css';

export default function CookieConsentBanner() {
  const { lang } = useLanguage();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    return subscribeCookieBanner(setVisible);
  }, []);

  if (!visible) return null;

  const isFr = lang === 'fr';

  const handleAccept = async () => {
    await submitCookieConsentChoice(true);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('zvar:consent-granted'));
    }
  };

  const handleDecline = async () => {
    await submitCookieConsentChoice(false);
  };

  return (
    <aside
      className="cookie-banner"
      role="dialog"
      aria-live="polite"
      aria-label={isFr ? 'Préférences de confidentialité' : 'Cookie preferences'}
    >
      <div className="cookie-banner__body">
        <p className="cookie-banner__text">
          {isFr
            ? 'Nous utilisons des cookies pour assurer le bon fonctionnement du panier et mesurer l’audience de la boutique. '
            : 'We use cookies to keep your cart working smoothly and measure storefront performance. '}
          <Link to="/policies/privacy-policy" className="cookie-banner__link">
            {isFr ? 'Politique de confidentialité' : 'Privacy Policy'}
          </Link>
        </p>
        <div className="cookie-banner__actions">
          <button
            type="button"
            className="cookie-banner__btn cookie-banner__btn--decline"
            onClick={handleDecline}
          >
            {isFr ? 'Refuser' : 'Decline'}
          </button>
          <button
            type="button"
            className="cookie-banner__btn cookie-banner__btn--accept"
            onClick={handleAccept}
          >
            {isFr ? 'Tout accepter' : 'Accept all'}
          </button>
        </div>
      </div>
    </aside>
  );
}
