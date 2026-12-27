<?php
// Trade Heaven — Automated Social Media Fetch & Reflection Engine (PHP 8.2)
// Non-blocking, SSRF-safe public metadata, YouTube RSS, Meta tokenless oEmbed,
// and optional Brave Search API adapter.
// Note: Do not use direct scraping of LinkedIn, Facebook, or Instagram profiles.

if (!defined('TH_SOCIAL_ENRICH_INCLUDED')) {
    define('TH_SOCIAL_ENRICH_INCLUDED', true);
}

// Block direct HTTP access to this library file
if (isset($_SERVER['SCRIPT_FILENAME']) && realpath((string)$_SERVER['SCRIPT_FILENAME']) === realpath(__FILE__)) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['status' => 'error', 'message' => 'Direct access forbidden.']);
    exit;
}

if (!function_exists('th_social_presets')) {
    function th_social_presets(): array {
        return [
            'website' => ['label' => 'Website', 'placeholder' => 'https://yourcompany.com', 'urlOnly' => true],
            'linkedin' => ['label' => 'LinkedIn', 'placeholder' => 'https://www.linkedin.com/company/yourcompany', 'urlOnly' => true],
            'facebook' => ['label' => 'Facebook', 'placeholder' => 'https://www.facebook.com/yourcompany', 'urlOnly' => true],
            'instagram' => ['label' => 'Instagram', 'placeholder' => 'https://www.instagram.com/yourcompany', 'urlOnly' => true],
            'youtube' => ['label' => 'YouTube', 'placeholder' => 'https://www.youtube.com/@yourchannel', 'urlOnly' => true],
            'x' => ['label' => 'X (Twitter)', 'placeholder' => 'https://x.com/yourhandle', 'urlOnly' => true],
            'tiktok' => ['label' => 'TikTok', 'placeholder' => 'https://www.tiktok.com/@yourhandle', 'urlOnly' => true],
            'whatsapp' => ['label' => 'WhatsApp Business / Channel', 'placeholder' => 'https://wa.me/15551234567 or channel URL', 'urlOnly' => false],
            'telegram' => ['label' => 'Telegram', 'placeholder' => 'https://t.me/yourchannel', 'urlOnly' => false],
            'wechat' => ['label' => 'WeChat (ID or URL)', 'placeholder' => 'WeChat ID or https URL', 'urlOnly' => false],
            'pinterest' => ['label' => 'Pinterest', 'placeholder' => 'https://www.pinterest.com/yourcompany', 'urlOnly' => true],
            'threads' => ['label' => 'Threads', 'placeholder' => 'https://www.threads.net/@yourhandle', 'urlOnly' => true],
            'bluesky' => ['label' => 'Bluesky', 'placeholder' => 'https://bsky.app/profile/yourhandle.bsky.social', 'urlOnly' => true],
            'google_business' => ['label' => 'Google Business Profile', 'placeholder' => 'https://maps.google.com/?cid=...', 'urlOnly' => true],
        ];
    }
}

if (!function_exists('th_social_free_email_domains')) {
    function th_social_free_email_domains(): array {
        return [
            'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.co.uk',
            'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'icloud.com',
            'me.com', 'mac.com', 'rediffmail.com', 'proton.me', 'protonmail.com',
            'zoho.com', 'aol.com', 'gmx.com', 'mail.com', 'yandex.com', 'yandex.ru',
            'qq.com', '163.com', '126.com', 'sina.com', 'fastmail.com', 'tutanota.com',
        ];
    }
}

if (!function_exists('th_social_normalize_url')) {
    function th_social_normalize_url(string $raw, bool $allowHandle = false): string {
        $v = trim($raw);
        if ($v === '') return '';
        // Reject dangerous schemes strictly
        if (preg_match('/^\s*(javascript|data|vbscript|file|ftp|blob):/i', $v)) {
            return '';
        }
        // Reject HTML tags / control characters
        if (preg_match('/[\x00-\x1F\x7F<>"]/', $v)) {
            return '';
        }
        if (preg_match('#^https?://#i', $v)) {
            $u = preg_replace('#^http://#i', 'https://', $v);
            return filter_var($u, FILTER_VALIDATE_URL) ? (string)$u : '';
        }
        // Looks like a domain/path URL without scheme
        if (preg_match('#^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:/.*)?$#i', $v)) {
            $u = 'https://' . ltrim($v, '/');
            return filter_var($u, FILTER_VALIDATE_URL) ? $u : '';
        }
        if ($allowHandle && preg_match('/^@?[a-zA-Z0-9._+\-]{2,64}$/', $v)) {
            return $v;
        }
        return '';
    }
}

if (!function_exists('th_social_is_public_https_url')) {
    function th_social_is_public_https_url(string $url): bool {
        $u = trim($url);
        if ($u === '' || !preg_match('#^https://#i', $u)) return false;
        if (!filter_var($u, FILTER_VALIDATE_URL)) return false;
        $host = strtolower((string)(parse_url($u, PHP_URL_HOST) ?: ''));
        if ($host === '' || strpos($host, '.') === false) return false;
        if ($host === 'localhost' || substr($host, -6) === '.local' || substr($host, -10) === '.localhost') return false;
        return true;
    }
}

