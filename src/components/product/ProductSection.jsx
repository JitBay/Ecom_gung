import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import Gallery from './Gallery.jsx';
import BundlePicker from './BundlePicker.jsx';
import StickyCart from './StickyCart.jsx';
import ProductCustomerPhotos from './ProductCustomerPhotos.jsx';
import ExpressPaymentButtons from '../shopify/ExpressPaymentButtons.jsx';
import Icon from '../ui/Icon.jsx';
import JudgeMeBadge from '../reviews/JudgeMeBadge.jsx';
import LazyMount from '../ui/LazyMount.jsx';
import CyberWeekCountdown from '../ui/CyberWeekCountdown.jsx';
import CopyCodeButton from '../ui/CopyCodeButton.jsx';
import { lazyRetry } from '../../lib/lazyRetry.js';
import { CYBER_WEEK } from '../../data/offer.js';

const SizeFinder = lazyRetry(() => import('./SizeFinder.jsx'), 'size_finder');
const SizeRequestModal = lazyRetry(() => import('./SizeRequestModal.jsx'), 'size_request_modal');
const InlineSizeGuide = lazyRetry(() => import('./InlineSizeGuide.jsx'), 'inline_size_guide');
const BlackFridayDeal = lazyRetry(() => import('./BlackFridayDeal.jsx'), 'offer_deal');
const ProductDetails = lazyRetry(() => import('./ProductDetails.jsx'), 'product_details');
const ProductTrustBlock = lazyRetry(() => import('./ProductTrustBlock.jsx'), 'trust_block');
const ShopifyPaymentBadges = lazyRetry(() => import('../shopify/ShopifyPaymentBadges.jsx'), 'payment_badges');
import {
  badges,
  badgesEn,
  benefits,
  benefitsEn,
  colors,
  discoveryCategories,
  isExtendedSize,
  stats,
  statsEn,
} from '../../data/product.js';
import { recordSizeDemand } from '../../lib/sizeDemand.js';
import { colorHex, getColorImages, getLocalizedProduct, matchProductColor, products } from '../../data/catalog.js';
import { useCart } from '../../context/CartContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePricing } from '../../context/PricingContext.jsx';
import { useScrolledPast } from '../../lib/hooks.js';
import { trackViewContent } from '../../lib/analytics.js';
import { resolveShopifyVariantId } from '../../lib/shopify.js';
import { SHOPIFY_PRODUCT_GIDS, trackShopifyProductView } from '../../lib/shopifyAnalytics.js';
import { price } from '../../lib/format.js';
import './ProductSection.css';

