import { useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { isExtendedSize, sizeChart } from '../../data/product.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useLockScroll } from '../../lib/hooks.js';
import './SizeFinder.css';

export function recommendSize(kg, cm, lang = 'en') {
  if (!Number.isFinite(kg) || !Number.isFinite(cm) || kg <= 0 || cm <= 0) return null;
  const matches = sizeChart.filter((r) => kg >= r.kg[0] && kg <= r.kg[1]);
  if (!matches.length) {
    if (kg < sizeChart[0].kg[0]) {
      return {
        sizes: ['S'],
        fit: lang === 'fr' ? 'Compression souple et confortable.' : 'Smooth, comfortable compression.',
      };
    }
    if (kg > sizeChart[sizeChart.length - 1].kg[1]) {
      return {
        sizes: [sizeChart[sizeChart.length - 1].size],
        fit: lang === 'fr' ? 'Coupe enveloppante et maintien ferme.' : 'Close contouring and firm support.',
      };
    }
    return null;
  }
  const row = matches[0];
  let fit =
    lang === 'fr'
      ? 'Coupe standard ajustée, idéale sous vos vêtements au quotidien.'
      : 'Standard ergonomic fit, ideal for everyday wear under shirts.';
  if (cm < row.cm[0]) {
    fit =
      lang === 'fr'
        ? 'Bien couvrant sur le torse et les hanches.'
        : 'Full coverage across the chest and torso.';
  } else if (cm > row.cm[1]) {
    fit =
      lang === 'fr'
        ? 'Coupe athlétique dynamique sur le haut du corps.'
        : 'Athletic fit across the upper body.';
  }
  return { sizes: matches.map((m) => m.size), fit };
}

export default function SizeFinder({ open, onClose, onApply }) {
  const { lang } = useLanguage();
  const [unit, setUnit] = useState(lang === 'fr' ? 'metric' : 'imperial');
  // Imperial inputs (US default)
  const [lbs, setLbs] = useState('');
  const [feet, setFeet] = useState('5');
  const [inches, setInches] = useState('10');
  // Metric inputs
  const [kg, setKg] = useState('');
  const [cm, setCm] = useState('');

  useLockScroll(open);
  if (!open) return null;

  let resolvedKg = 0;
  let resolvedCm = 0;
  let hasInput = false;

  if (unit === 'imperial') {
    const numLbs = parseFloat(lbs);
    const numFt = parseFloat(feet);
    const numIn = parseFloat(inches || '0');
    if (numLbs > 0 && numFt > 0) {
      hasInput = true;
      resolvedKg = numLbs * 0.453592;
      resolvedCm = (numFt * 12 + numIn) * 2.54;
    }
  } else {
    const numKg = parseFloat(kg);
    const numCm = parseFloat(cm);
    if (numKg > 0 && numCm > 0) {
      hasInput = true;
      resolvedKg = numKg;
      resolvedCm = numCm;
    }
  }

  const result = hasInput ? recommendSize(resolvedKg, resolvedCm, lang) : null;
  const outOfRange = hasInput && !result;

  const handleApply = (sizeVal) => {
    try {
      if (typeof onApply === 'function') onApply(sizeVal);
      if (typeof onClose === 'function') onClose();
    } catch {
      if (typeof onClose === 'function') onClose();
    }
  };

  return (
    <div
      className="modal"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'fr' ? 'Guide des tailles interactif' : 'Interactive Size Guide'}
    >
      <div className="modal__card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal__close"
          onClick={onClose}
          aria-label={lang === 'fr' ? 'Fermer' : 'Close'}
        >
          <Icon name="close" size={22} />
        </button>

        <span className="eyebrow">
          {lang === 'fr' ? 'Guide & Calculateur de Taille' : 'Size Guide & Fit Finder'}
        </span>
        <h3 className="modal__title">
          {lang === 'fr' ? 'Trouvez votre taille en 2 chiffres' : 'Find your exact size'}
        </h3>
        <p className="modal__lead">
          {lang === 'fr'
            ? 'Entre deux tailles ? Prenez la taille au-dessus pour un confort quotidien.'
            : 'Between sizes? Size up for all-day comfort under shirts.'}
        </p>

        {/* Unit switcher: US Imperial (default) vs Metric */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            onClick={() => setUnit('imperial')}
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              fontSize: 12.5,
              fontWeight: 600,
              border: `1px solid ${unit === 'imperial' ? 'var(--brand)' : 'var(--line)'}`,
              background: unit === 'imperial' ? 'var(--brand-tint)' : 'var(--white)',
              color: unit === 'imperial' ? 'var(--brand-dark)' : 'var(--muted)',
              cursor: 'pointer',
            }}
          >
            US (lbs / ft-in)
          </button>
          <button
            type="button"
            onClick={() => setUnit('metric')}
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              fontSize: 12.5,
              fontWeight: 600,
              border: `1px solid ${unit === 'metric' ? 'var(--brand)' : 'var(--line)'}`,
              background: unit === 'metric' ? 'var(--brand-tint)' : 'var(--white)',
              color: unit === 'metric' ? 'var(--brand-dark)' : 'var(--muted)',
              cursor: 'pointer',
            }}
          >
            Metric (kg / cm)
          </button>
        </div>

        {unit === 'imperial' ? (
          <div className="modal__fields">
            <label>
              {lang === 'fr' ? 'Poids (lbs)' : 'Weight'}
              <span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="90"
                  max="450"
                  value={lbs}
                  onChange={(e) => setLbs(e.target.value)}
                  placeholder="180"
                />
                lbs
              </span>
            </label>
            <label>
              {lang === 'fr' ? 'Taille (ft / in)' : 'Height'}
              <span style={{ gap: 6 }}>
                <select
                  value={feet}
                  onChange={(e) => setFeet(e.target.value)}
                  aria-label="Feet"
                  style={{ border: 0, background: 'transparent', fontWeight: 600, minWidth: 36 }}
                >
                  {[4, 5, 6, 7].map((f) => (
                    <option key={f} value={String(f)}>
                      {f} ft
                    </option>
                  ))}
                </select>
                <select
                  value={inches}
                  onChange={(e) => setInches(e.target.value)}
                  aria-label="Inches"
                  style={{ border: 0, background: 'transparent', fontWeight: 600, minWidth: 42 }}
                >
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((inc) => (
                    <option key={inc} value={String(inc)}>
                      {inc} in
                    </option>
                  ))}
                </select>
              </span>
            </label>
          </div>
        ) : (
          <div className="modal__fields">
            <label>
              {lang === 'fr' ? 'Poids' : 'Weight'}
              <span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={kg}
                  onChange={(e) => setKg(e.target.value)}
                  placeholder="80"
                />
                kg
              </span>
            </label>
            <label>
              {lang === 'fr' ? 'Taille' : 'Height'}
              <span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={cm}
                  onChange={(e) => setCm(e.target.value)}
                  placeholder="178"
                />
                cm
              </span>
            </label>
          </div>
        )}

        {result && (
          <div className="size-result">
            <p>
              {lang === 'fr' ? 'Taille conseillée :' : 'Recommended size:'}{' '}
              <strong>{result.sizes.join(lang === 'fr' ? ' ou ' : ' or ')}</strong>
            </p>
            {result.sizes.length > 1 && (
              <small>
                {lang === 'fr'
                  ? 'La plus petite pour une compression ferme, la plus grande pour un confort souple.'
                  : 'Smaller for firmer compression, larger for relaxed daily comfort.'}
              </small>
            )}
            <small>{result.fit}</small>
            <button type="button" className="btn btn--dark btn--block" onClick={() => handleApply(result.sizes[0])}>
              {isExtendedSize(result.sizes[0])
                ? (lang === 'fr'
                    ? `Demander la taille ${result.sizes[0]} (Bientôt dispo)`
                    : `Request size ${result.sizes[0]} (Coming Soon)`)
                : (lang === 'fr'
                    ? `Appliquer la taille ${result.sizes[0]}`
                    : `Apply size ${result.sizes[0]}`)}
            </button>
          </div>
        )}

        {outOfRange && (
          <p className="size-result is-empty">
            {lang === 'fr'
              ? 'Hors grille standard — contactez support@zvar-shop.com pour un conseil personnalisé.'
              : 'Outside standard range — email support@zvar-shop.com for sizing help.'}
          </p>
        )}

        <div className="size-table-wrap">
          <table className="size-table">
            <thead>
              <tr>
                <th>{lang === 'fr' ? 'Taille' : 'Size'}</th>
                <th>{lang === 'fr' ? 'Poids' : 'Weight'}</th>
                <th>{lang === 'fr' ? 'Stature' : 'Height'}</th>
                <th>{lang === 'fr' ? 'Poitrine' : 'Chest'}</th>
              </tr>
            </thead>
            <tbody>
              {sizeChart.map((r) => (
                <tr
                  key={r.size}
                  className={result?.sizes.includes(r.size) ? 'is-match' : ''}
                  onClick={() => handleApply(r.size)}
                  style={{ cursor: 'pointer' }}
                  title={
                    r.comingSoon
                      ? (lang === 'fr' ? `Demander la taille ${r.size} (Bientôt dispo)` : `Request size ${r.size} (Coming Soon)`)
                      : (lang === 'fr' ? `Sélectionner la taille ${r.size}` : `Select size ${r.size}`)
                  }
                >
                  <td>
                    <strong>{r.size}</strong>
                    {r.comingSoon && (
                      <span
                        style={{
                          display: 'inline-block',
                          marginLeft: 6,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: 'var(--brand-tint)',
                          color: 'var(--brand-dark)',
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: 'uppercase',
                        }}
                      >
                        {lang === 'fr' ? 'Bientôt' : 'Soon'}
                      </span>
                    )}
                  </td>
                  <td>{unit === 'imperial' ? r.lbs : `${r.kg[0]}–${r.kg[1]} kg`}</td>
                  <td>{unit === 'imperial' ? r.heightIn : `${r.cm[0]}–${r.cm[1]} cm`}</td>
                  <td>{unit === 'imperial' ? r.chestIn : r.chest}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
