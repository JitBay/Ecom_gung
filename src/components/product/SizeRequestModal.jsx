import { useEffect, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { extendedSizes, sizeChart } from '../../data/product.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useLockScroll } from '../../lib/hooks.js';
import { recordSizeDemand } from '../../lib/sizeDemand.js';
import './SizeRequestModal.css';

export default function SizeRequestModal({
  open,
  initialSize = '3XL',
  productHandle = 'vela-sculpt-sans-manches',
  productTitle = 'Vela Sculpt™',
  color = '',
  onClose,
}) {
  const { lang } = useLanguage();
  const [selectedSize, setSelectedSize] = useState(initialSize);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedSize, setSubmittedSize] = useState('');
  const [error, setError] = useState('');

  useLockScroll(open);

  useEffect(() => {
    if (open && initialSize) {
      setSelectedSize(initialSize);
      setError('');
      setSubmittedSize('');
    }
  }, [open, initialSize]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const sizeInfo = sizeChart.find((r) => r.size === selectedSize);

  const handleSelectSize = (sz) => {
    setSelectedSize(sz);
    setSubmittedSize('');
    setError('');
    recordSizeDemand({
      size: sz,
      product: productHandle,
      color,
      action: 'select',
      source: 'modal',
      lang,
    });
  };

  const handleSubmitEmail = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(
        lang === 'fr'
          ? 'Veuillez saisir une adresse email valide.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await recordSizeDemand({
        size: selectedSize,
        product: productHandle,
        color,
        action: 'notify',
        email: trimmed,
        source: 'modal',
        lang,
      });
      setSubmittedSize(selectedSize);
      setEmail('');
    } catch {
      setError(
        lang === 'fr'
          ? 'Une erreur est survenue, veuillez réessayer.'
          : 'Something went wrong, please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="size-req-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-req-title"
      onClick={onClose}
    >
      <div className="size-req-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="size-req-close"
          onClick={onClose}
          aria-label={lang === 'fr' ? 'Fermer' : 'Close'}
        >
          <Icon name="close" size={20} />
        </button>

        <span className="size-req-badge">
          {lang === 'fr' ? 'Grandes tailles · Bientôt dispo' : 'Extended Sizes · Coming Soon'}
        </span>

        <h3 id="size-req-title" className="size-req-title">
          {lang === 'fr'
            ? `Taille ${selectedSize} — Demande enregistrée`
            : `Size ${selectedSize} — Request counted`}
        </h3>

        <p className="size-req-subtitle">
          {lang === 'fr'
            ? `Votre demande pour ${productTitle} en ${selectedSize} a bien été prise en compte. Nous priorisons notre prochaine production selon les tailles les plus demandées.`
            : `Your request for ${productTitle} in ${selectedSize} has been counted. We’re prioritizing our upcoming extended-size production run based on real customer demand.`}
        </p>

        <div className="size-req-pills" role="group" aria-label={lang === 'fr' ? 'Tailles étendues' : 'Extended sizes'}>
          {extendedSizes.map((sz) => (
            <button
              key={sz}
              type="button"
              className={`size-req-pill ${sz === selectedSize ? 'is-active' : ''}`}
              onClick={() => handleSelectSize(sz)}
            >
              {sz}
            </button>
          ))}
        </div>

        {sizeInfo && (
          <div className="size-req-specs">
            <span>
              <strong>{lang === 'fr' ? 'Poitrine' : 'Chest'}:</strong>{' '}
              {lang === 'fr' ? sizeInfo.chest : sizeInfo.chestIn}
            </span>
            <span>·</span>
            <span>
              <strong>{lang === 'fr' ? 'Poids' : 'Weight'}:</strong>{' '}
              {lang === 'fr' ? `${sizeInfo.kg[0]}–${sizeInfo.kg[1]} kg` : sizeInfo.lbs}
            </span>
          </div>
        )}

        {submittedSize === selectedSize ? (
          <div className="size-req-success" role="status">
            <Icon name="check" size={18} strokeWidth={2.4} />
            <span>
              {lang === 'fr'
                ? `Parfait ! Vous serez prévenu en priorité dès que la taille ${selectedSize} sera disponible.`
                : `You’re on the priority list! We’ll email you first as soon as ${selectedSize} drops.`}
            </span>
          </div>
        ) : (
          <form className="size-req-form" onSubmit={handleSubmitEmail} noValidate>
            <label htmlFor="size-req-email" className="size-req-form-label">
              {lang === 'fr'
                ? `Être prévenu dès la sortie du ${selectedSize} (optionnel) :`
                : `Get notified first when ${selectedSize} drops (optional):`}
            </label>
            <div className="size-req-input-row">
              <input
                id="size-req-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder={lang === 'fr' ? 'votre@email.com' : 'you@example.com'}
                autoComplete="email"
              />
              <button type="submit" className="btn btn--dark size-req-submit" disabled={submitting}>
                {submitting
                  ? '...'
                  : lang === 'fr'
                    ? 'M’alerter'
                    : 'Notify me'}
              </button>
            </div>
            {error && <p className="size-req-error">{error}</p>}
          </form>
        )}

        <button type="button" className="size-req-dismiss" onClick={onClose}>
          {lang === 'fr' ? 'Continuer sur la boutique' : 'Continue shopping'}
        </button>
      </div>
    </div>
  );
}
