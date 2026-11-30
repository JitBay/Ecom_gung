/**
 * Meta (Facebook) Conversions API & Advanced Matching Engine for ZVAR
 * Handles:
 * 1. PII normalization (email, phone, address) + SHA-256 hashing.
 * 2. First-party cookies (_fbp, _fbc) & fbclid capture.
 * 3. Client-side Advanced Matching with fbq('init', ID, advancedMatching).
 * 4. Dual-tagging & deduplication via synchronized event_id between browser pixel & Conversions API.
 * 5. Full server CAPI coverage for AddToCart, InitiateCheckout, and Purchase.
 */

export const META_PIXEL_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_META_PIXEL_ID) || '1141534605538068';

const PROFILE_KEY = 'zvar_customer_profile';
const FBP_COOKIE_KEY = '_fbp';
const FBC_COOKIE_KEY = '_fbc';

/**
 * Fallback lightweight pure JavaScript SHA-256 implementation
 * for environments without window.crypto.subtle.
 */
function fallbackSha256Hex(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let lengthProperty = 'length';
  let i, j;
  let result = '';

  const words = [];
  const asciiBitLength = ascii[lengthProperty] * 8;
  let hash = [];
  const k = [];
  let primeCounter = 0;

  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  hash = hash.slice(0, 8);

  ascii += '\x80';
  while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00';
  for (i = 0; i < ascii[lengthProperty]; i++) {
    j = ascii.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
  words[words[lengthProperty]] = asciiBitLength;

  for (j = 0; j < words[lengthProperty]; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash;
    hash = hash.slice(0, 8);

    for (i = 0; i < 64; i++) {
      const w15 = w[i - 15],
        w2 = w[i - 2];
      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
      w[i] =
        i < 16
          ? w[i]
          : (w[i - 16] + s0 + (w[i - 7] || 0) + s1) | 0;

      const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
      const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
      const s1h = rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25);
      const s0h = rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22);
      const t1 = hash[7] + s1h + ch + k[i] + (w[i] | 0);
      const t2 = s0h + maj;

      hash = [(t1 + t2) | 0].concat(hash);
      hash[4] = (hash[4] + t1) | 0;
    }

    for (i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

/**
 * Computes lowercase SHA-256 hexadecimal hash.
 */
export async function sha256(val) {
  if (!val) return '';
  const text = String(val).trim();
  if (!text) return '';

  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const msgBuffer = new TextEncoder().encode(text);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fall back to pure JS
  }
  return fallbackSha256Hex(text);
}

/**
 * Normalizes email: trim leading/trailing whitespace and lowercase.
 */
export function normalizeEmail(email) {
  if (!email || typeof email !== 'string') return '';
  const trimmed = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return '';
  return trimmed;
}

/**
 * Normalizes phone number: digits only.
 * Prepends US country code '1' if 10 digits.
 */
export function normalizePhone(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  // 10 digits -> assume North American number, prepend '1'
  if (digits.length === 10) return `1${digits}`;
  // 11 digits starting with 1 -> North American standard
  if (digits.length === 11 && digits.startsWith('1')) return digits;
  // Other international formats with at least 8 digits
  if (digits.length >= 8 && digits.length <= 15) return digits;
  return digits;
}

/**
 * Normalizes 2-letter state code (lowercase, 2 letters).
 */
export function normalizeState(st) {
  if (!st || typeof st !== 'string') return '';
  const cleaned = st.trim().toLowerCase().replace(/[^a-z]/g, '');
  return cleaned.length === 2 ? cleaned : '';
}

/**
 * Normalizes zip/postal code (lowercase, digits and letters, no spaces).
 */
export function normalizeZip(zip) {
  if (!zip) return '';
  return String(zip).trim().toLowerCase().replace(/[\s-]/g, '');
}

/**
 * Normalizes 2-letter country code (lowercase). Default 'us'.
 */
export function normalizeCountry(country) {
  if (!country) return 'us';
  const cleaned = String(country).trim().toLowerCase().replace(/[^a-z]/g, '');
  return cleaned.length === 2 ? cleaned : 'us';
}

/**
 * Reads a cookie value by name.
 */
export function getCookie(name) {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name.replace(/([.*+?^=!:${}()|[\]/\\])/g, '\\$1') + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : '';
}

/**
 * Sets a first-party cookie with secure defaults.
 */
export function setCookie(name, value, days = 90) {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const domainParts = window.location.hostname.split('.');
  let rootDomain = window.location.hostname;
  if (domainParts.length >= 2 && !/^\d+\.\d+\.\d+\.\d+$/.test(rootDomain)) {
    rootDomain = '.' + domainParts.slice(-2).join('.');
  }
  const isSecure = window.location.protocol === 'https:';
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; domain=${rootDomain}; SameSite=Lax${isSecure ? '; Secure' : ''}`;
}

/**
 * Captures Meta Click ID (fbclid) and sets _fbc cookie if present in URL.
 * Also retrieves or initializes _fbp.
 */
export function captureMetaCookies() {
  if (typeof window === 'undefined') return { fbp: '', fbc: '' };

  let fbp = getCookie(FBP_COOKIE_KEY);
  let fbc = getCookie(FBC_COOKIE_KEY);

  try {
    const urlParams = new URLSearchParams(window.location.search);
    const fbclid = urlParams.get('fbclid');

    if (fbclid) {
      const creationTime = Date.now();
      fbc = `fb.1.${creationTime}.${fbclid}`;
      setCookie(FBC_COOKIE_KEY, fbc, 90);
      try {
        sessionStorage.setItem('zvar_fbc', fbc);
      } catch {}
    } else if (!fbc) {
      try {
        fbc = sessionStorage.getItem('zvar_fbc') || '';
      } catch {}
    }

    if (!fbp) {
      try {
        fbp = localStorage.getItem('zvar_fbp') || '';
      } catch {}
    } else {
      try {
        localStorage.setItem('zvar_fbp', fbp);
      } catch {}
    }
  } catch {}

  return { fbp, fbc };
}

/**
 * Loads stored customer profile from localStorage or URL search params.
 */
export function getStoredCustomerProfile() {
  if (typeof window === 'undefined') return {};
  let profile = {};

  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) profile = JSON.parse(raw);
  } catch {}

  // Also check URL parameters for customer data (e.g., from email campaigns or checkout return)
  try {
    const params = new URLSearchParams(window.location.search);
    const email = params.get('email') || params.get('em') || params.get('contact[email]');
    const phone = params.get('phone') || params.get('ph');
    const fn = params.get('first_name') || params.get('fn');
    const ln = params.get('last_name') || params.get('ln');
    const ct = params.get('city') || params.get('ct');
    const st = params.get('state') || params.get('st');
    const zp = params.get('zip') || params.get('zp');
    const country = params.get('country');
    const extId = params.get('external_id') || params.get('customer_id');

    let updated = false;
    if (email && !profile.email) { profile.email = email; updated = true; }
    if (phone && !profile.phone) { profile.phone = phone; updated = true; }
    if (fn && !profile.fn) { profile.fn = fn; updated = true; }
    if (ln && !profile.ln) { profile.ln = ln; updated = true; }
    if (ct && !profile.ct) { profile.ct = ct; updated = true; }
    if (st && !profile.st) { profile.st = st; updated = true; }
    if (zp && !profile.zp) { profile.zp = zp; updated = true; }
    if (country && !profile.country) { profile.country = country; updated = true; }
    if (extId && !profile.external_id) { profile.external_id = extId; updated = true; }

    if (updated) {
      saveCustomerProfile(profile);
    }
  } catch {}

  return profile;
}

/**
 * Saves customer data (raw inputs) into localStorage.
 */
export function saveCustomerProfile(data = {}) {
  if (typeof window === 'undefined' || !data || typeof data !== 'object') return;
  try {
    const existing = getStoredCustomerProfile();
    const merged = { ...existing };
    if (data.email) merged.email = normalizeEmail(data.email) || data.email;
    if (data.phone) merged.phone = normalizePhone(data.phone) || data.phone;
    if (data.fn || data.firstName) merged.fn = String(data.fn || data.firstName).trim().toLowerCase();
    if (data.ln || data.lastName) merged.ln = String(data.ln || data.lastName).trim().toLowerCase();
    if (data.ct || data.city) merged.ct = String(data.ct || data.city).trim().toLowerCase();
    if (data.st || data.state) merged.st = normalizeState(data.st || data.state);
    if (data.zp || data.zip) merged.zp = normalizeZip(data.zp || data.zip);
    if (data.country) merged.country = normalizeCountry(data.country);
    if (data.external_id || data.customerId) merged.external_id = String(data.external_id || data.customerId).trim();

    localStorage.setItem(PROFILE_KEY, JSON.stringify(merged));
  } catch {}
}

/**
 * Builds Meta-compliant SHA-256 hashed user_data object for Advanced Matching & CAPI.
 *
 * All string values are lowercased, normalized, and SHA-256 hashed.
 */
export async function buildHashedUserData(explicitProfile = {}) {
  const profile = { ...getStoredCustomerProfile(), ...explicitProfile };
  const { fbp, fbc } = captureMetaCookies();

  const emRaw = normalizeEmail(profile.email || explicitProfile.email || explicitProfile.em);
  const phRaw = normalizePhone(profile.phone || explicitProfile.phone || explicitProfile.ph);
  const fnRaw = (profile.fn || explicitProfile.fn || explicitProfile.firstName || '').trim().toLowerCase();
  const lnRaw = (profile.ln || explicitProfile.ln || explicitProfile.lastName || '').trim().toLowerCase();
  const ctRaw = (profile.ct || explicitProfile.ct || explicitProfile.city || '').trim().toLowerCase();
  const stRaw = normalizeState(profile.st || explicitProfile.st || explicitProfile.state);
  const zpRaw = normalizeZip(profile.zp || explicitProfile.zp || explicitProfile.zip);
  const countryRaw = normalizeCountry(profile.country || explicitProfile.country);
  const extIdRaw = String(profile.external_id || explicitProfile.external_id || explicitProfile.customerId || '').trim();

  const [emHash, phHash, fnHash, lnHash, ctHash, stHash, zpHash, countryHash, extIdHash] = await Promise.all([
    emRaw ? sha256(emRaw) : Promise.resolve(''),
    phRaw ? sha256(phRaw) : Promise.resolve(''),
    fnRaw ? sha256(fnRaw) : Promise.resolve(''),
    lnRaw ? sha256(lnRaw) : Promise.resolve(''),
    ctRaw ? sha256(ctRaw) : Promise.resolve(''),
    stRaw ? sha256(stRaw) : Promise.resolve(''),
    zpRaw ? sha256(zpRaw) : Promise.resolve(''),
    countryRaw ? sha256(countryRaw) : Promise.resolve(''),
    extIdRaw ? sha256(extIdRaw) : Promise.resolve(''),
  ]);

  const userData = {};
  if (emHash) userData.em = emHash;
  if (phHash) userData.ph = phHash;
  if (fnHash) userData.fn = fnHash;
  if (lnHash) userData.ln = lnHash;
  if (ctHash) userData.ct = ctHash;
  if (stHash) userData.st = stHash;
  if (zpHash) userData.zp = zpHash;
  if (countryHash) userData.country = countryHash;
  if (extIdHash) userData.external_id = extIdHash;
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;

  return userData;
}

/**
 * Updates Meta Pixel Advanced Matching in the browser.
 */
export async function updatePixelAdvancedMatching(customerData = {}) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  if (customerData && Object.keys(customerData).length > 0) {
    saveCustomerProfile(customerData);
  }

  const hashed = await buildHashedUserData(customerData);
  const matchData = {};
  if (hashed.em) matchData.em = hashed.em;
  if (hashed.ph) matchData.ph = hashed.ph;
  if (hashed.fn) matchData.fn = hashed.fn;
  if (hashed.ln) matchData.ln = hashed.ln;
  if (hashed.ct) matchData.ct = hashed.ct;
  if (hashed.st) matchData.st = hashed.st;
  if (hashed.zp) matchData.zp = hashed.zp;
  if (hashed.country) matchData.country = hashed.country;
  if (hashed.external_id) matchData.external_id = hashed.external_id;

  if (Object.keys(matchData).length > 0) {
    try {
      window.fbq('init', META_PIXEL_ID, matchData);
    } catch {}
  }
}

/**
 * Generates a unique event ID for deduplication between Pixel and CAPI.
 * Format: {prefix}_{timestamp}_{random}
 */
export function generateEventId(prefix = 'evt') {
  const ts = Date.now();
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${ts}_${rand}`;
}

/**
 * Sends a server-side Conversions API event via /api/meta-conversions.
 * Non-blocking, fails gracefully.
 */
export async function sendMetaServerEvent({
  eventName,
  eventId,
  eventSourceUrl,
  customData = {},
  userData = {},
  testEventCode,
}) {
  if (typeof window === 'undefined') return;

  try {
    const hashedUser = await buildHashedUserData(userData);
    const sourceUrl = eventSourceUrl || window.location.href;

    let activeTestCode = testEventCode;
    try {
      const searchCode = new URLSearchParams(window.location.search).get('test_event_code');
      if (searchCode) {
        sessionStorage.setItem('zvar_test_event_code', searchCode);
        activeTestCode = searchCode;
      } else if (!activeTestCode) {
        activeTestCode = sessionStorage.getItem('zvar_test_event_code') || undefined;
      }
    } catch {}

    const payload = {
      event_name: eventName,
      event_id: eventId,
      event_time: Math.floor(Date.now() / 1000),
      event_source_url: sourceUrl,
      action_source: 'website',
      user_data: hashedUser,
      custom_data: customData,
      ...(activeTestCode ? { test_event_code: activeTestCode } : {}),
    };

    const body = JSON.stringify(payload);

    // Prefer keepalive fetch or sendBeacon so browser navigation (e.g. InitiateCheckout redirect) doesn't drop the request
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function' && !testEventCode) {
      const blob = new Blob([body], { type: 'application/json' });
      const ok = navigator.sendBeacon('/api/meta-conversions', blob);
      if (ok) return;
    }

    await fetch('/api/meta-conversions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch (err) {
    // Non-blocking fail
    console.debug('[Meta CAPI] Server event dispatch notice:', err?.message || err);
  }
}
