import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BlackFridayHero from '../components/sections/BlackFridayHero.jsx';
import LazyMount from '../components/ui/LazyMount.jsx';
import { brand } from '../data/site.js';
import { productUrl } from '../data/catalog.js';
import { price } from '../lib/format.js';
import { getResponsiveSrcSet } from '../lib/responsiveImage.js';
import { lazyRetry } from '../lib/lazyRetry.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { usePricing } from '../context/PricingContext.jsx';
import './HomePage.css';

const QualitySection = lazyRetry(() => import('../components/sections/QualitySection.jsx'), 'home_quality');
const HowItWorksModal = lazyRetry(() => import('../components/ui/HowItWorksModal.jsx'), 'home_hiw_modal');

// Best sellers cards: curated selection of 4 core model & colorway editions
const bestSellersBase = [
  {
    id: 'pack-decouverte',
    handle: 'pack-decouverte',
    defaultColor: 'Noir',
    titleFr: 'Pack Découverte — 3 coupes',
    titleEn: 'Discovery Pack — 3 Fits',
    badgeFr: 'Pack 3 Coupes',
    badgeEn: '3-Fit Bundle',
    urlBase: '/products/pack-decouverte',
    offerBadge: true,
    colorData: {
      Noir: {
        hex: '#1a1a1a',
        img: '/images/products/image-decouverte.webp',
        hoverImg: '/images/products/decouverte-back.webp',
      },
      Blanc: {
        hex: '#f4f4f6',
        img: '/images/products/image-decouverte.webp',
        hoverImg: '/images/products/decouverte-back.webp',
      },
      Gris: {
        hex: '#72757d',
        img: '/images/products/image-decouverte.webp',
        hoverImg: '/images/products/decouverte-back.webp',
      },
    },
  },
  {
    id: 'sans-manches',
    handle: 'vela-sculpt-sans-manches',
    defaultColor: 'Noir',
    titleFr: 'Vela Sculpt™ sans manches',
    titleEn: 'Vela Sculpt™ Sleeveless',
    taglineFr: 'Invisibilité absolue sous chemises et T-shirts légers',
    taglineEn: 'Discreet and breathable core support under shirts & tees',
    badgeFr: 'Débardeur invisible',
    badgeEn: 'Invisible Tank Top',
    urlBase: '/products/vela-sculpt-sans-manches',
    offerBadge: true,
    colorData: {
      Noir: {
        hex: '#1a1a1a',
        img: '/images/image page produit/sans-manche/1.webp',
        hoverImg: '/images/image page produit/sans-manche/2.webp',
      },
      Blanc: {
        hex: '#f4f4f6',
        img: '/images/image page produit/sans-manche/7.webp',
        hoverImg: '/images/image page produit/sans-manche/8.webp',
      },
      Gris: {
        hex: '#72757d',
        img: '/images/image page produit/sans-manche/19.webp',
        hoverImg: '/images/image page produit/sans-manche/20.webp',
      },
      'Black Or': {
        hex: '#241f17',
        img: '/images/image page produit/sans-manche/13.webp',
        hoverImg: '/images/image page produit/sans-manche/14.webp',
      },
    },
  },
  {
    id: 'demi-manches',
    handle: 'vela-sculpt-demi-manches',
    defaultColor: 'Noir',
    titleFr: 'Vela Sculpt™ demi-manches',
    titleEn: 'Vela Sculpt™ Short Sleeves',
    taglineFr: '100% invisible sous chemises de bureau et polos',
    taglineEn: '100% invisible under office shirts & polos',
    badgeFr: 'Plus populaire',
    badgeEn: 'Most Popular',
    urlBase: '/products/vela-sculpt-demi-manches',
    offerBadge: true,
    colorData: {
      Noir: {
        hex: '#1a1a1a',
        img: '/images/image page produit/demi-manche/1.webp',
        hoverImg: '/images/image page produit/demi-manche/2.webp',
      },
      Blanc: {
        hex: '#f4f4f6',
        img: '/images/image page produit/demi-manche/7.webp',
        hoverImg: '/images/image page produit/demi-manche/8.webp',
      },
      Gris: {
        hex: '#72757d',
        img: '/images/image page produit/demi-manche/13.webp',
        hoverImg: '/images/image page produit/demi-manche/14.webp',
      },
    },
  },
  {
    id: 'manches-longues',
    handle: 'vela-sculpt-manches-longues',
    defaultColor: 'Noir',
    titleFr: 'Vela Sculpt™ manches longues',
    titleEn: 'Vela Sculpt™ Long Sleeves',
    taglineFr: 'Gainage complet torse, dos et bras sous vestes et pulls',
    taglineEn: 'Full upper-body sculpting & reinforced back support',
    badgeFr: 'Maintien intégral',
    badgeEn: 'Full Body Support',
    urlBase: '/products/vela-sculpt-manches-longues',
    offerBadge: true,
    colorData: {
      Noir: {
        hex: '#1a1a1a',
        img: '/images/image page produit/longues-manches/1.webp',
        hoverImg: '/images/image page produit/longues-manches/2.webp',
      },
      Blanc: {
        hex: '#f4f4f6',
        img: '/images/image page produit/longues-manches/13.webp',
        hoverImg: '/images/image page produit/longues-manches/14.webp',
      },
      'Gris chiné': {
        hex: '#5a5d66',
        img: '/images/image page produit/longues-manches/7.webp',
        hoverImg: '/images/image page produit/longues-manches/8.webp',
      },
    },
  },

];

