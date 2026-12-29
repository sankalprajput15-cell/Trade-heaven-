<?php
/**
 * Trade Heaven - Universal Site-Wide Admin CMS Engine
 * Apache + PHP 8.2 + MySQL PDO (with JSON fallback) for Multi-Domain BigRock Hosting.
 */

if (!defined('TH_CMS_ENGINE_BOOTED')) {
    define('TH_CMS_ENGINE_BOOTED', true);
}

error_reporting(0);
ini_set('display_errors', '0');

function th_cms_send_no_store_headers(): void {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('Expires: 0');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
}

function th_cms_respond(array $payload, int $status = 200): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function th_cms_find_cpanel_home(): string {
    $cur = __DIR__;
    for ($i = 0; $i < 6; $i++) {
        $base = basename($cur);
        if ($base === 'public_html' || $base === 'htdocs' || $base === 'www') {
            return dirname($cur);
        }
        $parent = dirname($cur);
        if ($parent === $cur || $parent === '') break;
        $cur = $parent;
    }
    return dirname(__DIR__);
}

function th_cms_bootstrap_private_config(): void {
    static $loaded = false;
    if ($loaded) return;
    $loaded = true;
    $home = th_cms_find_cpanel_home();
    $candidates = [
        $home . '/tradeheaven_private/private_config.php',
        $home . '/bigrock-private/private_config.php',
        dirname(__DIR__) . '/tradeheaven_private/private_config.php',
        dirname(__DIR__) . '/bigrock-private/private_config.php',
        __DIR__ . '/private_config.php',
    ];
    foreach ($candidates as $path) {
        if ($path && @is_file($path)) {
            @include_once $path;
            break;
        }
    }
}

function th_cms_get_pdo(): ?PDO {
    static $cached = null;
    static $tried = false;
    if ($tried) return $cached;
    $tried = true;
    th_cms_bootstrap_private_config();

    $host = defined('DB_HOST') ? (string)DB_HOST : (string)(getenv('DB_HOST') ?: 'localhost');
    $name = defined('DB_NAME') ? (string)DB_NAME : (string)(getenv('DB_NAME') ?: '');
    $user = defined('DB_USER') ? (string)DB_USER : (string)(getenv('DB_USER') ?: '');
    $pass = defined('DB_PASS') ? (string)DB_PASS : (string)(getenv('DB_PASS') ?: '');

    if ($name === '' || $user === '' || $pass === '') {
        return null;
    }

    $dsn = "mysql:host={$host};dbname={$name};charset=utf8mb4";
    try {
        $cached = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4",
        ]);
    } catch (Throwable $e) {
        $cached = null;
    }
    return $cached;
}

