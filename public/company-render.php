<?php
/**
 * Trade Heaven — Dedicated Separate SEO Company Storefront SSR Renderer (/company/{slug})
 * Serves indexable HTML, OpenGraph/Twitter tags, Organization + BreadcrumbList + OfferCatalog JSON-LD,
 * canonical URL, 301 legacy slug redirects, and HTTP 404 for unknown slugs.
 */

if (!defined('TH_SEO_LIB_ONLY')) {
    define('TH_SEO_LIB_ONLY', true);
}
if (!defined('TH_INQUIRY_LIBRARY_MODE')) {
    define('TH_INQUIRY_LIBRARY_MODE', true);
}

$sitemapPath = __DIR__ . '/sitemap.php';
if (@is_file($sitemapPath)) {
    @require_once $sitemapPath;
}
$inqPath = __DIR__ . '/inquiry-engine.php';
if (@is_file($inqPath)) {
    @require_once $inqPath;
}

$rawSlug = trim((string)($_GET['slug'] ?? ''));
if ($rawSlug === '' && !empty($_SERVER['REQUEST_URI'])) {
    $uriPath = (string)parse_url((string)$_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (preg_match('#^/(?:company|supplier)/([^/]+)#i', $uriPath, $m)) {
        $rawSlug = urldecode($m[1]);
    }
}
$reqSlug = function_exists('th_seo_slugify') ? th_seo_slugify($rawSlug, '') : strtolower(trim($rawSlug));

$dataset = function_exists('th_seo_load_dataset') ? th_seo_load_dataset() : ['suppliers' => [], 'products' => []];
$suppliers = is_array($dataset['suppliers'] ?? null) ? $dataset['suppliers'] : [];
$products = is_array($dataset['products'] ?? null) ? $dataset['products'] : [];

$matched = null;
foreach ($suppliers as $sup) {
    $supSlug = strtolower((string)($sup['slug'] ?? ''));
    $supId = strtolower((string)($sup['id'] ?? ''));
    if ($reqSlug !== '' && ($supSlug === $reqSlug || $supId === $reqSlug)) {
        $matched = $sup;
        break;
    }
}

if (!$matched && $reqSlug !== '') {
    foreach ($suppliers as $sup) {
        $nameSlug = function_exists('th_seo_slugify') ? th_seo_slugify((string)($sup['name'] ?? ''), '') : '';
        if ($nameSlug === $reqSlug) {
            $matched = $sup;
            break;
        }
    }
}

if (!$matched) {
    http_response_code(404);
    header('X-Robots-Tag: noindex, follow');
    $shellPath = __DIR__ . '/index.html';
    if (@is_file($shellPath)) {
        $html = (string)@file_get_contents($shellPath);
        echo str_replace('<title>', '<meta name="robots" content="noindex, follow"/><title>Supplier Not Found | Trade Heaven<!-- ', $html);
        exit;
    }
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex, follow"><title>Supplier Not Found | Trade Heaven</title></head><body><h1>404 — Supplier Storefront Not Found</h1><p><a href="/suppliers">Browse Verified Suppliers</a></p></body></html>';
    exit;
}

$canonicalSlug = (string)($matched['slug'] ?? $reqSlug);
$canonicalPath = '/company/' . $canonicalSlug;
$canonicalUrl = 'https://tradeheaven.net' . $canonicalPath;

$requestPath = rtrim((string)parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH), '/');
if ($requestPath !== '' && $requestPath !== $canonicalPath) {
    header('Location: ' . $canonicalUrl, true, 301);
    exit;
}

$supId = (string)($matched['id'] ?? '');
$supName = (string)($matched['name'] ?? 'Verified Supplier');
$supCountry = (string)($matched['countryLabel'] ?? 'Global');
$supCity = (string)($matched['city'] ?? '');
$supCategory = (string)($matched['category'] ?? 'B2B Wholesale');
$supDesc = (string)($matched['publicDescription'] ?? $matched['description'] ?? '');

$linkedProducts = [];
foreach ($products as $p) {
    if (strcasecmp((string)($p['supplierId'] ?? ''), $supId) === 0 ||
        strcasecmp((string)($p['supplierName'] ?? ''), $supName) === 0) {
        $linkedProducts[] = $p;
    }
}

if ($supDesc === '' && function_exists('th_seo_build_supplier_overview')) {
    $supDesc = th_seo_build_supplier_overview($matched, $linkedProducts);
}
if ($supDesc === '') {
    $supDesc = "{$supName} is a verified {$supCategory} supplier in {$supCountry} on Trade Heaven. Send direct wholesale RFQs and download official catalogues.";
}

$pdo = function_exists('th_inq_get_pdo') ? th_inq_get_pdo() : null;
$companyAssets = function_exists('th_inq_get_public_assets') ? th_inq_get_public_assets($canonicalSlug, $supId, $pdo) : [];

$pageTitle = function_exists('th_seo_fit_title')
    ? th_seo_fit_title("{$supName} — Verified {$supCategory} Supplier", ' | Trade Heaven', 65)
    : "{$supName} | Trade Heaven";
