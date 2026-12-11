import { useEffect, useState } from 'react';
import { getCyberWeekCountdown } from '../../data/offer.js';

/**
 * Live countdown to Dec 21, 11:59:59 PM PT.
 * Automatically unmounts when Cyber Week ends.
 */
export default function CyberWeekCountdown({ lang = 'en', className = '' }) {
  const [tick, setTick] = useState(() => getCyberWeekCountdown());

  useEffect(() => {
    if (!tick.active) return undefined;
    const id = setInterval(() => {
      const next = getCyberWeekCountdown();
      setTick(next);
      if (!next.active) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [tick.active]);

  if (!tick.active) return null;

  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {lang === 'fr' ? tick.labelFr : tick.labelEn}
    </span>
  );
}