if (!function_exists('th_social_normalize_links')) {
    function th_social_normalize_links($input, array $existing = [], string $defaultSource = 'manual'): array {
        $presets = th_social_presets();
        $out = [];
        $custom = [];
        $featuredPosts = [];

        // Keep existing structured values first
        if (is_array($existing)) {
            $existingInner = is_array($existing['links'] ?? null) ? $existing['links'] : $existing;
            foreach ($presets as $key => $meta) {
                $val = $existing[$key] ?? ($existingInner[$key] ?? null);
                if (!empty($val)) {
                    $out[$key] = is_array($val) ? $val : [
                        'url' => (string)$val,
                        'source' => 'manual',
                    ];
                }
            }
            if (!empty($existing['custom']) && is_array($existing['custom'])) {
                $custom = $existing['custom'];
            }
            if (!empty($existing['featured_posts']) && is_array($existing['featured_posts'])) {
                $featuredPosts = $existing['featured_posts'];
            }
        }

        if (is_string($input) && $input !== '') {
            $decoded = json_decode($input, true);
            $input = is_array($decoded) ? $decoded : [];
        }
        if (!is_array($input)) {
            return array_merge($out, [
                'custom' => array_values($custom),
                'featured_posts' => array_values($featuredPosts),
            ]);
        }

        $inputInner = is_array($input['links'] ?? null) ? $input['links'] : [];
        $allowedSources = ['manual', 'auto_website', 'auto_search_approved'];
        foreach ($presets as $key => $meta) {
            $hasKey = array_key_exists($key, $input) || array_key_exists($key, $inputInner);
            if (!$hasKey) continue;
            $rawEntry = array_key_exists($key, $input) ? $input[$key] : $inputInner[$key];
            if (is_array($rawEntry)) {
                $rawVal = (string)($rawEntry['url'] ?? ($rawEntry['value'] ?? ''));
                $src = (string)($rawEntry['source'] ?? $defaultSource);
                if (!in_array($src, $allowedSources, true)) $src = $defaultSource;
            } else {
                $rawVal = (string)$rawEntry;
                $src = $defaultSource;
            }
            $norm = th_social_normalize_url($rawVal, !$meta['urlOnly']);
            // If incoming is auto-discovered, NEVER overwrite an existing manual entry
            if ($src !== 'manual' && isset($out[$key]) && ($out[$key]['source'] ?? 'manual') === 'manual' && !empty($out[$key]['url'])) {
                continue;
            }
            if ($norm === '') {
                if ($src === 'manual') unset($out[$key]);
            } else {
                $out[$key] = [
                    'url' => $norm,
                    'source' => $src,
                    'updatedAt' => gmdate('c'),
                ];
            }
        }

        if (isset($input['custom']) && is_array($input['custom'])) {
            $newCustom = [];
            $seenCustom = [];
            foreach ($input['custom'] as $row) {
                if (!is_array($row)) continue;
                $plat = trim(strip_tags((string)($row['platform'] ?? ($row['label'] ?? ($row['name'] ?? '')))));
                $rawUrl = (string)($row['url'] ?? ($row['value'] ?? ''));
                $val = th_social_normalize_url($rawUrl, true);
                if ($plat === '' || $val === '') continue;
                $plat = substr($plat, 0, 48);
                $src = (string)($row['source'] ?? $defaultSource);
                if (!in_array($src, $allowedSources, true)) $src = $defaultSource;
                $dedupKey = strtolower($plat . '|' . $val);
                if (isset($seenCustom[$dedupKey])) continue;
                $seenCustom[$dedupKey] = true;
                $newCustom[] = [
                    'platform' => $plat,
                    'url' => $val,
                    'source' => $src,
                    'updatedAt' => gmdate('c'),
                ];
                if (count($newCustom) >= 25) break;
            }
            $custom = $newCustom;
        }

        if (isset($input['featured_posts']) && is_array($input['featured_posts'])) {
            $fp = [];
            foreach ($input['featured_posts'] as $p) {
                $u = is_array($p) ? (string)($p['url'] ?? '') : (string)$p;
                $nu = th_social_normalize_url($u, false);
                if ($nu !== '' && preg_match('#^https://(?:www\.)?(?:facebook\.com|instagram\.com|threads\.net)/#i', $nu)) {
                    if (!in_array($nu, $fp, true)) $fp[] = $nu;
                }
                if (count($fp) >= 6) break;
            }
            $featuredPosts = $fp;
        }

        $result = $out;
        $result['custom'] = array_values($custom);
        $result['featured_posts'] = array_values($featuredPosts);
        return $result;
    }
}

if (!function_exists('th_social_extract_same_as')) {
    function th_social_extract_same_as($socialLinks, string $fallbackWebsite = ''): array {
        if (is_string($socialLinks)) {
            $socialLinks = json_decode($socialLinks, true);
        }
        if (!is_array($socialLinks)) $socialLinks = [];
        $urls = [];
        $seen = [];
        $push = function(string $raw) use (&$urls, &$seen) {
            $u = th_social_normalize_url($raw, false);
            if ($u === '' || !th_social_is_public_https_url($u)) return;
            // Exclude whatsapp phone links and tradeheaven internal links from sameAs
            $host = strtolower((string)(parse_url($u, PHP_URL_HOST) ?: ''));
            if ($host === 'tradeheaven.net' || $host === 'www.tradeheaven.net' || $host === 'wa.me' || $host === 'api.whatsapp.com') return;
            $key = strtolower(rtrim($u, '/'));
            if (isset($seen[$key])) return;
            $seen[$key] = true;
            $urls[] = $u;
        };

        if ($fallbackWebsite !== '') $push($fallbackWebsite);
        $innerLinks = is_array($socialLinks['links'] ?? null) ? $socialLinks['links'] : [];
        $presets = th_social_presets();
        foreach (array_keys($presets) as $k) {
            $entry = $socialLinks[$k] ?? ($innerLinks[$k] ?? null);
            if (empty($entry)) continue;
            $u = is_array($entry) ? (string)($entry['url'] ?? '') : (string)$entry;
            $push($u);
        }
        if (!empty($socialLinks['custom']) && is_array($socialLinks['custom'])) {
            foreach ($socialLinks['custom'] as $c) {
                if (is_array($c) && !empty($c['url'])) {
                    $push((string)$c['url']);
                }
            }
        }
        return array_slice($urls, 0, 20);
    }
}

if (!function_exists('th_social_ip_is_blocked')) {
    function th_social_ip_is_blocked(string $ip): bool {
        if (!filter_var($ip, FILTER_VALIDATE_IP)) return true;
        // Reject private, reserved, loopback, link-local ranges for both IPv4 and IPv6
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
            return true;
        }
        if (strpos($ip, ':') !== false) {
            $packed = @inet_pton($ip);
            if ($packed === false) return true;
            $hex = bin2hex($packed);
            // Block loopback ::1, link-local fe80::/10, unique-local fc00::/7
            if ($ip === '::1') return true;
            $firstByte = hexdec(substr($hex, 0, 2));
            if (($firstByte & 0xfe) === 0xfc) return true;
            if ($firstByte === 0xfe && (hexdec(substr($hex, 2, 2)) & 0xc0) === 0x80) return true;
        }
        return false;
    }
}

