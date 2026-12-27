<?php
/**
 * Trade Heaven — Native PHP 8+ Dynamic SSR SEO Router
 * Runs natively on BigRock Apache + PHP 8+ + MySQL (zero Node.js required in production).
 *
 * - Reads compiled index.html asset tags (<script>/<link>) so real browsers hydrate seamlessly.
 * - Injects route-specific <title>, <meta name="description">, parameter-free canonical,
 *   OpenGraph/Twitter tags, valid JSON-LD, and rich semantic SSR HTML (>250 words).
 * - Handles legacy query-parameter and redirect-registry 301 redirects in a single hop.
 * - Strict buyer PII redaction and internal admin account exclusion.
 * - Returns TRUE HTTP 404 (noindex, follow) for unknown/non-existent paths.
 */

if (!defined('TH_SEO_LIB_ONLY')) {
    define('TH_SEO_LIB_ONLY', true);
}
require_once __DIR__ . '/sitemap.php';

function th_html_esc(string $s): string {
    return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

function th_trunc(string $s, int $max = 158): string {
    $clean = trim((string)preg_replace('/\s+/', ' ', strip_tags($s)));
    if (function_exists('mb_strlen') && mb_strlen($clean) <= $max) return $clean;
    if (!function_exists('mb_strlen') && strlen($clean) <= $max) return $clean;
    $cut = function_exists('mb_substr') ? mb_substr($clean, 0, $max - 1) : substr($clean, 0, $max - 1);
    $sp = function_exists('mb_strrpos') ? mb_strrpos($cut, ' ') : strrpos($cut, ' ');
    if ($sp !== false && $sp > 20) {
        $cut = function_exists('mb_substr') ? mb_substr($cut, 0, $sp) : substr($cut, 0, $sp);
    }
    return rtrim($cut, " ,;:-") . '…';
}

function th_redirect_301(string $relativePath): void {
    $clean = '/' . ltrim($relativePath, '/');
    if ($clean !== '/') $clean = rtrim($clean, '/');
    header('Location: ' . TH_CANONICAL_ORIGIN . $clean, true, 301);
    exit();
}

function th_render_links_list(string $heading, array $items): string {
    if (empty($items)) return '';
    $lis = [];
    foreach ($items as $it) {
        $href = (string)($it['href'] ?? '');
        $label = (string)($it['label'] ?? '');
        $meta = (string)($it['meta'] ?? '');
        if ($href === '' || $label === '') continue;
        $lis[] = '<li><a href="' . th_html_esc($href) . '">' . th_html_esc($label) . '</a>' . ($meta !== '' ? ' — ' . th_html_esc($meta) : '') . '</li>';
    }
    if (empty($lis)) return '';
    return '<section><h2>' . th_html_esc($heading) . '</h2><ul>' . implode("\n", $lis) . '</ul></section>';
}

function th_render_page(array $opts): void {
    $status = (int)($opts['status'] ?? 200);
    $title = (string)($opts['title'] ?? 'Trade Heaven — Global B2B Wholesale Marketplace');
    $desc = th_trunc((string)($opts['description'] ?? 'Source verified wholesale suppliers, bulk commodities, and active global buyer RFQs on Trade Heaven.'), 160);
    $canonical = (string)($opts['canonical'] ?? (TH_CANONICAL_ORIGIN . '/'));
    $robots = (string)($opts['robots'] ?? 'index, follow');
    $ogType = (string)($opts['ogType'] ?? 'website');
    $ogImage = (string)($opts['ogImage'] ?? (TH_CANONICAL_ORIGIN . '/og-image.png'));
    $unavailableAfter = (string)($opts['unavailableAfter'] ?? '');
    $jsonLd = $opts['jsonLd'] ?? null;
    $bodyHtml = (string)($opts['bodyHtml'] ?? '');

    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('X-Robots-Tag: ' . $robots);
    if ($status === 404) {
        header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
    } else {
        header('Cache-Control: public, max-age=300, s-maxage=900');
    }

    $indexFile = __DIR__ . '/index.html';
    $html = is_file($indexFile)
        ? (string)@file_get_contents($indexFile)
        : '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>';

    // Strip conflicting static SEO tags before injecting authoritative route-specific tags
    $html = (string)preg_replace('/<title[^>]*>.*?<\/title>/is', '', $html);
    $html = (string)preg_replace('/<link[^>]+rel=["\']canonical["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<meta[^>]+name=["\'](?:description|robots|googlebot)["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<meta[^>]+property=["\']og:(?:title|description|url|image|type)["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<meta[^>]+name=["\']twitter:(?:card|title|description|image)["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<script[^>]+id=["\']th-[a-z-]+jsonld["\'][^>]*>.*?<\/script>/is', '', $html);

    $headTags = "\n"
        . '  <title>' . th_html_esc($title) . '</title>' . "\n"
        . '  <meta name="description" content="' . th_html_esc($desc) . '" />' . "\n"
        . '  <meta name="robots" content="' . th_html_esc($robots) . '" />' . "\n";
    if ($unavailableAfter !== '') {
        $headTags .= '  <meta name="googlebot" content="unavailable_after: ' . th_html_esc($unavailableAfter) . '" />' . "\n";
    }
    if ($status !== 404) {
        $headTags .= '  <link rel="canonical" href="' . th_html_esc($canonical) . '" />' . "\n";
    }
    $headTags .= '  <meta property="og:site_name" content="Trade Heaven" />' . "\n"
        . '  <meta property="og:type" content="' . th_html_esc($ogType) . '" />' . "\n"
        . '  <meta property="og:title" content="' . th_html_esc($title) . '" />' . "\n"
        . '  <meta property="og:description" content="' . th_html_esc($desc) . '" />' . "\n"
        . '  <meta property="og:url" content="' . th_html_esc($canonical) . '" />' . "\n"
        . '  <meta property="og:image" content="' . th_html_esc($ogImage) . '" />' . "\n"
        . '  <meta name="twitter:card" content="summary_large_image" />' . "\n"
        . '  <meta name="twitter:title" content="' . th_html_esc($title) . '" />' . "\n"
        . '  <meta name="twitter:description" content="' . th_html_esc($desc) . '" />' . "\n"
        . '  <meta name="twitter:image" content="' . th_html_esc($ogImage) . '" />' . "\n";

    if ($jsonLd !== null) {
        $jsonStr = json_encode(
            $jsonLd,
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
        );
        if (is_string($jsonStr) && $jsonStr !== '') {
            $headTags .= '  <script type="application/ld+json" id="th-ssr-jsonld">' . $jsonStr . '</script>' . "\n";
        }
    }

    if (stripos($html, '</head>') !== false) {
        $html = (string)preg_replace('/<\/head>/i', $headTags . '</head>', $html, 1);
    } else {
        $html = $headTags . $html;
    }

    if ($bodyHtml !== '') {
        $ssrWrap = '<div id="root"><div class="th-ssr-content" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,-apple-system,sans-serif;line-height:1.65;color:#0f172a">' . $bodyHtml . '</div></div>';
        if (preg_match('/<div\s+id=["\']root["\'][^>]*><\/div>/i', $html)) {
            $html = (string)preg_replace('/<div\s+id=["\']root["\'][^>]*><\/div>/i', $ssrWrap, $html, 1);
        } elseif (stripos($html, '</body>') !== false) {
            $html = (string)preg_replace('/<\/body>/i', '<noscript>' . $bodyHtml . '</noscript></body>', $html, 1);
        }
    }

    echo $html;
    exit();
}

function th_org_schema(): array {
    return [
        '@type' => 'Organization',
        '@id' => TH_CANONICAL_ORIGIN . '/#organization',
        'name' => 'Trade Heaven',
        'alternateName' => ['TradeHeaven', 'Trade Heaven B2B', 'tradeheaven.net'],
        'url' => TH_CANONICAL_ORIGIN . '/',
        'logo' => TH_CANONICAL_ORIGIN . '/logo.png',
        'sameAs' => [
            'https://www.linkedin.com/in/trade-heaven-957bb633a/',
            'https://www.youtube.com/@tradeheaven-ce1eo',
            'https://www.instagram.com/tradeheavenb2b/',
            'https://www.facebook.com/profile.php?id=61569916454663',
            'https://twitter.com/tradeheaven',
        ],
    ];
}

function th_breadcrumbs(array $crumbs): array {
    $items = [];
    $pos = 1;
    foreach ($crumbs as $c) {
        $items[] = [
            '@type' => 'ListItem',
            'position' => $pos++,
            'name' => (string)$c['name'],
            'item' => TH_CANONICAL_ORIGIN . $c['path'],
        ];
    }
    return ['@type' => 'BreadcrumbList', 'itemListElement' => $items];
}

// -----------------------------------------------------------------------------
// Request Parsing & Single-Hop Legacy Redirects
// -----------------------------------------------------------------------------
$ds = th_seo_load_dataset();
$rawUri = (string)($_SERVER['REQUEST_URI'] ?? '/');
$rawPath = (string)(parse_url($rawUri, PHP_URL_PATH) ?: '/');
$path = '/' . ltrim(rawurldecode($rawPath), '/');
if ($path !== '/') {
    $path = rtrim($path, '/');
}
$lowerPath = strtolower($path);

// Check redirect registry (single-hop)
if (isset($ds['redirects'][$lowerPath])) {
    th_redirect_301($ds['redirects'][$lowerPath]);
}

// Legacy WordPress / plural path redirects
if ($lowerPath === '/index.html') {
    th_redirect_301('/');
}
if (preg_match('#^/product-category/(.+)$#i', $path, $m)) {
    th_redirect_301('/category/' . th_seo_slugify($m[1]));
}
if (preg_match('#^/products/([a-z0-9-]+)$#i', $path, $m)) {
    th_redirect_301('/product/' . strtolower($m[1]));
}

// Legacy query-parameter redirects (when hit on root / or /shop)
$qView = strtoupper(trim((string)($_GET['view'] ?? '')));
$qProd = trim((string)($_GET['product'] ?? ($_GET['productId'] ?? '')));
$qRfq = trim((string)($_GET['rfq'] ?? ($_GET['rfqId'] ?? ($_GET['lead'] ?? ''))));
$qSup = trim((string)($_GET['supplier'] ?? ($_GET['supplierId'] ?? ($_GET['company'] ?? ($_GET['vendor'] ?? '')))));
$qCat = trim((string)($_GET['category'] ?? ''));
$isPaymentAction = (strtolower((string)($_GET['action'] ?? '')) === 'renew-membership' || ((string)($_GET['pay_zac'] ?? '') === '1'));

if (!$isPaymentAction && ($lowerPath === '/' || $lowerPath === '/shop')) {
    if ($qSup !== '') {
        $supKey = strtolower($qSup);
        if (isset($ds['supById'][$supKey])) {
            th_redirect_301($ds['suppliers'][$ds['supById'][$supKey]]['canonicalPath']);
        }
        $supSlugTry = th_seo_slugify($qSup);
        if (isset($ds['supBySlug'][$supSlugTry])) {
            th_redirect_301($ds['suppliers'][$ds['supBySlug'][$supSlugTry]]['canonicalPath']);
        }
        th_redirect_301('/suppliers');
    }
    if ($qProd !== '') {
        $pk = strtolower($qProd);
        if (isset($ds['prodById'][$pk])) {
            th_redirect_301($ds['products'][$ds['prodById'][$pk]]['canonicalPath']);
        }
        if (isset($ds['prodById']['prod-db-' . $pk])) {
            th_redirect_301($ds['products'][$ds['prodById']['prod-db-' . $pk]]['canonicalPath']);
        }
        $ps = th_seo_slugify($qProd);
        if (isset($ds['prodBySlug'][$ps])) {
            th_redirect_301($ds['products'][$ds['prodBySlug'][$ps]]['canonicalPath']);
        }
        th_redirect_301('/shop');
    }
    if ($qRfq !== '') {
        $rk = strtolower($qRfq);
        if (isset($ds['rfqById'][$rk])) {
            th_redirect_301($ds['rfqs'][$ds['rfqById'][$rk]]['canonicalPath']);
        }
        $rs = th_seo_slugify($qRfq);
        if (isset($ds['rfqBySlug'][$rs])) {
            th_redirect_301($ds['rfqs'][$ds['rfqBySlug'][$rs]]['canonicalPath']);
        }
        th_redirect_301('/rfq');
    }
    if ($qCat !== '') {
        th_redirect_301('/category/' . th_seo_slugify($qCat));
    }
    if ($lowerPath === '/' && $qView !== '') {
        $viewMap = [
            'PRODUCT_DIRECTORY' => '/shop',
            'SUPPLIERS_DIRECTORY' => '/suppliers',
            'BUY_LEADS' => '/rfq',
            'RFQ_HUB' => '/rfq',
            'ABOUT_US' => '/about-us',
            'TRADE_ASSURANCE_PROGRAM' => '/trade-assurance',
            'VERIFICATION_STANDARDS' => '/verification-standards',
            'CORRIDORS' => '/corridors',
            'SEO_BLOG' => '/blog',
        ];
        if (isset($viewMap[$qView])) {
            th_redirect_301($viewMap[$qView]);
        }
    }
}

$topCats = array_slice(array_values($ds['categories']), 0, 12);
$catLinkItems = array_map(function($c) {
    return ['href' => $c['canonicalPath'], 'label' => $c['name'], 'meta' => $c['productCount'] . ' listings'];
}, $topCats);

// -----------------------------------------------------------------------------
// Route 1: Homepage (/) — parameter-free canonical even on ?lang=, ?utm_*, etc.
// -----------------------------------------------------------------------------
if ($lowerPath === '/') {
    $featuredProducts = array_slice($ds['products'], 0, 12);
    $featuredSuppliers = array_slice(array_values(array_filter($ds['suppliers'], function($s) { return $s['indexable']; })), 0, 10);
    $featuredRfqs = array_slice(array_values(array_filter($ds['rfqs'], function($r) { return $r['indexable'] && !$r['isExpired']; })), 0, 8);
    $body = '<main>'
        . '<h1>Trade Heaven — Global B2B Wholesale Marketplace &amp; Verified Export Portal</h1>'
        . '<p>Trade Heaven connects commercial importers, distributors, and verified international suppliers across refined fuels, aviation turbine fuel, ICUMSA 45 sugar, agricultural commodities, industrial metals, machinery, and wholesale goods. Compare export specifications, review supplier catalogs, and submit direct Request for Quotation (RFQ) inquiries across global trade corridors.</p>'
        . '<nav aria-label="Primary Marketplace Links"><p>'
        . '<a href="/shop">Wholesale Product Catalog</a> | '
        . '<a href="/suppliers">Verified Suppliers Directory</a> | '
        . '<a href="/rfq">Live Buyer RFQs</a> | '
        . '<a href="' . TH_EN590_HUB_PATH . '">EN590, Jet Fuel A1 &amp; ICUMSA 45 Sugar Hub</a> | '
        . '<a href="/blog">Trade Compliance Blog</a> | '
        . '<a href="/about-us">About Trade Heaven</a> | '
        . '<a href="/contact">Contact</a>'
        . '</p></nav>'
        . th_render_links_list('Major Wholesale Categories', $catLinkItems)
        . th_render_links_list('Verified Export Suppliers', array_map(function($s) {
            return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['countryLabel']];
        }, $featuredSuppliers))
        . th_render_links_list('Featured Wholesale Products', array_map(function($p) {
            return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['category']];
        }, $featuredProducts))
        . th_render_links_list('Open Buyer RFQs', array_map(function($r) {
            return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
        }, $featuredRfqs))
        . '</main>';

    th_render_page([
        'status' => 200,
        'title' => 'Trade Heaven — Global B2B Wholesale Marketplace & Verified Suppliers',
        'description' => 'Connect with verified global wholesale suppliers, bulk commodity exporters, and active B2B buyer RFQs on Trade Heaven. Source EN590, Jet Fuel A1, ICUMSA 45 sugar, agri-food, and industrial goods.',
        'canonical' => TH_CANONICAL_ORIGIN . '/',
        'jsonLd' => [
            '@context' => 'https://schema.org',
            '@graph' => [
                th_org_schema(),
                [
                    '@type' => 'WebSite',
                    '@id' => TH_CANONICAL_ORIGIN . '/#website',
                    'url' => TH_CANONICAL_ORIGIN . '/',
                    'name' => 'Trade Heaven',
                    'potentialAction' => [
                        '@type' => 'SearchAction',
                        'target' => TH_CANONICAL_ORIGIN . '/shop?q={search_term_string}',
                        'query-input' => 'required name=search_term_string',
                    ],
                ],
            ],
        ],
        'bodyHtml' => $body,
    ]);
}

