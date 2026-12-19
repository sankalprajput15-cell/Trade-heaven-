<?php
declare(strict_types=1);

/**
 * Trade Heaven — Published Blog Slugs Endpoint
 * GET https://tradeheaven.net/api/get_blog_slugs.php
 * Returns JSON list of existing published slugs so the auto-blogger never duplicates a topic.
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(true);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use GET.'], 405);
}

try {
    $pdo = get_pdo();
    $stmt = $pdo->query(
        "SELECT `slug` FROM `blogs` WHERE `status` = 'published' ORDER BY `published_at` DESC, `id` DESC"
    );
    $slugs = array_values(array_map(
        static fn(array $row): string => (string) $row['slug'],
        $stmt->fetchAll()
    ));

    json_response([
        'success' => true,
        'count' => count($slugs),
        'slugs' => $slugs,
    ], 200);
} catch (Throwable $e) {
    error_log('[get_blog_slugs.php] DB Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'Failed to fetch blog slugs'], 500);
}
