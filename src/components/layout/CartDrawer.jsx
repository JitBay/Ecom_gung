import { useEffect, useMemo, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import CopyCodeButton from '../ui/CopyCodeButton.jsx';
import { CYBER_WEEK } from '../../data/offer.js';
import { colorHex, getLocalizedProduct, getProduct, matchProductColor } from '../../data/catalog.js';
import { useCart } from '../../context/CartContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePricing } from '../../context/PricingContext.jsx';
import { useLockScroll } from '../../lib/hooks.js';
import { price } from '../../lib/format.js';
import { getInstantCheckoutUrl } from '../../lib/shopify.js';
import { getEstimatedDeliveryRange } from '../../lib/shipping.js';
import CartSmartSuggestions from './CartSmartSuggestions.jsx';
import './CartDrawer.css';

export default function CartDrawer() {
  const { lines, open, setOpen, setQty, removeLine, total, displayTotal, count, checkout, isCheckingOut, returnVersion, shopifyCart, lastReplace, keepBoth } = useCart();
  const { t, lang } = useLanguage();

  // Short "Black / M" style summary of a line's chosen options
  const summarize = (line) => {
    if (!line) return '';
    if (Array.isArray(line.chosenVariants) && line.chosenVariants.length > 0) {
      const parts = line.chosenVariants.map(
        (cv) => `${t('color_names.' + cv.color, cv.color)} / ${cv.size}`
      );
      return [...new Set(parts)].join(', ');
    }
    return line.detail || '';
  };
  const replacedNow = lastReplace ? lines.find((l) => l.id === lastReplace.currentId) : null;
  const { getPricing, cyberWeekActive } = usePricing();
  const discoveryPrice = getPricing('pack-decouverte').price;
  useLockScroll(open);

  // Total individual garments in cart (a 3-pack counts as 3 items)
  const totalGarments = useMemo(() => {
    return lines.reduce((acc, l) => {
      let multiplier = 1;
      if (l.isDiscoveryPack || l.isTwoPlusOne || l.bundleId === 3 || String(l.bundleId) === '3') {
        multiplier = 3;
      } else {
        multiplier = l.paidQty || 1;
      }
      return acc + multiplier * (l.qty || 1);
    }, 0);
  }, [lines]);

  // Calculate subtotal that matches Shopify Checkout's automatic 2+1 discount
  const estimatedSubtotal = useMemo(() => {
    if (shopifyCart && typeof shopifyCart.subtotal === 'number' && shopifyCart.subtotal > 0) {
      return shopifyCart.subtotal;
    }
    let singleUnits = [];
    let bundleTotal = 0;
    lines.forEach((l) => {
      const qty = l.qty || 1;
      if (l.isTwoPlusOne || l.bundleId === 3 || String(l.bundleId) === '3' || l.isDiscoveryPack) {
        bundleTotal += l.price * qty;
      } else {
        for (let i = 0; i < qty; i += 1) {
          singleUnits.push(l.price);
        }
      }
    });
    if (singleUnits.length >= 3) {
      singleUnits.sort((a, b) => a - b);
      const freeCount = Math.floor(singleUnits.length / 3);
      const paidSingles = singleUnits.slice(freeCount).reduce((s, p) => s + p, 0);
      return Math.round((bundleTotal + paidSingles) * 100) / 100;
    }
    return displayTotal ?? total;
  }, [lines, shopifyCart, displayTotal, total]);

  // Total compare-at value across all cart items: compareAt x quantity
  const totalCompareAt = useMemo(() => {
    const sum = lines.reduce((acc, l) => {
      const qty = l.qty || 1;
      const isTwoPlusOne = Boolean(l.isTwoPlusOne || l.bundleId === 3 || String(l.bundleId) === '3');
      let lineCompare = l.compareAt;
      if (!lineCompare || lineCompare <= l.price) {
        if (isTwoPlusOne) {
          const singleBase = l.unitCompareAt || l.unitPrice || l.price / 2;
          lineCompare = singleBase * 3;
        } else {
          lineCompare = l.price;
        }
      }
      return acc + lineCompare * qty;
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [lines]);

  // "You save" = (compare-at x quantity) - amount paid
  const totalSavings = useMemo(() => {
    if (totalCompareAt <= estimatedSubtotal) return 0;
    return Math.round((totalCompareAt - estimatedSubtotal) * 100) / 100;
  }, [totalCompareAt, estimatedSubtotal]);

  const hasOnlyDiscovery = lines.length > 0 && lines.every((l) => l.isDiscoveryPack);

  let progress = 0;
  let progressText = '';

  if (totalGarments <= 0) {
    progress = 0;
    progressText = lang === 'fr'
      ? '2 achetés = 1 OFFERT — 3 articles pour le prix de 2'
      : 'Buy 2, Get 1 FREE — 3 items for the price of 2';
  } else if (hasOnlyDiscovery) {
    progress = 100;
    progressText = lang === 'fr'
      ? `Pack Découverte (3 coupes) inclus — ${price(discoveryPrice)}`
      : `Discovery Pack (3 fits) included — ${price(discoveryPrice)}`;
  } else if (totalGarments === 1) {
    progress = 34;
    progressText = lang === 'fr'
      ? '1 sur 3 articles — Ajoutez 2 articles pour en avoir 1 OFFERT'
      : '1 of 3 items — Add 2 more to get 1 FREE';
  } else if (totalGarments === 2) {
    progress = 68;
    progressText = lang === 'fr'
      ? '2 sur 3 articles — Ajoutez votre 3ème article, il est OFFERT'
      : '2 of 3 items — Add your 3rd item, it’s FREE';
  } else {
    progress = 100;
    const primaryHandle =
      lines.find((l) => l.handle && l.handle !== 'pack-decouverte')?.handle ||
      lines[0]?.handle ||
      '';

    let freeNounEn = 'tank';
    let freeNounFr = 'débardeur';
    if (primaryHandle === 'vela-sculpt-demi-manches') {
      freeNounEn = 'shirt';
      freeNounFr = 't-shirt';
    } else if (primaryHandle === 'vela-sculpt-manches-longues') {
      freeNounEn = 'long sleeve';
      freeNounFr = 'manches longues';
    }

    progressText = lang === 'fr'
      ? `Offre 2+1 débloquée — Votre 3ème ${freeNounFr} est OFFERT`
      : `Buy 2, Get 1 FREE unlocked — Your 3rd ${freeNounEn} is FREE`;
  }

  const [showDirectFallback, setShowDirectFallback] = useState(false);

  // Only show the manual direct checkout fallback link if checkout navigation genuinely
  // stalls for > 3.5s (never flash "Doesn't load?" immediately on click).
  useEffect(() => {
    if (!isCheckingOut) {
      setShowDirectFallback(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setShowDirectFallback(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [isCheckingOut]);

  useEffect(() => {
    const clearFallback = () => setShowDirectFallback(false);
    window.addEventListener('pageshow', clearFallback);
    window.addEventListener('focus', clearFallback);
    return () => {
      window.removeEventListener('pageshow', clearFallback);
      window.removeEventListener('focus', clearFallback);
    };
  }, []);

  const instantCheckoutUrl =
    lines.length > 0 ? getInstantCheckoutUrl(lines, { locale: lang, shopifyCart }) : '';

  return (
    <div className={`cart-backdrop ${open ? 'is-open' : ''}`} onClick={() => setOpen(false)}>
      <aside className="cart" onClick={(e) => e.stopPropagation()} aria-label={t('cart.title')}>
        <header className="cart__head">
          <h2>
            {t('cart.title')} ({count})
          </h2>
          <button onClick={() => setOpen(false)} aria-label={t('cart.close')}>
            <Icon name="close" size={24} />
          </button>
        </header>

        <div className="cart__ship">
          <p className="cart__progress-text">
            <strong>{progressText}</strong>
          </p>
          <i>
            <i style={{ width: `${progress}%` }} />
          </i>
          {lines.length > 0 && (
            <p className="cart__deadline">
              {lang === 'fr' ? 'Livraison estimée : ' : 'Estimated delivery: '}
              {getEstimatedDeliveryRange(lang)}
            </p>
          )}
        </div>

        {lastReplace && replacedNow && (
          <div className="cart__updated" role="status">
            <p>
              <Icon name="check" size={14} />{' '}
              {lang === 'fr' ? 'Article mis à jour : ' : 'Item updated: '}
              <strong>{summarize(replacedNow)}</strong>
            </p>
            <button type="button" onClick={keepBoth}>
              {lang === 'fr'
                ? `Garder aussi ${summarize(lastReplace.previous)}`
                : `Keep ${summarize(lastReplace.previous)} too`}
            </button>
          </div>
        )}

        {lines.length === 0 ? (
          <div className="cart__empty">
            <Icon name="bag" size={40} strokeWidth={1.2} />
            <p>{t('cart.empty_title')}</p>
            <button className="btn btn--dark" onClick={() => setOpen(false)}>
              {t('cart.empty_btn')}
            </button>
          </div>
        ) : (
          <ul className="cart__lines">
            {lines.map((l) => (
              <li key={l.id}>
                <div className="cart__thumb">
                  <img
                    src={l.image || '/images/image page produit/sans-manche/1.webp'}
                    alt={l.title}
                    width="68"
                    height="68"
                    loading="lazy"
                    decoding="async"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <div className="cart__info">
                  <strong>{l.title}</strong>
                  {Array.isArray(l.chosenVariants) && l.chosenVariants.length > 0 ? (
                    <ul className="cart__variants-list">
                      {l.chosenVariants.map((cv, idx) => {
                        const cutProd = getProduct(cv.handle || l.handle);
                        const locCut = getLocalizedProduct(cutProd, lang);
                        const matchedColor = matchProductColor(cutProd?.colors || [], cv.color);
                        const colorLabel = t('color_names.' + matchedColor, matchedColor || cv.color);
                        const hex = colorHex[matchedColor] || colorHex[cv.color] || '#1a1a1a';
                        const isFreeItem =
                          Boolean(l.isTwoPlusOne || l.bundleId === 3 || String(l.bundleId) === '3') &&
                          idx === 2;
                        return (
                          <li key={idx} className="cart__variant-pill">
                            <span className="cart__variant-dot" style={{ background: hex }} aria-hidden="true" />
                            <span>
                              {l.isDiscoveryPack ? `${locCut.shortTitle} · ` : `#${idx + 1} · `}
                              {colorLabel} / {cv.size}
                            </span>
                            {isFreeItem && (
                              <em className="cart__variant-free">{lang === 'fr' ? 'OFFERT' : 'FREE'}</em>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <span>{l.detail}</span>
                  )}
                  <div className="cart__line-controls">
                    <div className="qty">
                      <button
                        type="button"
                        onClick={() => setQty(l.id, l.qty - 1)}
                        aria-label={lang === 'fr' ? 'Diminuer la quantité' : 'Decrease quantity'}
                      >
                        <Icon name="minus" size={14} />
                      </button>
                      <span>{l.qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty(l.id, l.qty + 1)}
                        aria-label={lang === 'fr' ? 'Augmenter la quantité' : 'Increase quantity'}
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="cart__remove-btn"
                      onClick={() => removeLine(l.id)}
                      aria-label={`${t('cart.remove')} ${l.title}`}
                    >
                      {t('cart.remove')}
                    </button>
                  </div>
                </div>
                <div className="cart__price">
                  <strong>{price(l.price * l.qty)}</strong>
                  {l.compareAt && l.compareAt > l.price && (
                    <s>{price(l.compareAt * l.qty)}</s>
                  )}
                </div>
              </li>
            ))}
            <li className="cart__smart-slot">
              <CartSmartSuggestions />
            </li>
          </ul>
        )}

        {lines.length > 0 && (
          <footer className="cart__foot" key={returnVersion}>
            {totalSavings > 0 && (
              <p className="cart__savings-row">
                <span>{lang === 'fr' ? 'Vous économisez' : 'You save'}</span>
                <strong className="cart__savings-amount">−{price(totalSavings)}</strong>
              </p>
            )}
            <p className="cart__subtotal-row">
              <span>{t('cart.subtotal')}</span>
              <span className="cart__subtotal-values">
                {totalCompareAt > estimatedSubtotal && (
                  <s className="cart__subtotal-compare">{price(totalCompareAt)}</s>
                )}
                <strong>{price(estimatedSubtotal)}</strong>
              </span>
            </p>

            {cyberWeekActive && (
              <div className="cart__cyber-banner">
                <span>
                  {lang === 'fr' ? CYBER_WEEK.fr.bar : CYBER_WEEK.en.bar}
                </span>
                <CopyCodeButton
                  code={CYBER_WEEK.code}
                  lang={lang}
                  compact
                  className="cart__cyber-copy-btn"
                />
              </div>
            )}

            <button
              type="button"
              className={`btn btn--dark btn--block ${isCheckingOut ? 'is-loading' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                if (isCheckingOut) return;
                checkout();
              }}
              disabled={isCheckingOut}
            >
              <Icon name="lock" size={16} />{' '}
              {isCheckingOut
                ? lang === 'fr'
                  ? 'Redirection vers Shopify...'
                  : 'Redirecting to Shopify...'
                : t('cart.checkout')}
            </button>
            {showDirectFallback && instantCheckoutUrl && (
              <a
                href={instantCheckoutUrl}
                className="cart__direct-link"
                target="_self"
                rel="noreferrer"
              >
                {lang === 'fr'
                  ? 'Ne charge pas ? Cliquez ici pour le paiement direct'
                  : "Doesn't load? Click here for direct checkout"}
              </a>
            )}
            <small>
              {lang === 'fr'
                ? 'Livraison US gratuite (4–6 j ouvrés) · Garantie 90 jours · Paiement Shopify'
                : 'Free tracked US shipping (4–6 business days) · 90-Day Guarantee'}
            </small>
          </footer>
        )}
      </aside>
    </div>
  );
}
