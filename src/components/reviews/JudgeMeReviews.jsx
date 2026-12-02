import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  fetchJudgeMeSummary,
  getShopifyNumericProductId,
  loadJudgeMeScript,
  triggerJudgeMeRender,
} from '../../lib/judgeme.js';
import '../sections/CustomerReviews.css';

/**
 * Real Judge.me Review Widget wrapper.
 * - Loads official Judge.me widget using JUDGEME_PUBLIC_TOKEN from /api/judgeme.
 * - Defers script load until after initial page paint / scroll near reviews.
 * - If no reviews exist yet (or token not yet set), hides fake ratings and displays
 *   an honest "Be one of the first to review" message.
 */
export default function JudgeMeReviews({ handle = 'vela-sculpt-sans-manches', productTitle = 'Vela Sculpt™' }) {
  const { lang } = useLanguage();
  const productId = getShopifyNumericProductId(handle);
  const [state, setState] = useState({
    loaded: false,
    configured: false,
    reviewCount: 0,
    averageRating: null,
  });

  useEffect(() => {
    let active = true;
    let timerId = null;

    fetchJudgeMeSummary(productId).then((data) => {
      if (!active) return;
      const configured = Boolean(data?.configured && data?.publicToken);
      setState({
        loaded: true,
        configured,
        reviewCount: Number(data?.reviewCount) || 0,
        averageRating: data?.averageRating || null,
      });

      if (configured) {
        const initWidget = () => {
          loadJudgeMeScript(data.shopDomain, data.publicToken).then((ok) => {
            if (ok && active) {
              setTimeout(triggerJudgeMeRender, 250);
            }
          });
        };

        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          window.requestIdleCallback(initWidget, { timeout: 2000 });
        } else {
          timerId = setTimeout(initWidget, 600);
        }
      }
    });

    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [productId]);

  return (
    <section className="section reviews" id="reviews" aria-labelledby="reviews-heading">
      <div className="wrap">
        <div className="reviews__head" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="reviews-heading" className="h2">
            {lang === 'fr' ? 'Avis clients' : 'Customer Reviews'}
          </h2>
          {state.reviewCount === 0 && (
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>
              {lang === 'fr' ? 'Soyez parmi les premiers à donner votre avis' : 'Be one of the first to review'}
            </span>
          )}
        </div>

        {/* Official Judge.me review widget container (photo reviews prioritized in Judge.me settings) */}
        <div
          id="judgeme-reviews"
          className="reviews__judgeme-host"
          style={{ minHeight: 160 }}
        >
          {state.configured ? (
            <div
              key={productId}
              id="judgeme_product_reviews"
              className="jdgm-widget jdgm-review-widget"
              data-id={productId}
              data-product-title={productTitle}
              data-auto-install="false"
            />
          ) : (
            <div className="reviews__empty-card">
              <p className="reviews__empty-title">
                {lang === 'fr'
                  ? 'Soyez parmi les premiers à donner votre avis'
                  : 'Be one of the first to review'}
              </p>
              <p className="reviews__empty-sub">
                {lang === 'fr'
                  ? 'Les avis clients vérifiés s’afficheront automatiquement ici via Judge.me.'
                  : 'Verified customer reviews will appear here automatically once published through Judge.me.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
