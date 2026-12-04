import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { OFFER } from '../../data/offer.js';
import './BlackFridayBar.css';

export default function BlackFridayBar() {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const copy = lang === 'fr' ? OFFER.fr : OFFER.en;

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
      className="ixbm-bar"
      aria-label={lang === 'fr' ? 'Offre 2 achetés 1 offert' : 'Storefront Offer Banner'}
    >
      <a href="#product" className="ixbm-bar__link" onClick={handleClick}>
        <span className="ixbm-bar__item ixbm-bar__item--hl">{copy.short}</span>
        <span className="ixbm-bar__sep" aria-hidden="true">·</span>
        <span className="ixbm-bar__item">{copy.shippingLine}</span>
        <span className="ixbm-bar__sep ixbm-bar__extra" aria-hidden="true">·</span>
        <span className="ixbm-bar__item ixbm-bar__extra">
          {lang === 'fr' ? 'Garantie 90 jours' : '90-Day Money-Back Guarantee'}
        </span>
      </a>
    </aside>
  );
}