if (!function_exists('th_social_validate_remote_url')) {
    function th_social_validate_remote_url(string $url): array {
        $u = trim($url);
        if ($u === '' || !filter_var($u, FILTER_VALIDATE_URL)) {
            return ['ok' => false, 'reason' => 'invalid_url'];
        }
        $parts = @parse_url($u);
        if (!is_array($parts)) return ['ok' => false, 'reason' => 'parse_error'];
        $scheme = strtolower((string)($parts['scheme'] ?? ''));
        if ($scheme !== 'http' && $scheme !== 'https') {
            return ['ok' => false, 'reason' => 'blocked_scheme'];
        }
        $port = isset($parts['port']) ? (int)$parts['port'] : ($scheme === 'https' ? 443 : 80);
        if ($port !== 80 && $port !== 443) {
            return ['ok' => false, 'reason' => 'blocked_port'];
        }
        $host = strtolower(trim((string)($parts['host'] ?? ''), '[]'));
        if ($host === '' || $host === 'localhost' || substr($host, -6) === '.local' || substr($host, -10) === '.localhost') {
            return ['ok' => false, 'reason' => 'blocked_host'];
        }
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            if (th_social_ip_is_blocked($host)) return ['ok' => false, 'reason' => 'blocked_ip'];
            return ['ok' => true, 'url' => $u, 'host' => $host, 'ip' => $host];
        }
        $resolvedIps = [];
        $v4 = @gethostbynamel($host);
        if (is_array($v4)) $resolvedIps = array_merge($resolvedIps, $v4);
        if (function_exists('dns_get_record')) {
            $aaaa = @dns_get_record($host, DNS_AAAA);
            if (is_array($aaaa)) {
                foreach ($aaaa as $rec) {
                    if (!empty($rec['ipv6'])) $resolvedIps[] = (string)$rec['ipv6'];
                }
            }
        }
        if (empty($resolvedIps)) {
            return ['ok' => false, 'reason' => 'dns_failed'];
        }
        foreach ($resolvedIps as $ip) {
            if (th_social_ip_is_blocked($ip)) {
                return ['ok' => false, 'reason' => 'blocked_resolved_ip'];
            }
        }
        return ['ok' => true, 'url' => $u, 'host' => $host, 'ip' => $resolvedIps[0]];
    }
}

if (!function_exists('th_social_safe_fetch')) {
    function th_social_safe_fetch(string $url, array $headers = [], int $maxBytes = 1572864, int $maxRedirects = 3): array {
        $currentUrl = $url;
        $ua = 'TradeHeavenBot/1.0 (+https://tradeheaven.net)';
        for ($hop = 0; $hop <= $maxRedirects; $hop++) {
            $check = th_social_validate_remote_url($currentUrl);
            if (!$check['ok']) {
                return ['ok' => false, 'status' => 0, 'body' => '', 'finalUrl' => $currentUrl, 'error' => $check['reason']];
            }
            if (!function_exists('curl_init')) {
                return ['ok' => false, 'status' => 0, 'body' => '', 'finalUrl' => $currentUrl, 'error' => 'curl_unavailable'];
            }
            $ch = @curl_init($currentUrl);
            if (!$ch) {
                return ['ok' => false, 'status' => 0, 'body' => '', 'finalUrl' => $currentUrl, 'error' => 'curl_init_failed'];
            }
            $body = '';
            $location = '';
            $reqHeaders = array_merge([
                'Accept: text/html,application/xhtml+xml,application/xml,application/json;q=0.9,text/plain;q=0.5',
                'Accept-Language: en-US,en;q=0.8',
            ], $headers);

            @curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => false,
                CURLOPT_CONNECTTIMEOUT => 3,
                CURLOPT_TIMEOUT => 5,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_USERAGENT => $ua,
                CURLOPT_HTTPHEADER => $reqHeaders,
                CURLOPT_ENCODING => '',
                CURLOPT_HEADERFUNCTION => function($curl, $headerLine) use (&$location) {
                    if (stripos($headerLine, 'Location:') === 0) {
                        $location = trim(substr($headerLine, 9));
                    }
                    return strlen($headerLine);
                },
                CURLOPT_WRITEFUNCTION => function($curl, $chunk) use (&$body, $maxBytes) {
                    $len = strlen($chunk);
                    if (strlen($body) + $len > $maxBytes) {
                        $body .= substr($chunk, 0, max(0, $maxBytes - strlen($body)));
                        return 0;
                    }
                    $body .= $chunk;
                    return $len;
                },
            ]);
            @curl_exec($ch);
            $httpCode = (int)@curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $curlErr = (string)@curl_error($ch);
            @curl_close($ch);

            if ($httpCode >= 300 && $httpCode < 400 && $location !== '' && $hop < $maxRedirects) {
                if (preg_match('#^https?://#i', $location)) {
                    $currentUrl = $location;
                } elseif (strpos($location, '//') === 0) {
                    $scheme = parse_url($currentUrl, PHP_URL_SCHEME) ?: 'https';
                    $currentUrl = $scheme . ':' . $location;
                } else {
                    $parts = parse_url($currentUrl);
                    $base = ($parts['scheme'] ?? 'https') . '://' . ($parts['host'] ?? '');
                    if (strpos($location, '/') === 0) {
                        $currentUrl = $base . $location;
                    } else {
                        $dir = rtrim(dirname((string)($parts['path'] ?? '/')), '/');
                        $currentUrl = $base . $dir . '/' . $location;
                    }
                }
                continue;
            }

            if ($httpCode >= 200 && $httpCode < 300 && $body !== '') {
                return ['ok' => true, 'status' => $httpCode, 'body' => $body, 'finalUrl' => $currentUrl, 'error' => ''];
            }
            return ['ok' => false, 'status' => $httpCode, 'body' => $body, 'finalUrl' => $currentUrl, 'error' => $curlErr ?: ('http_' . $httpCode)];
        }
        return ['ok' => false, 'status' => 0, 'body' => '', 'finalUrl' => $currentUrl, 'error' => 'too_many_redirects'];
    }
}

