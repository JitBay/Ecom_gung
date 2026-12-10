/**
 * Vercel Serverless Function: Meta (Facebook) Conversions API (CAPI) Endpoint
 *
 * Forwards website events (PageView, ViewContent, AddToCart, InitiateCheckout, Purchase)
 * to Meta Graph API with user data (client IP, user agent, fbp, fbc and SHA-256 hashed
 * customer identifiers hashed in the browser before sending).
 *
 * - Access token: read ONLY from process.env.META_CONVERSIONS_API_TOKEN (never logged).
 * - test_event_code: sent ONLY when process.env.META_TEST_EVENT_CODE is set in Vercel.
 *   Client-provided test codes are ignored so production traffic can never be mislabelled.
 * - Deduplication: the browser Pixel and this endpoint share the same event_id.
 * - Only POST is accepted.
 */

const META_PIXEL_ID = process.env.META_PIXEL_ID || '1141534605538068';
const GRAPH_VERSION = 'v21.0';
const ALLOWED_EVENTS = new Set([
  'PageView',
  'ViewContent',
  'AddToCart',
  'InitiateCheckout',
  'Purchase',
  'SizeSelected',
  'SizeAddToCart',
  'SizeOutOfStockATC',
  'SizeDemandWaitlist',
]);

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  cookieHeader.split(';').forEach((part) => {
    const [name, ...rest] = part.trim().split('=');
    if (name) {
      try {
        cookies[name] = decodeURIComponent(rest.join('='));
      } catch {
        cookies[name] = rest.join('=');
      }
    }
  });
  return cookies;
}

const toArray = (val) => {
  if (!val) return undefined;
  const arr = (Array.isArray(val) ? val : [val]).map(String).filter(Boolean);
  return arr.length ? arr : undefined;
};

export default async function handler(req, res) {
  // CORS headers for /api/* are defined in vercel.json.
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  let eventName = 'unknown';
  let eventId = '';

  try {
    let payload = req.body;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch {
        payload = {};
      }
    }
    payload = payload || {};

    eventName = payload.event_name;
    if (!ALLOWED_EVENTS.has(eventName)) {
      return res.status(400).json({ ok: false, error: 'Unsupported event_name' });
    }

    eventId = payload.event_id || `srv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const eventTime = Number(payload.event_time) || Math.floor(Date.now() / 1000);
    const eventSourceUrl = payload.event_source_url || req.headers.referer || 'https://www.zvar-shop.com/';
    const rawUserData = payload.user_data || {};
    const customData = payload.custom_data || {};

    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = forwarded
      ? String(forwarded).split(',')[0].trim()
      : req.headers['x-real-ip'] || req.socket?.remoteAddress || '';
    const clientUserAgent = req.headers['user-agent'] || '';

    const cookies = parseCookies(req.headers.cookie);
    const fbp = rawUserData.fbp || cookies._fbp || '';
    const fbc = rawUserData.fbc || cookies._fbc || '';

    const userData = {
      client_ip_address: clientIp || undefined,
      client_user_agent: clientUserAgent || undefined,
      fbp: fbp || undefined,
      fbc: fbc || undefined,
      em: toArray(rawUserData.em),
      ph: toArray(rawUserData.ph),
      fn: toArray(rawUserData.fn),
      ln: toArray(rawUserData.ln),
      ct: toArray(rawUserData.ct),
      st: toArray(rawUserData.st),
      zp: toArray(rawUserData.zp),
      country: toArray(rawUserData.country),
      external_id: toArray(rawUserData.external_id),
    };
    Object.keys(userData).forEach((key) => userData[key] === undefined && delete userData[key]);

    // Test code comes ONLY from the Vercel env var. Unset it to go back to live-only events.
    const testEventCode = (process.env.META_TEST_EVENT_CODE || '').trim() || undefined;

    const metaRequestBody = {
      data: [
        {
          event_name: eventName,
          event_time: eventTime,
          event_id: eventId,
          event_source_url: eventSourceUrl,
          action_source: 'website',
          user_data: userData,
          custom_data: customData,
        },
      ],
      ...(testEventCode ? { test_event_code: testEventCode } : {}),
    };

    const accessToken = process.env.META_CONVERSIONS_API_TOKEN;
    if (!accessToken) {
      console.error('[Meta CAPI] META_CONVERSIONS_API_TOKEN is not set; event not forwarded.', {
        event_name: eventName,
        event_id: eventId,
      });
      return res.status(503).json({ ok: false, error: 'CAPI not configured', event_id: eventId });
    }

    const graphUrl = `https://graph.facebook.com/${GRAPH_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(
      accessToken
    )}`;

    const metaResponse = await fetch(graphUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metaRequestBody),
    });

    const responseJson = await metaResponse.json().catch(() => ({}));

    if (!metaResponse.ok) {
      // Log only non-personal diagnostic fields (no user_data, no token).
      const err = responseJson?.error || {};
      console.error('[Meta CAPI] Graph API error', {
        status: metaResponse.status,
        event_name: eventName,
        event_id: eventId,
        code: err.code,
        subcode: err.error_subcode,
        type: err.type,
        message: err.message,
        fbtrace_id: err.fbtrace_id,
      });
      return res.status(502).json({ ok: false, error: 'Graph API error', code: err.code, event_id: eventId });
    }

    return res.status(200).json({
      ok: true,
      events_received: responseJson.events_received,
      fbtrace_id: responseJson.fbtrace_id,
      event_id: eventId,
      test_mode: Boolean(testEventCode),
    });
  } catch (error) {
    console.error('[Meta CAPI] Unexpected error', {
      event_name: eventName,
      event_id: eventId,
      message: error?.message,
    });
    return res.status(500).json({ ok: false, error: 'Internal Server Error' });
  }
}
