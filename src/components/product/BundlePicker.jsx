import Icon from '../ui/Icon.jsx';
import {
  bundles as defaultBundles,
  colors as defaultColors,
  discoveryCategories,
  extendedSizes,
  isExtendedSize,
  sizes,
} from '../../data/product.js';
import { colorHex, getColorImages, getLocalizedProduct, matchProductColor, products } from '../../data/catalog.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { price } from '../../lib/format.js';
import { getMobileSrc } from '../../lib/responsiveImage.js';
import './BundlePicker.css';

const cutsList = products.slice(0, 3);

function VariantRows({
  variants,
  onChange,
  onSelectCut,
  onRequestExtendedSize,
  selectedHandle,
  productImage,
  availableColors,
  colorImages,
  model,
  lang,
  isTwoPlusOne,
  isDiscoveryPack,
}) {
  const { t } = useLanguage();
  const colorList = availableColors && availableColors.length ? availableColors : defaultColors;
  const comingSoonTag = lang === 'fr' ? 'Bientôt' : 'Soon';

  const renderExtendedSizeStrip = (targetHandle, targetColor) => {
    if (!onRequestExtendedSize) return null;
    return (
      <div className="extended-sizes-bar">
        <div className="extended-sizes-bar__head">
          <span>{lang === 'fr' ? 'Besoin de 3XL à 7XL ?' : 'Need 3XL – 7XL?'}</span>
          <em>{lang === 'fr' ? 'Bientôt dispo · Demander' : 'Coming soon · Request'}</em>
        </div>
        <div className="extended-sizes-bar__pills">
          {extendedSizes.map((sz) => (
            <button
              key={sz}
              type="button"
              className="extended-sizes-bar__pill"
              onClick={(e) => {
                e.stopPropagation();
                onRequestExtendedSize(sz, 'pill', targetHandle, targetColor);
              }}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>
    );
  };

  if (isDiscoveryPack) {
    return (
      <div className="discovery-variants">
        <p className="variants__label">
          {lang === 'fr'
            ? 'Personnalisez vos 3 coupes (modèle, couleur & taille) :'
            : 'Customize your 3 fits (Fit, Color & Size):'}
        </p>
        {variants.map((v, i) => {
          const cutHandle = v.handle || discoveryCategories[i]?.handle || 'vela-sculpt-sans-manches';
          const cutProduct = products.find((p) => p.handle === cutHandle) || products[0];
          const locCut = getLocalizedProduct(cutProduct, lang);
          const cutColors = cutProduct.colors.map((c) => {
            const found = defaultColors.find((col) => col.label.toLowerCase() === c.toLowerCase() || col.id === c.toLowerCase());
            return {
              id: found?.id || c.toLowerCase().replace(/\s+/g, '-'),
              label: c,
              hex: found?.hex || colorHex[c] || '#1a1a1a',
            };
          });
          const matchedColorLabel = matchProductColor(cutProduct.colors, v.color);
          const currentColor = cutColors.find((c) => c.label === matchedColorLabel) || cutColors[0];
          const imgs = getColorImages(cutProduct, matchedColorLabel);
          const colorImg = (imgs && imgs[0]) || cutProduct.colorImages?.[cutProduct.colors[0]]?.[0] || '/images/image page produit/demi-manche/1.webp';
          const isCardActive = selectedHandle === cutProduct.handle;

          return (
            <div
              className={`discovery-variant-card ${isCardActive ? 'is-active' : ''}`}
              key={i}
              onClick={() => onSelectCut && onSelectCut(cutProduct.handle, currentColor.id)}
              style={{ cursor: 'pointer' }}
            >
              <div className="discovery-variant-card__header">
                <span className="discovery-variant-card__number">{i + 1}</span>
                <strong className="discovery-variant-card__title">{locCut.shortTitle || locCut.title}</strong>
                {locCut.badge && <span className="discovery-variant-card__badge">{locCut.badge}</span>}
              </div>
              <div className="variant">
                <div className="variant__thumb">
                  <img
                    src={colorImg}
                    alt={locCut.shortTitle || locCut.title}
                    width="60"
                    height="60"
                    loading="lazy"
                    decoding="async"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
                  />
                </div>

                {/* 1. Sélecteur de modèle / coupe (T-shirt) */}
                <label
                  className="select select--cut"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCut && onSelectCut(cutProduct.handle, currentColor.id);
                  }}
                >
                  <select
                    value={cutHandle}
                    onFocus={() => onSelectCut && onSelectCut(cutProduct.handle, currentColor.id)}
                    onChange={(e) => {
                      const newHandle = e.target.value;
                      const nextProd = products.find((p) => p.handle === newHandle) || products[0];
                      const nextColorId = nextProd.colors[0].toLowerCase().replace(/\s+/g, '-');
                      onChange(i, { handle: newHandle, color: nextColorId });
                      onSelectCut && onSelectCut(newHandle, nextColorId);
                    }}
                    aria-label={lang === 'fr' ? `Coupe article ${i + 1}` : `Fit item ${i + 1}`}
                  >
                    {cutsList.map((cp) => {
                      const lcp = getLocalizedProduct(cp, lang);
                      return (
                        <option key={cp.handle} value={cp.handle}>
                          {lcp.shortTitle}
                        </option>
                      );
                    })}
                  </select>
                  <Icon name="chevron" size={14} />
                </label>

                {/* 2. Sélecteur de couleur */}
                <label
                  className="select"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCut && onSelectCut(cutProduct.handle, currentColor.id);
                  }}
                >
                  <span className="select__dot" style={{ background: currentColor.hex }} />
                  <select
                    value={currentColor.id}
                    onFocus={() => onSelectCut && onSelectCut(cutProduct.handle, currentColor.id)}
                    onChange={(e) => {
                      const newColorId = e.target.value;
                      onChange(i, { color: newColorId });
                      onSelectCut && onSelectCut(cutProduct.handle, newColorId);
                    }}
                    aria-label={lang === 'fr' ? `Couleur article ${i + 1}` : `Color item ${i + 1}`}
                  >
                    {cutColors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {t('color_names.' + c.label, c.label)}
                      </option>
                    ))}
                  </select>
                  <Icon name="chevron" size={14} />
                </label>

                {/* 3. Sélecteur de taille */}
                <label
                  className="select"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCut && onSelectCut(cutProduct.handle, currentColor.id);
                  }}
                >
                  <select
                    value={v.size || 'L'}
                    onFocus={() => onSelectCut && onSelectCut(cutProduct.handle, currentColor.id)}
                    onChange={(e) => {
                      const nextSize = e.target.value;
                      if (isExtendedSize(nextSize)) {
                        onRequestExtendedSize &&
                          onRequestExtendedSize(nextSize, 'dropdown', 'pack-decouverte', currentColor.id);
                        return;
                      }
                      onChange(i, { size: nextSize });
                    }}
                    aria-label={lang === 'fr' ? `Taille article ${i + 1}` : `Size item ${i + 1}`}
                  >
                    {sizes.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    <optgroup label={lang === 'fr' ? 'Grandes tailles (Bientôt dispo)' : 'Extended Sizes (Coming Soon)'}>
                      {extendedSizes.map((s) => (
                        <option key={s} value={s}>
                          {s} ({comingSoonTag})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <Icon name="chevron" size={14} />
                </label>
              </div>
            </div>
          );
        })}
        {renderExtendedSizeStrip('pack-decouverte', variants[0]?.color || 'noir')}
      </div>
    );
  }

  return (
    <div className="variants">
      <div className="variants__label-row">
        <p className="variants__label">
          {lang === 'fr' ? 'Couleur & taille par article :' : 'Color & Size per shirt:'}
        </p>
        <span className="variants__size-tip">
          {lang === 'fr' ? '💡 Prenez votre taille habituelle' : '💡 Pick your usual T-shirt size'}
        </span>
      </div>
      {variants.map((v, i) => {
        const cutProduct = model || products[0];
        const safeColors = Array.isArray(cutProduct?.colors) && cutProduct.colors.length ? cutProduct.colors : ['Noir'];
        const cutColors = safeColors.map((c) => {
          const found = defaultColors.find((col) => col.label.toLowerCase() === c.toLowerCase() || col.id === c.toLowerCase());
          return {
            id: found?.id || c.toLowerCase().replace(/\s+/g, '-'),
            label: c,
            hex: found?.hex || colorHex[c] || '#1a1a1a',
          };
        });
        const matchedColorLabel = matchProductColor(safeColors, v?.color);
        const currentColor = cutColors.find((c) => c.label === matchedColorLabel) || cutColors[0];
        const imgs = getColorImages(cutProduct, matchedColorLabel);
        const colorImg = (imgs && imgs[0]) || cutProduct?.colorImages?.[safeColors[0]]?.[0] || '/images/image page produit/sans-manche/1.webp';

        const isFree = isTwoPlusOne && i === 2;
        const row = (
          <div className="variant" key={!isFree ? i : undefined}>
            <div className="variant__thumb">
              <img
                src={getMobileSrc(colorImg)}
                alt={currentColor?.label || 'Thumbnail'}
                width="44"
                height="52"
                loading="lazy"
                decoding="async"
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
              />
            </div>

            {/* 1. Sélecteur de couleur */}
            <label className="select" onClick={(e) => e.stopPropagation()}>
              <span className="select__dot" style={{ background: currentColor?.hex || '#1a1a1a' }} />
              <select
                value={currentColor.id}
                onFocus={() => onSelectCut && onSelectCut(cutProduct.handle, currentColor.id)}
                onChange={(e) => {
                  const newColorId = e.target.value;
                  onChange(i, { color: newColorId });
                  onSelectCut && onSelectCut(cutProduct.handle, newColorId);
                }}
                aria-label={lang === 'fr' ? `Couleur article ${i + 1}` : `Color item ${i + 1}`}
              >
                {cutColors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t('color_names.' + c.label, c.label)}
                  </option>
                ))}
              </select>
              <Icon name="chevron" size={14} />
            </label>

            {/* 2. Sélecteur de taille */}
            <label className="select" onClick={(e) => e.stopPropagation()}>
              <select
                value={v.size || 'L'}
                onFocus={() => onSelectCut && onSelectCut(cutProduct.handle, currentColor.id)}
                onChange={(e) => {
                  const nextSize = e.target.value;
                  if (isExtendedSize(nextSize)) {
                    onRequestExtendedSize &&
                      onRequestExtendedSize(nextSize, 'dropdown', cutProduct.handle, currentColor.id);
                    return;
                  }
                  onChange(i, { size: nextSize });
                }}
                aria-label={lang === 'fr' ? `Taille article ${i + 1}` : `Size item ${i + 1}`}
              >
                {sizes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <optgroup label={lang === 'fr' ? 'Grandes tailles (Bientôt dispo)' : 'Extended Sizes (Coming Soon)'}>
                  {extendedSizes.map((s) => (
                    <option key={s} value={s}>
                      {s} ({comingSoonTag})
                    </option>
                  ))}
                </optgroup>
              </select>
              <Icon name="chevron" size={14} />
            </label>
          </div>
        );

        if (isFree) {
          let freeNounEn = 'tank';
          let freeNounFr = 'débardeur';
          if (model?.handle === 'vela-sculpt-demi-manches') {
            freeNounEn = 'shirt';
            freeNounFr = 't-shirt';
          } else if (model?.handle === 'vela-sculpt-manches-longues') {
            freeNounEn = 'long sleeve';
            freeNounFr = 'manches longues';
          }

          return (
            <div className="variant-free-box" key={i}>
              <div className="variant-free-banner">
                <Icon name="gift" size={14} />
                <span>
                  {lang === 'fr'
                    ? `3ᵉ ${freeNounFr} 100% offert`
                    : `3rd ${freeNounEn} 100% FREE`}
                </span>
              </div>
              {row}
            </div>
          );
        }

        return row;
      })}
      {renderExtendedSizeStrip(model?.handle || selectedHandle || products[0].handle, variants[0]?.color || 'noir')}
    </div>
  );
}

