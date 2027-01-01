<?php
/**
 * Trade Heaven — Protected Admin Backup Console Endpoint
 * Strict Admin Bearer JWT + Same-Origin + CSRF + Per-IP Rate Limiting + Realpath Confinement.
 * Zero wildcard CORS, zero error leaks, zero backup paths exposed to clients.
 */

error_reporting(0);
ini_set('display_errors', '0');

if (function_exists('header_remove')) {
    @header_remove('X-Powered-By');
}

header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('X-Robots-Tag: noindex, nofollow');

$allowedOrigins = ['https://tradeheaven.net', 'https://www.tradeheaven.net'];
$origin = trim((string)($_SERVER['HTTP_ORIGIN'] ?? ''));
if ($origin !== '') {
    $isLocalDev = (bool)preg_match('#^https?://(?:localhost|127\.0\.0\.1)(?::\d+)?$#i', $origin);
    if (!in_array($origin, $allowedOrigins, true) && !$isLocalDev) {
        http_response_code(403);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['success' => false, 'error' => 'Cross-origin access denied.']);
        exit();
    }
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Authorization, Content-Type, X-CSRF-Token');
    exit();
}

if (session_status() !== PHP_SESSION_ACTIVE) {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ((int)($_SERVER['SERVER_PORT'] ?? 80) === 443);
    @session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    @session_start();
}

function th_bk_json(int $status, array $payload): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

function th_bk_b64url_decode(string $data): string {
    $rem = strlen($data) % 4;
    if ($rem) $data .= str_repeat('=', 4 - $rem);
    $dec = base64_decode(strtr($data, '-_', '+/'), true);
    return $dec === false ? '' : $dec;
}

function th_bk_load_private_config(): array {
    $candidates = [
        dirname(__DIR__) . '/private_config.php',
        __DIR__ . '/../private_config.php',
    ];
    foreach ($candidates as $path) {
        if (is_file($path) && is_readable($path)) {
            if (!defined('TH_PRIVATE_CONFIG_ALLOWED')) {
                define('TH_PRIVATE_CONFIG_ALLOWED', true);
            }
            $cfg = require $path;
            if (is_array($cfg)) return ['config' => $cfg, 'path' => $path];
        }
    }
    return ['config' => [], 'path' => ''];
}

function th_bk_extract_bearer(): string {
    $h = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if ($h === '' && function_exists('getallheaders')) {
        foreach ((array)getallheaders() as $k => $v) {
            if (strtolower((string)$k) === 'authorization') {
                $h = (string)$v;
                break;
            }
        }
    }
    if (preg_match('/^\s*Bearer\s+(\S+)\s*$/i', $h, $m)) {
        return trim($m[1]);
    }
    return '';
}

function th_bk_verify_admin_jwt(array $cfg): ?array {
    $token = th_bk_extract_bearer();
    if ($token === '') return null;
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;

    $secretFile = (string)($cfg['paths']['jwt_secret_file'] ?? (__DIR__ . '/.th_jwt_secret'));
    $secret = '';
    if (is_file($secretFile) && is_readable($secretFile)) {
        $secret = trim((string)@file_get_contents($secretFile));
    }
    if ($secret === '') {
        $secret = trim((string)(getenv('TH_JWT_SECRET') ?: ''));
    }
    if ($secret === '' || strlen($secret) < 16) return null;

    $expectedSig = hash_hmac('sha256', $parts[0] . '.' . $parts[1], $secret, true);
    $actualSig = th_bk_b64url_decode($parts[2]);
    if ($actualSig === '' || !hash_equals($expectedSig, $actualSig)) return null;

    $claims = json_decode(th_bk_b64url_decode($parts[1]), true);
    if (!is_array($claims)) return null;
    if (isset($claims['exp']) && time() > (int)$claims['exp']) return null;

    $role = strtoupper(trim((string)($claims['role'] ?? '')));
    $uid = strtolower(trim((string)($claims['uid'] ?? $claims['sub'] ?? $claims['userId'] ?? $claims['id'] ?? '')));
    $email = strtolower(trim((string)($claims['email'] ?? '')));
    $otpVerified = !empty($claims['otpVerified']);

    $allowedAdmins = ['user-admin-root', 'user-admin-sankalp'];
    $cfgEmails = array_values(array_unique(array_merge(['yr943334@gmail.com','sankalprajput15@gmail.com'], array_map(fn($e) => strtolower(trim((string)$e)), (array)($cfg['admin_emails'] ?? [])))));
    $isRootId = in_array($uid, $allowedAdmins, true);
    $isAllowlistedEmail = ($email !== '' && in_array($email, $cfgEmails, true) && strpos($email, 'change_me') === false);

    if (!in_array($role, ['ADMIN', 'SUPER_ADMIN', 'ROOT_ADMIN'], true)) return null;
    if (!$isRootId && !$isAllowlistedEmail) return null;
    if (!$otpVerified) return null;

    return $claims;
}

