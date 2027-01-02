<?php
/**
 * Trade Heaven — Native PHP 8+ Dynamic SSR SEO Router
 * Runs natively on BigRock Apache + PHP 8+ + MySQL (zero Node.js required in production).
 *
 * - Single shared BreadcrumbList script (id="th-jsonld-breadcrumb") on every route.
 * - Standalone high-intent /commodities/[slug] hubs + /en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar.
 * - Dynamic /hub/{slug} promoted demand hubs (auto-switches to noindex, follow if < 2 matches).
 * - Strict noindex, follow on all raw internal search URLs (?q=, ?search=, /search*).
 * - AI-citation ready: 60-90 word Direct Buyer Summary, structured spec tables, FOB vs CIF comparison, FAQPage JSON-LD.
 * - Cornerstone internal linking mesh footer strip on every SSR page.
 * - Deduplicated supplier location labels, strict buyer PII redaction, and TRUE HTTP 404.
 */


if (!defined('TH_SEO_LIB_ONLY')) {
    define('TH_SEO_LIB_ONLY', true);
}
// Public SSR HTML revalidation cache (PR #27, rebased): anonymous public
// pages only; auth/admin/api/query requests never cached.
(function (): void {
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') return;
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) return;
    $uri = (string)($_SERVER['REQUEST_URI'] ?? '/');
    if (strpos($uri, '?') !== false) return;
    $path = strtolower((string)(parse_url($uri, PHP_URL_PATH) ?: '/'));
    if (preg_match('#^/(admin|dashboard|account|my-account|auth|login|register|chat|checkout|payment|api)(/|$)#', $path)) return;
    ob_start(static function (string $html): string {
        if (http_response_code() !== 200 || $html === '') return $html;
        $etag = '"' . md5($html) . '"';
        header('ETag: ' . $etag);
        header('Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600');
        header_remove('Pragma'); header_remove('Expires');
        $inm = trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
        if ($inm !== '' && (strpos($inm, $etag) !== false || $inm === '*')) { http_response_code(304); return ''; }
        return $html;
    });
})();
require_once __DIR__ . '/sitemap.php';
if (is_file(__DIR__ . '/social-enrich.php')) {
    require_once __DIR__ . '/social-enrich.php';
}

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
    $cards = [];
    foreach ($items as $it) {
        $href = (string)($it['href'] ?? '');
        $label = (string)($it['label'] ?? '');
        $meta = (string)($it['meta'] ?? '');
        if ($href === '' || $label === '') continue;
        $cards[] = '<a class="th-ssr-card" href="' . th_html_esc($href) . '">'
            . '<span class="th-ssr-card-t">' . th_html_esc($label) . '</span>'
            . ($meta !== '' ? '<span class="th-ssr-card-m">' . th_html_esc($meta) . '</span>' : '')
            . '</a>';
    }
    if (empty($cards)) return '';
    return '<section class="th-ssr-sec"><h2>' . th_html_esc($heading) . '</h2><div class="th-ssr-grid">' . implode("\n", $cards) . '</div></section>';
}

function th_render_sparse_rfq_cta(string $topicLabel, int $matchCount, string $categoryParam = ''): string {
    if ($matchCount >= 3) return '';
    $cleanTopic = trim($topicLabel) !== '' ? trim($topicLabel) : 'Wholesale Commodities';
    $rfqQueryCat = $categoryParam !== '' ? $categoryParam : $cleanTopic;
    $rfqHref = '/?view=POST_BUY_REQUIREMENT&category=' . rawurlencode($rfqQueryCat) . '&q=' . rawurlencode($cleanTopic);
    $statusText = $matchCount === 0
        ? ('No exact live catalog listings currently match ' . $cleanTopic . '.')
        : ('Showing all ' . $matchCount . ' exact matching ' . $cleanTopic . ' listing' . ($matchCount === 1 ? '' : 's') . '.');
    return '<section aria-label="Post a Free Bulk RFQ" class="th-ssr-hero" style="margin:18px 0;padding:18px">'
        . '<h2 style="margin:0 0 8px">Post a Free Bulk RFQ for ' . th_html_esc($cleanTopic) . '</h2>'
        . '<p>' . th_html_esc($statusText) . ' Submit a direct buying request to receive verified FOB or CIF quotes for ' . th_html_esc($cleanTopic) . '—only exact category matches are shown above with zero unrelated filler listings.</p>'
        . '<div class="th-ssr-pills"><a href="' . th_html_esc($rfqHref) . '">Post a Free Bulk RFQ for ' . th_html_esc($cleanTopic) . '</a><a href="/shop">Browse All Wholesale Products</a></div>'
        . '</section>';
}

function th_cornerstone_nav_html(array $ds): string {
    $links = [
        ['href' => '/commodities/en590-diesel-10ppm', 'label' => 'EN590 10ppm Diesel'],
        ['href' => '/commodities/jet-fuel-a1', 'label' => 'Jet Fuel A1'],
        ['href' => '/commodities/icumsa-45-sugar', 'label' => 'ICUMSA 45 Sugar'],
        ['href' => TH_EN590_HUB_PATH, 'label' => 'EN590, Jet A1 & ICUMSA 45 Hub'],
        ['href' => '/rfq', 'label' => 'Buyer RFQs'],
        ['href' => '/suppliers', 'label' => 'Suppliers Directory'],
        ['href' => '/shop', 'label' => 'Wholesale Catalog'],
    ];
    foreach (array_slice(array_values($ds['categories']), 0, 30) as $cat) {
        if ((int)($cat['productCount'] ?? 0) + (int)($cat['supplierCount'] ?? 0) + (int)($cat['rfqCount'] ?? 0) < 1) {
            continue;
        }
        $links[] = ['href' => $cat['canonicalPath'], 'label' => $cat['name']];
    }
    foreach (array_slice(th_seo_load_promoted_hubs($ds), 0, 12) as $ph) {
        if (!empty($ph['indexable'])) {
            $links[] = ['href' => $ph['canonicalPath'], 'label' => $ph['topicKeyword']];
        }
    }
    $anchors = array_map(function($l) {
        return '<a href="' . th_html_esc($l['href']) . '">' . th_html_esc($l['label']) . '</a>';
    }, $links);
    return '<footer aria-label="Top Traded Commodities and Sourcing Hubs" class="th-ssr-footer">'
        . '<div class="th-ssr-ft-t">Top Traded Commodities &amp; Sourcing Hubs</div>'
        . '<div class="th-ssr-pills">' . implode('', $anchors) . '</div>'
        . '</footer>';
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
    return [
        '@context' => 'https://schema.org',
        '@type' => 'BreadcrumbList',
        'itemListElement' => $items,
    ];
}

function th_strip_breadcrumb_nodes($jsonLd) {
    if (!is_array($jsonLd)) return $jsonLd;
    if (isset($jsonLd['@graph']) && is_array($jsonLd['@graph'])) {
        $jsonLd['@graph'] = array_values(array_filter($jsonLd['@graph'], function($n) {
            return is_array($n) && ($n['@type'] ?? '') !== 'BreadcrumbList';
        }));
        if (empty($jsonLd['@graph'])) return null;
        return $jsonLd;
    }
    if (($jsonLd['@type'] ?? '') === 'BreadcrumbList') return null;
    return $jsonLd;
}

