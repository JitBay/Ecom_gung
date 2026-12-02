import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './BlackFridayBar.css';

export default function BlackFridayBar() {
  const { dict, lang } = useLanguage();
  const navigate = useNavigate();

  const items = dict.black_friday?.bar_items || [
    { text: lang === 'fr' ? '2 Achetés = 1 OFFERT' : 'Buy 2, Get 1 FREE', highlight: true },
    { text: lang === 'fr' ? 'Livraison suivie gratuite' : 'Free tracked US shipping', highlight: false },
    { text: lang === 'fr' ? 'Échange de taille gratuit' : 'Free size exchange', highlight: false },
    { text: lang === 'fr' ? 'Garantie 30 jours' : '30-day money-back guarantee', highlight: false },
  ];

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
      style={{
        '--ixbm-speed': '34s',
        '--ixbm-bg': '#111111',
        '--ixbm-fg': '#F5F5F4',
        '--ixbm-acc': '#FFFFFF',
      }}
      aria-label={lang === 'fr' ? 'Bannière offre 2 achetés 1 offert' : 'Storefront Offer Banner'}
    >
      <a
        href="#product"
        className="ixbm-bar__link"
        onClick={handleClick}
        aria-label={lang === 'fr' ? '2 achetés = 1 offert' : 'Buy 2, Get 1 FREE'}
      />
      <div className="ixbm-bar__track" aria-hidden="true">
        <div className="ixbm-bar__run">
          {items.map((item, idx) => (
            <span key={`r1-${idx}`} className="ixbm-bar__segment">
              <span className={`ixbm-bar__item ${item.highlight ? 'ixbm-bar__item--hl' : ''}`}>
                {item.text}
              </span>
              <span className="ixbm-bar__star" aria-hidden="true">
                ·
              </span>
            </span>
          ))}
        </div>
        <div className="ixbm-bar__run">
          {items.map((item, idx) => (
            <span key={`r2-${idx}`} className="ixbm-bar__segment">
              <span className={`ixbm-bar__item ${item.highlight ? 'ixbm-bar__item--hl' : ''}`}>
                {item.text}
              </span>
              <span className="ixbm-bar__star" aria-hidden="true">
                ·
              </span>
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
}
