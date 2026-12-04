import { useEffect, useState, lazy, Suspense } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Accordion from '../components/ui/Accordion.jsx';
import Icon from '../components/ui/Icon.jsx';
import JudgeMeBadge from '../components/reviews/JudgeMeBadge.jsx';
import Gallery from '../components/product/Gallery.jsx';
import SizeFinder from '../components/product/SizeFinder.jsx';
import BlackFridayStrip from '../components/sections/BlackFridayStrip.jsx';
import CameraRolls from '../components/sections/CameraRolls.jsx';
import ProductSection from '../components/product/ProductSection.jsx';
import NotFound from './NotFound.jsx';
import ErrorBoundary from '../components/ui/ErrorBoundary.jsx';
import LazyMount from '../components/ui/LazyMount.jsx';
import { colorHex, collectionUrl, getProduct, getLocalizedProduct, getColorImages, matchProductColor } from '../data/catalog.js';
import { brand } from '../data/site.js';
import { fabric, shipping } from '../data/product.js';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { usePricing } from '../context/PricingContext.jsx';
import { price } from '../lib/format.js';
import { SHOPIFY_PRODUCT_GIDS, trackShopifyProductView } from '../lib/shopifyAnalytics.js';
import { resolveShopifyVariantId } from '../lib/shopify.js';
import { lazyRetry } from '../lib/lazyRetry.js';
import { CYBER_WEEK } from '../data/offer.js';
import CyberWeekCountdown from '../components/ui/CyberWeekCountdown.jsx';
import './ProductPage.css';

const PackDecouverteLanding = lazyRetry(() => import('./PackDecouverteLanding.jsx'), 'pack_decouverte');
const ProductVideoSection = lazyRetry(() => import('../components/product/ProductVideoSection.jsx'), 'prod_video');
const RelatedProducts = lazyRetry(() => import('../components/sections/RelatedProducts.jsx'), 'related_prod');
const VideoTestimonials = lazyRetry(() => import('../components/sections/VideoTestimonials.jsx'), 'video_test');
const QualitySection = lazyRetry(() => import('../components/sections/QualitySection.jsx'), 'quality');
const Faq = lazyRetry(() => import('../components/sections/Faq.jsx'), 'faq');
const CustomerReviews = lazyRetry(() => import('../components/sections/CustomerReviews.jsx'), 'cust_reviews');

/**
 * Dedicated high-conversion sales landing for all cuts (Sans Manches, Demi-Manches, Manches Longues)
 */
