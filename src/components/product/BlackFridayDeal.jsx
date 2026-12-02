import { useLanguage } from '../../context/LanguageContext.jsx';
import { getActiveOfferEndDate } from '../../data/offer.js';
import './BlackFridayDeal.css';

export default function BlackFridayDeal({ model, isDiscovery = false }) {
  const { dict, lang } = useLanguage();
  const handle = isDiscovery ? 'pack-decouverte' : (model?.handle || 'vela-sculpt-sans-manches');
  const dealsMap = dict.black_friday?.deals_by_handle || {};
  const d = dealsMap[handle] || dealsMap['vela-sculpt-sans-manches'] || {};
  const isPack = handle === 'pack-decouverte';
  const badgeText = lang === 'fr' ? (isPack ? 'Pack 3 Coupes' : 'Offre 2+1') : (isPack ? '3-Fit Bundle' : 'Buy 2, Get 1 Free');
  const endDate = getActiveOfferEndDate();

  return (
    <div className="ixbm-deal" id="bm-deal" role="note" aria-label={lang === 'fr' ? 'Offre Pack 3' : '3-Pack Bundle Offer'}>
      <div className="ixbm-deal__head">
        <span className="ixbm-deal__sale">{badgeText}</span>
        <span className="ixbm-deal__tag">{d.tag}</span>
      </div>
      {endDate && (
        <p className="ixbm-deal__end-date">
          {lang === 'fr' ? 'Offre valable jusqu’au ' : 'Offer ends '}
          {endDate.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { month: 'short', day: 'numeric' })}
        </p>
      )}
      <div className="ixbm-deal__price-row">
        <p className="ixbm-deal__big">{d.big}</p>
      </div>
      <ul className="ixbm-deal__rows">
        {d.row1_lead && (
          <li>
            <strong>{d.row1_lead}</strong> {d.row1_text}
          </li>
        )}
        {d.row2_lead && (
          <li>
            <strong>{d.row2_lead}</strong> {d.row2_text}
          </li>
        )}
        {d.row3_lead && (
          <li>
            <strong>{d.row3_lead}</strong> {d.row3_text}
          </li>
        )}
      </ul>
      <p className="ixbm-deal__foot">{d.foot}</p>
    </div>
  );
}