export default function ProductSection({ initialModelHandle, onModelChange, showModelSelector = false, isDiscoveryOffer = false }) {
  const { lang, t } = useLanguage();
  const { getPricing, cyberWeekActive } = usePricing();
  const isDiscovery = isDiscoveryOffer || initialModelHandle === 'pack-decouverte';
  const cutsList = useMemo(() => products.slice(0, 3), []);
  const [selectedHandle, setSelectedHandle] = useState(
    initialModelHandle && initialModelHandle !== 'pack-decouverte'
      ? initialModelHandle
      : cutsList[0].handle
  );

  useEffect(() => {
    if (initialModelHandle) {
      setSelectedHandle(initialModelHandle);
    }
  }, [initialModelHandle]);

  const currentModel = products.find((p) => p.handle === selectedHandle) || products[0];
  const localizedModel = getLocalizedProduct(currentModel, lang);
  const [selectedColor, setSelectedColor] = useState(currentModel.colors[0] || 'Noir');

  const activeHandle = isDiscovery ? 'pack-decouverte' : currentModel.handle;
  const activeVariantId = resolveShopifyVariantId({
    handle: activeHandle,
    color: selectedColor,
    size: 'L',
  });
  const livePricing = getPricing(activeHandle, activeVariantId);

  useEffect(() => {
    trackViewContent({
      id: activeHandle,
      title: localizedModel.title,
      price: livePricing.price,
    });
    // FIX #4 — Wait one frame so <title> is updated before reading document.title
    const sendPv = () => {
      trackShopifyProductView({
        handle: activeHandle,
        productGid: SHOPIFY_PRODUCT_GIDS[activeHandle] || SHOPIFY_PRODUCT_GIDS['vela-sculpt-sans-manches'],
        variantGid: activeVariantId,
        name: localizedModel.title || currentModel.title,
        variantName: selectedColor || 'Standard',
        price: String(livePricing.price),
        quantity: 1,
      });
    };
    const raf = requestAnimationFrame(sendPv);
    window.addEventListener('zvar:consent-granted', sendPv);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('zvar:consent-granted', sendPv);
    };
  }, [activeHandle, activeVariantId, livePricing.price, localizedModel.title, currentModel.title, selectedColor]);

  const availableColors = useMemo(() => {
    return currentModel.colors.map((c) => {
      const found = colors.find(
        (col) => col.label.toLowerCase() === c.toLowerCase() || col.id === c.toLowerCase().replace(/\s+/g, '-')
      );
      return {
        id: found?.id || c.toLowerCase().replace(/\s+/g, '-'),
        label: c,
        hex: found?.hex || colorHex[c] || '#1a1a1a',
      };
    });
  }, [currentModel.colors]);



  const modelBundles = useMemo(() => {
    const singleCyberNote =
      cyberWeekActive && livePricing.cyberCodePrice
        ? (lang === 'fr'
          ? `${price(livePricing.cyberCodePrice)} avec ${CYBER_WEEK.code}`
          : `${price(livePricing.cyberCodePrice)} with ${CYBER_WEEK.code}`)
        : null;
    const threePackCyberNote =
      cyberWeekActive && livePricing.threePackCyberCodePrice
        ? (lang === 'fr'
          ? `${price(livePricing.threePackCyberCodePrice)} avec ${CYBER_WEEK.code}`
          : `${price(livePricing.threePackCyberCodePrice)} with ${CYBER_WEEK.code}`)
        : null;

    if (isDiscovery) {
      return [
        {
          id: 1,
          qty: 3,
          isDiscoveryPack: true,
          perUnit: livePricing.discoveryPerUnit,
          title: lang === 'fr' ? 'Pack Découverte — 3 Coupes' : 'Discovery Pack — 3 Fits',
          subtitle:
            lang === 'fr'
              ? `1 Débardeur + 1 Demi-manches + 1 Manches longues inclus ($${livePricing.discoveryPerUnit} pièce)`
              : `1 Tank Top + 1 Short Sleeve + 1 Long Sleeve ($${livePricing.discoveryPerUnit} each)`,
          price: livePricing.price,
          compareAt: livePricing.compareAt,
          savings: livePricing.singleSavings > 0 ? livePricing.singleSavings : null,
          codeNote: singleCyberNote,
          badge: lang === 'fr' ? 'Pack 3 Coupes' : '3-Fit Bundle',
          freeShipping: true,
          highlight: true,
        },
      ];
    }

    const p1 = livePricing.price;
    const c1 = livePricing.compareAt;
    const s1 = livePricing.singleSavings > 0 ? livePricing.singleSavings : null;
    const p3 = livePricing.threePackPrice;
    const c3 = livePricing.threePackCompareAt;
    const perUnit = livePricing.threePackPerUnit;
    const s3 = livePricing.threePackSavings;

    let nounEn = 'Tank';
    let nounPluralEn = 'Tanks';
    let nounFr = 'Débardeur';
    let nounPluralFr = 'Débardeurs';

    if (currentModel.handle === 'vela-sculpt-demi-manches') {
      nounEn = 'Shirt';
      nounPluralEn = 'Shirts';
      nounFr = 'T-shirt';
      nounPluralFr = 'T-shirts';
    } else if (currentModel.handle === 'vela-sculpt-manches-longues') {
      nounEn = 'Long Sleeve';
      nounPluralEn = 'Long Sleeves';
      nounFr = 'Manches Longues';
      nounPluralFr = 'Manches Longues';
    }

    return [
      {
        id: 3,
        qty: 3,
        isTwoPlusOne: true,
        perUnit,
        title: lang === 'fr'
          ? `3 ${nounPluralFr} pour ${price(p3)} — 2 Achetés, 1 OFFERT`
          : `3 for ${price(p3)} — Buy 2, Get 1 FREE`,
        subtitle: lang === 'fr'
          ? `Économisez ${price(s3)} · $${perUnit} chacun · Appliqué au paiement`
          : `You save ${price(s3)} · $${perUnit} each · Applied at checkout`,
        price: p3,
        compareAt: c3,
        savings: s3,
        codeNote: threePackCyberNote,
        badge: lang === 'fr' ? 'Le plus populaire' : 'Most popular',
        freeShipping: true,
        highlight: true,
      },
      {
        id: 1,
        qty: 1,
        title: lang === 'fr' ? `1 ${nounFr} pour ${price(p1)}` : `1 for ${price(p1)}`,
        subtitle: lang === 'fr'
          ? `1 ${nounFr.toLowerCase()} · Livraison suivie gratuite`
          : `Single ${nounEn.toLowerCase()} · Free tracked US shipping`,
        price: p1,
        compareAt: c1,
        savings: s1,
        codeNote: singleCyberNote,
        badge: '',
        freeShipping: true,
      },
    ];
  }, [
    currentModel.handle,
    livePricing.price,
    livePricing.compareAt,
    livePricing.singleSavings,
    livePricing.threePackPrice,
    livePricing.threePackCompareAt,
    livePricing.threePackPerUnit,
    livePricing.threePackSavings,
    livePricing.discoveryPerUnit,
    livePricing.cyberCodePrice,
    livePricing.threePackCyberCodePrice,
    cyberWeekActive,
    isDiscovery,
    lang,
  ]);

  const [bundleId, setBundleId] = useState(isDiscovery ? 1 : 3);
  const bundle = modelBundles.find((b) => b.id === bundleId) || modelBundles[0];

  const [variants, setVariants] = useState(() => {
    if (initialModelHandle === 'pack-decouverte' || isDiscoveryOffer) {
      return discoveryCategories.map((c) => ({
        handle: c.handle,
        color: c.defaultColor || 'noir',
        size: 'L',
      }));
    }
    const defaultColorId = availableColors[0]?.id || 'noir';
    return [
      { handle: initialModelHandle || cutsList[0].handle, color: defaultColorId, size: 'L' },
      { handle: initialModelHandle || cutsList[0].handle, color: defaultColorId, size: 'L' },
      { handle: initialModelHandle || cutsList[0].handle, color: defaultColorId, size: 'L' },
      { handle: initialModelHandle || cutsList[0].handle, color: defaultColorId, size: 'L' },
    ];
  });

  const [sizeOpen, setSizeOpen] = useState(false);
  const [atcRef, pastAtc] = useScrolledPast();
  const [hasScrolled, setHasScrolled] = useState(false);
  const { add, lines: cartLines, isCheckingOut } = useCart();

  useEffect(() => {
    const handleScroll = () => {
      setHasScrolled(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const [searchParams] = useSearchParams();
  const queryColor = searchParams.get('color');

  // Synchronize color and variants when switching model or when queryColor changes
  useEffect(() => {
    if (isDiscovery) {
      setBundleId(1);
      setVariants((prev) => {
        if (prev && prev.length === discoveryCategories.length && prev[0].handle) {
          return prev;
        }
        return discoveryCategories.map((c) => ({
          handle: c.handle,
          color: c.defaultColor || 'noir',
          size: 'L',
        }));
      });
      return;
    }
    const colorToUse = matchProductColor(
      currentModel.colors,
      queryColor || selectedColor || currentModel.colors[0] || 'Noir'
    );
    setSelectedColor(colorToUse);
    const matchingAvail = availableColors.find(
      (c) => c.label.toLowerCase() === colorToUse.toLowerCase()
    );
    const colorId = matchingAvail?.id || 'noir';
    setVariants((vs) =>
      vs.map((v) => ({
        ...v,
        handle: currentModel.handle,
        color: matchProductColor(currentModel.colors, v.color) === colorToUse ? v.color : colorId,
      }))
    );
  }, [currentModel.handle, availableColors, queryColor, isDiscovery]);

  const currentImages = getColorImages(currentModel, selectedColor);
  const chosen = variants.slice(0, bundle.qty);

  const updateVariant = (i, patch) => {
    let nextColor = patch.color;
    setVariants((vs) => {
      const item3MatchesItem1 = !isDiscovery && vs[0] && vs[2] && vs[0].color === vs[2].color && vs[0].size === vs[2].size;

      return vs.map((v, j) => {
        if (j !== i) {
          // If customer updates item 1, and the free 3rd item (index 2) still matches item 1, auto-sync item 3
          if (i === 0 && j === 2 && item3MatchesItem1 && !isDiscovery) {
            return {
              ...v,
              color: patch.color !== undefined ? patch.color : v.color,
              size: patch.size !== undefined ? patch.size : v.size,
            };
          }
          return v;
        }
        const next = { ...v, ...patch };
        if (patch.handle && patch.handle !== v.handle) {
          const nextModel = products.find((p) => p.handle === patch.handle) || products[0];
          const hasColor = nextModel.colors.some(
            (c) => c.toLowerCase() === (next.color || '').toLowerCase()
          );
          if (!hasColor) {
            next.color = 'noir';
            nextColor = 'noir';
          }
        }
        return next;
      });
    });

    const activeHandle = patch.handle || variants[i]?.handle || (isDiscovery ? discoveryCategories[i]?.handle : currentModel.handle);
    if (activeHandle) {
      setSelectedHandle(activeHandle);
      const activeModel = products.find((p) => p.handle === activeHandle) || currentModel;
      const targetColor = nextColor || patch.color || variants[i]?.color || activeModel.colors[0];
      const matched = matchProductColor(activeModel.colors, targetColor);
      setSelectedColor(matched);
    }
  };

  const handleSelectCut = (handle, colorId) => {
    setSelectedHandle(handle);
    const m = products.find((p) => p.handle === handle) || products[0];
    if (m) {
      const c = matchProductColor(m.colors, colorId);
      setSelectedColor(c);
    }
  };

  const [extendedSizeModal, setExtendedSizeModal] = useState({
    open: false,
    size: '3XL',
    productHandle: '',
    color: '',
  });

  // Track active size selection for ALL sizes (S–7XL) in real time
  const handleSelectExtendedSize = (size, source = 'dropdown', prodHandle = '', colorVal = '') => {
    const cleanSize = String(size || '').trim().toUpperCase();
    if (!cleanSize) return;
    const targetHandle = prodHandle || (isDiscovery ? 'pack-decouverte' : currentModel.handle);
    const targetColor = colorVal || selectedColor || '';
    recordSizeDemand({
      size: cleanSize,
      product: targetHandle,
      color: targetColor,
      action: 'select',
      source,
      lang,
    });
  };

  const applySize = (size) => {
    setVariants((vs) => vs.map((v) => ({ ...v, size })));
    setSizeOpen(false);
    handleSelectExtendedSize(size, 'size-finder');
  };

  const handleSelectColor = (colorName) => {
    const matchedColor = matchProductColor(currentModel.colors, colorName);
    setSelectedColor(matchedColor);
    // Update ?color= in the browser URL while preserving all existing parameters (UTMs, etc.)
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        params.set('color', matchedColor);
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      } catch (err) {
        // ignore
      }
    }
    const matched = availableColors.find(
      (c) => c.label.toLowerCase() === matchedColor.toLowerCase() || c.id === matchedColor.toLowerCase()
    );
    const colorId = matched?.id || matchedColor.toLowerCase().replace(/\s+/g, '-');
    if (isDiscovery) {
      const cutIdx = discoveryCategories.findIndex((p) => p.handle === selectedHandle);
      if (cutIdx !== -1) {
        setVariants((vs) =>
          vs.map((v, i) => (i === cutIdx ? { ...v, color: colorId } : v))
        );
      }
    } else if (matched) {
      setVariants((vs) => {
        const item3MatchesItem1 = vs[0] && vs[2] && vs[0].color === vs[2].color && vs[0].size === vs[2].size;
        return vs.map((v, idx) => {
          if (idx === 0 || (idx === 2 && item3MatchesItem1)) {
            return { ...v, color: matched.id };
          }
          return v;
        });
      });
    }
  };

  const handleSelectModel = (handle) => {
    setSelectedHandle(handle);
    if (isDiscovery) {
      const cutIdx = cutsList.findIndex((p) => p.handle === handle);
      if (cutIdx !== -1 && variants[cutIdx]) {
        const cat = discoveryCategories[cutIdx];
        const currentColorId = variants[cutIdx].color;
        const cObj = cat?.colors.find((c) => c.id === currentColorId);
        if (cObj) {
          setSelectedColor(cObj.label);
        }
      }
    }
    if (onModelChange) {
      onModelChange(handle);
    }
  };

  const addToCart = () => {
    // Option B: Intercept 3XL–7XL at Add to Cart → record real purchase intent (atc_blocked)
    // and show a clean "Temporarily Out of Stock" restock notification modal.
    const oosVariants = chosen.filter((v) => isExtendedSize(v?.size));
    if (oosVariants.length > 0) {
      const targetHandle = bundle.isDiscoveryPack ? 'pack-decouverte' : currentModel.handle;
      const seenSizes = new Set();
      oosVariants.forEach((v) => {
        const sz = String(v.size).trim().toUpperCase();
        if (seenSizes.has(sz)) return;
        seenSizes.add(sz);
        recordSizeDemand({
          size: sz,
          product: targetHandle,
          color: v.color || selectedColor || '',
          action: 'atc_blocked',
          source: 'add-to-cart',
          lang,
        });
      });
      const primaryOos = oosVariants[0];
      setExtendedSizeModal({
        open: true,
        size: String(primaryOos.size).trim().toUpperCase(),
        productHandle: targetHandle,
        color: primaryOos.color || selectedColor || '',
      });
      return;
    }

    // Track in-stock Add to Cart size demand (S–2XL) before opening cart drawer
    const inStockHandle = bundle.isDiscoveryPack ? 'pack-decouverte' : currentModel.handle;
    const seenInStock = new Set();
    chosen.forEach((v) => {
      const sz = String(v?.size || '').trim().toUpperCase();
      if (!sz || seenInStock.has(sz)) return;
      seenInStock.add(sz);
      recordSizeDemand({
        size: sz,
        product: inStockHandle,
        color: v.color || selectedColor || '',
        action: 'atc',
        source: 'add-to-cart',
        lang,
      });
    });

    const detail = chosen
      .map((v, i) => {
        const itemCutHandle = bundle.isDiscoveryPack
          ? (v.handle || discoveryCategories[i]?.handle || 'vela-sculpt-sans-manches')
          : currentModel.handle;
        const itemCut = products.find((p) => p.handle === itemCutHandle) || currentModel;
        const locCut = getLocalizedProduct(itemCut, lang);
        const matchedColor = matchProductColor(itemCut.colors, v.color);
        const colorLabel = t('color_names.' + matchedColor, matchedColor);
        const cutName = locCut.shortTitle || locCut.title;
        return `${cutName} : ${colorLabel} / ${v.size}`;
      })
      .join(' · ');

    const itemTitle = bundle.isDiscoveryPack
      ? (lang === 'fr' ? 'Pack Découverte — 3 Coupes' : 'Discovery Pack — 3 Fits')
      : `${localizedModel.title} — ${bundle.title}`;

    const itemImage = bundle.isDiscoveryPack
      ? '/images/products/image-decouverte.webp'
      : (currentImages[0] || currentModel.images[0]);

    add({
      id: bundle.isDiscoveryPack
        ? `pack-decouverte-${detail}`
        : `${currentModel.handle}-${bundle.id}-${detail}`,
      handle: bundle.isDiscoveryPack ? 'pack-decouverte' : currentModel.handle,
      title: itemTitle,
      detail,
      image: itemImage,
      color: colorHex[selectedColor] || '#1a1a1a',
      price: bundle.price,
      compareAt: bundle.compareAt || null,
      unitPrice: livePricing.price,
      unitCompareAt: livePricing.compareAt || null,
      freeShipping: Boolean(bundle.freeShipping),
      bundleId: bundle.id,
      isTwoPlusOne: Boolean(bundle.isTwoPlusOne),
      isDiscoveryPack: Boolean(bundle.isDiscoveryPack),
      paidQty: bundle.isDiscoveryPack ? 1 : (bundle.isTwoPlusOne ? 2 : (bundle.qty || 1)),
      chosenVariants: chosen.map((v, i) => ({
        handle: bundle.isDiscoveryPack
          ? (v.handle || discoveryCategories[i]?.handle || 'pack-decouverte')
          : currentModel.handle,
        color: v.color,
        size: v.size,
      })),
    }, lineToUpdate ? { replaceId: lineToUpdate.id } : undefined);
  };

  const currentLineItem = useMemo(() => {
    const detail = chosen
      .map((v, i) => {
        const itemCutHandle = bundle.isDiscoveryPack
          ? (v.handle || discoveryCategories[i]?.handle || 'vela-sculpt-sans-manches')
          : currentModel.handle;
        const itemCut = products.find((p) => p.handle === itemCutHandle) || currentModel;
        const locCut = getLocalizedProduct(itemCut, lang);
        const matchedColor = matchProductColor(itemCut.colors, v.color);
        const colorLabel = t('color_names.' + matchedColor, matchedColor);
        const cutName = locCut.shortTitle || locCut.title;
        return `${cutName} : ${colorLabel} / ${v.size}`;
      })
      .join(' · ');

    const itemTitle = bundle.isDiscoveryPack
      ? (lang === 'fr' ? 'Pack Découverte — 3 Coupes' : 'Discovery Pack — 3 Fits')
      : `${localizedModel.title} — ${bundle.title}`;

    const itemImage = bundle.isDiscoveryPack
      ? '/images/products/image-decouverte.webp'
      : (currentImages[0] || currentModel.images[0]);

    return {
      id: bundle.isDiscoveryPack
        ? `pack-decouverte-${bundle.id}`
        : `${currentModel.handle}-${bundle.id}`,
      handle: bundle.isDiscoveryPack ? 'pack-decouverte' : currentModel.handle,
      title: itemTitle,
      detail,
      image: itemImage,
      price: bundle.price,
      compareAt: bundle.compareAt || null,
      unitPrice: livePricing.price,
      unitCompareAt: livePricing.compareAt || null,
      qty: 1,
      freeShipping: Boolean(bundle.freeShipping),
      bundleId: bundle.id,
      isTwoPlusOne: Boolean(bundle.isTwoPlusOne),
      isDiscoveryPack: Boolean(bundle.isDiscoveryPack),
      paidQty: bundle.isDiscoveryPack ? 1 : (bundle.isTwoPlusOne ? 2 : (bundle.qty || 1)),
      chosenVariants: chosen.map((v, i) => ({
        handle: bundle.isDiscoveryPack
          ? (v.handle || discoveryCategories[i]?.handle || 'pack-decouverte')
          : currentModel.handle,
        color: v.color,
        size: v.size,
      })),
    };
  }, [chosen, currentModel.handle, bundle, livePricing.price, livePricing.compareAt, localizedModel.title, currentImages, availableColors, t, lang]);

  // Same product + same offer already in the cart with another size/color?
  // Then the button updates that item instead of adding a second one.
  const lineToUpdate = useMemo(() => {
    const targetHandle = bundle.isDiscoveryPack ? 'pack-decouverte' : currentModel.handle;
    const targetId = bundle.isDiscoveryPack
      ? `pack-decouverte-${currentLineItem.detail}`
      : `${currentModel.handle}-${bundle.id}-${currentLineItem.detail}`;
    if (!Array.isArray(cartLines) || cartLines.some((l) => l.id === targetId)) return null;
    const sameOffer = cartLines.filter(
      (l) => l.handle === targetHandle && l.bundleId != null && String(l.bundleId) === String(bundle.id)
    );
    return sameOffer[sameOffer.length - 1] || null;
  }, [cartLines, bundle, currentModel.handle, currentLineItem.detail]);

  const atcLabel = lineToUpdate
    ? lang === 'fr'
      ? `Mettre à jour le panier — ${price(bundle.price)}`
      : `Update cart — ${price(bundle.price)}`
    : lang === 'fr'
      ? `Ajouter au panier — ${price(bundle.price)}`
      : `Add to cart — ${price(bundle.price)}`;

  const shipDate = new Date(Date.now() + 2 * 864e5).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    month: 'long',
    day: 'numeric',
  });

  const benefitsList = lang === 'fr' ? benefits : (benefitsEn || benefits);
  const statsList = lang === 'fr' ? stats : (statsEn || stats);
  const badgesList = lang === 'fr' ? badges : (badgesEn || badges);

  return (
    <section className="product container" id="product">
      <div className="product__media product__gallery">
        <Gallery
          images={currentImages}
          title={localizedModel.title}
          activeColor={selectedColor}
          videoHref={currentModel.handle === 'vela-sculpt-sans-manches' ? '#video-demo' : undefined}
        />
      </div>

      <div className="product__info">
        {/* 1. Titre produit accrocheur */}
        <h1 className="product__title">
          {lang === 'fr'
            ? 'Vela Sculpt™ — Paraissez plus mince sous n’importe quel vêtement, instantanément'
            : 'Vela Sculpt™ — Look slimmer under any shirt, instantly'}
        </h1>

        {/* 2. Real Judge.me rating summary (hidden if 0 reviews) */}
        <div className="product__rating-box">
          <JudgeMeBadge handle={isDiscovery ? 'pack-decouverte' : currentModel.handle} />
        </div>

        {/* Cyber Week product page badge with copy-code button & live countdown (auto-hides after Dec 21, 11:59 PM PT) */}
        {cyberWeekActive && (
          <div className="product__cyber-badge" role="status">
            <span className="product__cyber-badge-text">
              {lang === 'fr' ? CYBER_WEEK.fr.badge : CYBER_WEEK.en.badge}
            </span>
            <div className="product__cyber-badge-actions">
              <CopyCodeButton
                code={CYBER_WEEK.code}
                lang={lang}
                compact
                className="product__cyber-copy-btn"
              />
              <span className="product__cyber-badge-timer">
                {lang === 'fr' ? CYBER_WEEK.fr.endsIn : CYBER_WEEK.en.endsIn}{' '}
                <CyberWeekCountdown lang={lang} />
              </span>
            </div>
          </div>
        )}

        {/* 3. Live Shopify normal pricing + CYBER20 preview line on single item */}
        <div className="product__top-pricing">
          <div className="product__top-price-row">
            <span className="product__top-price">{price(bundle.price)}</span>
            {bundle.compareAt && bundle.compareAt > bundle.price && (
              <s className="product__top-compare">{price(bundle.compareAt)}</s>
            )}
            {bundle.isTwoPlusOne && (
              <span className="product__top-badge">
                {lang === 'fr' ? '2 Achetés, 1 OFFERT' : 'Buy 2, Get 1 FREE'}
              </span>
            )}
          </div>
          {bundle.codeNote && (
            <p className="product__top-cyber-line">{bundle.codeNote}</p>
          )}
          <p className="product__top-subtext">
            {isDiscovery
              ? (lang === 'fr'
                ? `3 coupes incluses${livePricing.singleSavings > 0 ? ` — Économisez ${price(livePricing.singleSavings)}` : ''} ($${livePricing.discoveryPerUnit} par pièce)`
                : `All 3 fits included${livePricing.singleSavings > 0 ? ` — You save ${price(livePricing.singleSavings)}` : ''} ($${livePricing.discoveryPerUnit} each)`)
              : bundle.isTwoPlusOne
                ? (lang === 'fr'
                  ? `Économisez ${price(bundle.savings)} — seulement $${bundle.perUnit} chacun`
                  : `You save ${price(bundle.savings)} — just $${bundle.perUnit} each`)
                : (lang === 'fr'
                  ? `Ou prenez le pack de 3 pour ${price(livePricing.threePackPrice)} (économisez ${price(livePricing.threePackSavings)} · $${livePricing.threePackPerUnit} chacun)`
                  : `Or 3 for ${price(livePricing.threePackPrice)} — You save ${price(livePricing.threePackSavings)} ($${livePricing.threePackPerUnit} each)`)}
          </p>
        </div>

        {showModelSelector && (
          <div className="product__model-selector">
            <label className="product__model-label">
              {lang === 'fr' ? 'Coupe ergonomique :' : 'Ergonomic fit:'}
            </label>
            <div className="product__model-buttons">
              {cutsList.map((p) => {
                const locP = getLocalizedProduct(p, lang);
                return (
                  <button
                    key={p.handle}
                    className={`product__model-btn ${p.handle === selectedHandle ? 'is-active' : ''}`}
                    onClick={() => handleSelectModel(p.handle)}
                  >
                    <span>{locP.shortTitle}</span>
                    <small>{locP.badge}</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. Sélecteur couleur (uniquement pour les produits individuels, car le Pack Découverte a ses propres sélecteurs par article) */}
        {!isDiscovery && (
          <div className="product__color-picker">
            <div className="product__color-header">
              <span className="product__color-label">
                {lang === 'fr' ? 'Couleur sélectionnée :' : 'Selected color:'}{' '}
                <strong>{t('color_names.' + selectedColor, selectedColor)}</strong>
              </span>
            </div>

            <div className="product__color-swatches">
              {currentModel.colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`product__color-swatch-btn ${c === selectedColor ? 'is-active is-selected' : ''}`}
                  onClick={() => handleSelectColor(c)}
                  title={t('color_names.' + c, c)}
                >
                  <span className="product__color-dot" style={{ background: colorHex[c] || '#1a1a1a' }} />
                  <span className="product__color-name">{t('color_names.' + c, c)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Guide des tailles bien visible + conseil entre deux tailles */}
        <div className="product__size-guide-row">
          <div className="product__size-guide-phrase">
            <button
              type="button"
              className="product__size-guide-btn"
              onClick={() => setSizeOpen(true)}
            >
              <span>📏</span>
              <span>{lang === 'fr' ? 'Guide des tailles' : 'Size guide'}</span>
            </button>
            <span className="product__size-guide-sep">·</span>
            <span className="product__size-guide-tip">
              {lang === 'fr' ? 'Entre deux tailles ? Prenez la taille au-dessus.' : 'Between sizes? Size up.'}
            </span>
          </div>
        </div>

        {/* BundlePicker (sélection des tailles et offres) */}
        <BundlePicker
          selectedId={bundleId}
          onSelect={setBundleId}
          variants={chosen}
          onVariantChange={updateVariant}
          onSelectCut={handleSelectCut}
          onSelectExtendedSize={handleSelectExtendedSize}
          selectedHandle={selectedHandle}
          productImage={currentImages[0]}
          availableColors={availableColors}
          colorImages={currentModel.colorImages}
          model={currentModel}
          items={modelBundles}
        />

        {/* 5. Bouton d'achat, rassurance taille/échange, garantie, avis photos & réassurance */}
        <div className="product__actions">
          <button
            ref={atcRef}
            className={`btn btn--dark btn--block atc ${isCheckingOut ? 'is-loading' : ''}`}
            onClick={addToCart}
            disabled={isCheckingOut}
          >
            {isCheckingOut ? (
              lang === 'fr' ? 'Chargement en cours...' : 'Processing...'
            ) : (
              atcLabel
            )}
          </button>

          {/* Trust line essentielle juste sous le bouton Add to cart */}
          <div className="product__atc-trust-line">
            <span className="product__atc-trust-text">
              {lang === 'fr'
                ? 'Livraison suivie gratuite · Échange de taille gratuit · Garantie 90 jours'
                : 'Free tracked US shipping · Free size exchange · 90-day money-back guarantee'}
            </span>
          </div>

          <ExpressPaymentButtons lineItem={currentLineItem} />

          {/* 8. Bloc garantie juste sous le bouton d'achat */}
          <div className="product__guarantee-highlight">
            <span className="product__guarantee-icon">🛡️</span>
            <p>
              {lang === 'fr'
                ? 'Essayez-le pendant 90 jours. Pas convaincu ? Remboursement intégral sans poser de question.'
                : 'Try it for 90 days. Don’t love it? Full refund — no questions asked.'}
            </p>
          </div>

          {/* 9. Photos de vrais clients juste sous le bouton */}
          <ProductCustomerPhotos
            onScrollToReviews={() => {
              const el = document.getElementById('reviews');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />

          <LazyMount minHeight={140}>
            <Suspense fallback={<div style={{ minHeight: 140 }} aria-hidden="true" />}>
              <ProductTrustBlock />
            </Suspense>
          </LazyMount>

          <LazyMount minHeight={36}>
            <Suspense fallback={<div style={{ minHeight: 36 }} aria-hidden="true" />}>
              <ShopifyPaymentBadges showSecurityNote={false} />
            </Suspense>
          </LazyMount>
        </div>

        {/* Below-the-fold details with reserved height to prevent CLS */}
        <LazyMount minHeight={220}>
          <Suspense fallback={<div style={{ minHeight: 220 }} aria-hidden="true" />}>
            <InlineSizeGuide onOpenCalculator={() => setSizeOpen(true)} />
          </Suspense>
        </LazyMount>

        <LazyMount minHeight={200} id="bm-deal">
          <Suspense fallback={<div style={{ minHeight: 200 }} aria-hidden="true" />}>
            <BlackFridayDeal model={currentModel} isDiscovery={isDiscovery} />
          </Suspense>
        </LazyMount>

        <ul className="benefits">
          {benefitsList.map((b) => (
            <li key={b.title}>
              <span className="benefits__icon">
                <Icon name={b.icon} size={16} />
              </span>
              <div>
                <strong>{b.title}</strong>
                <p>{b.text}</p>
              </div>
              {b.tag && <em>{b.tag}</em>}
            </li>
          ))}
        </ul>

        <div className="stats">
          {statsList.map((s) => (
            <div key={s.label}>
              <b>
                {s.value}
                <small>{s.unit}</small>
              </b>
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        <p className="product__micro">
          <span>
            <Icon name="lock" size={14} /> {lang === 'fr' ? 'Paiement 100% sécurisé' : '100% Secure Payment'}
          </span>
          <span>
            <Icon name="truck" size={14} /> {lang === 'fr' ? 'Livraison suivie gratuite aux USA' : 'Free tracked US shipping'}
          </span>
          <span>
            <Icon name="shield" size={14} /> {lang === 'fr' ? 'Garantie satisfait ou remboursé 90j' : '90-Day Money-Back Guarantee'}
          </span>
        </p>

        <ul className="product__badges">
          {badgesList.map((b) => (
            <li key={b.label}>
              <Icon name={b.icon} size={22} />
              {b.label}
            </li>
          ))}
        </ul>

        <div className="guarantee">
          <Icon name="shield" size={24} />
          <p>
            <strong>{lang === 'fr' ? 'Garantie satisfait ou remboursé de 90 jours.' : '90-Day Money-Back Guarantee.'}</strong>{' '}
            {lang === 'fr'
              ? 'Portez votre vêtement Vela Sculpt™ au travail ou en sortie. S’il ne vous apporte pas un confort absolu et un lissage impeccable, demandez un remboursement intégral sans justification.'
              : 'Wear your Vela Sculpt™ wear to work or casually. If it does not provide total comfort and confidence, ask for a full refund.'}
          </p>
        </div>

        <LazyMount minHeight={180}>
          <Suspense fallback={<div style={{ minHeight: 180 }} aria-hidden="true" />}>
            <ProductDetails model={currentModel} />
          </Suspense>
        </LazyMount>
      </div>

      {sizeOpen && (
        <Suspense fallback={null}>
          <SizeFinder open={sizeOpen} onClose={() => setSizeOpen(false)} onApply={applySize} />
        </Suspense>
      )}
      {extendedSizeModal.open && (
        <Suspense fallback={null}>
          <SizeRequestModal
            open={extendedSizeModal.open}
            initialSize={extendedSizeModal.size}
            productHandle={extendedSizeModal.productHandle || (isDiscovery ? 'pack-decouverte' : currentModel.handle)}
            productTitle={isDiscovery ? (lang === 'fr' ? 'Pack Découverte' : 'Discovery Pack') : localizedModel.title}
            color={extendedSizeModal.color || selectedColor}
            onClose={() => setExtendedSizeModal((prev) => ({ ...prev, open: false }))}
          />
        </Suspense>
      )}
      <StickyCart
        visible={hasScrolled || pastAtc}
        bundle={bundle}
        onAdd={addToCart}
        label={atcLabel}
        productImage={bundle.isDiscoveryPack ? '/images/products/image-decouverte.webp' : currentImages[0]}
        title={
          bundle.isDiscoveryPack
            ? (lang === 'fr' ? 'Pack Découverte — 3 Coupes' : 'Discovery Pack — 3 Fits')
            : `${localizedModel.title} (${t('color_names.' + selectedColor, selectedColor)})`
        }
      />
    </section>
  );
}