function DedicatedProductPage({ product }) {
  const navigate = useNavigate();
  const { lang, t, dict } = useLanguage();
  const { getPricing, cyberWeekActive } = usePricing();
  const trustItems = dict.home?.trust || [];
  const handle = product?.handle || 'vela-sculpt-sans-manches';
  const localized = getLocalizedProduct(product, lang);
  const livePricing = getPricing(handle);
  const isSleeveless = handle === 'vela-sculpt-sans-manches';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const title = lang === 'en'
      ? `${localized.title} | Men's Compression & Posture Shirt — ZVAR`
      : `${localized.title} | T-Shirt Gainant & Posture Homme — ZVAR`;
    const desc = lang === 'en'
      ? `Men's ergonomic slimming compression top by ZVAR. Visually streamline your silhouette under clothes with comfortable all-day posture support. 90-Day Guarantee.`
      : `Le T-shirt de compression gainant ergonomique pour homme par ZVAR. Lissez visuellement votre silhouette sous les vêtements avec un maintien postural confortable au quotidien. Garantie 90 jours.`;

    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', desc);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', desc);

    // JSON-LD Structured Data
    const scriptId = 'product-jsonld';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: localized.title,
      image: ['https://www.zvar-shop.com/images/image page produit/sans-manche/1.webp'],
      description: desc,
      brand: {
        '@type': 'Brand',
        name: 'ZVAR',
      },
      offers: {
        '@type': 'Offer',
        url: `https://www.zvar-shop.com/products/${handle}`,
        priceCurrency: 'USD',
        price: String(livePricing.price),
        priceValidUntil: '2026-12-31',
        availability: 'https://schema.org/InStock',
        seller: {
          '@type': 'Organization',
          name: 'ZVAR',
        },
      },
    });
  }, [lang, localized.title, handle, livePricing.price]);

  return (
    <div className={`product-page-wrap ${handle}-product ${isSleeveless ? 'sleeveless-product' : ''}`}>
      {/* THIN OFFER ANNOUNCEMENT STRIP */}
      <div
        className="product-page__thin-banner"
        onClick={() => {
          const target = document.querySelector('.bundles') || document.getElementById('product');
          if (target) target.scrollIntoView({ behavior: 'smooth' });
        }}
        style={{ cursor: 'pointer' }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const target = document.querySelector('.bundles') || document.getElementById('product');
            if (target) target.scrollIntoView({ behavior: 'smooth' });
          }
        }}
        aria-label={lang === 'fr' ? 'Accéder aux offres' : 'View bundle offer'}
      >
        {cyberWeekActive ? (
          <>
            <strong>{lang === 'fr' ? CYBER_WEEK.fr.bar : CYBER_WEEK.en.bar}</strong>
            <span className="product-page__thin-note">
              · {lang === 'fr' ? CYBER_WEEK.fr.endsIn : CYBER_WEEK.en.endsIn}{' '}
              <CyberWeekCountdown lang={lang} />
            </span>
          </>
        ) : (
          <>
            <strong>{lang === 'fr' ? '2 achetés = 1 OFFERT' : 'Buy 2, Get 1 FREE'}</strong>
            <span className="product-page__thin-note">
              {lang === 'fr'
                ? '· Appliqué automatiquement au paiement · Livraison US gratuite'
                : '· Applied automatically at checkout · Free tracked US shipping'}
            </span>
          </>
        )}
      </div>

      {/* 1. MAIN PRODUCT CONFIGURATOR & BUNDLE BUILDER (ABOVE THE FOLD: PHOTO, PRICE, SIZE, ATC) */}
      <ProductSection
        initialModelHandle={handle}
        showModelSelector={true}
        onModelChange={(newHandle) => {
          if (newHandle && newHandle !== handle) {
            navigate(`/products/${newHandle}`);
          }
        }}
      />

      {/* 2. LIFESTYLE CAMERA ROLLS WITH CUSTOMER PHOTOS */}
      {isSleeveless && (
        <ErrorBoundary fallback={null}>
          <CameraRolls limit={5} />
        </ErrorBoundary>
      )}

      {/* 3. REAL-WORLD PRODUCT VIDEO DEMO: ONLY FOR SLEEVELESS */}
      {isSleeveless && (
        <LazyMount minHeight={260} id="video-demo">
          <ErrorBoundary fallback={null}>
            <Suspense fallback={<div style={{ minHeight: '260px' }} />}>
              <ProductVideoSection modelHandle={handle} />
            </Suspense>
          </ErrorBoundary>
        </LazyMount>
      )}

      {/* OFFER RIBBON */}
      <LazyMount minHeight={96}>
        <BlackFridayStrip targetId="bm-deal" reversed={true} />
      </LazyMount>

      {/* 4. OTHER ERGONOMIC FITS */}
      <LazyMount minHeight={320}>
        <ErrorBoundary fallback={null}>
          <Suspense fallback={<div style={{ minHeight: '320px' }} />}>
            <RelatedProducts exclude={handle} />
          </Suspense>
        </ErrorBoundary>
      </LazyMount>

      {/* 5. VIDEO TESTIMONIALS (empty slot until real UGC added) */}
      <LazyMount minHeight={0}>
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <VideoTestimonials />
          </Suspense>
        </ErrorBoundary>
      </LazyMount>

      {/* 6. QUALITY & TECHNOLOGY BREAKDOWN */}
      {isSleeveless && (
        <LazyMount minHeight={420}>
          <ErrorBoundary fallback={null}>
            <Suspense fallback={<div style={{ minHeight: '420px' }} />}>
              <QualitySection />
            </Suspense>
          </ErrorBoundary>
        </LazyMount>
      )}

      {/* 7. FAQ */}
      <LazyMount minHeight={280} id="faq">
        <ErrorBoundary fallback={null}>
          <Suspense fallback={<div style={{ minHeight: '280px' }} />}>
            <Faq />
          </Suspense>
        </ErrorBoundary>
      </LazyMount>

      {/* 8. REAL CUSTOMER REVIEWS (JUDGE.ME) */}
      <LazyMount minHeight={240} id="reviews">
        <ErrorBoundary fallback={null}>
          <Suspense fallback={<div style={{ minHeight: '240px' }} />}>
            <CustomerReviews handle={handle} productTitle={localized.title} />
          </Suspense>
        </ErrorBoundary>
      </LazyMount>

      {/* 9. TRUST BADGES STRIP */}
      <section className="ionix-trust" aria-label={t('home.trust_title')}>
        <div className="ionix-trust__inner">
          <div className="ionix-trust__item">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2L3 7v5c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
              <path d="M8.5 12.5l2.5 2.5 5-5" />
            </svg>
            <div className="ionix-trust__t">{trustItems[0]?.title}</div>
            <p className="ionix-trust__d">{trustItems[0]?.desc}</p>
          </div>

          <div className="ionix-trust__item">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 2.6-6.4" />
              <path d="M3 4v5h5" />
            </svg>
            <div className="ionix-trust__t">{trustItems[1]?.title}</div>
            <p className="ionix-trust__d">{trustItems[1]?.desc}</p>
          </div>

          <div className="ionix-trust__item">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
            <div className="ionix-trust__t">{trustItems[2]?.title}</div>
            <p className="ionix-trust__d">{trustItems[2]?.desc}</p>
          </div>

          <div className="ionix-trust__item">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="1" y="3" width="15" height="13" />
              <polygon points="16 8 20 8 23 11 23 16 16 16 8" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <div className="ionix-trust__t">{trustItems[3]?.title}</div>
            <p className="ionix-trust__d">{trustItems[3]?.desc}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Standard product page layout (kept for fallback)
 */
