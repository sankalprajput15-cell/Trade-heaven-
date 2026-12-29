<?php
/**
 * Trade Heaven — Server-Side Blog Article Renderer (/blog/[slug])
 * Renders complete, crawlable HTML on first byte with zero loading spinner.
 * Returns genuine HTTP 404 when a blog slug does not exist or is unpublished.
 */

error_reporting(0);
ini_set('display_errors', '0');

if (function_exists('header_remove')) {
    @header_remove('X-Powered-By');
}

define('TH_SEO_LIB_ONLY', true);
if (!defined('TH_CANONICAL_ORIGIN')) {
    define('TH_CANONICAL_ORIGIN', 'https://tradeheaven.net');
}

if (is_file(__DIR__ . '/sitemap.php')) {
    require_once __DIR__ . '/sitemap.php';
}

function th_br_esc(string $s): string {
    return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

function th_br_smart_title_case(string $raw): string {
    $s = trim((string)preg_replace('/\s+/', ' ', strip_tags($raw)));
    if ($s === '') return '';
    static $small = ['a','an','and','as','at','but','by','for','in','nor','of','on','or','per','the','to','vs','via','with'];
    static $acronyms = [
        'b2b'=>'B2B','rfq'=>'RFQ','rfqs'=>'RFQs','usa'=>'USA','us'=>'US','uk'=>'UK','uae'=>'UAE','eu'=>'EU',
        'gst'=>'GST','iso'=>'ISO','fob'=>'FOB','cif'=>'CIF','cfr'=>'CFR','exw'=>'EXW','ddp'=>'DDP','moq'=>'MOQ',
        'hsn'=>'HSN','pdf'=>'PDF','seo'=>'SEO','sgs'=>'SGS','api'=>'API','oem'=>'OEM','odm'=>'ODM','usd'=>'USD',
        'eur'=>'EUR','inr'=>'INR','en590'=>'EN590','icumsa'=>'ICUMSA','cbsa'=>'CBSA','sima'=>'SIMA','cfia'=>'CFIA',
        'sfcr'=>'SFCR','uflpa'=>'UFLPA','eudr'=>'EUDR','reach'=>'REACH','rohs'=>'RoHS','fda'=>'FDA','cbp'=>'CBP',
        'efsa'=>'EFSA','carm'=>'CARM','rpp'=>'RPP','ucp'=>'UCP','loi'=>'LOI','icpo'=>'ICPO','fco'=>'FCO',
        'ncnda'=>'NCNDA','imfpa'=>'IMFPA','hdpe'=>'HDPE','lldpe'=>'LLDPE','pvc'=>'PVC','pp'=>'PP','cusma'=>'CUSMA',
        'htsus'=>'HTSUS','sblc'=>'SBLC','dlc'=>'DLC','mt700'=>'MT700','tsca'=>'TSCA','lme'=>'LME','astm'=>'ASTM',
        'cbam'=>'CBAM','eori'=>'EORI','isf'=>'ISF','q&q'=>'Q&Q','kyb'=>'KYB','bl'=>'B/L'
    ];
    $parts = preg_split('/(\s+|-|–|—|\/|\(|\)|:)/u', $s, -1, PREG_SPLIT_DELIM_CAPTURE);
    if (!is_array($parts)) return $s;
    $wordIdx = 0;
    $afterColon = false;
    $out = '';
    foreach ($parts as $tok) {
        if ($tok === '') continue;
        if (preg_match('/^(\s+|-|–|—|\/|\(|\)|:)$/u', $tok)) {
            if ($tok === ':') $afterColon = true;
            $out .= $tok;
            continue;
        }
        $lower = strtolower($tok);
        $isFirst = ($wordIdx === 0 || $afterColon);
        $wordIdx++;
        $afterColon = false;
        if (isset($acronyms[$lower])) {
            $out .= $acronyms[$lower];
        } elseif (!$isFirst && in_array($lower, $small, true)) {
            $out .= $lower;
        } elseif (preg_match('/^[0-9]+[a-z]*$/i', $tok)) {
            $out .= $tok;
        } else {
            $out .= ucfirst($lower);
        }
    }
    return trim($out);
}

function th_br_dedupe_geo(string $s): string {
    $out = preg_replace('/\b(import|export|buy|source)\s+(USA|United States|UK|UAE|Canada|Germany|Europe|India|Australia|Singapore)\s+(?:in|to|from)\s+\2\b/i', '$1 in $2', $s);
    $out = preg_replace('/\b(USA|Canada|UK|UAE|Germany|Europe|India|Australia|Singapore)\b(\s*:\s*)\1\s+/i', '$1$2', (string)$out);
    foreach (['USA','Canada','UK','UAE','Germany','Europe','India','Australia','Singapore'] as $geo) {
        if (preg_match_all('/\b' . preg_quote($geo, '/') . '\b/i', (string)$out, $m) && count($m[0]) > 1) {
            $out = preg_replace('/\s*\(' . preg_quote($geo, '/') . '\)/i', '', (string)$out);
        }
    }
    return trim((string)preg_replace('/\s{2,}/', ' ', (string)$out));
}

function th_br_sanitize_html(string $html): string {
    if (trim($html) === '') return '';
    $clean = preg_replace('#<(script|style|iframe|object|embed|applet|form|input|button|select|textarea)[^>]*>.*?</\1>#is', '', $html);
    $clean = preg_replace('#<(script|style|iframe|object|embed|applet|form|input|button|select|textarea)[^>]*/?>#is', '', (string)$clean);
    $clean = preg_replace('/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', (string)$clean);
    $clean = preg_replace('/\s+(href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|\'\s*(?:javascript|vbscript|data):[^\']*\'|(?:javascript|vbscript|data):[^\s>]+)/i', ' $1="#"', (string)$clean);
    $allowed = '<h2><h3><h4><p><ul><ol><li><strong><b><em><i><a><table><thead><tbody><tfoot><tr><th><td><blockquote><br><hr><code>';
    $clean = strip_tags((string)$clean, $allowed);
    return trim($clean);
}

function th_br_iso_date($raw, string $fallback = ''): string {
    $fb = $fallback !== '' ? $fallback : gmdate('c');
    if (!$raw) return $fb;
    $ts = is_numeric($raw) ? (int)$raw : @strtotime((string)$raw);
    if ($ts !== false && $ts > 946684800) {
        return gmdate('Y-m-d\TH:i:s\Z', $ts);
    }
    return $fb;
}

function th_br_load_blog_store(): array {
    $posts = [];
    $seen = [];

    $push = function(array $row) use (&$posts, &$seen) {
        $slug = strtolower(trim((string)($row['slug'] ?? '')));
        $slug = trim((string)preg_replace('/[^a-z0-9-]+/', '-', $slug), '-');
        if ($slug === '' || isset($seen[$slug])) return;
        $status = strtolower(trim((string)($row['status'] ?? 'published')));
        if (in_array($status, ['draft', 'deleted', 'archived', 'unpublished', 'private'], true)) return;
        $seen[$slug] = true;
        $row['slug'] = $slug;
        $posts[] = $row;
    };

    $pdo = function_exists('th_seo_connect_pdo') ? th_seo_connect_pdo() : null;
    if ($pdo) {
        try {
            $st = $pdo->query("SELECT * FROM `blogs` ORDER BY `published_at` DESC, `id` DESC LIMIT 500");
            if ($st) {
                foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    $push($r);
                }
            }
        } catch (Throwable $e) {
            // Fall through gracefully to JSON mirror
        }
    }

    $jsonPaths = [
        __DIR__ . '/data/publishedBlogs.json',
        __DIR__ . '/published_blogs.json',
        __DIR__ . '/assets/uploads/blogs/published_blogs.json',
    ];
    foreach ($jsonPaths as $jp) {
        if (!is_file($jp) || !is_readable($jp)) continue;
        $raw = @file_get_contents($jp);
        if (!is_string($raw) || $raw === '') continue;
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) continue;
        $list = isset($decoded[0]) || empty($decoded) ? $decoded : ($decoded['blogs'] ?? $decoded['posts'] ?? []);
        if (is_array($list)) {
            foreach ($list as $item) {
                if (is_array($item)) $push($item);
            }
        }
    }

    return $posts;
}

