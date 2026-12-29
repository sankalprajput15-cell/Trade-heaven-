<?php
/**
 * Trade Heaven - Client Video Testimonials Engine
 * Supports YouTube (youtube-nocookie), Vimeo (dnt=1), and uploaded MP4/WebM videos.
 */

error_reporting(0);
ini_set('display_errors', '0');

require_once __DIR__ . '/cms-engine.php';

function th_test_ensure_schema(?PDO $pdo): void {
    static $done = false;
    if ($done || !$pdo) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS site_video_testimonials (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            client_name VARCHAR(180) NOT NULL,
            company_name VARCHAR(220) NOT NULL,
            country VARCHAR(120) DEFAULT '',
            sector VARCHAR(120) DEFAULT '',
            quote_text TEXT,
            video_source_type ENUM('youtube','vimeo','mp4') NOT NULL DEFAULT 'youtube',
            video_url VARCHAR(600) NOT NULL,
            thumbnail_url VARCHAR(600) DEFAULT '',
            duration_label VARCHAR(40) DEFAULT '',
            featured TINYINT(1) NOT NULL DEFAULT 0,
            sort_order INT NOT NULL DEFAULT 0,
            is_published TINYINT(1) NOT NULL DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_test_pub_sort (is_published, sort_order)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Throwable $e) {
        // tolerate variance
    }
}

function th_test_state_file(): string {
    $dir = __DIR__ . '/assets/uploads';
    if (!@is_dir($dir)) @mkdir($dir, 0755, true);
    return $dir . '/site_video_testimonials.json';
}

function th_test_load_fallback(): array {
    $file = th_test_state_file();
    if (!@is_file($file)) return [];
    $raw = @file_get_contents($file);
    $parsed = is_string($raw) ? json_decode($raw, true) : null;
    return is_array($parsed) ? array_values($parsed) : [];
}

