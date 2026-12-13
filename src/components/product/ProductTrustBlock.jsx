import { useMemo } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getEstimatedDeliveryRange } from '../../lib/shipping.js';
import Icon from '../ui/Icon.jsx';
import './ProductTrustBlock.css';

export default function ProductTrustBlock({ className = '' }) {
  const { lang } = useLanguage();
  const deliveryRange = useMemo(() => getEstimatedDeliveryRange(lang), [lang]);

  return (
    <div className={`product-trust-block ${className}`}>
      {/* 1. Date de livraison estimée & expédition */}
      <div className="product-trust-item">
        <div className="product-trust-icon product-trust-icon--green">
          <Icon name="truck" size={18} />
        </div>
        <div className="product-trust-content">
          <strong>
            {lang === 'fr' ? 'Livraison US suivie gratuite' : 'Free tracked US shipping'}
          </strong>
          <span>
            {lang === 'fr' ? (
              <>
                Livré en 4–6 jours ouvrés, préparation comprise (
                <span className="product-trust-date">{deliveryRange}</span>). Vous recevez un numéro de suivi par email dès l'expédition.
              </>
            ) : (
              <>
                Delivered in 4–6 business days, including processing (
                <span className="product-trust-date">{deliveryRange}</span>). You'll get a tracking number by email as soon as your order ships.
              </>
            )}
          </span>
        </div>
      </div>

      {/* 2. Retours & Échanges gratuits sous 90 jours */}
      <div className="product-trust-item">
        <div className="product-trust-icon product-trust-icon--gold">
          <Icon name="shield" size={18} />
        </div>
        <div className="product-trust-content">
          <strong>
            {lang === 'fr' ? 'Garantie Satisfait ou Remboursé 90 Jours' : '90-Day Money-Back Guarantee'}
          </strong>
          <span>
            {lang === 'fr'
              ? 'Retours et 1er échange de taille 100% gratuits et sans tracas'
              : 'Free returns & 1st size exchange 100% free with zero hassle'}
          </span>
        </div>
      </div>

      {/* 3. Paiement 100% sécurisé */}
      <div className="product-trust-item">
        <div className="product-trust-icon product-trust-icon--blue">
          <Icon name="lock" size={18} />
        </div>
        <div className="product-trust-content">
          <strong>
            {lang === 'fr' ? 'Paiement 100% Sécurisé & Crypté SSL' : '100% Secure 256-Bit SSL Checkout'}
          </strong>
          <span>
            {lang === 'fr'
              ? 'Transactions protégées via Shopify, Apple Pay, Shop Pay & Cartes'
              : 'Protected encrypted transactions via Shopify, Apple Pay, Shop Pay & Cards'}
          </span>
        </div>
      </div>
    </div>
  );
}