// -----------------------------------------------------------------------------
// Route 2: Dedicated EN590 / Jet Fuel A1 / ICUMSA 45 Sugar Hub (600+ words)
// -----------------------------------------------------------------------------
if ($lowerPath === TH_EN590_HUB_PATH) {
    $matchRegex = '/en\s*590|diesel|10\s*ppm|jet\s*(?:fuel\s*)?a-?1|aviation\s*(?:turbine\s*)?fuel|icumsa|sugar|petroleum|fuel/i';
    $matchedProds = array_values(array_filter($ds['products'], function($p) use ($matchRegex) {
        return (bool)preg_match($matchRegex, $p['name'] . ' ' . $p['category'] . ' ' . $p['description']);
    }));
    $matchedRfqs = array_values(array_filter($ds['rfqs'], function($r) use ($matchRegex) {
        return !$r['isExpired'] && (bool)preg_match($matchRegex, $r['title'] . ' ' . $r['category'] . ' ' . $r['description']);
    }));
    $hubProds = array_slice($matchedProds, 0, 16);
    $hubRfqs = array_slice($matchedRfqs, 0, 12);
    $listItems = [];
    $pos = 1;
    foreach ($hubProds as $hp) {
        $listItems[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $hp['name'], 'url' => TH_CANONICAL_ORIGIN . $hp['canonicalPath']];
    }

    $body = '<main>'
        . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; EN590 Diesel 10ppm, Jet Fuel A1 &amp; ICUMSA 45 Sugar</nav>'
        . '<h1>EN590 Diesel 10ppm, Jet Fuel A1 &amp; ICUMSA 45 Sugar — Global Wholesale Sourcing Hub</h1>'
        . '<p>Trade Heaven operates a dedicated commercial procurement desk connecting verified commodity sellers, tank-storage mandate holders, refineries, and agricultural sugar exporters with qualified institutional buyers worldwide. This hub consolidates active wholesale listings, technical benchmark specifications, inspection standards, and open buyer Request for Quotation (RFQ) tenders for ultra-low sulfur EN590 10ppm automotive diesel, Jet Fuel A1 aviation turbine fuel, and Brazilian-origin ICUMSA 45 refined white cane sugar.</p>'
        . '<section><h2>Technical Benchmark Specifications</h2>'
        . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
        . '<thead><tr><th>Commodity</th><th>Standard / Grade</th><th>Typical Key Parameters</th><th>Common Delivery Terms</th><th>Inspection Protocol</th></tr></thead>'
        . '<tbody>'
        . '<tr><td><strong>EN590 Diesel 10ppm</strong></td><td>EN 590 Ultra-Low Sulfur Diesel</td><td>Sulfur max 10 mg/kg, Cetane min 51, Density @15°C 0.820–0.845 kg/L, Flash Point &gt;55°C</td><td>FOB Rotterdam / Houston / Fujairah, CIF ASWP, TTT / TTO</td><td>SGS / Intertek / Saybolt Dip Test</td></tr>'
        . '<tr><td><strong>Jet Fuel A1</strong></td><td>DEF STAN 91-091 / ASTM D1655</td><td>Flash Point min 38°C, Freeze Point max -47°C, Sulfur max 0.30%, Density 0.775–0.840 kg/L</td><td>FOB Tank-to-Vessel, CIF Major Airports/Ports</td><td>SGS / Intertek Q&amp;Q Certificate</td></tr>'
        . '<tr><td><strong>ICUMSA 45 Sugar</strong></td><td>Refined White Cane Sugar</td><td>Polarization min 99.80°, Color max 45 RBU, Moisture max 0.04%, Ash max 0.04%, Solubility 100%</td><td>CIF / CFR Containerized or Bulk Vessel (50kg PP bags)</td><td>SGS / Bureau Veritas Weight &amp; Quality</td></tr>'
        . '</tbody></table></section>'
        . '<section><h2>How Institutional Procurement Works on Trade Heaven</h2>'
        . '<p>High-volume petroleum and soft commodity transactions require disciplined verification, transparent documentary procedures, and strict counterparty screening before funds or product move. Every buyer submitting an inquiry through Trade Heaven is guided through clear specification confirmation covering product grade, monthly contract volume versus spot trial liftings, target discharge port, preferred Incoterms (FOB, CIF, CFR, or tank-takeover procedures), and bankable payment instruments such as irrevocable documentary letters of credit (DLC) or SBLC issued by recognized financial institutions.</p>'
        . '<p>For EN590 10ppm diesel and Jet Fuel A1 cargoes, standard international transaction workflows verify refinery origin documentation, product availability reports, and independent SGS or Intertek quality and quantity certificates prior to final settlement. For ICUMSA 45 refined sugar shipments, standard procedures confirm Brazilian mill or export-house origin, polarization and ICUMSA color lab reports, phytosanitary clearance, bill of lading accuracy, and marine cargo insurance under CIF terms.</p>'
        . '<p>Using a structured B2B marketplace helps procurement managers compare current market specifications across suppliers in the United States, Europe, the Middle East, Brazil, Asia, and Africa while keeping initial buyer contact details protected until direct commercial engagement begins. Buyers seeking spot trial lots or 12-month revolving supply contracts can browse the active listings below or submit an anonymous RFQ specifying exact volume, destination port, and delivery schedule.</p>'
        . '<p><a href="/rfq"><strong>Request a Wholesale Quote (Post an RFQ)</strong></a> | <a href="/shop">Browse Full Product Catalog</a> | <a href="/suppliers">View Verified Suppliers</a> | <a href="/trade-assurance">Trade Assurance Overview</a></p>'
        . '</section>'
        . th_render_links_list('Matching Commodity Listings on Trade Heaven', array_map(function($p) {
            return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel'] . ' • ' . $p['category']];
        }, $hubProds))
        . th_render_links_list('Active Commodity Buyer RFQs', array_map(function($r) {
            return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => trim($r['quantity'] . ' ' . $r['unit']) . ' • ' . $r['countryLabel']];
        }, $hubRfqs))
        . '<section><h2>Frequently Asked Questions</h2>'
        . '<h3>What is the typical minimum order quantity for EN590 10ppm and Jet Fuel A1?</h3>'
        . '<p>Spot and trial transactions commonly start from 25,000 to 100,000 metric tons for EN590 10ppm diesel and 500,000 to 2,000,000 barrels for Jet Fuel A1, while tank-to-tank liftings vary by terminal allocation.</p>'
        . '<h3>What packaging options are available for ICUMSA 45 sugar exports?</h3>'
        . '<p>ICUMSA 45 refined sugar is generally supplied in 50 kg polypropylene bags with polyethylene inner liners for containerized shipments (25–27 MT per 20ft container) or breakbulk vessel loads starting at 12,500 MT.</p>'
        . '<h3>How do buyers request verified quotes safely?</h3>'
        . '<p>Submit your specifications on the <a href="/rfq">Trade Heaven RFQ Board</a>. Buyer emails, phone numbers, and personal contact details are redacted on public pages and shared only during authorized negotiation steps.</p>'
        . '</section>'
        . '</main>';

    th_render_page([
        'status' => 200,
        'title' => 'EN590 Diesel 10ppm, Jet Fuel A1 & ICUMSA 45 Sugar Suppliers | Trade Heaven',
        'description' => 'Source wholesale EN590 Diesel 10ppm, Jet Fuel A1 aviation turbine fuel, and ICUMSA 45 refined cane sugar with verified specs, SGS inspection procedures, and active RFQs on Trade Heaven.',
        'canonical' => TH_CANONICAL_ORIGIN . TH_EN590_HUB_PATH,
        'jsonLd' => [
            '@context' => 'https://schema.org',
            '@graph' => [
                [
                    '@type' => 'CollectionPage',
                    'name' => 'EN590 Diesel 10ppm, Jet Fuel A1 & ICUMSA 45 Sugar Hub',
                    'url' => TH_CANONICAL_ORIGIN . TH_EN590_HUB_PATH,
                    'description' => 'Wholesale B2B commodity hub for EN590 10ppm diesel, Jet Fuel A1, and ICUMSA 45 sugar.',
                ],
                [
                    '@type' => 'ItemList',
                    'numberOfItems' => count($listItems),
                    'itemListElement' => $listItems,
                ],
                th_breadcrumbs([
                    ['name' => 'Home', 'path' => '/'],
                    ['name' => 'Wholesale Catalog', 'path' => '/shop'],
                    ['name' => 'EN590, Jet Fuel A1 & ICUMSA 45 Sugar', 'path' => TH_EN590_HUB_PATH],
                ]),
            ],
        ],
        'bodyHtml' => $body,
    ]);
}

