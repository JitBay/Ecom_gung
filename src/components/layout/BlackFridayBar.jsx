import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePricing } from '../../context/PricingContext.jsx';
import { CYBER_WEEK, OFFER } from '../../data/offer.js';
import CyberWeekCountdown from '../ui/CyberWeekCountdown.jsx';
import CopyCodeButton from '../ui/CopyCodeButton.jsx';
import './BlackFridayBar.css';

export default function BlackFridayBar() {
  const { lang } = useLanguage();
  const { cyberWeekActive } = usePricing();
  const navigate = useNavigate();
  const copy = lang === 'fr' ? OFFER.fr : OFFER.en;
  const cwCopy = lang === 'fr' ? CYBER_WEEK.fr : CYBER_WEEK.en;

  const handleClick = (e) => {
    e.preventDefault();
    const dealEl =
      document.querySelector('.bundles') ||
      document.getElementById('bm-deal') ||
      document.getElementById('bestsellers') ||
      document.getElementById('product');
    if (dealEl) {
      dealEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/products')) {
      navigate('/#bestsellers');
    }
  };

  return (
    <aside
      className={`ixbm-bar ${cyberWeekActive ? 'is-cyber-week' : ''}`}
      aria-label={
        cyberWeekActive
          ? (lang === 'fr' ? 'Offre Cyber Week' : 'Cyber Week Offer Banner')
          : (lang === 'fr' ? 'Offre 2 achetés 1 offert' : 'Storefront Offer Banner')
      }
    >
      {cyberWeekActive ? (
        <div className="ixbm-bar__link ixbm-bar__link--cyber">
          <a href="#product" className="ixbm-bar__text-link" onClick={handleClick}>
            <span className="ixbm-bar__item ixbm-bar__item--hl">{cwCopy.bar}</span>
          </a>
          <CopyCodeButton
            code={CYBER_WEEK.code}
            lang={lang}
            compact
            className="ixbm-bar__copy-btn"
          />
          <span className="ixbm-bar__timer-pill">
            <CyberWeekCountdown lang={lang} />
          </span>
        </div>
      ) : (
        <a href="#product" className="ixbm-bar__link" onClick={handleClick}>
          <span className="ixbm-bar__item ixbm-bar__item--hl">{copy.short}</span>
          <span className="ixbm-bar__sep" aria-hidden="true">·</span>
          <span className="ixbm-bar__item">{copy.shippingLine}</span>
          <span className="ixbm-bar__sep ixbm-bar__extra" aria-hidden="true">·</span>
          <span className="ixbm-bar__item ixbm-bar__extra">
            {lang === 'fr' ? 'Garantie 90 jours' : '90-Day Money-Back Guarantee'}
          </span>
        </a>
      )}
    </aside>
  );
}
