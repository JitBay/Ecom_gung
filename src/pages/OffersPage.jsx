import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import OfferModules from '../components/sections/OfferModules.jsx';
import OffersProductShelf from '../components/sections/OffersProductShelf.jsx';
import ProductSection from '../components/product/ProductSection.jsx';
import { brand } from '../data/site.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { usePricing } from '../context/PricingContext.jsx';
import { price } from '../lib/format.js';

export default function OffersPage() {
  const { lang } = useLanguage();
  const { getPricing } = usePricing();
  const discoveryPrice = price(getPricing('pack-decouverte').price);

  useEffect(() => {
    document.title =
      lang === 'fr'
        ? `Nos Packs & Offres Exclusives | ${brand.fullName}`
        : `Exclusive Bundles & Offers | ${brand.fullName}`;
  }, [lang]);

  return (
    <div style={{ paddingTop: 20 }}>
      {/* 1. MODULES D'OFFRES / PROPOSITIONS DE VALEUR */}
      <OfferModules />

      <div className="container" style={{ margin: '20px auto 10px', textAlign: 'center' }}>
        <Link
          to="/products/pack-decouverte"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 20px',
            borderRadius: 999,
            background: 'var(--brand-tint)',
            border: '1px solid var(--brand-border)',
            color: 'var(--brand-dark)',
            fontSize: 13,
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          {lang === 'fr'
            ? `✨ Découvrir l'offre Pack Découverte 3 coupes à ${discoveryPrice} →`
            : `✨ Explore the Discovery Pack 3 Fits at ${discoveryPrice} offer →`}
        </Link>
      </div>

      {/* 2. FENETRES DES PRODUITS ELIGIBLES AU PACK 2+1 (STYLE BEST-SELLERS) */}
      <OffersProductShelf />

      {/* 3. CONFIGURATEUR ET BUILDER DE PACK DIRECT */}
      <ProductSection isDiscoveryOffer={true} showModelSelector={false} />
    </div>
  );
}
