import { useEffect, useRef, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { useLockScroll } from '../../lib/hooks.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getResponsiveSrcSet } from '../../lib/responsiveImage.js';
import './Gallery.css';

function Lightbox({ index, images, onClose, onMove, title }) {
  const { lang } = useLanguage();
  useLockScroll(index !== null);
  if (index === null || !images || images.length === 0) return null;
  const currentSrc = images[index];

  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-label={lang === 'fr' ? 'Image agrandie' : 'Enlarged photo'}>
      <button className="lightbox__close" aria-label={lang === 'fr' ? 'Fermer' : 'Close'}>
        <Icon name="close" size={26} />
      </button>
      <button
        className="lightbox__nav is-prev"
        onClick={(e) => {
          e.stopPropagation();
          onMove(-1);
        }}
        aria-label={lang === 'fr' ? 'Image précédente' : 'Previous image'}
      >
        <Icon name="arrow" size={22} />
      </button>
      <div className="lightbox__img" onClick={(e) => e.stopPropagation()}>
        <img
          src={currentSrc}
          srcSet={getResponsiveSrcSet(currentSrc)}
          sizes="90vw"
          alt={title || 'Vela Sculpt™'}
          decoding="async"
          width="900"
          height="1200"
        />
      </div>
      <button
        className="lightbox__nav"
        onClick={(e) => {
          e.stopPropagation();
          onMove(1);
        }}
        aria-label={lang === 'fr' ? 'Image suivante' : 'Next image'}
      >
        <Icon name="arrow" size={22} />
      </button>
      <p className="lightbox__count">
        {index + 1} / {images.length}
      </p>
    </div>
  );
}

function getIsDesktop() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(min-width: 990px)').matches;
}

export default function Gallery({ images, title, activeColor, videoHref }) {
  const { lang } = useLanguage();
  const [zoom, setZoom] = useState(null);
  const [active, setActive] = useState(0);
  const [isDesktop, setIsDesktop] = useState(getIsDesktop);
  const track = useRef(null);

  const list = images && images.length > 0 ? images : ['/images/image page produit/sans-manche/1.webp'];
  const imagesKey = (images || []).join('|');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 990px)');
    const onChange = (e) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  // Reset to first slide whenever the color images change
  useEffect(() => {
    setActive(0);
    if (track.current) {
      if (typeof track.current.scrollTo === 'function') {
        try {
          track.current.scrollTo({ left: 0, behavior: 'instant' });
        } catch {
          track.current.scrollLeft = 0;
        }
      } else {
        track.current.scrollLeft = 0;
      }
    }
  }, [imagesKey]);

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    setActive(Math.round(el.scrollLeft / (el.clientWidth || 1)));
  };

  const goTo = (i) => {
    setActive(i);
    if (track.current) {
      const targetLeft = i * track.current.clientWidth;
      if (typeof track.current.scrollTo === 'function') {
        try {
          track.current.scrollTo({ left: targetLeft, behavior: 'smooth' });
        } catch {
          track.current.scrollLeft = targetLeft;
        }
      } else {
        track.current.scrollLeft = targetLeft;
      }
    }
  };

  const move = (step) => setZoom((z) => (z + step + list.length) % list.length);

  return (
    <div className="gallery">
      {isDesktop ? (
        /* DESKTOP (≥ 990px): One main image + row of thumbnails */
        <div className="gallery__desktop">
          <div
            className="gallery__desktop-main"
            onClick={() => setZoom(active)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setZoom(active);
            }}
            aria-label={lang === 'fr' ? `Agrandir la photo ${active + 1}` : `Enlarge photo ${active + 1}`}
          >
            <img
              key={`${activeColor}-${active}`}
              src={list[active] || list[0]}
              srcSet={getResponsiveSrcSet(list[active] || list[0])}
              sizes="(min-width: 990px) 48vw, 100vw"
              alt={`${title || 'Vela Sculpt™'} — ${activeColor || ''} — view ${active + 1}`}
              className="gallery__desktop-photo"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              width="800"
              height="1000"
            />
            <span className="gallery__zoom">
              <Icon name="zoom" size={18} />
            </span>
            {active === 0 && videoHref && (
              <button
                type="button"
                className="gallery__video-pill"
                onClick={(e) => {
                  e.stopPropagation();
                  const target = document.querySelector(videoHref);
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                aria-label={lang === 'fr' ? 'Voir la vidéo du produit' : 'Watch product video'}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                <span>{lang === 'fr' ? 'Vidéo en action' : 'Video demo'}</span>
              </button>
            )}
          </div>

          {list.length > 1 && (
            <div className="gallery__desktop-thumbs" role="tablist" aria-label="Product thumbnails">
              {list.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  className={`gallery__desktop-thumb ${i === active ? 'is-active' : ''}`}
                  onClick={() => setActive(i)}
                  aria-label={`Photo ${i + 1}`}
                  role="tab"
                  aria-selected={i === active}
                >
                  <img
                    src={src}
                    srcSet={getResponsiveSrcSet(src)}
                    sizes="72px"
                    alt=""
                    width="72"
                    height="90"
                    loading="lazy"
                    decoding="async"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* MOBILE (< 990px): Swipe carousel with dots */
        <div className="gallery__mobile">
          <div className="gallery__track" ref={track} onScroll={onScroll}>
            {list.map((src, i) => (
              <div
                key={`${src}-${i}`}
                className="gallery__slide"
                onClick={() => setZoom(i)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setZoom(i);
                }}
                aria-label={lang === 'fr' ? `Agrandir la photo ${i + 1}` : `Enlarge photo ${i + 1}`}
              >
                <img
                  src={src}
                  srcSet={getResponsiveSrcSet(src)}
                  sizes="(max-width: 989px) 100vw, 48vw"
                  alt={`${title || 'Vela Sculpt™'} — ${activeColor || ''} — view ${i + 1}`}
                  className="gallery__photo"
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'auto'}
                  decoding={i === 0 ? 'sync' : 'async'}
                  width="480"
                  height="480"
                />
                <span className="gallery__zoom">
                  <Icon name="zoom" size={18} />
                </span>
                {i === 0 && videoHref && (
                  <button
                    type="button"
                    className="gallery__video-pill"
                    onClick={(e) => {
                      e.stopPropagation();
                      const target = document.querySelector(videoHref);
                      if (target) {
                        target.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    aria-label={lang === 'fr' ? 'Voir la vidéo du produit' : 'Watch product video'}
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    <span>{lang === 'fr' ? 'Vidéo en action' : 'Video demo'}</span>
                  </button>
                )}
              </div>
            ))}
          </div>

          {list.length > 1 && (
            <div className="gallery__dots" role="tablist" aria-label={lang === 'fr' ? 'Photos du produit' : 'Product photos'}>
              {list.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={i === active ? 'is-active' : ''}
                  onClick={() => goTo(i)}
                  aria-label={`Photo ${i + 1}`}
                  aria-selected={i === active}
                  role="tab"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {zoom !== null && (
        <Lightbox index={zoom} images={list} onClose={() => setZoom(null)} onMove={move} title={title} />
      )}
    </div>
  );
}
