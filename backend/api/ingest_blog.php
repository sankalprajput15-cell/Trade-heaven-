<?php
declare(strict_types=1);

/**
 * Trade Heaven — Automated B2B Blog Ingestion Endpoint
 * POST https://tradeheaven.net/api/ingest_blog.php
 * Protected by X-API-Key header matching PHP_API_KEY.
 * Inserts new blog guides via INSERT IGNORE and regenerates public_html/sitemap.xml.
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(false);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use POST.'], 405);
}

$providedApiKey = get_request_header('X-API-Key');
if (!verify_secret_key(PHP_API_KEY, $providedApiKey)) {
    json_response(['success' => false, 'error' => 'Unauthorized: invalid or missing X-API-Key'], 401);
}

/**
 * Sanitizes article HTML using DOMDocument allowlist to strip scripts, iframes,
 * inline event handlers, and unsafe URL schemes before saving to MySQL.
 */
function sanitize_blog_html(string $rawHtml): string
{
    $trimmed = trim($rawHtml);
    if ($trimmed === '') {
        return '';
    }

    if (!class_exists('DOMDocument')) {
        return strip_tags(
            $trimmed,
            '<h2><h3><h4><p><ul><ol><li><table><thead><tbody><tr><th><td><strong><em><b><i><blockquote><a><br><hr>'
        );
    }

    $allowedTags = [
        'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li',
        'table', 'thead', 'tbody', 'tr', 'th', 'td',
        'strong', 'em', 'b', 'i', 'blockquote', 'a', 'br', 'hr',
    ];

    $doc = new DOMDocument('1.0', 'UTF-8');
    $prevUseErrors = libxml_use_internal_errors(true);
    $doc->loadHTML(
        '<?xml encoding="utf-8" ?><div id="th-blog-root">' . $trimmed . '</div>',
        LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD
    );
    libxml_clear_errors();
    libxml_use_internal_errors($prevUseErrors);

    $root = $doc->getElementById('th-blog-root');
    if (!$root) {
        return '';
    }

    $walk = static function (DOMNode $node) use (&$walk, $allowedTags): void {
        if (!$node->hasChildNodes()) {
            return;
        }
        $children = [];
        foreach ($node->childNodes as $child) {
            $children[] = $child;
        }
        foreach ($children as $child) {
            if ($child instanceof DOMElement) {
                $tag = strtolower($child->tagName);
                if (in_array($tag, ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'form'], true)) {
                    $node->removeChild($child);
                    continue;
                }
                if (!in_array($tag, $allowedTags, true)) {
                    $walk($child);
                    while ($child->firstChild) {
                        $node->insertBefore($child->firstChild, $child);
                    }
                    $node->removeChild($child);
                    continue;
                }

                // Strip disallowed attributes; allow only safe href on <a>
                $attrNames = [];
                foreach ($child->attributes as $attr) {
                    $attrNames[] = $attr->nodeName;
                }
                foreach ($attrNames as $attrName) {
                    $lowerAttr = strtolower($attrName);
                    if ($tag === 'a' && $lowerAttr === 'href') {
                        $href = trim($child->getAttribute('href'));
                        if (!preg_match('#^(https?://|/)#i', $href)) {
                            $child->removeAttribute('href');
                        }
                    } elseif ($tag === 'th' && $lowerAttr === 'scope') {
                        $scope = strtolower($child->getAttribute('scope'));
                        if (!in_array($scope, ['col', 'row'], true)) {
                            $child->removeAttribute('scope');
                        }
                    } else {
                        $child->removeAttribute($attrName);
                    }
                }

                if ($tag === 'a' && $child->hasAttribute('href')) {
                    $child->setAttribute('rel', 'noopener noreferrer');
                }
            }
            $walk($child);
        }
    };

    $walk($root);

    $output = '';
    foreach ($root->childNodes as $child) {
        $output .= $doc->saveHTML($child);
    }
    return trim($output);
}

/**
 * Regenerates public_html/sitemap.xml with core marketplace URLs + all published blog articles.
 */
