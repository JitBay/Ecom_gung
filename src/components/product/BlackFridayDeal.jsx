import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePricing } from '../../context/PricingContext.jsx';
import { CYBER_WEEK, getActiveOfferEndDate } from '../../data/offer.js';
import CyberWeekCountdown from '../ui/CyberWeekCountdown.jsx';
import { price } from '../../lib/format.js';
import './BlackFridayDeal.css';

export default function BlackFridayDeal({ model, isDiscovery = false }) {
  const { lang } = useLanguage();
  const { getPricing, cyberWeekActive } = usePricing();
  const handle = isDiscovery ? 'pack-decouverte' : (model?.handle || 'vela-sculpt-sans-manches');
  const live = getPricing(handle);
  const isPack = handle === 'pack-decouverte';
  const badgeText = lang === 'fr'
    ? (isPack ? 'Pack 3 Coupes' : 'Offre 2+1')
    : (isPack ? '3-Fit Bundle' : 'Buy 2, Get 1 Free');
  const endDate = getActiveOfferEndDate();

  let tag = '';
  let nounSingleEn = 'tank top';
  let nounPluralEn = 'tank tops';
  let nounSingleFr = 'débardeur';
  let nounPluralFr = 'débardeurs';

  if (handle === 'vela-sculpt-demi-manches') {
    tag = lang === 'fr' ? 'T-shirt demi-manches · Offre Pack 3' : 'Short Sleeves · 3-Pack Offer';
    nounSingleEn = 'shirt';
    nounPluralEn = 'shirts';
    nounSingleFr = 't-shirt';
    nounPluralFr = 't-shirts';
  } else if (handle === 'vela-sculpt-manches-longues') {
    tag = lang === 'fr' ? 'Manches longues · Offre Pack 3' : 'Long Sleeves · 3-Pack Offer';
    nounSingleEn = 'long sleeve';
    nounPluralEn = 'long sleeves';
    nounSingleFr = 'manche longue';
    nounPluralFr = 'manches longues';
  } else if (isPack) {
    tag = lang === 'fr' ? 'Pack Découverte · 3 coupes' : 'Discovery Pack · 3 Fits';
  } else {
    tag = lang === 'fr' ? 'Débardeur sans manches · Offre Pack 3' : 'Sleeveless Tank · 3-Pack Offer';
  }

  const headlinePrice = isPack
    ? price(live.price)
    : lang === 'fr'
      ? `3 pour ${price(live.threePackPrice)}`
      : `3 for ${price(live.threePackPrice)}`;

  const headlineCompare = isPack ? live.compareAt : live.threePackCompareAt;

  const rows = isPack
    ? [
        {
          lead: lang === 'fr' ? '3 coupes incluses :' : '3 fits included:',
          text:
            lang === 'fr'
              ? '1 débardeur + 1 demi-manches + 1 manches longues'
              : '1 Tank Top + 1 Short Sleeves + 1 Long Sleeves',
        },
        {
          lead: lang === 'fr' ? 'Tarif du pack :' : 'Bundle price:',
          text:
            lang === 'fr'
              ? `${price(live.price)} pour les 3 coupes ($${live.discoveryPerUnit} pièce)`
              : `${price(live.price)} for all 3 fits ($${live.discoveryPerUnit} each)`,
        },
        {
          lead: lang === 'fr' ? 'Personnalisation libre :' : 'Full customization:',
          text:
            lang === 'fr'
              ? 'sélectionnez vos tailles et couleurs par modèle'
              : 'choose size and color for each fit',
        },
      ]
    : [
        {
          lead: lang === 'fr' ? '2 achetés = 1 offert :' : 'Buy 2, Get 1 FREE:',
          text:
            lang === 'fr'
              ? `3 ${nounPluralFr} pour ${price(live.threePackPrice)} au lieu de ${price(live.threePackCompareAt)} — économisez ${price(live.threePackSavings)} ($${live.threePackPerUnit} chacun)`
              : `3 ${nounPluralEn} for ${price(live.threePackPrice)} instead of ${price(live.threePackCompareAt)} — You save ${price(live.threePackSavings)} ($${live.threePackPerUnit} each)`,
        },
        {
          lead: lang === 'fr' ? "À l'unité :" : 'Single item:',
          text:
            lang === 'fr'
              ? `1 ${nounSingleFr} pour ${price(live.price)}`
              : `1 ${nounSingleEn} for ${price(live.price)}`,
        },
        {
          lead: lang === 'fr' ? 'Livraison gratuite :' : 'Free US shipping:',
          text:
            lang === 'fr'
              ? 'suivie aux États-Unis · échange de taille gratuit'
              : 'tracked delivery · free size exchange',
        },
      ];

  const foot = isPack
    ? lang === 'fr'
      ? 'Personnalisez vos 3 coupes ci-dessous · Garantie 90 jours'
      : 'Customize your 3 fits below · 90-day money-back guarantee'
    : lang === 'fr'
      ? 'Remise appliquée automatiquement au paiement · Garantie 90 jours'
      : 'Applied automatically at checkout · 90-day money-back guarantee';

  return (
    <div className="ixbm-deal" id="bm-deal" role="note" aria-label={lang === 'fr' ? 'Offre Pack 3' : '3-Pack Bundle Offer'}>
      <div className="ixbm-deal__head">
        <span className="ixbm-deal__sale">{badgeText}</span>
        <span className="ixbm-deal__tag">{tag}</span>
      </div>
      {cyberWeekActive ? (
        <p className="ixbm-deal__end-date">
          {lang === 'fr' ? 'Cyber Week : -20% avec le code CYBER20 · Fin dimanche · ' : 'CYBER WEEK: 20% OFF with code CYBER20 · Ends Sunday · '}
          <CyberWeekCountdown lang={lang} />
        </p>
      ) : (
        endDate && (
          <p className="ixbm-deal__end-date">
            {lang === 'fr' ? 'Offre valable jusqu’au ' : 'Offer ends '}
            {endDate.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { month: 'short', day: 'numeric' })}
          </p>
        )
      )}
      <div className="ixbm-deal__price-row">
        <p className="ixbm-deal__big">{headlinePrice}</p>
        {headlineCompare && headlineCompare > (isPack ? live.price : live.threePackPrice) && (
          <s className="ixbm-deal__compare">{price(headlineCompare)}</s>
        )}
      </div>
      <ul className="ixbm-deal__rows">
        {rows.map((r) => (
          <li key={r.lead}>
            <strong>{r.lead}</strong> {r.text}
          </li>
        ))}
      </ul>
      <p className="ixbm-deal__foot">{foot}</p>
    </div>
  );
}