function th_br_render_404(string $slug): void {
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-cache, must-revalidate, max-age=0');
    header('X-Robots-Tag: noindex, follow');
    $safeSlug = th_br_esc($slug);
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"/>'
        . '<meta name="viewport" content="width=device-width,initial-scale=1"/>'
        . '<title>Article Not Found | Trade Heaven</title>'
        . '<meta name="robots" content="noindex, follow"/>'
        . '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:24px}.card{max-width:520px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:36px;text-align:center;box-shadow:0 8px 30px rgba(15,23,42,.06)}h1{margin:0 0 10px;font-size:26px;letter-spacing:-.02em}p{margin:0 0 24px;color:#475569;font-size:15px;line-height:1.6}.actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}.btn{display:inline-block;padding:11px 20px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px}.primary{background:#2563eb;color:#fff}.secondary{background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1}</style>'
        . '</head><body><main class="card">'
        . '<p style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#dc2626;margin-bottom:8px">404 — Not Found</p>'
        . '<h1>Blog Article Not Found</h1>'
        . '<p>The sourcing guide <strong>/blog/' . $safeSlug . '</strong> does not exist or has been removed. Explore our live B2B trade intelligence articles and verified buyer orders instead.</p>'
        . '<div class="actions"><a class="btn primary" href="/blog">Browse All Guides</a><a class="btn secondary" href="/">Trade Heaven Home</a></div>'
        . '</main></body></html>';
    exit();
}