function BestSellerCard({ p, lang, t }) {
  const { search } = useLocation();
  const { getPricing, cyberWeekActive } = usePricing();
  const [selectedColor, setSelectedColor] = useState(p.defaultColor);
  const [hoverColor, setHoverColor] = useState(null);

  const live = getPricing(p.handle);
  const activeColorKey = hoverColor || selectedColor;
  const colorInfo = p.colorData[activeColorKey] || p.colorData[p.defaultColor] || Object.values(p.colorData)[0];

  const title = lang === 'fr' ? p.titleFr : p.titleEn;
  const tagline =
    p.handle === 'pack-decouverte'
      ? lang === 'fr'
        ? `1 débardeur + 1 demi-manches + 1 manches longues · $${live.discoveryPerUnit} pièce`
        : `1 Tank Top + 1 Short Sleeve + 1 Long Sleeve · $${live.discoveryPerUnit} each`
      : lang === 'fr'
        ? p.taglineFr
        : p.taglineEn;

  const targetUrl = p.urlBase.includes('#')
    ? productUrl(p.urlBase, null, search)
    : productUrl(p.urlBase, activeColorKey, search);

  return (
    <article className="ixh-card">
      <div className="ixh-card__media-wrap">
        <Link to={targetUrl} className="ixh-card__media" aria-label={title}>
          <img
            src={colorInfo.img}
            srcSet={getResponsiveSrcSet(colorInfo.img)}
            sizes="(max-width: 640px) 72vw, 280px"
            alt={title}
            width="400"
            height="400"
            decoding="async"
            className="ixh-card__img ixh-card__img--main"
            loading="lazy"
          />
          {colorInfo.hoverImg && (
            <img
              src={colorInfo.hoverImg}
              srcSet={getResponsiveSrcSet(colorInfo.hoverImg)}
              sizes="(max-width: 640px) 72vw, 280px"
              alt={`${title} - alternative`}
              width="400"
              height="400"
              decoding="async"
              className="ixh-card__img ixh-card__img--alt"
              loading="lazy"
              aria-hidden="true"
            />
          )}
        </Link>
        {p.offerBadge && (
          <Link
            to={targetUrl}
            className="ixh-card__stamp"
            title={
              p.handle === 'pack-decouverte'
                ? (lang === 'fr' ? 'Pack Découverte 3 Coupes' : '3-Fit Discovery Pack')
                : (lang === 'fr' ? 'Offre 2 achetés + le 3ème offert' : 'Buy 2, get 1 free offer')
            }
            aria-label={
              p.handle === 'pack-decouverte'
                ? (lang === 'fr' ? 'Pack Découverte 3 Coupes' : '3-Fit Discovery Pack')
                : (lang === 'fr' ? 'Offre 2 achetés 1 offert' : 'Buy 2 get 1 free offer')
            }
            tabIndex={-1}
          >
            <span className="ixh-card__stamp-top">
              {p.handle === 'pack-decouverte'
                ? (lang === 'fr' ? '3 COUPES' : '3 FITS')
                : (lang === 'fr' ? '2 ACHETÉS' : 'BUY 2')}
            </span>
            <strong className="ixh-card__stamp-main">
              {p.handle === 'pack-decouverte'
                ? price(live.price)
                : (lang === 'fr' ? '1 OFFERT' : 'GET 1 FREE')}
            </strong>
          </Link>
        )}
      </div>

      <div className="ixh-card__info">
        <Link to={targetUrl} className="ixh-card__name">
          {title}
        </Link>

        {tagline && <p className="ixh-card__tagline">{tagline}</p>}

        <div className="ixh-card__price-row">
          <span className="ixh-card__price">{price(live.price)}</span>
          {live.compareAt && live.compareAt > live.price && (
            <s className="ixh-card__compare">{price(live.compareAt)}</s>
          )}
        </div>

        <div className="ixh-card__sw-wrap">
          <div className="ixh-card__sw" role="radiogroup" aria-label={lang === 'fr' ? 'Couleurs' : 'Colors'}>
            {Object.entries(p.colorData).map(([cName, cData]) => {
              const isSelected = cName === activeColorKey;
              const translatedName = t('color_names.' + cName, cName);
              return (
                <button
                  type="button"
                  key={cName}
                  className={`ixh-card__dot ${isSelected ? 'is-active' : ''}`}
                  style={{ background: cData.hex }}
                  onClick={(e) => {
                    e.preventDefault();
                    setSelectedColor(cName);
                  }}
                  onMouseEnter={() => setHoverColor(cName)}
                  onMouseLeave={() => setHoverColor(null)}
                  title={translatedName}
                  aria-label={translatedName}
                />
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}

// Lifestyle real-world essentials
const lifestyleItems = [
  {
    id: 'sans-manches',
    titleFr: 'Sans Manches · Débardeur',
    titleEn: 'Sleeveless · Tank Top',
    taglineFr: 'Discrétion 100% invisible sous chemises & liberté totale',
    taglineEn: '100% invisible under shirts with maximum arm freedom',
    img: '/images/home/1.webp',
    to: '/products/vela-sculpt-sans-manches',
  },
  {
    id: 'demi-manches',
    titleFr: 'Demi-Manches · Manches Courtes',
    titleEn: 'Short Sleeves',
    taglineFr: 'Le basique quotidien sous polos et chemises de bureau',
    taglineEn: 'Everyday posture and smoothing under polos and office wear',
    img: '/images/home/2.webp',
    to: '/products/vela-sculpt-demi-manches',
  },
  {
    id: 'manches-longues',
    titleFr: 'Manches Longues',
    titleEn: 'Long Sleeves',
    taglineFr: 'Gainage intégral haut du corps & maintien postural renforcé',
    taglineEn: 'Full upper-body compression & reinforced postural support',
    img: '/images/home/3.webp',
    to: '/products/vela-sculpt-manches-longues',
  },
];

export default function HomePage() {
  const { lang, t, dict } = useLanguage();
  const { getPricing } = usePricing();
  const discoveryPricing = getPricing('pack-decouverte');
  const { search } = useLocation();
  const railRef = useRef(null);
  const thumbRef = useRef(null);
  const [thumbStyle, setThumbStyle] = useState({ width: '30%', transform: 'translateX(0%)' });
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  useEffect(() => {
    document.title =
      lang === 'fr'
        ? `${brand.fullName} | Compression Wear & Maintien postural homme`
        : `${brand.fullName} | Science-Backed Compression & Posture Wear`;
  }, [lang]);

  const updateScroll = () => {
    if (!railRef.current) return;
    const rail = railRef.current;
    const max = rail.scrollWidth - rail.clientWidth;
    const visible = rail.scrollWidth ? rail.clientWidth / rail.scrollWidth : 1;
    const w = Math.max(visible, 0.15);
    const scrollRatio = max > 0 ? (rail.scrollLeft / max) * ((1 - w) / w) * 100 : 0;

    setThumbStyle({
      width: `${w * 100}%`,
      transform: `translateX(${scrollRatio}%)`,
    });
    setCanScrollPrev(rail.scrollLeft > 8);
    setCanScrollNext(max > 0 && rail.scrollLeft < max - 8);
  };

  useEffect(() => {
    updateScroll();
    window.addEventListener('resize', updateScroll);
    return () => window.removeEventListener('resize', updateScroll);
  }, []);

  const handleScrollStep = (direction) => {
    if (!railRef.current) return;
    const card = railRef.current.querySelector('.ixh-card');
    const step = card ? card.getBoundingClientRect().width + 16 : 280;
    railRef.current.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const stats = dict.home.stats || [];
  const trustItems = dict.home.trust || [];

  return (
    <div className="home-page-wrap">
      {/* 1. HERO SECTION */}
      <section className="ixh-hero">
        <picture className="ixh-hero__media">
          <source
            media="(max-width: 699px)"
            srcSet="/images/home/banner-3-480w.webp 480w, /images/home/banner-3-800w.webp 800w"
            sizes="100vw"
          />
          <img
            src="/images/home/banner-1-800w.webp"
            srcSet="/images/home/banner-1-480w.webp 480w, /images/home/banner-1-800w.webp 800w, /images/home/banner-1.webp 1200w"
            sizes="100vw"
            alt="ZVAR Vela Sculpt™ — Men's Everyday Compression"
            width="1200"
            height="800"
            fetchPriority="high"
            decoding="sync"
            className="ixh-hero__img"
            loading="eager"
          />
        </picture>
        <div className="ixh-hero__inner">
          <div className="ixh-hero__content">
            <span className="ixh-hero__eyebrow">
              {t('home.eyebrow')}
            </span>
            <h1 className="ixh-hero__title">
              <span className="ixh-hero__title-line">
                <span className="ixh-hero__word--white">EVERY</span>{' '}
                <span className="ixh-hero__word--gold">AGE</span>
              </span>
              <span className="ixh-hero__title-line">
                <span className="ixh-hero__word--white">EVERY</span>{' '}
                <span className="ixh-hero__word--gold">BODY</span>
              </span>
            </h1>
            <p className="ixh-hero__text">{t('home.hero_text')}</p>
            <div className="ixh-hero__btns">
              <Link to={productUrl('/products/pack-decouverte', null, search)} className="ixh-btn ixh-btn--gold">
                {lang === 'fr'
                  ? `Offre Pack Découverte 3 coupes à ${price(discoveryPricing.price)}`
                  : `Discovery Pack Offer 3 Fits at ${price(discoveryPricing.price)}`}
              </Link>
              <a
                href="#bestsellers"
                className="ixh-btn ixh-btn--outline-gold"
                onClick={(e) => {
                  const el = document.getElementById('bestsellers');
                  if (el) {
                    e.preventDefault();
                    el.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
              >
                {t('home.cta_bestsellers')}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. STATS BAR */}
      <section className="ixh-stats">
        <ul className="ixh-stats__list">
          {stats.map((s) => (
            <li key={s.label} className="ixh-stats__item">
              <span className="ixh-stats__value">{s.value}</span>
              <span className="ixh-stats__label">{s.label}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. BLACK FRIDAY ANNOUNCEMENT BANNER */}
      <BlackFridayHero targetId="bestsellers" />

      {/* 4. BEST SELLERS SHELF */}
      <section className="ixh-bs" id="bestsellers">
        <div className="ixh-bs__head">
          <h2 className="ixh-bs__title">{t('home.bestsellers_title')}</h2>
          <Link className="ixh-bs__all" to="/collections/all">
            {t('home.bestsellers_view_all')}
          </Link>
        </div>

        <div className="ixh-bs__rail" ref={railRef} onScroll={updateScroll}>
          {bestSellersBase.map((p) => (
            <BestSellerCard key={p.id} p={p} lang={lang} t={t} />
          ))}
        </div>

        <div className="ixh-bs__ctrl">
          <span className="ixh-bs__bar">
            <span className="ixh-bs__thumb" ref={thumbRef} style={thumbStyle} />
          </span>
          <button
            type="button"
            className="ixh-bs__arrow"
            onClick={() => handleScrollStep(-1)}
            disabled={!canScrollPrev}
            aria-label={lang === 'fr' ? 'Précédent' : 'Previous'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            className="ixh-bs__arrow"
            onClick={() => handleScrollStep(1)}
            disabled={!canScrollNext}
            aria-label={lang === 'fr' ? 'Suivant' : 'Next'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </section>

      {/* 5. 90-DAY TRIAL / VIDEO BANNER */}
      <section className="ixh-promise">
        <div className="ixh-promise__media">
          <video
            className="ixh-promise__video"
            loop
            muted
            playsInline
            preload="none"
            poster="/images/home/banner-1-480w.webp"
            ref={(el) => {
              if (el && typeof IntersectionObserver !== 'undefined') {
                const obs = new IntersectionObserver(
                  ([entry]) => {
                    if (entry.isIntersecting) {
                      el.muted = true;
                      el.play().catch(() => { });
                      obs.disconnect();
                    }
                  },
                  { rootMargin: '150px' }
                );
                obs.observe(el);
              }
            }}
            aria-label={t('home.promise_cta')}
          >
            <source
              src="/videos/video-2-mobile.mp4"
              media="(max-width: 768px)"
              type="video/mp4"
            />
            <source src="/videos/video-2.mp4" type="video/mp4" />
          </video>
          <div className="ixh-promise__scrim" aria-hidden="true" />
        </div>
        <div className="ixh-promise__action">
          <button
            type="button"
            className="ixh-promise__btn"
            onClick={() => setShowHowItWorks(true)}
            aria-haspopup="dialog"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
            <span>{t('home.promise_cta')}</span>
          </button>
        </div>
      </section>

      {/* 6. LIFESTYLE ESSENTIALS / AU QUOTIDIEN */}
      <section className="ixh-icons">
        <div className="ixh-icons__wrap">
          <div className="ixh-icons__head" style={{ marginBottom: 20 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--brand-dark)' }}>
              {lang === 'fr' ? 'Conçu pour votre quotidien' : 'Designed for your lifestyle'}
            </span>
            <h2 className="ixh-icons__title" style={{ marginTop: 6 }}>
              {lang === 'fr' ? 'Vela Sculpt™ en action : ' : 'Vela Sculpt™ in real life: '}
              <span className="ixh-icons__accent">{lang === 'fr' ? 'À chaque instant' : 'Every moment'}</span>
            </h2>
          </div>
          <div className="ixh-icons__grid">
            {lifestyleItems.map((item) => (
              <Link key={item.id} className="ixh-tile" to={productUrl(item.to, null, search)}>
                <img
                  src={item.img}
                  srcSet={getResponsiveSrcSet(item.img)}
                  sizes="(max-width: 640px) 92vw, 33vw"
                  alt={lang === 'fr' ? item.titleFr : item.titleEn}
                  width="400"
                  height="400"
                  decoding="async"
                  className="ixh-tile__img"
                  loading="lazy"
                />
                <span className="ixh-tile__shade" aria-hidden="true" />
                <span className="ixh-tile__text">
                  <span className="ixh-tile__line">{lang === 'fr' ? item.taglineFr : item.taglineEn}</span>
                  <span className="ixh-tile__name">{lang === 'fr' ? item.titleFr : item.titleEn}</span>
                  <span className="ixh-tile__btn">
                    {lang === 'fr' ? 'Découvrir' : 'Discover'}{' '}
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. WHY VELA LABS? / TEXTILE & PERFORMANCE */}
      <LazyMount minHeight={420} id="why-vela-labs">
        <Suspense fallback={<div id="why-vela-labs" style={{ minHeight: 420 }} aria-hidden="true" />}>
          <QualitySection />
        </Suspense>
      </LazyMount>

      {/* 8. FAQ */}
      <section className="ixh-faq" id="faq">
        <div className="ixh-faq__wrap">
          <div className="ixh-faq__intro">
            <h2 className="ixh-faq__title">{t('home.faq_title')}</h2>
            <div className="ixh-faq__sub">
              <p>
                {t('home.faq_sub_prefix')}
                <Link to="/pages/contact">{t('home.faq_sub_link')}</Link>
                {t('home.faq_sub_suffix')}
              </p>
            </div>
          </div>
          <div className="ixh-faq__list">
            {[1, 2, 3, 4, 5].map((idx) => {
              const q = t(`home.faq.item${idx}_q`);
              const a = t(`home.faq.item${idx}_a`);
              return (
                <details key={idx} className="ixh-faq__item" defaultOpen={idx === 1}>
                  <summary className="ixh-faq__q">
                    {q}
                    <svg
                      className="ixh-faq__chev"
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </summary>
                  <div className="ixh-faq__a">
                    <p>{a}</p>
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. TRUST STRIP */}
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
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
            <div className="ionix-trust__t">{trustItems[2]?.title}</div>
            <p className="ionix-trust__d">{trustItems[2]?.desc}</p>
          </div>

          <div className="ionix-trust__item">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="1" y="3" width="15" height="13" />
              <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <div className="ionix-trust__t">{trustItems[3]?.title}</div>
            <p className="ionix-trust__d">{trustItems[3]?.desc}</p>
          </div>
        </div>
      </section>

      {/* 90-DAY TRIAL HOW-IT-WORKS MODAL */}
      {showHowItWorks && (
        <Suspense fallback={null}>
          <HowItWorksModal
            open={showHowItWorks}
            onClose={() => setShowHowItWorks(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