function th_render_page(array $opts, array $ds): void {
    $status = (int)($opts['status'] ?? 200);
    $rawTitle = (string)($opts['title'] ?? 'Trade Heaven — Global B2B Wholesale Marketplace');
    $title = function_exists('th_seo_fit_title') ? th_seo_fit_title($rawTitle, ' | Trade Heaven', 60) : $rawTitle;
    $desc = th_trunc((string)($opts['description'] ?? 'Source wholesale suppliers, bulk commodities, and active global buyer RFQs on Trade Heaven.'), 160);
    $canonical = (string)($opts['canonical'] ?? (TH_CANONICAL_ORIGIN . '/'));
    $robots = (string)($opts['robots'] ?? 'index, follow');
    $ogType = (string)($opts['ogType'] ?? 'website');
    $ogImage = (string)($opts['ogImage'] ?? (TH_CANONICAL_ORIGIN . '/og-image.png'));
    $ogImageAlt = (string)($opts['ogImageAlt'] ?? $title);
    $unavailableAfter = (string)($opts['unavailableAfter'] ?? '');
    $jsonLd = th_strip_breadcrumb_nodes($opts['jsonLd'] ?? null);
    $breadcrumbs = $opts['breadcrumbs'] ?? null;
    $bodyHtml = (string)($opts['bodyHtml'] ?? '');

    // Force strict noindex, follow on ANY raw internal search query (?q=, ?search=, /search)
    $reqPathOnly = strtolower((string)(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/'));
    $hasSearchParam = isset($_GET['q']) || isset($_GET['search']) || strpos($reqPathOnly, '/search') === 0;
    if ($hasSearchParam) {
        $robots = 'noindex, follow';
    }

    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('X-Robots-Tag: ' . $robots);
    header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');

    $indexFile = __DIR__ . '/index.html';
    $html = is_file($indexFile)
        ? (string)@file_get_contents($indexFile)
        : '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>';

    // Strip conflicting static SEO & JSON-LD tags before injecting authoritative route-specific tags
    $html = (string)preg_replace('/<title[^>]*>.*?<\/title>/is', '', $html);
    $html = (string)preg_replace('/<link[^>]+rel=["\']canonical["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<meta[^>]+name=["\'](?:description|robots|googlebot)["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<meta[^>]+property=["\']og:(?:title|description|url|image|image:width|image:height|image:alt|type)["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<meta[^>]+name=["\']twitter:(?:card|title|description|image|image:alt)["\'][^>]*>/i', '', $html);
    $html = (string)preg_replace('/<script[^>]+id=["\']th-[a-z-]+jsonld["\'][^>]*>.*?<\/script>/is', '', $html);
    $html = (string)preg_replace('/<script[^>]+id=["\']th-jsonld-breadcrumb["\'][^>]*>.*?<\/script>/is', '', $html);

    // Extract built stylesheet <link> tags from index.html (regardless of attribute order) so CSS always precedes <script> tags in <head>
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

    $headTags = "\n"
        . '  <title>' . th_html_esc($title) . '</title>' . "\n"
        . '  <meta name="description" content="' . th_html_esc($desc) . '" />' . "\n"
        . '  <meta name="robots" content="' . th_html_esc($robots) . '" />' . "\n";
    if ($unavailableAfter !== '') {
        $headTags .= '  <meta name="googlebot" content="unavailable_after: ' . th_html_esc($unavailableAfter) . '" />' . "\n";
    }
    if ($status !== 404 && !$hasSearchParam) {
        $headTags .= '  <link rel="canonical" href="' . th_html_esc($canonical) . '" />' . "\n";
    }
    $headTags .= '  <meta property="og:site_name" content="Trade Heaven" />' . "\n"
        . '  <meta property="og:type" content="' . th_html_esc($ogType) . '" />' . "\n"
        . '  <meta property="og:title" content="' . th_html_esc($title) . '" />' . "\n"
        . '  <meta property="og:description" content="' . th_html_esc($desc) . '" />' . "\n"
        . '  <meta property="og:url" content="' . th_html_esc($canonical) . '" />' . "\n"
        . '  <meta property="og:image" content="' . th_html_esc($ogImage) . '" />' . "\n"
        . '  <meta property="og:image:width" content="1200" />' . "\n"
        . '  <meta property="og:image:height" content="630" />' . "\n"
        . '  <meta property="og:image:alt" content="' . th_html_esc($ogImageAlt) . '" />' . "\n"
        . '  <meta name="twitter:card" content="summary_large_image" />' . "\n"
        . '  <meta name="twitter:title" content="' . th_html_esc($title) . '" />' . "\n"
        . '  <meta name="twitter:description" content="' . th_html_esc($desc) . '" />' . "\n"
        . '  <meta name="twitter:image" content="' . th_html_esc($ogImage) . '" />' . "\n"
        . '  <meta name="twitter:image:alt" content="' . th_html_esc($ogImageAlt) . '" />' . "\n";

    $routeType = (string)($opts['routeType'] ?? ($status === 404 ? 'not_found' : 'page'));
    $routeSlug = (string)($opts['slug'] ?? '');
    $routeH1 = (string)($opts['h1'] ?? '');
    if ($routeH1 === '' && $bodyHtml !== '' && preg_match('/<h1[^>]*>(.*?)<\/h1>/is', $bodyHtml, $hm)) {
        $routeH1 = trim(html_entity_decode(strip_tags($hm[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    $jsonFlags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT;
    if ($jsonLd !== null) {
        $jsonStr = json_encode($jsonLd, $jsonFlags);
        if (is_string($jsonStr) && $jsonStr !== '') {
            $headTags .= '  <script type="application/ld+json" id="th-ssr-jsonld">' . $jsonStr . '</script>' . "\n";
        }
    }
    // Single authoritative BreadcrumbList script shared with React client (id="th-jsonld-breadcrumb")
    if ($status !== 404 && is_array($breadcrumbs) && !empty($breadcrumbs)) {
        $bcStr = json_encode(th_breadcrumbs($breadcrumbs), $jsonFlags);
        if (is_string($bcStr) && $bcStr !== '') {
            $headTags .= '  <script type="application/ld+json" id="th-jsonld-breadcrumb">' . $bcStr . '</script>' . "\n";
        }
    }
    // SSR hydration route lock so React never flashes a 404 or bounces nested paths/real 404s to /
    $ssrRoutePayload = [
        'status' => $status,
        'routeType' => $routeType,
        'slug' => $routeSlug,
        'title' => $title,
        'h1' => $routeH1,
        'canonical' => ($status !== 404 && !$hasSearchParam) ? $canonical : '',
        'robots' => $robots,
    ];
    if (!empty($opts['productId'])) $ssrRoutePayload['productId'] = (string)$opts['productId'];
    if (!empty($opts['rfqId'])) $ssrRoutePayload['rfqId'] = (string)$opts['rfqId'];
    if (!empty($opts['supplierId'])) $ssrRoutePayload['supplierId'] = (string)$opts['supplierId'];
    $ssrRouteJson = json_encode($ssrRoutePayload, $jsonFlags);
    if (is_string($ssrRouteJson) && $ssrRouteJson !== '') {
        $headTags .= '  <script id="th-ssr-route-data">window.__TH_SSR_ROUTE__ = ' . $ssrRouteJson . ';</script>' . "\n";
    }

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
        . '.th-ssr-nav a:hover{color:#0F294D}'
        . '.th-ssr-nav a.th-ssr-cta{background:#EA580C;color:#FFFFFF;padding:8px 14px;border-radius:8px;font-weight:700}'
        . '.th-ssr-nav a.th-ssr-cta:hover{background:#C2410C;color:#FFFFFF}'
        . '.th-ssr-shell main{padding:20px 0 16px}'
        . '.th-ssr-hero{background:linear-gradient(135deg,#FFFFFF 0%,#F8FAFC 100%);border:1px solid #E2E8F0;border-left:4px solid #0F294D;border-radius:16px;padding:24px 26px;margin:0 0 22px;box-shadow:0 1px 3px rgba(15,41,77,.05)}'
        . '.th-ssr-shell h1{margin:0 0 10px;font-size:26px;line-height:1.25;font-weight:800;color:#0F294D}'
        . '.th-ssr-shell h2{margin:0 0 12px;font-size:18px;font-weight:800;color:#0F294D}'
        . '.th-ssr-shell p{margin:0 0 12px;color:#334155;font-size:15px}'
        . '.th-ssr-shell a{color:#1D4ED8}'
        . '.th-ssr-pills{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}'
        . '.th-ssr-pills a{display:inline-flex;align-items:center;padding:7px 12px;border-radius:8px;border:1px solid #CBD5E1;background:#FFFFFF;color:#0F294D;font-size:13px;font-weight:600;text-decoration:none}'
        . '.th-ssr-pills a:hover{border-color:#0F294D;color:#EA580C;background:#FFF7ED}'
        . '.th-ssr-sec{margin:24px 0}'
        . '.th-ssr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}'
        . '.th-ssr-card{display:flex;flex-direction:column;justify-content:space-between;gap:6px;padding:14px 16px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;text-decoration:none;color:#0F172A}'
        . '.th-ssr-card:hover{border-color:#0F294D;box-shadow:0 4px 12px rgba(15,41,77,.08)}'
        . '.th-ssr-card-t{font-size:14px;font-weight:700;color:#0F294D;line-height:1.35}'
        . '.th-ssr-card-m{font-size:12px;color:#64748B}'
        . '.th-ssr-shell nav[aria-label="Breadcrumb"]{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:9px 14px;margin:0 0 16px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;font-size:13px;color:#475569}'
        . '.th-ssr-shell nav[aria-label="Breadcrumb"] a{text-decoration:none;font-weight:600;color:#0F294D}'
        . '.th-ssr-shell table{width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;margin:12px 0;font-size:14px}'
        . '.th-ssr-shell th,.th-ssr-shell td{padding:10px 12px;border:none;border-bottom:1px solid #E2E8F0;text-align:left;vertical-align:top}'
        . '.th-ssr-shell th{background:#F1F5F9;font-weight:700;color:#0F294D}'
        . '.th-ssr-shell ul{padding-left:18px;margin:8px 0}'
        . '.th-ssr-shell li{margin:6px 0}'
        . '.th-ssr-footer{margin:28px 0 24px;padding:18px 20px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px}'
        . '.th-ssr-ft-t{font-size:13px;font-weight:700;color:#0F294D;margin-bottom:8px}'
        . '</style>';

    // Detect a real prerendered React homepage BEFORE injecting $ssrCriticalCss
    // (previously injecting .th-ssr-shell CSS first caused this check to ALWAYS return false!).
    $isPrerenderedHomepage = false;
    if ($routeType === 'home') {
        if (preg_match('/<div\s+id=["\']root["\'][^>]*>([\s\S]*)/i', $html, $rootMatch)) {
            $rootTail = (string)$rootMatch[1];
            $hasRealMarkup = strlen($rootTail) > 2000;
            $hasFallbackShell = (bool)preg_match('/\bclass=["\'][^"\']*\bth-ssr-shell\b/i', $rootTail);
            $hasEmptyOutlet = stripos($rootTail, '<!--ssr-outlet-->') !== false;
            if ($hasRealMarkup && !$hasFallbackShell && !$hasEmptyOutlet) {
                $isPrerenderedHomepage = true;
            }
        }
    }

    // For statically prerendered sub-routes (e.g. /shop, /suppliers, /about-us), load their real prerendered HTML if present
    $prerenderedRouteFile = '';
    if (!$isPrerenderedHomepage && $status === 200 && $routeType !== 'home') {
        $reqPathClean = trim((string)(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/'), '/');
        if (
            $reqPathClean !== ''
            && strpos($reqPathClean, '..') === false
            && preg_match('/^[a-z0-9\/-]+$/i', $reqPathClean)
        ) {
            $baseDirReal = realpath(__DIR__);
            $candidateReal = realpath(__DIR__ . '/' . $reqPathClean . '/index.html');
            if (
                $baseDirReal !== false
                && $candidateReal !== false
                && strpos($candidateReal, $baseDirReal . DIRECTORY_SEPARATOR) === 0
                && is_file($candidateReal)
            ) {
                $candSize = @filesize($candidateReal);
                if (is_int($candSize) && $candSize > 6000) {
                    $prerenderedRouteFile = $candidateReal;
                }
            }
        }
    }

    if ($prerenderedRouteFile !== '') {
        // Serve the real prerendered React page with authoritative SEO headers & CSS-first head ordering
        $routeHtml = (string)@file_get_contents($prerenderedRouteFile);
        if (!preg_match('/\bclass=["\'][^"\']*\bth-ssr-shell\b/i', $routeHtml) && stripos($routeHtml, 'id="root"') !== false) {
            $routeHtml = (string)preg_replace('/<title[^>]*>.*?<\/title>/is', '', $routeHtml);
            $routeHtml = (string)preg_replace('/<link[^>]+rel=["\']canonical["\'][^>]*>/i', '', $routeHtml);
            $routeHtml = (string)preg_replace('/<meta[^>]+name=["\'](?:description|robots|googlebot)["\'][^>]*>/i', '', $routeHtml);
            $routeHtml = (string)preg_replace('/<meta[^>]+property=["\']og:(?:title|description|url|image|image:width|image:height|image:alt|type)["\'][^>]*>/i', '', $routeHtml);
            $routeHtml = (string)preg_replace('/<meta[^>]+name=["\']twitter:(?:card|title|description|image|image:alt)["\'][^>]*>/i', '', $routeHtml);
            $routeHtml = (string)preg_replace('/<script[^>]+id=["\']th-[a-z-]+jsonld["\'][^>]*>.*?<\/script>/is', '', $routeHtml);
            $routeHtml = (string)preg_replace('/<script[^>]+id=["\']th-jsonld-breadcrumb["\'][^>]*>.*?<\/script>/is', '', $routeHtml);
            $routeCssLinks = '';
            if (preg_match_all('/<link\b[^>]*>/i', $routeHtml, $rLinks)) {
                $rMatched = [];
                foreach ($rLinks[0] as $rLinkTag) {
                    if (
                        preg_match('/\brel\s*=\s*["\']stylesheet["\']/i', $rLinkTag)
                        && preg_match('/\bhref\s*=\s*["\'][^"\']*assets\/[^"\']+\.css[^"\']*["\']/i', $rLinkTag)
                    ) {
                        $rMatched[] = $rLinkTag;
                        $routeHtml = str_replace($rLinkTag, '', $routeHtml);
                    }
                }
                if (!empty($rMatched)) {
                    $routeCssLinks = implode("\n  ", array_unique($rMatched));
                }
            }
            if ($routeCssLinks !== '' && preg_match('/<script\b/i', $routeHtml)) {
                $routeHtml = (string)preg_replace('/<script\b/i', "\n  " . $routeCssLinks . "\n<script", $routeHtml, 1);
            }
            if (stripos($routeHtml, '</head>') !== false) {
                $routeHtml = (string)preg_replace('/<\/head>/i', $headTags . '</head>', $routeHtml, 1);
            }
            echo $routeHtml;
            exit();
        }
    }

    // Only inject .th-ssr-critical CSS when we are actually rendering the SSR fallback shell
    $stylesFirstBlock = "\n"
        . ($extractedAssetLinks !== '' ? '  ' . $extractedAssetLinks . "\n" : '')
        . (!$isPrerenderedHomepage && $bodyHtml !== '' ? '  ' . $ssrCriticalCss . "\n" : '');

    // Place stylesheets (and fallback critical CSS) in <head> strictly before the first <script> tag
    if (trim($stylesFirstBlock) !== '') {
        if (preg_match('/<script\b/i', $html)) {
            $html = (string)preg_replace('/<script\b/i', $stylesFirstBlock . '<script', $html, 1);
        } elseif (stripos($html, '</head>') !== false) {
            $html = (string)preg_replace('/<\/head>/i', $stylesFirstBlock . '</head>', $html, 1);
        } else {
            $html = $stylesFirstBlock . $html;
        }
    }

    if (stripos($html, '</head>') !== false) {
        $html = (string)preg_replace('/<\/head>/i', $headTags . '</head>', $html, 1);
    } else {
        $html = $headTags . $html;
    }

    if (!$isPrerenderedHomepage && $bodyHtml !== '') {
        $mesh = th_cornerstone_nav_html($ds);
        $topHeader = '<header class="th-ssr-hdr"><div class="th-ssr-in th-ssr-hdr-r">'
            . '<a href="/" class="th-ssr-br"><span class="th-ssr-mk">TH</span><span><span class="th-ssr-nm">TRADE HEAVEN</span><span class="th-ssr-sb">Global B2B Wholesale</span></span></a>'
            . '<nav class="th-ssr-nav" aria-label="Primary Navigation">'
            . '<a href="/shop">Products</a>'
            . '<a href="/suppliers">Suppliers</a>'
            . '<a href="/rfq">Buyer RFQs</a>'
            . '<a href="/commodities/en590-diesel-10ppm">EN590 Diesel</a>'
            . '<a href="/commodities/jet-fuel-a1">Jet Fuel A1</a>'
            . '<a href="/commodities/icumsa-45-sugar">ICUMSA 45</a>'
            . '<a href="/?view=POST_BUY_REQUIREMENT" class="th-ssr-cta">Post Free RFQ</a>'
            . '</nav></div></header>';
        $ssrWrap = '<div id="root"><div class="th-ssr-shell">' . $topHeader . '<div class="th-ssr-in">' . $bodyHtml . $mesh . '</div></div></div>' . "\n";
        // Preserve any trailing <script> tags placed after <div id="root">...</div> without greedy PCRE backtracking
        $rootPos = stripos($html, '<div id="root"');
        if ($rootPos === false) {
            $rootPos = stripos($html, "<div id='root'");
        }
        $bodyEndPos = strripos($html, '</body>');
        if ($rootPos !== false && $bodyEndPos !== false && $bodyEndPos > $rootPos) {
            $tailChunk = substr($html, $rootPos, $bodyEndPos - $rootPos);
            $preservedScripts = '';
            if (preg_match_all('/<script\b[^>]*>[\s\S]*?<\/script>/i', $tailChunk, $scriptMatches)) {
                $bootScripts = array_filter($scriptMatches[0], function($tag) {
                    return stripos($tag, 'application/ld+json') === false;
                });
                if (!empty($bootScripts)) {
                    $preservedScripts = implode("\n", $bootScripts) . "\n";
                }
            }
            $html = substr($html, 0, $rootPos) . $ssrWrap . $preservedScripts . substr($html, $bodyEndPos);
        } elseif ($bodyEndPos !== false) {
            $html = substr($html, 0, $bodyEndPos) . $ssrWrap . substr($html, $bodyEndPos);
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

// -----------------------------------------------------------------------------
// Request Parsing & Single-Hop Legacy Redirects
// -----------------------------------------------------------------------------
$ds = th_seo_load_dataset();
$rawUri = (string)($_SERVER['REQUEST_URI'] ?? '/');
$rawPath = (string)(parse_url($rawUri, PHP_URL_PATH) ?: '/');
$normSeg = strtolower(trim(rawurldecode($rawPath), '/'));
$path = $normSeg === '' ? '/' : '/' . $normSeg;
$lowerPath = $path;

if (isset($ds['redirects'][$lowerPath])) {
    th_redirect_301($ds['redirects'][$lowerPath]);
}
if ($lowerPath === '/index.html') {
    th_redirect_301('/');
}
if (preg_match('#^/product-category/(.+)$#i', $path, $m)) {
    th_redirect_301('/category/' . th_seo_slugify($m[1]));
}
if (preg_match('#^/products/([a-z0-9-]+)$#i', $path, $m)) {
    th_redirect_301('/product/' . strtolower($m[1]));
}
if ($lowerPath === '/products') {
    th_redirect_301('/shop');
}

$qView = strtoupper(trim((string)($_GET['view'] ?? '')));
$qProd = trim((string)($_GET['product'] ?? ($_GET['productId'] ?? '')));
$qRfq = trim((string)($_GET['rfq'] ?? ($_GET['rfqId'] ?? ($_GET['lead'] ?? ''))));
$qSup = trim((string)($_GET['supplier'] ?? ($_GET['supplierId'] ?? ($_GET['company'] ?? ($_GET['vendor'] ?? '')))));
$qCat = trim((string)($_GET['category'] ?? ''));
$isPaymentAction = (strtolower((string)($_GET['action'] ?? '')) === 'renew-membership' || ((string)($_GET['pay_zac'] ?? '') === '1'));
$isIncognitoCheck = ((string)($_GET['incognito_check'] ?? '') === '1' || (string)($_GET['incognito_check'] ?? '') === 'true');

// Clean directory paths: strip stale/conflicting view= (e.g.
// /rfq?q=Tire&view=PRODUCT_DIRECTORY -> /rfq?q=Tire) so Buy Leads /
// catalog / directories open directly and stay on reload.
if (!$isPaymentAction && !$isIncognitoCheck && empty($_GET['ms_trk']) && ($qView !== '' || !empty($_GET['email_view']) || !empty($_GET['target_view'])) && in_array($lowerPath, ['/rfq', '/rfqs', '/buy-leads', '/open-orders', '/shop', '/products', '/suppliers', '/buyers'], true)) {
    $keepParams = $_GET;
    unset($keepParams['view'], $keepParams['email_view'], $keepParams['target_view']);
    th_redirect_301($lowerPath . ($keepParams ? '?' . http_build_query($keepParams) : ''));
}

if (!$isPaymentAction && !$isIncognitoCheck && ($lowerPath === '/' || $lowerPath === '/shop')) {
    if ($qSup !== '') {
        $supKey = strtolower($qSup);
        if (isset($ds['supById'][$supKey])) th_redirect_301($ds['suppliers'][$ds['supById'][$supKey]]['canonicalPath']);
        $supSlugTry = th_seo_slugify($qSup);
        if (isset($ds['supBySlug'][$supSlugTry])) th_redirect_301($ds['suppliers'][$ds['supBySlug'][$supSlugTry]]['canonicalPath']);
        th_redirect_301('/suppliers');
    }
    if ($qProd !== '') {
        $pk = strtolower($qProd);
        if (isset($ds['prodById'][$pk])) th_redirect_301($ds['products'][$ds['prodById'][$pk]]['canonicalPath']);
        if (isset($ds['prodById']['prod-db-' . $pk])) th_redirect_301($ds['products'][$ds['prodById']['prod-db-' . $pk]]['canonicalPath']);
        $ps = th_seo_slugify($qProd);
        if (isset($ds['prodBySlug'][$ps])) th_redirect_301($ds['products'][$ds['prodBySlug'][$ps]]['canonicalPath']);
        th_redirect_301('/shop');
    }
    if ($qRfq !== '') {
        $rk = strtolower($qRfq);
        if (isset($ds['rfqById'][$rk])) th_redirect_301($ds['rfqs'][$ds['rfqById'][$rk]]['canonicalPath']);
        $rs = th_seo_slugify($qRfq);
        if (isset($ds['rfqBySlug'][$rs])) th_redirect_301($ds['rfqs'][$ds['rfqBySlug'][$rs]]['canonicalPath']);
        th_redirect_301('/rfq');
    }
    // Bare category links go to the category hub; share/search links
    // (?view=PRODUCT_DIRECTORY&category=X&q=Tire or /shop?category=X&q=Tire)
    // must restore q+category in the catalog, never hijack to /category/*.
    $qSearch = trim((string)($_GET['q'] ?? ($_GET['search'] ?? ($_GET['query'] ?? ($_GET['keyword'] ?? '')))));
    if ($qCat !== '' && $qSearch === '' && $qView === '' && $lowerPath === '/') {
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
            // Preserve the search deep link (share links ?view=BUY_LEADS&q=Tire
            // must restore the keyword, not reset to the unfiltered hub).
            $keep = [];
            foreach (['q','search','query','keyword','country','category'] as $k) {
                if (isset($_GET[$k]) && trim((string)$_GET[$k]) !== '') $keep[$k] = trim((string)$_GET[$k]);
            }
            th_redirect_301($viewMap[$qView] . ($keep ? '?' . http_build_query($keep) : ''));
        }
    }
}

$topCats = array_slice(array_values($ds['categories']), 0, 24);
$catLinkItems = array_map(function($c) {
    $total = (int)($c['productCount'] ?? 0) + (int)($c['supplierCount'] ?? 0) + (int)($c['rfqCount'] ?? 0);
    return ['href' => $c['canonicalPath'], 'label' => $c['name'], 'meta' => $total . ' listings & profiles'];
}, $topCats);

// Raw /search* path: always serve noindex, follow catalog view
if (strpos($lowerPath, '/search') === 0) {
    th_render_page([
        'status' => 200,
        'title' => 'Search Marketplace | Trade Heaven',
        'description' => 'Search wholesale suppliers, products, and buyer RFQs on Trade Heaven.',
        'canonical' => TH_CANONICAL_ORIGIN . '/shop',
        'robots' => 'noindex, follow',
        'bodyHtml' => '<main><section class="th-ssr-hero"><h1>Marketplace Search</h1><p>Use the search bar above to find wholesale suppliers, bulk commodities, and active RFQs.</p><div class="th-ssr-pills"><a href="/shop">Browse Wholesale Catalog</a><a href="/rfq">Post a Free RFQ</a></div></section></main>',
    ], $ds);
}

// -----------------------------------------------------------------------------
// Route 1: Homepage (/)
// -----------------------------------------------------------------------------
if ($lowerPath === '/') {
    $featuredProducts = array_slice($ds['products'], 0, 12);
    $featuredSuppliers = array_slice(array_values(array_filter($ds['suppliers'], function($s) { return $s['indexable']; })), 0, 10);
    $featuredRfqs = array_slice(array_values(array_filter($ds['rfqs'], function($r) { return $r['indexable'] && !$r['isExpired']; })), 0, 8);
    $body = '<main>'
        . '<section class="th-ssr-hero">'
        . '<h1>Trade Heaven — Global B2B Wholesale Marketplace &amp; Export Portal</h1>'
        . '<p>Trade Heaven connects commercial importers, distributors, and international suppliers across EN590 10ppm diesel, Jet Fuel A1, ICUMSA 45 sugar, agricultural commodities, industrial metals, machinery, and wholesale goods. Compare export specifications, review supplier catalogs, and submit direct Request for Quotation (RFQ) inquiries across global trade corridors.</p>'
        . '<nav class="th-ssr-pills" aria-label="Primary Marketplace Links">'
        . '<a href="/commodities/en590-diesel-10ppm">EN590 10ppm Diesel</a>'
        . '<a href="/commodities/jet-fuel-a1">Jet Fuel A1</a>'
        . '<a href="/commodities/icumsa-45-sugar">ICUMSA 45 Sugar</a>'
        . '<a href="' . TH_EN590_HUB_PATH . '">Combined Fuels &amp; Sugar Hub</a>'
        . '<a href="/shop">Wholesale Catalog</a>'
        . '<a href="/suppliers">Suppliers Directory</a>'
        . '<a href="/rfq">Buyer RFQs</a>'
        . '</nav>'
        . '</section>'
        . th_render_links_list('Major Wholesale Categories (' . count($catLinkItems) . ' Sectors)', $catLinkItems)
        . th_render_links_list('Export Suppliers', array_map(function($s) {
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
        'routeType' => 'home',
        'slug' => '',
        'title' => 'Trade Heaven — Global B2B Wholesale Marketplace & Suppliers Directory',
        'description' => 'Connect with global wholesale suppliers, bulk commodity exporters, and B2B buyer RFQs on Trade Heaven. Source EN590, Jet Fuel A1, ICUMSA 45 sugar, agri-food, and industrial goods.',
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
    ], $ds);
}

// -----------------------------------------------------------------------------
// Route 2A: Standalone High-Intent Commodity Hubs (/commodities/{slug})
// -----------------------------------------------------------------------------
$commodityHubs = th_seo_commodity_hubs();
if (preg_match('#^/commodities/([a-z0-9-]+)$#i', $lowerPath, $m) && isset($commodityHubs[strtolower($m[1])])) {
    $hub = $commodityHubs[strtolower($m[1])];
    $matches = th_seo_match_topic_entities($ds, $hub['shortLabel'], $hub['matchRegex'], (string)($hub['excludeRegex'] ?? ''));
    $hubProds = array_slice($matches['products'], 0, 18);
    $hubSups = array_slice($matches['suppliers'], 0, 12);
    $hubRfqs = array_slice($matches['rfqs'], 0, 12);

    $specRows = '';
    foreach ($hub['specs'] as $row) {
        $specRows .= '<tr><td><strong>' . th_html_esc($row[0]) . '</strong></td><td>' . th_html_esc($row[1]) . '</td><td>' . th_html_esc($row[2]) . '</td></tr>';
    }
    $fobRows = '';
    foreach ($hub['fobVsCif'] as $row) {
        $fobRows .= '<tr><td><strong>' . th_html_esc($row[0]) . '</strong></td><td>' . th_html_esc($row[1]) . '</td><td>' . th_html_esc($row[2]) . '</td></tr>';
    }
    $faqHtml = '';
    $faqSchemaItems = [];
    foreach ($hub['faqs'] as $f) {
        $faqHtml .= '<h3>' . th_html_esc($f[0]) . '</h3><p>' . th_html_esc($f[1]) . '</p>';
        $faqSchemaItems[] = [
            '@type' => 'Question',
            'name' => $f[0],
            'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]],
        ];
    }

    $siblingLinks = [];
    foreach ($commodityHubs as $sSlug => $sHub) {
        if ($sSlug === $hub['slug']) continue;
        $siblingLinks[] = ['href' => $sHub['path'], 'label' => $sHub['shortLabel'] . ' Hub', 'meta' => 'Standalone specs & RFQs'];
    }
    $siblingLinks[] = ['href' => TH_EN590_HUB_PATH, 'label' => 'Combined EN590, Jet Fuel A1 & ICUMSA 45 Hub', 'meta' => 'Multi-commodity sourcing desk'];
    $siblingLinks[] = ['href' => '/category/' . $hub['categorySlug'], 'label' => 'Full Category Directory', 'meta' => 'Related products & exporters'];
    $siblingLinks[] = ['href' => '/rfq', 'label' => 'Request Bulk Quote (RFQ)', 'meta' => 'Buyer PII redacted publicly'];

    $listItems = [];
    $pos = 1;
    foreach ($hubProds as $hp) {
        $listItems[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $hp['name'], 'url' => TH_CANONICAL_ORIGIN . $hp['canonicalPath']];
    }

    $body = '<main>'
        . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; ' . th_html_esc($hub['shortLabel']) . '</nav>'
        . '<h1>' . th_html_esc($hub['h1']) . '</h1>'
        . '<section aria-label="Direct Buyer Summary"><h2>Direct Buyer Summary</h2><p>' . th_html_esc($hub['directSummary']) . '</p>'
        . '<p><a href="/rfq"><strong>Request Bulk Quote (RFQ)</strong></a> | <a href="/suppliers">Browse Suppliers Directory</a> | <a href="' . TH_EN590_HUB_PATH . '">View Combined Fuels &amp; Sugar Hub</a></p></section>'
        . '<section><h2>Standard Export Specification Table</h2>'
        . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
        . '<thead><tr><th>Parameter</th><th>Standard Limit / Value</th><th>Test Method / Reference</th></tr></thead>'
        . '<tbody>' . $specRows . '</tbody></table></section>'
        . '<section><h2>FOB vs. CIF Buyer Comparison</h2>'
        . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
        . '<thead><tr><th>Comparison Aspect</th><th>FOB (Free On Board)</th><th>CIF (Cost, Insurance &amp; Freight)</th></tr></thead>'
        . '<tbody>' . $fobRows . '</tbody></table></section>'
        . th_render_links_list('Matching ' . $hub['shortLabel'] . ' Products on Trade Heaven', array_map(function($p) {
            return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel']];
        }, $hubProds))
        . th_render_sparse_rfq_cta($hub['shortLabel'], count($hubProds), $hub['shortLabel'])
        . th_render_links_list('Suppliers Directory Listing ' . $hub['shortLabel'], array_map(function($s) {
            return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['countryLabel']];
        }, $hubSups))
        . th_render_links_list('Active ' . $hub['shortLabel'] . ' Buyer RFQs', array_map(function($r) {
            return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => trim($r['quantity'] . ' ' . $r['unit']) . ' • ' . $r['countryLabel']];
        }, $hubRfqs))
        . '<section><h2>Frequently Asked Questions</h2>' . $faqHtml . '</section>'
        . th_render_links_list('Related Commodity & Sourcing Hubs', $siblingLinks)
        . '</main>';

    th_render_page([
        'status' => 200,
        'routeType' => 'commodity_hub',
        'slug' => $hub['slug'],
        'h1' => $hub['h1'],
        'title' => $hub['title'],
        'description' => $hub['metaDescription'],
        'canonical' => TH_CANONICAL_ORIGIN . $hub['path'],
        'breadcrumbs' => [
            ['name' => 'Home', 'path' => '/'],
            ['name' => 'Wholesale Catalog', 'path' => '/shop'],
            ['name' => $hub['shortLabel'], 'path' => $hub['path']],
        ],
        'jsonLd' => [
            '@context' => 'https://schema.org',
            '@graph' => [
                [
                    '@type' => 'CollectionPage',
                    'name' => $hub['h1'],
                    'url' => TH_CANONICAL_ORIGIN . $hub['path'],
                    'description' => $hub['metaDescription'],
                ],
                [
                    '@type' => 'ItemList',
                    'numberOfItems' => count($listItems),
                    'itemListElement' => $listItems,
                ],
                [
                    '@type' => 'FAQPage',
                    'mainEntity' => $faqSchemaItems,
                ],
            ],
        ],
        'bodyHtml' => $body,
    ], $ds);
}

// Fallback: allow promoted demand hubs to resolve cleanly under /commodities/{slug} too
if (preg_match('#^/commodities/([a-z0-9-]+)$#i', $lowerPath, $m) && !isset($commodityHubs[strtolower($m[1])])) {
    $reqHubSlug = strtolower($m[1]);
    foreach (th_seo_load_promoted_hubs($ds) as $ph) {
        if ($ph['slug'] === $reqHubSlug) {
            $matches = th_seo_match_topic_entities($ds, $ph['topicKeyword']);
            $isIndexable = ($ph['status'] === 'active' && $matches['totalMatches'] >= 1);
            $metrics = th_seo_category_metrics($matches['products'], $matches['suppliers'], $matches['rfqs']);
            $canonical = TH_CANONICAL_ORIGIN . '/commodities/' . $ph['slug'];
            $summary = 'Commercial buyers source ' . $ph['topicKeyword'] . ' on Trade Heaven with ' . $metrics['productCount'] . ' listed products, ' . $metrics['supplierCount'] . ' approved suppliers, and ' . $metrics['rfqCount'] . ' open RFQs.';
            $body = '<main>'
                . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; ' . th_html_esc($ph['topicKeyword']) . '</nav>'
                . '<h1>' . th_html_esc($ph['h1']) . '</h1>'
                . '<section><h2>Direct Buyer Summary</h2><p>' . th_html_esc($summary) . '</p>'
                . '<p><a href="/?view=POST_BUY_REQUIREMENT&amp;category=' . rawurlencode($ph['topicKeyword']) . '"><strong>Post Free RFQ for ' . th_html_esc($ph['topicKeyword']) . '</strong></a> | <a href="/suppliers">Suppliers Directory</a></p></section>'
                . th_render_links_list('Matching Wholesale Products', array_map(function($p) {
                    return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel']];
                }, array_slice($matches['products'], 0, 24)))
                . th_render_sparse_rfq_cta($ph['topicKeyword'], count($matches['products']), $ph['topicKeyword'])
                . th_render_links_list('Approved Suppliers', array_map(function($s) {
                    return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['countryLabel']];
                }, array_slice($matches['suppliers'], 0, 12)))
                . th_render_links_list('Open Buyer RFQs', array_map(function($r) {
                    return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
                }, array_slice($matches['rfqs'], 0, 12)))
                . '</main>';
            th_render_page([
                'status' => 200,
                'routeType' => 'promoted_hub',
                'slug' => $ph['slug'],
                'h1' => $ph['h1'],
                'title' => $ph['title'],
                'description' => th_trunc($summary, 160),
                'canonical' => $canonical,
                'robots' => $isIndexable ? 'index, follow' : 'noindex, follow',
                'breadcrumbs' => [
                    ['name' => 'Home', 'path' => '/'],
                    ['name' => 'Wholesale Catalog', 'path' => '/shop'],
                    ['name' => $ph['topicKeyword'], 'path' => '/commodities/' . $ph['slug']],
                ],
                'bodyHtml' => $body,
            ], $ds);
        }
    }
}

// -----------------------------------------------------------------------------
// Route 2B: Combined EN590 / Jet Fuel A1 / ICUMSA 45 Hub (cross-linked to 3 standalone hubs)
// -----------------------------------------------------------------------------
if ($lowerPath === TH_EN590_HUB_PATH) {
    $matchRegex = '/\b(?:en\s*590|10\s*ppm|ulsd|gasoil|diesel\s*(?:fuel|oil|d2|en\s*590|10\s*ppm)|jet\s*(?:fuel\s*)?a-?1|aviation\s*(?:turbine\s*)?(?:fuel|kerosene)|jp54|icumsa\s*45|refined\s*(?:white\s*)?sugar|white\s*cane\s*sugar)\b/i';
    $excludeRegex = '/\b(?:generator|genset|water\s*pump|excavator|aircraft\s*engine|spares?|conveyor\s*belt|leather|sunflower\s*oil|copper\s*powder|sugar-?free|sugar\s*snap\s*peas?)\b/i';
    $matches = th_seo_match_topic_entities($ds, 'EN590 Jet Fuel ICUMSA Sugar', $matchRegex, $excludeRegex);
    $hubProds = array_slice($matches['products'], 0, 16);
    $hubRfqs = array_slice($matches['rfqs'], 0, 12);
    $listItems = [];
    $pos = 1;
    foreach ($hubProds as $hp) {
        $listItems[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $hp['name'], 'url' => TH_CANONICAL_ORIGIN . $hp['canonicalPath']];
    }

    $body = '<main>'
        . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; EN590 Diesel 10ppm, Jet Fuel A1 &amp; ICUMSA 45 Sugar</nav>'
        . '<h1>EN590 Diesel 10ppm, Jet Fuel A1 &amp; ICUMSA 45 Sugar — Global Wholesale Sourcing Hub</h1>'
        . '<section><h2>Direct Buyer Summary</h2><p>Trade Heaven connects verified commodity exporters, tank-storage mandate holders, and sugar mills with commercial importers sourcing EN590 10ppm ultra-low sulfur diesel (HS 2710.19), Jet Fuel A1 aviation turbine fuel (DEF STAN 91-091 / ASTM D1655), and ICUMSA 45 refined white cane sugar (HS 1701.99). Compare dedicated specification hubs below, review active listings, and post a free RFQ under FOB or CIF Incoterms 2020 with independent SGS/Intertek inspection.</p></section>'
        . th_render_links_list('Dedicated Single-Commodity Sourcing Hubs', [
            ['href' => '/commodities/en590-diesel-10ppm', 'label' => 'EN590 10ppm Diesel (ULSD) Suppliers & Specs', 'meta' => 'HS 2710.19 · Max 10 ppm Sulfur'],
            ['href' => '/commodities/jet-fuel-a1', 'label' => 'Jet Fuel A1 (Aviation Kerosene) Suppliers & Specs', 'meta' => 'DEF STAN 91-091 / ASTM D1655'],
            ['href' => '/commodities/icumsa-45-sugar', 'label' => 'ICUMSA 45 Refined White Sugar Suppliers & Specs', 'meta' => 'HS 1701.99 · Min 99.80% Polarization'],
        ])
        . '<section><h2>Technical Benchmark Specifications</h2>'
        . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
        . '<thead><tr><th>Commodity</th><th>HS Code / Standard</th><th>Key Parameters</th><th>Delivery Terms</th></tr></thead>'
        . '<tbody>'
        . '<tr><td><strong>EN590 Diesel 10ppm</strong></td><td>HS 2710.19 · EN 590</td><td>Sulfur max 10 ppm, Cetane min 51.0, Density 820–845 kg/m³</td><td>FOB / CIF / CFR / TTT / TTO</td></tr>'
        . '<tr><td><strong>Jet Fuel A1</strong></td><td>HS 2710.19 · ASTM D1655</td><td>Flash min 38°C, Freeze max -47°C, DEF STAN 91-091</td><td>FOB / CIF / CFR</td></tr>'
        . '<tr><td><strong>ICUMSA 45 Sugar</strong></td><td>HS 1701.99 · ICUMSA 45</td><td>Polarization min 99.80%, Moisture max 0.04%, Ash max 0.04%</td><td>50 kg PP bags / Bulk FOB &amp; CIF</td></tr>'
        . '</tbody></table></section>'
        . '<p><a href="/rfq"><strong>Request Bulk Quote (RFQ)</strong></a> | <a href="/shop">Browse Full Product Catalog</a> | <a href="/suppliers">View Suppliers Directory</a></p>'
        . th_render_links_list('Matching Commodity Listings on Trade Heaven', array_map(function($p) {
            return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel'] . ' • ' . $p['category']];
        }, $hubProds))
        . th_render_sparse_rfq_cta('EN590 Diesel, Jet Fuel A1 & ICUMSA 45 Sugar', count($hubProds), 'EN590 Diesel 10ppm')
        . th_render_links_list('Active Commodity Buyer RFQs', array_map(function($r) {
            return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => trim($r['quantity'] . ' ' . $r['unit']) . ' • ' . $r['countryLabel']];
        }, $hubRfqs))
        . '</main>';

    th_render_page([
        'status' => 200,
        'routeType' => 'commodity_hub',
        'slug' => 'en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar',
        'h1' => 'EN590 Diesel 10ppm, Jet Fuel A1 & ICUMSA 45 Sugar — Global Wholesale Sourcing Hub',
        'title' => 'EN590 Diesel 10ppm, Jet Fuel A1 & ICUMSA 45 Sugar Suppliers | Trade Heaven',
        'description' => 'Source wholesale EN590 Diesel 10ppm, Jet Fuel A1 aviation turbine fuel, and ICUMSA 45 refined cane sugar with dedicated spec hubs, SGS inspection procedures, and active RFQs on Trade Heaven.',
        'canonical' => TH_CANONICAL_ORIGIN . TH_EN590_HUB_PATH,
        'breadcrumbs' => [
            ['name' => 'Home', 'path' => '/'],
            ['name' => 'Wholesale Catalog', 'path' => '/shop'],
            ['name' => 'EN590, Jet Fuel A1 & ICUMSA 45 Sugar', 'path' => TH_EN590_HUB_PATH],
        ],
        'jsonLd' => [
            '@context' => 'https://schema.org',
            '@graph' => [
                ['@type' => 'CollectionPage', 'name' => 'EN590 Diesel 10ppm, Jet Fuel A1 & ICUMSA 45 Sugar Hub', 'url' => TH_CANONICAL_ORIGIN . TH_EN590_HUB_PATH],
                ['@type' => 'ItemList', 'numberOfItems' => count($listItems), 'itemListElement' => $listItems],
            ],
        ],
        'bodyHtml' => $body,
    ], $ds);
}

// -----------------------------------------------------------------------------
// Route 2C: Dynamic Promoted Demand Hubs (/hub/{slug})
// Auto-switches to noindex, follow if matching listings/RFQs drop below 2!
// -----------------------------------------------------------------------------
if (preg_match('#^/hub/([a-z0-9-]+)$#i', $lowerPath, $m)) {
    $reqHubSlug = strtolower($m[1]);
    $promotedHubs = th_seo_load_promoted_hubs($ds);
    $foundHub = null;
    foreach ($promotedHubs as $ph) {
        if ($ph['slug'] === $reqHubSlug) {
            $foundHub = $ph;
            break;
        }
    }
    if ($foundHub) {
        $matches = th_seo_match_topic_entities($ds, $foundHub['topicKeyword']);
        $isIndexable = ($foundHub['status'] === 'active' && $matches['totalMatches'] >= 2);
        $listItems = [];
        $pos = 1;
        foreach (array_slice($matches['products'], 0, 20) as $hp) {
            $listItems[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $hp['name'], 'url' => TH_CANONICAL_ORIGIN . $hp['canonicalPath']];
        }
        $summary = 'Buyers actively source ' . $foundHub['topicKeyword'] . ' on Trade Heaven under transparent FOB and CIF wholesale terms. Review ' . count($matches['products']) . ' matching catalog listings, ' . count($matches['suppliers']) . ' approved suppliers, and ' . count($matches['rfqs']) . ' open buyer inquiries below. Submit a free RFQ to receive direct verified quotes with personal contact details protected publicly.';
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; ' . th_html_esc($foundHub['topicKeyword']) . '</nav>'
            . '<h1>' . th_html_esc($foundHub['h1']) . '</h1>'
            . '<section><h2>Direct Buyer Summary</h2><p>' . th_html_esc($summary) . '</p>'
            . '<p><a href="/rfq"><strong>Request Bulk Quote (RFQ)</strong></a> | <a href="/suppliers">Suppliers Directory</a> | <a href="/shop">Full Catalog</a></p></section>'
            . th_render_links_list('Matching Wholesale Products', array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel']];
            }, array_slice($matches['products'], 0, 24)))
            . th_render_sparse_rfq_cta($foundHub['topicKeyword'], count($matches['products']), $foundHub['topicKeyword'])
            . th_render_links_list('Approved Suppliers', array_map(function($s) {
                return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['countryLabel']];
            }, array_slice($matches['suppliers'], 0, 12)))
            . th_render_links_list('Open Buyer RFQs', array_map(function($r) {
                return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
            }, array_slice($matches['rfqs'], 0, 12)))
            . '</main>';

        th_render_page([
            'status' => 200,
            'routeType' => 'promoted_hub',
            'slug' => $foundHub['slug'],
            'h1' => $foundHub['h1'],
            'title' => $foundHub['title'],
            'description' => th_trunc($summary, 160),
            'canonical' => TH_CANONICAL_ORIGIN . $foundHub['canonicalPath'],
            'robots' => $isIndexable ? 'index, follow' : 'noindex, follow',
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Wholesale Catalog', 'path' => '/shop'],
                ['name' => $foundHub['topicKeyword'], 'path' => $foundHub['canonicalPath']],
            ],
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    ['@type' => 'CollectionPage', 'name' => $foundHub['h1'], 'url' => TH_CANONICAL_ORIGIN . $foundHub['canonicalPath']],
                    ['@type' => 'ItemList', 'numberOfItems' => count($listItems), 'itemListElement' => $listItems],
                ],
            ],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 3A: Dedicated Company Product Catalog (/company/{slug}/products)
// -----------------------------------------------------------------------------
if (preg_match('#^/company/([a-z0-9][a-z0-9-]*)/products$#i', $lowerPath, $m)) {
    $reqSlug = strtolower($m[1]);
    $sup = null;
    if (isset($ds['supBySlug'][$reqSlug])) {
        $sup = $ds['suppliers'][$ds['supBySlug'][$reqSlug]];
    } elseif (isset($ds['supById'][$reqSlug])) {
        th_redirect_301($ds['suppliers'][$ds['supById'][$reqSlug]]['canonicalPath'] . '/products');
    }
    if ($sup) {
        $canonical = TH_CANONICAL_ORIGIN . $sup['canonicalPath'] . '/products';
        $prods = $sup['linkedProducts'];
        $prodCards = '';
        $itemListElems = [];
        $pos = 1;
        foreach ($prods as $p) {
            $metaParts = [];
            if (!empty($p['moq']) && $p['moq'] !== '0') $metaParts[] = 'MOQ: ' . trim($p['moq'] . ' ' . $p['unit']);
            if (!empty($p['price']) && $p['price'] !== '0') $metaParts[] = 'Price: ' . $p['price'];
            if (!empty($p['incoterms'])) $metaParts[] = 'Terms: ' . $p['incoterms'];
            $prodCards .= '<li><a href="' . th_html_esc($p['canonicalPath']) . '"><strong>' . th_html_esc($p['name']) . '</strong></a>'
                . (!empty($metaParts) ? ' — ' . th_html_esc(implode(' · ', $metaParts)) : '')
                . '</li>';
            $itemListElems[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $p['name'], 'url' => TH_CANONICAL_ORIGIN . $p['canonicalPath']];
        }
        $isIndexable = ($sup['indexable'] && count($prods) >= 1);
        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/suppliers">Suppliers</a> &raquo; <a href="' . th_html_esc($sup['canonicalPath']) . '">' . th_html_esc($sup['name']) . '</a> &raquo; Products</nav>'
            . '<h1>' . th_html_esc($sup['name']) . ' — Product Catalog (' . count($prods) . ' Listings)</h1>'
            . '<p>Browse all active wholesale listings published by <a href="' . th_html_esc($sup['canonicalPath']) . '">' . th_html_esc($sup['name']) . '</a> (' . th_html_esc($sup['countryLabel']) . '). <a href="/verify/' . th_html_esc($sup['slug']) . '">View Verification Record</a>.</p>'
            . (!empty($prodCards) ? '<ul>' . $prodCards . '</ul>' : '<p>No active wholesale products are listed yet for this supplier. <a href="/rfq">Post a direct RFQ inquiry</a>.</p>')
            . '<p><a href="' . th_html_esc($sup['canonicalPath']) . '">&larr; Back to ' . th_html_esc($sup['name']) . ' Profile</a> | <a href="/verify/' . th_html_esc($sup['slug']) . '">Verification Status</a></p>'
            . '</main>';

        th_render_page([
            'status' => 200,
            'routeType' => 'company_products',
            'slug' => $sup['slug'],
            'h1' => $sup['name'] . ' — Product Catalog',
            'title' => $sup['name'] . ' Products & Catalog',
            'description' => th_trunc('Explore ' . count($prods) . ' wholesale product listings from ' . $sup['name'] . ' in ' . $sup['countryLabel'] . ' on Trade Heaven.', 160),
            'canonical' => $canonical,
            'robots' => $isIndexable ? 'index, follow' : 'noindex, follow',
            'ogImage' => TH_CANONICAL_ORIGIN . '/og-card.php?type=products&slug=' . rawurlencode($sup['slug']),
            'ogImageAlt' => $sup['name'] . ' Product Catalog on Trade Heaven',
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Suppliers', 'path' => '/suppliers'],
                ['name' => $sup['name'], 'path' => $sup['canonicalPath']],
                ['name' => 'Products', 'path' => $sup['canonicalPath'] . '/products'],
            ],
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    ['@type' => 'CollectionPage', 'name' => $sup['name'] . ' Product Catalog', 'url' => $canonical],
                    ['@type' => 'ItemList', 'numberOfItems' => count($itemListElems), 'itemListElement' => $itemListElems],
                ],
            ],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 3B: Public KYB & Trade Assurance Verification (/verify/{slug})
// -----------------------------------------------------------------------------
if (preg_match('#^/verify/([a-z0-9][a-z0-9-]*)$#i', $lowerPath, $m)) {
    $reqSlug = strtolower($m[1]);
    $sup = null;
    if (isset($ds['supBySlug'][$reqSlug])) {
        $sup = $ds['suppliers'][$ds['supBySlug'][$reqSlug]];
    } elseif (isset($ds['supById'][$reqSlug])) {
        th_redirect_301('/verify/' . $ds['suppliers'][$ds['supById'][$reqSlug]]['slug']);
    }
    if ($sup) {
        $canonical = TH_CANONICAL_ORIGIN . '/verify/' . $sup['slug'];
        $sameAs = function_exists('th_social_extract_same_as')
            ? th_social_extract_same_as($sup['socialLinks'] ?? [], (string)($sup['website'] ?? ''))
            : [];
        $socialHtml = '';
        if (!empty($sameAs)) {
            $links = array_map(function($u) {
                $host = preg_replace('/^www\./i', '', (string)(parse_url($u, PHP_URL_HOST) ?: $u));
                return '<li><a href="' . th_html_esc($u) . '" target="_blank" rel="noopener noreferrer">' . th_html_esc($host) . '</a></li>';
            }, $sameAs);
            $socialHtml = '<section><h2>Verified Public Web &amp; Social Profiles</h2><ul>' . implode('', $links) . '</ul></section>';
        }
        $rows = '<tr><th>Company Name</th><td>' . th_html_esc($sup['name']) . '</td></tr>'
            . '<tr><th>Verification Status</th><td>' . (!empty($sup['verified']) ? 'Verified Active Supplier Record' : 'Active Supplier Listing') . '</td></tr>'
            . '<tr><th>Country / Origin</th><td>' . th_html_esc($sup['countryLabel']) . '</td></tr>'
            . '<tr><th>Primary Sector</th><td>' . th_html_esc($sup['category']) . '</td></tr>'
            . '<tr><th>Member Record Date</th><td>' . th_html_esc((string)($sup['memberSince'] ?? $sup['lastmod'])) . '</td></tr>'
            . (!empty($sup['tier']) ? '<tr><th>Membership Tier</th><td>' . th_html_esc($sup['tier']) . '</td></tr>' : '')
            . (!empty($sup['assuranceLimit']) && is_numeric($sup['assuranceLimit']) && (float)$sup['assuranceLimit'] > 0 ? '<tr><th>Assurance Limit (USD)</th><td>$' . number_format((float)$sup['assuranceLimit']) . '</td></tr>' : '')
            . '<tr><th>Published Products</th><td>' . count($sup['linkedProducts']) . '</td></tr>';

        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/suppliers">Suppliers</a> &raquo; <a href="' . th_html_esc($sup['canonicalPath']) . '">' . th_html_esc($sup['name']) . '</a> &raquo; Verification</nav>'
            . '<h1>Is ' . th_html_esc($sup['name']) . ' Verified? — Trade Heaven KYB Record</h1>'
            . '<p>Public verification summary for <strong>' . th_html_esc($sup['name']) . '</strong> (' . th_html_esc($sup['countryLabel']) . '). All fields below reflect strictly stored Trade Heaven records.</p>'
            . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">' . $rows . '</table>'
            . $socialHtml
            . '<section><h2>Buyer Due-Diligence Links</h2><ul>'
            . '<li><a href="' . th_html_esc($sup['canonicalPath']) . '">View Full Company Profile</a></li>'
            . (!empty($sup['linkedProducts']) ? '<li><a href="' . th_html_esc($sup['canonicalPath']) . '/products">View All ' . count($sup['linkedProducts']) . ' Published Products</a></li>' : '')
            . '<li><a href="/verification-standards">Read Trade Heaven Verification Standards</a></li>'
            . '<li><a href="/trade-assurance">Trade Assurance &amp; Escrow Guidance</a></li>'
            . '</ul></section></main>';

        $org = [
            '@type' => 'Organization',
            '@id' => TH_CANONICAL_ORIGIN . $sup['canonicalPath'] . '#organization',
            'name' => $sup['name'],
            'url' => TH_CANONICAL_ORIGIN . $sup['canonicalPath'],
            'description' => th_trunc($sup['publicDescription'], 320),
        ];
        if (!empty($sameAs)) $org['sameAs'] = $sameAs;

        th_render_page([
            'status' => 200,
            'routeType' => 'verify_company',
            'slug' => $sup['slug'],
            'h1' => 'Is ' . $sup['name'] . ' Verified? — Trade Heaven KYB Record',
            'title' => 'Verify ' . $sup['name'] . ' KYB Status',
            'description' => th_trunc('Check Trade Heaven verification status, export profile, and public links for ' . $sup['name'] . ' in ' . $sup['countryLabel'] . '.', 160),
            'canonical' => $canonical,
            'robots' => $sup['indexable'] ? 'index, follow' : 'noindex, follow',
            'ogImage' => TH_CANONICAL_ORIGIN . '/og-card.php?type=verify&slug=' . rawurlencode($sup['slug']),
            'ogImageAlt' => 'Verification status for ' . $sup['name'],
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Suppliers', 'path' => '/suppliers'],
                ['name' => $sup['name'], 'path' => $sup['canonicalPath']],
                ['name' => 'Verification', 'path' => '/verify/' . $sup['slug']],
            ],
            'jsonLd' => ['@context' => 'https://schema.org', '@graph' => [$org]],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 3C: Company Profile (/company/{slug}) — Full Entity, Social Reflection & FAQ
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
        $locLabel = th_seo_dedupe_location($sup['city'] ?? '', $sup['countryLabel'] ?? '');
        $prods = array_slice($sup['linkedProducts'], 0, 20);
        $countryLink = ($sup['countrySlug'] !== '' && $sup['countrySlug'] !== 'global')
            ? '/suppliers/' . th_seo_slugify($sup['category'] ?: 'wholesale') . '/' . $sup['countrySlug']
            : '/suppliers';
        $canonical = TH_CANONICAL_ORIGIN . $sup['canonicalPath'];

        $sameAs = function_exists('th_social_extract_same_as')
            ? th_social_extract_same_as($sup['socialLinks'] ?? [], (string)($sup['website'] ?? ''))
            : [];

        // Official Web & Social Media Bar (gracefully hidden if none exist yet)
        $socialBarHtml = '';
        $socialAnchors = [];
        $slMap = is_array($sup['socialLinks'] ?? null) ? $sup['socialLinks'] : [];
        $slInner = is_array($slMap['links'] ?? null) ? $slMap['links'] : [];
        $presets = function_exists('th_social_presets') ? th_social_presets() : [];
        foreach ($presets as $pk => $pm) {
            $entry = $slMap[$pk] ?? ($slInner[$pk] ?? null);
            if (empty($entry)) continue;
            $u = is_array($entry) ? (string)($entry['url'] ?? '') : (string)$entry;
            if ($u === '') continue;
            if (preg_match('#^https://#i', $u)) {
                $socialAnchors[] = '<a href="' . th_html_esc($u) . '" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin:3px 6px 3px 0;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;text-decoration:none;color:#0f172a;font-size:13px">' . th_html_esc($pm['label']) . '</a>';
            } else {
                $socialAnchors[] = '<span style="display:inline-block;margin:3px 6px 3px 0;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px">' . th_html_esc($pm['label'] . ': ' . $u) . '</span>';
            }
        }
        if (!empty($slMap['custom']) && is_array($slMap['custom'])) {
            foreach ($slMap['custom'] as $cr) {
                $platLabel = trim((string)($cr['platform'] ?? ($cr['label'] ?? '')));
                if (!is_array($cr) || $platLabel === '' || empty($cr['url'])) continue;
                $cu = (string)$cr['url'];
                if (preg_match('#^https://#i', $cu)) {
                    $socialAnchors[] = '<a href="' . th_html_esc($cu) . '" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin:3px 6px 3px 0;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;text-decoration:none;color:#0f172a;font-size:13px">' . th_html_esc($platLabel) . '</a>';
                } else {
                    $socialAnchors[] = '<span style="display:inline-block;margin:3px 6px 3px 0;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px">' . th_html_esc($platLabel . ': ' . $cu) . '</span>';
                }
            }
        }
        if (!empty($socialAnchors)) {
            $socialBarHtml = '<section aria-label="Official Web and Social Profiles"><h2>Official Web &amp; Social Media</h2><p>' . implode('', $socialAnchors) . '</p></section>';
        }

        // Auto-Fetched Media Reflection
        $mediaHtml = '';
        $sMeta = is_array($sup['socialMeta'] ?? null) ? $sup['socialMeta'] : [];
        if (!empty($sMeta['website']['description'])) {
            $wUrl = (string)($sMeta['website']['url'] ?? '');
            $mediaHtml .= '<section><h2>From Official Website</h2><p>' . th_html_esc(th_trunc((string)$sMeta['website']['description'], 320)) . '</p>'
                . ($wUrl !== '' ? '<p><a href="' . th_html_esc($wUrl) . '" target="_blank" rel="noopener noreferrer">' . th_html_esc($wUrl) . '</a></p>' : '')
                . '</section>';
        }
        $sFeed = is_array($sup['socialFeedCache'] ?? null) ? $sup['socialFeedCache'] : [];
        if (!empty($sFeed['youtubeVideos']) && is_array($sFeed['youtubeVideos'])) {
            $ytCards = [];
            foreach (array_slice($sFeed['youtubeVideos'], 0, 6) as $v) {
                if (!is_array($v) || empty($v['url']) || empty($v['title'])) continue;
                $ytCards[] = '<li><a href="' . th_html_esc((string)$v['url']) . '" target="_blank" rel="noopener noreferrer">' . th_html_esc((string)$v['title']) . '</a></li>';
            }
            if (!empty($ytCards)) {
                $mediaHtml .= '<section><h2>Latest Videos from ' . th_html_esc($sup['name']) . '</h2><ul>' . implode('', $ytCards) . '</ul></section>';
            }
        }
        if (!empty($sFeed['metaPosts']) && is_array($sFeed['metaPosts'])) {
            $mCards = [];
            foreach (array_slice($sFeed['metaPosts'], 0, 4) as $mp) {
                if (!is_array($mp) || empty($mp['url'])) continue;
                $mCards[] = '<li><a href="' . th_html_esc((string)$mp['url']) . '" target="_blank" rel="noopener noreferrer">' . th_html_esc((string)($mp['title'] ?? 'Featured Social Update')) . '</a></li>';
            }
            if (!empty($mCards)) {
                $mediaHtml .= '<section><h2>Featured Social Updates</h2><ul>' . implode('', $mCards) . '</ul></section>';
            }
        }

        // Export Snapshot Table (real stored DB fields only)
        $snapRows = '<tr><th>Company Name</th><td>' . th_html_esc($sup['name']) . '</td></tr>'
            . '<tr><th>Country / Location</th><td>' . th_html_esc($locLabel) . '</td></tr>';
        if (!empty($sup['loadPort'])) $snapRows .= '<tr><th>Load Port</th><td>' . th_html_esc($sup['loadPort']) . '</td></tr>';
        if (!empty($sup['businessType'])) $snapRows .= '<tr><th>Business Type</th><td>' . th_html_esc($sup['businessType']) . '</td></tr>';
        $snapRows .= '<tr><th>Primary Sector</th><td>' . th_html_esc($sup['category']) . '</td></tr>';
        if (!empty($sup['incoterms'])) $snapRows .= '<tr><th>Supported Incoterms</th><td>' . th_html_esc($sup['incoterms']) . '</td></tr>';
        if (!empty($sup['tier'])) $snapRows .= '<tr><th>Verification Tier</th><td>' . th_html_esc($sup['tier']) . '</td></tr>';
        if (!empty($sup['establishedYear']) && is_numeric($sup['establishedYear'])) $snapRows .= '<tr><th>Year Established</th><td>' . th_html_esc($sup['establishedYear']) . '</td></tr>';
        $snapRows .= '<tr><th>Active Products Count</th><td>' . count($sup['linkedProducts']) . '</td></tr>';

        // Factual FAQ Accordion (paired 1-to-1 with FAQPage JSON-LD)
        $faqItems = [
            [
                'Where is ' . $sup['name'] . ' located?',
                $sup['name'] . ' is listed as a supplier based in ' . $locLabel . ' on Trade Heaven.',
            ],
            [
                'What primary products or sector does ' . $sup['name'] . ' supply?',
                $sup['name'] . ' operates in the ' . $sup['category'] . ' sector with ' . count($sup['linkedProducts']) . ' active product listing(s) on Trade Heaven.',
            ],
            [
                'How can buyers verify ' . $sup['name'] . ' before requesting a quote?',
                'Review the public KYB summary at tradeheaven.net/verify/' . $sup['slug'] . ', confirm official linked web/social profiles, and submit a direct RFQ inquiry through Trade Heaven.',
            ],
        ];
        if (!empty($sup['incoterms'])) {
            $faqItems[] = [
                'Which Incoterms are listed for ' . $sup['name'] . '?',
                'Stored export profile terms include ' . $sup['incoterms'] . '. Buyers should confirm final shipping and inspection terms in writing.',
            ];
        }
        $faqHtml = '';
        $faqSchemaItems = [];
        foreach ($faqItems as $f) {
            $faqHtml .= '<details style="margin:8px 0;padding:8px 12px;border:1px solid #cbd5e1;border-radius:6px"><summary style="cursor:pointer;font-weight:600">' . th_html_esc($f[0]) . '</summary><p style="margin:8px 0 0">' . th_html_esc($f[1]) . '</p></details>';
            $faqSchemaItems[] = ['@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]]];
        }

        $itemListElems = [];
        $pos = 1;
        foreach ($prods as $p) {
            $itemListElems[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $p['name'], 'url' => TH_CANONICAL_ORIGIN . $p['canonicalPath']];
        }

        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/suppliers">Suppliers</a> &raquo; ' . th_html_esc($sup['name']) . '</nav>'
            . '<h1>' . th_html_esc($sup['name']) . ' — Verified Supplier in ' . th_html_esc($locLabel) . '</h1>'
            . '<p>' . th_html_esc($sup['publicDescription']) . '</p>'
            . '<p><a href="' . th_html_esc($sup['canonicalPath']) . '/products"><strong>Browse All Products (' . count($sup['linkedProducts']) . ')</strong></a> | <a href="/verify/' . th_html_esc($sup['slug']) . '"><strong>Public KYB Verification Record</strong></a> | <a href="/rfq">Post a Buyer RFQ</a></p>'
            . '<section><h2>Company Profile &amp; Export Snapshot</h2><table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">' . $snapRows . '</table></section>'
            . $socialBarHtml
            . $mediaHtml
            . th_render_links_list('Catalog Products from ' . $sup['name'], array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['category']];
            }, $prods))
            . '<section><h2>Frequently Asked Questions</h2>' . $faqHtml . '</section>'
            . th_render_links_list('Related Suppliers & Hubs', [
                ['href' => $countryLink, 'label' => 'More ' . $sup['category'] . ' Suppliers in ' . $sup['countryLabel']],
                ['href' => '/category/' . th_seo_slugify($sup['category']), 'label' => $sup['category'] . ' Wholesale Catalog'],
                ['href' => '/verify/' . $sup['slug'], 'label' => 'Verify ' . $sup['name']],
                ['href' => $sup['canonicalPath'] . '/products', 'label' => $sup['name'] . ' Full Product Catalog'],
                ['href' => '/rfq', 'label' => 'Post a Buyer RFQ'],
            ])
            . '</main>';

        $org = [
            '@type' => 'Organization',
            '@id' => $canonical . '#organization',
            'name' => $sup['name'],
            'url' => $canonical,
            'description' => th_trunc($sup['publicDescription'], 320),
            'address' => array_filter([
                '@type' => 'PostalAddress',
                'addressCountry' => $sup['countryLabel'],
                'addressLocality' => ($sup['city'] !== '' && strcasecmp($sup['city'], $sup['countryLabel']) !== 0) ? $sup['city'] : null,
            ]),
        ];
        if ($sup['logo'] !== '') $org['logo'] = $sup['logo'];
        if (!empty($sameAs)) $org['sameAs'] = $sameAs;

        $graph = [$org];
        if (!empty($itemListElems)) {
            $graph[] = ['@type' => 'ItemList', 'numberOfItems' => count($itemListElems), 'itemListElement' => $itemListElems];
        }
        $graph[] = ['@type' => 'FAQPage', 'mainEntity' => $faqSchemaItems];

        th_render_page([
            'status' => 200,
            'routeType' => 'company',
            'slug' => $sup['slug'],
            'supplierId' => $sup['id'],
            'h1' => $sup['name'] . ' — Verified Supplier in ' . $locLabel,
            'title' => $sup['name'] . ' — ' . $sup['countryLabel'],
            'description' => th_trunc($sup['publicDescription'], 160),
            'canonical' => $canonical,
            'robots' => $sup['indexable'] ? 'index, follow' : 'noindex, follow',
            'ogImage' => TH_CANONICAL_ORIGIN . '/og-card.php?type=company&slug=' . rawurlencode($sup['slug']),
            'ogImageAlt' => $sup['name'] . ' — Verified Supplier on Trade Heaven',
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Suppliers', 'path' => '/suppliers'],
                ['name' => $sup['name'], 'path' => $sup['canonicalPath']],
            ],
            'jsonLd' => ['@context' => 'https://schema.org', '@graph' => $graph],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 4: Product Detail (/product/{slug})
// -----------------------------------------------------------------------------
if (preg_match('#^/product/([a-z0-9][a-z0-9-]*)$#i', $lowerPath, $m)) {
    $reqSlug = strtolower($m[1]);
    $prod = null;
    if (isset($ds['prodBySlug'][$reqSlug])) $prod = $ds['products'][$ds['prodBySlug'][$reqSlug]];
    elseif (isset($ds['prodById'][$reqSlug])) th_redirect_301($ds['products'][$ds['prodById'][$reqSlug]]['canonicalPath']);
    if ($prod) {
        $canonical = TH_CANONICAL_ORIGIN . $prod['canonicalPath'];
        $related = array_slice(array_values(array_filter($ds['products'], function($p) use ($prod) {
            return $p['categorySlug'] === $prod['categorySlug'] && $p['slug'] !== $prod['slug'];
        })), 0, 6);
        $summaryParts = [
            'Wholesale ' . $prod['name'] . ' is listed under ' . $prod['category'] . ' on Trade Heaven from ' . $prod['originLabel'] . ' by ' . $prod['supplierName'] . '.',
        ];
        if (!empty($prod['moq']) && $prod['moq'] !== '0') {
            $summaryParts[] = 'Listed minimum order quantity is ' . trim($prod['moq'] . ' ' . $prod['unit']) . '.';
        }
        if (!empty($prod['incoterms'])) {
            $summaryParts[] = 'Supported delivery terms: ' . $prod['incoterms'] . '.';
        }
        $summaryParts[] = 'Buyers can verify specifications, compare sibling suppliers, and submit a direct RFQ inquiry with personal contact details protected publicly.';
        $quickOverview = implode(' ', $summaryParts);
        $summary = $prod['description'] !== '' ? $prod['description'] : $quickOverview;

        $supHtml = $prod['supplierSlug'] !== ''
            ? '<a href="/company/' . th_html_esc($prod['supplierSlug']) . '">' . th_html_esc($prod['supplierName']) . '</a>'
            : th_html_esc($prod['supplierName']);
        $countrySlugProd = th_seo_slugify((string)($prod['originLabel'] ?? ''), '');
        $corridorHtml = ($countrySlugProd !== '' && $countrySlugProd !== 'global')
            ? '<a href="/suppliers/' . th_html_esc($prod['categorySlug']) . '/' . th_html_esc($countrySlugProd) . '">' . th_html_esc($prod['category'] . ' Suppliers in ' . $prod['originLabel']) . '</a>'
            : '<a href="/suppliers">Browse Suppliers Directory</a>';

        $specRowsHtml = '<tr><th>Category</th><td><a href="/category/' . th_html_esc($prod['categorySlug']) . '">' . th_html_esc($prod['category']) . '</a></td></tr>'
            . '<tr><th>Origin</th><td>' . th_html_esc($prod['originLabel']) . '</td></tr>'
            . '<tr><th>Supplier</th><td>' . $supHtml . '</td></tr>'
            . '<tr><th>Supplier Status</th><td>Approved Listing on Trade Heaven</td></tr>';
        if (!empty($prod['moq']) && $prod['moq'] !== '0') {
            $specRowsHtml .= '<tr><th>Minimum Order (MOQ)</th><td>' . th_html_esc(trim($prod['moq'] . ' ' . $prod['unit'])) . '</td></tr>';
        }
        if (!empty($prod['price']) && $prod['price'] !== '0') {
            $specRowsHtml .= '<tr><th>Indicative Price</th><td>' . th_html_esc((string)$prod['price']) . '</td></tr>';
        }
        if (!empty($prod['incoterms'])) {
            $specRowsHtml .= '<tr><th>Incoterms</th><td>' . th_html_esc((string)$prod['incoterms']) . '</td></tr>';
        }
        if (!empty($prod['packaging'])) {
            $specRowsHtml .= '<tr><th>Packaging</th><td>' . th_html_esc((string)$prod['packaging']) . '</td></tr>';
        }
        if (!empty($prod['leadTimeDays']) && (int)$prod['leadTimeDays'] > 0) {
            $specRowsHtml .= '<tr><th>Lead Time</th><td>' . (int)$prod['leadTimeDays'] . ' days</td></tr>';
        }

        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; <a href="/category/' . th_html_esc($prod['categorySlug']) . '">' . th_html_esc($prod['category']) . '</a> &raquo; ' . th_html_esc($prod['name']) . '</nav>'
            . '<h1>' . th_html_esc($prod['name']) . '</h1>'
            . '<section aria-label="Quick Spec Overview"><h2>Quick Spec Overview</h2><p>' . th_html_esc($quickOverview) . '</p></section>'
            . ($prod['description'] !== '' ? '<section><h2>Listing Details</h2><p>' . th_html_esc($prod['description']) . '</p></section>' : '')
            . '<section><h2>Product Attributes &amp; Export Terms</h2>'
            . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">' . $specRowsHtml . '</table></section>'
            . '<p><a href="/?view=POST_BUY_REQUIREMENT&amp;category=' . rawurlencode($prod['category']) . '"><strong>Request Bulk Quote (RFQ) for ' . th_html_esc($prod['category']) . '</strong></a> | ' . $corridorHtml . ' | <a href="/category/' . th_html_esc($prod['categorySlug']) . '">More ' . th_html_esc($prod['category']) . '</a></p>'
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
            'routeType' => 'product',
            'slug' => $prod['slug'],
            'productId' => $prod['id'],
            'h1' => $prod['name'],
            'title' => th_trunc($prod['name'], 48) . ' | Trade Heaven',
            'description' => th_trunc($summary, 160),
            'canonical' => $canonical,
            'ogType' => 'product',
            'ogImage' => $prod['image'] !== '' ? $prod['image'] : (TH_CANONICAL_ORIGIN . '/og-card.php?type=product&slug=' . rawurlencode($prod['slug'])),
            'ogImageAlt' => $prod['name'] . ' — Trade Heaven Wholesale',
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Wholesale Catalog', 'path' => '/shop'],
                ['name' => $prod['category'], 'path' => '/category/' . $prod['categorySlug']],
                ['name' => $prod['name'], 'path' => $prod['canonicalPath']],
            ],
            'jsonLd' => ['@context' => 'https://schema.org', '@graph' => [$productSchema]],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 5: Category Hub (/category/{slug}) — Universal Auto-SEO & AI-Citation Layout
// Auto-flips to noindex, follow when 0 active products, suppliers, and RFQs exist.
// -----------------------------------------------------------------------------
if (preg_match('#^/category/([a-z0-9][a-z0-9-]*)$#i', $lowerPath, $m)) {
    $cs = strtolower($m[1]);
    if (isset($ds['categories'][$cs])) {
        $cat = $ds['categories'][$cs];
        $allCatProds = array_values(array_filter($ds['products'], function($p) use ($cs) { return $p['categorySlug'] === $cs; }));
        $allCatSups = array_values(array_filter($ds['suppliers'], function($s) use ($cs) {
            return !empty($s['indexable']) && th_seo_slugify((string)($s['category'] ?? ''), '') === $cs;
        }));
        $allCatRfqs = array_values(array_filter($ds['rfqs'], function($r) use ($cs) { return $r['categorySlug'] === $cs && !$r['isExpired']; }));
        $metrics = th_seo_category_metrics($allCatProds, $allCatSups, $allCatRfqs);
        $isIndexable = ($metrics['productCount'] + $metrics['supplierCount'] + $metrics['rfqCount']) >= 1;

        $catProds = array_slice($allCatProds, 0, 30);
        $catSups = array_slice($allCatSups, 0, 15);
        $catRfqs = array_slice($allCatRfqs, 0, 12);
        $canonical = TH_CANONICAL_ORIGIN . $cat['canonicalPath'];
        $items = [];
        $pos = 1;
        foreach ($catProds as $cp) {
            $items[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $cp['name'], 'url' => TH_CANONICAL_ORIGIN . $cp['canonicalPath']];
        }

        $originText = !empty($metrics['origins']) ? (' Active sourcing origins include ' . implode(', ', $metrics['origins']) . '.') : '';
        $moqText = $metrics['moqRange'] !== '' ? (' Listed MOQ range: ' . $metrics['moqRange'] . '.') : '';
        $priceText = $metrics['priceRange'] !== '' ? (' Indicative listed pricing: ' . $metrics['priceRange'] . '.') : '';
        $catSummary = 'Trade Heaven connects commercial buyers with ' . $metrics['productCount'] . ' listed ' . $cat['name'] . ' products, ' . $metrics['supplierCount'] . ' approved suppliers, and ' . $metrics['rfqCount'] . ' open buyer RFQs.' . $originText . $moqText . $priceText . ' Compare specifications and submit a free RFQ with buyer contact details protected publicly.';

        $tradeTableRows = '<tr><th>Active Products</th><td>' . $metrics['productCount'] . '</td></tr>'
            . '<tr><th>Approved Suppliers</th><td>' . $metrics['supplierCount'] . '</td></tr>'
            . '<tr><th>Open Buyer RFQs</th><td>' . $metrics['rfqCount'] . '</td></tr>';
        if (!empty($metrics['origins'])) {
            $tradeTableRows .= '<tr><th>Listed Origins</th><td>' . th_html_esc(implode(', ', $metrics['origins'])) . '</td></tr>';
        }
        if ($metrics['moqRange'] !== '') {
            $tradeTableRows .= '<tr><th>Listed MOQ Range</th><td>' . th_html_esc($metrics['moqRange']) . '</td></tr>';
        }
        if ($metrics['priceRange'] !== '') {
            $tradeTableRows .= '<tr><th>Indicative Price Range</th><td>' . th_html_esc($metrics['priceRange']) . '</td></tr>';
        }
        if (!empty($metrics['incoterms'])) {
            $tradeTableRows .= '<tr><th>Listed Incoterms</th><td>' . th_html_esc(implode(', ', $metrics['incoterms'])) . '</td></tr>';
        }

        $faqItems = [
            [
                'How many ' . $cat['name'] . ' products and suppliers are currently listed on Trade Heaven?',
                'There are currently ' . $metrics['productCount'] . ' listed products, ' . $metrics['supplierCount'] . ' approved suppliers, and ' . $metrics['rfqCount'] . ' open buyer RFQs in ' . $cat['name'] . ' on Trade Heaven.',
            ],
            [
                'What is the difference between FOB and CIF terms when sourcing ' . $cat['name'] . '?',
                'Under FOB (Free On Board), the buyer arranges ocean or air freight and insurance once cargo crosses the load port vessel rail. Under CIF (Cost, Insurance & Freight), the seller arranges main carriage and marine insurance to the destination port.',
            ],
            [
                'How do I request verified wholesale quotes for ' . $cat['name'] . '?',
                'Submit a free Request for Quotation (RFQ) specifying quantity, target Incoterms, and destination port. Buyer emails, phone numbers, and personal names stay redacted on public listings.',
            ],
        ];
        $faqHtml = '';
        $faqSchemaItems = [];
        foreach ($faqItems as $f) {
            $faqHtml .= '<details style="margin:8px 0;padding:8px 12px;border:1px solid #cbd5e1;border-radius:6px"><summary style="cursor:pointer;font-weight:600">' . th_html_esc($f[0]) . '</summary><p style="margin:8px 0 0">' . th_html_esc($f[1]) . '</p></details>';
            $faqSchemaItems[] = ['@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]]];
        }

        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/shop">Wholesale Catalog</a> &raquo; ' . th_html_esc($cat['name']) . '</nav>'
            . '<h1>Wholesale ' . th_html_esc($cat['name']) . ' Suppliers &amp; Products</h1>'
            . '<section aria-label="Direct Buyer Summary"><h2>Direct Buyer Summary</h2><p>' . th_html_esc($catSummary) . '</p>'
            . '<p><a href="/?view=POST_BUY_REQUIREMENT&amp;category=' . rawurlencode($cat['name']) . '"><strong>Post Free RFQ for ' . th_html_esc($cat['name']) . '</strong></a> | <a href="/suppliers">Browse Suppliers Directory</a></p></section>'
            . '<section><h2>Live Trade &amp; Spec Summary</h2>'
            . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">' . $tradeTableRows . '</table></section>'
            . '<section><h2>FOB vs. CIF Sourcing Guide</h2>'
            . '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">'
            . '<thead><tr><th>Aspect</th><th>FOB (Free On Board)</th><th>CIF (Cost, Insurance &amp; Freight)</th></tr></thead>'
            . '<tbody><tr><td>Freight Responsibility</td><td>Buyer books ocean/air freight</td><td>Seller arranges freight &amp; marine insurance</td></tr>'
            . '<tr><td>Risk Transfer</td><td>Loaded on vessel at origin port</td><td>Loaded on vessel; seller insures to destination port</td></tr>'
            . '<tr><td>Inspection</td><td>SGS / Intertek pre-shipment at load port</td><td>Origin Q&amp;Q plus arrival documentation</td></tr></tbody></table></section>'
            . th_render_links_list('Published ' . $cat['name'] . ' Listings', array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel']];
            }, $catProds))
            . th_render_sparse_rfq_cta($cat['name'], count($catProds), $cat['name'])
            . th_render_links_list('Approved ' . $cat['name'] . ' Suppliers', array_map(function($s) {
                return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['countryLabel']];
            }, $catSups))
            . th_render_links_list('Active ' . $cat['name'] . ' Buyer RFQs', array_map(function($r) {
                return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
            }, $catRfqs))
            . '<section><h2>Frequently Asked Questions</h2>' . $faqHtml . '</section>'
            . th_render_links_list('Sibling Wholesale Categories', array_slice($catLinkItems, 0, 8))
            . '</main>';

        th_render_page([
            'status' => 200,
            'routeType' => 'category',
            'slug' => $cs,
            'h1' => 'Wholesale ' . $cat['name'] . ' Suppliers & Products',
            'title' => th_trunc($cat['name'], 40) . ' — Wholesale Suppliers & Products | Trade Heaven',
            'description' => th_trunc($catSummary, 160),
            'canonical' => $canonical,
            'robots' => $isIndexable ? 'index, follow' : 'noindex, follow',
            'ogImage' => $cat['image'] !== '' ? $cat['image'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Wholesale Catalog', 'path' => '/shop'],
                ['name' => $cat['name'], 'path' => $cat['canonicalPath']],
            ],
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    ['@type' => 'CollectionPage', 'name' => $cat['name'] . ' Wholesale Marketplace', 'url' => $canonical],
                    ['@type' => 'ItemList', 'numberOfItems' => count($items), 'itemListElement' => $items],
                    ['@type' => 'FAQPage', 'mainEntity' => $faqSchemaItems],
                ],
            ],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 6: Suppliers by Topic & Country (/suppliers/{topic}/{country})
// -----------------------------------------------------------------------------
if (preg_match('#^/suppliers/([a-z0-9-]+)/([a-z0-9-]+)$#i', $lowerPath, $m)) {
    $topicSeg = strtolower($m[1]);
    $countrySeg = strtolower($m[2]);
    $pairKey = $topicSeg . '/' . $countrySeg;
    if (isset($ds['supplierCountryPairs'][$pairKey])) {
        $pair = $ds['supplierCountryPairs'][$pairKey];
        $matchedSups = [];
        foreach ($pair['suppliers'] as $sSlug) {
            if (isset($ds['supBySlug'][$sSlug])) $matchedSups[] = $ds['suppliers'][$ds['supBySlug'][$sSlug]];
        }
        $matchedProds = array_slice(array_values(array_filter($ds['products'], function($p) use ($topicSeg, $countrySeg) {
            $pCountry = th_seo_slugify((string)($p['originLabel'] ?? ''), '');
            return $p['categorySlug'] === $topicSeg && $pCountry === $countrySeg;
        })), 0, 24);
        $matchedRfqs = array_slice(array_values(array_filter($ds['rfqs'], function($r) use ($topicSeg, $countrySeg) {
            return !$r['isExpired'] && $r['categorySlug'] === $topicSeg && $r['countrySlug'] === $countrySeg;
        })), 0, 12);
        $metrics = th_seo_category_metrics($matchedProds, $matchedSups, $matchedRfqs);
        $isIndexable = ($metrics['supplierCount'] + $metrics['productCount'] + $metrics['rfqCount']) >= 1;

        $canonical = TH_CANONICAL_ORIGIN . $pair['canonicalPath'];
        $items = [];
        $pos = 1;
        foreach ($matchedSups as $ms) {
            $items[] = ['@type' => 'ListItem', 'position' => $pos++, 'name' => $ms['name'], 'url' => TH_CANONICAL_ORIGIN . $ms['canonicalPath']];
        }
        $pairSummary = 'Source wholesale ' . $pair['topicLabel'] . ' from ' . $metrics['supplierCount'] . ' approved suppliers in ' . $pair['countryLabel'] . ' with ' . $metrics['productCount'] . ' matching products and ' . $metrics['rfqCount'] . ' open RFQs on Trade Heaven.' . ($metrics['moqRange'] !== '' ? ' Listed MOQ range: ' . $metrics['moqRange'] . '.' : '') . ($metrics['priceRange'] !== '' ? ' Indicative pricing: ' . $metrics['priceRange'] . '.' : '');

        $pairFaq = [
            [
                'How many ' . $pair['topicLabel'] . ' suppliers in ' . $pair['countryLabel'] . ' are listed on Trade Heaven?',
                'Trade Heaven currently lists ' . $metrics['supplierCount'] . ' approved ' . $pair['topicLabel'] . ' suppliers in ' . $pair['countryLabel'] . ' alongside ' . $metrics['productCount'] . ' matching wholesale products.',
            ],
            [
                'Which Incoterms are commonly used for ' . $pair['topicLabel'] . ' exports from ' . $pair['countryLabel'] . '?',
                !empty($metrics['incoterms']) ? ('Active listings specify ' . implode(', ', $metrics['incoterms']) . '. Always confirm freight and inspection scope in writing.') : 'Commercial exporters typically quote FOB (load port) or CIF (destination port) under Incoterms 2020.',
            ],
        ];
        $pairFaqHtml = '';
        $pairFaqSchema = [];
        foreach ($pairFaq as $f) {
            $pairFaqHtml .= '<details style="margin:8px 0;padding:8px 12px;border:1px solid #cbd5e1;border-radius:6px"><summary style="cursor:pointer;font-weight:600">' . th_html_esc($f[0]) . '</summary><p style="margin:8px 0 0">' . th_html_esc($f[1]) . '</p></details>';
            $pairFaqSchema[] = ['@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]]];
        }

        $tradeRows = '<tr><th>Approved Suppliers</th><td>' . $metrics['supplierCount'] . '</td></tr>'
            . '<tr><th>Matching Products</th><td>' . $metrics['productCount'] . '</td></tr>'
            . '<tr><th>Open Buyer RFQs</th><td>' . $metrics['rfqCount'] . '</td></tr>'
            . ($metrics['moqRange'] !== '' ? '<tr><th>Listed MOQ Range</th><td>' . th_html_esc($metrics['moqRange']) . '</td></tr>' : '')
            . ($metrics['priceRange'] !== '' ? '<tr><th>Indicative Price Range</th><td>' . th_html_esc($metrics['priceRange']) . '</td></tr>' : '');

        $body = '<main>'
            . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; <a href="/suppliers">Suppliers</a> &raquo; ' . th_html_esc($pair['topicLabel']) . ' in ' . th_html_esc($pair['countryLabel']) . '</nav>'
            . '<h1>' . th_html_esc($pair['topicLabel']) . ' Suppliers in ' . th_html_esc($pair['countryLabel']) . '</h1>'
            . '<section aria-label="Direct Buyer Summary"><h2>Direct Buyer Summary</h2><p>' . th_html_esc($pairSummary) . '</p>'
            . '<p><a href="/?view=POST_BUY_REQUIREMENT&amp;category=' . rawurlencode($pair['topicLabel']) . '"><strong>Post Free RFQ for ' . th_html_esc($pair['topicLabel']) . '</strong></a> | <a href="/suppliers">Browse All Countries</a></p></section>'
            . '<section><h2>Live Trade &amp; Spec Summary</h2><table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">' . $tradeRows . '</table></section>'
            . th_render_links_list('Suppliers Directory in ' . $pair['countryLabel'], array_map(function($s) {
                return ['href' => $s['canonicalPath'], 'label' => $s['name'], 'meta' => $s['category']];
            }, $matchedSups))
            . th_render_links_list('Matching ' . $pair['topicLabel'] . ' Products from ' . $pair['countryLabel'], array_map(function($p) {
                return ['href' => $p['canonicalPath'], 'label' => $p['name'], 'meta' => $p['originLabel']];
            }, $matchedProds))
            . th_render_sparse_rfq_cta($pair['topicLabel'] . ' in ' . $pair['countryLabel'], count($matchedProds), $pair['topicLabel'])
            . th_render_links_list('Open ' . $pair['topicLabel'] . ' Buyer RFQs', array_map(function($r) {
                return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
            }, $matchedRfqs))
            . '<section><h2>Frequently Asked Questions</h2>' . $pairFaqHtml . '</section>'
            . '</main>';

        th_render_page([
            'status' => 200,
            'routeType' => 'suppliers_country',
            'slug' => $pairKey,
            'h1' => $pair['topicLabel'] . ' Suppliers in ' . $pair['countryLabel'],
            'title' => th_trunc($pair['topicLabel'] . ' Suppliers in ' . $pair['countryLabel'], 48) . ' | Trade Heaven',
            'description' => th_trunc($pairSummary, 160),
            'canonical' => $canonical,
            'robots' => $isIndexable ? 'index, follow' : 'noindex, follow',
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Suppliers', 'path' => '/suppliers'],
                ['name' => $pair['topicLabel'] . ' in ' . $pair['countryLabel'], 'path' => $pair['canonicalPath']],
            ],
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [
                    ['@type' => 'CollectionPage', 'name' => $pair['topicLabel'] . ' Suppliers in ' . $pair['countryLabel'], 'url' => $canonical],
                    ['@type' => 'ItemList', 'numberOfItems' => count($items), 'itemListElement' => $items],
                    ['@type' => 'FAQPage', 'mainEntity' => $pairFaqSchema],
                ],
            ],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 7: RFQ Hub & Detail (/rfq, /rfqs, /rfq/{category}, /rfq/{cat}/{country}, /rfq/{slug})
// -----------------------------------------------------------------------------
if ($lowerPath === '/rfq' || $lowerPath === '/rfqs' || $lowerPath === '/open-orders' || $lowerPath === '/buy-leads') {
    $openRfqs = array_slice(array_values(array_filter($ds['rfqs'], function($r) { return $r['indexable'] && !$r['isExpired']; })), 0, 30);
    $body = '<main>'
        . '<nav aria-label="Breadcrumb"><a href="/">Home</a> &raquo; Buyer RFQs</nav>'
        . '<h1>Live B2B Buyer RFQs &amp; Global Procurement Inquiries</h1>'
        . '<p>Explore active wholesale buying leads across EN590 diesel, Jet Fuel A1, ICUMSA 45 sugar, agriculture, industrial metals, textiles, and machinery. Buyer personal contact details are redacted on public listings until authorized commercial engagement begins.</p>'
        . th_render_links_list('Open Requests for Quotation', array_map(function($r) {
            return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['category'] . ' • ' . $r['countryLabel']];
        }, $openRfqs))
        . '</main>';

    th_render_page([
        'status' => 200,
        'title' => 'Live B2B Buyer RFQs & Wholesale Sourcing Leads | Trade Heaven',
        'description' => 'Browse verified global buyer RFQs and active wholesale procurement inquiries across commodities, agriculture, fuels, and industrial products on Trade Heaven.',
        'canonical' => TH_CANONICAL_ORIGIN . '/rfq',
        'breadcrumbs' => [
            ['name' => 'Home', 'path' => '/'],
            ['name' => 'Buyer RFQs', 'path' => '/rfq'],
        ],
        'jsonLd' => ['@context' => 'https://schema.org', '@graph' => [['@type' => 'CollectionPage', 'name' => 'Live B2B Buyer RFQs', 'url' => TH_CANONICAL_ORIGIN . '/rfq']]],
        'bodyHtml' => $body,
    ], $ds);
}

if (preg_match('#^/rfq/([a-z0-9-]+)(?:/([a-z0-9-]+))?$#i', $lowerPath, $m)) {
    $seg1 = strtolower($m[1]);
    $seg2 = isset($m[2]) ? strtolower($m[2]) : '';

    if ($seg2 === '' && isset($ds['rfqBySlug'][$seg1])) {
        $rfq = $ds['rfqs'][$ds['rfqBySlug'][$seg1]];
        $canonical = TH_CANONICAL_ORIGIN . $rfq['canonicalPath'];
        $descText = $rfq['description'] !== ''
            ? $rfq['description']
            : ('Active wholesale buying inquiry for ' . $rfq['title'] . ' (' . $rfq['countryLabel'] . ') in the ' . $rfq['category'] . ' category. Buyer personal contact details are redacted on public listings.');
        $unavailable = (!$rfq['isExpired'] && $rfq['expiresAt'] !== '') ? ($rfq['expiresAt'] . 'T23:59:59Z') : '';
        $siblingRfqs = array_slice(array_values(array_filter($ds['rfqs'], function($r) use ($rfq) {
            return !$r['isExpired'] && $r['slug'] !== $rfq['slug'];
        })), 0, 5);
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
            . th_render_links_list('Related Open Buyer RFQs', array_map(function($r) {
                return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
            }, $siblingRfqs))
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
            'routeType' => 'rfq',
            'slug' => $rfq['slug'],
            'rfqId' => $rfq['id'],
            'title' => th_trunc($rfq['title'], 48) . ' — Buyer RFQ | Trade Heaven',
            'description' => th_trunc($descText, 160),
            'canonical' => $canonical,
            'robots' => $rfq['isExpired'] ? 'noindex, follow' : 'index, follow',
            'unavailableAfter' => $unavailable,
            'ogImage' => $rfq['image'] !== '' ? $rfq['image'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Buyer RFQs', 'path' => '/rfq'],
                ['name' => $rfq['title'], 'path' => $rfq['canonicalPath']],
            ],
            'jsonLd' => ['@context' => 'https://schema.org', '@graph' => [$demandSchema]],
            'bodyHtml' => $body,
        ], $ds);
    }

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
            . '<p>Browse ' . count($filtered) . ' active wholesale procurement inquiries matching ' . th_html_esc($heading) . ' on Trade Heaven.</p>'
            . th_render_links_list('Open Buying Leads', array_map(function($r) {
                return ['href' => $r['canonicalPath'], 'label' => $r['title'], 'meta' => $r['countryLabel']];
            }, array_slice($filtered, 0, 30)))
            . '</main>';

        th_render_page([
            'status' => 200,
            'title' => th_trunc($heading, 48) . ' | Trade Heaven',
            'description' => 'Active wholesale ' . $heading . ' on Trade Heaven.',
            'canonical' => $canonical,
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Buyer RFQs', 'path' => '/rfq'],
                ['name' => $heading, 'path' => '/rfq/' . $seg1 . ($seg2 !== '' ? '/' . $seg2 : '')],
            ],
            'jsonLd' => ['@context' => 'https://schema.org', '@graph' => [['@type' => 'CollectionPage', 'name' => $heading, 'url' => $canonical]]],
            'bodyHtml' => $body,
        ], $ds);
    }
}

// -----------------------------------------------------------------------------
// Route 8: Core Directories & Static Hubs
// -----------------------------------------------------------------------------
$staticPages = [
    '/shop' => ['title' => 'Wholesale Product Catalog — Global B2B Marketplace | Trade Heaven', 'h1' => 'Wholesale Product Catalog', 'desc' => 'Explore verified wholesale products across EN590 diesel, Jet Fuel A1, ICUMSA 45 sugar, agriculture, metals, textiles, and industrial equipment on Trade Heaven.'],
    '/suppliers' => ['title' => 'Verified Global Suppliers & Exporters Directory | Trade Heaven', 'h1' => 'Verified Global Suppliers Directory', 'desc' => 'Connect with approved international suppliers, commodity brokers, and manufacturers listed on Trade Heaven across global export corridors.'],
    '/buyers' => ['title' => 'Global Wholesale Buyers Directory | Trade Heaven', 'h1' => 'Global Wholesale Buyers Directory', 'desc' => 'Connect with active commercial procurement teams sourcing wholesale goods and bulk commodities on Trade Heaven.'],
    '/about-us' => ['title' => 'About Trade Heaven — Global B2B Wholesale Marketplace', 'h1' => 'About Trade Heaven', 'desc' => 'Learn how Trade Heaven connects commercial importers, wholesale distributors, and verified export suppliers across international trade corridors.'],
    '/about' => ['title' => 'About Trade Heaven — Global B2B Wholesale Marketplace', 'h1' => 'About Trade Heaven', 'desc' => 'Learn how Trade Heaven connects commercial importers, wholesale distributors, and verified export suppliers across international trade corridors.', 'canonical' => '/about-us'],
    '/contact' => ['title' => 'Contact Trade Heaven — Commercial Support & Trade Desk', 'h1' => 'Contact Trade Heaven', 'desc' => 'Reach the Trade Heaven commercial support desk for supplier onboarding, wholesale sourcing assistance, and platform inquiries.'],
    '/trade-assurance' => ['title' => 'Trade Assurance Program | Trade Heaven', 'h1' => 'Trade Heaven Trade Assurance Program', 'desc' => 'Structured transaction guidance, documentary verification, and inspection standards for cross-border B2B wholesale trade on Trade Heaven.'],
    '/verification-standards' => ['title' => 'Supplier Verification Standards | Trade Heaven', 'h1' => 'Supplier Verification Standards', 'desc' => 'Review Trade Heaven onboarding verification steps, product specification checks, and inspection best practices for global trade.'],
    '/corridors' => ['title' => 'Global Trade Corridors | Trade Heaven', 'h1' => 'Global B2B Trade Corridors', 'desc' => 'Explore major wholesale sourcing and export corridors linking the United States, Europe, Middle East, Asia, Africa, and South America.'],
    '/us-wholesale' => ['title' => 'US Wholesale Suppliers & Importers Hub | Trade Heaven', 'h1' => 'US Wholesale Suppliers & Importers Hub', 'desc' => 'Source verified United States wholesale exporters, distributors, and active US buyer RFQs on Trade Heaven.'],
    '/premium-services' => ['title' => 'Premium Services & Supplier Membership Plans | Trade Heaven', 'h1' => 'Premium B2B Services & Membership Plans', 'desc' => 'Compare Trade Heaven Verified Supplier, Gold, and Corporate membership plans, export brochures, trade desk support, and verified client video stories.'],
    '/success-stories' => ['title' => 'Client Video Success Stories & Testimonials | Trade Heaven', 'h1' => 'Client Video Success Stories', 'desc' => 'Watch real exporters, manufacturers, and global buyers share verified sourcing and export growth stories with Trade Heaven.'],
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
        . $extra
        . '</main>';

    th_render_page([
        'status' => 200,
        'title' => $sp['title'],
        'description' => $sp['desc'],
        'canonical' => TH_CANONICAL_ORIGIN . $canonPath,
        'breadcrumbs' => [
            ['name' => 'Home', 'path' => '/'],
            ['name' => $sp['h1'], 'path' => $canonPath],
        ],
        'jsonLd' => ['@context' => 'https://schema.org', '@graph' => [th_org_schema()]],
        'bodyHtml' => $body,
    ], $ds);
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
            . '<p><a href="/blog">Back to All Trade Guides</a> | <a href="/rfq">Post a Buyer RFQ</a></p>'
            . '</main>';

        th_render_page([
            'status' => 200,
            'title' => th_trunc($blog['title'], 50) . ' | Trade Heaven',
            'description' => th_trunc($excerpt, 160),
            'canonical' => $canonical,
            'ogType' => 'article',
            'ogImage' => $blog['image'] !== '' ? $blog['image'] : (TH_CANONICAL_ORIGIN . '/og-image.png'),
            'breadcrumbs' => [
                ['name' => 'Home', 'path' => '/'],
                ['name' => 'Trade Blog', 'path' => '/blog'],
                ['name' => $blog['title'], 'path' => $blog['canonicalPath']],
            ],
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@graph' => [[
                    '@type' => 'Article',
                    'headline' => $blog['title'],
                    'description' => th_trunc($excerpt, 240),
                    'dateModified' => $blog['lastmod'],
                    'mainEntityOfPage' => $canonical,
                    'publisher' => ['@type' => 'Organization', 'name' => 'Trade Heaven', 'url' => TH_CANONICAL_ORIGIN . '/'],
                ]],
            ],
            'bodyHtml' => $body,
        ], $ds);
    }
}

$validUsWholesale = [
    'bulk-commodity-importers', 'wholesale-agri-food', 'industrial-metals-steel',
    'energy-refined-fuels', 'textiles-apparel-bulk', 'machinery-equipment',
    'chemicals-polymers', 'electronics-components',
    'leather-goods-belts', 'basmati-rice-spices', 'industrial-machinery-parts', 'home-textiles-apparel',
];
if (preg_match('#^/us-wholesale/([a-z0-9-]+)$#i', $lowerPath, $m) && in_array(strtolower($m[1]), $validUsWholesale, true)) {
    $wsSlug = strtolower($m[1]);
    $wsLabel = th_seo_title_case($wsSlug);
    th_render_page([
        'status' => 200,
        'title' => 'US Wholesale ' . $wsLabel . ' | Trade Heaven',
        'description' => 'Source verified United States wholesale ' . $wsLabel . ' suppliers and active buyer inquiries on Trade Heaven.',
        'canonical' => TH_CANONICAL_ORIGIN . '/us-wholesale/' . $wsSlug,
        'breadcrumbs' => [
            ['name' => 'Home', 'path' => '/'],
            ['name' => 'US Wholesale', 'path' => '/us-wholesale'],
            ['name' => $wsLabel, 'path' => '/us-wholesale/' . $wsSlug],
        ],
        'bodyHtml' => '<main><h1>US Wholesale ' . th_html_esc($wsLabel) . '</h1><p>Explore US wholesale exporters and active buyer RFQs in ' . th_html_esc($wsLabel) . ' on Trade Heaven.</p>' . th_render_links_list('Categories', $catLinkItems) . '</main>',
    ], $ds);
}

// -----------------------------------------------------------------------------
// App routes: pricing / register / login (200 app shell, noindex auth)
if (in_array($lowerPath, ['/pricing','/register','/login'], true)) {
    $isPricing = $lowerPath === '/pricing';
    th_render_page([
        'status' => 200,
        'routeType' => $isPricing ? 'pricing' : 'auth',
        'slug' => trim($lowerPath,'/'),
        'title' => $isPricing ? 'Membership Pricing | Trade Heaven' : ($lowerPath==='/register' ? 'Register | Trade Heaven' : 'Sign In | Trade Heaven'),
        'description' => $isPricing ? 'Trade Heaven membership plans and pricing for buyers and suppliers.' : 'Sign in or register a Trade Heaven business account.',
        'canonical' => TH_CANONICAL_ORIGIN . $lowerPath,
        'robots' => $isPricing ? 'index, follow' : 'noindex, follow',
        'bodyHtml' => '<main><h1>' . ($isPricing ? 'Membership Pricing' : ($lowerPath==='/register' ? 'Register' : 'Sign In')) . '</h1><p>Loading Trade Heaven…</p></main>',
    ], $ds);
}

// Route 9: TRUE HTTP 404 for unknown/non-existent paths
// -----------------------------------------------------------------------------
$notFoundBody = '<main>'
    . '<h1>Page Not Found (404)</h1>'
    . '<p>The requested Trade Heaven page, product listing, or supplier directory entry could not be found or has been moved.</p>'
    . '<p><a href="/">Return to Trade Heaven Home</a> | <a href="/shop">Browse Wholesale Catalog</a> | <a href="/suppliers">Suppliers Directory</a> | <a href="/rfq">Buyer RFQs</a></p>'
    . th_render_links_list('Browse Wholesale Trade Categories', $catLinkItems)
    . '</main>';

th_render_page([
    'status' => 404,
    'routeType' => 'not_found',
    'slug' => trim($lowerPath, '/'),
    'h1' => 'Page Not Found (404)',
    'title' => 'Page Not Found (404) | Trade Heaven',
    'description' => 'The requested page could not be found on Trade Heaven.',
    'canonical' => TH_CANONICAL_ORIGIN . '/',
    'robots' => 'noindex, follow',
    'bodyHtml' => $notFoundBody,
], $ds);
