<?php
/**
 * Trade Heaven — Zero-Config PHP IndexNow Ping Helper
 * Host: https://tradeheaven.net
 *
 * Works out of the box with zero server .env configuration.
 * Optional override: set INDEXNOW_KEY in Apache/PHP environment.
 * Non-blocking: short timeouts, errors logged silently, never breaks API responses.
 */

// Block direct HTTP access to this internal helper
if (PHP_SAPI !== 'cli' && isset($_SERVER['SCRIPT_FILENAME']) && realpath((string)$_SERVER['SCRIPT_FILENAME']) === realpath(__FILE__)) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['status' => 'error', 'message' => 'Direct access forbidden.']);
    exit;
}

if (!defined('TH_INDEXNOW_DEFAULT_KEY')) {
    define('TH_INDEXNOW_DEFAULT_KEY', '7f4b9c2e8a1d6f3b0e5a9c4d7b2f8e1a');
}

if (!defined('TH_CANONICAL_ORIGIN')) {
    define('TH_CANONICAL_ORIGIN', 'https://tradeheaven.net');
}

if (!function_exists('th_get_indexnow_key')) {
    function th_get_indexnow_key(): string {
        $envKey = trim((string)(getenv('INDEXNOW_KEY') ?: ($_ENV['INDEXNOW_KEY'] ?? '')));
        if ($envKey !== '' && preg_match('/^[a-zA-Z0-9-]{8,128}$/', $envKey)) {
            return $envKey;
        }
        return TH_INDEXNOW_DEFAULT_KEY;
    }
}

if (!function_exists('th_normalize_indexnow_url')) {
    function th_normalize_indexnow_url(string $rawUrl): string {
        $u = trim($rawUrl);
        if ($u === '') return '';
        if (strpos($u, '/') === 0 && strpos($u, '//') !== 0) {
            $u = TH_CANONICAL_ORIGIN . $u;
        }
        if (!preg_match('#^https://tradeheaven\.net(?:/|$)#i', $u)) {
            return '';
        }
        $parts = @parse_url($u);
        if (!is_array($parts)) return '';
        $path = (string)($parts['path'] ?? '/');
        if ($path === '') $path = '/';
        if ($path !== '/') {
            $path = rtrim($path, '/');
        }
        // Strip query params and fragments — submit clean canonical URLs only
        return TH_CANONICAL_ORIGIN . $path;
    }
}