$metaDesc = mb_substr(trim(strip_tags($supDesc)), 0, 158);
$ogImage = !empty($matched['logo']) ? (string)$matched['logo'] : 'https://tradeheaven.net/android-chrome-512x512.png';

$offerItems = [];
foreach (array_slice($linkedProducts, 0, 12) as $idx => $lp) {
    $offerItems[] = [
        '@type' => 'ListItem',
        'position' => $idx + 1,
        'item' => [
            '@type' => 'Product',
            'name' => (string)($lp['title'] ?? 'Wholesale Commodity'),
            'category' => (string)($lp['category'] ?? $supCategory),
            'url' => 'https://tradeheaven.net/product/' . (string)($lp['slug'] ?? $lp['id'] ?? ''),
        ],
    ];
}

$jsonLd = [
    [
        '@context' => 'https://schema.org',
        '@type' => 'Organization',
        'name' => $supName,
        'url' => $canonicalUrl,
        'description' => $metaDesc,
        'address' => [
            '@type' => 'PostalAddress',
            'addressLocality' => $supCity ?: $supCountry,
            'addressCountry' => $supCountry,
        ],
        'hasOfferCatalog' => [
            '@type' => 'OfferCatalog',
            'name' => "{$supName} Wholesale Catalog",
            'itemListElement' => $offerItems,
        ],
    ],
    [
        '@context' => 'https://schema.org',
        '@type' => 'BreadcrumbList',
        'itemListElement' => [
            ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => 'https://tradeheaven.net/'],
            ['@type' => 'ListItem', 'position' => 2, 'name' => 'Verified Suppliers', 'item' => 'https://tradeheaven.net/suppliers'],
            ['@type' => 'ListItem', 'position' => 3, 'name' => $supName, 'item' => $canonicalUrl],
        ],
    ],
];

$ssrPayload = [
    'routeType' => 'company',
    'view' => 'VENDOR_PROFILE',
    'companyId' => $supId,
    'slug' => $canonicalSlug,
    'company' => $matched,
    'productsCount' => count($linkedProducts),
];

$esc = static fn(string $v): string => htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

$ssrCriticalCss = '<style id="th-ssr-critical">'
    . '.th-ssr-shell{min-height:100vh;background:#F8FAFC;color:#0F172A;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}'
    . '.th-ssr-in{max-width:1280px;margin:0 auto;padding:0 16px}'
    . '.th-ssr-hdr{position:sticky;top:0;z-index:20;background:#FFFFFF;border-bottom:1px solid #E2E8F0;box-shadow:0 1px 2px rgba(15,41,77,.04)}'
    . '.th-ssr-hdr-r{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px;flex-wrap:wrap;padding:8px 0}'
    . '.th-ssr-br{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:#0F294D}'
    . '.th-ssr-mk{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;background:#0F294D;color:#FFFFFF;font-weight:800;font-size:14px;letter-spacing:.03em;border-bottom:2px solid #EA580C}'
    . '.th-ssr-nm{display:block;font-size:15px;font-weight:800;letter-spacing:.02em;color:#0F294D;line-height:1.1}'
    . '.th-ssr-sb{display:block;font-size:11px;color:#64748B;font-weight:600}'
    . '.th-ssr-nav{display:flex;align-items:center;flex-wrap:wrap;gap:6px 14px}'
    . '.th-ssr-nav a{font-size:13px;font-weight:600;color:#334155;text-decoration:none}'
    . '.th-ssr-nav a.th-ssr-cta{background:#EA580C;color:#FFFFFF;padding:8px 14px;border-radius:8px;font-weight:700}'
    . '.th-ssr-shell main{padding:20px 0 36px}'
    . '.th-ssr-bc{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:9px 14px;margin:0 0 16px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;font-size:13px;color:#475569}'
    . '.th-ssr-bc a{color:#0F294D;text-decoration:none;font-weight:600}'
    . '.th-ssr-banner{background:#0F294D;color:#FFFFFF;padding:24px;border-radius:16px;margin-bottom:20px;border-bottom:3px solid #EA580C}'
    . '.th-ssr-banner h1{margin:0 0 8px 0;font-size:26px;line-height:1.25;font-weight:800}'
    . '.th-ssr-banner p{margin:0;color:#CBD5E1;font-size:14px}'
    . '.th-ssr-card-box{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;padding:20px;margin-bottom:20px}'
    . '.th-ssr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-top:12px}'
    . '.th-ssr-card{display:flex;flex-direction:column;gap:4px;padding:14px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;text-decoration:none;color:#0F294D;font-size:14px;font-weight:700}'
    . '.th-ssr-card:hover{border-color:#0F294D}'
    . '</style>';

