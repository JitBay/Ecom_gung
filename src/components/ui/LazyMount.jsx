import { useEffect, useRef, useState } from 'react';

/**
 * Defers mounting below-the-fold sections (and downloading their lazy JS chunks)
 * until the user scrolls near them or navigates to their anchor hash,
 * while reserving vertical space to prevent CLS.
 */
export default function LazyMount({ children, minHeight = 200, rootMargin = '300px', id, className }) {
  const hostRef = useRef(null);
  const [mounted, setMounted] = useState(() => {
    if (id && typeof window !== 'undefined' && window.location.hash === `#${id}`) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (mounted) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setMounted(true);
      return;
    }

    if (id && typeof window !== 'undefined' && window.location.hash === `#${id}`) {
      setMounted(true);
      return;
    }

    const onHashChange = () => {
      if (id && window.location.hash === `#${id}`) {
        setMounted(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMounted(true);
          obs.disconnect();
        }
      },
      { rootMargin }
    );
    obs.observe(el);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      obs.disconnect();
    };
  }, [mounted, rootMargin, id]);

  if (mounted) {
    return children;
  }

  return (
    <div
      ref={hostRef}
      id={id}
      className={className}
      style={{ minHeight, scrollMarginTop: '90px' }}
      aria-hidden="true"
    />
  );
}
