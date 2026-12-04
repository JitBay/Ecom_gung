import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePricing } from '../../context/PricingContext.jsx';
import { CYBER_WEEK } from '../../data/offer.js';
import CyberWeekCountdown from '../ui/CyberWeekCountdown.jsx';
import { price } from '../../lib/format.js';
import './BlackFridayHero.css';

export default function BlackFridayHero({
  targetId = 'bm-deal',
  slim = false,
  showText = true,
  showChips = true,
}) {
  const { dict, lang } = useLanguage();
  const { getPricing, cyberWeekActive } = usePricing();
  const navigate = useNavigate();
  const discoveryPriceStr = price(getPricing('pack-decouverte').price);

  const renderText = slim ? false : showText;
  const renderChips = slim ? false : showChips;

  const baseOffer = dict.black_friday?.hero || {};
  const offer = cyberWeekActive
    ? {
        eyebrow: lang === 'fr' ? 'Cyber Week · Fin dimanche 7 déc. à 23h59 PT' : 'Cyber Week · Ends Sunday Dec 7, 11:59 PM PT',
        kicker: 'CYBER WEEK',
        discount: lang === 'fr' ? '-20% avec le code CYBER20' : '20% OFF with code CYBER20',
        text:
          lang === 'fr'
            ? `Utilisez le code CYBER20 pour -20% sur un article, ou profitez automatiquement de 2 achetés = 1 offert sur le pack de 3. Pack Découverte à ${discoveryPriceStr}.`
            : `Use code CYBER20 for 20% OFF at checkout, or get Buy 2, Get 1 FREE automatically on any 3-pack. Or try all 3 fits in our ${discoveryPriceStr} Discovery Pack.`,
        chips: [
          lang === 'fr' ? 'Code CYBER20 (-20%)' : 'Code CYBER20 (20% OFF)',
          lang === 'fr' ? '2 achetés = 1 offert' : 'Buy 2, Get 1 FREE',
          lang === 'fr' ? `Pack Découverte à ${discoveryPriceStr}` : `Discovery Pack at ${discoveryPriceStr}`,
          lang === 'fr' ? 'Livraison suivie gratuite' : 'Free tracked US shipping',
        ],
        cta: baseOffer.cta || (lang === 'fr' ? 'Voir nos modèles' : 'Shop the Collection'),
      }
    : {
        eyebrow:
          baseOffer.eyebrow ||
          (lang === 'fr' ? 'Offre Pack 3 · Collection Vela Sculpt™' : 'Bundle & Save · Vela Sculpt™ Collection'),
        kicker: baseOffer.kicker || (lang === 'fr' ? 'Offre Pack 3' : '3-Pack Value'),
        discount: baseOffer.discount || (lang === 'fr' ? '2 achetés = 1 offert' : 'Buy 2, Get 1 FREE'),
        text:
          lang === 'fr'
            ? `Ajoutez 3 pièces à votre panier et ne payez que 2 — appliqué automatiquement au paiement sur toutes nos coupes. Ou découvrez les 3 coupes dans notre Pack Découverte à ${discoveryPriceStr}.`
            : `Get 3 items for the price of 2 across every Vela Sculpt™ cut — applied automatically at checkout. Or try all 3 fits in our ${discoveryPriceStr} Discovery Pack.`,
        chips: [
          lang === 'fr' ? '2 achetés = 1 offert' : 'Buy 2, Get 1 FREE',
          lang === 'fr' ? `Pack Découverte à ${discoveryPriceStr}` : `Discovery Pack at ${discoveryPriceStr}`,
          lang === 'fr' ? 'Livraison suivie gratuite' : 'Free tracked US shipping',
          lang === 'fr' ? 'Échange de taille gratuit' : 'Free size exchange',
        ],
        cta: baseOffer.cta || (lang === 'fr' ? 'Voir nos modèles' : 'Shop the Collection'),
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
          {cyberWeekActive && (
            <>
              {' · '}
              <CyberWeekCountdown lang={lang} />
            </>
          )}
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