function ClassicProductPage({ product }) {
  const { lang, t } = useLanguage();
  const { getPricing } = usePricing();
  const [searchParams] = useSearchParams();
  const paramColor = searchParams.get('color');
  const localized = getLocalizedProduct(product, lang);
  const livePricing = getPricing(product?.handle);
  const [color, setColor] = useState(product?.colors?.[0] || 'Noir');
  const [size, setSize] = useState('L');
  const [qty, setQty] = useState(1);
  const [sizeOpen, setSizeOpen] = useState(false);
  const { add } = useCart();

  useEffect(() => {
    if (!product) return;
    const finalColor = matchProductColor(product.colors, paramColor);
    setColor(finalColor);
    setSize('L');
    setQty(1);

    // FIX #4 — Wait one frame so <title> is updated before reading document.title
    const raf = requestAnimationFrame(() => {
      trackShopifyProductView({
        handle: product.handle,
        productGid: SHOPIFY_PRODUCT_GIDS[product.handle] || SHOPIFY_PRODUCT_GIDS['vela-sculpt-sans-manches'],
        variantGid: resolveShopifyVariantId({ handle: product.handle, color: finalColor, size: 'L' }),
        name: localized.title || product.title,
        variantName: finalColor,
        price: String(livePricing.price),
        quantity: 1,
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [product?.handle, paramColor, livePricing.price]);

  const handleSelectColor = (c) => {
    setColor(c);
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        params.set('color', c);
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      } catch (err) { }
    }
  };

  const currentImages = product ? getColorImages(product, color) : [];

  const addToCart = () => {
    const detail = `${t('color_names.' + color, color)} / ${size}`;
    add({
      id: `${product.handle}-${color}-${size}`,
      handle: product.handle,
      title: localized.title,
      detail,
      image: currentImages[0] || product.images[0],
      color: colorHex[color] || '#1a1a1a',
      price: livePricing.price,
      compareAt: livePricing.compareAt || null,
      unitPrice: livePricing.price,
      unitCompareAt: livePricing.compareAt || null,
      freeShipping: true,
      qty,
    }, { replace: true });
  };

  const details = [
    {
      title: lang === 'fr' ? 'Caractéristiques techniques & matière' : 'Technical Specifications & Fabric',
      content: (
        <div className="details">
          <ul className="details__tech-list" style={{ paddingLeft: 18, lineHeight: 1.6, marginBottom: 16 }}>
            {product.technicalDetails?.map((tItem) => (
              <li key={tItem.label} style={{ marginBottom: 6 }}>
                <strong>{tItem.label} :</strong> {tItem.desc}
              </li>
            ))}
          </ul>
          <dl className="details__specs">
            {fabric.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ),
    },
    {
      title: lang === 'fr' ? 'Usage & profil morphologique recommandé' : 'Usage & Target Profile',
      content: (
        <div className="details">
          <p>
            <strong>{lang === 'fr' ? 'Usage optimal :' : 'Optimal usage:'}</strong> {product.usage}
          </p>
          <p style={{ marginTop: 8 }}>
            <strong>{lang === 'fr' ? 'Profil cible :' : 'Target profile:'}</strong> {product.targetAvatar}
          </p>
        </div>
      ),
    },
    {
      title: lang === 'fr' ? 'Expédition & garantie satisfait ou remboursé de 90 jours' : 'Shipping & 90-Day Money-Back Guarantee',
      content: (
        <div className="details">
          <ul className="details__list">
            {shipping.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p style={{ marginTop: 10 }}>{shipping.returns}</p>
        </div>
      ),
    },
  ];

  return (
    <>
      <section className="pp container">

        <div className="pp__gallery-col">
          <Gallery images={currentImages} title={localized.title} activeColor={color} />
        </div>

        <div className="pp__info">
          {localized.badge && (
            <span className="card__badge" style={{ position: 'static', display: 'inline-block', marginBottom: 8 }}>
              {localized.badge}
            </span>
          )}
          <h1 className="pp__title">{localized.title}</h1>
          <div className="pp__rating">
            <JudgeMeBadge handle={product.handle} />
          </div>

          <p className="pp__tagline" style={{ color: 'var(--muted)', fontSize: 15, marginBottom: 14 }}>
            {localized.tagline}
          </p>

          <p className="pp__price">
            <strong>{price(livePricing.price)}</strong>
            {livePricing.compareAt && livePricing.compareAt > livePricing.price && (
              <s>{price(livePricing.compareAt)}</s>
            )}
          </p>

          {product.colors && product.colors.length > 0 && (
            <div className="pp__color-picker">
              <div className="pp__color-header">
                <span className="pp__color-label">
                  {t('product_page.color_label')} <strong>{t('color_names.' + color, color)}</strong>
                </span>
              </div>
              <div className="pp__swatches">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`pp__swatch-btn ${c === color ? 'is-active is-selected' : ''}`}
                    onClick={() => handleSelectColor(c)}
                    title={t('color_names.' + c, c)}
                  >
                    <span className="pp__swatch-dot" style={{ background: colorHex[c] || '#1a1a1a' }} />
                    <span className="pp__swatch-name">{t('color_names.' + c, c)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.sizes && (
            <div className="pp__option">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <p>
                  {t('product_page.size_label')} <strong>{size}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => setSizeOpen(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--gold-dark)',
                    fontSize: 13,
                    fontWeight: 600,
                    textDecoration: 'underline',
                    cursor: 'pointer',
                  }}
                >
                  {t('product_page.size_guide')}
                </button>
              </div>
              <div className="pp__pills">
                {product.sizes.map((s) => (
                  <button key={s} className={s === size ? 'is-active' : ''} onClick={() => setSize(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pp__buy">
            <div className="qty qty--lg">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label={t('product_page.decrease_qty')}>
                <Icon name="minus" size={14} />
              </button>
              <span>{qty}</span>
              <button onClick={() => setQty((q) => q + 1)} aria-label={t('product_page.increase_qty')}>
                <Icon name="plus" size={14} />
              </button>
            </div>
            <button className="btn btn--dark atc" onClick={addToCart}>
              {t('product_page.add_to_cart')}
            </button>
          </div>

          <p className="product__micro">
            <span>
              <Icon name="lock" size={14} /> {t('product_page.secure_payment')}
            </span>
            <span>
              <Icon name="truck" size={14} /> {t('product_page.fast_shipping')}
            </span>
            <span>
              <Icon name="shield" size={14} /> {t('product_page.guarantee_title')}
            </span>
          </p>

          <div className="guarantee">
            <Icon name="shield" size={24} />
            <p>
              <strong>{t('product_page.guarantee_box_title')}</strong> {t('product_page.guarantee_box_desc')}
            </p>
          </div>

          <Accordion items={details} />
        </div>
      </section>

      <SizeFinder open={sizeOpen} onClose={() => setSizeOpen(false)} onApply={(s) => { setSize(s); setSizeOpen(false); }} />
      <RelatedProducts exclude={product.handle} />
      <CustomerReviews handle={product.handle} productTitle={localized.title} />
    </>
  );
}

export default function ProductPage({ handle: fixedHandle }) {
  const params = useParams();
  const { lang } = useLanguage();
  const handle = fixedHandle ?? params.handle ?? 'vela-sculpt-sans-manches';
  const rawProduct = getProduct(handle);
  const product = getLocalizedProduct(rawProduct, lang);

  useEffect(() => {
    if (!product) return;
    document.title = `${product.title} | ${brand.fullName}`;
  }, [product?.handle, product?.title]);

  if (!rawProduct) return <NotFound />;

  if (handle === 'pack-decouverte') {
    return (
      <Suspense fallback={<div style={{ minHeight: '80vh' }} />}>
        <PackDecouverteLanding />
      </Suspense>
    );
  }

  // All cuts use the dedicated layout: Sans manches retains Hero; Short and Long start directly with ProductSection
  return <DedicatedProductPage product={rawProduct} />;
}