function regenerate_blog_sitemap(PDO $pdo): bool
{
    $publicRoot = dirname(__DIR__);
    $sitemapPath = $publicRoot . DIRECTORY_SEPARATOR . 'sitemap.xml';

    try {
        $stmt = $pdo->query(
            "SELECT `slug`, DATE(`published_at`) AS `lastmod`
             FROM `blogs`
             WHERE `status` = 'published'
             ORDER BY `published_at` DESC, `id` DESC"
        );
        $blogRows = $stmt->fetchAll();

        $today = gmdate('Y-m-d');
        $coreEntries = [
            ['loc' => 'https://tradeheaven.net/', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '1.0'],
            ['loc' => 'https://tradeheaven.net/open-orders', 'lastmod' => $today, 'changefreq' => 'hourly', 'priority' => '0.95'],
            ['loc' => 'https://tradeheaven.net/blog', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.9'],
            ['loc' => 'https://tradeheaven.net/?view=PRODUCT_DIRECTORY', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.9'],
            ['loc' => 'https://tradeheaven.net/?view=SUPPLIERS_DIRECTORY', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.85'],
            ['loc' => 'https://tradeheaven.net/?view=BUY_LEADS', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.85'],
        ];

        $xmlLines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ];

        foreach ($coreEntries as $entry) {
            $xmlLines[] = '  <url>';
            $xmlLines[] = '    <loc>' . htmlspecialchars($entry['loc'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</loc>';
            $xmlLines[] = '    <lastmod>' . htmlspecialchars($entry['lastmod'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</lastmod>';
            $xmlLines[] = '    <changefreq>' . htmlspecialchars($entry['changefreq'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</changefreq>';
            $xmlLines[] = '    <priority>' . htmlspecialchars($entry['priority'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</priority>';
            $xmlLines[] = '  </url>';
        }

        foreach ($blogRows as $row) {
            $slug = trim((string) ($row['slug'] ?? ''));
            if ($slug === '' || !preg_match('/^[a-z0-9-]+$/', $slug)) {
                continue;
            }
            $lastmod = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($row['lastmod'] ?? ''))
                ? (string) $row['lastmod']
                : $today;
            $loc = 'https://tradeheaven.net/blog/' . $slug;
            $xmlLines[] = '  <url>';
            $xmlLines[] = '    <loc>' . htmlspecialchars($loc, ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</loc>';
            $xmlLines[] = '    <lastmod>' . htmlspecialchars($lastmod, ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</lastmod>';
            $xmlLines[] = '    <changefreq>weekly</changefreq>';
            $xmlLines[] = '    <priority>0.85</priority>';
            $xmlLines[] = '  </url>';
        }

        $xmlLines[] = '</urlset>';
        $xmlContent = implode("\n", $xmlLines) . "\n";

        return @file_put_contents($sitemapPath, $xmlContent, LOCK_EX) !== false;
    } catch (Throwable $e) {
        error_log('[ingest_blog.php] Sitemap regeneration failed: ' . $e->getMessage());
        return false;
    }
}

$body = read_json_body();

$rawSlug = strtolower(clean_text($body['slug'] ?? '', 120));
$slug = preg_replace('/[^a-z0-9-]+/', '-', $rawSlug) ?? '';
$slug = trim($slug, '-');

$title = clean_text($body['title'] ?? '', 60);
$seoTitleRaw = clean_text($body['seo_title'] ?? $title, 60);
$seoTitle = $seoTitleRaw !== '' ? $seoTitleRaw : $title;
$metaDescription = clean_text($body['meta_description'] ?? '', 155);
$primaryKeyword = clean_text($body['primary_keyword'] ?? '', 160);
$contentHtml = sanitize_blog_html((string) ($body['content_html'] ?? ''));

$allowedRegions = ['USA', 'Canada', 'Europe', 'Global'];
$targetRegionRaw = clean_text($body['target_region'] ?? 'USA', 24);
$targetRegion = 'USA';
foreach ($allowedRegions as $regionOption) {
    if (strcasecmp($targetRegionRaw, $regionOption) === 0) {
        $targetRegion = $regionOption;
        break;
    }
}

$targetCountryRaw = strtolower(clean_text($body['target_country'] ?? '', 8));
if (!in_array($targetCountryRaw, ['us', 'ca', 'gb'], true)) {
    $targetCountryRaw = $targetRegion === 'Canada' ? 'ca' : ($targetRegion === 'Europe' ? 'gb' : 'us');
}
$targetCountry = $targetCountryRaw;

$statusRaw = strtolower(clean_text($body['status'] ?? 'published', 16));
$status = in_array($statusRaw, ['published', 'draft'], true) ? $statusRaw : 'published';

if ($slug === '' || $title === '' || $metaDescription === '' || $primaryKeyword === '' || $contentHtml === '') {
    json_response([
        'success' => false,
        'error' => 'Missing required fields: slug, title, meta_description, primary_keyword, and content_html are required.',
    ], 422);
}

// Validate & normalize 4 Long-Tail Buyer Keywords
$longTailRaw = $body['long_tail_keywords'] ?? [];
if (is_string($longTailRaw)) {
    $decodedLt = json_decode($longTailRaw, true);
    $longTailRaw = is_array($decodedLt)
        ? $decodedLt
        : array_map('trim', explode(',', $longTailRaw));
}
$longTailClean = [];
if (is_array($longTailRaw)) {
    foreach ($longTailRaw as $kw) {
        $k = clean_text($kw, 120);
        if ($k !== '' && !in_array($k, $longTailClean, true)) {
            $longTailClean[] = $k;
        }
        if (count($longTailClean) >= 4) {
            break;
        }
    }
}
$longTailJsonString = json_encode($longTailClean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

// Validate & normalize FAQ JSON array
$faqRaw = $body['faq_json'] ?? [];
if (is_string($faqRaw)) {
    $faqDecoded = json_decode($faqRaw, true);
    $faqRaw = is_array($faqDecoded) ? $faqDecoded : [];
}
$faqClean = [];
if (is_array($faqRaw)) {
    foreach ($faqRaw as $item) {
        if (!is_array($item)) {
            continue;
        }
        $q = clean_text($item['question'] ?? '', 240);
        $a = clean_text($item['answer'] ?? '', 1000);
        if ($q !== '' && $a !== '') {
            $faqClean[] = ['question' => $q, 'answer' => $a];
        }
    }
}
$faqJsonString = json_encode($faqClean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

// Validate Schema JSON-LD (accept array/object or JSON string)
$schemaRaw = $body['schema_json_ld'] ?? '';
if (is_array($schemaRaw)) {
    $schemaJsonLd = json_encode($schemaRaw, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
} else {
    $decodedSchema = json_decode((string) $schemaRaw, true);
    if (is_array($decodedSchema)) {
        $schemaJsonLd = json_encode($decodedSchema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    } else {
        $allKeywords = array_values(array_unique(array_merge([$primaryKeyword], $longTailClean)));
        $schemaJsonLd = json_encode([
            '@context' => 'https://schema.org',
            '@type' => 'Article',
            'headline' => $seoTitle,
            'description' => $metaDescription,
            'keywords' => implode(', ', $allKeywords),
            'mainEntityOfPage' => [
                '@type' => 'WebPage',
                '@id' => 'https://tradeheaven.net/blog/' . $slug,
            ],
            'publisher' => [
                '@type' => 'Organization',
                'name' => 'Trade Heaven',
                'url' => 'https://tradeheaven.net',
            ],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}

try {
    $pdo = get_pdo();
    $sql = <<<'SQL'
        INSERT IGNORE INTO `blogs` (
            `slug`,
            `title`,
            `seo_title`,
            `meta_description`,
            `target_region`,
            `target_country`,
            `primary_keyword`,
            `long_tail_keywords`,
            `content_html`,
            `faq_json`,
            `schema_json_ld`,
            `status`,
            `indexing_status`,
            `published_at`
        ) VALUES (
            :slug,
            :title,
            :seo_title,
            :meta_description,
            :target_region,
            :target_country,
            :primary_keyword,
            :long_tail_keywords,
            :content_html,
            :faq_json,
            :schema_json_ld,
            :status,
            'Pending',
            NOW()
        )
    SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':slug' => $slug,
        ':title' => $title,
        ':seo_title' => $seoTitle,
        ':meta_description' => $metaDescription,
        ':target_region' => $targetRegion,
        ':target_country' => $targetCountry,
        ':primary_keyword' => $primaryKeyword,
        ':long_tail_keywords' => $longTailJsonString,
        ':content_html' => $contentHtml,
        ':faq_json' => $faqJsonString,
        ':schema_json_ld' => $schemaJsonLd,
        ':status' => $status,
    ]);

    $inserted = $stmt->rowCount() > 0;
    $blogId = $inserted ? (int) $pdo->lastInsertId() : null;
    $sitemapUpdated = $status === 'published' ? regenerate_blog_sitemap($pdo) : false;

    json_response([
        'success' => true,
        'inserted' => $inserted,
        'duplicate' => !$inserted,
        'blog_id' => $blogId,
        'slug' => $slug,
        'seo_title' => $seoTitle,
        'primary_keyword' => $primaryKeyword,
        'long_tail_keywords' => $longTailClean,
        'status' => $status,
        'sitemap_updated' => $sitemapUpdated,
    ], 200);
} catch (Throwable $e) {
    error_log('[ingest_blog.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Failed to store blog post'], 500);
}