function th_cms_ensure_schema(?PDO $pdo): void {
    static $done = false;
    if ($done || !$pdo) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS site_cms_overrides (
            id INT AUTO_INCREMENT PRIMARY KEY,
            element_key VARCHAR(220) NOT NULL UNIQUE,
            page_key VARCHAR(120) NOT NULL DEFAULT 'global',
            element_type ENUM('text','rich_text','link','image','video','button','metric','json') NOT NULL DEFAULT 'text',
            content_value MEDIUMTEXT,
            href_value VARCHAR(600) DEFAULT '',
            media_alt VARCHAR(300) DEFAULT '',
            is_hidden TINYINT(1) NOT NULL DEFAULT 0,
            updated_by VARCHAR(190) DEFAULT '',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_cms_ovr_page (page_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        $pdo->exec("CREATE TABLE IF NOT EXISTS site_cms_blocks (
            id INT AUTO_INCREMENT PRIMARY KEY,
            page_key VARCHAR(120) NOT NULL DEFAULT 'home',
            zone_key VARCHAR(120) NOT NULL DEFAULT 'main',
            block_type VARCHAR(60) NOT NULL DEFAULT 'heading_text',
            payload_json MEDIUMTEXT NOT NULL,
            sort_order INT NOT NULL DEFAULT 0,
            is_hidden TINYINT(1) NOT NULL DEFAULT 0,
            updated_by VARCHAR(190) DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_cms_blk_page_zone (page_key, zone_key, sort_order)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        $pdo->exec("CREATE TABLE IF NOT EXISTS site_cms_pages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            slug VARCHAR(160) NOT NULL UNIQUE,
            title VARCHAR(255) NOT NULL,
            meta_title VARCHAR(255) DEFAULT '',
            meta_description VARCHAR(500) DEFAULT '',
            is_published TINYINT(1) NOT NULL DEFAULT 1,
            show_in_nav TINYINT(1) NOT NULL DEFAULT 0,
            nav_label VARCHAR(100) DEFAULT '',
            updated_by VARCHAR(190) DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        $pdo->exec("CREATE TABLE IF NOT EXISTS site_cms_revisions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            entity_type ENUM('override','block','page') NOT NULL,
            entity_key VARCHAR(220) NOT NULL,
            previous_payload_json MEDIUMTEXT NOT NULL,
            changed_by VARCHAR(190) DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_cms_rev_created (created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Throwable $e) {
        // Ignore schema variance gracefully
    }
}

function th_cms_state_file(): string {
    $dir = __DIR__ . '/assets/uploads';
    if (!@is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $dir . '/site_cms_state.json';
}

function th_cms_load_fallback(): array {
    $file = th_cms_state_file();
    $default = [
        'overrides' => [],
        'blocks' => [],
        'pages' => [],
        'revisions' => [],
        'updated_at' => gmdate('c'),
    ];
    if (!@is_file($file)) return $default;
    $raw = @file_get_contents($file);
    $parsed = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($parsed)) return $default;
    return [
        'overrides' => is_array($parsed['overrides'] ?? null) ? $parsed['overrides'] : [],
        'blocks' => is_array($parsed['blocks'] ?? null) ? $parsed['blocks'] : [],
        'pages' => is_array($parsed['pages'] ?? null) ? $parsed['pages'] : [],
        'revisions' => is_array($parsed['revisions'] ?? null) ? $parsed['revisions'] : [],
        'updated_at' => (string)($parsed['updated_at'] ?? gmdate('c')),
    ];
}

function th_cms_save_fallback(array $state): bool {
    $state['updated_at'] = gmdate('c');
    if (isset($state['revisions']) && is_array($state['revisions']) && count($state['revisions']) > 30) {
        $state['revisions'] = array_slice($state['revisions'], 0, 30);
    }
    $file = th_cms_state_file();
    $tmp = $file . '.tmp.' . getmypid();
    $encoded = json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if (!is_string($encoded)) return false;
    if (@file_put_contents($tmp, $encoded, LOCK_EX) === false) return false;
    return @rename($tmp, $file);
}

function th_cms_get_jwt_secret(): string {
    $env = getenv('TH_JWT_SECRET');
    if (is_string($env) && strlen($env) >= 16) return $env;
    $home = th_cms_find_cpanel_home();
    $candidates = [
        __DIR__ . '/.th_jwt_secret',
        dirname(__DIR__) . '/.th_jwt_secret',
        $home . '/tradeheaven_private/.th_jwt_secret',
    ];
    foreach ($candidates as $file) {
        if (@is_file($file)) {
            $val = trim((string)@file_get_contents($file));
            if (strlen($val) >= 16) return $val;
        }
    }
    return '';
}

function th_cms_verify_admin_jwt(): ?array {
    $hdr = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (stripos($hdr, 'Bearer ') !== 0) return null;
    $token = trim(substr($hdr, 7));
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    $secret = th_cms_get_jwt_secret();
    if ($secret === '') return null;

    [$h64, $p64, $s64] = $parts;
    $expected = rtrim(strtr(base64_encode(hash_hmac('sha256', "$h64.$p64", $secret, true)), '+/', '-_'), '=');
    if (!hash_equals($expected, $s64)) return null;
    $payload = json_decode((string)base64_decode(strtr($p64, '-_', '+/')), true);
    if (!is_array($payload)) return null;
    if (isset($payload['exp']) && (int)$payload['exp'] > 0 && time() > (int)$payload['exp']) return null;

    $role = strtoupper((string)($payload['role'] ?? ''));
    $email = strtolower(trim((string)($payload['email'] ?? '')));
    $allowed = ['yr943334@gmail.com', 'sankalprajput15@gmail.com'];
    if ($role !== 'ADMIN' && !in_array($email, $allowed, true)) {
        return null;
    }
    return $payload;
}

function th_cms_require_admin(): array {
    $claims = th_cms_verify_admin_jwt();
    if (!$claims) {
        th_cms_respond(['success' => false, 'message' => 'Unauthorized: valid Admin Bearer JWT required.'], 401);
    }
    return $claims;
}

function th_cms_sanitize_url(string $raw): string {
    $u = trim($raw);
    if ($u === '') return '';
    if (preg_match('/^\s*(javascript|data|vbscript|file):/i', $u)) return '';
    if (strpos($u, '//') === 0) return '';
    if (strpos($u, '/') === 0) return $u;
    if (preg_match('/^(https?:|mailto:|tel:)/i', $u)) return $u;
    return '';
}

function th_cms_slugify(string $raw): string {
    $s = strtolower(trim($raw));
    $s = (string)preg_replace('/[^a-z0-9-]+/', '-', $s);
    $s = (string)preg_replace('/-+/', '-', $s);
    return trim($s, '-');
}

function th_cms_push_revision(?PDO $pdo, string $entityType, string $entityKey, array $prevPayload, string $changedBy): void {
    $json = json_encode($prevPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("INSERT INTO site_cms_revisions (entity_type, entity_key, previous_payload_json, changed_by) VALUES (?, ?, ?, ?)");
            $stmt->execute([$entityType, $entityKey, $json, $changedBy]);
            $pdo->exec("DELETE FROM site_cms_revisions WHERE id NOT IN (SELECT id FROM (SELECT id FROM site_cms_revisions ORDER BY id DESC LIMIT 30) t)");
        } catch (Throwable $e) {
            // ignore
        }
        return;
    }
    $state = th_cms_load_fallback();
    $nextId = 1;
    foreach ($state['revisions'] as $r) {
        $nextId = max($nextId, (int)($r['id'] ?? 0) + 1);
    }
    array_unshift($state['revisions'], [
        'id' => $nextId,
        'entity_type' => $entityType,
        'entity_key' => $entityKey,
        'previous_payload_json' => $json,
        'changed_by' => $changedBy,
        'created_at' => gmdate('Y-m-d H:i:s'),
    ]);
    $state['revisions'] = array_slice($state['revisions'], 0, 30);
    th_cms_save_fallback($state);
}

function th_cms_read_json_body(): array {
    $raw = file_get_contents('php://input');
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) return $decoded;
    }
    return is_array($_POST) ? $_POST : [];
}

function th_cms_get_bundle(?PDO $pdo, string $pageFilter = ''): array {
    if ($pdo) {
        try {
            if ($pageFilter !== '') {
                $stmtO = $pdo->prepare("SELECT element_key, page_key, element_type, content_value, href_value, media_alt, is_hidden, updated_at FROM site_cms_overrides WHERE page_key = ? OR page_key = 'global'");
                $stmtO->execute([$pageFilter]);
                $overrides = $stmtO->fetchAll() ?: [];

                $stmtB = $pdo->prepare("SELECT id, page_key, zone_key, block_type, payload_json, sort_order, is_hidden, updated_at FROM site_cms_blocks WHERE page_key = ? ORDER BY sort_order ASC, id ASC");
                $stmtB->execute([$pageFilter]);
                $blocks = $stmtB->fetchAll() ?: [];
            } else {
                $overrides = $pdo->query("SELECT element_key, page_key, element_type, content_value, href_value, media_alt, is_hidden, updated_at FROM site_cms_overrides")->fetchAll() ?: [];
                $blocks = $pdo->query("SELECT id, page_key, zone_key, block_type, payload_json, sort_order, is_hidden, updated_at FROM site_cms_blocks ORDER BY sort_order ASC, id ASC")->fetchAll() ?: [];
            }
            $pages = $pdo->query("SELECT id, slug, title, meta_title, meta_description, is_published, show_in_nav, nav_label, created_at, updated_at FROM site_cms_pages ORDER BY title ASC")->fetchAll() ?: [];

            $overrideMap = [];
            foreach ($overrides as $o) {
                $o['is_hidden'] = (int)($o['is_hidden'] ?? 0);
                $overrideMap[(string)$o['element_key']] = $o;
            }
            foreach ($blocks as &$b) {
                $b['id'] = (int)($b['id'] ?? 0);
                $b['sort_order'] = (int)($b['sort_order'] ?? 0);
                $b['is_hidden'] = (int)($b['is_hidden'] ?? 0);
            }
            unset($b);
            foreach ($pages as &$p) {
                $p['id'] = (int)($p['id'] ?? 0);
                $p['is_published'] = (int)($p['is_published'] ?? 0);
                $p['show_in_nav'] = (int)($p['show_in_nav'] ?? 0);
            }
            unset($p);
            return [
                'success' => true,
                'source' => 'mysql',
                'overrides' => $overrideMap,
                'blocks' => $blocks,
                'pages' => $pages,
                'fetched_at' => gmdate('c'),
            ];
        } catch (Throwable $e) {
            // Fall through to JSON fallback
        }
    }

    $state = th_cms_load_fallback();
    $overrideMap = [];
    foreach ($state['overrides'] as $k => $o) {
        if ($pageFilter !== '' && ($o['page_key'] ?? 'global') !== $pageFilter && ($o['page_key'] ?? 'global') !== 'global') {
            continue;
        }
        $overrideMap[$k] = $o;
    }
    $blocks = array_values(array_filter($state['blocks'], static function ($b) use ($pageFilter) {
        if ($pageFilter === '') return true;
        return ($b['page_key'] ?? '') === $pageFilter;
    }));
    usort($blocks, static fn($a, $b) => ((int)($a['sort_order'] ?? 0)) <=> ((int)($b['sort_order'] ?? 0)));

    return [
        'success' => true,
        'source' => 'json_fallback',
        'overrides' => $overrideMap,
        'blocks' => $blocks,
        'pages' => array_values($state['pages']),
        'fetched_at' => gmdate('c'),
    ];
}

// Entrypoint
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    th_cms_send_no_store_headers();
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    $action = trim((string)($_GET['action'] ?? $_POST['action'] ?? 'get_site_cms_bundle'));
    $pdo = th_cms_get_pdo();
    th_cms_ensure_schema($pdo);

    if ($action === 'get_site_cms_bundle') {
        $page = trim((string)($_GET['page'] ?? ''));
        th_cms_respond(th_cms_get_bundle($pdo, $page));
    }

    if ($action === 'get_custom_page') {
        $slug = th_cms_slugify((string)($_GET['slug'] ?? ''));
        if ($slug === '') {
            th_cms_respond(['success' => false, 'message' => 'Missing page slug.'], 400);
        }
        $bundle = th_cms_get_bundle($pdo, 'p:' . $slug);
        $page = null;
        foreach ($bundle['pages'] as $p) {
            if (strtolower((string)($p['slug'] ?? '')) === $slug) {
                $page = $p;
                break;
            }
        }
        if (!$page) {
            th_cms_respond(['success' => false, 'message' => 'Custom page not found.'], 404);
        }
        $isAdmin = th_cms_verify_admin_jwt() !== null;
        if ((int)($page['is_published'] ?? 0) !== 1 && !$isAdmin) {
            th_cms_respond(['success' => false, 'message' => 'Custom page not published.'], 404);
        }
        th_cms_respond(['success' => true, 'page' => $page, 'blocks' => $bundle['blocks'], 'overrides' => $bundle['overrides']]);
    }

    // All write / admin endpoints require HS256 Admin Bearer JWT
    $claims = th_cms_require_admin();
    $adminEmail = strtolower(trim((string)($claims['email'] ?? 'admin')));
    $body = th_cms_read_json_body();

    if ($action === 'save_override') {
        $elementKey = trim((string)($body['element_key'] ?? ''));
        if ($elementKey === '' || strlen($elementKey) > 220) {
            th_cms_respond(['success' => false, 'message' => 'Invalid element_key.'], 400);
        }
        $pageKey = trim((string)($body['page_key'] ?? 'global')) ?: 'global';
        $allowedTypes = ['text', 'rich_text', 'link', 'image', 'video', 'button', 'metric', 'json'];
        $elementType = in_array((string)($body['element_type'] ?? 'text'), $allowedTypes, true) ? (string)$body['element_type'] : 'text';
        $contentValue = (string)($body['content_value'] ?? '');
        $hrefValue = th_cms_sanitize_url((string)($body['href_value'] ?? ''));
        $mediaAlt = trim(substr((string)($body['media_alt'] ?? ''), 0, 300));
        $isHidden = !empty($body['is_hidden']) ? 1 : 0;

        if ($pdo) {
            $prevStmt = $pdo->prepare("SELECT * FROM site_cms_overrides WHERE element_key = ?");
            $prevStmt->execute([$elementKey]);
            $prev = $prevStmt->fetch();
            if ($prev) th_cms_push_revision($pdo, 'override', $elementKey, $prev, $adminEmail);

            $stmt = $pdo->prepare("INSERT INTO site_cms_overrides (element_key, page_key, element_type, content_value, href_value, media_alt, is_hidden, updated_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE page_key = VALUES(page_key), element_type = VALUES(element_type), content_value = VALUES(content_value),
                href_value = VALUES(href_value), media_alt = VALUES(media_alt), is_hidden = VALUES(is_hidden), updated_by = VALUES(updated_by)");
            $stmt->execute([$elementKey, $pageKey, $elementType, $contentValue, $hrefValue, $mediaAlt, $isHidden, $adminEmail]);
        } else {
            $state = th_cms_load_fallback();
            if (isset($state['overrides'][$elementKey])) {
                th_cms_push_revision(null, 'override', $elementKey, $state['overrides'][$elementKey], $adminEmail);
            }
            $state['overrides'][$elementKey] = [
                'element_key' => $elementKey,
                'page_key' => $pageKey,
                'element_type' => $elementType,
                'content_value' => $contentValue,
                'href_value' => $hrefValue,
                'media_alt' => $mediaAlt,
                'is_hidden' => $isHidden,
                'updated_at' => gmdate('Y-m-d H:i:s'),
            ];
            th_cms_save_fallback($state);
        }

        th_cms_respond([
            'success' => true,
            'override' => [
                'element_key' => $elementKey,
                'page_key' => $pageKey,
                'element_type' => $elementType,
                'content_value' => $contentValue,
                'href_value' => $hrefValue,
                'media_alt' => $mediaAlt,
                'is_hidden' => $isHidden,
            ],
        ]);
    }

    if ($action === 'toggle_element_visibility') {
        $elementKey = trim((string)($body['element_key'] ?? ''));
        $isHidden = !empty($body['is_hidden']) ? 1 : 0;
        $pageKey = trim((string)($body['page_key'] ?? 'global')) ?: 'global';
        if ($elementKey === '') {
            th_cms_respond(['success' => false, 'message' => 'Missing element_key.'], 400);
        }
        if ($pdo) {
            $prevStmt = $pdo->prepare("SELECT * FROM site_cms_overrides WHERE element_key = ?");
            $prevStmt->execute([$elementKey]);
            $prev = $prevStmt->fetch();
            if ($prev) th_cms_push_revision($pdo, 'override', $elementKey, $prev, $adminEmail);
            $stmt = $pdo->prepare("INSERT INTO site_cms_overrides (element_key, page_key, element_type, content_value, is_hidden, updated_by)
                VALUES (?, ?, 'text', '', ?, ?)
                ON DUPLICATE KEY UPDATE is_hidden = VALUES(is_hidden), updated_by = VALUES(updated_by)");
            $stmt->execute([$elementKey, $pageKey, $isHidden, $adminEmail]);
        } else {
            $state = th_cms_load_fallback();
            $existing = $state['overrides'][$elementKey] ?? [
                'element_key' => $elementKey,
                'page_key' => $pageKey,
                'element_type' => 'text',
                'content_value' => '',
                'href_value' => '',
                'media_alt' => '',
            ];
            th_cms_push_revision(null, 'override', $elementKey, $existing, $adminEmail);
            $existing['is_hidden'] = $isHidden;
            $existing['updated_at'] = gmdate('Y-m-d H:i:s');
            $state['overrides'][$elementKey] = $existing;
            th_cms_save_fallback($state);
        }
        th_cms_respond(['success' => true, 'element_key' => $elementKey, 'is_hidden' => $isHidden]);
    }

    if ($action === 'delete_override') {
        $elementKey = trim((string)($body['element_key'] ?? ''));
        if ($elementKey === '') {
            th_cms_respond(['success' => false, 'message' => 'Missing element_key.'], 400);
        }
        if ($pdo) {
            $prevStmt = $pdo->prepare("SELECT * FROM site_cms_overrides WHERE element_key = ?");
            $prevStmt->execute([$elementKey]);
            $prev = $prevStmt->fetch();
            if ($prev) th_cms_push_revision($pdo, 'override', $elementKey, $prev, $adminEmail);
            $stmt = $pdo->prepare("DELETE FROM site_cms_overrides WHERE element_key = ?");
            $stmt->execute([$elementKey]);
        } else {
            $state = th_cms_load_fallback();
            if (isset($state['overrides'][$elementKey])) {
                th_cms_push_revision(null, 'override', $elementKey, $state['overrides'][$elementKey], $adminEmail);
                unset($state['overrides'][$elementKey]);
                th_cms_save_fallback($state);
            }
        }
        th_cms_respond(['success' => true, 'element_key' => $elementKey]);
    }

    if ($action === 'save_block') {
        $id = (int)($body['id'] ?? 0);
        $pageKey = trim((string)($body['page_key'] ?? 'home')) ?: 'home';
        $zoneKey = trim((string)($body['zone_key'] ?? 'main')) ?: 'main';
        $blockType = trim((string)($body['block_type'] ?? 'heading_text')) ?: 'heading_text';
        $payloadRaw = $body['payload_json'] ?? '{}';
        $payloadJson = is_string($payloadRaw) ? $payloadRaw : (json_encode($payloadRaw, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}');
        $sortOrder = (int)($body['sort_order'] ?? 0);
        $isHidden = !empty($body['is_hidden']) ? 1 : 0;

        if ($pdo) {
            if ($id > 0) {
                $prevStmt = $pdo->prepare("SELECT * FROM site_cms_blocks WHERE id = ?");
                $prevStmt->execute([$id]);
                $prev = $prevStmt->fetch();
                if ($prev) th_cms_push_revision($pdo, 'block', (string)$id, $prev, $adminEmail);
                $stmt = $pdo->prepare("UPDATE site_cms_blocks SET page_key=?, zone_key=?, block_type=?, payload_json=?, sort_order=?, is_hidden=?, updated_by=? WHERE id=?");
                $stmt->execute([$pageKey, $zoneKey, $blockType, $payloadJson, $sortOrder, $isHidden, $adminEmail, $id]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO site_cms_blocks (page_key, zone_key, block_type, payload_json, sort_order, is_hidden, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([$pageKey, $zoneKey, $blockType, $payloadJson, $sortOrder, $isHidden, $adminEmail]);
                $id = (int)$pdo->lastInsertId();
            }
        } else {
            $state = th_cms_load_fallback();
            if ($id > 0) {
                foreach ($state['blocks'] as &$b) {
                    if ((int)($b['id'] ?? 0) === $id) {
                        th_cms_push_revision(null, 'block', (string)$id, $b, $adminEmail);
                        $b = [
                            'id' => $id,
                            'page_key' => $pageKey,
                            'zone_key' => $zoneKey,
                            'block_type' => $blockType,
                            'payload_json' => $payloadJson,
                            'sort_order' => $sortOrder,
                            'is_hidden' => $isHidden,
                            'updated_at' => gmdate('Y-m-d H:i:s'),
                        ];
                        break;
                    }
                }
                unset($b);
            } else {
                $maxId = 0;
                foreach ($state['blocks'] as $b) {
                    $maxId = max($maxId, (int)($b['id'] ?? 0));
                }
                $id = $maxId + 1;
                $state['blocks'][] = [
                    'id' => $id,
                    'page_key' => $pageKey,
                    'zone_key' => $zoneKey,
                    'block_type' => $blockType,
                    'payload_json' => $payloadJson,
                    'sort_order' => $sortOrder,
                    'is_hidden' => $isHidden,
                    'created_at' => gmdate('Y-m-d H:i:s'),
                    'updated_at' => gmdate('Y-m-d H:i:s'),
                ];
            }
            th_cms_save_fallback($state);
        }

        th_cms_respond([
            'success' => true,
            'block' => [
                'id' => $id,
                'page_key' => $pageKey,
                'zone_key' => $zoneKey,
                'block_type' => $blockType,
                'payload_json' => $payloadJson,
                'sort_order' => $sortOrder,
                'is_hidden' => $isHidden,
            ],
        ]);
    }

    if ($action === 'delete_block') {
        $id = (int)($body['id'] ?? 0);
        if ($id <= 0) th_cms_respond(['success' => false, 'message' => 'Invalid block id.'], 400);
        if ($pdo) {
            $prevStmt = $pdo->prepare("SELECT * FROM site_cms_blocks WHERE id = ?");
            $prevStmt->execute([$id]);
            $prev = $prevStmt->fetch();
            if ($prev) th_cms_push_revision($pdo, 'block', (string)$id, $prev, $adminEmail);
            $pdo->prepare("DELETE FROM site_cms_blocks WHERE id = ?")->execute([$id]);
        } else {
            $state = th_cms_load_fallback();
            foreach ($state['blocks'] as $idx => $b) {
                if ((int)($b['id'] ?? 0) === $id) {
                    th_cms_push_revision(null, 'block', (string)$id, $b, $adminEmail);
                    array_splice($state['blocks'], $idx, 1);
                    break;
                }
            }
            th_cms_save_fallback($state);
        }
        th_cms_respond(['success' => true, 'id' => $id]);
    }

    if ($action === 'reorder_blocks') {
        $orderedIds = is_array($body['ordered_ids'] ?? null) ? array_map('intval', $body['ordered_ids']) : [];
        if ($pdo) {
            $stmt = $pdo->prepare("UPDATE site_cms_blocks SET sort_order = ? WHERE id = ?");
            foreach ($orderedIds as $idx => $bid) {
                if ($bid > 0) $stmt->execute([$idx, $bid]);
            }
        } else {
            $state = th_cms_load_fallback();
            $rank = array_flip($orderedIds);
            foreach ($state['blocks'] as &$b) {
                $bid = (int)($b['id'] ?? 0);
                if (isset($rank[$bid])) $b['sort_order'] = $rank[$bid];
            }
            unset($b);
            th_cms_save_fallback($state);
        }
        th_cms_respond(['success' => true, 'ordered_ids' => $orderedIds]);
    }

    if ($action === 'save_custom_page') {
        $id = (int)($body['id'] ?? 0);
        $slug = th_cms_slugify((string)($body['slug'] ?? ''));
        $title = trim((string)($body['title'] ?? ''));
        if ($slug === '' || $title === '') {
            th_cms_respond(['success' => false, 'message' => 'Slug and title are required.'], 400);
        }
        $metaTitle = trim(substr((string)($body['meta_title'] ?? ''), 0, 255));
        $metaDesc = trim(substr((string)($body['meta_description'] ?? ''), 0, 500));
        $isPublished = !empty($body['is_published']) ? 1 : 0;
        $showInNav = !empty($body['show_in_nav']) ? 1 : 0;
        $navLabel = trim(substr((string)($body['nav_label'] ?? ''), 0, 100));

        if ($pdo) {
            if ($id > 0) {
                $prevStmt = $pdo->prepare("SELECT * FROM site_cms_pages WHERE id = ?");
                $prevStmt->execute([$id]);
                $prev = $prevStmt->fetch();
                if ($prev) th_cms_push_revision($pdo, 'page', (string)$id, $prev, $adminEmail);
                $stmt = $pdo->prepare("UPDATE site_cms_pages SET slug=?, title=?, meta_title=?, meta_description=?, is_published=?, show_in_nav=?, nav_label=?, updated_by=? WHERE id=?");
                $stmt->execute([$slug, $title, $metaTitle, $metaDesc, $isPublished, $showInNav, $navLabel, $adminEmail, $id]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO site_cms_pages (slug, title, meta_title, meta_description, is_published, show_in_nav, nav_label, updated_by)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE title=VALUES(title), meta_title=VALUES(meta_title), meta_description=VALUES(meta_description),
                    is_published=VALUES(is_published), show_in_nav=VALUES(show_in_nav), nav_label=VALUES(nav_label), updated_by=VALUES(updated_by)");
                $stmt->execute([$slug, $title, $metaTitle, $metaDesc, $isPublished, $showInNav, $navLabel, $adminEmail]);
                $id = (int)$pdo->lastInsertId();
            }
        } else {
            $state = th_cms_load_fallback();
            $found = false;
            foreach ($state['pages'] as &$p) {
                if (($id > 0 && (int)($p['id'] ?? 0) === $id) || strtolower((string)($p['slug'] ?? '')) === $slug) {
                    th_cms_push_revision(null, 'page', (string)($p['id'] ?? $slug), $p, $adminEmail);
                    $id = (int)($p['id'] ?? 1);
                    $p = [
                        'id' => $id,
                        'slug' => $slug,
                        'title' => $title,
                        'meta_title' => $metaTitle,
                        'meta_description' => $metaDesc,
                        'is_published' => $isPublished,
                        'show_in_nav' => $showInNav,
                        'nav_label' => $navLabel,
                        'updated_at' => gmdate('Y-m-d H:i:s'),
                    ];
                    $found = true;
                    break;
                }
            }
            unset($p);
            if (!$found) {
                $maxId = 0;
                foreach ($state['pages'] as $p) $maxId = max($maxId, (int)($p['id'] ?? 0));
                $id = $maxId + 1;
                $state['pages'][] = [
                    'id' => $id,
                    'slug' => $slug,
                    'title' => $title,
                    'meta_title' => $metaTitle,
                    'meta_description' => $metaDesc,
                    'is_published' => $isPublished,
                    'show_in_nav' => $showInNav,
                    'nav_label' => $navLabel,
                    'created_at' => gmdate('Y-m-d H:i:s'),
                    'updated_at' => gmdate('Y-m-d H:i:s'),
                ];
            }
            th_cms_save_fallback($state);
        }

        th_cms_respond([
            'success' => true,
            'page' => [
                'id' => $id,
                'slug' => $slug,
                'title' => $title,
                'meta_title' => $metaTitle,
                'meta_description' => $metaDesc,
                'is_published' => $isPublished,
                'show_in_nav' => $showInNav,
                'nav_label' => $navLabel,
            ],
        ]);
    }

    if ($action === 'delete_custom_page') {
        $id = (int)($body['id'] ?? 0);
        if ($id <= 0) th_cms_respond(['success' => false, 'message' => 'Invalid page id.'], 400);
        if ($pdo) {
            $prevStmt = $pdo->prepare("SELECT * FROM site_cms_pages WHERE id = ?");
            $prevStmt->execute([$id]);
            $prev = $prevStmt->fetch();
            if ($prev) th_cms_push_revision($pdo, 'page', (string)$id, $prev, $adminEmail);
            $pdo->prepare("DELETE FROM site_cms_pages WHERE id = ?")->execute([$id]);
        } else {
            $state = th_cms_load_fallback();
            foreach ($state['pages'] as $idx => $p) {
                if ((int)($p['id'] ?? 0) === $id) {
                    th_cms_push_revision(null, 'page', (string)$id, $p, $adminEmail);
                    array_splice($state['pages'], $idx, 1);
                    break;
                }
            }
            th_cms_save_fallback($state);
        }
        th_cms_respond(['success' => true, 'id' => $id]);
    }

    if ($action === 'list_revisions') {
        if ($pdo) {
            $rows = $pdo->query("SELECT id, entity_type, entity_key, previous_payload_json, changed_by, created_at FROM site_cms_revisions ORDER BY id DESC LIMIT 30")->fetchAll() ?: [];
            th_cms_respond(['success' => true, 'revisions' => $rows]);
        }
        $state = th_cms_load_fallback();
        th_cms_respond(['success' => true, 'revisions' => array_slice($state['revisions'], 0, 30)]);
    }

    if ($action === 'restore_revision') {
        $revId = (int)($body['id'] ?? 0);
        if ($revId <= 0) th_cms_respond(['success' => false, 'message' => 'Invalid revision id.'], 400);

        $rev = null;
        if ($pdo) {
            $stmt = $pdo->prepare("SELECT * FROM site_cms_revisions WHERE id = ?");
            $stmt->execute([$revId]);
            $rev = $stmt->fetch();
        } else {
            $state = th_cms_load_fallback();
            foreach ($state['revisions'] as $r) {
                if ((int)($r['id'] ?? 0) === $revId) { $rev = $r; break; }
            }
        }
        if (!$rev) th_cms_respond(['success' => false, 'message' => 'Revision not found.'], 404);

        $prev = json_decode((string)($rev['previous_payload_json'] ?? '{}'), true);
        if (!is_array($prev)) th_cms_respond(['success' => false, 'message' => 'Revision payload invalid.'], 400);

        $type = (string)$rev['entity_type'];
        if ($type === 'override' && !empty($prev['element_key'])) {
            if ($pdo) {
                $stmt = $pdo->prepare("INSERT INTO site_cms_overrides (element_key, page_key, element_type, content_value, href_value, media_alt, is_hidden, updated_by)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE page_key=VALUES(page_key), element_type=VALUES(element_type), content_value=VALUES(content_value),
                    href_value=VALUES(href_value), media_alt=VALUES(media_alt), is_hidden=VALUES(is_hidden), updated_by=VALUES(updated_by)");
                $stmt->execute([
                    (string)$prev['element_key'],
                    (string)($prev['page_key'] ?? 'global'),
                    (string)($prev['element_type'] ?? 'text'),
                    (string)($prev['content_value'] ?? ''),
                    th_cms_sanitize_url((string)($prev['href_value'] ?? '')),
                    (string)($prev['media_alt'] ?? ''),
                    !empty($prev['is_hidden']) ? 1 : 0,
                    $adminEmail,
                ]);
            } else {
                $state = th_cms_load_fallback();
                $state['overrides'][(string)$prev['element_key']] = $prev;
                th_cms_save_fallback($state);
            }
        } elseif ($type === 'block' && !empty($prev['id'])) {
            if ($pdo) {
                $stmt = $pdo->prepare("REPLACE INTO site_cms_blocks (id, page_key, zone_key, block_type, payload_json, sort_order, is_hidden, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([
                    (int)$prev['id'],
                    (string)($prev['page_key'] ?? 'home'),
                    (string)($prev['zone_key'] ?? 'main'),
                    (string)($prev['block_type'] ?? 'heading_text'),
                    (string)($prev['payload_json'] ?? '{}'),
                    (int)($prev['sort_order'] ?? 0),
                    !empty($prev['is_hidden']) ? 1 : 0,
                    $adminEmail,
                ]);
            } else {
                $state = th_cms_load_fallback();
                $replaced = false;
                foreach ($state['blocks'] as &$b) {
                    if ((int)($b['id'] ?? 0) === (int)$prev['id']) { $b = $prev; $replaced = true; break; }
                }
                unset($b);
                if (!$replaced) $state['blocks'][] = $prev;
                th_cms_save_fallback($state);
            }
        } elseif ($type === 'page' && !empty($prev['slug'])) {
            if ($pdo) {
                $stmt = $pdo->prepare("REPLACE INTO site_cms_pages (id, slug, title, meta_title, meta_description, is_published, show_in_nav, nav_label, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([
                    (int)($prev['id'] ?? 0),
                    th_cms_slugify((string)$prev['slug']),
                    (string)($prev['title'] ?? ''),
                    (string)($prev['meta_title'] ?? ''),
                    (string)($prev['meta_description'] ?? ''),
                    !empty($prev['is_published']) ? 1 : 0,
                    !empty($prev['show_in_nav']) ? 1 : 0,
                    (string)($prev['nav_label'] ?? ''),
                    $adminEmail,
                ]);
            } else {
                $state = th_cms_load_fallback();
                $replaced = false;
                foreach ($state['pages'] as &$p) {
                    if ((int)($p['id'] ?? 0) === (int)($prev['id'] ?? 0)) { $p = $prev; $replaced = true; break; }
                }
                unset($p);
                if (!$replaced) $state['pages'][] = $prev;
                th_cms_save_fallback($state);
            }
        }

        th_cms_respond(['success' => true, 'restored_revision_id' => $revId, 'bundle' => th_cms_get_bundle($pdo)]);
    }

    if ($action === 'upload_cms_asset') {
        if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
            th_cms_respond(['success' => false, 'message' => 'No file uploaded.'], 400);
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            th_cms_respond(['success' => false, 'message' => 'Upload error.'], 400);
        }
        $tmp = (string)$file['tmp_name'];
        $size = (int)($file['size'] ?? 0);
        $origName = (string)($file['name'] ?? 'asset');
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));

        $allowed = [
            'webp' => ['max' => 5 * 1024 * 1024, 'mimes' => ['image/webp']],
            'pdf' => ['max' => 10 * 1024 * 1024, 'mimes' => ['application/pdf']],
            'mp4' => ['max' => 15 * 1024 * 1024, 'mimes' => ['video/mp4', 'application/octet-stream']],
            'webm' => ['max' => 15 * 1024 * 1024, 'mimes' => ['video/webm', 'audio/webm']],
        ];
        if (!isset($allowed[$ext])) {
            th_cms_respond(['success' => false, 'message' => 'Only WebP, PDF, MP4, or WebM files are allowed.'], 400);
        }
        if ($size <= 0 || $size > $allowed[$ext]['max']) {
            th_cms_respond(['success' => false, 'message' => 'File exceeds allowed size limit for .' . $ext], 400);
        }

        $finfo = class_exists('finfo') ? new finfo(FILEINFO_MIME_TYPE) : null;
        $mime = $finfo ? (string)$finfo->file($tmp) : '';
        if ($mime !== '' && !in_array($mime, $allowed[$ext]['mimes'], true)) {
            th_cms_respond(['success' => false, 'message' => 'File MIME type validation failed.'], 400);
        }

        $head = (string)@file_get_contents($tmp, false, null, 0, 16);
        if ($ext === 'pdf' && strpos($head, '%PDF-') !== 0) {
            th_cms_respond(['success' => false, 'message' => 'Invalid PDF file signature.'], 400);
        }
        if ($ext === 'webp' && (substr($head, 0, 4) !== 'RIFF' || substr($head, 8, 4) !== 'WEBP')) {
            th_cms_respond(['success' => false, 'message' => 'Invalid WebP file signature.'], 400);
        }
        if ($ext === 'mp4' && substr($head, 4, 4) !== 'ftyp') {
            th_cms_respond(['success' => false, 'message' => 'Invalid MP4 file signature.'], 400);
        }
        if ($ext === 'webm' && substr($head, 0, 4) !== "\x1a\x45\xdf\xa3") {
            th_cms_respond(['success' => false, 'message' => 'Invalid WebM file signature.'], 400);
        }

        $destDir = __DIR__ . '/uploads/cms-assets';
        if (!@is_dir($destDir)) @mkdir($destDir, 0755, true);
        $safeBase = preg_replace('/[^a-z0-9_-]+/i', '-', pathinfo($origName, PATHINFO_FILENAME));
        $fileName = trim((string)$safeBase, '-') . '-' . bin2hex(random_bytes(6)) . '.' . $ext;
        $destPath = $destDir . '/' . $fileName;

        if (!@move_uploaded_file($tmp, $destPath)) {
            th_cms_respond(['success' => false, 'message' => 'Failed to save uploaded file.'], 500);
        }
        @chmod($destPath, 0644);
        th_cms_respond([
            'success' => true,
            'url' => '/uploads/cms-assets/' . $fileName,
            'file_name' => $fileName,
            'mime_type' => $mime ?: ('application/' . $ext),
            'size' => $size,
        ]);
    }

    th_cms_respond(['success' => false, 'message' => 'Unknown CMS action.'], 400);
}