if (!function_exists('th_social_detect_platform_from_url')) {
    function th_social_detect_platform_from_url(string $url): ?string {
        $host = strtolower((string)(parse_url($url, PHP_URL_HOST) ?: ''));
        $path = strtolower((string)(parse_url($url, PHP_URL_PATH) ?: ''));
        $host = preg_replace('/^(?:www|m|mobile)\./', '', $host);
        if ($host === 'linkedin.com' && (strpos($path, '/company/') === 0 || strpos($path, '/in/') === 0)) return 'linkedin';
        if ($host === 'facebook.com' || $host === 'fb.com') {
            if (preg_match('#/(?:share|sharer|dialog|plugins|policies|help|terms|privacy)#', $path)) return null;
            if (strlen(trim($path, '/')) >= 2) return 'facebook';
        }
        if ($host === 'instagram.com') {
            if (preg_match('#^/(?:p|reel|tv|explore|accounts|about|legal)/#', $path)) return null;
            if (strlen(trim($path, '/')) >= 2) return 'instagram';
        }
        if ($host === 'youtube.com' || $host === 'youtu.be') {
            if (strpos($path, '/watch') === 0 || strpos($path, '/embed') === 0 || strpos($path, '/results') === 0) return null;
            if (preg_match('#^/(?:@|channel/|c/|user/)#', $path)) return 'youtube';
        }
        if ($host === 'x.com' || $host === 'twitter.com') {
            if (preg_match('#^/(?:intent|share|home|search|explore|i/)#', $path)) return null;
            if (preg_match('#^/[a-z0-9_]{2,30}/?$#', $path)) return 'x';
        }
        if ($host === 'tiktok.com' && strpos($path, '/@') === 0) return 'tiktok';
        if ($host === 'pinterest.com' && strlen(trim($path, '/')) >= 2 && strpos($path, '/pin/') !== 0) return 'pinterest';
        if ($host === 'threads.net' && strpos($path, '/@') === 0) return 'threads';
        if ($host === 'bsky.app' && strpos($path, '/profile/') === 0) return 'bluesky';
        if ($host === 't.me' || $host === 'telegram.me') {
            if (preg_match('#^/[a-z0-9_]{3,}/?$#', $path)) return 'telegram';
        }
        if ($host === 'wa.me' || $host === 'api.whatsapp.com' || ($host === 'whatsapp.com' && strpos($path, '/channel/') === 0)) return 'whatsapp';
        if ($host === 'maps.google.com' || $host === 'goo.gl' || $host === 'maps.app.goo.gl' || $host === 'g.page') return 'google_business';
        if ($host === 'crunchbase.com' && strpos($path, '/organization/') === 0) return 'custom_crunchbase';
        if ($host === 'trustpilot.com' && strpos($path, '/review/') === 0) return 'custom_trustpilot';
        return null;
    }
}