// -----------------------------------------------------------------------------
// Route 3: Company Profile (/company/{slug})
// -----------------------------------------------------------------------------
if (preg_match('#^/company/([a-z0-9][a-z0-9-]*)$#i', $lowerPath, $m)) {
    $reqSlug = strtolower($m[1]);
    $sup = null;
    if (isset($ds['supBySlug'][$reqSlug])) {
        $sup = $ds['suppliers'][$ds['supBySlug'][$reqSlug]];
    } elseif (isset($ds['supById'][$reqSlug])) {
        th_redirect_301($ds['suppliers'][$ds['supById'][$reqSlug]]['canonicalPath']);
    }
    if ($sup) {
        $prods = array_slice($sup['linkedProducts'], 0, 20);
        $countryLink = ($sup['countrySlug'] !== '' && $sup['countrySlug'] !== 'global')
            ? '/suppliers/' . th_seo_slugify($sup['category'] ?: 'wholesale') . '/' . $sup['countrySlug']
            : '/suppliers';
        $canonical = TH_CANONICAL_ORIGIN . $sup['canonicalPath'];
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/suppliers">Suppliers</a> &raquo; ' . th_html_esc($sup['name']) . '</nav>'
            . '<h1>' . th_html_esc($sup['name']) . ' — Verified Supplier in ' . th_html_esc($sup['countryLabel']) . '</h1>'
            . '<p>' . th_html_esc($sup['publicDescription']) . '</p>'
            . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
            . '<tr><th>Company Name</th><td>' . th_html_esc($sup['name']) . '</td></tr>'
            . '<tr><th>Country / Origin</th><td>' . th_html_esc($sup['countryLabel']) . '</td></tr>'
            . ($sup['city'] !== '' ? '<tr><th>City / Region</th><td>' . th_html_esc($sup['city']) . '</td></tr>' : '')
            . '<tr><th>Primary Category</th><td>' . th_html_esc($sup['category']) . '</td></tr>'
            . '<tr><th>Published Products</th><td>' . count($sup['linkedProducts']) . '</td></tr>'
            . '</table>'
            . th_render_links_list('Catalog Products from ' . $sup['name'], array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['category']];
            }, $prods))
            . '<section><h2>Explore Related Directories</h2><p>'
            . '<a href="' . th_html_esc($countryLink) . '">More ' . th_html_esc($sup['category']) . ' suppliers in ' . th_html_esc($sup['countryLabel']) . '</a> | '
            . '<a href="/category/' . th_html_esc(th_seo_slugify($sup['category'])) . '">' . th_html_esc($sup['category']) . ' Marketplace</a> | '
            . '<a href="/rfq">Post a Buyer RFQ</a> | '
            . '<a href="/suppliers">All Verified Suppliers</a>'
            . '</p></section></main>';

        $org = [
            '@type' => 'Organization',
            '@id' => $canonical . '#organization',
            'name' => $sup['name'],
            'url' => $canonical,
            'description' => th_trunc($sup['publicDescription'], 320),
            'address' => array_filter([
                '@type' => 'PostalAddress',
                'addressCountry' => $sup['countryLabel'],
                'addressLocality' => $sup['city'] !== '' ? $sup['city'] : null,
            ]),
        ];
        if ($sup['logo'] !== '') $org['logo'] = $sup['logo'];

        th_render_page([
            'status' => 200,
            'title' => th_trunc($sup['name'], 42) . ' — Supplier in ' . $sup['countryLabel'] . ' | Trade Heaven',
            'description' => th_trunc($sup['publicDescription'], 160),
            'canonical' => $canonical,
            'robots' => $sup['indexable'] ? 'index, follow' : 'noindex, follow',
            'ogImage' => $sup['logo'] !== '' ? $sup['logo'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    $org,
                    th_breadcrumbs([
                        ['name' => 'Home', 'path' => '/'],
                        ['name' => 'Suppliers', 'path' => '/suppliers'],
                        ['name' => $sup['name'], 'path' => $sup['canonicalPath']],
                    ]),
                ],
            ],
            'bodyHtml' => $body,
        ]);
    }
}