$headInjection = "\n"
    . '<title>' . $esc($pageTitle) . "</title>\n"
    . '<meta name="description" content="' . $esc($metaDesc) . '" />' . "\n"
    . '<meta name="robots" content="index, follow, max-image-preview:large" />' . "\n"
    . '<link rel="canonical" href="' . $esc($canonicalUrl) . '" />' . "\n"
    . '<meta property="og:type" content="profile" />' . "\n"
    . '<meta property="og:title" content="' . $esc($pageTitle) . '" />' . "\n"
    . '<meta property="og:description" content="' . $esc($metaDesc) . '" />' . "\n"
    . '<meta property="og:url" content="' . $esc($canonicalUrl) . '" />' . "\n"
    . '<meta property="og:image" content="' . $esc($ogImage) . '" />' . "\n"
    . '<meta name="twitter:card" content="summary_large_image" />' . "\n"
    . '<meta name="twitter:title" content="' . $esc($pageTitle) . '" />' . "\n"
    . '<meta name="twitter:description" content="' . $esc($metaDesc) . '" />' . "\n"
    . '<script type="application/ld+json">' . json_encode($jsonLd, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . '</script>' . "\n"
    . '<script>window.__TH_SSR_ROUTE__=' . json_encode($ssrPayload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . ';'
    . 'window.__TH_SSR_COMPANY_ASSETS__=' . json_encode($companyAssets, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . ';</script>' . "\n";

$ssrBody = '<div id="root"><div class="th-ssr-shell">'
    . '<header class="th-ssr-hdr"><div class="th-ssr-in th-ssr-hdr-r">'
    . '<a href="/" class="th-ssr-br"><span class="th-ssr-mk">TH</span><span><span class="th-ssr-nm">TRADE HEAVEN</span><span class="th-ssr-sb">Global B2B Wholesale</span></span></a>'
    . '<nav class="th-ssr-nav" aria-label="Primary Navigation">'
    . '<a href="/shop">Products</a><a href="/suppliers">Suppliers</a><a href="/rfq">Buyer RFQs</a>'
    . '<a href="/?view=POST_BUY_REQUIREMENT" class="th-ssr-cta">Post Free RFQ</a>'
    . '</nav></div></header>'
    . '<div class="th-ssr-in"><main>'
    . '<nav aria-label="Breadcrumb" class="th-ssr-bc"><a href="/">Home</a><span>&rsaquo;</span><a href="/suppliers">Verified Suppliers</a><span>&rsaquo;</span><span>' . $esc($supName) . '</span></nav>'
    . '<section class="th-ssr-banner">'
    . '<h1>' . $esc($supName) . '</h1>'
    . '<p>' . $esc(trim(($supCity ? $supCity . ', ' : '') . $supCountry)) . ' &middot; ' . $esc($supCategory) . '</p>'
    . '</section>'
    . '<section class="th-ssr-card-box"><p style="margin:0;color:#334155">' . $esc($supDesc) . '</p></section>';

if (!empty($linkedProducts)) {
    $ssrBody .= '<section class="th-ssr-card-box"><h2 style="margin:0;font-size:18px;font-weight:700">Verified Wholesale Supply Catalog (' . count($linkedProducts) . ')</h2><div class="th-ssr-grid">';
    foreach (array_slice($linkedProducts, 0, 20) as $lp) {
        $pUrl = '/product/' . $esc((string)($lp['slug'] ?? $lp['id'] ?? ''));
        $ssrBody .= '<a class="th-ssr-card" href="' . $pUrl . '">' . $esc((string)($lp['title'] ?? 'Product')) . '</a>';
    }
    $ssrBody .= '</div></section>';
}
$ssrBody .= '</main></div></div></div>';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');

$indexFile = __DIR__ . '/index.html';
if (@is_file($indexFile)) {
    $html = (string)@file_get_contents($indexFile);
    $html = (string)preg_replace('/<title>.*?<\/title>/is', '', $html, 1);
    $html = (string)preg_replace('/<meta\s+name=["\']description["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<link\s+rel=["\']canonical["\'][^>]*>/i', '', $html);

    $extractedAssetLinks = '';
    if (preg_match_all('/<link\b[^>]*>/i', $html, $allLinkTags)) {
        $matchedCssLinks = [];
        foreach ($allLinkTags[0] as $linkTag) {
            if (
                preg_match('/\brel\s*=\s*["\']stylesheet["\']/i', $linkTag)
                && preg_match('/\bhref\s*=\s*["\'][^"\']*assets\/[^"\']+\.css[^"\']*["\']/i', $linkTag)
            ) {
                $matchedCssLinks[] = $linkTag;
                $html = str_replace($linkTag, '', $html);
            }
        }
        if (!empty($matchedCssLinks)) {
            $extractedAssetLinks = implode("\n  ", array_unique($matchedCssLinks));
        }
    }

    $stylesFirstBlock = "\n  " . ($extractedAssetLinks !== '' ? $extractedAssetLinks . "\n  " : '') . $ssrCriticalCss . "\n";
    if (preg_match('/<script\b/i', $html)) {
        $html = (string)preg_replace('/<script\b/i', $stylesFirstBlock . '<script', $html, 1);
    } else {
        $html = str_replace('</head>', $stylesFirstBlock . '</head>', $html);
    }

    $html = str_replace('</head>', $headInjection . '</head>', $html);
    $html = (string)preg_replace('/<div\s+id=["\']root["\'][^>]*>[\s\S]*(?=<\/body>)/i', $ssrBody . "\n", $html, 1);
    echo $html;
    exit;
}

echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' . $ssrCriticalCss . $headInjection . '</head><body>' . $ssrBody . '</body></html>';
