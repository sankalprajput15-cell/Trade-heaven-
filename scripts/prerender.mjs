import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SSR_DIR = path.join(ROOT_DIR, 'dist-ssr');
const SITE_ORIGIN = 'https://tradeheaven.net';

function resolveSsrEntryPath() {
  const candidates = [
    path.join(SSR_DIR, 'entry-server.js'),
    path.join(SSR_DIR, 'entry-server.mjs'),
    path.join(SSR_DIR, 'entry-server.cjs'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`SSR entry bundle not found in ${SSR_DIR}`);
}

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function extractDemoBlogSlugs() {
  const blogDataPath = path.join(ROOT_DIR, 'src', 'data', 'b2bBlogDemoData.ts');
  if (!fs.existsSync(blogDataPath)) return [];
  const src = fs.readFileSync(blogDataPath, 'utf-8');
  const slugs = new Set();
  const re = /slug:\s*['"]([a-z0-9-]+)['"]/gi;
  let m;
  while ((m = re.exec(src)) !== null) {
    if (m[1]) slugs.add(m[1].toLowerCase());
  }
  return Array.from(slugs);
}

function loadPublishedBlogsJson() {
  const fp = path.join(PUBLIC_DIR, 'data', 'publishedBlogs.json');
  if (!fs.existsSync(fp)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(fp, 'utf-8'));
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.blogs) ? parsed.blogs : [];
    return list.filter(
      (b) => b && b.status === 'published' && b.slug && /^[a-z0-9-]+$/i.test(String(b.slug))
    );
  } catch {
    return [];
  }
}

const US_WHOLESALE_SLUGS = [
  'leather-goods-belts',
  'basmati-rice-spices',
  'industrial-machinery-parts',
  'home-textiles-apparel',
];

/**
 * Resolves React 19 `renderToPipeableStream` `<template id="B:N">` + `<div hidden id="S:N">`
 * pairs directly inline at build time so pre-rendered HTML has zero `hidden` wrappers,
 * zero fallback loaders, and zero `$RB/$RV/$RC` bootstrap scripts.
 */
function inlineResolveReactSuspenseBoundaries(html) {
  let out = html;

  const rcPairs = [];
  const rcRegex = /\$RC\("([^"]+)","([^"]+)"\)/g;
  let match;
  while ((match = rcRegex.exec(out)) !== null) {
    rcPairs.push({ bId: match[1], sId: match[2] });
  }

  out = out.replace(/<script>\$RB=\[\];[\s\S]*?<\/script>/g, '');
  out = out.replace(/<script>requestAnimationFrame\(function\(\)\{\$RT=performance\.now\(\)\}\);<\/script>/g, '');

  for (const { bId, sId } of rcPairs) {
    const sOpenTag = `<div hidden id="${sId}">`;
    const sStart = out.indexOf(sOpenTag);
    if (sStart === -1) continue;

    const divRegex = /<\/?div\b[^>]*>/gi;
    divRegex.lastIndex = sStart + sOpenTag.length;
    let divDepth = 1;
    let sCloseStart = -1;
    let sCloseEnd = -1;
    let divMatch;
    while ((divMatch = divRegex.exec(out)) !== null) {
      const tag = divMatch[0];
      if (tag.startsWith('</')) {
        divDepth -= 1;
        if (divDepth === 0) {
          sCloseStart = divMatch.index;
          sCloseEnd = divRegex.lastIndex;
          break;
        }
      } else if (!tag.endsWith('/>')) {
        divDepth += 1;
      }
    }
    if (sCloseStart === -1) continue;

    const resolvedContent = out.slice(sStart + sOpenTag.length, sCloseStart);
    out = out.slice(0, sStart) + out.slice(sCloseEnd);

    const bMarker = `<!--$?--><template id="${bId}"></template>`;
    const bStart = out.indexOf(bMarker);
    if (bStart === -1) continue;

    const commentRegex = /<!--(\/\$|\/&|\$\?|\$~|\$!|\$|&)-->/g;
    commentRegex.lastIndex = bStart + bMarker.length;
    let suspDepth = 1;
    let bEnd = -1;
    let cMatch;
    while ((cMatch = commentRegex.exec(out)) !== null) {
      const token = cMatch[1];
      if (token === '/$' || token === '/&') {
        suspDepth -= 1;
        if (suspDepth === 0) {
          bEnd = commentRegex.lastIndex;
          break;
        }
      } else {
        suspDepth += 1;
      }
    }
    if (bEnd === -1) continue;

    out = out.slice(0, bStart) + resolvedContent + out.slice(bEnd);
  }

  return out;
}

