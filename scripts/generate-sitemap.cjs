const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://tradeheaven.net';

// Core indexable views based on activeView in App.tsx
const activeViews = [
  { loc: `${BASE_URL}/`, changefreq: 'daily', priority: '1.0' },
  { loc: `${BASE_URL}/open-orders`, changefreq: 'hourly', priority: '0.95' },
  { loc: `${BASE_URL}/blog`, changefreq: 'daily', priority: '0.95' },
  { loc: `${BASE_URL}/?view=PRODUCT_DIRECTORY`, changefreq: 'daily', priority: '0.9' },
  { loc: `${BASE_URL}/?view=SUPPLIERS_DIRECTORY`, changefreq: 'daily', priority: '0.9' },
  { loc: `${BASE_URL}/?view=BUYERS_DIRECTORY`, changefreq: 'daily', priority: '0.9' },
  { loc: `${BASE_URL}/?view=BUY_LEADS`, changefreq: 'daily', priority: '0.9' },
  { loc: `${BASE_URL}/?view=RFQ_HUB`, changefreq: 'daily', priority: '0.9' },
  { loc: `${BASE_URL}/?view=POST_SELL_OFFER`, changefreq: 'weekly', priority: '0.8' },
  { loc: `${BASE_URL}/?view=PREMIUM_MEMBERSHIP`, changefreq: 'weekly', priority: '0.8' },
  { loc: `${BASE_URL}/?view=PREMIUM_SERVICES`, changefreq: 'weekly', priority: '0.8' },
  { loc: `${BASE_URL}/?view=ONBOARD_WITH_US`, changefreq: 'weekly', priority: '0.8' },
  { loc: `${BASE_URL}/?view=INCOTERMS_CALCULATOR`, changefreq: 'weekly', priority: '0.7' },
  { loc: `${BASE_URL}/?view=ABOUT_US`, changefreq: 'monthly', priority: '0.8' },
  { loc: `${BASE_URL}/?view=TRUST_SAFETY`, changefreq: 'monthly', priority: '0.8' },
  { loc: `${BASE_URL}/?view=TERMS_OF_USE`, changefreq: 'monthly', priority: '0.6' },
  { loc: `${BASE_URL}/?view=PRIVACY_POLICY`, changefreq: 'monthly', priority: '0.6' },
  { loc: `${BASE_URL}/?view=PRODUCT_LISTING_POLICY`, changefreq: 'monthly', priority: '0.6' },
  { loc: `${BASE_URL}/?view=REFUND_POLICY`, changefreq: 'monthly', priority: '0.6' },
  { loc: `${BASE_URL}/?view=LANDING_PAGE`, changefreq: 'weekly', priority: '0.7' },
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function collectPublishedBlogEntries(today) {
  const seen = new Map();
  const jsonPath = path.join(__dirname, '..', 'public', 'data', 'publishedBlogs.json');
  if (fs.existsSync(jsonPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const list = Array.isArray(raw) ? raw : Array.isArray(raw && raw.blogs) ? raw.blogs : [];
      for (const item of list) {
        if (!item || item.status === 'draft') continue;
        const slug = String(item.slug || '').trim().toLowerCase();
        if (!slug || !/^[a-z0-9-]+$/.test(slug) || seen.has(slug)) continue;
        const pub = String(item.published_at || '').slice(0, 10);
        const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(pub) ? pub : today;
        seen.set(slug, lastmod);
      }
    } catch {}
  }

  const demoPath = path.join(__dirname, '..', 'src', 'data', 'b2bBlogDemoData.ts');
  if (fs.existsSync(demoPath)) {
    try {
      const content = fs.readFileSync(demoPath, 'utf8');
      const regex = /slug:\s*['"]([a-z0-9-]+)['"]/g;
      let m;
      while ((m = regex.exec(content)) !== null) {
        const slug = m[1].trim().toLowerCase();
        if (slug && !seen.has(slug)) {
          seen.set(slug, today);
        }
      }
    } catch {}
  }

  return Array.from(seen.entries()).map(([slug, lastmod]) => ({
    loc: `${BASE_URL}/blog/${slug}`,
    lastmod,
    changefreq: 'weekly',
    priority: '0.85',
  }));
}

function generateSitemap() {
  const today = new Date().toISOString().split('T')[0];

  const coreXml = activeViews.map(
    ({ loc, changefreq, priority }) => `
  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`
  );

  const blogEntries = collectPublishedBlogEntries(today);
  const blogXml = blogEntries.map(
    ({ loc, lastmod, changefreq, priority }) => `
  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`
  );

  const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${coreXml.join('')}${blogXml.join('')}
</urlset>\n`;

  const publicDir = path.join(__dirname, '..', 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const outputPath = path.join(publicDir, 'sitemap.xml');
  fs.writeFileSync(outputPath, sitemapContent, 'utf8');

  console.log(`Sitemap generated successfully at ${outputPath} (${activeViews.length} core + ${blogEntries.length} blog URLs)`);
}

generateSitemap();