function th_test_save_fallback(array $rows): bool {
    $file = th_test_state_file();
    $tmp = $file . '.tmp.' . getmypid();
    $encoded = json_encode(array_values($rows), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if (!is_string($encoded)) return false;
    if (@file_put_contents($tmp, $encoded, LOCK_EX) === false) return false;
    return @rename($tmp, $file);
}

function th_test_derive_youtube_thumb(string $url): string {
    if (preg_match('/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/', $url, $m)) {
        return 'https://img.youtube.com/vi/' . $m[1] . '/hqdefault.jpg';
    }
    return '';
}

function th_test_list(?PDO $pdo, bool $includeUnpublished = false): array {
    if ($pdo) {
        try {
            $sql = $includeUnpublished
                ? "SELECT * FROM site_video_testimonials ORDER BY featured DESC, sort_order ASC, id DESC"
                : "SELECT * FROM site_video_testimonials WHERE is_published = 1 ORDER BY featured DESC, sort_order ASC, id DESC";
            $rows = $pdo->query($sql)->fetchAll() ?: [];
            foreach ($rows as &$r) {
                $r['id'] = (int)($r['id'] ?? 0);
                $r['featured'] = (int)($r['featured'] ?? 0);
                $r['sort_order'] = (int)($r['sort_order'] ?? 0);
                $r['is_published'] = (int)($r['is_published'] ?? 0);
            }
            unset($r);
            return ['source' => 'mysql', 'items' => $rows];
        } catch (Throwable $e) {
            // fallback
        }
    }
    $rows = th_test_load_fallback();
    if (!$includeUnpublished) {
        $rows = array_values(array_filter($rows, static fn($r) => !empty($r['is_published'])));
    }
    usort($rows, static function ($a, $b) {
        $fa = (int)($a['featured'] ?? 0);
        $fb = (int)($b['featured'] ?? 0);
        if ($fa !== $fb) return $fb <=> $fa;
        return ((int)($a['sort_order'] ?? 0)) <=> ((int)($b['sort_order'] ?? 0));
    });
    return ['source' => 'json_fallback', 'items' => $rows];
}

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    th_cms_send_no_store_headers();
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    $action = trim((string)($_GET['action'] ?? $_POST['action'] ?? 'list_testimonials'));
    $pdo = th_cms_get_pdo();
    th_test_ensure_schema($pdo);

    if ($action === 'list_testimonials') {
        $isAdmin = th_cms_verify_admin_jwt() !== null;
        $includeAll = $isAdmin && !empty($_GET['include_all']);
        $res = th_test_list($pdo, $includeAll);
        th_cms_respond(['success' => true, 'source' => $res['source'], 'testimonials' => $res['items']]);
    }

    // Admin write actions
    th_cms_require_admin();
    $body = th_cms_read_json_body();

    if ($action === 'save_testimonial') {
        $id = (int)($body['id'] ?? 0);
        $title = trim((string)($body['title'] ?? ''));
        $clientName = trim((string)($body['client_name'] ?? ''));
        $companyName = trim((string)($body['company_name'] ?? ''));
        $videoUrl = th_cms_sanitize_url((string)($body['video_url'] ?? ''));
        if ($title === '' || $clientName === '' || $videoUrl === '') {
            th_cms_respond(['success' => false, 'message' => 'Title, client name, and valid video URL are required.'], 400);
        }
        $country = trim(substr((string)($body['country'] ?? ''), 0, 120));
        $sector = trim(substr((string)($body['sector'] ?? ''), 0, 120));
        $quoteText = trim((string)($body['quote_text'] ?? ''));
        $sourceType = in_array((string)($body['video_source_type'] ?? 'youtube'), ['youtube', 'vimeo', 'mp4'], true)
            ? (string)$body['video_source_type']
            : 'youtube';
        $thumbUrl = th_cms_sanitize_url((string)($body['thumbnail_url'] ?? ''));
        if ($thumbUrl === '' && $sourceType === 'youtube') {
            $thumbUrl = th_test_derive_youtube_thumb($videoUrl);
        }
        $durationLabel = trim(substr((string)($body['duration_label'] ?? ''), 0, 40));
        $featured = !empty($body['featured']) ? 1 : 0;
        $sortOrder = (int)($body['sort_order'] ?? 0);
        $isPublished = isset($body['is_published']) ? (!empty($body['is_published']) ? 1 : 0) : 1;

        if ($pdo) {
            if ($id > 0) {
                $stmt = $pdo->prepare("UPDATE site_video_testimonials SET title=?, client_name=?, company_name=?, country=?, sector=?, quote_text=?, video_source_type=?, video_url=?, thumbnail_url=?, duration_label=?, featured=?, sort_order=?, is_published=? WHERE id=?");
                $stmt->execute([$title, $clientName, $companyName, $country, $sector, $quoteText, $sourceType, $videoUrl, $thumbUrl, $durationLabel, $featured, $sortOrder, $isPublished, $id]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO site_video_testimonials (title, client_name, company_name, country, sector, quote_text, video_source_type, video_url, thumbnail_url, duration_label, featured, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([$title, $clientName, $companyName, $country, $sector, $quoteText, $sourceType, $videoUrl, $thumbUrl, $durationLabel, $featured, $sortOrder, $isPublished]);
                $id = (int)$pdo->lastInsertId();
            }
        } else {
            $rows = th_test_load_fallback();
            $record = [
                'id' => $id,
                'title' => $title,
                'client_name' => $clientName,
                'company_name' => $companyName,
                'country' => $country,
                'sector' => $sector,
                'quote_text' => $quoteText,
                'video_source_type' => $sourceType,
                'video_url' => $videoUrl,
                'thumbnail_url' => $thumbUrl,
                'duration_label' => $durationLabel,
                'featured' => $featured,
                'sort_order' => $sortOrder,
                'is_published' => $isPublished,
                'updated_at' => gmdate('Y-m-d H:i:s'),
            ];
            if ($id > 0) {
                $updated = false;
                foreach ($rows as &$r) {
                    if ((int)($r['id'] ?? 0) === $id) { $r = $record; $updated = true; break; }
                }
                unset($r);
                if (!$updated) $rows[] = $record;
            } else {
                $maxId = 0;
                foreach ($rows as $r) $maxId = max($maxId, (int)($r['id'] ?? 0));
                $id = $maxId + 1;
                $record['id'] = $id;
                $record['created_at'] = gmdate('Y-m-d H:i:s');
                $rows[] = $record;
            }
            th_test_save_fallback($rows);
        }

        th_cms_respond([
            'success' => true,
            'testimonial' => [
                'id' => $id,
                'title' => $title,
                'client_name' => $clientName,
                'company_name' => $companyName,
                'country' => $country,
                'sector' => $sector,
                'quote_text' => $quoteText,
                'video_source_type' => $sourceType,
                'video_url' => $videoUrl,
                'thumbnail_url' => $thumbUrl,
                'duration_label' => $durationLabel,
                'featured' => $featured,
                'sort_order' => $sortOrder,
                'is_published' => $isPublished,
            ],
        ]);
    }

    if ($action === 'delete_testimonial') {
        $id = (int)($body['id'] ?? 0);
        if ($id <= 0) th_cms_respond(['success' => false, 'message' => 'Invalid testimonial id.'], 400);
        if ($pdo) {
            $pdo->prepare("DELETE FROM site_video_testimonials WHERE id = ?")->execute([$id]);
        } else {
            $rows = array_values(array_filter(th_test_load_fallback(), static fn($r) => (int)($r['id'] ?? 0) !== $id));
            th_test_save_fallback($rows);
        }
        th_cms_respond(['success' => true, 'id' => $id]);
    }

    if ($action === 'reorder_testimonials') {
        $orderedIds = is_array($body['ordered_ids'] ?? null) ? array_map('intval', $body['ordered_ids']) : [];
        if ($pdo) {
            $stmt = $pdo->prepare("UPDATE site_video_testimonials SET sort_order = ? WHERE id = ?");
            foreach ($orderedIds as $idx => $tid) {
                if ($tid > 0) $stmt->execute([$idx, $tid]);
            }
        } else {
            $rows = th_test_load_fallback();
            $rank = array_flip($orderedIds);
            foreach ($rows as &$r) {
                $tid = (int)($r['id'] ?? 0);
                if (isset($rank[$tid])) $r['sort_order'] = $rank[$tid];
            }
            unset($r);
            th_test_save_fallback($rows);
        }
        th_cms_respond(['success' => true, 'ordered_ids' => $orderedIds]);
    }

    th_cms_respond(['success' => false, 'message' => 'Unknown testimonial action.'], 400);
}
