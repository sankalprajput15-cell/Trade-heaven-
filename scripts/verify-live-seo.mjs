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
const EN590_PATH = '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar';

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

function extractCanonical(html) {
  const m = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i);
  if (!m) return '';
  const href = m[0].match(/href=["']([^"']+)["']/i);
  return href ? href[1].trim() : '';
}

function extractRobots(html) {
  const m = html.match(/<meta[^>]+name=["']robots["'][^>]*>/i);
  if (!m) return '';
  const c = m[0].match(/content=["']([^"']+)["']/i);
  return c ? c[1].trim().toLowerCase() : '';
}

function countRootWords(html) {
  const start = html.indexOf('<div id="root">');
  if (start === -1) return 0;
  const mainMatch = html.slice(start).match(/<main[\s\S]*?<\/main>/i);
  const src = mainMatch ? mainMatch[0] : html.slice(start, start + 15000);
  const text = src
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text ? text.split(' ').length : 0;
}

function extractInternalLinks(html) {
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const src = mainMatch ? mainMatch[0] : '';
  const links = new Set();
  for (const m of src.matchAll(/<a[^>]+href=["'](\/[^"'#?]*)["']/gi)) {
    const p = m[1].trim();
    if (p && !p.startsWith('//') && !p.startsWith('/api/')) links.add(p);
  }
  return Array.from(links);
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

  // 3. Root sitemap.xml + deduplication + child sitemaps + supplier/hub counts
  const childUrls = new Map();
  let dummyLeaks = [];
  const dummyRe = /(mango-and-co-e2e|tiny-draft-item-e2e|prod-e2e-|-e2e-\d+)/i;
  let sampleCompanyUrl = '';
  let sampleProductUrl = '';
  let sampleRfqUrl = '';
  let sampleHubUrl = '';
  let sampleCategoryUrl = '';
  const allSeenUrls = new Map();
  const duplicateUrls = [];
  const queryParamUrls = [];

  try {
    const { res, text } = await fetchNoFollow('/sitemap.xml');
    const childLocs = extractLocs(text);
    const hasStaticDup = childLocs.some((u) => u.includes('/sitemap-static.xml'));
    record(
      'Root sitemap.xml index (no duplicate sitemap-static.xml)',
      res.status === 200 && text.includes('<sitemapindex') && childLocs.length > 0 && !hasStaticDup,
      `HTTP ${res.status}, childSitemaps=${childLocs.length}, hasSitemapStatic=${hasStaticDup}`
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

      for (const u of locs) {
        if (u.includes('?')) queryParamUrls.push(`${childPath}: ${u}`);
        // image-sitemap.xml intentionally annotates product URLs from sitemap-products.xml
        if (childPath !== '/image-sitemap.xml') {
          if (allSeenUrls.has(u)) duplicateUrls.push(`${u} (${allSeenUrls.get(u)} & ${childPath})`);
          else allSeenUrls.set(u, childPath);
        }
      }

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

    const companyLocs = childUrls.get('/sitemap-companies.xml') || [];
    const adminLeak = companyLocs.some((u) => /trade-heaven-global-operations|user-admin/i.test(u));
    record(
      'All 11 real suppliers indexed in /sitemap-companies.xml (no admin accounts)',
      companyLocs.length === 11 && !adminLeak,
      `companies=${companyLocs.length}, adminLeaked=${adminLeak}`
    );

    const hubLocs = childUrls.get('/sitemap-suppliers-by-country.xml') || [];
    record(
      '/sitemap-suppliers-by-country.xml populated (>0 URLs)',
      hubLocs.length > 0,
      `countryHubs=${hubLocs.length}`
    );

    record(
      'Zero duplicate URLs & zero query-param URLs across sitemaps',
      duplicateUrls.length === 0 && queryParamUrls.length === 0,
      `duplicates=${duplicateUrls.length}, queryParams=${queryParamUrls.length}${duplicateUrls[0] ? ` (e.g. ${duplicateUrls[0]})` : ''}`
    );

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

  // 4. Verify every URL in core/categories/companies/products/country-hubs returns 200, index,follow, exact canonical
  const auditSitemaps = [
    '/sitemap-core.xml',
    '/sitemap-categories.xml',
    '/sitemap-companies.xml',
    '/sitemap-products.xml',
    '/sitemap-suppliers-by-country.xml',
  ];
  const brokenSitemapUrls = [];
  const discoveredInternalLinks = new Set();
  let auditedCount = 0;

  for (const sm of auditSitemaps) {
    const locs = childUrls.get(sm) || [];
    for (const fullUrl of locs) {
      auditedCount += 1;
      const routePath = fullUrl.replace(CANONICAL_ORIGIN, '') || '/';
      try {
        const { res, text } = await fetchNoFollow(routePath);
        const canon = extractCanonical(text);
        const robots = extractRobots(text);
        const expectedCanon = routePath === '/' ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${routePath}`;
        if (res.status !== 200 || !robots.includes('index') || robots.includes('noindex') || canon !== expectedCanon) {
          brokenSitemapUrls.push(`${routePath}(status=${res.status},robots=${robots},canon=${canon})`);
        }
        extractInternalLinks(text).forEach((l) => discoveredInternalLinks.add(l));
      } catch (err) {
        brokenSitemapUrls.push(`${routePath}(err=${err.message})`);
      }
    }
  }
  record(
    `All ${auditedCount} sitemap URLs return HTTP 200, index,follow & self-referencing canonical`,
    brokenSitemapUrls.length === 0,
    brokenSitemapUrls.length === 0 ? `All ${auditedCount} passed` : `Issues: ${brokenSitemapUrls.slice(0, 5).join(' | ')}`
  );

  // 5. Sample SSR HTML checks (>250 words, h1, JSON-LD, exact canonical, zero buyer PII leaks)
  const piiEmailRe = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const piiPhoneRe = /(?:\+?\d[\d\s\-()]{7,}\d)/;
  const stripCorporateSchema = (raw) =>
    raw
      .replace(/help@tradeheaven\.net/gi, '')
      .replace(/\+91-85329-34479/g, '')
      .replace(/61569916454663/g, '')
      .replace(/957bb633a/g, '');
  const samples = [
    { label: 'Company SSR', url: sampleCompanyUrl, checkPii: false, minWords: 250 },
    { label: 'Product SSR', url: sampleProductUrl, checkPii: false, minWords: 250 },
    { label: 'Category SSR', url: sampleCategoryUrl, checkPii: false, minWords: 250 },
    { label: 'Country Hub SSR', url: sampleHubUrl, checkPii: false, minWords: 250 },
    { label: 'RFQ SSR & PII guard', url: sampleRfqUrl, checkPii: true, minWords: 250 },
  ].filter((s) => Boolean(s.url));

  for (const s of samples) {
    try {
      const routePath = s.url.replace(CANONICAL_ORIGIN, '') || '/';
      const { res, text } = await fetchNoFollow(routePath);
      const hasH1 = /<h1[\s>]/i.test(text);
      const words = countRootWords(text);
      const ldMatches = Array.from(text.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi));
      let ldValid = false;
      for (const m of ldMatches) {
        try {
          JSON.parse(m[1]);
          ldValid = true;
        } catch {}
      }
      const expectedCanonical = `${CANONICAL_ORIGIN}${routePath}`;
      const hasCanonical = extractCanonical(text) === expectedCanonical;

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

      extractInternalLinks(text).forEach((l) => discoveredInternalLinks.add(l));
      record(
        `${s.label} (${routePath})`,
        res.status === 200 && hasH1 && ldValid && hasCanonical && piiClean && words >= s.minWords,
        `HTTP ${res.status}, words=${words}, h1=${hasH1}, jsonLd=${ldValid}, canonical=${hasCanonical}${s.checkPii ? `, zeroPii=${piiClean}` : ''}`
      );
    } catch (err) {
      record(`${s.label}`, false, err.message);
    }
  }

  // 6. EN590 / Jet A1 / ICUMSA 45 trailing-slash 301 & dedicated SSR hub
  try {
    const { res: r301 } = await fetchNoFollow(`${EN590_PATH}/`);
    const loc = r301.headers.get('location') || '';
    record(
      'EN590 trailing-slash single-hop 301 redirect',
      r301.status === 301 && loc === EN590_PATH,
      `HTTP ${r301.status} -> ${loc || 'none'}`
    );

    const { res, text } = await fetchNoFollow(EN590_PATH);
    const hasH1 = /<h1[^>]*>[\s\S]*EN590[\s\S]*<\/h1>/i.test(text);
    const canon = extractCanonical(text);
    const words = countRootWords(text);
    const hasCta = /Request Quote|Post RFQ/i.test(text);
    const hasGraphTypes =
      text.includes('"CollectionPage"') && text.includes('"ItemList"') && text.includes('"BreadcrumbList"');
    record(
      'EN590/Jet A1/ICUMSA 45 dedicated SSR hub',
      res.status === 200 && hasH1 && canon === `${CANONICAL_ORIGIN}${EN590_PATH}` && hasGraphTypes && hasCta && words >= 250,
      `HTTP ${res.status}, words=${words}, h1=${hasH1}, schema=${hasGraphTypes}, cta=${hasCta}, canon=${canon}`
    );
  } catch (err) {
    record('EN590 SSR hub', false, err.message);
  }

  // 7. True HTTP 404 (no soft-404 homepage fallback)
  try {
    const { res, text } = await fetchNoFollow('/non-existent-check-404');
    const robots = extractRobots(text);
    const xRobots = (res.headers.get('x-robots-tag') || '').toLowerCase();
    record(
      'True HTTP 404 (/non-existent-check-404)',
      res.status === 404 && (robots.includes('noindex') || xRobots.includes('noindex')),
      `HTTP ${res.status}, robots=${robots}, x-robots-tag=${xRobots}`
    );
  } catch (err) {
    record('True HTTP 404', false, err.message);
  }

  // 8. Query-parameter canonical normalization (?lang=zh, /rfq?lang=en)
  for (const qp of [
    { path: '/?lang=zh', expectedCanon: `${CANONICAL_ORIGIN}/` },
    { path: '/rfq?lang=en', expectedCanon: `${CANONICAL_ORIGIN}/rfq` },
  ]) {
    try {
      const { res, text } = await fetchNoFollow(qp.path);
      const canon = extractCanonical(text);
      record(
        `Query canonical normalization (${qp.path})`,
        res.status === 200 && canon === qp.expectedCanon,
        `HTTP ${res.status}, canon=${canon}`
      );
    } catch (err) {
      record(`Query canonical normalization (${qp.path})`, false, err.message);
    }
  }

  // 9. Legacy redirects (query-param + WordPress + duplicate sitemap)
  const redirectCases = [
    { from: '/?view=PRODUCT_DIRECTORY', expectedPrefix: '/shop' },
    { from: '/?view=BUY_LEADS', expectedPrefix: '/rfq' },
    { from: '/sitemap-static.xml', expectedPrefix: '/sitemap-core.xml' },
    { from: '/product-category/industrial-machinery/', expectedPrefix: '/category/' },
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
        `Single-hop 301 redirect (${rc.from})`,
        res.status === 301 && loc.startsWith(rc.expectedPrefix),
        `HTTP ${res.status} -> ${loc || 'none'}`
      );
    } catch (err) {
      record(`Single-hop 301 redirect (${rc.from})`, false, err.message);
    }
  }

  // 10. Internal link health check (verify zero internal SSR <a href> links return 404 or 301)
  const sampleLinks = Array.from(discoveredInternalLinks).slice(0, 60);
  const badLinks = [];
  for (const l of sampleLinks) {
    try {
      const { res } = await fetchNoFollow(l);
      if (res.status !== 200) badLinks.push(`${l}(${res.status})`);
    } catch (err) {
      badLinks.push(`${l}(err)`);
    }
  }
  record(
    `Internal <a href> link check (${sampleLinks.length} links)`,
    badLinks.length === 0,
    badLinks.length === 0 ? `All ${sampleLinks.length} returned HTTP 200` : `Non-200: ${badLinks.slice(0, 8).join(', ')}`
  );

  // 11. Admin endpoint 401 guard check
  for (const ep of ['/api/v1/admin/seo-health', '/api/v1/admin/seo-self-check', '/api/v1/admin/seo-repair-listing']) {
    try {
      const method = ep.includes('health') ? 'GET' : 'POST';
      const res = await fetch(`${BASE_URL}${ep}`, { method, signal: AbortSignal.timeout(8000) });
      record(`Admin JWT 401 guard (${method} ${ep})`, res.status === 401, `HTTP ${res.status}`);
    } catch (err) {
      record(`Admin JWT 401 guard (${ep})`, false, err.message);
    }
  }

  const passed = results.filter((r) => r.pass).length;
  const total = results.length;
  console.log(`\nSummary: ${passed}/${total} checks passed.`);

  console.log('\nTop 5 Live URLs for Google Search Console:');
  const top5 = [
    `${CANONICAL_ORIGIN}/sitemap.xml`,
    `${CANONICAL_ORIGIN}${EN590_PATH}`,
    sampleProductUrl || `${CANONICAL_ORIGIN}/shop`,
    sampleCompanyUrl || `${CANONICAL_ORIGIN}/suppliers`,
    sampleHubUrl || sampleRfqUrl || `${CANONICAL_ORIGIN}/rfq`,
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
