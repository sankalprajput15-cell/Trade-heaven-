<?php
declare(strict_types=1);

/**
 * Trade Heaven — Admin SEO & Ranking Tracker API (No Google Cloud / Service Account Keys Needed)
 * Upload to cPanel: public_html/api/seo_tracker.php
 *
 * Actions:
 *   GET  /api/seo_tracker.php?action=state             -> Fetch Looker Studio settings + all published blogs & metrics
 *   POST /api/seo_tracker.php?action=save_settings     -> Save Looker Studio Embed URL & default country
 *   POST /api/seo_tracker.php?action=import_gsc_csv    -> Import Google Search Console Pages CSV & match blog URLs
 *   POST /api/seo_tracker.php?action=update_blog       -> Update indexing_status (Pending/Indexed/Not Indexed) or target_country
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(false);

$providedAdminKey = get_request_header('X-Admin-Key');
if (!verify_secret_key(ADMIN_SECRET_KEY, $providedAdminKey)) {
    json_response(['success' => false, 'error' => 'Unauthorized: invalid or missing X-Admin-Key'], 401);
}

function validate_looker_embed_url(string $rawUrl): string
{
    $url = trim($rawUrl);
    if ($url === '') {
        return '';
    }
    $parts = parse_url($url);
    if (!$parts || ($parts['scheme'] ?? '') !== 'https') {
        json_response(['success' => false, 'error' => 'Looker Studio Embed URL must use https://'], 422);
    }
    $host = strtolower((string) ($parts['host'] ?? ''));
    $allowedHosts = ['lookerstudio.google.com', 'datastudio.google.com'];
    if (!in_array($host, $allowedHosts, true)) {
        json_response([
            'success' => false,
            'error' => 'Only official Google Looker Studio URLs (lookerstudio.google.com) are allowed.',
        ], 422);
    }
    return clean_text($url, 1024);
}

function extract_blog_slug_from_url(string $rawPage): ?string
{
    $clean = trim($rawPage);
    if ($clean === '') {
        return null;
    }
    $path = parse_url($clean, PHP_URL_PATH);
    if (!is_string($path) || $path === '') {
        $path = $clean;
    }
    if (preg_match('#/blog/([a-z0-9-]+)/?$#i', $path, $matches)) {
        return strtolower($matches[1]);
    }
    return null;
}

function parse_numeric_metric(string $raw): float
{
    $cleaned = str_replace([',', '%', ' '], '', trim($raw));
    return is_numeric($cleaned) ? (float) $cleaned : 0.0;
}

function load_tracker_state(PDO $pdo): array
{
    $settingsStmt = $pdo->query('SELECT * FROM `seo_tracker_settings` WHERE `id` = 1 LIMIT 1');
    $settings = $settingsStmt->fetch() ?: [
        'looker_studio_embed_url' => '',
        'gsc_property_url' => 'sc-domain:tradeheaven.net',
        'default_target_country' => 'us',
        'last_gsc_csv_import_at' => null,
        'last_gsc_csv_filename' => '',
        'last_gsc_matched_rows' => 0,
    ];

    $blogsStmt = $pdo->query(
        "SELECT
            `id`, `slug`, `title`, `seo_title`, `meta_description`,
            `target_region`, `target_country`, `primary_keyword`, `long_tail_keywords`,
            `status`, `indexing_status`, `gsc_impressions`, `gsc_clicks`,
            `gsc_ctr`, `gsc_avg_position`, `gsc_last_synced_at`, `published_at`
         FROM `blogs`
         WHERE `status` = 'published'
         ORDER BY `published_at` DESC, `id` DESC"
    );
    $rows = $blogsStmt->fetchAll();

    $totalImpressions = 0;
    $totalClicks = 0;
    $indexedCount = 0;
    $positionSum = 0.0;
    $positionCount = 0;

    $blogs = array_map(static function (array $row) use (
        &$totalImpressions,
        &$totalClicks,
        &$indexedCount,
        &$positionSum,
        &$positionCount
    ): array {
        $ltDecoded = is_string($row['long_tail_keywords'] ?? null)
            ? (json_decode((string) $row['long_tail_keywords'], true) ?: [])
            : [];
        $impressions = (int) ($row['gsc_impressions'] ?? 0);
        $clicks = (int) ($row['gsc_clicks'] ?? 0);
        $pos = (float) ($row['gsc_avg_position'] ?? 0);
        $idxStatus = (string) ($row['indexing_status'] ?? ($impressions > 0 ? 'Indexed' : 'Pending'));

        $totalImpressions += $impressions;
        $totalClicks += $clicks;
        if ($idxStatus === 'Indexed') {
            $indexedCount++;
        }
        if ($pos > 0) {
            $positionSum += $pos;
            $positionCount++;
        }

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
            'indexing_status' => $idxStatus,
            'gsc_impressions' => $impressions,
            'gsc_clicks' => $clicks,
            'gsc_ctr' => (float) ($row['gsc_ctr'] ?? 0),
            'gsc_avg_position' => $pos,
            'gsc_last_synced_at' => $row['gsc_last_synced_at'] ?? null,
            'published_at' => (string) $row['published_at'],
        ];
    }, $rows);

    $avgCtr = $totalImpressions > 0 ? round(($totalClicks / $totalImpressions) * 100, 2) : 0.0;
    $avgPosition = $positionCount > 0 ? round($positionSum / $positionCount, 2) : 0.0;

    return [
        'settings' => [
            'lookerStudioEmbedUrl' => (string) ($settings['looker_studio_embed_url'] ?? ''),
            'gscPropertyUrl' => (string) ($settings['gsc_property_url'] ?? 'sc-domain:tradeheaven.net'),
            'defaultTargetCountry' => (string) ($settings['default_target_country'] ?? 'us'),
            'lastGscCsvImportAt' => $settings['last_gsc_csv_import_at'] ?? null,
            'lastGscCsvFilename' => (string) ($settings['last_gsc_csv_filename'] ?? ''),
            'lastGscMatchedRows' => (int) ($settings['last_gsc_matched_rows'] ?? 0),
        ],
        'summary' => [
            'totalBlogs' => count($blogs),
            'indexedBlogs' => $indexedCount,
            'totalImpressions' => $totalImpressions,
            'totalClicks' => $totalClicks,
            'avgCtr' => $avgCtr,
            'avgPosition' => $avgPosition,
        ],
        'blogs' => $blogs,
    ];
}

try {
    $pdo = get_pdo();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $action = strtolower(clean_text($_GET['action'] ?? 'state', 40));

    if ($method === 'GET' || $action === 'state') {
        json_response(['success' => true] + load_tracker_state($pdo), 200);
    }

    if ($method !== 'POST') {
        json_response(['success' => false, 'error' => 'Method not allowed'], 405);
    }

    $body = read_json_body();

    if ($action === 'save_settings') {
        $embedUrl = validate_looker_embed_url((string) ($body['lookerStudioEmbedUrl'] ?? $body['looker_studio_embed_url'] ?? ''));
        $defaultCountry = strtolower(clean_text($body['defaultTargetCountry'] ?? 'us', 8));
        if (!in_array($defaultCountry, ['us', 'ca', 'gb'], true)) {
            $defaultCountry = 'us';
        }
        $gscProperty = clean_text($body['gscPropertyUrl'] ?? 'sc-domain:tradeheaven.net', 255);

        $stmt = $pdo->prepare(
            "INSERT INTO `seo_tracker_settings` (`id`, `looker_studio_embed_url`, `gsc_property_url`, `default_target_country`)
             VALUES (1, :embed_url, :gsc_prop, :country)
             ON DUPLICATE KEY UPDATE
                `looker_studio_embed_url` = VALUES(`looker_studio_embed_url`),
                `gsc_property_url` = VALUES(`gsc_property_url`),
                `default_target_country` = VALUES(`default_target_country`)"
        );
        $stmt->execute([
            ':embed_url' => $embedUrl,
            ':gsc_prop' => $gscProperty,
            ':country' => $defaultCountry,
        ]);

        json_response(['success' => true] + load_tracker_state($pdo), 200);
    }

    if ($action === 'update_blog') {
        $slug = strtolower(clean_text($body['slug'] ?? '', 190));
        if ($slug === '') {
            json_response(['success' => false, 'error' => 'Missing blog slug'], 422);
        }
        $updates = [];
        $params = [':slug' => $slug];

        if (isset($body['indexing_status'])) {
            $status = clean_text($body['indexing_status'], 24);
            if (!in_array($status, ['Pending', 'Indexed', 'Not Indexed'], true)) {
                json_response(['success' => false, 'error' => 'Invalid indexing_status'], 422);
            }
            $updates[] = '`indexing_status` = :indexing_status';
            $params[':indexing_status'] = $status;
        }

        if (isset($body['target_country'])) {
            $country = strtolower(clean_text($body['target_country'], 8));
            if (in_array($country, ['us', 'ca', 'gb'], true)) {
                $updates[] = '`target_country` = :target_country';
                $params[':target_country'] = $country;
            }
        }

        if (empty($updates)) {
            json_response(['success' => false, 'error' => 'No valid fields provided'], 422);
        }

        $sql = 'UPDATE `blogs` SET ' . implode(', ', $updates) . ' WHERE `slug` = :slug LIMIT 1';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        json_response(['success' => true] + load_tracker_state($pdo), 200);
    }

    if ($action === 'import_gsc_csv') {
        $csvText = (string) ($body['csvText'] ?? '');
        $fileName = clean_text($body['fileName'] ?? 'gsc-pages-export.csv', 255);
        if (trim($csvText) === '') {
            json_response(['success' => false, 'error' => 'CSV content is empty'], 422);
        }

        $lines = preg_split('/\r\n|\r|\n/', trim($csvText));
        if (!$lines || count($lines) < 2) {
            json_response(['success' => false, 'error' => 'CSV must contain a header row and at least one data row'], 422);
        }

        $headers = array_map(static fn($h) => strtolower(trim((string) $h, " \t\n\r\0\x0B\xEF\xBB\xBF")), str_getcsv($lines[0]));
        $urlIdx = null;
        $clicksIdx = null;
        $imprIdx = null;
        $ctrIdx = null;
        $posIdx = null;

        foreach ($headers as $i => $h) {
            if ($urlIdx === null && (str_contains($h, 'page') || str_contains($h, 'url'))) {
                $urlIdx = $i;
            } elseif ($clicksIdx === null && str_contains($h, 'click')) {
                $clicksIdx = $i;
            } elseif ($imprIdx === null && str_contains($h, 'impression')) {
                $imprIdx = $i;
            } elseif ($ctrIdx === null && str_contains($h, 'ctr')) {
                $ctrIdx = $i;
            } elseif ($posIdx === null && (str_contains($h, 'position') || str_contains($h, 'rank'))) {
                $posIdx = $i;
            }
        }

        if ($urlIdx === null || $imprIdx === null) {
            json_response([
                'success' => false,
                'error' => 'Could not find required GSC columns (Top pages / Page, Clicks, Impressions, CTR, Position).',
            ], 422);
        }

        $updateStmt = $pdo->prepare(
            "UPDATE `blogs`
             SET
                `gsc_clicks` = :clicks,
                `gsc_impressions` = :impressions,
                `gsc_ctr` = :ctr,
                `gsc_avg_position` = :position,
                `indexing_status` = CASE WHEN :impressions_check > 0 THEN 'Indexed' ELSE `indexing_status` END,
                `gsc_last_synced_at` = NOW()
             WHERE `slug` = :slug"
        );

        $processedRows = 0;
        $matchedRows = 0;

        for ($r = 1; $r < count($lines); $r++) {
            $line = trim($lines[$r]);
            if ($line === '') {
                continue;
            }
            $cols = str_getcsv($line);
            $processedRows++;
            $slug = extract_blog_slug_from_url((string) ($cols[$urlIdx] ?? ''));
            if ($slug === null) {
                continue;
            }

            $clicks = $clicksIdx !== null ? (int) round(parse_numeric_metric((string) ($cols[$clicksIdx] ?? '0'))) : 0;
            $impressions = (int) round(parse_numeric_metric((string) ($cols[$imprIdx] ?? '0')));
            $ctr = $ctrIdx !== null
                ? parse_numeric_metric((string) ($cols[$ctrIdx] ?? '0'))
                : ($impressions > 0 ? round(($clicks / $impressions) * 100, 2) : 0.0);
            $position = $posIdx !== null ? round(parse_numeric_metric((string) ($cols[$posIdx] ?? '0')), 2) : 0.0;

            $updateStmt->execute([
                ':clicks' => max(0, $clicks),
                ':impressions' => max(0, $impressions),
                ':ctr' => max(0.0, $ctr),
                ':position' => max(0.0, $position),
                ':impressions_check' => max(0, $impressions),
                ':slug' => $slug,
            ]);
            if ($updateStmt->rowCount() > 0) {
                $matchedRows++;
            }
        }

        $logStmt = $pdo->prepare(
            "UPDATE `seo_tracker_settings`
             SET `last_gsc_csv_import_at` = NOW(),
                 `last_gsc_csv_filename` = :fname,
                 `last_gsc_matched_rows` = :matched
             WHERE `id` = 1"
        );
        $logStmt->execute([
            ':fname' => $fileName,
            ':matched' => $matchedRows,
        ]);

        json_response([
            'success' => true,
            'processedRows' => $processedRows,
            'matchedRows' => $matchedRows,
        ] + load_tracker_state($pdo), 200);
    }

    json_response(['success' => false, 'error' => 'Unknown action'], 400);
} catch (Throwable $e) {
    error_log('[seo_tracker.php] Error: ' . $e->getMessage());
    json_response(['success' => false, 'error' => 'SEO Tracker operation failed'], 500);
}
