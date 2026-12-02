import { useEffect, useRef, useState } from 'react';

/**
 * Defers mounting below-the-fold sections (and downloading their lazy JS chunks)
 * until the user scrolls near them, while reserving vertical space to prevent CLS.
 */
export default function LazyMount({ children, minHeight = 200, rootMargin = '300px', id, className }) {
  const hostRef = useRef(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setMounted(true);
      return;
    }

    // If URL hash targets this section (e.g. #reviews, #faq), mount immediately
    if (id && typeof window !== 'undefined' && window.location.hash === `#${id}`) {
      setMounted(true);
      return;
    }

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
    return () => obs.disconnect();
  }, [mounted, rootMargin, id]);

  if (mounted) {
    return children;
  }

  return (
    <div
      ref={hostRef}
      id={id}
      className={className}
      style={{ minHeight }}
      aria-hidden="true"
    />
  );
}