$rawSlug = (string)($_GET['slug'] ?? '');
if ($rawSlug === '') {
    $reqPath = (string)parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    if (preg_match('#^/blog/([^/?#]+)/?$#i', $reqPath, $m)) {
        $rawSlug = $m[1];
    }
}
$slug = strtolower(trim($rawSlug));
if ($slug === '' || !preg_match('/^[a-z0-9-]+$/', $slug)) {
    th_br_render_404($rawSlug !== '' ? $rawSlug : 'unknown');
}

$allPosts = th_br_load_blog_store();
$post = null;
$related = [];
foreach ($allPosts as $candidate) {
    if ($candidate['slug'] === $slug) {
        $post = $candidate;
    } elseif (count($related) < 4) {
        $related[] = $candidate;
    }
}

if (!$post) {
    th_br_render_404($slug);
}

$rawTitle = (string)($post['title'] ?? $post['seo_title'] ?? ucwords(str_replace('-', ' ', $slug)));
$title = th_br_smart_title_case(th_br_dedupe_geo($rawTitle));
$seoTitleBase = (string)($post['seo_title'] ?? $title);
$seoTitleClean = th_br_smart_title_case(th_br_dedupe_geo($seoTitleBase));
$fullDocTitle = (stripos($seoTitleClean, 'Trade Heaven') !== false) ? $seoTitleClean : ($seoTitleClean . ' | Trade Heaven');
if (strlen($fullDocTitle) > 68) {
    $fullDocTitle = rtrim(substr($seoTitleClean, 0, 52), " ,;:-–—|") . ' | Trade Heaven';
}

$metaDesc = trim((string)($post['meta_description'] ?? $post['excerpt'] ?? ''));
$metaDesc = th_br_dedupe_geo($metaDesc);
$metaDesc = preg_replace('/Compare verified buy\.?\s*$/i', 'Compare live buy orders.', $metaDesc);
if ($metaDesc === '') {
    $metaDesc = 'Verified B2B sourcing guide covering customs compliance, pre-shipment inspection, and direct wholesale suppliers on Trade Heaven.';
}

$canonicalUrl = TH_CANONICAL_ORIGIN . '/blog/' . $slug;
$publishedIso = th_br_iso_date($post['published_at'] ?? $post['created_at'] ?? $post['date'] ?? null);
$modifiedIso = th_br_iso_date($post['updated_at'] ?? $post['lastmod'] ?? $publishedIso, $publishedIso);
$regionLabel = trim((string)($post['target_region'] ?? $post['region'] ?? 'Global'));
$keywordLabel = trim((string)($post['primary_keyword'] ?? 'Global B2B Sourcing'));
$authorName = trim((string)($post['author'] ?? 'Trade Heaven Editorial Desk'));

$coverImage = trim((string)($post['featured_image'] ?? $post['image'] ?? $post['cover_image'] ?? ''));
if ($coverImage === '' || stripos($coverImage, 'data:') === 0) {
    $coverImage = TH_CANONICAL_ORIGIN . '/og-image.png';
} elseif (!preg_match('#^https?://#i', $coverImage)) {
    $coverImage = TH_CANONICAL_ORIGIN . (strpos($coverImage, '/') === 0 ? '' : '/') . $coverImage;
}

