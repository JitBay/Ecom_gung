/**
 * Vercel Serverless Function: Judge.me Headless Proxy & Config
 *
 * Reads JUDGEME_PUBLIC_TOKEN from Vercel environment variables so the token
 * is never hardcoded in source control and can be rotated without rebuilding.
 *
 * GET /api/judgeme?productId=16228231905614
 * Returns:
 *   {
 *     configured: boolean,
 *     shopDomain: string,
 *     publicToken: string,       // Judge.me public token (designed for client widget)
 *     reviewCount: number,       // Real count from Judge.me API (0 if none)
 *     averageRating: number|null // Real average rating (null if 0 reviews)
 *   }
 */

const SHOP_DOMAIN = process.env.SHOPIFY_SHOP_DOMAIN || 'msxkej-wu.myshopify.com';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const publicToken = (
    process.env.JUDGEME_PUBLIC_TOKEN ||
    process.env.VITE_JUDGEME_PUBLIC_TOKEN ||
    ''
  ).trim();

  if (!publicToken) {
    return res.status(200).json({
      configured: false,
      shopDomain: SHOP_DOMAIN,
      publicToken: '',
      reviewCount: 0,
      averageRating: null,
    });
  }

  const rawProductId = String(req.query?.productId || '').replace(/\D/g, '');
  let reviewCount = 0;
  let averageRating = null;

  if (rawProductId) {
    try {
      const url = `https://judge.me/api/v1/widgets/preview_badge?api_token=${encodeURIComponent(
        publicToken
      )}&shop_domain=${encodeURIComponent(SHOP_DOMAIN)}&external_id=${encodeURIComponent(rawProductId)}`;

      const jmRes = await fetch(url, {
        headers: { Accept: 'application/json' },
      });

      if (jmRes.ok) {
        const data = await jmRes.json().catch(() => null);
        const badgeHtml = String(data?.badge || '');
        const countMatch = badgeHtml.match(/data-number-of-reviews=['"](\d+)['"]/i);
        const avgMatch = badgeHtml.match(/data-average-rating=['"]([\d.]+)['"]/i);

        const parsedCount = countMatch ? parseInt(countMatch[1], 10) : 0;
        const parsedAvg = avgMatch ? parseFloat(avgMatch[1]) : 0;

        if (parsedCount > 0 && parsedAvg > 0) {
          reviewCount = parsedCount;
          averageRating = Math.round(parsedAvg * 10) / 10;
        }
      }
    } catch (err) {
      console.error('[Judge.me] Preview badge fetch failed:', err?.message || 'Unknown error');
    }
  }

  return res.status(200).json({
    configured: true,
    shopDomain: SHOP_DOMAIN,
    publicToken,
    reviewCount,
    averageRating,
  });
}
