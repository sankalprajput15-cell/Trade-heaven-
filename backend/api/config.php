<?php
declare(strict_types=1);

/**
 * Trade Heaven (tradeheaven.net) — B2B Lead Portal Database & Security Configuration
 * Upload to cPanel: public_html/api/config.php
 *
 * Configure real values via cPanel environment variables (.htaccess SetEnv or PHP-FPM env)
 * or replace the placeholder fallback strings below before deploying to production.
 */

// ---------------------------------------------------------------------------
// 1. DATABASE CREDENTIALS (MySQL / MariaDB via PDO)
// ---------------------------------------------------------------------------
define('DB_HOST', getenv('TH_DB_HOST') ?: 'localhost');
define('DB_PORT', getenv('TH_DB_PORT') ?: '3306');
define('DB_NAME', getenv('TH_DB_NAME') ?: 'YOUR_CPANEL_DB_NAME');
define('DB_USER', getenv('TH_DB_USER') ?: 'YOUR_CPANEL_DB_USER');
define('DB_PASS', getenv('TH_DB_PASS') ?: 'YOUR_CPANEL_DB_PASSWORD');
define('DB_CHARSET', 'utf8mb4');

// ---------------------------------------------------------------------------
// 2. API & ADMIN AUTHENTICATION KEYS (SET VIA ENV OR BEFORE UPLOAD)
// ---------------------------------------------------------------------------
// Must match the PHP_API_KEY secret saved in GitHub Actions Repository Secrets
define('PHP_API_KEY', getenv('PHP_API_KEY') ?: 'REPLACE_WITH_YOUR_PHP_API_KEY');

// Used by the Admin Lead Verification dashboard via X-Admin-Key header
define('ADMIN_SECRET_KEY', getenv('ADMIN_SECRET_KEY') ?: 'REPLACE_WITH_YOUR_ADMIN_SECRET_KEY');

// Explicit CORS origin allowlist for browser clients (never wildcard on authenticated routes)
define('ALLOWED_ORIGINS', [
    'https://tradeheaven.net',
    'https://www.tradeheaven.net',
    'http://localhost:3000',
    'http://localhost:5173',
]);

// ---------------------------------------------------------------------------
// 3. SHARED PDO CONNECTION & HTTP HELPERS
// ---------------------------------------------------------------------------
function get_pdo(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=%s',
        DB_HOST,
        DB_PORT,
        DB_NAME,
        DB_CHARSET
    );

    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $pdo;
}

function apply_cors_headers(bool $allowPublicWildcard = false): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && in_array($origin, ALLOWED_ORIGINS, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
    } elseif ($allowPublicWildcard) {
        header('Access-Control-Allow-Origin: https://tradeheaven.net');
    }

    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept, X-API-Key, X-Admin-Key, Authorization');
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function json_response(array $payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_response(['success' => false, 'error' => 'Invalid JSON payload'], 400);
    }
    return $decoded;
}

function get_request_header(string $name): string
{
    $normalized = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (isset($_SERVER[$normalized]) && is_string($_SERVER[$normalized])) {
        return trim($_SERVER[$normalized]);
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $key => $value) {
            if (strcasecmp((string) $key, $name) === 0) {
                return trim((string) $value);
            }
        }
    }
    return '';
}

function verify_secret_key(string $expected, string $provided): bool
{
    if ($expected === '' || str_starts_with($expected, 'REPLACE_WITH_')) {
        return false;
    }
    if ($provided === '') {
        return false;
    }
    return hash_equals($expected, $provided);
}

function parse_quantity_mt(mixed $rawValue): ?float
{
    if ($rawValue === null || $rawValue === '') {
        return null;
    }
    if (is_int($rawValue) || is_float($rawValue)) {
        return $rawValue >= 0 ? (float) $rawValue : null;
    }
    $str = str_replace([',', ' '], '', (string) $rawValue);
    if (preg_match('/(\d+(?:\.\d+)?)/', $str, $matches)) {
        return (float) $matches[1];
    }
    return null;
}

function clean_text(mixed $value, int $maxLength = 255): string
{
    $str = trim((string) ($value ?? ''));
    if (function_exists('mb_substr')) {
        return mb_substr($str, 0, $maxLength, 'UTF-8');
    }
    return substr($str, 0, $maxLength);
}