$bodyHtml = (string)($post['content_html'] ?? $post['content'] ?? $post['body'] ?? '');
$safeBodyHtml = th_br_sanitize_html($bodyHtml);
if ($safeBodyHtml === '') {
    $safeBodyHtml = '<p>' . th_br_esc($metaDesc) . '</p><p>Explore live verified suppliers and active bulk buy orders on <a href="https://tradeheaven.net/rfq">Trade Heaven RFQs</a>.</p>';
}

$faqs = [];
$rawFaq = $post['faq_json'] ?? $post['faqs'] ?? [];
if (is_string($rawFaq)) {
    $decodedFaq = json_decode($rawFaq, true);
    $rawFaq = is_array($decodedFaq) ? $decodedFaq : [];
}
if (is_array($rawFaq)) {
    foreach ($rawFaq as $fq) {
        if (is_array($fq) && !empty($fq['question']) && !empty($fq['answer'])) {
            $faqs[] = [
                'question' => trim(strip_tags((string)$fq['question'])),
                'answer' => trim(strip_tags((string)$fq['answer'])),
            ];
        }
    }
}

$wordCount = max(1, str_word_count(strip_tags($safeBodyHtml)));
$readMinutes = max(2, (int)ceil($wordCount / 220));

$graph = [
    [
        '@type' => 'Article',
        '@id' => $canonicalUrl . '#article',
        'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $canonicalUrl],
        'headline' => $title,
        'description' => $metaDesc,
        'image' => [$coverImage],
        'datePublished' => $publishedIso,
        'dateModified' => $modifiedIso,
        'inLanguage' => 'en',
        'author' => ['@type' => 'Organization', 'name' => $authorName, 'url' => TH_CANONICAL_ORIGIN . '/about-us'],
        'publisher' => [
            '@type' => 'Organization',
            'name' => 'Trade Heaven',
            'url' => TH_CANONICAL_ORIGIN,
            'logo' => ['@type' => 'ImageObject', 'url' => TH_CANONICAL_ORIGIN . '/logo.png'],
        ],
        'keywords' => $keywordLabel,
        'articleSection' => $regionLabel . ' B2B Trade Intelligence',
        'wordCount' => $wordCount,
    ],
    [
        '@type' => 'BreadcrumbList',
        '@id' => $canonicalUrl . '#breadcrumb',
        'itemListElement' => [
            ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => TH_CANONICAL_ORIGIN . '/'],
            ['@type' => 'ListItem', 'position' => 2, 'name' => 'Trade Blog', 'item' => TH_CANONICAL_ORIGIN . '/blog'],
            ['@type' => 'ListItem', 'position' => 3, 'name' => $title, 'item' => $canonicalUrl],
        ],
    ],
];
if (!empty($faqs)) {
    $faqEntities = [];
    foreach ($faqs as $fq) {
        $faqEntities[] = [
            '@type' => 'Question',
            'name' => $fq['question'],
            'acceptedAnswer' => ['@type' => 'Answer', 'text' => $fq['answer']],
        ];
    }
    $graph[] = [
        '@type' => 'FAQPage',
        '@id' => $canonicalUrl . '#faq',
        'mainEntity' => $faqEntities,
    ];
}

