<?php
declare(strict_types=1);

/**
 * Trade Heaven — Public B2B SEO Blog Reader API
 * GET https://tradeheaven.net/api/get_blogs.php
 *   - Returns all published blog posts (supports optional ?region=USA|Canada|Europe|Global & ?search=...)
 * GET https://tradeheaven.net/api/get_blogs.php?slug=<slug>
 *   - Returns the full published article matching <slug>
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(true);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use GET.'], 405);
}

$slug = strtolower(clean_text($_GET['slug'] ?? '', 190));

try {
    $pdo = get_pdo();

    $formatRow = static function (array $row): array {
        $faqDecoded = is_string($row['faq_json'] ?? null)
            ? (json_decode((string) $row['faq_json'], true) ?: [])
            : (is_array($row['faq_json'] ?? null) ? $row['faq_json'] : []);
        $ltDecoded = is_string($row['long_tail_keywords'] ?? null)
            ? (json_decode((string) $row['long_tail_keywords'], true) ?: [])
            : (is_array($row['long_tail_keywords'] ?? null) ? $row['long_tail_keywords'] : []);

        return [
            'id' => (int) $row['id'],
            'slug' => (string) $row['slug'],
            'title' => (string) $row['title'],
            'seo_title' => (string) (($row['seo_title'] ?? '') !== '' ? $row['seo_title'] : $row['title']),
            'meta_description' => (string) $row['meta_description'],
            'target_region' => (string) $row['target_region'],
            'target_country' => (string) ($row['target_country'] ?? 'us'),
            'primary_keyword' => (string) $row['primary_keyword'],
            'long_tail_keywords' => is_array($ltDecoded) ? array_values($ltDecoded) : [],
            'content_html' => (string) $row['content_html'],
            'faq_json' => $faqDecoded,
            'schema_json_ld' => (string) $row['schema_json_ld'],
            'status' => (string) $row['status'],
            'indexing_status' => (string) ($row['indexing_status'] ?? 'Pending'),
            'gsc_impressions' => (int) ($row['gsc_impressions'] ?? 0),
            'gsc_clicks' => (int) ($row['gsc_clicks'] ?? 0),
            'gsc_ctr' => (float) ($row['gsc_ctr'] ?? 0),
            'gsc_avg_position' => (float) ($row['gsc_avg_position'] ?? 0),
            'gsc_last_synced_at' => $row['gsc_last_synced_at'] ?? null,
            'published_at' => (string) $row['published_at'],
        ];
    };

    if ($slug !== '') {
        $stmt = $pdo->prepare(
            "SELECT * FROM `blogs` WHERE `slug` = :slug AND `status` = 'published' LIMIT 1"
        );
        $stmt->execute([':slug' => $slug]);
        $row = $stmt->fetch();

        if (!$row) {
            json_response(['success' => false, 'error' => 'Blog post not found'], 404);
        }

        json_response([
            'success' => true,
            'blog' => $formatRow($row),
        ], 200);
    }

    $region = clean_text($_GET['region'] ?? 'ALL', 24);
    $search = clean_text($_GET['search'] ?? '', 120);

    $where = ["`status` = 'published'"];
    $params = [];

    if ($region !== '' && strtoupper($region) !== 'ALL') {
        $allowedRegions = ['USA', 'Canada', 'Europe', 'Global'];
        foreach ($allowedRegions as $validRegion) {
            if (strcasecmp($region, $validRegion) === 0) {
                $where[] = '`target_region` = :target_region';
                $params[':target_region'] = $validRegion;
                break;
            }
        }
    }

    if ($search !== '') {
        $where[] = '(`title` LIKE :search_title OR `meta_description` LIKE :search_desc OR `primary_keyword` LIKE :search_kw)';
        $like = '%' . $search . '%';
        $params[':search_title'] = $like;
        $params[':search_desc'] = $like;
        $params[':search_kw'] = $like;
    }

    $sql = 'SELECT * FROM `blogs` WHERE ' . implode(' AND ', $where) . ' ORDER BY `published_at` DESC, `id` DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $blogs = array_map($formatRow, $rows);

    json_response([
        'success' => true,
        'count' => count($blogs),
        'blogs' => $blogs,
    ], 200);
} catch (Throwable $e) {
    error_log('[get_blogs.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Failed to fetch blogs'], 500);
}
