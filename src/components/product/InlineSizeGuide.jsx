import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { sizeChart } from '../../data/product.js';
import Icon from '../ui/Icon.jsx';
import './InlineSizeGuide.css';

const sizeRows = sizeChart.map((r) => ({
  size: r.size,
  chestIn: r.chestIn,
  chestCm: r.chest,
  waistIn: r.waistIn,
  waistCm: r.waist,
  weightLbs: r.lbs,
  weightKg: `${r.kg[0]} – ${r.kg[1]} kg`,
  heightIn: r.heightIn,
  heightCm: `${r.cm[0]} – ${r.cm[1]} cm`,
  comingSoon: Boolean(r.comingSoon),
}));

export default function InlineSizeGuide({ onOpenCalculator, className = '' }) {
  const { lang } = useLanguage();
  // Default to inches ('in')
  const [unit, setUnit] = useState('in');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`inline-size-guide ${className}`}>
      <div className="inline-size-guide__header">
        <button
          type="button"
          className="inline-size-guide__trigger"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
        >
          <Icon name="ruler" size={17} />
          <span>
            {lang === 'fr'
              ? 'Guide des tailles (en pouces & cm)'
              : 'Size Chart (Inches & cm)'}
          </span>
          <span className={`inline-size-guide__arrow ${isOpen ? 'is-open' : ''}`}>
            ▼
          </span>
        </button>

        {onOpenCalculator && (
          <button
            type="button"
            className="inline-size-guide__calc-btn"
            onClick={onOpenCalculator}
          >
            <Icon name="sparkle" size={13} />{' '}
            {lang === 'fr' ? 'Trouver ma taille' : 'Find My Size'}
          </button>
        )}
      </div>

      {isOpen && (
        <div className="inline-size-guide__content">
          <div className="inline-size-guide__unit-toggle">
            <span className="inline-size-guide__unit-label">
              {lang === 'fr' ? 'Unité de mesure :' : 'Unit of measurement:'}
            </span>
            <div className="inline-size-guide__pills">
              <button
                type="button"
                className={`inline-size-guide__pill ${unit === 'in' ? 'is-active' : ''}`}
                onClick={() => setUnit('in')}
              >
                {lang === 'fr' ? 'Pouces (in / lbs)' : 'Inches (in / lbs)'}
              </button>
              <button
                type="button"
                className={`inline-size-guide__pill ${unit === 'cm' ? 'is-active' : ''}`}
                onClick={() => setUnit('cm')}
              >
                {lang === 'fr' ? 'Centimètres (cm / kg)' : 'Centimeters (cm / kg)'}
              </button>
            </div>
          </div>

          <div className="inline-size-guide__table-wrap">
            <table className="inline-size-table">
              <thead>
                <tr>
                  <th>{lang === 'fr' ? 'Taille' : 'Size'}</th>
                  <th>{lang === 'fr' ? 'Tour de poitrine' : 'Chest'}</th>
                  <th>{lang === 'fr' ? 'Tour de taille' : 'Waist'}</th>
                  <th>{lang === 'fr' ? 'Poids conseillé' : 'Weight'}</th>
                  <th>{lang === 'fr' ? 'Stature' : 'Height'}</th>
                </tr>
              </thead>
              <tbody>
                {sizeRows.map((r) => (
                  <tr key={r.size}>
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
                    <td>{unit === 'in' ? r.chestIn : r.chestCm}</td>
                    <td>{unit === 'in' ? r.waistIn : r.waistCm}</td>
                    <td>{unit === 'in' ? r.weightLbs : r.weightKg}</td>
                    <td>{unit === 'in' ? r.heightIn : r.heightCm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="inline-size-guide__tip">
            <strong>{lang === 'fr' ? 'Entre deux tailles ?' : 'Between sizes?'}</strong>{' '}
            {lang === 'fr'
              ? 'Pour une compression ferme et sportive, choisissez la taille inférieure. Pour un confort plus décontracté sous chemise, prenez la taille supérieure.'
              : 'For firm athletic compression, size down. For relaxed daily comfort under dress shirts, size up.'}
          </p>
        </div>
      )}
    </div>
  );
}
