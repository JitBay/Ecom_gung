import { customerVideos } from '../../data/ugc.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './VideoTestimonials.css';

/**
 * Real UGC video testimonials slot (vertical, muted, tap-to-play, lazy-loaded).
 * Renders nothing while customerVideos in src/data/ugc.js is empty.
 */
export default function VideoTestimonials() {
  const { lang } = useLanguage();

  if (customerVideos.length === 0) return null;

  return (
    <section className="section ugc" aria-label={lang === 'fr' ? 'Vidéos clients' : 'Customer Videos'}>
      <div className="wrap">
        <div className="ugc__head">
          <h2 className="h2">{lang === 'fr' ? 'Retours en vidéo' : 'Customer Videos'}</h2>
        </div>
        <div className="ugc__row">
          {customerVideos.map((vid) => (
            <article key={vid.id} className="ugc-card">
              <video
                src={vid.videoSrc}
                poster={vid.posterSrc}
                controls
                muted
                playsInline
                preload="none"
                style={{ width: '100%', aspectRatio: '9 / 16', objectFit: 'cover', borderRadius: 12 }}
              />
              {(vid.customerName || vid.caption) && (
                <div style={{ padding: '10px 4px 0' }}>
                  {vid.customerName && <strong style={{ fontSize: 13 }}>{vid.customerName}</strong>}
                  {vid.caption && <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>{vid.caption}</p>}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
