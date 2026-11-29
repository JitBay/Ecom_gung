/**
 * Vercel Serverless Function: Meta (Facebook) Conversions API (CAPI) Endpoint
 *
 * Forwards website events (AddToCart, InitiateCheckout, Purchase, ViewContent, PageView)
 * directly to Meta Graph API v21.0 with complete User Data (client IP, User Agent, fbp, fbc,
 * and SHA-256 hashed customer identifiers) for maximum Event Match Quality (EMQ).
 *
 * Deduplication is ensured via identical `event_id` between browser pixel and server payload.
 */

const META_PIXEL_ID = process.env.META_PIXEL_ID || '1141534605538068';

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  cookieHeader.split(';').forEach((part) => {
    const [name, ...rest] = part.trim().split('=');
    if (name) {
      cookies[name] = decodeURIComponent(rest.join('='));
    }
  });
  return cookies;
}

export default async function handler(req, res) {
  // CORS configuration
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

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

    const eventName = payload.event_name || 'PageView';
    const eventId = payload.event_id || `srv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const eventTime = Number(payload.event_time) || Math.floor(Date.now() / 1000);
    const eventSourceUrl = payload.event_source_url || req.headers.referer || 'https://www.zvar-shop.com/';
    const rawUserData = payload.user_data || {};
    const customData = payload.custom_data || {};

    // Extract client IP (handle comma-separated X-Forwarded-For)
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = forwarded ? forwarded.split(',')[0].trim() : req.headers['x-real-ip'] || req.socket?.remoteAddress || '';

    // Extract User Agent
    const clientUserAgent = req.headers['user-agent'] || '';

    // Parse request cookies for _fbp and _fbc
    const cookies = parseCookies(req.headers.cookie);
    const fbp = rawUserData.fbp || cookies._fbp || '';
    const fbc = rawUserData.fbc || cookies._fbc || '';

    // Normalize user_data for Meta CAPI format (arrays of hashed strings or plain strings)
    const toArray = (val) => {
      if (!val) return undefined;
      return Array.isArray(val) ? val.filter(Boolean) : [String(val)];
    };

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

    // Clean undefined values
    Object.keys(userData).forEach((key) => {
      if (userData[key] === undefined || (Array.isArray(userData[key]) && userData[key].length === 0)) {
        delete userData[key];
      }
    });

    const testEventCode =
      payload.test_event_code || req.query?.test_event_code || process.env.META_TEST_EVENT_CODE || undefined;

    const metaEvent = {
      event_name: eventName,
      event_time: eventTime,
      event_id: eventId,
      event_source_url: eventSourceUrl,
      action_source: 'website',
      user_data: userData,
      custom_data: customData,
    };

    const metaRequestBody = {
      data: [metaEvent],
      ...(testEventCode ? { test_event_code: testEventCode } : {}),
    };

    const accessToken =
      process.env.META_CONVERSIONS_API_TOKEN ||
      process.env.META_CAPI_TOKEN ||
      process.env.META_ACCESS_TOKEN ||
      process.env.FB_ACCESS_TOKEN;

    if (!accessToken) {
      console.warn(
        '[Meta CAPI] Server event processed locally. META_CONVERSIONS_API_TOKEN environment variable is not configured in Vercel.'
      );
      return res.status(200).json({
        ok: true,
        simulated: true,
        message: 'Server event received. Configure META_CONVERSIONS_API_TOKEN in Vercel to forward to Meta Graph API.',
        event: {
          event_name: eventName,
          event_id: eventId,
          user_data_keys: Object.keys(userData),
        },
      });
    }

    const graphUrl = `https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(
      accessToken
    )}`;

    const metaResponse = await fetch(graphUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metaRequestBody),
    });

    const responseJson = await metaResponse.json();

    if (!metaResponse.ok) {
      console.error('[Meta CAPI] Graph API Error:', responseJson);
      return res.status(metaResponse.status).json({
        ok: false,
        error: responseJson?.error || 'Graph API Error',
        event_id: eventId,
      });
    }

    return res.status(200).json({
      ok: true,
      events_received: responseJson.events_received,
      fbtrace_id: responseJson.fbtrace_id,
      event_id: eventId,
    });
  } catch (error) {
    console.error('[Meta CAPI] Unexpected error:', error);
    return res.status(500).json({
      ok: false,
      error: error?.message || 'Internal Server Error',
    });
  }
}