if (!function_exists('th_indexnow_ping')) {
    /**
     * Submits one or more canonical Trade Heaven URLs to IndexNow (non-blocking, best-effort).
     *
     * @param array<int, string> $urls Absolute URLs or root-relative paths.
     * @return bool True if the submission succeeded with HTTP 2xx.
     */
    function th_indexnow_ping(array $urls): bool {
        $key = th_get_indexnow_key();
        $cleanUrls = [];
        foreach ($urls as $raw) {
            if (!is_string($raw)) continue;
            $norm = th_normalize_indexnow_url($raw);
            if ($norm !== '' && !in_array($norm, $cleanUrls, true)) {
                $cleanUrls[] = $norm;
            }
            if (count($cleanUrls) >= 100) break;
        }
        if (empty($cleanUrls)) return false;

        $payload = json_encode([
            'host' => 'tradeheaven.net',
            'key' => $key,
            'keyLocation' => TH_CANONICAL_ORIGIN . '/' . $key . '.txt',
            'urlList' => $cleanUrls,
        ], JSON_UNESCAPED_SLASHES);

        if (!$payload) return false;

        // Avoid pinging from local/CLI tests unless explicitly forced
        $host = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
        if ($host !== '' && (strpos($host, 'localhost') !== false || strpos($host, '127.0.0.1') !== false)) {
            return false;
        }

        // Write lightweight timestamped local ping audit log (capped at 50 entries)
        $statusCode = 0;
        $endpoint = 'https://api.indexnow.org/indexnow';

        if (function_exists('curl_init')) {
            $ch = @curl_init($endpoint);
            if ($ch) {
                @curl_setopt_array($ch, [
                    CURLOPT_POST => true,
                    CURLOPT_POSTFIELDS => $payload,
                    CURLOPT_HTTPHEADER => [
                        'Content-Type: application/json; charset=utf-8',
                        'Content-Length: ' . strlen($payload),
                    ],
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_CONNECTTIMEOUT => 2,
                    CURLOPT_TIMEOUT => 3,
                    CURLOPT_SSL_VERIFYPEER => true,
                    CURLOPT_SSL_VERIFYHOST => 2,
                    CURLOPT_FOLLOWLOCATION => false,
                ]);
                @curl_exec($ch);
                $statusCode = (int)@curl_getinfo($ch, CURLINFO_HTTP_CODE);
                @curl_close($ch);
            }
        } else {
            $ctx = stream_context_create([
                'http' => [
                    'method' => 'POST',
                    'header' => "Content-Type: application/json; charset=utf-8\r\nContent-Length: " . strlen($payload) . "\r\n",
                    'content' => $payload,
                    'timeout' => 3,
                    'ignore_errors' => true,
                    'follow_location' => 0,
                ],
                'ssl' => [
                    'verify_peer' => true,
                    'verify_peer_name' => true,
                ],
            ]);
            @file_get_contents($endpoint, false, $ctx);
            if (isset($http_response_header) && is_array($http_response_header)) {
                foreach ($http_response_header as $hdr) {
                    if (preg_match('#^HTTP/\S+\s+(\d{3})#i', $hdr, $m)) {
                        $statusCode = (int)$m[1];
                        break;
                    }
                }
            }
        }

        // Best-effort local audit record (non-fatal)
        $logFile = __DIR__ . '/data/indexnow-log.json';
        if (is_dir(__DIR__ . '/data') && is_writable(__DIR__ . '/data')) {
            $existing = [];
            if (file_exists($logFile)) {
                $decoded = json_decode((string)@file_get_contents($logFile), true);
                if (is_array($decoded)) $existing = $decoded;
            }
            array_unshift($existing, [
                'timestamp' => gmdate('c'),
                'status' => $statusCode,
                'count' => count($cleanUrls),
                'urls' => array_slice($cleanUrls, 0, 10),
            ]);
            if (count($existing) > 50) $existing = array_slice($existing, 0, 50);
            @file_put_contents($logFile, json_encode($existing, JSON_UNESCAPED_SLASHES) . "\n", LOCK_EX);
        }

        return ($statusCode >= 200 && $statusCode < 300);
    }
}

if (!function_exists('th_seo_slugify_basic')) {
    function th_seo_slugify_basic(string $raw, string $fallback = 'item'): string {
        $s = strtolower(trim($raw));
        $s = preg_replace('/[^a-z0-9]+/', '-', $s);
        $s = trim((string)$s, '-');
        if ($s === '') return $fallback;
        return substr($s, 0, 96);
    }
}

if (!function_exists('th_indexnow_cascade_product')) {
    /**
     * Single non-blocking cascade batch ping when a Product is created, approved, or updated.
     * Covers /product/[slug], /category/[cat], /suppliers/[cat]/[country], /company/[supplier], and /shop.
     */
    function th_indexnow_cascade_product(array $prod): bool {
        $urls = ['/shop'];
        $prodSlug = th_seo_slugify_basic((string)($prod['slug'] ?? ($prod['title'] ?? '')), (string)($prod['id'] ?? 'product'));
        if ($prodSlug !== '') $urls[] = '/product/' . $prodSlug;
        $catSlug = th_seo_slugify_basic((string)($prod['category'] ?? ''), '');
        if ($catSlug !== '') $urls[] = '/category/' . $catSlug;
        $countryRaw = trim((string)($prod['country'] ?? ($prod['supplier_country'] ?? '')));
        $countrySlug = ($countryRaw !== '' && strcasecmp($countryRaw, 'global') !== 0)
            ? th_seo_slugify_basic(preg_replace('/\s*\([^)]*\)\s*/', ' ', $countryRaw), '')
            : '';
        if ($catSlug !== '' && $countrySlug !== '') {
            $urls[] = '/suppliers/' . $catSlug . '/' . $countrySlug;
        }
        $supSlug = th_seo_slugify_basic((string)($prod['supplierSlug'] ?? ($prod['supplier_name'] ?? '')), '');
        if ($supSlug !== '') $urls[] = '/company/' . $supSlug;
        return th_indexnow_ping($urls);
    }
}

