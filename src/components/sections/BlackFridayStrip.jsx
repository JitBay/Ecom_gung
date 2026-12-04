import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './BlackFridayStrip.css';

export default function BlackFridayStrip({
  targetId = 'bestsellers',
  reversed = false,
  className = '',
}) {
  const { dict, lang } = useLanguage();
  const navigate = useNavigate();

  const items = dict.black_friday?.strip_items || [
    lang === 'fr' ? '2 Achetés = 1 OFFERT' : 'Buy 2, Get 1 FREE',
    lang === 'fr' ? 'Appliqué automatiquement au paiement' : 'Applied automatically at checkout',
    lang === 'fr' ? 'Livraison suivie gratuite' : 'Free tracked US shipping',
    lang === 'fr' ? 'Échange de taille gratuit' : 'Free size exchange',
    lang === 'fr' ? 'Garantie 90 jours' : '90-Day Money-Back Guarantee',
  ];

  const handleClick = (e) => {
    e.preventDefault();
    const el =
      document.querySelector('.bundles') ||
      document.getElementById(targetId) ||
      document.getElementById('product') ||
      document.getElementById('bestsellers');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/products')) {
      navigate('/#bestsellers');
    }
  };

  return (
    <div
      className={`ixbm-strip ${reversed ? 'ixbm-strip--rev' : ''} ${className}`}
      role="region"
      aria-label={lang === 'fr' ? 'Offre 2 achetés 1 offert' : 'Buy 2 Get 1 Free Offer Ribbon'}
    >
      <a
        href={`#${targetId}`}
        className="ixbm-strip__link"
        onClick={handleClick}
        aria-label={lang === 'fr' ? 'Voir l’offre 2 achetés 1 offert' : 'View Buy 2 Get 1 Free offer'}
      >
        <div className="ixbm-strip__band ixbm-strip__band--back" aria-hidden="true" />
        <div className="ixbm-strip__band" aria-hidden="true">
          <div className="ixbm-strip__track">
            <div className="ixbm-strip__run">
              {items.map((text, idx) => (
                <span key={`s1-${idx}`}>
                  <span className="ixbm-strip__item">{text}</span>
                  <span className="ixbm-strip__star" aria-hidden="true">·</span>
                </span>
              ))}
            </div>
            <div className="ixbm-strip__run">
              {items.map((text, idx) => (
                <span key={`s2-${idx}`}>
                  <span className="ixbm-strip__item">{text}</span>
                  <span className="ixbm-strip__star" aria-hidden="true">·</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </a>
    </div>
  );
}