// -----------------------------------------------------------------------------
// Route 4: Product Detail (/product/{slug})
// -----------------------------------------------------------------------------
if (preg_match('#^/product/([a-z0-9][a-z0-9-]*)$#i', $lowerPath, $m)) {
    $reqSlug = strtolower($m[1]);
    $prod = null;
    if (isset($ds['prodBySlug'][$reqSlug])) {
        $prod = $ds['products'][$ds['prodBySlug'][$reqSlug]];
    } elseif (isset($ds['prodById'][$reqSlug])) {
        th_redirect_301($ds['products'][$ds['prodById'][$reqSlug]]['canonicalPath']);
    }
    if ($prod) {
        $canonical = TH_CANONICAL_ORIGIN . $prod['canonicalPath'];
        $related = array_slice(array_values(array_filter($ds['products'], function($p) use ($prod) {
            return $p['categorySlug'] === $prod['categorySlug'] && $p['slug'] !== $prod['slug'];
        })), 0, 10);
        $summary = $prod['description'] !== ''
            ? $prod['description']
            : ('Wholesale ' . $prod['name'] . ' sourced from ' . $prod['originLabel'] . ' in the ' . $prod['category'] . ' sector via Trade Heaven. Buyers can review specifications, confirm minimum order quantities, and request direct commercial quotes.');
        $supHtml = $prod['supplierSlug'] !== ''
            ? '<a href="/company/' . th_html_esc($prod['supplierSlug']) . '">' . th_html_esc($prod['supplierName']) . '</a>'
            : th_html_esc($prod['supplierName']);

        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; <a href="/category/' . th_html_esc($prod['categorySlug']) . '">' . th_html_esc($prod['category']) . '</a> &raquo; ' . th_html_esc($prod['name']) . '</nav>'
            . '<h1>' . th_html_esc($prod['name']) . '</h1>'
            . '<p>' . th_html_esc($summary) . '</p>'
            . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
            . '<tr><th>Category</th><td><a href="/category/' . th_html_esc($prod['categorySlug']) . '">' . th_html_esc($prod['category']) . '</a></td></tr>'
            . '<tr><th>Origin</th><td>' . th_html_esc($prod['originLabel']) . '</td></tr>'
            . '<tr><th>Supplier</th><td>' . $supHtml . '</td></tr>'
            . ($prod['moq'] !== '' && $prod['moq'] !== '0' ? '<tr><th>MOQ</th><td>' . th_html_esc(trim($prod['moq'] . ' ' . $prod['unit'])) . '</td></tr>' : '')
            . ($prod['price'] !== '' && $prod['price'] !== '0' ? '<tr><th>Indicative Price</th><td>' . th_html_esc($prod['price']) . '</td></tr>' : '')
            . '</table>'
            . '<p><a href="/rfq"><strong>Request a Wholesale Quote for this Product</strong></a> | <a href="/category/' . th_html_esc($prod['categorySlug']) . '">Browse More ' . th_html_esc($prod['category']) . '</a> | <a href="' . TH_EN590_HUB_PATH . '">EN590, Jet Fuel A1 &amp; ICUMSA 45 Hub</a></p>'
            . th_render_links_list('Related Wholesale Products in ' . $prod['category'], array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel']];
            }, $related))
            . '</main>';

        $productSchema = [
            '@type' => 'Product',
            'name' => $prod['name'],
            'description' => th_trunc($summary, 320),
            'category' => $prod['category'],
            'url' => $canonical,
            'brand' => ['@type' => 'Brand', 'name' => $prod['supplierName']],
        ];
        if ($prod['image'] !== '') $productSchema['image'] = [$prod['image']];
        if (is_numeric($prod['price']) && (float)$prod['price'] > 0) {
            $productSchema['offers'] = [
                '@type' => 'Offer',
                'priceCurrency' => 'USD',
                'price' => (string)(float)$prod['price'],
                'availability' => 'https://schema.org/InStock',
                'url' => $canonical,
            ];
        }

        th_render_page([
            'status' => 200,
            'title' => th_trunc($prod['name'], 48) . ' | Trade Heaven',
            'description' => th_trunc($summary, 160),
            'canonical' => $canonical,
            'ogType' => 'product',
            'ogImage' => $prod['image'] !== '' ? $prod['image'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    $productSchema,
                    th_breadcrumbs([
                        ['name' => 'Home', 'path' => '/'],
                        ['name' => 'Wholesale Catalog', 'path' => '/shop'],
                        ['name' => $prod['category'], 'path' => '/category/' . $prod['categorySlug']],
                        ['name' => $prod['name'], 'path' => $prod['canonicalPath']],
                    ]),
                ],
            ],
            'bodyHtml' => $body,
        ]);
    }
}

