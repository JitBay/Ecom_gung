import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './BlackFridayHero.css';

export default function BlackFridayHero({
  targetId = 'bm-deal',
  slim = false,
  showText = true,
  showChips = true,
}) {
  const { dict, lang } = useLanguage();
  const navigate = useNavigate();

  const renderText = slim ? false : showText;
  const renderChips = slim ? false : showChips;

  const offer = dict.black_friday?.hero || {
    eyebrow: lang === 'fr' ? 'Offre Pack 3 · Collection Vela Sculpt™' : 'Bundle & Save · Vela Sculpt™ Collection',
    kicker: lang === 'fr' ? 'Offre permanente' : '3-Pack Value',
    discount: lang === 'fr' ? '2 achetés = 1 offert' : 'Buy 2, Get 1 FREE',
    regularPrice: '',
    text:
      lang === 'fr'
        ? 'Ajoutez 3 pièces à votre panier et ne payez que 2 — appliqué automatiquement au paiement sur toutes nos coupes.'
        : 'Get 3 items for the price of 2 across every Vela Sculpt™ cut — applied automatically at checkout.',
    chips: [
      lang === 'fr' ? '2 achetés = 1 offert' : 'Buy 2, Get 1 FREE',
      lang === 'fr' ? 'Pack Découverte à 44,99 $' : 'Discovery Pack at $44.99',
      lang === 'fr' ? 'Livraison suivie gratuite' : 'Free tracked US shipping',
      lang === 'fr' ? 'Échange de taille gratuit' : 'Free size exchange',
    ],
    cta: lang === 'fr' ? 'Voir nos modèles' : 'Shop the Collection',
  };

  const handleScrollToDeal = (e) => {
    e.preventDefault();
    const el =
      document.getElementById(targetId) ||
      document.querySelector('.bundles') ||
      document.getElementById('bestsellers') ||
      document.getElementById('product');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate('/#bestsellers');
    }
  };

  return (
    <section
      className={`ixbm-hero ixbm-hero--compact ${slim ? 'ixbm-hero--slim' : ''}`}
      aria-label={lang === 'fr' ? 'Offre Pack 3' : '3-Pack Bundle Offer'}
    >
      <div className="ixbm-hero__content">
        <span className="ixbm-hero__eyebrow">
          <i aria-hidden="true" />
          {offer.eyebrow}
        </span>
        <h2 className="ixbm-hero__title">
          <span className="ixbm-hero__kicker">{offer.kicker}</span>
          <div className="ixbm-hero__price-lockup">
            <span className="ixbm-hero__big">{offer.discount}</span>
          </div>
        </h2>
        {renderText && offer.text && <p className="ixbm-hero__text">{offer.text}</p>}
        {renderChips && offer.chips && offer.chips.length > 0 && (
          <ul className="ixbm-hero__chips">
            {offer.chips.map((chip, idx) => (
              <li key={idx}>{chip}</li>
            ))}
          </ul>
        )}
        <div className="ixbm-hero__btns">
          <a
            className="ixbm-btn ixbm-btn--gold"
            href={`#${targetId}`}
            onClick={handleScrollToDeal}
          >
            {offer.cta}
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    </section>
  );
}
