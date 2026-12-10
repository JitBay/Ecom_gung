/**
 * Vercel Serverless Function: Full Size Demand Counter (S – 7XL)
 *
 * Tracks customer demand for ALL sizes (S, M, L, XL, 2XL, 3XL, 4XL, 5XL, 6XL, 7XL):
 *   - select: shopper actively chose a size in the dropdown or Size Finder
 *   - atc: shopper clicked Add to Cart for an in-stock size (S–2XL)
 *   - atc_blocked: shopper clicked Add to Cart for an out-of-stock extended size (3XL–7XL)
 *   - notify: shopper submitted their email for a restock alert (3XL–7XL)
 *
 * Storage:
 *   - Primary (persistent): Upstash Redis / Vercel KV via REST API
 *     (reads UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN or KV_REST_API_URL + KV_REST_API_TOKEN)
 *   - Fallback (zero-config): warm in-memory store until Vercel Storage (Upstash Redis) is connected
 *
 * Instant Admin Notifications (triggered on select, atc, atc_blocked, notify):
 *   - Telegram: TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID
 *   - Discord: DISCORD_WEBHOOK_URL
 *   - Email (Resend): RESEND_API_KEY + SIZE_DEMAND_NOTIFY_EMAIL (optional RESEND_FROM_EMAIL)
 *   - Generic Webhook (Google Sheets / Make / Zapier): SIZE_DEMAND_WEBHOOK_URL
 *
 * Admin auth (for GET / DELETE):
 *   - Set SIZE_DEMAND_ADMIN_KEY in Vercel Environment Variables (default fallback: zvar-sizes-2026)
 *   - Pass via header `x-admin-key` or query `?key=...`
 */

import crypto from 'node:crypto';

const IN_STOCK_SIZES = ['S', 'M', 'L', 'XL', '2XL'];
const EXTENDED_SIZES = ['3XL', '4XL', '5XL', '6XL', '7XL'];
const ALLOWED_SIZES = [...IN_STOCK_SIZES, ...EXTENDED_SIZES];
const ALLOWED_PRODUCTS = [
  'vela-sculpt-sans-manches',
  'vela-sculpt-demi-manches',
  'vela-sculpt-manches-longues',
  'pack-decouverte',
];

const REDIS_KEYS = {
  counts: 'zvar:size_demand:counts',
  atcBySize: 'zvar:size_demand:atc_by_size',
  byProduct: 'zvar:size_demand:by_product',
  emailsBySize: 'zvar:size_demand:emails_by_size',
  daily: 'zvar:size_demand:daily',
  recent: 'zvar:size_demand:recent',
};

function getRedisConfig() {
  // 1. Direct known variable names (including Vercel custom-prefixed ZVAR_SIZES_*)
  const directPairs = [
    [process.env.ZVAR_SIZES_KV_REST_API_URL, process.env.ZVAR_SIZES_KV_REST_API_TOKEN],
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
  ];
  for (const [rawUrl, rawToken] of directPairs) {
    const url = String(rawUrl || '').trim().replace(/\/$/, '');
    const token = String(rawToken || '').trim();
    if (url && token) return { url, token };
  }

  // 2. Auto-detect any Vercel Marketplace custom-prefixed *_KV_REST_API_URL or *_REDIS_REST_URL
  for (const [key, val] of Object.entries(process.env)) {
    if (!val) continue;
    if (key.endsWith('_KV_REST_API_URL')) {
      const prefix = key.slice(0, -'_KV_REST_API_URL'.length);
      const token = String(process.env[`${prefix}_KV_REST_API_TOKEN`] || '').trim();
      const url = String(val).trim().replace(/\/$/, '');
      if (url && token) return { url, token };
    }
    if (key.endsWith('_REDIS_REST_URL')) {
      const prefix = key.slice(0, -'_REDIS_REST_URL'.length);
      const token = String(process.env[`${prefix}_REDIS_REST_TOKEN`] || '').trim();
      const url = String(val).trim().replace(/\/$/, '');
      if (url && token) return { url, token };
    }
  }
  return null;
}

