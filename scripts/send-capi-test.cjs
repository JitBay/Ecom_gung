/**
 * Meta Conversions API (CAPI) Test Event Sender
 * Sends test events (PageView & AddToCart) with test_event_code directly to Meta Graph API.
 *
 * Usage:
 *   node scripts/send-capi-test.cjs <ACCESS_TOKEN> [TEST_CODE]
 */

const https = require('https');
const crypto = require('crypto');

const PIXEL_ID = process.env.META_PIXEL_ID || '1141534605538068';
const ACCESS_TOKEN = process.argv[2] || process.env.META_CONVERSIONS_API_TOKEN || process.env.META_CAPI_TOKEN || '';
const TEST_CODE = process.argv[3] || process.env.META_TEST_EVENT_CODE || '';
if (!TEST_CODE) {
  console.error('Refusing to run without a test code (arg 2 or META_TEST_EVENT_CODE) to avoid polluting live data.');
  process.exit(1);
}

function sha256(val) {
  return crypto.createHash('sha256').update(String(val).trim().toLowerCase()).digest('hex');
}

// Normalized and SHA-256 hashed test customer data
const testEmail = 'support@zvar-shop.com';
const testPhone = '15551234567'; // US phone digits with country code '1'
const hashedEmail = sha256(testEmail);
const hashedPhone = sha256(testPhone);

const clientIp = '198.51.100.42';
const clientUserAgent =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/17.0;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]';
const fbp = `fb.1.${Date.now()}.${Math.floor(1000000000 + Math.random() * 9000000000)}`;
const fbc = `fb.1.${Date.now()}.IwAR0TestClickIdForMetaVerification1234567890`;

function postMetaEvent(events) {
  return new Promise((resolve, reject) => {
    if (!ACCESS_TOKEN) {
      reject(new Error('Missing META_CONVERSIONS_API_TOKEN. Please provide the token as an argument.'));
      return;
    }

    const payload = JSON.stringify({
      data: events,
      test_event_code: TEST_CODE,
    });

    const options = {
      hostname: 'graph.facebook.com',
      port: 443,
      path: `/v21.0/${PIXEL_ID}/events?access_token=${encodeURIComponent(ACCESS_TOKEN)}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
      family: 4,
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function run() {
  console.log(`\n========================================`);
  console.log(`Meta Conversions API (CAPI) Test Dispatcher`);
  console.log(`Pixel ID:        ${PIXEL_ID}`);
  console.log(`Test Event Code: ${TEST_CODE}`);
  console.log(`User Data:`);
  console.log(`  - em: ${hashedEmail} (hashed from ${testEmail})`);
  console.log(`  - ph: ${hashedPhone} (hashed from ${testPhone})`);
  console.log(`  - client_ip_address: ${clientIp}`);
  console.log(`  - client_user_agent: ${clientUserAgent.slice(0, 50)}...`);
  console.log(`  - fbp: ${fbp}`);
  console.log(`  - fbc: ${fbc}`);
  console.log(`========================================\n`);

  if (!ACCESS_TOKEN) {
    console.log(`⚠️  No access token supplied.`);
    console.log(`Usage: node scripts/send-capi-test.cjs <YOUR_META_ACCESS_TOKEN> [TEST64482]\n`);
    return;
  }

  const now = Math.floor(Date.now() / 1000);
  const events = [
    {
      event_name: 'PageView',
      event_time: now,
      event_id: `pv_test_${Date.now()}`,
      event_source_url: 'https://www.zvar-shop.com/products/vela-sculpt-sans-manches',
      action_source: 'website',
      user_data: {
        em: [hashedEmail],
        ph: [hashedPhone],
        client_ip_address: clientIp,
        client_user_agent: clientUserAgent,
        fbp,
        fbc,
      },
    },
    {
      event_name: 'AddToCart',
      event_time: now,
      event_id: `atc_test_${Date.now()}`,
      event_source_url: 'https://www.zvar-shop.com/products/vela-sculpt-sans-manches',
      action_source: 'website',
      user_data: {
        em: [hashedEmail],
        ph: [hashedPhone],
        client_ip_address: clientIp,
        client_user_agent: clientUserAgent,
        fbp,
        fbc,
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

  try {
    const res = await postMetaEvent(events);
    console.log(`Result HTTP ${res.status}:`, JSON.stringify(res.body, null, 2));
    if (res.body?.events_received) {
      console.log(`\n✅ SUCCESS: Meta Graph API received ${res.body.events_received} test events!`);
      console.log(`Check Events Manager -> Test Events tab now!`);
    } else if (res.body?.error) {
      console.error(`\n❌ Meta Error:`, res.body.error.message);
    }
  } catch (err) {
    console.error(`\n❌ Request Error:`, err.message);
  }
}

run();
