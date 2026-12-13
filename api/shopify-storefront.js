/**
 * Vercel Serverless Function: Same-Origin Shopify Storefront API Proxy
 *
 * Proxies `/api/:version/graphql.json` on www.zvar-shop.com to
 * `https://checkout.zvar-shop.com/api/:version/graphql.json` while forwarding
 * Shopify's consent-management cookies (`Set-Cookie`) and `server-timing` headers
 * back to the browser on the first-party domain.
 *
 * Required by `@shopify/hydrogen-react`'s `useShopifyCookies({ fetchTrackingValues: true })`
 * so Shopify issues real `_shopify_y`, `_shopify_s`, and `_tracking_consent` tokens
 * that match Shopify Analytics / Live View.
 */

const ALLOWED_VERSIONS = new Set(['unstable', '2026-10', '2026-07', '2026-04', '2026-01', '2025-10']);
const TARGET_HOST = 'checkout.zvar-shop.com';

function rewriteSetCookieForFirstParty(cookieStr = '') {
  // Strip any checkout-only Domain= attribute or normalize to .zvar-shop.com
  // so the cookie is valid on both www.zvar-shop.com and checkout.zvar-shop.com
  let out = String(cookieStr);
  if (/;\s*domain=/i.test(out)) {
    out = out.replace(/;\s*domain=[^;]*/gi, '; Domain=.zvar-shop.com');
  } else {
    out = `${out}; Domain=.zvar-shop.com`;
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rawVersion = String(req.query?.version || '2026-10').trim();
  const version = ALLOWED_VERSIONS.has(rawVersion) ? rawVersion : '2026-10';
  const targetUrl = `https://${TARGET_HOST}/api/${version}/graphql.json`;

  const headers = {
    'Content-Type': 'application/json',
  };

  const forwardHeaderNames = [
    'x-shopify-storefront-access-token',
    'shopify-storefront-consent-management',
    'x-shopify-visittoken',
    'x-shopify-uniquetoken',
    'shopify-storefront-buyer-ip',
    'x-forwarded-for',
    'x-real-ip',
    'cookie',
    'user-agent',
    'accept-language',
    'referer',
    'origin',
  ];

  for (const name of forwardHeaderNames) {
    const val = req.headers[name];
    if (val) {
      headers[name] = Array.isArray(val) ? val.join(', ') : String(val);
    }
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp = forwarded
    ? String(forwarded).split(',')[0].trim()
    : req.headers['x-real-ip'] || req.socket?.remoteAddress || '';
  if (clientIp) {
    if (!headers['shopify-storefront-buyer-ip']) {
      headers['shopify-storefront-buyer-ip'] = clientIp;
    }
    if (!headers['x-forwarded-for']) {
      headers['x-forwarded-for'] = clientIp;
    }
  }

  let bodyStr = '';
  if (typeof req.body === 'string') {
    bodyStr = req.body;
  } else if (req.body && typeof req.body === 'object') {
    bodyStr = JSON.stringify(req.body);
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: bodyStr,
    });

    // Forward Shopify Set-Cookie headers so _shopify_y, _shopify_s, _tracking_consent are persisted
    const setCookies =
      typeof upstream.headers.getSetCookie === 'function'
        ? upstream.headers.getSetCookie()
        : upstream.headers.get('set-cookie')
          ? [upstream.headers.get('set-cookie')]
          : [];

    if (setCookies.length > 0) {
      res.setHeader('Set-Cookie', setCookies.map(rewriteSetCookieForFirstParty));
    }

    const serverTiming = upstream.headers.get('server-timing');
    if (serverTiming) {
      res.setHeader('Server-Timing', serverTiming);
    }

    const contentType = upstream.headers.get('content-type') || 'application/json';
    res.setHeader('Content-Type', contentType);

    const text = await upstream.text();
    return res.status(upstream.status).send(text);
  } catch (err) {
    return res.status(502).json({
      errors: [{ message: err?.message || 'Storefront proxy error' }],
    });
  }
}