$jsonLd = json_encode(['@context' => 'https://schema.org', '@graph' => $graph], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
$publishedDisplay = gmdate('F j, Y', (int)strtotime($publishedIso));

$assetCssLinks = '';
$indexFile = __DIR__ . '/index.html';
if (@is_file($indexFile)) {
    $idxHtml = (string)@file_get_contents($indexFile);
    if (preg_match_all('/<link\b[^>]*rel=["\']stylesheet["\'][^>]*href=["\'][^"\']*\/assets\/[^"\']+["\'][^>]*>/i', $idxHtml, $cssMatches)) {
        $assetCssLinks = implode("\n  ", array_unique($cssMatches[0]));
    }
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
header('X-Robots-Tag: index, follow, max-image-preview:large');
?><!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?php echo th_br_esc($fullDocTitle); ?></title>
  <meta name="description" content="<?php echo th_br_esc($metaDesc); ?>" />
  <meta name="keywords" content="<?php echo th_br_esc($keywordLabel . ', B2B wholesale, ' . $regionLabel . ' import guide, Trade Heaven'); ?>" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="<?php echo th_br_esc($canonicalUrl); ?>" />
  <link rel="manifest" href="/site.webmanifest" />
  <link rel="icon" href="/favicon.ico" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  <meta name="theme-color" content="#0f172a" />
  <meta property="og:site_name" content="Trade Heaven" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="<?php echo th_br_esc($title); ?>" />
  <meta property="og:description" content="<?php echo th_br_esc($metaDesc); ?>" />
  <meta property="og:url" content="<?php echo th_br_esc($canonicalUrl); ?>" />
  <meta property="og:image" content="<?php echo th_br_esc($coverImage); ?>" />
  <meta property="og:image:alt" content="<?php echo th_br_esc($title); ?>" />
  <meta property="article:published_time" content="<?php echo th_br_esc($publishedIso); ?>" />
  <meta property="article:modified_time" content="<?php echo th_br_esc($modifiedIso); ?>" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:site" content="@TradeHeavenB2B" />
  <meta name="twitter:title" content="<?php echo th_br_esc($title); ?>" />
  <meta name="twitter:description" content="<?php echo th_br_esc($metaDesc); ?>" />
  <meta name="twitter:image" content="<?php echo th_br_esc($coverImage); ?>" />
  <?php if ($assetCssLinks !== '') echo $assetCssLinks . "\n  "; ?><style>
    *,*::before,*::after{box-sizing:border-box}
    body{margin:0;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;line-height:1.68;-webkit-font-smoothing:antialiased}
    a{color:#1d4ed8;text-decoration:none}a:hover{text-decoration:underline}
    .topbar{position:sticky;top:0;z-index:20;background:#0f172a;color:#fff;border-bottom:1px solid rgba(255,255,255,.1)}
    .topbar-inner{max-width:1120px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
    .brand{display:flex;align-items:center;gap:10px;color:#fff;font-weight:800;font-size:17px;letter-spacing:-.02em}
    .brand-mark{width:30px;height:30px;border-radius:7px;background:#fff;color:#0f172a;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:900}
    .nav{display:flex;align-items:center;gap:16px;font-size:13px;font-weight:600;flex-wrap:wrap}
    .nav a{color:#cbd5e1}.nav a:hover{color:#fff;text-decoration:none}
    .nav .cta{background:#2563eb;color:#fff;padding:7px 14px;border-radius:8px}
    .container{max-width:1120px;margin:0 auto;padding:28px 20px 64px;display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:32px;align-items:start}
    @media(max-width:920px){.container{grid-template-columns:1fr}}
    .breadcrumbs{grid-column:1/-1;font-size:13px;color:#64748b;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    article{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
    @media(max-width:600px){article{padding:20px}}
    .kicker{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#1d4ed8;margin-bottom:12px}
    h1{margin:0 0 14px;font-size:clamp(26px,3.6vw,38px);line-height:1.18;letter-spacing:-.025em;color:#0f172a}
    .meta{display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:#64748b;padding-bottom:20px;margin-bottom:24px;border-bottom:1px solid #e2e8f0}
    .article-body{font-size:16px;color:#1e293b}
    .article-body h2{font-size:22px;margin:30px 0 12px;color:#0f172a;letter-spacing:-.015em;line-height:1.3}
    .article-body h3{font-size:18px;margin:22px 0 8px;color:#0f172a}
    .article-body p{margin:0 0 16px}
    .article-body ul,.article-body ol{margin:0 0 18px;padding-left:22px}
    .article-body li{margin-bottom:8px}
    .article-body table{width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;display:block;overflow-x:auto}
    .article-body th,.article-body td{border:1px solid #e2e8f0;padding:10px 12px;text-align:left;vertical-align:top}
    .article-body th{background:#f1f5f9;font-weight:700;color:#0f172a}
    .faq-box{margin-top:34px;padding-top:26px;border-top:1px solid #e2e8f0}
    .faq-box h2{margin:0 0 14px;font-size:21px}
    details{border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;margin-bottom:10px;background:#f8fafc}
    summary{cursor:pointer;font-weight:700;color:#0f172a;font-size:15px}
    details p{margin:10px 0 0;color:#334155;font-size:14px}
    .aside-card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:20px;margin-bottom:20px}
    .aside-card h3{margin:0 0 12px;font-size:15px;color:#0f172a}
    .rel-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
    .rel-list li{border-bottom:1px solid #f1f5f9;padding-bottom:10px;font-size:13px;line-height:1.45}
    .rel-list li:last-child{border-bottom:0;padding-bottom:0}
    .cta-box{background:#0f172a;color:#fff;border-radius:14px;padding:22px}
    .cta-box h3{color:#fff;margin:0 0 8px;font-size:17px}
    .cta-box p{color:#cbd5e1;font-size:13px;margin:0 0 14px}
    .cta-btn{display:block;text-align:center;background:#2563eb;color:#fff;padding:10px 14px;border-radius:9px;font-weight:700;font-size:13px;margin-bottom:8px}
    .cta-btn.alt{background:rgba(255,255,255,.1);color:#fff}
    .cta-btn:hover{text-decoration:none;opacity:.95}
    footer{border-top:1px solid #e2e8f0;background:#fff;padding:24px 20px;font-size:13px;color:#64748b;text-align:center}
  </style>
  <script type="application/ld+json"><?php echo $jsonLd; ?></script>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="/"><span class="brand-mark">TH</span><span>Trade Heaven</span></a>
      <nav class="nav" aria-label="Primary Navigation">
        <a href="/shop">Products</a>
        <a href="/suppliers">Suppliers</a>
        <a href="/rfq">Buy Leads</a>
        <a href="/blog">Trade Blog</a>
        <a class="cta" href="/rfq">Post Buy Order</a>
      </nav>
    </div>
  </header>

  <main class="container">
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="/">Home</a><span>/</span>
      <a href="/blog">Trade Blog</a><span>/</span>
      <span aria-current="page"><?php echo th_br_esc($title); ?></span>
    </nav>

    <article>
      <div class="kicker"><?php echo th_br_esc($regionLabel); ?> &middot; B2B Sourcing Intelligence</div>
      <h1><?php echo th_br_esc($title); ?></h1>
      <div class="meta">
        <span>By <strong><?php echo th_br_esc($authorName); ?></strong></span>
        <span>Published <time datetime="<?php echo th_br_esc($publishedIso); ?>"><?php echo th_br_esc($publishedDisplay); ?></time></span>
        <span><?php echo (int)$readMinutes; ?> min read</span>
      </div>

      <div class="article-body">
        <?php echo $safeBodyHtml; ?>
      </div>

      <?php if (!empty($faqs)): ?>
      <section class="faq-box" aria-label="Frequently Asked Questions">
        <h2>Frequently Asked Questions</h2>
        <?php foreach ($faqs as $fq): ?>
        <details>
          <summary><?php echo th_br_esc($fq['question']); ?></summary>
          <p><?php echo th_br_esc($fq['answer']); ?></p>
        </details>
        <?php endforeach; ?>
      </section>
      <?php endif; ?>

      <div style="margin-top:32px;padding-top:20px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-size:14px;font-weight:600">
        <a href="/blog">&larr; Back to All Trade Guides</a>
        <a href="/rfq">Explore Live Buyer RFQs &rarr;</a>
      </div>
    </article>

    <aside>
      <div class="cta-box">
        <h3>Source Verified Bulk Cargo</h3>
        <p>Connect directly with KYB-verified manufacturers, inspect Q&amp;Q compliance, and compare active wholesale orders.</p>
        <a class="cta-btn" href="/rfq">View Live Buy Leads</a>
        <a class="cta-btn alt" href="/suppliers">Browse Verified Suppliers</a>
      </div>

      <?php if (!empty($related)): ?>
      <div class="aside-card" style="margin-top:20px">
        <h3>Related Sourcing Guides</h3>
        <ul class="rel-list">
          <?php foreach ($related as $rel):
            $rTitle = th_br_smart_title_case(th_br_dedupe_geo((string)($rel['title'] ?? $rel['seo_title'] ?? $rel['slug'])));
            $rHref = '/blog/' . $rel['slug'];
          ?>
          <li><a href="<?php echo th_br_esc($rHref); ?>"><?php echo th_br_esc($rTitle); ?></a></li>
          <?php endforeach; ?>
        </ul>
      </div>
      <?php endif; ?>
    </aside>
  </main>

  <footer>
    &copy; <?php echo gmdate('Y'); ?> Trade Heaven (tradeheaven.net) &middot;
    <a href="/blog">Trade Blog</a> &middot;
    <a href="/shop">Products</a> &middot;
    <a href="/suppliers">Suppliers</a> &middot;
    <a href="/privacy-policy">Privacy Policy</a> &middot;
    <a href="/terms-of-use">Terms of Use</a>
  </footer>
</body>
</html>