if (!function_exists('th_indexnow_cascade_supplier')) {
    // Single non-blocking cascade batch ping when a Supplier is created, approved, or updated.
    // Covers /company/[slug], /company/[slug]/products, /verify/[slug], /suppliers, primary category, and country route.
    function th_indexnow_cascade_supplier(array $sup): bool {
        $urls = ['/suppliers'];
        $supSlug = th_seo_slugify_basic((string)($sup['slug'] ?? ($sup['company'] ?? '')), '');
        if ($supSlug !== '') {
            $urls[] = '/company/' . $supSlug;
            $urls[] = '/company/' . $supSlug . '/products';
            $urls[] = '/verify/' . $supSlug;
        }
        $catSlug = th_seo_slugify_basic((string)($sup['category'] ?? ''), '');
        if ($catSlug !== '') $urls[] = '/category/' . $catSlug;
        $countryRaw = trim((string)($sup['country'] ?? ''));
        $countrySlug = ($countryRaw !== '' && strcasecmp($countryRaw, 'global') !== 0)
            ? th_seo_slugify_basic(preg_replace('/\s*\([^)]*\)\s*/', ' ', $countryRaw), '')
            : '';
        if ($catSlug !== '' && $countrySlug !== '') {
            $urls[] = '/suppliers/' . $catSlug . '/' . $countrySlug;
        } elseif ($countrySlug !== '') {
            $urls[] = '/suppliers/wholesale/' . $countrySlug;
        }
        return th_indexnow_ping($urls);
    }
}

if (!function_exists('th_indexnow_cascade_rfq')) {
    /**
     * Single non-blocking cascade batch ping when an RFQ is created or updated.
     * Covers /rfq/[slug], /rfq, and matching /category/[cat] (+ /rfq/[cat]).
     */
    function th_indexnow_cascade_rfq(array $rfq): bool {
        $urls = ['/rfq'];
        $rfqSlug = th_seo_slugify_basic((string)($rfq['slug'] ?? ($rfq['title'] ?? '')), (string)($rfq['id'] ?? 'rfq'));
        if ($rfqSlug !== '') $urls[] = '/rfq/' . $rfqSlug;
        $catSlug = th_seo_slugify_basic((string)($rfq['category'] ?? ''), '');
        if ($catSlug !== '') {
            $urls[] = '/category/' . $catSlug;
            $urls[] = '/rfq/' . $catSlug;
        }
        return th_indexnow_ping($urls);
    }
}

if (!function_exists('th_indexnow_last_status')) {
    function th_indexnow_last_status(): array {
        $logFile = __DIR__ . '/data/indexnow-log.json';
        if (is_file($logFile)) {
            $decoded = json_decode((string)@file_get_contents($logFile), true);
            if (is_array($decoded) && isset($decoded[0]) && is_array($decoded[0])) {
                return [
                    'key' => th_get_indexnow_key(),
                    'lastPingAt' => (string)($decoded[0]['timestamp'] ?? ''),
                    'lastStatus' => (int)($decoded[0]['status'] ?? 0),
                    'lastCount' => (int)($decoded[0]['count'] ?? 0),
                    'lastUrls' => is_array($decoded[0]['urls'] ?? null) ? $decoded[0]['urls'] : [],
                ];
            }
        }
        return ['key' => th_get_indexnow_key(), 'lastPingAt' => '', 'lastStatus' => 0, 'lastCount' => 0, 'lastUrls' => []];
    }
}