function th_bk_rate_limit(string $backupDir, string $bucket, int $maxHits, int $windowSec): bool {
    $ipHash = substr(hash('sha256', (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0')), 0, 16);
    $rlFile = rtrim($backupDir, '/') . '/.rl_' . preg_replace('/[^a-z0-9_]/', '', $bucket) . '_' . $ipHash;
    $now = time();
    $hits = [];
    if (is_file($rlFile)) {
        $raw = json_decode((string)@file_get_contents($rlFile), true);
        if (is_array($raw)) {
            $hits = array_values(array_filter($raw, fn($t) => is_int($t) && ($now - $t) < $windowSec));
        }
    }
    if (count($hits) >= $maxHits) return false;
    $hits[] = $now;
    @file_put_contents($rlFile, json_encode($hits));
    return true;
}

function th_bk_safe_archive_path(string $backupDir, string $requestedName): ?string {
    $base = basename($requestedName);
    if ($base !== $requestedName) return null;
    if (!preg_match('/^th_(?:db|files)_\d{8}_\d{6}\.(?:sql\.gz|zip)$/', $base)) return null;
    $realDir = realpath($backupDir);
    $realFile = realpath(rtrim($backupDir, '/') . '/' . $base);
    if ($realDir === false || $realFile === false || !is_file($realFile)) return null;
    $prefix = rtrim($realDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
    if (strpos($realFile, $prefix) !== 0) return null;
    return $realFile;
}

$loaded = th_bk_load_private_config();
$cfg = $loaded['config'];
$cfgPath = $loaded['path'];
$backupDir = rtrim((string)($cfg['paths']['backup_dir'] ?? (dirname(__DIR__) . '/site_backups')), '/');
if (!is_dir($backupDir)) {
    @mkdir($backupDir, 0700, true);
}

$claims = th_bk_verify_admin_jwt($cfg);
if ($claims === null) {
    th_bk_json(401, ['success' => false, 'error' => 'Unauthorized: verified root admin session required.']);
}

if (empty($_SESSION['th_bk_csrf'])) {
    $_SESSION['th_bk_csrf'] = bin2hex(random_bytes(24));
}
$csrfToken = (string)$_SESSION['th_bk_csrf'];

$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? 'list')));
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

if ($method === 'POST') {
    $sentCsrf = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? $_POST['csrf_token'] ?? '');
    if ($sentCsrf === '' || !hash_equals($csrfToken, $sentCsrf)) {
        th_bk_json(403, ['success' => false, 'error' => 'Invalid CSRF token. Reload and try again.']);
    }
}

switch ($action) {
    case 'list':
        if (!th_bk_rate_limit($backupDir, 'list', 60, 60)) {
            th_bk_json(429, ['success' => false, 'error' => 'Rate limit exceeded.']);
        }
        $archives = [];
        foreach (glob($backupDir . '/th_*') ?: [] as $fp) {
            if (!is_file($fp)) continue;
            $name = basename($fp);
            if (!preg_match('/^th_(db|files)_(\d{8})_(\d{6})\.(sql\.gz|zip)$/', $name, $m)) continue;
            $archives[] = [
                'file' => $name,
                'type' => $m[1] === 'db' ? 'database' : 'files',
                'bytes' => (int)filesize($fp),
                'created_at' => gmdate('c', (int)filemtime($fp)),
            ];
        }
        usort($archives, fn($a, $b) => strcmp($b['created_at'], $a['created_at']));
        th_bk_json(200, [
            'success' => true,
            'configured' => ($cfgPath !== ''),
            'retention_days' => (int)($cfg['backup']['retention_days'] ?? 14),
            'csrf_token' => $csrfToken,
            'archives' => $archives,
        ]);

    case 'create':
        if ($method !== 'POST') {
            th_bk_json(405, ['success' => false, 'error' => 'POST required.']);
        }
        if (!th_bk_rate_limit($backupDir, 'create', 3, 600)) {
            th_bk_json(429, ['success' => false, 'error' => 'Backup creation limited to 3 runs per 10 minutes.']);
        }
        $runnerPath = dirname(__DIR__) . '/scripts/run_backup.php';
        if (!is_file($runnerPath)) {
            th_bk_json(503, ['success' => false, 'error' => 'Backup runner script is not installed outside public_html yet.']);
        }
        define('TH_BACKUP_RUNNER_ALLOWED', true);
        require_once $runnerPath;
        if (!function_exists('th_run_full_backup')) {
            th_bk_json(500, ['success' => false, 'error' => 'Backup runner unavailable.']);
        }
        $result = th_run_full_backup($cfgPath);
        th_bk_json(!empty($result['success']) ? 200 : 500, array_merge($result, ['csrf_token' => $csrfToken]));

    case 'download':
        if (!th_bk_rate_limit($backupDir, 'download', 20, 300)) {
            th_bk_json(429, ['success' => false, 'error' => 'Too many download requests.']);
        }
        $reqFile = (string)($_GET['file'] ?? '');
        $realFile = th_bk_safe_archive_path($backupDir, $reqFile);
        if ($realFile === null) {
            th_bk_json(404, ['success' => false, 'error' => 'Archive not found.']);
        }
        $base = basename($realFile);
        $mime = substr($base, -4) === '.zip' ? 'application/zip' : 'application/gzip';
        header('Content-Type: ' . $mime);
        header('Content-Disposition: attachment; filename="' . $base . '"');
        header('Content-Length: ' . (string)filesize($realFile));
        readfile($realFile);
        exit();

    case 'delete':
        if ($method !== 'POST') {
            th_bk_json(405, ['success' => false, 'error' => 'POST required.']);
        }
        if (!th_bk_rate_limit($backupDir, 'delete', 20, 300)) {
            th_bk_json(429, ['success' => false, 'error' => 'Too many delete requests.']);
        }
        $rawBody = json_decode((string)file_get_contents('php://input'), true);
        $reqFile = (string)($_POST['file'] ?? ($rawBody['file'] ?? ''));
        $realFile = th_bk_safe_archive_path($backupDir, $reqFile);
        if ($realFile === null) {
            th_bk_json(404, ['success' => false, 'error' => 'Archive not found.']);
        }
        $deleted = @unlink($realFile);
        th_bk_json($deleted ? 200 : 500, ['success' => $deleted, 'deleted' => basename($realFile), 'csrf_token' => $csrfToken]);

    default:
        th_bk_json(400, ['success' => false, 'error' => 'Unknown action.']);
}