function getEnvDiagnostics() {
  const redis = getRedisConfig();
  return {
    hasRedis: Boolean(redis),
    hasTelegramToken: Boolean((process.env.TELEGRAM_BOT_TOKEN || '').trim()),
    hasTelegramChatId: Boolean((process.env.TELEGRAM_CHAT_ID || '').trim()),
    hasDiscordWebhook: Boolean((process.env.DISCORD_WEBHOOK_URL || '').trim()),
    hasResendEmail: Boolean((process.env.RESEND_API_KEY || '').trim() && (process.env.SIZE_DEMAND_NOTIFY_EMAIL || '').trim()),
  };
}

function getMemoryStore() {
  if (!globalThis.__ZVAR_SIZE_DEMAND__) {
    globalThis.__ZVAR_SIZE_DEMAND__ = {
      counts: {},
      atcBySize: {},
      byProduct: {},
      emailsBySize: {},
      daily: {},
      recent: [],
    };
  }
  return globalThis.__ZVAR_SIZE_DEMAND__;
}

function getActiveNotificationChannels() {
  const channels = [];
  if ((process.env.TELEGRAM_BOT_TOKEN || '').trim() && (process.env.TELEGRAM_CHAT_ID || '').trim()) {
    channels.push('telegram');
  }
  if ((process.env.DISCORD_WEBHOOK_URL || '').trim()) {
    channels.push('discord');
  }
  if ((process.env.RESEND_API_KEY || '').trim() && (process.env.SIZE_DEMAND_NOTIFY_EMAIL || '').trim()) {
    channels.push('email');
  }
  if ((process.env.SIZE_DEMAND_WEBHOOK_URL || '').trim()) {
    channels.push('webhook');
  }
  return channels;
}

