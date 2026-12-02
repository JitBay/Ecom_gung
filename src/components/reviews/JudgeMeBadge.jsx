import { useEffect, useState } from 'react';
import Stars from '../ui/Stars.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { fetchJudgeMeSummary, getShopifyNumericProductId } from '../../lib/judgeme.js';

/**
 * Real Judge.me product rating summary.
 * - Shows real star average and count ONLY when real reviews exist in Judge.me.
 * - When there are 0 reviews (or token not yet set), hides stars completely and shows
 *   a clean "Be one of the first to review" link that scrolls to the reviews section.
 */
export default function JudgeMeBadge({ handle, className = '' }) {
  const { lang } = useLanguage();
  const productId = getShopifyNumericProductId(handle);
  const [summary, setSummary] = useState({
    loaded: false,
    reviewCount: 0,
    averageRating: null,
  });

  useEffect(() => {
    let active = true;
    fetchJudgeMeSummary(productId).then((data) => {
      if (!active) return;
      setSummary({
        loaded: true,
        reviewCount: Number(data?.reviewCount) || 0,
        averageRating: data?.averageRating || null,
      });
    });
    return () => {
      active = false;
    };
  }, [productId]);

  const scrollToReviews = (e) => {
    e.preventDefault();
    const target = document.getElementById('reviews') || document.getElementById('judgeme-reviews');
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  };

  if (summary.reviewCount > 0 && summary.averageRating) {
    return (
      <a
        href="#reviews"
        onClick={scrollToReviews}
        className={`jm-badge ${className}`}
        aria-label={
          lang === 'fr'
            ? `Note ${summary.averageRating} sur 5 basée sur ${summary.reviewCount} avis`
            : `${summary.averageRating} out of 5 based on ${summary.reviewCount} reviews`
        }
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 13,
          color: 'var(--ink-soft)',
          textDecoration: 'none',
          minHeight: 22,
        }}
      >
        <Stars value={summary.averageRating} size={14} color="#111111" />
        <strong style={{ color: 'var(--ink)', fontWeight: 700 }}>{summary.averageRating.toFixed(1)}</strong>
        <span>
          ({summary.reviewCount}{' '}
          {lang === 'fr'
            ? summary.reviewCount > 1
              ? 'avis'
              : 'avis'
            : summary.reviewCount > 1
            ? 'reviews'
            : 'review'}
          )
        </span>
      </a>
    );
  }

  return (
    <a
      href="#reviews"
      onClick={scrollToReviews}
      className={`jm-badge jm-badge--empty ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 13,
        color: 'var(--muted)',
        textDecoration: 'underline',
        textUnderlineOffset: 3,
        minHeight: 22,
      }}
    >
      {lang === 'fr' ? 'Soyez parmi les premiers à donner votre avis' : 'Be one of the first to review'}
    </a>
  );
}