/**
 * Extracts React 19 hoisted head tags (<title>, <meta>, <link>) and JSON-LD scripts
 * out of the rendered body stream and moves them into <head> via <!--ssr-head-->.
 */
function extractHeadTagsFromRenderedHtml(rawRenderedHtml) {
  let bodyHtml = inlineResolveReactSuspenseBoundaries(rawRenderedHtml);
  const extractedHeadParts = [];

  const appShellIdx = bodyHtml.indexOf('<div class="min-h-screen');
  if (appShellIdx > 0) {
    const hoistedPrefix = bodyHtml.slice(0, appShellIdx).trim();
    if (hoistedPrefix && /^<(?:title|meta|link)\b/i.test(hoistedPrefix)) {
      extractedHeadParts.push(hoistedPrefix);
      bodyHtml = bodyHtml.slice(appShellIdx);
    }
  }

  bodyHtml = bodyHtml.replace(
    /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi,
    (match) => {
      extractedHeadParts.push(match);
      return '';
    }
  );

  bodyHtml = bodyHtml.replace(/<!--\/?\$[?~!]?-->/g, '');

  return {
    bodyHtml,
    hoistedHeadHtml: extractedHeadParts.join('\n    '),
  };
}

function applyPrerenderedDocument(templateHtml, route, rawRenderedHtml, helmet) {
  let doc = templateHtml;

  const htmlAttrs = helmet?.htmlAttributes?.toString?.().trim() || '';
  if (htmlAttrs) {
    doc = doc.replace(/<html\b[^>]*>/i, `<html ${htmlAttrs}>`);
  }

  const helmetHeadParts = [
    helmet?.title?.toString?.().trim() || '',
    helmet?.meta?.toString?.().trim() || '',
    helmet?.link?.toString?.().trim() || '',
    helmet?.script?.toString?.().trim() || '',
  ].filter(Boolean);

  const { bodyHtml, hoistedHeadHtml } = extractHeadTagsFromRenderedHtml(rawRenderedHtml);

  const headBlock = [...helmetHeadParts, hoistedHeadHtml].filter(Boolean).join('\n    ');
  const hasRouteTitle = /<title\b[^>]*>[\s\S]*?<\/title>/i.test(headBlock);

  if (hasRouteTitle) {
    doc = doc.replace(/<title>[\s\S]*?<\/title>\s*/i, '');
  }

  if (doc.includes('<!--ssr-head-->')) {
    doc = doc.replace('<!--ssr-head-->', () => headBlock);
  } else {
    doc = doc.replace('</head>', () => `    ${headBlock}\n  </head>`);
  }

  if (doc.includes('<!--ssr-outlet-->')) {
    doc = doc.replace('<!--ssr-outlet-->', () => bodyHtml);
  } else {
    doc = doc.replace('<div id="root"></div>', () => `<div id="root">${bodyHtml}</div>`);
  }

  if (!/<title\b[^>]*>[\s\S]*?<\/title>/i.test(doc)) {
    throw new Error(`Rendered HTML missing <title> for route: ${route}`);
  }
  if (bodyHtml.includes('hidden id="S:') || bodyHtml.includes('<template id="B:')) {
    throw new Error(`Suspense hidden template still present in prerendered route: ${route}`);
  }

  return doc;
}

/**
 * Patches head metadata and injects semantic article content for publishedBlogs.json
 * posts that live on disk outside the bundled DEMO_B2B_BLOG_POSTS array.
 */
