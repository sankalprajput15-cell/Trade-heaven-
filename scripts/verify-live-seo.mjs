#!/usr/bin/env node
/**
 * Live Zero-Touch SEO Verification Script for Trade Heaven
 * Usage:
 *   node scripts/verify-live-seo.mjs                         # checks https://tradeheaven.net
 *   node scripts/verify-live-seo.mjs http://127.0.0.1:3000   # checks local Express server
 */
const CANONICAL_ORIGIN = 'https://tradeheaven.net';
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || '7f4b9c2e8a1d6f3b0e5a9c4d7b2f8e1a';
const BASE_URL = String(process.argv[2] || CANONICAL_ORIGIN).replace(/\/+$/, '');

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  const badge = pass ? 'PASS' : 'FAIL';
  console.log(`[${badge}] ${name} — ${detail}`);
}

async function fetchNoFollow(routePath) {
  const url = routePath.startsWith('http') ? routePath : `${BASE_URL}${routePath}`;
  const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
  const text = await res.text();
  return { res, text, url };
}

function extractLocs(xml) {
  return Array.from(xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)).map((m) => m[1].trim());
}

async function main() {
  console.log(`Running Trade Heaven Live SEO Verifier against: ${BASE_URL}`);
  console.log(`Canonical Origin: ${CANONICAL_ORIGIN} | IndexNow Key: ${INDEXNOW_KEY}\n`);

  // 1. IndexNow verification file
  try {
    const { res, text } = await fetchNoFollow(`/${INDEXNOW_KEY}.txt`);
    const ct = res.headers.get('content-type') || '';
    record(
      `IndexNow .txt (/${INDEXNOW_KEY}.txt)`,
      res.status === 200 && ct.toLowerCase().includes('text/plain') && text === INDEXNOW_KEY,
      `HTTP ${res.status}, Content-Type=${ct.split(';')[0]}, bodyLen=${text.length}, exactMatch=${text === INDEXNOW_KEY}`
    );
  } catch (err) {
    record(`IndexNow .txt (/${INDEXNOW_KEY}.txt)`, false, err.message);
  }

  // 2. robots.txt
  try {
    const { res, text } = await fetchNoFollow('/robots.txt');
    const hasSitemap = text.includes(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`);
    const allowsCanonical =
      text.includes('Allow: /product/') &&
      text.includes('Allow: /category/') &&
      text.includes('Allow: /suppliers/') &&
      text.includes('Allow: /rfq');
    record(
      'robots.txt configuration',
      res.status === 200 && hasSitemap && allowsCanonical,
      `HTTP ${res.status}, sitemapDeclared=${hasSitemap}, canonicalPathsAllowed=${allowsCanonical}`
    );
  } catch (err) {
    record('robots.txt configuration', false, err.message);
  }

  // 3. Root sitemap.xml + all child sitemaps + dummy/test leak check
  const childUrls = new Map();
  let dummyLeaks = [];
  const dummyRe = /(mango-and-co-e2e|tiny-draft-item-e2e|prod-e2e-|-e2e-\d+)/i;
  let sampleCompanyUrl = '';
  let sampleProductUrl = '';
  let sampleRfqUrl = '';
  let sampleHubUrl = '';
  let sampleCategoryUrl = '';

  try {
    const { res, text } = await fetchNoFollow('/sitemap.xml');
    const childLocs = extractLocs(text);
    record(
      'Root sitemap.xml index',
      res.status === 200 && text.includes('<sitemapindex') && childLocs.length > 0,
      `HTTP ${res.status}, childSitemaps=${childLocs.length}`
    );

    let totalIndexedUrls = 0;
    for (const loc of childLocs) {
      const childPath = loc.replace(CANONICAL_ORIGIN, '') || '/';
      const c = await fetchNoFollow(childPath);
      const locs = extractLocs(c.text);
      const hasLastmod = /<lastmod>\d{4}-\d{2}-\d{2}/.test(c.text) || locs.length === 0;
      const leaks = locs.filter((u) => dummyRe.test(u));
      if (leaks.length > 0) dummyLeaks.push(...leaks);
      totalIndexedUrls += locs.length;
      childUrls.set(childPath, locs);

      if (!sampleCompanyUrl) sampleCompanyUrl = locs.find((u) => u.includes('/company/')) || '';
      if (!sampleProductUrl) sampleProductUrl = locs.find((u) => u.includes('/product/')) || '';
      if (!sampleHubUrl) sampleHubUrl = locs.find((u) => /\/suppliers\/[^/]+\/[^/]+/.test(u)) || '';
      if (!sampleCategoryUrl) sampleCategoryUrl = locs.find((u) => u.includes('/category/')) || '';

      record(
        `Child sitemap ${childPath}`,
        c.res.status === 200 && c.text.includes('<?xml') && hasLastmod,
        `HTTP ${c.res.status}, urls=${locs.length}, isoLastmod=${hasLastmod}`
      );
    }

    // Pick a real individual RFQ detail page (not a category/country hub)
    const rfqLocs = childUrls.get('/sitemap-rfqs.xml') || [];
    for (const candidate of rfqLocs.slice().reverse()) {
      const slug = candidate.split('/rfq/')[1];
      if (!slug || slug.includes('/')) continue;
      try {
        const probe = await fetchNoFollow(`/api/v1/public/rfqs/${encodeURIComponent(slug)}`);
        if (probe.res.status === 200) {
          sampleRfqUrl = candidate;
          break;
        }
      } catch {}
    }

    record(
      'Zero dummy/E2E test URLs in sitemaps',
      dummyLeaks.length === 0,
      dummyLeaks.length === 0 ? `Clean across ${totalIndexedUrls} indexed URLs` : `Leaked: ${dummyLeaks.slice(0, 5).join(', ')}`
    );
  } catch (err) {
    record('Root sitemap.xml & children', false, err.message);
  }

  // 4. Sample SSR HTML checks (h1, JSON-LD, self-referencing canonical, zero buyer PII leaks)
  const piiEmailRe = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const piiPhoneRe = /(?:\+?\d[\d\s\-()]{7,}\d)/;
  const stripCorporateSchema = (raw) =>
    raw
      .replace(/help@tradeheaven\.net/gi, '')
      .replace(/\+91-85329-34479/g, '')
      .replace(/61569916454663/g, '')
      .replace(/957bb633a/g, '');
  const samples = [
    { label: 'Company SSR', url: sampleCompanyUrl, checkPii: false },
    { label: 'Product SSR', url: sampleProductUrl, checkPii: false },
    { label: 'RFQ SSR & PII guard', url: sampleRfqUrl, checkPii: true },
    { label: 'Country Hub SSR', url: sampleHubUrl, checkPii: false },
  ].filter((s) => Boolean(s.url));

  for (const s of samples) {
    try {
      const routePath = s.url.replace(CANONICAL_ORIGIN, '') || '/';
      const { res, text } = await fetchNoFollow(routePath);
      const hasH1 = /<h1[\s>]/i.test(text);
      const ldMatches = Array.from(text.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi));
      let ldValid = false;
      for (const m of ldMatches) {
        try {
          JSON.parse(m[1]);
          ldValid = true;
        } catch {}
      }
      const expectedCanonical = `${CANONICAL_ORIGIN}${routePath}`;
      const hasCanonical =
        text.includes(`href="${expectedCanonical}"`) || text.includes(`href='${expectedCanonical}'`);

      let piiClean = true;
      if (s.checkPii) {
        const slug = routePath.split('/rfq/')[1] || '';
        const apiProbe = await fetchNoFollow(`/api/v1/public/rfqs/${encodeURIComponent(slug)}`);
        let apiText = '';
        try {
          const parsed = JSON.parse(apiProbe.text);
          const rfq = parsed?.rfq || {};
          apiText = `${rfq.title || ''}\n${rfq.description || ''}\n${rfq.targetPrice || ''}`;
        } catch {}
        const ldCombined = ldMatches.map((m) => stripCorporateSchema(m[1])).join('\n');
        const descMatch = text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
        const ssrMatch = text.match(/<section[^>]+data-seo-ssr[^>]*>([\s\S]*?)<\/section>/i);
        const checkText = stripCorporateSchema(
          `${ldCombined}\n${descMatch ? descMatch[1] : ''}\n${ssrMatch ? ssrMatch[1] : ''}\n${apiText}`
        ).replace(/\b\d{4}-\d{2}-\d{2}\b/g, '');
        if (piiEmailRe.test(checkText) || piiPhoneRe.test(checkText) || /whatsapp|telegram|wechat/i.test(checkText)) {
          piiClean = false;
        }
      }

      record(
        `${s.label} (${routePath})`,
        res.status === 200 && hasH1 && ldValid && hasCanonical && piiClean,
        `HTTP ${res.status}, h1=${hasH1}, jsonLd=${ldValid}, canonical=${hasCanonical}${s.checkPii ? `, zeroPii=${piiClean}` : ''}`
      );
    } catch (err) {
      record(`${s.label}`, false, err.message);
    }
  }

  // 5. Legacy query-param single-hop 301 redirects
  const redirectCases = [
    { from: '/?view=PRODUCT_DIRECTORY', expectedPrefix: '/shop' },
    { from: '/?view=BUY_LEADS', expectedPrefix: '/rfq' },
  ];
  if (sampleProductUrl) {
    const slug = sampleProductUrl.split('/product/')[1];
    if (slug) redirectCases.push({ from: `/?product=${encodeURIComponent(slug)}`, expectedPrefix: '/product/' });
  }
  if (sampleRfqUrl) {
    const slug = sampleRfqUrl.split('/rfq/')[1];
    if (slug) redirectCases.push({ from: `/?rfq=${encodeURIComponent(slug)}`, expectedPrefix: '/rfq/' });
  }
  for (const rc of redirectCases) {
    try {
      const { res } = await fetchNoFollow(rc.from);
      const loc = res.headers.get('location') || '';
      record(
        `Legacy 301 redirect (${rc.from})`,
        res.status === 301 && loc.startsWith(rc.expectedPrefix),
        `HTTP ${res.status} -> ${loc || 'none'}`
      );
    } catch (err) {
      record(`Legacy 301 redirect (${rc.from})`, false, err.message);
    }
  }

  const passed = results.filter((r) => r.pass).length;
  const total = results.length;
  console.log(`\nSummary: ${passed}/${total} checks passed.`);

  console.log('\nTop 5 Live URLs for Google Search Console:');
  const top5 = [
    `${CANONICAL_ORIGIN}/sitemap.xml`,
    sampleProductUrl || `${CANONICAL_ORIGIN}/shop`,
    sampleCompanyUrl || `${CANONICAL_ORIGIN}/suppliers`,
    sampleHubUrl || sampleCategoryUrl || `${CANONICAL_ORIGIN}/rfq`,
    sampleRfqUrl || `${CANONICAL_ORIGIN}/rfq`,
  ];
  Array.from(new Set(top5)).slice(0, 5).forEach((u, i) => console.log(`  ${i + 1}. ${u}`));

  if (passed !== total) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Verifier fatal error:', err);
  process.exit(1);
});
