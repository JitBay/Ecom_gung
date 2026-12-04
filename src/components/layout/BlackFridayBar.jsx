import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePricing } from '../../context/PricingContext.jsx';
import { CYBER_WEEK } from '../../data/offer.js';
import CyberWeekCountdown from '../ui/CyberWeekCountdown.jsx';
import CopyCodeButton from '../ui/CopyCodeButton.jsx';
import './BlackFridayBar.css';

export default function BlackFridayBar() {
  const { dict, lang } = useLanguage();
  const { cyberWeekActive } = usePricing();
  const navigate = useNavigate();

  const defaultItems = dict.black_friday?.bar_items || [
    { text: lang === 'fr' ? '2 Achetés = 1 OFFERT' : 'Buy 2, Get 1 FREE', highlight: true },
    { text: lang === 'fr' ? 'Livraison suivie gratuite' : 'Free tracked US shipping', highlight: false },
    { text: lang === 'fr' ? 'Échange de taille gratuit' : 'Free size exchange', highlight: false },
    { text: lang === 'fr' ? 'Garantie 90 jours' : '90-Day Money-Back Guarantee', highlight: false },
  ];

  const items = cyberWeekActive
    ? [
        {
          text: lang === 'fr' ? CYBER_WEEK.fr.bar : CYBER_WEEK.en.bar,
          highlight: true,
        },
        { text: lang === 'fr' ? '2 Achetés = 1 OFFERT' : 'Buy 2, Get 1 FREE', highlight: true },
        { text: lang === 'fr' ? 'Livraison suivie gratuite' : 'Free tracked US shipping', highlight: false },
        { text: lang === 'fr' ? 'Garantie 90 jours' : '90-Day Money-Back Guarantee', highlight: false },
      ]
    : defaultItems;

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
      style={{ '--ixbm-speed': cyberWeekActive ? '34s' : '30s' }}
      aria-label={
        cyberWeekActive
          ? (lang === 'fr' ? 'Bannière Cyber Week' : 'Cyber Week Offer Banner')
          : (lang === 'fr' ? 'Bannière offre 2 achetés 1 offert' : 'Storefront Offer Banner')
      }
    >
      <a
        href="#product"
        className="ixbm-bar__link"
        onClick={handleClick}
        aria-label={
          cyberWeekActive
            ? (lang === 'fr' ? CYBER_WEEK.fr.bar : CYBER_WEEK.en.bar)
            : (lang === 'fr' ? '2 achetés = 1 offert' : 'Buy 2, Get 1 FREE')
        }
      />
      <div className="ixbm-bar__track" aria-hidden="true">
        {[0, 1].map((runIdx) => (
          <div className="ixbm-bar__run" key={runIdx}>
            {items.map((item, idx) => (
              <span key={`r${runIdx}-${idx}`} className="ixbm-bar__segment">
                <span className={`ixbm-bar__item ${item.highlight ? 'ixbm-bar__item--hl' : ''}`}>
                  {item.text}
                </span>
                <span className="ixbm-bar__star" aria-hidden="true">
                  ✦
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>
      {cyberWeekActive && (
        <div className="ixbm-bar__cyber-dock">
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
      )}
    </aside>
  );
}