function applyPublishedBlogSeo(doc, post) {
  const slug = String(post.slug).toLowerCase();
  const canonicalUrl = `${SITE_ORIGIN}/blog/${slug}`;
  const rawTitle = String(post.seo_title || post.title || 'Trade Heaven Sourcing Guide').trim();
  const fullTitle = rawTitle.includes('Trade Heaven') ? rawTitle : `${rawTitle} | Trade Heaven`;
  const metaDesc = String(post.meta_description || '').slice(0, 160).trim();
  const keywords = [
    post.primary_keyword,
    ...(Array.isArray(post.long_tail_keywords) ? post.long_tail_keywords : []),
  ]
    .filter(Boolean)
    .join(', ');
  const pubIso = String(post.published_at || new Date().toISOString());

  let schemaJson = '';
  try {
    const parsed = post.schema_json_ld ? JSON.parse(post.schema_json_ld) : null;
    if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
      schemaJson = JSON.stringify(parsed).replace(/</g, '\\u003c');
    }
  } catch {}
  if (!schemaJson) {
    schemaJson = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: rawTitle,
      description: metaDesc,
      keywords,
      datePublished: pubIso,
      dateModified: pubIso,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      author: {
        '@type': 'Organization',
        name: 'Trade Heaven Trade Intelligence Desk',
        url: SITE_ORIGIN,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Trade Heaven',
        legalName: 'TradeHeaven Ecom Solution LLP',
        url: SITE_ORIGIN,
        logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/logo.png` },
      },
    }).replace(/</g, '\\u003c');
  }

  let out = doc;
  const headEnd = out.indexOf('</head>');
  let head = out.slice(0, headEnd);
  let rest = out.slice(headEnd);

  head = head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, `<title>${escapeHtmlAttr(fullTitle)}</title>`);
  head = head.replace(/<meta\s+name=["']description["'][^>]*\/?>/gi, '');
  head = head.replace(/<meta\s+name=["']keywords["'][^>]*\/?>/gi, '');
  head = head.replace(/<link\s+rel=["']canonical["'][^>]*\/?>/gi, '');
  head = head.replace(/<meta\s+property=["']og:(?:type|title|description|url)["'][^>]*\/?>/gi, '');
  head = head.replace(/<meta\s+name=["']twitter:(?:title|description)["'][^>]*\/?>/gi, '');

  head = head.replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

  const breadcrumbJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trade Heaven', item: `${SITE_ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'Trade Intelligence Blog', item: `${SITE_ORIGIN}/blog` },
      { '@type': 'ListItem', position: 3, name: rawTitle, item: canonicalUrl },
    ],
  }).replace(/</g, '\\u003c');

  const injectedHead = [
    `<meta name="description" content="${escapeHtmlAttr(metaDesc)}" />`,
    keywords ? `<meta name="keywords" content="${escapeHtmlAttr(keywords)}" />` : '',
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(fullTitle)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(metaDesc)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="article:published_time" content="${escapeHtmlAttr(pubIso)}" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(fullTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(metaDesc)}" />`,
    `<script type="application/ld+json">${breadcrumbJson}</script>`,
    `<script type="application/ld+json">${schemaJson}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');

  head = `${head}    ${injectedHead}\n`;

  // Provide clean semantic <article> inside <main> so static hosting serves full article content for crawlers
  if (post.content_html) {
    const safeTitle = escapeHtmlAttr(post.title || rawTitle);
    const articleHtml = `<article class="max-w-4xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 mb-8 space-y-5"><h1 class="text-2xl sm:text-4xl font-black text-[#0F294D] leading-tight">${safeTitle}</h1><div class="prose prose-slate max-w-none">${post.content_html}</div></article>`;
    rest = rest.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, `<h2 class="text-2xl sm:text-3xl font-black text-[#0F294D] leading-tight">${safeTitle}</h2>`);
    rest = rest.replace(/(<main\b[^>]*>)/i, (match) => `${match}${articleHtml}`);
  }

  return head + rest;
}

function buildSitemapXml(routes) {
  const todayIso = new Date().toISOString().split('T')[0];
  const seen = new Set();
  const entries = [];

  for (const item of routes) {
    const loc = item.route === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${item.route}`;
    if (seen.has(loc)) continue;
    seen.add(loc);
    const rawLastmod = String(item.lastmod || '').slice(0, 10);
    const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(rawLastmod) ? rawLastmod : todayIso;
    entries.push(
      `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${item.changefreq}</changefreq>\n    <priority>${item.priority}</priority>\n  </url>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

function buildSitemapIndexXml() {
  const todayIso = new Date().toISOString().split('T')[0];
  const sitemaps = [
    'sitemap-core.xml',
    'sitemap-categories.xml',
    'sitemap-products.xml',
    'sitemap-rfqs.xml',
    'sitemap-companies.xml',
    'image-sitemap.xml'
  ];
  const entries = sitemaps.map(
    (name) => `  <sitemap>\n    <loc>${SITE_ORIGIN}/${name}</loc>\n    <lastmod>${todayIso}</lastmod>\n  </sitemap>`
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</sitemapindex>\n`;
}

async function main() {
  const baseHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(baseHtmlPath)) {
    throw new Error(`Base client build missing at ${baseHtmlPath}`);
  }
  const baseTemplate = fs.readFileSync(baseHtmlPath, 'utf-8');

  const ssrEntryPath = resolveSsrEntryPath();
  const ssrModule = await import(pathToFileURL(ssrEntryPath).href);
  const render = ssrModule.render || ssrModule.default?.render;
  if (typeof render !== 'function') {
    throw new Error('SSR entry module does not export render(url)');
  }

  const demoBlogSlugs = extractDemoBlogSlugs();
  const publishedBlogs = loadPublishedBlogsJson();
  const publishedBySlug = new Map(
    publishedBlogs.map((b) => [String(b.slug).toLowerCase(), b])
  );
  const demoSlugSet = new Set(demoBlogSlugs);

  const allBlogRouteEntries = [];
  const seenBlogSlugs = new Set();
  for (const slug of demoBlogSlugs) {
    if (seenBlogSlugs.has(slug)) continue;
    seenBlogSlugs.add(slug);
    allBlogRouteEntries.push({
      route: `/blog/${slug}`,
      changefreq: 'monthly',
      priority: '0.75',
      lastmod: publishedBySlug.get(slug)?.published_at,
      diskPost: null,
    });
  }
  for (const post of publishedBlogs) {
    const slug = String(post.slug).toLowerCase();
    if (seenBlogSlugs.has(slug)) continue;
    seenBlogSlugs.add(slug);
    allBlogRouteEntries.push({
      route: `/blog/${slug}`,
      changefreq: 'monthly',
      priority: '0.75',
      lastmod: post.published_at,
      diskPost: demoSlugSet.has(slug) ? null : post,
    });
  }

  const indexableRoutes = [
    { route: '/', changefreq: 'daily', priority: '1.0' },
    { route: '/shop', changefreq: 'daily', priority: '0.9' },
    { route: '/suppliers', changefreq: 'daily', priority: '0.9' },
    { route: '/rfqs', changefreq: 'daily', priority: '0.9' },
    { route: '/about-us', changefreq: 'monthly', priority: '0.8' },
    { route: '/trade-assurance', changefreq: 'monthly', priority: '0.8' },
    { route: '/verification-standards', changefreq: 'monthly', priority: '0.85' },
    { route: '/us-wholesale', changefreq: 'weekly', priority: '0.9' },
    ...US_WHOLESALE_SLUGS.map((slug) => ({
      route: `/us-wholesale/${slug}`,
      changefreq: 'weekly',
      priority: '0.85',
    })),
    { route: '/corridors', changefreq: 'weekly', priority: '0.85' },
    { route: '/blog', changefreq: 'weekly', priority: '0.85' },
    ...allBlogRouteEntries,
  ];

  // Render the generic /blog shell once to reuse cleanly for disk-only publishedBlogs.json articles
  let cachedBlogShellDoc = null;

  for (const item of indexableRoutes) {
    const { route, diskPost } = item;
    let finalDoc;

    if (diskPost) {
      if (!cachedBlogShellDoc) {
        const { html, helmet } = await render('/blog');
        cachedBlogShellDoc = applyPrerenderedDocument(baseTemplate, '/blog', html, helmet);
      }
      finalDoc = applyPublishedBlogSeo(cachedBlogShellDoc, diskPost);
    } else {
      const { html, helmet } = await render(route);
      finalDoc = applyPrerenderedDocument(baseTemplate, route, html, helmet);
      if (route === '/blog') {
        cachedBlogShellDoc = finalDoc;
      }
    }

    if (route === '/') {
      fs.writeFileSync(baseHtmlPath, finalDoc, 'utf-8');
    } else {
      const cleanRel = route.replace(/^\/+|\/+$/g, '');
      const outDir = path.join(DIST_DIR, cleanRel);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'index.html'), finalDoc, 'utf-8');
    }
    console.log(`[prerender] Built ${route} (${finalDoc.length} bytes)`);
  }

  // Dedicated 404.html: prevents infinite redirect loops if / ever triggers 404 while redirecting unknown subpaths cleanly
  {
    const notFoundDoc = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, follow" />
    <title>Trade Heaven</title>
    <link rel="icon" href="/favicon.ico" />
    <style>
      html,body{margin:0;padding:0;width:100%;height:100%;background:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;overflow:hidden}
      @keyframes thLogoGlow{0%,100%{transform:scale(.98);box-shadow:0 0 22px 4px rgba(37,99,235,.28),0 0 48px 12px rgba(56,189,248,.18)}50%{transform:scale(1.04);box-shadow:0 0 36px 10px rgba(37,99,235,.52),0 0 72px 24px rgba(56,189,248,.32)}}
      @keyframes thHaloPulse{0%,100%{opacity:.55;transform:scale(.95)}50%{opacity:.95;transform:scale(1.18)}}
      .wrap{position:relative;display:flex;align-items:center;justify-content:center}
      .halo-lg{position:absolute;inset:-16px;border-radius:24px;background:rgba(59,130,246,.25);filter:blur(24px);animation:thHaloPulse 2s ease-in-out infinite}
      .halo-sm{position:absolute;inset:-8px;border-radius:16px;background:rgba(56,189,248,.20);filter:blur(12px);animation:thHaloPulse 2s ease-in-out infinite}
      .box{position:relative;width:80px;height:80px;background:#fff;border:2px solid #0f172a;border-radius:16px;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box;animation:thLogoGlow 2s ease-in-out infinite}
      .home-link{color:#0f172a;font-size:14px;font-weight:700;text-decoration:none;padding:10px 18px;border:1px solid #cbd5e1;border-radius:10px;background:#fff}
    </style>
    <script>
      try {
        var p = window.location.pathname || '/';
        if (p !== '/' && p !== '/index.html' && p !== '/404.html') {
          window.location.replace('/index.html');
        }
      } catch (e) {}
    </script>
  </head>
  <body>
    <div class="wrap" role="status" aria-label="Loading Trade Heaven">
      <div class="halo-lg"></div>
      <div class="halo-sm"></div>
      <div class="box">
        <svg viewBox="0 0 512 512" width="64" height="64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect width="512" height="512" fill="#FFFFFF" />
          <g fill="#000000">
            <path d="M 66 136 H 246 V 186 H 181 V 376 H 131 V 186 H 66 Z" />
            <path d="M 266 136 H 316 V 231 H 396 V 136 H 446 V 376 H 396 V 281 H 316 V 376 H 266 Z" />
          </g>
        </svg>
      </div>
    </div>
    <a class="home-link" href="/index.html">Open Trade Heaven Home</a>
  </body>
</html>`;
    fs.writeFileSync(path.join(DIST_DIR, '404.html'), notFoundDoc, 'utf-8');
    console.log(`[prerender] Built /404.html (${notFoundDoc.length} bytes)`);
  }

  // Deduplicated canonical core/blog URLs -> sitemap-core.xml, plus master sitemapindex -> sitemap.xml (preserving sitemap-companies.xml)
  const sitemapCoreXml = buildSitemapXml(indexableRoutes);
  const sitemapIndexXml = buildSitemapIndexXml();
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap-core.xml'), sitemapCoreXml, 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapIndexXml, 'utf-8');
  if (fs.existsSync(PUBLIC_DIR)) {
    fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap-core.xml'), sitemapCoreXml, 'utf-8');
    fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapIndexXml, 'utf-8');
  }
  console.log(`[prerender] Wrote sitemap-core.xml (${indexableRoutes.length} URLs) and master sitemapindex sitemap.xml`);

  process.exit(0);
}

main().catch((err) => {
  console.error('[prerender] Fatal error:', err);
  process.exit(1);
});