// -----------------------------------------------------------------------------
// Route 5: Category (/category/{slug})
// -----------------------------------------------------------------------------
if (preg_match('#^/category/([a-z0-9][a-z0-9-]*)$#i', $lowerPath, $m)) {
    $cs = strtolower($m[1]);
    if (isset($ds['categories'][$cs])) {
        $cat = $ds['categories'][$cs];
        $catProds = array_slice(array_values(array_filter($ds['products'], function($p) use ($cs) { return $p['categorySlug'] === $cs; })), 0, 30);
        $catRfqs = array_slice(array_values(array_filter($ds['rfqs'], function($r) use ($cs) { return $r['categorySlug'] === $cs && !$r['isExpired']; })), 0, 12);
        $canonical = TH_CANONICAL_ORIGIN . $cat['canonicalPath'];
        $items = [];
        $pos = 1;
        foreach ($catProds as $cp) {
            $items[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $cp['name'], 'url' => TH_CANONICAL_ORIGIN . $cp['canonicalPath']];
        }
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; ' . th_html_esc($cat['name']) . '</nav>'
            . '<h1>Wholesale ' . th_html_esc($cat['name']) . ' Suppliers &amp; Products</h1>'
            . '<p>Browse ' . (int)$cat['productCount'] . ' published wholesale listings and ' . (int)$cat['rfqCount'] . ' open buyer inquiries in the ' . th_html_esc($cat['name']) . ' category on Trade Heaven. Compare product origins, review supplier profiles, and request direct bulk quotations with Trade Assurance support.</p>'
            . th_render_links_list('Published ' . $cat['name'] . ' Listings', array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel']];
            }, $catProds))
            . th_render_links_list('Active ' . $cat['name'] . ' Buyer RFQs', array_map(function($r) {
                return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
            }, $catRfqs))
            . th_render_links_list('Other Wholesale Categories', $catLinkItems)
            . '</main>';

        th_render_page([
            'status' => 200,
            'title' => th_trunc($cat['name'], 40) . ' — Wholesale Suppliers & Products | Trade Heaven',
            'description' => 'Source verified ' . $cat['name'] . ' wholesale products, export suppliers, and active B2B buyer RFQs on Trade Heaven.',
            'canonical' => $canonical,
            'ogImage' => $cat['image'] !== '' ? $cat['image'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    ['@type' => 'CollectionPage', 'name' => $cat['name'] . ' Wholesale Marketplace', 'url' => $canonical],
                    ['@type' => 'ItemList', 'numberOfItems' => count($items), 'itemListElement' => $items],
                    th_breadcrumbs([
                        ['name' => 'Home', 'path' => '/'],
                        ['name' => 'Wholesale Catalog', 'path' => '/shop'],
                        ['name' => $cat['name'], 'path' => $cat['canonicalPath']],
                    ]),
                ],
            ],
            'bodyHtml' => $body,
        ]);
    }
}

