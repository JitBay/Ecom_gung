import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../ui/Icon.jsx';
import { colorHex, getColorImages, getLocalizedProduct, getProduct } from '../../data/catalog.js';
import { useCart } from '../../context/CartContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePricing } from '../../context/PricingContext.jsx';
import { price } from '../../lib/format.js';
import { buildSingleLine, getDistinctSizes, getOfferNudge, marginalCost } from '../../lib/cartIntelligence.js';
import './CartSmartSuggestions.css';

/**
 * Rule-based cart helper rendered inside CartDrawer:
 *  1. One-tap add to reach the next free item (Buy 2, Get 1)
 *  2. Mixed-size check (helps prevent returns)
 */
export default function CartSmartSuggestions() {
  const { lines, add, setOpen } = useCart();
  const { t, lang } = useLanguage();
  const { getPricing } = usePricing();
  const fr = lang === 'fr';

  const nudge = useMemo(() => getOfferNudge(lines), [lines]);
  const sizes = useMemo(() => getDistinctSizes(lines), [lines]);

  if (lines.length === 0) return null;
  if (!nudge && sizes.length < 2) return null;

  const onAdd = (opt) => {
    const pricing = getPricing(opt.handle);
    add(buildSingleLine(opt, { lang, t, pricing, colorHex }));
  };

  return (
    <section className="cart-smart" aria-label={fr ? 'Suggestions pour votre panier' : 'Cart suggestions'}>
      {nudge && (
        <div className="cart-smart__nudge">
          <p className="cart-smart__title">
            {nudge.unitsToFree === 1
              ? fr
                ? 'Ajoutez un 3ème article : 2 achetés = 1 OFFERT'
                : 'Add a 3rd item: Buy 2, Get 1 FREE'
              : fr
                ? 'Encore 2 articles et le moins cher est OFFERT'
                : '2 more items and the cheapest one is FREE'}
          </p>
          <ul className="cart-smart__options">
            {nudge.options.map((opt) => {
              const product = getProduct(opt.handle);
              const loc = getLocalizedProduct(product, lang);
              const img = getColorImages(product, opt.color)[0] || product.images?.[0];
              const unitPrice = getPricing(opt.handle).price;
              const extra = marginalCost(lines, unitPrice);
              const isFree = extra < 0.01;
              const colorLabel = t('color_names.' + opt.color, opt.color);
              return (
                <li key={`${opt.kind}-${opt.handle}`} className="cart-smart__option">
                  <img src={img} alt="" width="44" height="44" loading="lazy" decoding="async" />
                  <div className="cart-smart__option-info">
                    <strong>{loc.shortTitle || loc.title}</strong>
                    <span>
                      {colorLabel} / {opt.size}
                      {opt.kind === 'same' && (fr ? ' · le même' : ' · same again')}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="cart-smart__add"
                    onClick={() => onAdd(opt)}
                    aria-label={`${fr ? 'Ajouter' : 'Add'} ${loc.shortTitle || loc.title} ${colorLabel} ${opt.size}`}
                  >
                    {isFree ? (
                      fr ? 'Ajouter · OFFERT' : 'Add · FREE'
                    ) : (
                      <>
                        <Icon name="plus" size={12} /> {price(extra)}
                        {extra < unitPrice && <s className="cart-smart__was">{price(unitPrice)}</s>}
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {sizes.length >= 2 && (
        <p className="cart-smart__sizes">
          {fr
            ? `Tailles différentes dans votre panier (${sizes.join(', ')}). C’est pour plusieurs personnes ? Parfait. Sinon, `
            : `Your cart has different sizes (${sizes.join(', ')}). Buying for more than one person? Great. If not, `}
          <Link to="/pages/guide-tailles" onClick={() => setOpen(false)}>
            {fr ? 'vérifiez le guide des tailles' : 'check the size guide'}
          </Link>
          .
        </p>
      )}
    </section>
  );
}