function BundleCard({
  bundle,
  selected,
  onSelect,
  variants,
  onVariantChange,
  onSelectCut,
  onRequestExtendedSize,
  selectedHandle,
  productImage,
  availableColors,
  colorImages,
  model,
  lang,
}) {
  const card = (
    <div
      className={`bundle ${selected ? 'is-selected' : ''} ${bundle.highlight ? 'is-featured' : ''}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="bundle__head">
        <button
          type="button"
          className="radio"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          aria-label={lang === 'fr' ? `Sélectionner ${bundle.title}` : `Select ${bundle.title}`}
          aria-pressed={selected}
        />
        <div className="bundle__title">
          <p>
            <strong>{bundle.title}</strong>
            {bundle.badge && <em className="bundle__badge">{bundle.badge}</em>}
          </p>
          {bundle.subtitle && <span>{bundle.subtitle}</span>}
        </div>
        <div className="bundle__price">
          <strong>{price(bundle.price)}</strong>
          {bundle.compareAt && bundle.compareAt > bundle.price && (
            <s className="bundle__compare">{price(bundle.compareAt)}</s>
          )}
          {bundle.codeNote && (
            <small className="bundle__code-note">{bundle.codeNote}</small>
          )}
          {bundle.savings > 0 && (
            <small className="bundle__save">
              {lang === 'fr' ? `−${price(bundle.savings)}` : `Save ${price(bundle.savings)}`}
            </small>
          )}
          {bundle.perUnit && (
            <small className="bundle__per-unit">${bundle.perUnit}/{lang === 'fr' ? 'pc' : 'ea'}</small>
          )}
        </div>
      </div>

      {selected && (
        <div className="bundle__body" onClick={(e) => e.stopPropagation()}>
          {bundle.freeShipping && (
            <p className="bundle__ship">
              <Icon name="check" size={16} strokeWidth={2.4} />{' '}
              {lang === 'fr' ? 'Livraison offerte' : 'FREE SHIPPING'}
            </p>
          )}
          <VariantRows
            variants={variants}
            onChange={onVariantChange}
            onSelectCut={onSelectCut}
            onRequestExtendedSize={onRequestExtendedSize}
            selectedHandle={selectedHandle}
            productImage={productImage}
            availableColors={availableColors}
            colorImages={colorImages}
            model={model}
            lang={lang}
            isTwoPlusOne={bundle.isTwoPlusOne}
            isDiscoveryPack={bundle.isDiscoveryPack}
          />
        </div>
      )}

      {bundle.gift && (
        <div className="bundle__gift">
          <Icon name="gift" size={18} /> {bundle.gift}
        </div>
      )}
    </div>
  );

  return (
    <li>
      <input type="radio" name="bundle" className="sr-only" checked={selected} onChange={onSelect} aria-label={bundle.title} />
      {card}
    </li>
  );
}

export default function BundlePicker({
  selectedId,
  onSelect,
  variants,
  onVariantChange,
  onSelectCut,
  onRequestExtendedSize,
  selectedHandle,
  productImage,
  availableColors,
  colorImages,
  model,
  items,
}) {
  const { lang } = useLanguage();
  const bundleList = items && items.length ? items : defaultBundles;

  return (
    <div className="bundles">
      <p className="bundles__heading">
        <Icon name="shield" size={16} />{' '}
        {lang === 'fr'
          ? 'Essayez sans risque — Garantie satisfait ou remboursé de 90 jours'
          : 'Risk-free trial — 90-Day Money-Back Guarantee'}
      </p>
      <ul>
        {bundleList.map((b) => (
          <BundleCard
            key={b.id}
            bundle={b}
            selected={b.id === selectedId}
            onSelect={() => onSelect(b.id)}
            variants={variants}
            onVariantChange={onVariantChange}
            onSelectCut={onSelectCut}
            onRequestExtendedSize={onRequestExtendedSize}
            selectedHandle={selectedHandle}
            productImage={productImage}
            availableColors={availableColors}
            colorImages={colorImages}
            model={model}
            lang={lang}
          />
        ))}
      </ul>
    </div>
  );
}
