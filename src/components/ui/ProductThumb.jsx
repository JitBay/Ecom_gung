// Product thumbnail renderer using responsive WebP srcset
import { getColorImages } from '../../data/catalog.js';
import { getResponsiveSrcSet } from '../../lib/responsiveImage.js';
import './ProductThumb.css';

export default function ProductThumb({ product, color, alt = false, className = '' }) {
  if (!product) return null;

  const colorList = getColorImages(product, color);
  const primaryIndex = 0;
  const altIndex = colorList.length > 1 ? 1 : 0;
  const src = alt
    ? colorList[altIndex] || colorList[0]
    : colorList[primaryIndex] || '/images/image page produit/sans-manche/1.webp';

  return (
    <div className={`thumb-wrapper ${alt ? 'thumb--alt' : ''} ${className}`}>
      <img
        src={src}
        srcSet={getResponsiveSrcSet(src)}
        sizes="(max-width: 640px) 48vw, 300px"
        alt={`${product.title} — ${color || ''}`}
        className="thumb-photo"
        width="400"
        height="500"
        loading="lazy"
        decoding="async"
        onError={(e) => {
          e.target.onerror = null;
          e.target.srcSet = '';
          e.target.src = '/images/image page produit/sans-manche/1.webp';
        }}
      />
    </div>
  );
}