// -----------------------------------------------------------------------------
// Route 6: Suppliers by Topic & Country (/suppliers/{topic}/{country})
// -----------------------------------------------------------------------------
if (preg_match('#^/suppliers/([a-z0-9-]+)/([a-z0-9-]+)$#i', $lowerPath, $m)) {
    $pairKey = strtolower($m[1]) . '/' . strtolower($m[2]);
    if (isset($ds['supplierCountryPairs'][$pairKey])) {
        $pair = $ds['supplierCountryPairs'][$pairKey];
        $matchedSups = [];
        foreach ($pair['suppliers'] as $sSlug) {
            if (isset($ds['supBySlug'][$sSlug])) $matchedSups[] = $ds['suppliers'][$ds['supBySlug'][$sSlug]];
        }
        $canonical = TH_CANONICAL_ORIGIN . $pair['canonicalPath'];
        $items = [];
        $pos = 1;
        foreach ($matchedSups as $ms) {
            $items[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $ms['name'], 'url' => TH_CANONICAL_ORIGIN . $ms['canonicalPath']];
        }
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/suppliers">Suppliers</a> &raquo; ' . th_html_esc($pair['topicLabel']) . ' in ' . th_html_esc($pair['countryLabel']) . '</nav>'
            . '<h1>' . th_html_esc($pair['topicLabel']) . ' Suppliers in ' . th_html_esc($pair['countryLabel']) . '</h1>'
            . '<p>Connect with ' . count($matchedSups) . ' approved wholesale ' . th_html_esc($pair['topicLabel']) . ' exporters and suppliers operating in ' . th_html_esc($pair['countryLabel']) . ' on Trade Heaven. Review factual supplier profiles, inspect linked wholesale products, and submit commercial RFQ inquiries.</p>'
            . th_render_links_list('Verified Suppliers in ' . $pair['countryLabel'], array_map(function($s) {
                return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['category']];
            }, $matchedSups))
            . '<p><a href="/suppliers">Browse All Countries</a> | <a href="/rfq">Post a Buyer RFQ</a> | <a href="/shop">Wholesale Product Catalog</a></p>'
            . '</main>';

        th_render_page([
            'status' => 200,
            'title' => th_trunc($pair['topicLabel'] . ' Suppliers in ' . $pair['countryLabel'], 48) . ' | Trade Heaven',
            'description' => 'Browse approved ' . $pair['topicLabel'] . ' exporters and wholesale suppliers in ' . $pair['countryLabel'] . ' on Trade Heaven.',
            'canonical' => $canonical,
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    ['@type' => 'CollectionPage', 'name' => $pair['topicLabel'] . ' Suppliers in ' . $pair['countryLabel'], 'url' => $canonical],
                    ['@type' => 'ItemList', 'numberOfItems' => count($items), 'itemListElement' => $items],
                    th_breadcrumbs([
                        ['name' => 'Home', 'path' => '/'],
                        ['name' => 'Suppliers', 'path' => '/suppliers'],
                        ['name' => $pair['topicLabel'] . ' in ' . $pair['countryLabel'], 'path' => $pair['canonicalPath']],
                    ]),
                ],
            ],
            'bodyHtml' => $body,
        ]);
    }
}

// -----------------------------------------------------------------------------
// Route 7: RFQ Hub & Detail (/rfq, /rfqs, /rfq/{category}, /rfq/{cat}/{country}, /rfq/{slug})
// -----------------------------------------------------------------------------
if ($lowerPath === '/rfq' || $lowerPath === '/rfqs' || $lowerPath === '/open-orders' || $lowerPath === '/buy-leads') {
    $openRfqs = array_slice(array_values(array_filter($ds['rfqs'], function($r) { return $r['indexable'] && !$r['isExpired']; })), 0, 30);
    $body = '<main>'
        . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; Live Buyer RFQs</nav>'
        . '<h1>Live B2B Buyer RFQs &amp; Global Procurement Inquiries</h1>'
        . '<p>Explore active wholesale buying leads across fuels, refined commodities, agriculture, industrial metals, textiles, and machinery. All public RFQ listings protect buyer privacy by redacting personal emails, phone numbers, and direct messaging handles until verified trade engagement begins.</p>'
        . th_render_links_list('Open Requests for Quotation', array_map(function($r) {
            return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['category'] . ' • ' . $r['countryLabel']];
        }, $openRfqs))
        . '<p><a href="' . TH_EN590_HUB_PATH . '">EN590, Jet Fuel A1 &amp; ICUMSA 45 Hub</a> | <a href="/shop">Wholesale Product Catalog</a> | <a href="/suppliers">Verified Suppliers</a></p>'
        . '</main>';

    th_render_page([
        'status' => 200,
        'title' => 'Live B2B Buyer RFQs & Wholesale Sourcing Leads | Trade Heaven',
        'description' => 'Browse verified global buyer RFQs and active wholesale procurement inquiries across commodities, agriculture, fuels, and industrial products on Trade Heaven.',
        'canonical' => TH_CANONICAL_ORIGIN . '/rfq',
        'jsonLd' => [
            '@context' => 'https://schema.org',
            '@graph' => [
                ['@type' => 'CollectionPage', 'name' => 'Live B2B Buyer RFQs', 'url' => TH_CANONICAL_ORIGIN . '/rfq'],
                th_breadcrumbs([
                    ['name' => 'Home', 'path' => '/'],
                    ['name' => 'Buyer RFQs', 'path' => '/rfq'],
                ]),
            ],
        ],
        'bodyHtml' => $body,
    ]);
}

