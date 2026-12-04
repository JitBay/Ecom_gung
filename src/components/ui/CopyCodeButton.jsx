import { useState } from 'react';
import { CYBER_WEEK } from '../../data/offer.js';

/**
 * Mobile / Facebook in-app browser safe promo code copy button.
 */
export default function CopyCodeButton({
  code = CYBER_WEEK.code,
  lang = 'en',
  className = '',
  compact = false,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const markCopied = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    };
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).then(markCopied).catch(() => fallbackCopy(code, markCopied));
        return;
      }
      fallbackCopy(code, markCopied);
    } catch {
      fallbackCopy(code, markCopied);
    }
  };

  const label = copied
    ? (lang === 'fr' ? '✓ Copié !' : '✓ Copied!')
    : compact
      ? (lang === 'fr' ? `Copier ${code}` : `Copy ${code}`)
      : (lang === 'fr' ? `Copier le code ${code}` : `Copy ${code}`);

  return (
    <button
      type="button"
      className={className}
      onClick={handleCopy}
      aria-label={lang === 'fr' ? `Copier le code promo ${code}` : `Copy promo code ${code}`}
    >
      {label}
    </button>
  );
}

function fallbackCopy(text, onDone) {
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  } catch {
    // Ignore clipboard fallback error
  }
  onDone();
}
