import { Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { PricingProvider } from './context/PricingContext.jsx';
import { CartProvider, useCart } from './context/CartContext.jsx';
import Header from './components/layout/Header.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import LazyMount from './components/ui/LazyMount.jsx';
import ProductPage from './pages/ProductPage.jsx';
import { HERO_PRODUCT } from './data/catalog.js';
import { initAnalytics, trackPageView } from './lib/analytics.js';
import { AnalyticsPageType, trackShopifyPageView, useZvarShopifyCookies } from './lib/shopifyAnalytics.js';
import { lazyRetry } from './lib/lazyRetry.js';

// Code-split secondary routes and heavy chrome with automatic chunk-load failure recovery
const HomePage = lazyRetry(() => import('./pages/HomePage.jsx'), 'home');
const Footer = lazyRetry(() => import('./components/layout/Footer.jsx'), 'footer');
const CartDrawer = lazyRetry(() => import('./components/layout/CartDrawer.jsx'), 'cart_drawer');
const LandingPage = lazyRetry(() => import('./pages/LandingPage.jsx'), 'landing');
const CollectionPage = lazyRetry(() => import('./pages/CollectionPage.jsx'), 'collection');
const PrivacyPolicyPage = lazyRetry(() => import('./pages/PrivacyPolicyPage.jsx'), 'privacy');
const GuaranteePage = lazyRetry(() => import('./pages/GuaranteePage.jsx'), 'guarantee');
const OffersPage = lazyRetry(() => import('./pages/OffersPage.jsx'), 'offers');
const TechnologyPage = lazyRetry(() => import('./pages/TechnologyPage.jsx'), 'technology');
const RefundPolicyPage = lazyRetry(() => import('./pages/RefundPolicyPage.jsx'), 'refund');
const TermsPage = lazyRetry(() => import('./pages/TermsPage.jsx'), 'terms');
const LegalNoticePage = lazyRetry(() => import('./pages/LegalNoticePage.jsx'), 'legal');
const ContactPage = lazyRetry(() => import('./pages/ContactPage.jsx'), 'contact');
const SizeGuidePage = lazyRetry(() => import('./pages/SizeGuidePage.jsx'), 'sizeguide');
const TrackOrderPage = lazyRetry(() => import('./pages/TrackOrderPage.jsx'), 'trackorder');
const NotFound = lazyRetry(() => import('./pages/NotFound.jsx'), 'notfound');
const WelcomeEmailModal = lazyRetry(() => import('./components/ui/WelcomeEmailModal.jsx'), 'welcome_modal');

function getShopifyPageType(pathname = '') {
  if (pathname === '/' || pathname === '/landing') return AnalyticsPageType.home;
  if (pathname.startsWith('/collections')) return AnalyticsPageType.collection;
  if (pathname.startsWith('/products') || pathname.includes('pack-decouverte')) return AnalyticsPageType.product;
  return AnalyticsPageType.page;
}

// Handle scroll restoration, anchor hash navigation, and analytics pageviews
function ScrollToTop() {
  const { pathname, hash, search } = useLocation();

  useEffect(() => {
    // Dynamic canonical link per route
    if (typeof document !== 'undefined') {
      let canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', `https://www.zvar-shop.com${pathname}`);
    }

    trackPageView(`${pathname}${hash}`);

    // FIX #3 & #5 — Do NOT send a generic Shopify page view for product pages.
    // Product pages send their own event (with products[] filled) from
    // ProductSection / ProductPage, so sending one here too would create
    // a duplicate AND an event with an empty products array.
    const pageType = getShopifyPageType(pathname);
    if (pageType === AnalyticsPageType.product) {
      return; // let the product component handle it
    }

    // FIX #4 — Wait one frame so <title> is updated by the page component
    // before we read document.title in getClientBrowserParameters().
    const raf = requestAnimationFrame(() => {
      trackShopifyPageView(pageType);
    });
    return () => cancelAnimationFrame(raf);
  }, [pathname, hash, search]);

  useEffect(() => {
    if (hash) {
      const targetId = hash.replace('#', '');
      const scrollToTarget = () => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return true;
        }
        return false;
      };

      if (!scrollToTarget()) {
        let frameId;
        const check = () => {
          if (!scrollToTarget()) {
            frameId = requestAnimationFrame(check);
          }
        };
        frameId = requestAnimationFrame(check);
        const timer = setTimeout(() => cancelAnimationFrame(frameId), 500);
        return () => {
          cancelAnimationFrame(frameId);
          clearTimeout(timer);
        };
      }
      return;
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
}

// Product route handler with legacy redirect handling
function ProductRoute() {
  const { handle } = useParams();
  const location = useLocation();
  const legacyHandles = [
    '3d-sculpting-anti-cellulite-leggings-instant-lift-smooth',
    'sculpt-posture-bra',
    'sculpt-3d-compression-tee',
    '3d-sculpting-anti-cellulite-shorts',
    'sculpt-lift-smooth-arm-sleeves',
    'multi-collagen-powder-for-women',
    'sculpt-cutout-lift-swimsuit',
    'sculpt-smooth-lift-swimsuit',
  ];

  if (legacyHandles.includes(handle)) {
    return <Navigate to={`/products/${HERO_PRODUCT}${location.search || ''}`} replace />;
  }

  return <ProductPage />;
}

function DeferredChrome() {
  const { open, count } = useCart();
  const [mountCart, setMountCart] = useState(false);
  const [mountWelcome, setMountWelcome] = useState(false);

  useEffect(() => {
    if (open || count > 0) setMountCart(true);
  }, [open, count]);

  useEffect(() => {
    let loaded = false;
    const trigger = () => {
      if (loaded) return;
      loaded = true;
      setMountWelcome(true);
    };
    window.addEventListener('scroll', trigger, { passive: true, once: true });
    const timer = setTimeout(trigger, 10000);
    return () => {
      window.removeEventListener('scroll', trigger);
      clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <LazyMount minHeight={360}>
        <Suspense fallback={<div style={{ minHeight: 360 }} aria-hidden="true" />}>
          <Footer />
        </Suspense>
      </LazyMount>
      {mountCart && (
        <Suspense fallback={null}>
          <CartDrawer />
        </Suspense>
      )}
      {mountWelcome && (
        <Suspense fallback={null}>
          <WelcomeEmailModal />
        </Suspense>
      )}
    </>
  );
}

export default function App() {
  useZvarShopifyCookies();

  useEffect(() => {
    initAnalytics();
  }, []);

  return (
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <LanguageProvider>
          <PricingProvider>
            <CartProvider>
              <ScrollToTop />
              <Header />
              <main>
                <Suspense fallback={<div className="page-loading-skeleton" style={{ minHeight: '80vh' }} />}>
                  <Routes>
                    {/* Home & Direct Sales Landing */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/landing" element={<LandingPage />} />
                    <Route path="/landing/pack-decouverte" element={<ProductPage handle="pack-decouverte" />} />
                    <Route path="/pages/pack-decouverte" element={<ProductPage handle="pack-decouverte" />} />

                    {/* Catalog & Products */}
                    <Route path="/collections/:handle" element={<CollectionPage />} />
                    <Route path="/products/:handle" element={<ProductRoute />} />

                    {/* Content & Offer Pages */}
                    <Route path="/pages/offres" element={<OffersPage />} />
                    <Route path="/pages/notre-technologie" element={<TechnologyPage />} />
                    <Route path="/pages/why-vela-labs" element={<Navigate to="/pages/notre-technologie" replace />} />
                    <Route path="/why-vela-labs" element={<Navigate to="/pages/notre-technologie" replace />} />
                    <Route path="/pages/garantie" element={<GuaranteePage />} />
                    <Route path="/pages/guide-tailles" element={<SizeGuidePage />} />
                    <Route path="/pages/suivi-commande" element={<TrackOrderPage />} />
                    <Route path="/pages/contact" element={<ContactPage />} />

                    {/* Legal Pages */}
                    <Route path="/policies/privacy-policy" element={<PrivacyPolicyPage />} />
                    <Route path="/policies/terms-of-service" element={<TermsPage />} />
                    <Route path="/policies/refund-policy" element={<RefundPolicyPage />} />
                    <Route path="/policies/legal-notice" element={<LegalNoticePage />} />

                    {/* Legacy Collection 301-style Redirects */}
                    <Route path="/collections/frontpage" element={<Navigate to="/collections/all" replace />} />
                    <Route path="/collections/sculpt-collection" element={<Navigate to="/collections/all" replace />} />
                    <Route path="/collections/sculpt-swim" element={<Navigate to="/collections/all" replace />} />
                    <Route path="/collections/posture-support" element={<Navigate to="/collections/all" replace />} />
                    <Route path="/collections/wellness-supplements" element={<Navigate to="/collections/all" replace />} />

                    {/* Fallback 404 */}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </main>
              <DeferredChrome />
            </CartProvider>
          </PricingProvider>
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