if (preg_match('#^/rfq/([a-z0-9-]+)(?:/([a-z0-9-]+))?$#i', $lowerPath, $m)) {
    $seg1 = strtolower($m[1]);
    $seg2 = isset($m[2]) ? strtolower($m[2]) : '';

    // Detail RFQ (/rfq/{slug})
    if ($seg2 === '' && isset($ds['rfqBySlug'][$seg1])) {
        $rfq = $ds['rfqs'][$ds['rfqBySlug'][$seg1]];
        $canonical = TH_CANONICAL_ORIGIN . $rfq['canonicalPath'];
        $descText = $rfq['description'] !== ''
            ? $rfq['description']
            : ('Active wholesale buying inquiry for ' . $rfq['title'] . ' (' . $rfq['countryLabel'] . ') in the ' . $rfq['category'] . ' category. Buyer personal contact details are redacted on public listings.');
        $unavailable = (!$rfq['isExpired'] && $rfq['expiresAt'] !== '') ? ($rfq['expiresAt'] . 'T23:59:59Z') : '';
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/rfq">Buyer RFQs</a> &raquo; ' . th_html_esc($rfq['title']) . '</nav>'
            . '<h1>' . th_html_esc($rfq['title']) . '</h1>'
            . '<p>' . th_html_esc($descText) . '</p>'
            . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
            . '<tr><th>Status</th><td>' . ($rfq['isExpired'] ? 'Closed / Expired' : 'Open for Verified Supplier Quotes') . '</td></tr>'
            . '<tr><th>Category</th><td><a href="/rfq/' . th_html_esc($rfq['categorySlug']) . '">' . th_html_esc($rfq['category']) . '</a></td></tr>'
            . '<tr><th>Buyer Region</th><td>' . th_html_esc($rfq['countryLabel']) . '</td></tr>'
            . ($rfq['quantity'] !== '' ? '<tr><th>Requested Quantity</th><td>' . th_html_esc(trim($rfq['quantity'] . ' ' . $rfq['unit'])) . '</td></tr>' : '')
            . ($rfq['incoterms'] !== '' ? '<tr><th>Preferred Incoterms</th><td>' . th_html_esc($rfq['incoterms']) . '</td></tr>' : '')
            . ($rfq['destinationPort'] !== '' ? '<tr><th>Destination Port</th><td>' . th_html_esc($rfq['destinationPort']) . '</td></tr>' : '')
            . ($rfq['expiresAt'] !== '' ? '<tr><th>Quote Deadline</th><td>' . th_html_esc($rfq['expiresAt']) . '</td></tr>' : '')
            . '</table>'
            . '<p><em>Privacy safeguard: Direct buyer emails, phone numbers, messaging handles, and personal names are redacted from public RFQ pages.</em></p>'
            . '<p><a href="/rfq"><strong>View All Open RFQs</strong></a> | <a href="/suppliers">Find Verified Suppliers</a> | <a href="/category/' . th_html_esc($rfq['categorySlug']) . '">Browse ' . th_html_esc($rfq['category']) . ' Products</a></p>'
            . '</main>';

        $demandSchema = [
            '@type' => 'Demand',
            'name' => $rfq['title'],
            'description' => th_trunc($descText, 300),
            'category' => $rfq['category'],
            'areaServed' => $rfq['countryLabel'],
            'url' => $canonical,
        ];
        if ($rfq['expiresAt'] !== '') $demandSchema['validThrough'] = $rfq['expiresAt'];

        th_render_page([
            'status' => 200,
            'title' => th_trunc($rfq['title'], 48) . ' — Buyer RFQ | Trade Heaven',
            'description' => th_trunc($descText, 160),
            'canonical' => $canonical,
            'robots' => $rfq['isExpired'] ? 'noindex, follow' : 'index, follow',
            'unavailableAfter' => $unavailable,
            'ogImage' => $rfq['image'] !== '' ? $rfq['image'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    $demandSchema,
                    th_breadcrumbs([
                        ['name' => 'Home', 'path' => '/'],
                        ['name' => 'Buyer RFQs', 'path' => '/rfq'],
                        ['name' => $rfq['title'], 'path' => $rfq['canonicalPath']],
                    ]),
                ],
            ],
            'bodyHtml' => $body,
        ]);
    }

    // Category (+ optional country) RFQ listing (/rfq/{category} or /rfq/{category}/{country})
    $filtered = array_values(array_filter($ds['rfqs'], function($r) use ($seg1, $seg2) {
        if ($r['isExpired'] || $r['categorySlug'] !== $seg1) return false;
        if ($seg2 !== '' && $r['countrySlug'] !== $seg2) return false;
        return true;
    }));
    if (!empty($filtered)) {
        $catLabel = $filtered[0]['category'];
        $countryLabel = $seg2 !== '' ? $filtered[0]['countryLabel'] : '';
        $heading = $countryLabel !== '' ? ($catLabel . ' Buyer RFQs from ' . $countryLabel) : ($catLabel . ' Buyer RFQs');
        $canonical = TH_CANONICAL_ORIGIN . '/rfq/' . $seg1 . ($seg2 !== '' ? '/' . $seg2 : '');
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/rfq">Buyer RFQs</a> &raquo; ' . th_html_esc($heading) . '</nav>'
            . '<h1>' . th_html_esc($heading) . '</h1>'
            . '<p>Browse ' . count($filtered) . ' active wholesale procurement inquiries matching ' . th_html_esc($heading) . ' on Trade Heaven. All public listings redact buyer personal contact information.</p>'
            . th_render_links_list('Open Buying Leads', array_map(function($r) {
                return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
            }, array_slice($filtered, 0, 30)))
            . '<p><a href="/category/' . th_html_esc($seg1) . '">Browse ' . th_html_esc($catLabel) . ' Products</a> | <a href="/rfq">All Buyer RFQs</a></p>'
            . '</main>';

        th_render_page([
            'status' => 200,
            'title' => th_trunc($heading, 48) . ' | Trade Heaven',
            'description' => 'Active wholesale ' . $heading . ' on Trade Heaven with verified commodity requirements.',
            'canonical' => $canonical,
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    ['@type' => 'CollectionPage', 'name' => $heading, 'url' => $canonical],
                    th_breadcrumbs([
                        ['name' => 'Home', 'path' => '/'],
                        ['name' => 'Buyer RFQs', 'path' => '/rfq'],
                        ['name' => $heading, 'path' => '/rfq/' . $seg1 . ($seg2 !== '' ? '/' . $seg2 : '')],
                    ]),
                ],
            ],
            'bodyHtml' => $body,
        ]);
    }
}

// -----------------------------------------------------------------------------
// Route 8: Core Directories & Static Hubs
// -----------------------------------------------------------------------------
$staticPages = [
    '/shop' => ['title' => 'Wholesale Product Catalog — Global B2B Marketplace | Trade Heaven', 'h1' => 'Wholesale Product Catalog', 'desc' => 'Explore verified wholesale products across fuels, aviation jet fuel, sugar, agriculture, metals, textiles, and industrial equipment on Trade Heaven.'],
    '/suppliers' => ['title' => 'Verified Global Suppliers & Exporters Directory | Trade Heaven', 'h1' => 'Verified Global Suppliers Directory', 'desc' => 'Connect with approved international suppliers, commodity brokers, and manufacturers listed on Trade Heaven across global export corridors.'],
    '/buyers' => ['title' => 'Global Wholesale Buyers Directory | Trade Heaven', 'h1' => 'Global Wholesale Buyers Directory', 'desc' => 'Connect with active commercial procurement teams sourcing wholesale goods and bulk commodities on Trade Heaven.'],
    '/about-us' => ['title' => 'About Trade Heaven — Global B2B Wholesale Marketplace', 'h1' => 'About Trade Heaven', 'desc' => 'Learn how Trade Heaven connects commercial importers, wholesale distributors, and verified export suppliers across international trade corridors.'],
    '/about' => ['title' => 'About Trade Heaven — Global B2B Wholesale Marketplace', 'h1' => 'About Trade Heaven', 'desc' => 'Learn how Trade Heaven connects commercial importers, wholesale distributors, and verified export suppliers across international trade corridors.', 'canonical' => '/about-us'],
    '/contact' => ['title' => 'Contact Trade Heaven — Commercial Support & Trade Desk', 'h1' => 'Contact Trade Heaven', 'desc' => 'Reach the Trade Heaven commercial support desk for supplier onboarding, wholesale sourcing assistance, and platform inquiries.'],
    '/trade-assurance' => ['title' => 'Trade Assurance Program | Trade Heaven', 'h1' => 'Trade Heaven Trade Assurance Program', 'desc' => 'Structured transaction guidance, documentary verification, and inspection standards for cross-border B2B wholesale trade on Trade Heaven.'],
    '/verification-standards' => ['title' => 'Supplier Verification Standards | Trade Heaven', 'h1' => 'Supplier Verification Standards', 'desc' => 'Review Trade Heaven onboarding verification steps, product specification checks, and inspection best practices for global trade.'],
    '/corridors' => ['title' => 'Global Trade Corridors | Trade Heaven', 'h1' => 'Global B2B Trade Corridors', 'desc' => 'Explore major wholesale sourcing and export corridors linking the United States, Europe, Middle East, Asia, Africa, and South America.'],
    '/us-wholesale' => ['title' => 'US Wholesale Suppliers & Importers Hub | Trade Heaven', 'h1' => 'US Wholesale Suppliers & Importers Hub', 'desc' => 'Source verified United States wholesale exporters, distributors, and active US buyer RFQs on Trade Heaven.'],
    '/blog' => ['title' => 'Trade Heaven Blog — B2B Sourcing & Import Compliance Guides', 'h1' => 'Trade Heaven B2B Sourcing & Compliance Blog', 'desc' => 'Practical import clearance guides, customs compliance checklists, commodity specifications, and global B2B trade insights from Trade Heaven.'],
];