if (!function_exists('th_social_parse_html_metadata')) {
    function th_social_parse_html_metadata(string $html, string $baseUrl): array {
        $meta = [
            'title' => '',
            'description' => '',
            'ogTitle' => '',
            'ogDescription' => '',
            'ogImage' => '',
            'logo' => '',
            'socialFound' => [],
            'customFound' => [],
            'featuredPosts' => [],
            'subPageUrl' => '',
        ];
        if (trim($html) === '') return $meta;

        $baseParts = @parse_url($baseUrl);
        $baseOrigin = ($baseParts['scheme'] ?? 'https') . '://' . ($baseParts['host'] ?? '');
        $baseHost = strtolower((string)($baseParts['host'] ?? ''));

        $prevUseErrors = libxml_use_internal_errors(true);
        $dom = new DOMDocument();
        @$dom->loadHTML('<?xml encoding="utf-8" ?>' . $html, LIBXML_NONET | LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_clear_errors();
        libxml_use_internal_errors($prevUseErrors);

        // Title
        $titles = $dom->getElementsByTagName('title');
        if ($titles->length > 0) {
            $meta['title'] = trim(preg_replace('/\s+/', ' ', (string)$titles->item(0)->textContent));
        }

        // Meta tags
        foreach ($dom->getElementsByTagName('meta') as $m) {
            $name = strtolower(trim($m->getAttribute('name')));
            $prop = strtolower(trim($m->getAttribute('property')));
            $content = trim($m->getAttribute('content'));
            if ($content === '') continue;
            if ($name === 'description' && $meta['description'] === '') $meta['description'] = $content;
            if ($prop === 'og:title' && $meta['ogTitle'] === '') $meta['ogTitle'] = $content;
            if ($prop === 'og:description' && $meta['ogDescription'] === '') $meta['ogDescription'] = $content;
            if ($prop === 'og:image' && $meta['ogImage'] === '') $meta['ogImage'] = th_social_normalize_url($content, false);
        }

        // apple-touch-icon / high-res icon
        foreach ($dom->getElementsByTagName('link') as $lnk) {
            $rel = strtolower(trim($lnk->getAttribute('rel')));
            $href = trim($lnk->getAttribute('href'));
            if ($href === '') continue;
            if (strpos($rel, 'apple-touch-icon') !== false && $meta['logo'] === '') {
                $abs = preg_match('#^https?://#i', $href) ? $href : ($baseOrigin . (strpos($href, '/') === 0 ? '' : '/') . $href);
                $meta['logo'] = th_social_normalize_url($abs, false);
            }
        }

        // Existing JSON-LD Organization sameAs / logo / description
        foreach ($dom->getElementsByTagName('script') as $sc) {
            if (strtolower(trim($sc->getAttribute('type'))) !== 'application/ld+json') continue;
            $json = json_decode(trim((string)$sc->textContent), true);
            if (!is_array($json)) continue;
            $nodes = isset($json['@graph']) && is_array($json['@graph']) ? $json['@graph'] : [$json];
            foreach ($nodes as $node) {
                if (!is_array($node)) continue;
                $t = (string)($node['@type'] ?? '');
                if (stripos($t, 'Organization') === false && stripos($t, 'Corporation') === false) continue;
                if (!empty($node['description']) && is_string($node['description']) && $meta['description'] === '') {
                    $meta['description'] = trim(strip_tags($node['description']));
                }
                if (!empty($node['logo']) && $meta['logo'] === '') {
                    $lUrl = is_array($node['logo']) ? (string)($node['logo']['url'] ?? '') : (string)$node['logo'];
                    $meta['logo'] = th_social_normalize_url($lUrl, false);
                }
                if (!empty($node['sameAs']) && is_array($node['sameAs'])) {
                    foreach ($node['sameAs'] as $sa) {
                        if (!is_string($sa)) continue;
                        $normSa = th_social_normalize_url($sa, false);
                        if ($normSa === '') continue;
                        $plat = th_social_detect_platform_from_url($normSa);
                        if ($plat === 'custom_crunchbase') {
                            $meta['customFound'][] = ['platform' => 'Crunchbase', 'url' => $normSa];
                        } elseif ($plat === 'custom_trustpilot') {
                            $meta['customFound'][] = ['platform' => 'Trustpilot', 'url' => $normSa];
                        } elseif ($plat !== null && empty($meta['socialFound'][$plat])) {
                            $meta['socialFound'][$plat] = $normSa;
                        }
                    }
                }
            }
        }

        // Anchor tags for social links + single about/contact sub-page discovery
        foreach ($dom->getElementsByTagName('a') as $a) {
            $href = trim($a->getAttribute('href'));
            if ($href === '' || strpos($href, '#') === 0 || stripos($href, 'mailto:') === 0 || stripos($href, 'tel:') === 0) continue;
            if (!preg_match('#^https?://#i', $href)) {
                $abs = $baseOrigin . (strpos($href, '/') === 0 ? '' : '/') . $href;
            } else {
                $abs = $href;
            }
            $norm = th_social_normalize_url($abs, false);
            if ($norm === '') continue;
            $host = strtolower((string)(parse_url($norm, PHP_URL_HOST) ?: ''));

            if ($meta['subPageUrl'] === '' && ($host === $baseHost || $host === 'www.' . $baseHost || 'www.' . $host === $baseHost)) {
                $p = strtolower((string)(parse_url($norm, PHP_URL_PATH) ?: ''));
                if (preg_match('#^/(?:about|about-us|contact|contact-us)/?$#', $p)) {
                    $meta['subPageUrl'] = $norm;
                }
            }

            if (preg_match('#^https://(?:www\.)?(?:facebook\.com/[^/]+/(?:posts|videos)/|instagram\.com/(?:p|reel)/|threads\.net/@[^/]+/post/)#i', $norm)) {
                if (count($meta['featuredPosts']) < 4 && !in_array($norm, $meta['featuredPosts'], true)) {
                    $meta['featuredPosts'][] = $norm;
                }
            }

            $plat = th_social_detect_platform_from_url($norm);
            if ($plat === 'custom_crunchbase') {
                $meta['customFound'][] = ['platform' => 'Crunchbase', 'url' => $norm];
            } elseif ($plat === 'custom_trustpilot') {
                $meta['customFound'][] = ['platform' => 'Trustpilot', 'url' => $norm];
            } elseif ($plat !== null && empty($meta['socialFound'][$plat])) {
                $meta['socialFound'][$plat] = $norm;
            }
        }

        return $meta;
    }
}

if (!function_exists('th_social_fetch_website')) {
    function th_social_fetch_website(string $websiteOrDomain): array {
        $seed = th_social_normalize_url($websiteOrDomain, false);
        if ($seed === '') return ['ok' => false, 'reason' => 'no_seed_url'];
        $urlCheck = th_social_validate_remote_url($seed);
        if (!$urlCheck['ok']) return ['ok' => false, 'reason' => $urlCheck['reason']];

        $res = th_social_safe_fetch($seed);
        $meta = [
            'title' => '',
            'description' => '',
            'ogTitle' => '',
            'ogDescription' => '',
            'ogImage' => '',
            'logo' => '',
            'socialFound' => [],
            'customFound' => [],
            'featuredPosts' => [],
            'subPageUrl' => '',
        ];
        $sourceUrl = $seed;

        if ($res['ok']) {
            $sourceUrl = $res['finalUrl'];
            $meta = th_social_parse_html_metadata($res['body'], $sourceUrl);
            // Optionally fetch up to 1 same-origin about or contact page if few social links found
            if (count($meta['socialFound']) < 2 && $meta['subPageUrl'] !== '') {
                $sub = th_social_safe_fetch($meta['subPageUrl']);
                if ($sub['ok']) {
                    $subMeta = th_social_parse_html_metadata($sub['body'], $sub['finalUrl']);
                    foreach ($subMeta['socialFound'] as $k => $v) {
                        if (empty($meta['socialFound'][$k])) $meta['socialFound'][$k] = $v;
                    }
                    foreach ($subMeta['customFound'] as $cf) {
                        $meta['customFound'][] = $cf;
                    }
                }
            }
        }

        // Optional Jina Reader fallback when homepage HTML failed OR appears JS-rendered / sparse
        $isSparse = !$res['ok'] || (count($meta['socialFound']) === 0 && strlen($meta['ogDescription'] ?: $meta['description']) < 40);
        if ($isSparse) {
            $jinaUrl = 'https://r.jina.ai/' . $seed;
            $jinaRes = th_social_safe_fetch($jinaUrl, ['Accept: application/json']);
            if ($jinaRes['ok']) {
                $jinaJson = json_decode($jinaRes['body'], true);
                $jData = is_array($jinaJson['data'] ?? null) ? $jinaJson['data'] : (is_array($jinaJson) ? $jinaJson : []);
                if (!empty($jData['title']) && $meta['title'] === '') {
                    $meta['title'] = trim(strip_tags((string)$jData['title']));
                }
                if (!empty($jData['description']) && $meta['description'] === '') {
                    $meta['description'] = trim(strip_tags((string)$jData['description']));
                } elseif (!empty($jData['content']) && $meta['description'] === '') {
                    $plain = trim((string)preg_replace('/\s+/', ' ', strip_tags((string)$jData['content'])));
                    if ($plain !== '') $meta['description'] = substr($plain, 0, 320);
                }
                $scanContent = (string)($jData['content'] ?? $jinaRes['body']);
                if (preg_match_all('#https://[^\s"\'<>)\]]+#i', $scanContent, $uMatches)) {
                    foreach (array_slice($uMatches[0], 0, 60) as $candRaw) {
                        $normCand = th_social_normalize_url(rtrim($candRaw, '.,;:)'), false);
                        if ($normCand === '') continue;
                        $plat = th_social_detect_platform_from_url($normCand);
                        if ($plat === 'custom_crunchbase') {
                            $meta['customFound'][] = ['platform' => 'Crunchbase', 'url' => $normCand];
                        } elseif ($plat === 'custom_trustpilot') {
                            $meta['customFound'][] = ['platform' => 'Trustpilot', 'url' => $normCand];
                        } elseif ($plat !== null && empty($meta['socialFound'][$plat])) {
                            $meta['socialFound'][$plat] = $normCand;
                        }
                    }
                }
            } elseif (!$res['ok']) {
                return ['ok' => false, 'reason' => $res['error']];
            }
        }

        return [
            'ok' => true,
            'sourceUrl' => $sourceUrl,
            'title' => substr($meta['ogTitle'] ?: $meta['title'], 0, 180),
            'description' => substr(trim(strip_tags($meta['ogDescription'] ?: $meta['description'])), 0, 360),
            'ogImage' => $meta['ogImage'],
            'logo' => $meta['logo'],
            'socialFound' => $meta['socialFound'],
            'customFound' => $meta['customFound'],
            'featuredPosts' => $meta['featuredPosts'],
            'fetchedAt' => gmdate('c'),
        ];
    }
}

if (!function_exists('th_social_fetch_youtube_rss')) {
    function th_social_fetch_youtube_rss(string $youtubeUrl, string $cachedChannelId = ''): array {
        $channelId = trim($cachedChannelId);
        if ($channelId === '' && preg_match('#youtube\.com/channel/(UC[a-zA-Z0-9_\-]{20,})#i', $youtubeUrl, $m)) {
            $channelId = $m[1];
        }
        if ($channelId === '') {
            $page = th_social_safe_fetch($youtubeUrl);
            if ($page['ok']) {
                if (preg_match('#channel_id=(UC[a-zA-Z0-9_\-]{20,})#i', $page['body'], $m)) {
                    $channelId = $m[1];
                } elseif (preg_match('#"channelId"\s*:\s*"(UC[a-zA-Z0-9_\-]{20,})"#i', $page['body'], $m)) {
                    $channelId = $m[1];
                } elseif (preg_match('#"externalId"\s*:\s*"(UC[a-zA-Z0-9_\-]{20,})"#i', $page['body'], $m)) {
                    $channelId = $m[1];
                }
            }
        }
        if ($channelId === '' || !preg_match('/^UC[a-zA-Z0-9_\-]{20,}$/', $channelId)) {
            return ['ok' => false, 'channelId' => '', 'videos' => []];
        }
        $feedUrl = 'https://www.youtube.com/feeds/videos.xml?channel_id=' . rawurlencode($channelId);
        $rssRes = th_social_safe_fetch($feedUrl);
        if (!$rssRes['ok']) {
            return ['ok' => false, 'channelId' => $channelId, 'videos' => []];
        }
        $prev = libxml_use_internal_errors(true);
        $xml = @simplexml_load_string($rssRes['body'], 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOCDATA);
        libxml_clear_errors();
        libxml_use_internal_errors($prev);
        if (!$xml) {
            return ['ok' => false, 'channelId' => $channelId, 'videos' => []];
        }
        $videos = [];
        $ns = $xml->getNamespaces(true);
        foreach ($xml->entry as $entry) {
            $vidId = '';
            if (isset($ns['yt'])) {
                $yt = $entry->children($ns['yt']);
                $vidId = trim((string)($yt->videoId ?? ''));
            }
            $title = trim((string)($entry->title ?? ''));
            $link = '';
            foreach ($entry->link as $lnk) {
                $attrs = $lnk->attributes();
                if (!empty($attrs['href'])) {
                    $link = (string)$attrs['href'];
                    break;
                }
            }
            if ($link === '' && $vidId !== '') {
                $link = 'https://www.youtube.com/watch?v=' . rawurlencode($vidId);
            }
            $thumb = $vidId !== '' ? ('https://i.ytimg.com/vi/' . rawurlencode($vidId) . '/hqdefault.jpg') : '';
            if ($link !== '' && $title !== '') {
                $videos[] = [
                    'id' => $vidId,
                    'title' => substr($title, 0, 140),
                    'url' => th_social_normalize_url($link, false),
                    'thumbnail' => $thumb,
                    'publishedAt' => trim((string)($entry->published ?? '')),
                ];
            }
            if (count($videos) >= 6) break;
        }
        return ['ok' => true, 'channelId' => $channelId, 'videos' => $videos, 'fetchedAt' => gmdate('c')];
    }
}

if (!function_exists('th_social_fetch_meta_oembed')) {
    function th_social_fetch_meta_oembed(string $postUrl): array {
        $u = th_social_normalize_url($postUrl, false);
        if ($u === '') return ['ok' => false];
        $endpoint = '';
        $platform = '';
        if (preg_match('#^https://(?:www\.)?instagram\.com/(?:p|reel)/#i', $u)) {
            $endpoint = 'https://graph.facebook.com/v25.0/instagram_oembed?url=' . rawurlencode($u);
            $platform = 'instagram';
        } elseif (preg_match('#^https://(?:www\.)?facebook\.com/.+/videos/#i', $u)) {
            $endpoint = 'https://graph.facebook.com/v25.0/oembed_video?url=' . rawurlencode($u);
            $platform = 'facebook';
        } elseif (preg_match('#^https://(?:www\.)?facebook\.com/.+/posts/#i', $u)) {
            $endpoint = 'https://graph.facebook.com/v25.0/oembed_post?url=' . rawurlencode($u);
            $platform = 'facebook';
        } elseif (preg_match('#^https://(?:www\.)?threads\.net/@[^/]+/post/#i', $u)) {
            $endpoint = 'https://graph.facebook.com/v25.0/threads_oembed?url=' . rawurlencode($u);
            $platform = 'threads';
        } else {
            return ['ok' => false];
        }
        $res = th_social_safe_fetch($endpoint, ['Accept: application/json']);
        if ($res['ok']) {
            $json = json_decode($res['body'], true);
            if (is_array($json) && empty($json['error'])) {
                return [
                    'ok' => true,
                    'platform' => $platform,
                    'url' => $u,
                    'title' => substr(trim(strip_tags((string)($json['title'] ?? ($json['author_name'] ?? ('Featured ' . ucfirst($platform) . ' Update'))))), 0, 140),
                    'authorName' => substr(trim(strip_tags((string)($json['author_name'] ?? ''))), 0, 80),
                    'thumbnail' => th_social_normalize_url((string)($json['thumbnail_url'] ?? ''), false),
                    'fetchedAt' => gmdate('c'),
                ];
            }
        }
        // Safe clickable card fallback when Meta rate-limits or post is private
        return [
            'ok' => true,
            'platform' => $platform,
            'url' => $u,
            'title' => 'Featured ' . ucfirst($platform) . ' Post',
            'authorName' => '',
            'thumbnail' => '',
            'fallback' => true,
            'fetchedAt' => gmdate('c'),
        ];
    }
}

if (!function_exists('th_social_brave_search')) {
    function th_social_brave_search(string $companyName, string $country): array {
        $apiKey = trim((string)(getenv('BRAVE_SEARCH_API_KEY') ?: ($_ENV['BRAVE_SEARCH_API_KEY'] ?? '')));
        if ($apiKey === '') {
            return ['ok' => false, 'skipped' => true, 'matches' => []];
        }
        $company = trim($companyName);
        if (strlen($company) < 3) return ['ok' => false, 'skipped' => true, 'matches' => []];
        $query = '"' . $company . '" ' . ($country !== '' ? '"' . trim($country) . '" ' : '') . '(site:linkedin.com OR site:facebook.com OR site:instagram.com OR site:youtube.com)';
        $url = 'https://api.search.brave.com/res/v1/web/search?q=' . rawurlencode($query) . '&count=8';
        $res = th_social_safe_fetch($url, [
            'Accept: application/json',
            'X-Subscription-Token: ' . $apiKey,
        ]);
        if (!$res['ok']) {
            return ['ok' => false, 'skipped' => false, 'matches' => [], 'error' => $res['error']];
        }
        $data = json_decode($res['body'], true);
        $results = is_array($data['web']['results'] ?? null) ? $data['web']['results'] : [];
        $tokens = array_values(array_filter(preg_split('/[^a-z0-9]+/', strtolower($company)), function($t) {
            return strlen($t) >= 3 && !in_array($t, ['ltd', 'llc', 'inc', 'corp', 'pty', 'the', 'and', 'group', 'trading', 'company'], true);
        }));
        $countryLower = strtolower(trim($country));
        $matches = [];
        $seenUrls = [];
        foreach ($results as $item) {
            if (!is_array($item)) continue;
            $itemUrl = th_social_normalize_url((string)($item['url'] ?? ''), false);
            if ($itemUrl === '' || isset($seenUrls[$itemUrl])) continue;
            $plat = th_social_detect_platform_from_url($itemUrl);
            if ($plat === null || strpos($plat, 'custom_') === 0) continue;
            $hay = strtolower(trim(((string)($item['title'] ?? '')) . ' ' . ((string)($item['description'] ?? '')) . ' ' . $itemUrl));
            $hits = 0;
            foreach ($tokens as $tk) {
                if (strpos($hay, $tk) !== false) $hits++;
            }
            $score = count($tokens) > 0 ? ($hits / count($tokens)) : 0;
            if ($countryLower !== '' && strpos($hay, $countryLower) !== false) {
                $score += 0.2;
            }
            if ($score < 0.45) continue;
            $seenUrls[$itemUrl] = true;
            $matches[] = [
                'platform' => $plat,
                'url' => $itemUrl,
                'title' => substr(trim(strip_tags((string)($item['title'] ?? ''))), 0, 120),
                'score' => round(min(1.0, $score), 2),
                'discoveredAt' => gmdate('c'),
            ];
            if (count($matches) >= 5) break;
        }
        return ['ok' => true, 'skipped' => false, 'matches' => $matches];
    }
}

if (!function_exists('th_social_seed_domain_from_email')) {
    function th_social_seed_domain_from_email(string $email): string {
        $e = strtolower(trim($email));
        if (!filter_var($e, FILTER_VALIDATE_EMAIL)) return '';
        $parts = explode('@', $e);
        if (count($parts) !== 2) return '';
        $domain = trim($parts[1]);
        if ($domain === '' || strpos($domain, '.') === false) return '';
        if (in_array($domain, th_social_free_email_domains(), true)) return '';
        return 'https://' . $domain;
    }
}

if (!function_exists('th_social_cache_file')) {
    function th_social_cache_file(): string {
        return __DIR__ . '/data/social-cache.json';
    }
}

if (!function_exists('th_social_load_cache_map')) {
    function th_social_load_cache_map(): array {
        $f = th_social_cache_file();
        if (!is_file($f) || !is_readable($f)) return [];
        $dec = json_decode((string)@file_get_contents($f), true);
        return is_array($dec) ? $dec : [];
    }
}

if (!function_exists('th_social_save_cache_entry')) {
    function th_social_save_cache_entry(string $slug, string $id, array $entry): void {
        $dir = __DIR__ . '/data';
        if (!is_dir($dir)) @mkdir($dir, 0755, true);
        $map = th_social_load_cache_map();
        $key = strtolower(trim($slug ?: $id));
        if ($key === '') return;
        $map[$key] = $entry;
        @file_put_contents(th_social_cache_file(), json_encode($map, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), LOCK_EX);
    }
}

if (!function_exists('th_social_enrich_supplier')) {
    function th_social_enrich_supplier($pdo, array $sup, array $options = []): array {
        $id = (string)($sup['id'] ?? '');
        $slug = (string)($sup['slug'] ?? '');
        $name = (string)($sup['company_name'] ?? ($sup['companyName'] ?? ($sup['name'] ?? '')));
        $country = (string)($sup['country'] ?? '');
        $email = (string)($sup['email'] ?? '');
        $website = (string)($sup['website'] ?? '');
        $allowTierC = !empty($options['allowTierC']);
        $forceRefresh = !empty($options['force']);

        $existingLinks = $sup['social_links'] ?? ($sup['socialLinks'] ?? []);
        if (is_string($existingLinks)) $existingLinks = json_decode($existingLinks, true) ?: [];
        if (!is_array($existingLinks)) $existingLinks = [];
        $socialLinks = th_social_normalize_links($existingLinks, [], 'manual');

        $existingMeta = $sup['social_meta_json'] ?? [];
        if (is_string($existingMeta)) $existingMeta = json_decode($existingMeta, true) ?: [];
        if (!is_array($existingMeta)) $existingMeta = [];

        $existingFeed = $sup['social_feed_cache_json'] ?? [];
        if (is_string($existingFeed)) $existingFeed = json_decode($existingFeed, true) ?: [];
        if (!is_array($existingFeed)) $existingFeed = [];

        $existingPending = $sup['social_pending_json'] ?? [];
        if (is_string($existingPending)) $existingPending = json_decode($existingPending, true) ?: [];
        if (!is_array($existingPending)) $existingPending = [];

        $seedUrl = '';
        if ($website !== '') {
            $seedUrl = th_social_normalize_url($website, false);
        } elseif (!empty($socialLinks['website']['url'])) {
            $seedUrl = (string)$socialLinks['website']['url'];
        } elseif ($email !== '') {
            $seedUrl = th_social_seed_domain_from_email($email);
        }

        $status = 'no_seed';
        $meta = $existingMeta;
        $feed = $existingFeed;
        $pending = $existingPending;

        // Tier A: Website / Corporate Email Domain Discovery
        if ($seedUrl !== '') {
            $siteRes = th_social_fetch_website($seedUrl);
            if ($siteRes['ok']) {
                $status = 'website_enriched';
                $meta['website'] = [
                    'url' => $siteRes['sourceUrl'],
                    'title' => $siteRes['title'],
                    'description' => $siteRes['description'],
                    'ogImage' => $siteRes['ogImage'],
                    'logo' => $siteRes['logo'],
                    'fetchedAt' => $siteRes['fetchedAt'],
                ];
                $autoPayload = [];
                if (empty($socialLinks['website']['url'])) {
                    $autoPayload['website'] = ['url' => $siteRes['sourceUrl'], 'source' => 'auto_website'];
                }
                foreach ($siteRes['socialFound'] as $plat => $foundUrl) {
                    $autoPayload[$plat] = ['url' => $foundUrl, 'source' => 'auto_website'];
                }
                if (!empty($autoPayload)) {
                    $socialLinks = th_social_normalize_links($autoPayload, $socialLinks, 'auto_website');
                }
                if (!empty($siteRes['customFound'])) {
                    $mergedCustom = $socialLinks['custom'] ?? [];
                    foreach ($siteRes['customFound'] as $cf) {
                        $exists = false;
                        foreach ($mergedCustom as $mc) {
                            if (strcasecmp($mc['url'] ?? '', $cf['url'] ?? '') === 0) {
                                $exists = true;
                                break;
                            }
                        }
                        if (!$exists) {
                            $mergedCustom[] = ['platform' => $cf['platform'], 'url' => $cf['url'], 'source' => 'auto_website'];
                        }
                    }
                    $socialLinks['custom'] = array_slice($mergedCustom, 0, 25);
                }
                if (!empty($siteRes['featuredPosts'])) {
                    $socialLinks['featured_posts'] = array_values(array_unique(array_merge($socialLinks['featured_posts'] ?? [], $siteRes['featuredPosts'])));
                }
            } else {
                $status = 'website_unreachable';
            }
        }

        // Tier B1: YouTube Channel RSS (latest 6 videos, TTL 24h)
        $ytUrl = (string)($socialLinks['youtube']['url'] ?? '');
        if ($ytUrl !== '') {
            $cachedYtAt = strtotime((string)($feed['youtubeFetchedAt'] ?? '')) ?: 0;
            if ($forceRefresh || (time() - $cachedYtAt) > 86400 || empty($feed['youtubeVideos'])) {
                $cachedCid = (string)($meta['youtubeChannelId'] ?? '');
                $ytRes = th_social_fetch_youtube_rss($ytUrl, $cachedCid);
                if (!empty($ytRes['channelId'])) $meta['youtubeChannelId'] = $ytRes['channelId'];
                if ($ytRes['ok'] && !empty($ytRes['videos'])) {
                    $feed['youtubeVideos'] = $ytRes['videos'];
                    $feed['youtubeFetchedAt'] = $ytRes['fetchedAt'];
                    if ($status === 'no_seed') $status = 'youtube_enriched';
                }
            }
        }

        // Tier B2: Meta Tokenless oEmbed for Featured Public Posts
        if (!empty($socialLinks['featured_posts']) && is_array($socialLinks['featured_posts'])) {
            $metaPosts = [];
            foreach (array_slice($socialLinks['featured_posts'], 0, 4) as $fpUrl) {
                $om = th_social_fetch_meta_oembed((string)$fpUrl);
                if (!empty($om['ok'])) {
                    $metaPosts[] = $om;
                }
            }
            if (!empty($metaPosts)) {
                $feed['metaPosts'] = $metaPosts;
                $feed['metaFetchedAt'] = gmdate('c');
            }
        }

        // Tier C: Optional Brave Search API adapter for suppliers without website / social links
        $hasAnySocial = false;
        foreach (array_keys(th_social_presets()) as $pk) {
            if ($pk !== 'website' && !empty($socialLinks[$pk]['url'])) {
                $hasAnySocial = true;
                break;
            }
        }
        if ($allowTierC && (!$hasAnySocial || $forceRefresh)) {
            $braveRes = th_social_brave_search($name, $country);
            if ($braveRes['ok'] && !empty($braveRes['matches'])) {
                $existingUrls = [];
                foreach ($pending as $p) {
                    if (!empty($p['url'])) $existingUrls[strtolower($p['url'])] = true;
                }
                foreach (th_social_extract_same_as($socialLinks) as $liveUrl) {
                    $existingUrls[strtolower($liveUrl)] = true;
                }
                foreach ($braveRes['matches'] as $bm) {
                    if (!isset($existingUrls[strtolower($bm['url'])])) {
                        $pending[] = $bm;
                    }
                }
                if (!empty($pending)) {
                    $status = ($status === 'no_seed' || $status === 'website_unreachable') ? 'pending_review' : $status;
                }
            }
        }

        $nowSql = gmdate('Y-m-d H:i:s');
        $linksJson = json_encode($socialLinks, JSON_UNESCAPED_SLASHES);
        $metaJson = json_encode($meta, JSON_UNESCAPED_SLASHES);
        $feedJson = json_encode($feed, JSON_UNESCAPED_SLASHES);
        $pendingJson = json_encode(array_values($pending), JSON_UNESCAPED_SLASHES);
        $newWebsite = (string)($socialLinks['website']['url'] ?? $website);

        // Save to MySQL if connected
        if ($pdo && ($id !== '' || $email !== '' || $slug !== '')) {
            try {
                $stmt = $pdo->prepare(
                    "UPDATE `users` SET `website` = COALESCE(NULLIF(?, ''), `website`), `social_links` = ?, `social_auto_status` = ?, `social_fetched_at` = ?, `social_pending_json` = ?, `social_feed_cache_json` = ?, `social_meta_json` = ? WHERE `id` = ? OR (`slug` IS NOT NULL AND `slug` = ?) OR (LOWER(TRIM(`email`)) = ? AND ? <> '') LIMIT 1"
                );
                $stmt->execute([
                    $newWebsite,
                    $linksJson,
                    $status,
                    $nowSql,
                    $pendingJson,
                    $feedJson,
                    $metaJson,
                    $id,
                    $slug,
                    strtolower(trim($email)),
                    strtolower(trim($email)),
                ]);
            } catch (Throwable $e) {
                // Schema may not have optional columns yet
            }
        }

        // Save to JSON cache for instant SSR/hybrid reflection
        th_social_save_cache_entry($slug, $id, [
            'id' => $id,
            'slug' => $slug,
            'website' => $newWebsite,
            'social_links' => $socialLinks,
            'social_auto_status' => $status,
            'social_fetched_at' => $nowSql,
            'social_pending_json' => array_values($pending),
            'social_feed_cache_json' => $feed,
            'social_meta_json' => $meta,
        ]);

        return [
            'ok' => true,
            'status' => $status,
            'website' => $newWebsite,
            'socialLinks' => $socialLinks,
            'socialMeta' => $meta,
            'socialFeedCache' => $feed,
            'socialPending' => array_values($pending),
            'fetchedAt' => $nowSql,
        ];
    }
}
