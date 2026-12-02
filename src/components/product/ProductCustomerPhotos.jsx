import { customerPhotos } from '../../data/ugc.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './ProductCustomerPhotos.css';

/**
 * Compact real customer photo strip under the Add to Cart area.
 * Renders nothing while customerPhotos in src/data/ugc.js is empty.
 */
export default function ProductCustomerPhotos({ onScrollToReviews }) {
  const { lang } = useLanguage();

  if (customerPhotos.length === 0) return null;

  return (
    <div className="product-customer-photos">
      <div className="product-customer-photos__head">
        <span>{lang === 'fr' ? 'Photos clients' : 'Customer photos'}</span>
        {onScrollToReviews && (
          <button type="button" onClick={onScrollToReviews} className="product-customer-photos__link">
            {lang === 'fr' ? 'Voir les avis' : 'Read reviews'}
          </button>
        )}
      </div>
      <div className="product-customer-photos__strip">
        {customerPhotos.slice(0, 4).map((p) => (
          <img
            key={p.id}
            src={p.src}
            alt={p.alt}
            width="80"
            height="80"
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
    </div>
  );
}
