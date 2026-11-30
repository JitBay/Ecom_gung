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

  const accessToken =
    process.env.META_CONVERSIONS_API_TOKEN ||
    process.env.META_CAPI_TOKEN ||
    process.env.META_ACCESS_TOKEN ||
    process.env.FB_ACCESS_TOKEN;

  // Dedicated GET handler for direct test execution & diagnostics
  if (req.method === 'GET') {
    if (!accessToken) {
      return res.status(200).json({
        ok: false,
        token_configured: false,
        error:
          'META_CONVERSIONS_API_TOKEN is not defined in Vercel environment variables. In Vercel -> Settings -> Environment Variables, add META_CONVERSIONS_API_TOKEN, then trigger a Redeploy of the latest deployment.',
      });
    }

    const now = Math.floor(Date.now() / 1000);
    const testEvents = [
      {
        event_name: 'PageView',
        event_time: now,
        event_id: `pv_test_${Date.now()}`,
        event_source_url: 'https://www.zvar-shop.com/products/vela-sculpt-sans-manches',
        action_source: 'website',
        user_data: {
          em: ['22849ef9cd58a5bba1cf065b75fcfa15f5a8de1a6fcf4a5d852a4ca73041c305'], // sha256('support@zvar-shop.com')
          ph: ['9b61d365b6f3c4db549bebfcfb712803b9ad4d673628e93aa2d86dc2629b0a70'], // sha256('15551234567')
          client_ip_address: '198.51.100.42',
          client_user_agent: req.headers['user-agent'] || 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
          fbp: `fb.1.${Date.now()}.1234567890`,
          fbc: `fb.1.${Date.now()}.IwAR0TestClickIdForMetaVerification12345`,
        },
      },
      {
        event_name: 'AddToCart',
        event_time: now,
        event_id: `atc_test_${Date.now()}`,
        event_source_url: 'https://www.zvar-shop.com/products/vela-sculpt-sans-manches',
        action_source: 'website',
        user_data: {
          em: ['22849ef9cd58a5bba1cf065b75fcfa15f5a8de1a6fcf4a5d852a4ca73041c305'],
          ph: ['9b61d365b6f3c4db549bebfcfb712803b9ad4d673628e93aa2d86dc2629b0a70'],
          client_ip_address: '198.51.100.42',
          client_user_agent: req.headers['user-agent'] || 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
          fbp: `fb.1.${Date.now()}.1234567890`,
          fbc: `fb.1.${Date.now()}.IwAR0TestClickIdForMetaVerification12345`,
        },
        custom_data: {
          content_name: 'Vela Sculpt™ — Buy 2, Get 1 FREE',
          content_ids: ['61545454993742'],
          content_type: 'product',
          value: 39.98,
          currency: 'USD',
        },
      },
    ];

    const graphUrl = `https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(
      accessToken
    )}`;

    try {
      const metaRes = await fetch(graphUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: testEvents,
          test_event_code: 'TEST64482',
        }),
      });

      const metaJson = await metaRes.json();
      return res.status(metaRes.ok ? 200 : metaRes.status).json({
        ok: metaRes.ok,
        status: metaRes.status,
        token_configured: true,
        env_var_used: process.env.META_CONVERSIONS_API_TOKEN ? 'META_CONVERSIONS_API_TOKEN' : 'FALLBACK',
        events_received: metaJson.events_received,
        fbtrace_id: metaJson.fbtrace_id,
        raw_meta_response: metaJson,
        test_event_code: 'TEST64482',
        test_events: testEvents.map((e) => ({ event_name: e.event_name, event_id: e.event_id })),
      });
    } catch (e) {
      return res.status(500).json({
        ok: false,
        error: e.message || 'Fetch error connecting to graph.facebook.com',
      });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST or GET for testing.' });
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

    // TEMPORARY: Ensure test_event_code is ALWAYS set to TEST64482
    const testEventCode = 'TEST64482';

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
      test_event_code: testEventCode,
    };

    if (!accessToken) {
      console.warn(
        '[Meta CAPI] Server event processed locally. META_CONVERSIONS_API_TOKEN environment variable is not configured in Vercel.'
      );
      return res.status(200).json({
        ok: false,
        simulated: true,
        token_configured: false,
        message: 'Server event received but META_CONVERSIONS_API_TOKEN is not configured in Vercel. Please add it and redeploy.',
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
        raw_meta_response: responseJson,
        event_id: eventId,
      });
    }

    return res.status(200).json({
      ok: true,
      events_received: responseJson.events_received,
      fbtrace_id: responseJson.fbtrace_id,
      raw_meta_response: responseJson,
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
