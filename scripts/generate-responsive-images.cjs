/**
 * Generates responsive 480w WebP (and 800w for hero banners) variants alongside
 * existing WebP images in public/images so mobile browsers download appropriately
 * sized images via <img srcSet="..." sizes="..."> without altering originals.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const TARGET_DIRS = [
  'public/images/image page produit/sans-manche',
  'public/images/image page produit/demi-manche',
  'public/images/image page produit/longues-manches',
  'public/images/home',
  'public/images/products',
  'public/images/textile',
];

async function processFile(filePath) {
  if (!filePath.endsWith('.webp')) return 0;
  if (/-480w\.webp$|-800w\.webp$/i.test(filePath)) return 0;

  const meta = await sharp(filePath).metadata();
  const base = filePath.slice(0, -5);
  let created = 0;

  // 480w variant for mobile galleries, product cards & thumbnails
  if ((meta.width || 0) > 520) {
    const out480 = `${base}-480w.webp`;
    await sharp(filePath)
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 78, effort: 5 })
      .toFile(out480);
    created += 1;
  }

  // 800w variant for desktop galleries & hero banners
  if ((meta.width || 0) > 860) {
    const out800 = `${base}-800w.webp`;
    await sharp(filePath)
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80, effort: 5 })
      .toFile(out800);
    created += 1;
  }

  return created;
}

async function run() {
  let total = 0;
  for (const dir of TARGET_DIRS) {
    if (!fs.existsSync(dir)) continue;
    const entries = fs.readdirSync(dir);
    for (const name of entries) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isFile()) {
        total += await processFile(full);
      }
    }
  }

  // Also convert video poster JPG -> WebP if present
  const posterJpg = 'public/videos/sleevless-poster.jpg';
  if (fs.existsSync(posterJpg)) {
    await sharp(posterJpg)
      .resize({ width: 640, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile('public/videos/sleevless-poster.webp');
    total += 1;
  }

  // Convert AboutPage cat-0.jpg if present
  const catJpg = 'public/images/home/cat-0.jpg';
  if (fs.existsSync(catJpg)) {
    await sharp(catJpg)
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile('public/images/home/cat-0.webp');
    total += 1;
  }

  console.log(`Generated ${total} responsive WebP variants.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
