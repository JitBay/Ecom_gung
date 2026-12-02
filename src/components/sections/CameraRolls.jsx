import { customerPhotos } from '../../data/ugc.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './CameraRolls.css';

/**
 * Real customer photo gallery slot.
 * Renders nothing while customerPhotos in src/data/ugc.js is empty
 * so visitors never see fabricated customer photos or ratings.
 */
export default function CameraRolls({ limit = 8 }) {
  const { lang } = useLanguage();
  const photos = customerPhotos.slice(0, limit);

  if (photos.length === 0) return null;

  return (
    <section className="section camerarolls" aria-label={lang === 'fr' ? 'Photos clients' : 'Customer photos'}>
      <div className="wrap">
        <div className="camerarolls__head">
          <h2 className="h2">{lang === 'fr' ? 'Porté par nos clients' : 'Worn by Real Customers'}</h2>
        </div>
        <div className="camerarolls__grid">
          {photos.map((photo) => (
            <figure key={photo.id} className="camerarolls__card">
              <img
                src={photo.src}
                alt={photo.alt}
                loading="lazy"
                decoding="async"
                width="320"
                height="400"
              />
              {(photo.customerName || photo.fitLabel) && (
                <figcaption>
                  <strong>{photo.customerName}</strong>
                  {photo.fitLabel && <span> · {photo.fitLabel}</span>}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