async function redisPipeline(cfg, commands) {
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`Redis pipeline HTTP ${res.status}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data.map((item) => item?.result) : [];
}

function parseRedisHash(raw) {
  const out = {};
  if (!raw) return out;
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 2) {
      const k = String(raw[i] ?? '');
      const v = Number(raw[i + 1] ?? 0);
      if (k) out[k] = Number.isFinite(v) ? v : 0;
    }
    return out;
  }
  if (typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      const n = Number(v);
      out[k] = Number.isFinite(n) ? n : 0;
    }
  }
  return out;
}

function getAdminKey() {
  return (process.env.SIZE_DEMAND_ADMIN_KEY || 'zvar-sizes-2026').trim();
}

function isAuthorizedAdmin(req) {
  const expected = getAdminKey();
  const provided = String(
    req.headers['x-admin-key'] ||
      req.query?.key ||
      ''
  ).trim();

  if (!expected || !provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function sanitizeEmail(email) {
  const trimmed = String(email || '').trim().toLowerCase();
  if (!trimmed || trimmed.length > 160) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : '';
}

function sanitizeProduct(product) {
  const raw = String(product || '').trim().toLowerCase();
  if (ALLOWED_PRODUCTS.includes(raw)) return raw;
  return 'vela-sculpt-sans-manches';
}

function sanitizeText(val, maxLen = 40) {
  return String(val || '').trim().slice(0, maxLen);
}

function formatSummary({ counts, atcBySize, byProduct, emailsBySize, daily, recent, storage }) {
  const sizesSummary = {};
  let totalRequests = 0;
  let totalAtcAttempts = 0;
  let totalWaitlistEmails = 0;

  for (const sz of ALLOWED_SIZES) {
    const reqCount = Number(counts?.[sz] || 0);
    const atcCount = Number(atcBySize?.[sz] || 0);
    const emailCount = Number(emailsBySize?.[sz] || 0);
    sizesSummary[sz] = {
      requests: reqCount,
      atcAttempts: atcCount,
      waitlistEmails: emailCount,
      outOfStock: EXTENDED_SIZES.includes(sz),
    };
    totalRequests += reqCount;
    totalAtcAttempts += atcCount;
    totalWaitlistEmails += emailCount;
  }

  const productMatrix = {};
  for (const handle of ALLOWED_PRODUCTS) {
    productMatrix[handle] = {};
    for (const sz of ALLOWED_SIZES) {
      productMatrix[handle][sz] = Number(byProduct?.[`${handle}::${sz}`] || 0);
    }
  }

  let topSize = null;
  let topScore = 0;
  let topExtendedSize = null;
  let topExtendedScore = 0;

  for (const sz of ALLOWED_SIZES) {
    const score = sizesSummary[sz].atcAttempts * 1000 + sizesSummary[sz].requests;
    if (score > topScore) {
      topScore = score;
      topSize = sz;
    }
    if (EXTENDED_SIZES.includes(sz) && score > topExtendedScore) {
      topExtendedScore = score;
      topExtendedSize = sz;
    }
  }

  return {
    storage,
    persistent: storage === 'redis',
    notificationChannels: getActiveNotificationChannels(),
    envCheck: getEnvDiagnostics(),
    updatedAt: new Date().toISOString(),
    totalRequests,
    totalAtcAttempts,
    totalWaitlistEmails,
    topSize,
    topExtendedSize,
    sizes: sizesSummary,
    byProduct: productMatrix,
    daily: daily || {},
    recent: recent || [],
  };
}

function toCsv(summary) {
  const lines = ['timestamp,size,stock_status,product,color,action,email,source,lang'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  for (const entry of summary.recent || []) {
    const stockStatus = EXTENDED_SIZES.includes(entry.size) ? 'out_of_stock' : 'in_stock';
    lines.push(
      [
        esc(entry.ts),
        esc(entry.size),
        esc(stockStatus),
        esc(entry.product),
        esc(entry.color),
        esc(entry.action),
        esc(entry.email),
        esc(entry.source),
        esc(entry.lang),
      ].join(',')
    );
  }
  return lines.join('\n');
}

async function recordEntry(entry) {
  const redisCfg = getRedisConfig();
  const day = entry.ts.slice(0, 10);
  const prodKey = `${entry.product}::${entry.size}`;
  const dayKey = `${day}::${entry.size}`;
  const isNotify = entry.action === 'notify' && Boolean(entry.email);
  const isAtc = entry.action === 'atc' || entry.action === 'atc_blocked';
  const countRequest = entry.action === 'select' || Boolean(entry.countAsRequest);

  if (redisCfg) {
    const cmds = [];
    if (countRequest) {
      cmds.push(['HINCRBY', REDIS_KEYS.counts, entry.size, 1]);
      cmds.push(['HINCRBY', REDIS_KEYS.byProduct, prodKey, 1]);
      cmds.push(['HINCRBY', REDIS_KEYS.daily, dayKey, 1]);
    }
    if (isAtc) {
      cmds.push(['HINCRBY', REDIS_KEYS.atcBySize, entry.size, 1]);
    }
    if (isNotify) {
      cmds.push(['HINCRBY', REDIS_KEYS.emailsBySize, entry.size, 1]);
    }
    cmds.push(['LPUSH', REDIS_KEYS.recent, JSON.stringify(entry)]);
    cmds.push(['LTRIM', REDIS_KEYS.recent, 0, 499]);

    await redisPipeline(redisCfg, cmds);
    return 'redis';
  }

  const mem = getMemoryStore();
  if (countRequest) {
    mem.counts[entry.size] = (mem.counts[entry.size] || 0) + 1;
    mem.byProduct[prodKey] = (mem.byProduct[prodKey] || 0) + 1;
    mem.daily[dayKey] = (mem.daily[dayKey] || 0) + 1;
  }
  if (isAtc) {
    mem.atcBySize[entry.size] = (mem.atcBySize[entry.size] || 0) + 1;
  }
  if (isNotify) {
    mem.emailsBySize[entry.size] = (mem.emailsBySize[entry.size] || 0) + 1;
  }
  mem.recent.unshift(entry);
  if (mem.recent.length > 500) mem.recent.length = 500;
  return 'memory';
}

async function readAll() {
  const redisCfg = getRedisConfig();
  if (redisCfg) {
    const [countsRaw, atcRaw, byProdRaw, emailsRaw, dailyRaw, recentRaw] = await redisPipeline(redisCfg, [
      ['HGETALL', REDIS_KEYS.counts],
      ['HGETALL', REDIS_KEYS.atcBySize],
      ['HGETALL', REDIS_KEYS.byProduct],
      ['HGETALL', REDIS_KEYS.emailsBySize],
      ['HGETALL', REDIS_KEYS.daily],
      ['LRANGE', REDIS_KEYS.recent, 0, 199],
    ]);

    const recent = Array.isArray(recentRaw)
      ? recentRaw
          .map((item) => {
            try {
              return typeof item === 'string' ? JSON.parse(item) : item;
            } catch {
              return null;
            }
          })
          .filter(Boolean)
      : [];

    return formatSummary({
      counts: parseRedisHash(countsRaw),
      atcBySize: parseRedisHash(atcRaw),
      byProduct: parseRedisHash(byProdRaw),
      emailsBySize: parseRedisHash(emailsRaw),
      daily: parseRedisHash(dailyRaw),
      recent,
      storage: 'redis',
    });
  }

  const mem = getMemoryStore();
  return formatSummary({
    counts: mem.counts,
    atcBySize: mem.atcBySize,
    byProduct: mem.byProduct,
    emailsBySize: mem.emailsBySize,
    daily: mem.daily,
    recent: mem.recent,
    storage: 'memory',
  });
}

async function resetAll() {
  const redisCfg = getRedisConfig();
  if (redisCfg) {
    await redisPipeline(redisCfg, [
      [
        'DEL',
        REDIS_KEYS.counts,
        REDIS_KEYS.atcBySize,
        REDIS_KEYS.byProduct,
        REDIS_KEYS.emailsBySize,
        REDIS_KEYS.daily,
        REDIS_KEYS.recent,
      ],
    ]);
    return 'redis';
  }
  globalThis.__ZVAR_SIZE_DEMAND__ = {
    counts: {},
    atcBySize: {},
    byProduct: {},
    emailsBySize: {},
    daily: {},
    recent: [],
  };
  return 'memory';
}

async function fetchWithTimeout(url, options, timeoutMs = 5000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const id = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, { ...options, signal: controller?.signal });
  } finally {
    if (id) clearTimeout(id);
  }
}

async function sendTelegramMessage(text) {
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const tgChat = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!tgToken || !tgChat) {
    return { configured: false, ok: false, error: 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID' };
  }
  try {
    const res = await fetchWithTimeout(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: tgChat, text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) {
      return { configured: true, ok: false, error: data?.description || `HTTP ${res.status}` };
    }
    return { configured: true, ok: true, messageId: data?.result?.message_id };
  } catch (err) {
    return { configured: true, ok: false, error: err?.message || 'Network error' };
  }
}

async function dispatchAdminAlerts(entry) {
  const isOos = EXTENDED_SIZES.includes(entry.size);
  const stockTag = isOos ? 'Rupture' : 'En stock';
  let label = '📏 Taille choisie';
  if (entry.action === 'notify') label = '📧 Email réassort';
  else if (entry.action === 'atc_blocked') label = '🚫 Add-to-Cart (Rupture)';
  else if (entry.action === 'atc') label = '🛒 Add-to-Cart';

  const text = `${label} — Taille ${entry.size} (${stockTag}) | ${entry.product}${entry.color ? ` · ${entry.color}` : ''}${entry.email ? ` | ${entry.email}` : ''}`;
  const tasks = [];
  let telegramResult = null;

  if ((process.env.TELEGRAM_BOT_TOKEN || '').trim() && (process.env.TELEGRAM_CHAT_ID || '').trim()) {
    tasks.push(
      sendTelegramMessage(text).then((r) => {
        telegramResult = r;
      })
    );
  }

  const discordUrl = (process.env.DISCORD_WEBHOOK_URL || '').trim();
  if (discordUrl) {
    tasks.push(
      fetchWithTimeout(discordUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text }),
      })
    );
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const notifyEmail = (process.env.SIZE_DEMAND_NOTIFY_EMAIL || '').trim();
  if (resendKey && notifyEmail) {
    const fromEmail = (process.env.RESEND_FROM_EMAIL || 'ZVAR Alerts <onboarding@resend.dev>').trim();
    tasks.push(
      fetchWithTimeout('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [notifyEmail],
          subject: `[ZVAR] ${label} — ${entry.size}`,
          text: `${text}\n\nDate: ${entry.ts}\nSource: ${entry.source}\nDashboard: https://www.zvar-shop.com/admin/size-demand`,
        }),
      })
    );
  }

  const webhookUrl = (process.env.SIZE_DEMAND_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    tasks.push(
      fetchWithTimeout(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...entry, stockStatus: isOos ? 'out_of_stock' : 'in_stock', message: text }),
      })
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
  return { telegram: telegramResult };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

      // Admin-only 1-click Telegram diagnostic test from /admin/size-demand
      if (body.action === 'test_telegram') {
        if (!isAuthorizedAdmin(req)) {
          return res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
        }
        const tg = await sendTelegramMessage(
          `✅ Test depuis Vercel (www.zvar-shop.com) réussi ! Redis: ${getRedisConfig() ? 'Connecté' : 'Mémoire'}`
        );
        return res.status(200).json({ ok: tg.ok, telegram: tg, envCheck: getEnvDiagnostics() });
      }

      const size = String(body.size || '').trim().toUpperCase();
      if (!ALLOWED_SIZES.includes(size)) {
        return res.status(400).json({ ok: false, error: 'INVALID_SIZE', allowed: ALLOWED_SIZES });
      }

      let action = 'select';
      if (body.action === 'notify') action = 'notify';
      else if (body.action === 'atc_blocked') action = 'atc_blocked';
      else if (body.action === 'atc') action = 'atc';

      const email = sanitizeEmail(body.email);
      if (action === 'notify' && !email) {
        return res.status(400).json({ ok: false, error: 'INVALID_EMAIL' });
      }

      const entry = {
        ts: new Date().toISOString(),
        size,
        product: sanitizeProduct(body.product),
        color: sanitizeText(body.color, 32),
        action,
        email,
        source: sanitizeText(body.source, 24) || 'product',
        lang: body.lang === 'fr' ? 'fr' : 'en',
        countAsRequest: Boolean(body.countAsRequest),
      };

      // Isolate storage write so a Redis error NEVER prevents Telegram/Discord alerts from firing
      let storage = 'memory';
      let storageError = null;
      try {
        storage = await recordEntry(entry);
      } catch (err) {
        storageError = err?.message || 'STORAGE_ERROR';
        const mem = getMemoryStore();
        mem.counts[entry.size] = (mem.counts[entry.size] || 0) + 1;
        mem.recent.unshift(entry);
      }

      const alertResult = await dispatchAdminAlerts(entry);

      return res.status(200).json({
        ok: true,
        size,
        action,
        storage,
        storageError,
        telegramSent: Boolean(alertResult?.telegram?.ok),
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'SERVER_ERROR' });
    }
  }

  if (req.method === 'GET') {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
    }
    try {
      const summary = await readAll();
      if (req.query?.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="zvar-size-demand.csv"');
        return res.status(200).send(toCsv(summary));
      }
      return res.status(200).json({ ok: true, ...summary });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'SERVER_ERROR' });
    }
  }

  if (req.method === 'DELETE') {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
    }
    try {
      const storage = await resetAll();
      return res.status(200).json({ ok: true, reset: true, storage });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'SERVER_ERROR' });
    }
  }

  res.setHeader('Allow', 'GET, POST, DELETE, OPTIONS');
  return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
}
