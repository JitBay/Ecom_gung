import { useEffect, useRef, useState } from 'react';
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
 * - Defers loading the third-party Judge.me script until the reviews section approaches
 *   the viewport (IntersectionObserver) so mobile LCP and INP stay unaffected.
 * - Uses JUDGEME_PUBLIC_TOKEN from /api/judgeme.
 * - If 0 reviews exist (or token not configured), hides ratings and shows "Be one of the first to review".
 */
export default function JudgeMeReviews({ handle = 'vela-sculpt-sans-manches', productTitle = 'Vela Sculpt™' }) {
  const { lang } = useLanguage();
  const productId = getShopifyNumericProductId(handle);
  const sectionRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [state, setState] = useState({
    loaded: false,
    configured: false,
    reviewCount: 0,
    averageRating: null,
  });

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;
    let active = true;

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
        loadJudgeMeScript(data.shopDomain, data.publicToken).then((ok) => {
          if (ok && active) {
            setTimeout(triggerJudgeMeRender, 200);
          }
        });
      }
    });

    return () => {
      active = false;
    };
  }, [inView, productId]);

  return (
    <section ref={sectionRef} className="section reviews" id="reviews" aria-labelledby="reviews-heading">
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

        <div id="judgeme-reviews" className="reviews__judgeme-host" style={{ minHeight: 160 }}>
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