if (isset($staticPages[$lowerPath])) {
    $sp = $staticPages[$lowerPath];
    $canonPath = (string)($sp['canonical'] ?? $lowerPath);
    $extra = '';
    if ($lowerPath === '/shop') {
        $extra = th_render_links_list('Categories', $catLinkItems)
            . th_render_links_list('Featured Wholesale Products', array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['category']];
            }, array_slice($ds['products'], 0, 24)));
    } elseif ($lowerPath === '/suppliers') {
        $extra = th_render_links_list('Approved Suppliers', array_map(function($s) {
            return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['countryLabel']];
        }, array_slice(array_values(array_filter($ds['suppliers'], function($s) { return $s['indexable']; })), 0, 40)));
    } elseif ($lowerPath === '/blog') {
        $extra = th_render_links_list('Published Trade Guides', array_map(function($b) {
            return ['href' => $b['canonicalPath'], 'label' => $b['title'], 'meta' => $b['lastmod']];
        }, array_slice($ds['blogs'], 0, 40)));
    } else {
        $extra = th_render_links_list('Explore Trade Heaven', $catLinkItems);
    }

    $body = '<main>'
        . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; ' . th_html_esc($sp['h1']) . '</nav>'
        . '<h1>' . th_html_esc($sp['h1']) . '</h1>'
        . '<p>' . th_html_esc($sp['desc']) . '</p>'
        . '<p><a href="' . TH_EN590_HUB_PATH . '">EN590 Diesel 10ppm, Jet Fuel A1 &amp; ICUMSA 45 Sugar Hub</a> | <a href="/shop">Wholesale Catalog</a> | <a href="/suppliers">Verified Suppliers</a> | <a href="/rfq">Live Buyer RFQs</a></p>'
        . $extra
        . '</main>';

    th_render_page([
        'status' => 200,
        'title' => $sp['title'],
        'description' => $sp['desc'],
        'canonical' => TH_CANONICAL_ORIGIN . $canonPath,
        'jsonLd' => [
            '@context' => 'https://schema.org',
            '@graph' => [
                th_org_schema(),
                th_breadcrumbs([
                    ['name' => 'Home', 'path' => '/'],
                    ['name' => $sp['h1'], 'path' => $canonPath],
                ]),
            ],
        ],
        'bodyHtml' => $body,
    ]);
}

// Blog Detail (/blog/{slug})
if (preg_match('#^/blog/([a-z0-9][a-z0-9-]*)$#i', $lowerPath, $m)) {
    $bSlug = strtolower($m[1]);
    if (isset($ds['blogBySlug'][$bSlug])) {
        $blog = $ds['blogs'][$ds['blogBySlug'][$bSlug]];
        $canonical = TH_CANONICAL_ORIGIN . $blog['canonicalPath'];
        $plainContent = trim(strip_tags($blog['content']));
        $excerpt = $blog['description'] !== '' ? $blog['description'] : th_trunc($plainContent, 160);
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/blog">Trade Blog</a> &raquo; ' . th_html_esc($blog['title']) . '</nav>'
            . '<article><h1>' . th_html_esc($blog['title']) . '</h1>'
            . '<p>' . th_html_esc($excerpt) . '</p>'
            . ($plainContent !== '' ? '<p>' . th_html_esc(th_trunc($plainContent, 1800)) . '</p>' : '')
            . '</article>'
            . '<p><a href="/blog">Back to All Trade Guides</a> | <a href="/rfq">Post a Buyer RFQ</a> | <a href="' . TH_EN590_HUB_PATH . '">EN590, Jet Fuel A1 &amp; ICUMSA 45 Hub</a></p>'
            . '</main>';

        th_render_page([
            'status' => 200,
            'title' => th_trunc($blog['title'], 50) . ' | Trade Heaven',
            'description' => th_trunc($excerpt, 160),
            'canonical' => $canonical,
            'ogType' => 'article',
            'ogImage' => $blog['image'] !== '' ? $blog['image'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    [
                        '@type' => 'Article',
                        'headline' => $blog['title'],
                        'description' => th_trunc($excerpt, 240),
                        'dateModified' => $blog['lastmod'],
                        'mainEntityOfPage' => $canonical,
                        'publisher' => ['@type' => 'Organization', 'name' => 'Trade Heaven', 'url' => TH_CANONICAL_ORIGIN . '/'],
                    ],
                    th_breadcrumbs([
                        ['name' => 'Home', 'path' => '/'],
                        ['name' => 'Trade Blog', 'path' => '/blog'],
                        ['name' => $blog['title'], 'path' => $blog['canonicalPath']],
                    ]),
                ],
            ],
            'bodyHtml' => $body,
        ]);
    }
}

// Custom SPA / US Wholesale sub-routes (check known valid slugs only; unknown falls through to TRUE 404)
$validUsWholesale = [
    'bulk-commodity-importers', 'wholesale-agri-food', 'industrial-metals-steel',
    'energy-refined-fuels', 'textiles-apparel-bulk', 'machinery-equipment',
    'chemicals-polymers', 'electronics-components',
];
if (preg_match('#^/us-wholesale/([a-z0-9-]+)$#i', $lowerPath, $m) && in_array(strtolower($m[1]), $validUsWholesale, true)) {
    $wsSlug = strtolower($m[1]);
    $wsLabel = th_seo_title_case($wsSlug);
    th_render_page([
        'status' => 200,
        'title' => 'US Wholesale ' . $wsLabel . ' | Trade Heaven',
        'description' => 'Source verified United States wholesale ' . $wsLabel . ' suppliers and active buyer inquiries on Trade Heaven.',
        'canonical' => TH_CANONICAL_ORIGIN . '/us-wholesale/' . $wsSlug,
        'bodyHtml' => '<main><h1>US Wholesale ' . th_html_esc($wsLabel) . '</h1><p>Explore verified US wholesale exporters and active buyer RFQs in ' . th_html_esc($wsLabel) . ' on Trade Heaven.</p>' . th_render_links_list('Categories', $catLinkItems) . '</main>',
    ]);
}

// -----------------------------------------------------------------------------
// Route 9: TRUE HTTP 404 for unknown/non-existent paths (NEVER redirect to /index.html)
// -----------------------------------------------------------------------------
$notFoundBody = '<main>'
    . '<h1>Page Not Found (404)</h1>'
    . '<p>The requested Trade Heaven page, product listing, or supplier directory entry could not be found or has been moved.</p>'
    . '<p><a href="/">Return to Trade Heaven Home</a> | <a href="/shop">Browse Wholesale Catalog</a> | <a href="/suppliers">Verified Suppliers</a> | <a href="/rfq">Live Buyer RFQs</a> | <a href="' . TH_EN590_HUB_PATH . '">EN590, Jet Fuel A1 &amp; ICUMSA 45 Hub</a></p>'
    . th_render_links_list('Browse Wholesale Trade Categories', $catLinkItems)
    . '</main>';

th_render_page([
    'status' => 404,
    'title' => 'Page Not Found (404) | Trade Heaven',
    'description' => 'The requested page could not be found on Trade Heaven.',
    'canonical' => TH_CANONICAL_ORIGIN . '/',
    'robots' => 'noindex, follow',
    'bodyHtml' => $notFoundBody,
]);
