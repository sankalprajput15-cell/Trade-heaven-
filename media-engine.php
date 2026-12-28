<?php
// Trade Heaven — Unified Media Engine (PHP 8.2 + GD + MySQL)
// Single source of truth for content-addressed uploads, dHash duplicate detection,
// Wikimedia Commons + optional Pixabay live stock search, Commodity Vault, and Quarantine.
// Approved clean photo pipeline only (Wikimedia Commons + optional Pixabay + Commodity Vault + Direct Upload).
// Uses only single-line comments to stay 100% safe for PHP 8.2 php -l.

if (PHP_SAPI !== 'cli' && isset($_SERVER['SCRIPT_FILENAME']) && realpath((string)$_SERVER['SCRIPT_FILENAME']) === realpath(__FILE__)) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['status' => 'error', 'message' => 'Direct access forbidden.']);
    exit;
}

if (!defined('TH_MEDIA_UPLOAD_DIR')) {
    define('TH_MEDIA_UPLOAD_DIR', __DIR__ . '/uploads/media');
}
if (!defined('TH_MEDIA_PUBLIC_PREFIX')) {
    define('TH_MEDIA_PUBLIC_PREFIX', '/uploads/media/');
}
if (!defined('TH_MEDIA_MAX_BYTES')) {
    define('TH_MEDIA_MAX_BYTES', 10485760);
}
if (!defined('TH_MEDIA_MAX_DIM')) {
    define('TH_MEDIA_MAX_DIM', 1200);
}
if (!defined('TH_MEDIA_MIN_WIDTH')) {
    define('TH_MEDIA_MIN_WIDTH', 500);
}
if (!defined('TH_MEDIA_MIN_HEIGHT')) {
    define('TH_MEDIA_MIN_HEIGHT', 350);
}
if (!defined('TH_MEDIA_WEBP_QUALITY')) {
    define('TH_MEDIA_WEBP_QUALITY', 82);
}
if (!defined('TH_MEDIA_CACHE_TTL_SEC')) {
    define('TH_MEDIA_CACHE_TTL_SEC', 86400);
}
if (!defined('TH_MEDIA_DHASH_DUP_THRESHOLD')) {
    define('TH_MEDIA_DHASH_DUP_THRESHOLD', 6);
}
if (!defined('TH_MEDIA_USER_AGENT')) {
    define('TH_MEDIA_USER_AGENT', 'TradeHeavenMedia/1.0 (https://tradeheaven.net; support@tradeheaven.net)');
}

if (!function_exists('th_media_commodity_tags')) {
    function th_media_commodity_tags(): array {
        return [
            'EN590 Diesel',
            'Jet Fuel A1',
            'Urea 46%',
            'ICUMSA 45 Sugar',
            'Frozen Seafood / Prawns',
            'Basmati Rice',
            'Coffee Beans',
            'Olive Oil',
            'Portland Cement',
            'Caustic Soda',
            'Copper / Metals',
            'Coal',
            'General B2B',
        ];
    }
}

if (!function_exists('th_media_normalize_tag')) {
    function th_media_normalize_tag(string $category, string $title = ''): string {
        $text = strtolower(trim($category . ' ' . $title));
        $allowed = th_media_commodity_tags();
        foreach ($allowed as $tag) {
            if (strtolower($category) === strtolower($tag)) {
                return $tag;
            }
        }
        if (preg_match('/\b(en\s?590|ulsd|diesel|gasoil|d2|d6|mazut|fuel oil)\b/i', $text)) return 'EN590 Diesel';
        if (preg_match('/\b(jet\s?a1|jet\s?fuel|aviation\s?fuel|jp54)\b/i', $text)) return 'Jet Fuel A1';
        if (preg_match('/\b(urea|fertilizer|dap|npk|granular urea|prilled urea)\b/i', $text)) return 'Urea 46%';
        if (preg_match('/\b(icumsa|sugar|beet sugar|cane sugar|vphp)\b/i', $text)) return 'ICUMSA 45 Sugar';
        if (preg_match('/\b(seafood|prawn|shrimp|fish|salmon|tuna|squid|lobster|crab|tilapia|fillet)\b/i', $text)) return 'Frozen Seafood / Prawns';
        if (preg_match('/\b(basmati|rice|sella|parboiled|jasmine rice)\b/i', $text)) return 'Basmati Rice';
        if (preg_match('/\b(coffee|arabica|robusta|green bean)\b/i', $text)) return 'Coffee Beans';
        if (preg_match('/\b(olive\s?oil|evoo|extra virgin)\b/i', $text)) return 'Olive Oil';
        if (preg_match('/\b(cement|clinker|portland|opc\s?42|opc\s?53)\b/i', $text)) return 'Portland Cement';
        if (preg_match('/\b(caustic\s?soda|sodium\s?hydroxide|naoh|soda ash|chemical|polymer|resin|methanol)\b/i', $text)) return 'Caustic Soda';
        if (preg_match('/\b(copper|cathode|scrap|aluminum|aluminium|steel|rebar|billet|iron ore|zinc|nickel|metal)\b/i', $text)) return 'Copper / Metals';
        if (preg_match('/\b(coal|thermal coal|coking coal|steam coal|anthracite|petcoke)\b/i', $text)) return 'Coal';
        return 'General B2B';
    }
}

if (!function_exists('th_media_get_optional_pixabay_key')) {
    function th_media_get_optional_pixabay_key(): string {
        $candidates = [
            getenv('PIXABAY_API_KEY'),
            $_ENV['PIXABAY_API_KEY'] ?? '',
            $_SERVER['PIXABAY_API_KEY'] ?? '',
        ];
        foreach ($candidates as $val) {
            $k = trim((string)$val);
            if ($k !== '' && strlen($k) >= 8) {
                return $k;
            }
        }
        return '';
    }
}

if (!function_exists('th_media_ensure_upload_dir')) {
    function th_media_ensure_upload_dir(): bool {
        if (!is_dir(TH_MEDIA_UPLOAD_DIR)) {
            @mkdir(TH_MEDIA_UPLOAD_DIR, 0755, true);
        }
        $htaccessPath = TH_MEDIA_UPLOAD_DIR . '/.htaccess';
        if (!is_file($htaccessPath)) {
            $rules = "Options -ExecCGI -Indexes\n"
                . "RemoveHandler .php .phtml .php5 .php7 .php8 .phar .pl .py .jsp .asp .sh .cgi\n"
                . "<IfModule mod_php.c>\n    php_flag engine off\n</IfModule>\n"
                . "<IfModule mod_php8.c>\n    php_flag engine off\n</IfModule>\n"
                . "<FilesMatch \"\\.(php\\d?|phtml|phar|pl|py|jsp|asp|sh|cgi|svg|html?|xhtml|js|mjs|htaccess)(\\.|/|$)\">\n"
                . "    Require all denied\n</FilesMatch>\n"
                . "<IfModule mod_headers.c>\n"
                . "    Header set X-Content-Type-Options \"nosniff\"\n"
                . "    Header set Cache-Control \"public, max-age=31536000, immutable\"\n"
                . "</IfModule>\n";
            @file_put_contents($htaccessPath, $rules);
        }
        return is_dir(TH_MEDIA_UPLOAD_DIR) && is_writable(TH_MEDIA_UPLOAD_DIR);
    }
}

if (!function_exists('th_media_table_exists')) {
    function th_media_table_exists(?PDO $pdo, string $table): bool {
        if (!$pdo) return false;
        static $cache = [];
        if (array_key_exists($table, $cache)) {
            return $cache[$table];
        }
        try {
            $safe = preg_replace('/[^a-zA-Z0-9_]/', '', $table);
            $st = $pdo->prepare('SHOW TABLES LIKE ?');
            $st->execute([$safe]);
            $exists = (bool)$st->fetchColumn();
            $cache[$table] = $exists;
            return $exists;
        } catch (Throwable $e) {
            $cache[$table] = false;
            return false;
        }
    }
}

if (!function_exists('th_media_column_exists')) {
    function th_media_column_exists(?PDO $pdo, string $table, string $column): bool {
        if (!$pdo || !th_media_table_exists($pdo, $table)) return false;
        try {
            $safeTable = preg_replace('/[^a-zA-Z0-9_]/', '', $table);
            $safeCol = preg_replace('/[^a-zA-Z0-9_]/', '', $column);
            $st = $pdo->query("SHOW COLUMNS FROM `{$safeTable}` LIKE '{$safeCol}'");
            return $st ? (bool)$st->fetch(PDO::FETCH_ASSOC) : false;
        } catch (Throwable $e) {
            return false;
        }
    }
}

if (!function_exists('th_media_product_tables')) {
    function th_media_product_tables(?PDO $pdo): array {
        $tables = [];
        if (th_media_table_exists($pdo, 'listings')) {
            $tables[] = 'listings';
        }
        if (th_media_table_exists($pdo, 'products')) {
            $tables[] = 'products';
        }
        return $tables;
    }
}

if (!function_exists('th_media_primary_product_table')) {
    function th_media_primary_product_table(?PDO $pdo): string {
        if (th_media_table_exists($pdo, 'listings')) return 'listings';
        if (th_media_table_exists($pdo, 'products')) return 'products';
        return 'listings';
    }
}

if (!function_exists('th_media_ensure_schema')) {
    function th_media_ensure_schema(?PDO $pdo): void {
        static $done = false;
        if ($done || !$pdo) return;
        $done = true;

        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS media_assets (
                id INT AUTO_INCREMENT PRIMARY KEY,
                file_path VARCHAR(255) NOT NULL,
                sha256 CHAR(64) NOT NULL,
                dhash CHAR(16) NOT NULL DEFAULT '',
                width INT NOT NULL DEFAULT 0,
                height INT NOT NULL DEFAULT 0,
                mime VARCHAR(64) NOT NULL DEFAULT 'image/webp',
                byte_size INT NOT NULL DEFAULT 0,
                commodity_tag VARCHAR(100) NOT NULL DEFAULT 'General B2B',
                source VARCHAR(32) NOT NULL DEFAULT 'upload',
                source_url TEXT,
                license_note TEXT,
                author VARCHAR(160) NOT NULL DEFAULT '',
                status VARCHAR(24) NOT NULL DEFAULT 'approved',
                is_locked TINYINT(1) NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uq_media_sha256 (sha256),
                INDEX idx_media_dhash (dhash),
                INDEX idx_media_tag_status (commodity_tag, status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {}

        if (!th_media_column_exists($pdo, 'media_assets', 'author')) {
            try {
                $pdo->exec("ALTER TABLE media_assets ADD COLUMN author VARCHAR(160) NOT NULL DEFAULT '' AFTER license_note");
            } catch (Throwable $e) {}
        }

        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS media_search_cache (
                cache_key VARCHAR(128) PRIMARY KEY,
                provider VARCHAR(40) NOT NULL DEFAULT 'wikimedia',
                response_json MEDIUMTEXT,
                expires_at DATETIME NOT NULL,
                INDEX idx_media_cache_exp (expires_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {}

        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS media_usage_map (
                entity_type VARCHAR(24) NOT NULL,
                entity_id INT NOT NULL,
                asset_id INT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (entity_type, entity_id),
                INDEX idx_usage_asset (asset_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {}

        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS media_overrides (
                entity_type VARCHAR(32) NOT NULL,
                entity_id VARCHAR(191) NOT NULL,
                image_url TEXT NOT NULL,
                sha256 CHAR(64) NOT NULL DEFAULT '',
                dhash CHAR(16) NOT NULL DEFAULT '',
                image_locked TINYINT(1) NOT NULL DEFAULT 1,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (entity_type, entity_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {}

        $targets = ['listings', 'products', 'rfqs'];
        foreach ($targets as $tbl) {
            if (!th_media_table_exists($pdo, $tbl)) continue;
            $cols = [
                'image_asset_id' => 'INT NULL DEFAULT NULL',
                'image_locked' => 'TINYINT(1) NOT NULL DEFAULT 0',
                'image_updated_at' => 'DATETIME NULL DEFAULT NULL',
            ];
            foreach ($cols as $col => $def) {
                if (!th_media_column_exists($pdo, $tbl, $col)) {
                    try {
                        $pdo->exec("ALTER TABLE `{$tbl}` ADD COLUMN `{$col}` {$def}");
                    } catch (Throwable $e) {}
                }
            }
        }
    }
}

if (!function_exists('th_media_compute_dhash')) {
    function th_media_compute_dhash($srcImg): string {
        if (!$srcImg) return '';
        $small = @imagecreatetruecolor(9, 8);
        if (!$small) return '';
        $sw = imagesx($srcImg);
        $sh = imagesy($srcImg);
        if ($sw <= 0 || $sh <= 0) {
            @imagedestroy($small);
            return '';
        }
        @imagecopyresampled($small, $srcImg, 0, 0, 0, 0, 9, 8, $sw, $sh);
        $bits = '';
        for ($y = 0; $y < 8; $y++) {
            $row = [];
            for ($x = 0; $x < 9; $x++) {
                $rgb = @imagecolorat($small, $x, $y);
                $r = ($rgb >> 16) & 0xFF;
                $g = ($rgb >> 8) & 0xFF;
                $b = $rgb & 0xFF;
                $row[$x] = (int)round(0.299 * $r + 0.587 * $g + 0.114 * $b);
            }
            for ($x = 0; $x < 8; $x++) {
                $bits .= ($row[$x] > $row[$x + 1]) ? '1' : '0';
            }
        }
        @imagedestroy($small);
        $hex = '';
        for ($i = 0; $i < 64; $i += 4) {
            $chunk = substr($bits, $i, 4);
            $hex .= dechex(bindec($chunk));
        }
        return strtolower($hex);
    }
}

if (!function_exists('th_media_hamming_distance')) {
    function th_media_hamming_distance(string $a, string $b): int {
        $a = strtolower(trim($a));
        $b = strtolower(trim($b));
        if (strlen($a) !== 16 || strlen($b) !== 16) return 64;
        $pop = [0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4];
        $dist = 0;
        for ($i = 0; $i < 16; $i++) {
            $va = hexdec($a[$i]);
            $vb = hexdec($b[$i]);
            $dist += $pop[$va ^ $vb];
        }
        return $dist;
    }
}

// Pure PHP 8.2 + GD local pixel check: low-res/extreme crop, blank/solid box, flat-background logo/text banner
if (!function_exists('th_media_inspect_gd_pixels')) {
    function th_media_inspect_gd_pixels($img, int $origW, int $origH, int $minWidth = TH_MEDIA_MIN_WIDTH, int $minHeight = TH_MEDIA_MIN_HEIGHT): array {
        $res = [
            'flag' => '',
            'reason' => '',
            'width' => $origW,
            'height' => $origH,
            'aspectRatio' => $origH > 0 ? round($origW / $origH, 3) : 0.0,
            'luminanceStdDev' => 0.0,
            'borderMatchPct' => 0.0,
            'colorBuckets' => 0,
        ];
        if ($origW <= 0 || $origH <= 0) {
            $res['flag'] = 'missing_file';
            $res['reason'] = 'Unreadable image dimensions';
            return $res;
        }
        $aspect = $origW / $origH;
        $res['aspectRatio'] = round($aspect, 3);
        if ($origW < $minWidth || $origH < $minHeight || $aspect < 0.5 || $aspect > 2.2) {
            $res['flag'] = 'tiny_low_res';
            if ($origW < $minWidth || $origH < $minHeight) {
                $res['reason'] = "Low resolution ({$origW}x{$origH}px; min {$minWidth}x{$minHeight}px)";
            } else {
                $res['reason'] = 'Extreme aspect ratio (' . round($aspect, 2) . ':1)';
            }
            return $res;
        }
        if (!$img) {
            return $res;
        }

        // Check 1: Blank / solid-colour box on 32x32 resample (luminance std dev < 8)
        $g32 = @imagecreatetruecolor(32, 32);
        if ($g32) {
            @imagecopyresampled($g32, $img, 0, 0, 0, 0, 32, 32, $origW, $origH);
            $sum = 0.0;
            $sumSq = 0.0;
            $total32 = 1024;
            for ($y = 0; $y < 32; $y++) {
                for ($x = 0; $x < 32; $x++) {
                    $rgb = @imagecolorat($g32, $x, $y);
                    $r = ($rgb >> 16) & 0xFF;
                    $g = ($rgb >> 8) & 0xFF;
                    $b = $rgb & 0xFF;
                    $lum = 0.299 * $r + 0.587 * $g + 0.114 * $b;
                    $sum += $lum;
                    $sumSq += $lum * $lum;
                }
            }
            @imagedestroy($g32);
            $mean = $sum / $total32;
            $variance = max(0.0, ($sumSq / $total32) - ($mean * $mean));
            $stdDev = sqrt($variance);
            $res['luminanceStdDev'] = round($stdDev, 2);
            if ($stdDev < 8.0) {
                $res['flag'] = 'blank_solid';
                $res['reason'] = 'Blank or solid-colour box (luminance std dev ' . round($stdDev, 1) . ')';
                return $res;
            }
        }

        // Check 2: Flat-background logo / text banner on 64x64 resample (>72% uniform border colour AND <24 quantised colour buckets)
        $g64 = @imagecreatetruecolor(64, 64);
        if ($g64) {
            @imagecopyresampled($g64, $img, 0, 0, 0, 0, 64, 64, $origW, $origH);
            $borderBins = [];
            $allPixels = [];
            $buckets = [];
            for ($y = 0; $y < 64; $y++) {
                for ($x = 0; $x < 64; $x++) {
                    $rgb = @imagecolorat($g64, $x, $y);
                    $r = ($rgb >> 16) & 0xFF;
                    $g = ($rgb >> 8) & 0xFF;
                    $b = $rgb & 0xFF;
                    $allPixels[] = [$r, $g, $b];
                    $qKey = (($r >> 5) << 6) | (($g >> 5) << 3) | ($b >> 5);
                    $buckets[$qKey] = true;
                    if ($x < 2 || $x >= 62 || $y < 2 || $y >= 62) {
                        $bKey = (($r >> 4) << 8) | (($g >> 4) << 4) | ($b >> 4);
                        if (!isset($borderBins[$bKey])) {
                            $borderBins[$bKey] = ['cnt' => 0, 'r' => 0, 'g' => 0, 'b' => 0];
                        }
                        $borderBins[$bKey]['cnt']++;
                        $borderBins[$bKey]['r'] += $r;
                        $borderBins[$bKey]['g'] += $g;
                        $borderBins[$bKey]['b'] += $b;
                    }
                }
            }
            @imagedestroy($g64);
            $bucketCount = count($buckets);
            $res['colorBuckets'] = $bucketCount;
            if (!empty($borderBins)) {
                $dom = null;
                foreach ($borderBins as $bin) {
                    if ($dom === null || $bin['cnt'] > $dom['cnt']) {
                        $dom = $bin;
                    }
                }
                if ($dom && $dom['cnt'] > 0) {
                    $dr = $dom['r'] / $dom['cnt'];
                    $dg = $dom['g'] / $dom['cnt'];
                    $db = $dom['b'] / $dom['cnt'];
                    $match = 0;
                    foreach ($allPixels as [$pr, $pg, $pb]) {
                        if (abs($pr - $dr) <= 12 && abs($pg - $dg) <= 12 && abs($pb - $db) <= 12) {
                            $match++;
                        }
                    }
                    $borderPct = ($match / 4096) * 100.0;
                    $res['borderMatchPct'] = round($borderPct, 1);
                    if ($borderPct > 72.0 && $bucketCount < 24) {
                        $res['flag'] = 'logo_text';
                        $res['reason'] = 'Flat-background logo/text banner (' . round($borderPct) . '% uniform bg, ' . $bucketCount . ' colors)';
                        return $res;
                    }
                }
            }
        }

        return $res;
    }
}

// Wikimedia query shortener & 3-step fallback helpers
if (!function_exists('th_media_clean_core_tokens')) {
    function th_media_clean_core_tokens(string $raw): array {
        $text = strtolower(trim($raw));
        // Strip parenthetical notes, URLs, symbols, and spec tokens like "10 ppm", "46%", "EN590", "ISO-9001"
        $text = preg_replace('/\([^)]*\)/', ' ', $text);
        $text = str_replace(['&', '/', '\\', '|', '+', ',', ';', ':', '—', '–', '-', '_'], ' ', $text);
        $text = preg_replace('/\b\d+(\.\d+)?\s*(ppm|pct|percent|mt|tons?|kg|g|ml|l|mm|cm|m|ft|inch|gal|bbl|usd|eur|fob|cif|cfr|moq|gsm|kw|mw|hz|v|a)\b/i', ' ', $text);
        $text = preg_replace('/\b(en\d{2,4}|jp\d{2}|icumsa\s*\d*|iso\s*\d*|astm\s*[a-z0-9]*|grade\s*[a-z0-9]*|type\s*[a-z0-9]*|class\s*[a-z0-9]*)\b/i', ' ', $text);
        $text = preg_replace('/\d+%?/', ' ', $text);
        $text = preg_replace('/[^a-z\s]/', ' ', $text);

        $stop = [
            'bulk', 'wholesale', 'commercial', 'lot', 'factory', 'direct', 'grade', 'cross', 'linked',
            'crosslinked', 'supply', 'supplier', 'suppliers', 'export', 'exporter', 'exporters',
            'import', 'importer', 'importers', 'high', 'quality', 'pure', 'premium', 'best', 'cheap',
            'price', 'buy', 'sell', 'sale', 'for', 'with', 'and', 'the', 'from', 'into', 'per', 'new',
            'verified', 'certified', 'original', 'origin', 'genuine', 'european', 'uae', 'reversible',
            'natural', 'fresh', 'hot', 'top', 'global', 'trade',
            'international', 'b2b', 'rfq', 'tender', 'order', 'orders', 'contract', 'annual', 'spot',
            'monthly', 'tons', 'metric', 'container', 'containers', 'shipment', 'shipping', 'delivery',
            'ready', 'stock', 'available', 'manufacturer', 'manufacturers', 'producer', 'distributors',
            'industrial', 'standard', 'heavy', 'duty', 'multi', 'purpose', 'long', 'term',
            'ultra', 'low', 'sulfur', 'sulphur', 'max', 'min', 'refined', 'raw', 'packed',
            'packing', 'packaging', 'bags', 'bag', 'buyer', 'buyers', 'needed', 'wanted', 'looking',
            'seeking', 'require', 'required', 'requirement', 'urgency', 'urgent', 'fast', 'quick', 'safe',
            'food', 'cosmetic', 'pharma', 'pharmaceutical', 'medical', 'specification', 'specs', 'sheet',
        ];
        $stopMap = array_flip($stop);
        $parts = preg_split('/\s+/', trim($text)) ?: [];
        $tokens = [];
        $seen = [];
        foreach ($parts as $p) {
            if (strlen($p) < 3) continue;
            if (isset($stopMap[$p]) || isset($seen[$p])) continue;
            $seen[$p] = true;
            $tokens[] = $p;
        }
        return $tokens;
    }
}

if (!function_exists('th_media_clean_core_query')) {
    function th_media_clean_core_query(string $raw): string {
        $tokens = th_media_clean_core_tokens($raw);
        if (empty($tokens)) {
            $fallback = preg_replace('/[^a-zA-Z\s]/', ' ', $raw);
            $fallback = trim(preg_replace('/\s+/', ' ', $fallback));
            return implode(' ', array_slice(explode(' ', $fallback), 0, 3));
        }
        return implode(' ', array_slice($tokens, 0, 3));
    }
}

if (!function_exists('th_media_broad_2word_query')) {
    function th_media_broad_2word_query(string $raw): string {
        $lower = strtolower($raw);
        // Domain-specific exact commodity photo phrases
        if (preg_match('/leather.*belt|belt.*leather|\bleather\b/', $lower)) return 'leather belt';
        if (preg_match('/crude\s*oil|\bcrude\b/', $lower)) return 'crude oil';
        if (preg_match('/dermal|hyaluronic|filler|botox/', $lower)) return 'dermal filler';
        if (preg_match('/en\s?590|diesel|gasoil|ulsd/', $lower)) return 'diesel fuel';
        if (preg_match('/jet\s?a1|jet\s?fuel|aviation|jp54/', $lower)) return 'jet fuel';
        if (preg_match('/urea|fertiliz|dap|npk/', $lower)) return 'urea fertilizer';
        if (preg_match('/icumsa|sugar/', $lower)) return 'refined sugar';
        if (preg_match('/prawn|shrimp|seafood/', $lower)) return 'frozen shrimp';
        if (preg_match('/basmati|rice/', $lower)) return 'basmati rice';
        if (preg_match('/coffee|arabica|robusta/', $lower)) return 'coffee beans';
        if (preg_match('/olive\s?oil|evoo/', $lower)) return 'olive oil';
        if (preg_match('/cement|clinker|portland/', $lower)) return 'portland cement';
        if (preg_match('/caustic|naoh|soda\s*ash/', $lower)) return 'chemical drums';
        if (preg_match('/copper|cathode|wire\s*rod/', $lower)) return 'copper ingots';
        if (preg_match('/coal|anthracite|petcoke/', $lower)) return 'bulk coal';

        $tokens = th_media_clean_core_tokens($raw);
        if (count($tokens) >= 2) {
            return $tokens[0] . ' ' . $tokens[1];
        }
        return $tokens[0] ?? 'cargo ship';
    }
}

if (!function_exists('th_media_category_keyword_query')) {
    function th_media_category_keyword_query(string $raw, string $category = ''): string {
        $hay = strtolower($category . ' ' . $raw);
        if (preg_match('/belt|leather|shoe|handbag|accessories/', $hay)) return 'leather';
        if (preg_match('/dermal|syringe|aesthetic|pharma|medical|health|clinic/', $hay)) return 'medical syringe';
        if (preg_match('/en\s?590|diesel|jet|fuel|petrol|crude|energy|gasoil|oil\s*gas/', $hay)) return 'oil refinery';
        if (preg_match('/urea|fertiliz|agri|farm|crop/', $hay)) return 'fertilizer granules';
        if (preg_match('/seafood|prawn|shrimp|fish|salmon|tuna|crab|lobster/', $hay)) return 'seafood market';
        if (preg_match('/sugar|rice|grain|wheat|corn|coffee|olive|food|beverage/', $hay)) return 'grain warehouse';
        if (preg_match('/chemical|caustic|polymer|resin|soda|acid/', $hay)) return 'chemical barrels';
        if (preg_match('/cement|clinker|construction|building|concrete/', $hay)) return 'cement factory';
        if (preg_match('/copper|metal|steel|alumin|iron|coal|mineral|mining/', $hay)) return 'steel coils';
        if (preg_match('/machinery|equipment|industrial|plant|motor|pump|warehouse|logistics/', $hay)) return 'industrial warehouse';
        if (preg_match('/textile|cotton|fabric|apparel|garment/', $hay)) return 'textile fabric';
        return 'cargo ship';
    }
}

if (!function_exists('th_media_suggested_queries')) {
    function th_media_suggested_queries(string $raw, string $category = ''): array {
        $candidates = [];
        $hay = strtolower($category . ' ' . $raw);

        if (preg_match('/leather|belt/', $hay)) {
            $candidates = ['leather belt', 'leather', 'brown leather', 'apparel'];
        } elseif (preg_match('/crude\s*oil|\bcrude\b/', $hay)) {
            $candidates = ['crude oil', 'oil refinery', 'oil tanker', 'cargo ship'];
        } elseif (preg_match('/en\s?590|diesel|gasoil|ulsd/', $hay)) {
            $candidates = ['diesel fuel', 'oil drum', 'fuel tanker', 'oil refinery'];
        } elseif (preg_match('/jet\s?a1|jet\s?fuel|aviation|jp54/', $hay)) {
            $candidates = ['jet fuel', 'aircraft refueling', 'fuel tanker', 'oil refinery'];
        } elseif (preg_match('/dermal|hyaluronic|filler|syringe|aesthetic/', $hay)) {
            $candidates = ['dermal filler', 'medical syringe', 'skincare clinic', 'glass vial'];
        } elseif (preg_match('/urea|fertiliz|dap|npk/', $hay)) {
            $candidates = ['urea fertilizer', 'white granules', 'grain sack', 'cargo ship'];
        } elseif (preg_match('/icumsa|sugar/', $hay)) {
            $candidates = ['white sugar', 'sugar sacks', 'sugar mill', 'grain warehouse'];
        } elseif (preg_match('/prawn|shrimp|seafood|fish/', $hay)) {
            $candidates = ['frozen shrimp', 'fresh prawns', 'seafood crate', 'fishing port'];
        } elseif (preg_match('/basmati|rice/', $hay)) {
            $candidates = ['basmati rice', 'rice sacks', 'white rice', 'grain silo'];
        } elseif (preg_match('/coffee|arabica|robusta/', $hay)) {
            $candidates = ['coffee beans', 'roasted coffee', 'coffee sack', 'espresso'];
        } elseif (preg_match('/olive\s?oil|evoo/', $hay)) {
            $candidates = ['olive oil', 'glass bottle', 'olives', 'oil mill'];
        } elseif (preg_match('/cement|clinker|portland/', $hay)) {
            $candidates = ['portland cement', 'cement bags', 'concrete plant', 'industrial warehouse'];
        } elseif (preg_match('/copper|metal|steel|alumin/', $hay)) {
            $candidates = ['copper wire', 'steel coils', 'metal ingots', 'scrap metal'];
        } elseif (preg_match('/coal|anthracite|petcoke/', $hay)) {
            $candidates = ['bulk coal', 'coal pile', 'cargo vessel', 'mining'];
        } else {
            $broad = th_media_broad_2word_query($raw);
            $catKw = th_media_category_keyword_query($raw, $category);
            $tokens = th_media_clean_core_tokens($raw);
            if ($broad !== '') $candidates[] = $broad;
            if (!empty($tokens[0])) $candidates[] = $tokens[0];
            if (!empty($tokens[1]) && !empty($tokens[2])) $candidates[] = $tokens[1] . ' ' . $tokens[2];
            $candidates[] = $catKw;
            $candidates[] = 'industrial warehouse';
            $candidates[] = 'cargo ship';
        }

        $out = [];
        $seen = [];
        foreach ($candidates as $c) {
            $c = trim(strtolower(preg_replace('/\s+/', ' ', $c)));
            if ($c === '' || isset($seen[$c])) continue;
            $seen[$c] = true;
            $out[] = $c;
            if (count($out) >= 4) break;
        }
        return $out;
    }
}

if (!function_exists('th_media_is_public_ip')) {
    function th_media_is_public_ip(string $ip): bool {
        return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
    }
}

if (!function_exists('th_media_validate_remote_url')) {
    function th_media_validate_remote_url(string $url): array {
        $url = trim($url);
        if ($url === '' || !filter_var($url, FILTER_VALIDATE_URL)) {
            return ['ok' => false, 'error' => 'Invalid URL format.'];
        }
        $parts = @parse_url($url);
        $scheme = strtolower((string)($parts['scheme'] ?? ''));
        $host = strtolower(trim((string)($parts['host'] ?? '')));
        if (!in_array($scheme, ['https', 'http'], true) || $host === '') {
            return ['ok' => false, 'error' => 'Only public http/https URLs are allowed.'];
        }
        if ($host === 'localhost' || preg_match('/\.(local|internal|localhost)$/', $host)) {
            return ['ok' => false, 'error' => 'Local/internal hostnames are blocked.'];
        }
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            if (!th_media_is_public_ip($host)) {
                return ['ok' => false, 'error' => 'Private/reserved IP addresses are blocked.'];
            }
            return ['ok' => true, 'url' => $url, 'host' => $host, 'ip' => $host];
        }
        $ips = [];
        $records = @dns_get_record($host, DNS_A | DNS_AAAA);
        if (is_array($records)) {
            foreach ($records as $rec) {
                if (!empty($rec['ip'])) $ips[] = (string)$rec['ip'];
                if (!empty($rec['ipv6'])) $ips[] = (string)$rec['ipv6'];
            }
        }
        if (empty($ips)) {
            $fallbackIp = @gethostbyname($host);
            if ($fallbackIp && $fallbackIp !== $host) {
                $ips[] = $fallbackIp;
            }
        }
        if (empty($ips)) {
            return ['ok' => false, 'error' => 'Could not resolve remote host.'];
        }
        foreach ($ips as $ip) {
            if (!th_media_is_public_ip($ip)) {
                return ['ok' => false, 'error' => 'Remote host resolves to a restricted address.'];
            }
        }
        return ['ok' => true, 'url' => $url, 'host' => $host, 'ip' => $ips[0]];
    }
}

if (!function_exists('th_media_safe_fetch_bytes')) {
    function th_media_safe_fetch_bytes(string $url, int $maxBytes = TH_MEDIA_MAX_BYTES, int $timeoutSec = 12, string $accept = '*/*'): array {
        $current = trim($url);
        $hops = 0;
        $allowCurlFollow = (ini_get('open_basedir') === '' || ini_get('open_basedir') === false);
        while ($hops <= 5) {
            $check = th_media_validate_remote_url($current);
            if (empty($check['ok'])) {
                return ['ok' => false, 'httpCode' => 0, 'body' => '', 'contentType' => '', 'error' => $check['error']];
            }
            if (!function_exists('curl_init')) {
                return ['ok' => false, 'httpCode' => 0, 'body' => '', 'contentType' => '', 'error' => 'cURL unavailable on server.'];
            }
            $ch = curl_init($current);
            $body = '';
            $overflow = false;
            $curlOpts = [
                CURLOPT_RETURNTRANSFER => false,
                CURLOPT_FOLLOWLOCATION => $allowCurlFollow,
                CURLOPT_MAXREDIRS => 4,
                CURLOPT_CONNECTTIMEOUT => 6,
                CURLOPT_TIMEOUT => $timeoutSec,
                CURLOPT_USERAGENT => TH_MEDIA_USER_AGENT,
                CURLOPT_HTTPHEADER => ['Accept: ' . $accept],
                CURLOPT_ENCODING => '',
                CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_HEADER => false,
                CURLOPT_WRITEFUNCTION => function ($chHandle, $chunk) use (&$body, &$overflow, $maxBytes) {
                    if (strlen($body) + strlen($chunk) > $maxBytes) {
                        $overflow = true;
                        return 0;
                    }
                    $body .= $chunk;
                    return strlen($chunk);
                },
            ];
            if (defined('CURLPROTO_HTTP') && defined('CURLPROTO_HTTPS')) {
                $curlOpts[CURLOPT_PROTOCOLS] = CURLPROTO_HTTP | CURLPROTO_HTTPS;
                $curlOpts[CURLOPT_REDIR_PROTOCOLS] = CURLPROTO_HTTP | CURLPROTO_HTTPS;
            }
            @curl_setopt_array($ch, $curlOpts);
            $ok = curl_exec($ch);
            $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $contentType = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
            $redirectUrl = (string)curl_getinfo($ch, CURLINFO_REDIRECT_URL);
            $err = curl_error($ch);
            curl_close($ch);

            if ($overflow) {
                return ['ok' => false, 'httpCode' => $httpCode, 'body' => '', 'contentType' => $contentType, 'error' => 'File exceeds maximum allowed size (10 MB).'];
            }
            if (in_array($httpCode, [301, 302, 303, 307, 308], true) && $redirectUrl !== '') {
                if (!preg_match('/^https?:\/\//i', $redirectUrl)) {
                    $p = @parse_url($current);
                    $origin = ($p['scheme'] ?? 'https') . '://' . ($p['host'] ?? '');
                    $redirectUrl = $origin . '/' . ltrim($redirectUrl, '/');
                }
                $current = $redirectUrl;
                $hops++;
                continue;
            }
            if (!$ok || $httpCode < 200 || $httpCode >= 300) {
                return [
                    'ok' => false,
                    'httpCode' => $httpCode,
                    'body' => '',
                    'contentType' => $contentType,
                    'error' => $err !== '' ? $err : ('Upstream HTTP ' . $httpCode),
                ];
            }
            return [
                'ok' => true,
                'httpCode' => $httpCode,
                'body' => $body,
                'contentType' => $contentType,
                'finalUrl' => $current,
                'error' => '',
            ];
        }
        return ['ok' => false, 'httpCode' => 0, 'body' => '', 'contentType' => '', 'error' => 'Too many redirects.'];
    }
}

if (!function_exists('th_media_is_suspicious_filename')) {
    function th_media_is_suspicious_filename(string $url): bool {
        $raw = strtolower(trim($url));
        if ($raw === '') return false;
        $base = strtolower(basename((string)parse_url($raw, PHP_URL_PATH)));
        $badPatterns = [
            'theguardian',
            'oil_oil_oil',
            'oil-oil-oil',
            'oil oil oil',
            'shutterstock',
            'istockphoto',
            'gettyimages',
            'watermark',
            'wordmark',
            'placeholder',
            'no-image',
            'no_image',
            'default-avatar',
            'favicon',
            'sprite',
            'coat_of_arms',
            'coat-of-arms',
            'flag_of_',
            'logo_',
            '_logo',
            '-logo.',
            'banner_ad',
        ];
        foreach ($badPatterns as $pat) {
            if (strpos($raw, $pat) !== false) return true;
        }
        // Suspicious bare numeric legacy filenames like 29.jpg, 1.png, 04.webp
        if (preg_match('/^\d{1,3}\.(jpe?g|png|webp|gif)$/i', $base)) {
            return true;
        }
        return false;
    }
}

if (!function_exists('th_media_resolve_local_path')) {
    function th_media_resolve_local_path(string $url): ?string {
        $u = trim($url);
        if ($u === '' || stripos($u, 'data:') === 0) return null;
        $path = $u;
        if (preg_match('/^https?:\/\//i', $u)) {
            $host = strtolower((string)parse_url($u, PHP_URL_HOST));
            if ($host !== '' && strpos($host, 'tradeheaven.net') === false) {
                return null;
            }
            $path = (string)parse_url($u, PHP_URL_PATH);
        }
        $path = strtok($path, '?#');
        $path = rawurldecode((string)$path);
        if ($path === '' || strpos($path, '..') !== false) return null;
        $full = __DIR__ . '/' . ltrim($path, '/');
        if (is_file($full) && is_readable($full)) {
            return $full;
        }
        return null;
    }
}

if (!function_exists('th_media_is_quarantined_hash')) {
    function th_media_is_quarantined_hash(?PDO $pdo, string $sha256, string $dhash = ''): bool {
        if (!$pdo) return false;
        try {
            $st = $pdo->prepare("SELECT id FROM media_assets WHERE sha256 = ? AND status = 'quarantined' LIMIT 1");
            $st->execute([$sha256]);
            if ($st->fetchColumn()) return true;
            if ($dhash !== '' && strlen($dhash) === 16) {
                $stQ = $pdo->query("SELECT dhash FROM media_assets WHERE status = 'quarantined' AND dhash <> '' LIMIT 500");
                if ($stQ) {
                    foreach ($stQ->fetchAll(PDO::FETCH_COLUMN) as $qd) {
                        if (th_media_hamming_distance($dhash, (string)$qd) <= 4) {
                            return true;
                        }
                    }
                }
            }
        } catch (Throwable $e) {}
        return false;
    }
}

if (!function_exists('th_media_process_and_store')) {
    function th_media_process_and_store(?PDO $pdo, string $rawBytes, array $meta = []): array {
        if ($rawBytes === '') {
            return ['ok' => false, 'error' => 'Empty image payload.'];
        }
        if (strlen($rawBytes) > TH_MEDIA_MAX_BYTES) {
            return ['ok' => false, 'error' => 'Image exceeds 10 MB maximum size.'];
        }
        $head = ltrim(substr($rawBytes, 0, 512));
        if (preg_match('/^(<\?php|<\?=|<svg|<!doctype\s+html|<html|<script)/i', $head)) {
            return ['ok' => false, 'error' => 'Unsafe file type rejected (SVG, HTML, and scripts are forbidden).'];
        }
        $mime = '';
        if (class_exists('finfo')) {
            $fi = new finfo(FILEINFO_MIME_TYPE);
            $mime = strtolower((string)$fi->buffer($rawBytes));
        } elseif (function_exists('getimagesizefromstring')) {
            $infoTmp = @getimagesizefromstring($rawBytes);
            $mime = strtolower((string)($infoTmp['mime'] ?? ''));
        }
        $allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!in_array($mime, $allowedMimes, true)) {
            return ['ok' => false, 'error' => 'Only JPEG, PNG, and WebP photographs are accepted (got: ' . ($mime ?: 'unknown') . ').'];
        }
        if (!function_exists('imagecreatefromstring')) {
            return ['ok' => false, 'error' => 'PHP GD image extension is required on this server.'];
        }
        $srcImg = @imagecreatefromstring($rawBytes);
        if (!$srcImg) {
            return ['ok' => false, 'error' => 'File could not be decoded as a valid image.'];
        }
        $origW = imagesx($srcImg);
        $origH = imagesy($srcImg);
        $allowSmall = !empty($meta['allowSmall']);
        $allowJunk = !empty($meta['allowJunk']);
        $minW = isset($meta['minWidth']) ? (int)$meta['minWidth'] : TH_MEDIA_MIN_WIDTH;
        $minH = isset($meta['minHeight']) ? (int)$meta['minHeight'] : TH_MEDIA_MIN_HEIGHT;
        if (!$allowSmall || !$allowJunk) {
            $pixelCheck = th_media_inspect_gd_pixels($srcImg, $origW, $origH, $minW, $minH);
            if (!empty($pixelCheck['flag'])) {
                $flag = $pixelCheck['flag'];
                if (($flag === 'tiny_low_res' && !$allowSmall) || ($flag !== 'tiny_low_res' && !$allowJunk)) {
                    @imagedestroy($srcImg);
                    return [
                        'ok' => false,
                        'junkFlag' => $flag,
                        'error' => $pixelCheck['reason'] ?: 'Image failed quality inspection.',
                    ];
                }
            }
        }
        // Compute perceptual dHash before resizing
        $dhash = th_media_compute_dhash($srcImg);

        // Resize proportionally so max side <= 1200px and re-encode (strips EXIF metadata)
        $targetW = $origW;
        $targetH = $origH;
        if ($origW > TH_MEDIA_MAX_DIM || $origH > TH_MEDIA_MAX_DIM) {
            if ($origW >= $origH) {
                $targetW = TH_MEDIA_MAX_DIM;
                $targetH = max(1, (int)round($origH * (TH_MEDIA_MAX_DIM / $origW)));
            } else {
                $targetH = TH_MEDIA_MAX_DIM;
                $targetW = max(1, (int)round($origW * (TH_MEDIA_MAX_DIM / $origH)));
            }
        }
        $dstImg = @imagecreatetruecolor($targetW, $targetH);
        if (!$dstImg) {
            @imagedestroy($srcImg);
            return ['ok' => false, 'error' => 'Failed to allocate GD canvas.'];
        }
        // Flatten transparency onto crisp white canvas for clean JPEG/WebP product cards
        $white = imagecolorallocate($dstImg, 255, 255, 255);
        imagefill($dstImg, 0, 0, $white);
        imagecopyresampled($dstImg, $srcImg, 0, 0, 0, 0, $targetW, $targetH, $origW, $origH);
        @imagedestroy($srcImg);

        $useWebp = function_exists('imagewebp');
        ob_start();
        if ($useWebp) {
            imagewebp($dstImg, null, TH_MEDIA_WEBP_QUALITY);
            $outMime = 'image/webp';
            $ext = 'webp';
        } else {
            imagejpeg($dstImg, null, 84);
            $outMime = 'image/jpeg';
            $ext = 'jpg';
        }
        $encoded = ob_get_clean();
        @imagedestroy($dstImg);

        if (!$encoded || strlen($encoded) < 256) {
            return ['ok' => false, 'error' => 'Failed to encode processed image.'];
        }
        $sha256 = hash('sha256', $encoded);

        if (empty($meta['ignoreQuarantine']) && th_media_is_quarantined_hash($pdo, $sha256, $dhash)) {
            return ['ok' => false, 'error' => 'This image matches a quarantined/blocked asset and cannot be re-imported.', 'quarantined' => true];
        }

        if (!th_media_ensure_upload_dir()) {
            return ['ok' => false, 'error' => 'Upload directory /uploads/media/ is not writable.'];
        }
        $fileName = substr($sha256, 0, 16) . '.' . $ext;
        $fullPath = TH_MEDIA_UPLOAD_DIR . '/' . $fileName;
        $publicPath = TH_MEDIA_PUBLIC_PREFIX . $fileName;

        if (!is_file($fullPath)) {
            $written = @file_put_contents($fullPath, $encoded, LOCK_EX);
            if ($written === false) {
                return ['ok' => false, 'error' => 'Failed to write image file to disk.'];
            }
            @chmod($fullPath, 0644);
        }

        $commodityTag = th_media_normalize_tag((string)($meta['commodityTag'] ?? 'General B2B'));
        $source = preg_replace('/[^a-z0-9_]/', '', strtolower((string)($meta['source'] ?? 'upload')));
        if (!in_array($source, ['upload', 'vault', 'pixabay', 'wikimedia'], true)) {
            $source = 'upload';
        }
        $sourceUrl = substr(trim((string)($meta['sourceUrl'] ?? '')), 0, 1000);
        $licenseNote = substr(trim((string)($meta['licenseNote'] ?? '')), 0, 500);
        $author = substr(trim((string)($meta['author'] ?? '')), 0, 160);
        $isLocked = !empty($meta['isLocked']) ? 1 : 0;
        $byteSize = strlen($encoded);
        $assetId = 0;

        if ($pdo) {
            try {
                th_media_ensure_schema($pdo);
                $stFind = $pdo->prepare('SELECT id, file_path, status FROM media_assets WHERE sha256 = ? LIMIT 1');
                $stFind->execute([$sha256]);
                $existing = $stFind->fetch(PDO::FETCH_ASSOC);
                if ($existing) {
                    $assetId = (int)$existing['id'];
                    if (empty($meta['ignoreQuarantine']) && ($existing['status'] ?? '') === 'quarantined') {
                        return ['ok' => false, 'error' => 'This image is quarantined and cannot be assigned.', 'quarantined' => true];
                    }
                    $stUpd = $pdo->prepare('UPDATE media_assets SET width = ?, height = ?, mime = ?, byte_size = ?, dhash = IF(dhash = "", ?, dhash), author = IF(author = "", ?, author), is_locked = GREATEST(is_locked, ?) WHERE id = ?');
                    $stUpd->execute([$targetW, $targetH, $outMime, $byteSize, $dhash, $author, $isLocked, $assetId]);
                } else {
                    $stIns = $pdo->prepare("INSERT INTO media_assets (file_path, sha256, dhash, width, height, mime, byte_size, commodity_tag, source, source_url, license_note, author, status, is_locked) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?)");
                    $stIns->execute([$publicPath, $sha256, $dhash, $targetW, $targetH, $outMime, $byteSize, $commodityTag, $source, $sourceUrl, $licenseNote, $author, $isLocked]);
                    $assetId = (int)$pdo->lastInsertId();
                }
            } catch (Throwable $e) {}
        }

        return [
            'ok' => true,
            'assetId' => $assetId,
            'filePath' => $publicPath,
            'sha256' => $sha256,
            'dhash' => $dhash,
            'width' => $targetW,
            'height' => $targetH,
            'mime' => $outMime,
            'byteSize' => $byteSize,
            'commodityTag' => $commodityTag,
            'source' => $source,
            'licenseNote' => $licenseNote,
            'author' => $author,
        ];
    }
}

if (!function_exists('th_media_get_assigned_and_quarantined_hashes')) {
    function th_media_get_assigned_and_quarantined_hashes(?PDO $pdo): array {
        $sha = [];
        $dhashes = [];
        $urls = [];
        if (!$pdo) return ['sha' => [], 'dhashes' => [], 'urls' => []];
        try {
            $stQ = $pdo->query("SELECT sha256, dhash, source_url FROM media_assets WHERE status = 'quarantined' LIMIT 2000");
            if ($stQ) {
                foreach ($stQ->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    if (!empty($r['sha256'])) $sha[strtolower((string)$r['sha256'])] = true;
                    if (!empty($r['dhash'])) $dhashes[] = strtolower((string)$r['dhash']);
                    if (!empty($r['source_url'])) $urls[strtolower((string)$r['source_url'])] = true;
                }
            }
            $stU = $pdo->query("SELECT DISTINCT m.sha256, m.dhash, m.source_url FROM media_usage_map u INNER JOIN media_assets m ON m.id = u.asset_id LIMIT 5000");
            if ($stU) {
                foreach ($stU->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    if (!empty($r['sha256'])) $sha[strtolower((string)$r['sha256'])] = true;
                    if (!empty($r['source_url'])) $urls[strtolower((string)$r['source_url'])] = true;
                }
            }
        } catch (Throwable $e) {}
        return ['sha' => $sha, 'dhashes' => $dhashes, 'urls' => $urls];
    }
}

if (!function_exists('th_media_fetch_wikimedia_for_query')) {
    function th_media_fetch_wikimedia_for_query(string $q, int $page, int $perPage, array &$errors): array {
        $q = trim($q);
        if ($q === '') return [];
        $offset = ($page - 1) * $perPage;
        $wmUrl = 'https://commons.wikimedia.org/w/api.php?action=query&format=json'
            . '&generator=search&gsrnamespace=6'
            . '&gsrsearch=' . rawurlencode($q . ' filetype:bitmap')
            . '&gsrlimit=' . min(30, max(24, $perPage))
            . '&gsroffset=' . $offset
            . '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1000';
        $wmRes = th_media_safe_fetch_bytes($wmUrl, 3145728, 12, 'application/json');
        if (empty($wmRes['ok'])) {
            $errors[] = 'Wikimedia Commons: ' . ($wmRes['error'] ?: 'unavailable');
            return [];
        }
        $json = json_decode($wmRes['body'], true);
        $rawPages = $json['query']['pages'] ?? [];
        if (!is_array($rawPages) || empty($rawPages)) return [];

        // Sort pages deterministically by search index
        $pages = array_values($rawPages);
        usort($pages, function ($a, $b) {
            return (int)($a['index'] ?? 9999) <=> (int)($b['index'] ?? 9999);
        });

        $out = [];
        foreach ($pages as $pg) {
            $ii = $pg['imageinfo'][0] ?? null;
            if (!is_array($ii)) continue;
            $mime = strtolower((string)($ii['mime'] ?? ''));
            if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) continue;
            $w = (int)($ii['width'] ?? 0);
            $h = (int)($ii['height'] ?? 0);
            if ($w < 400 || $h < 260) continue;
            $ar = $w / $h;
            if ($ar < 0.5 || $ar > 2.2) continue;
            $title = (string)($pg['title'] ?? '');
            $cleanTitle = preg_replace('/^File:/i', '', $title);
            if (preg_match('/\b(logo|wordmark|coat of arms|flag of|map of|diagram|chart|infographic|icon|signature|stamp|seal|emblem|banner|screenshot|theguardian)\b/i', $cleanTitle)) {
                continue;
            }
            $dlUrl = (string)($ii['url'] ?? '');
            $thumbUrl = (string)($ii['thumburl'] ?? $dlUrl);
            if ($dlUrl === '' || preg_match('/\.(svg|pdf|gif|tif|tiff)$/i', parse_url($dlUrl, PHP_URL_PATH) ?: '')) {
                continue;
            }
            $extMeta = $ii['extmetadata'] ?? [];
            $author = strip_tags((string)($extMeta['Artist']['value'] ?? 'Wikimedia Commons'));
            $author = trim(preg_replace('/\s+/', ' ', $author));
            $license = strip_tags((string)($extMeta['LicenseShortName']['value'] ?? 'CC / Public Domain'));
            $license = trim(preg_replace('/\s+/', ' ', $license));
            $out[] = [
                'id' => 'wm_' . ($pg['pageid'] ?? md5($dlUrl)),
                'provider' => 'wikimedia',
                'title' => substr(str_replace('_', ' ', preg_replace('/\.[a-z0-9]+$/i', '', $cleanTitle)), 0, 120),
                'thumbUrl' => $thumbUrl,
                'downloadUrl' => $dlUrl,
                'pageUrl' => (string)($ii['descriptionurl'] ?? ''),
                'width' => $w,
                'height' => $h,
                'author' => substr($author, 0, 100),
                'licenseNote' => substr("{$license} — {$author}", 0, 200),
            ];
        }
        return $out;
    }
}

if (!function_exists('th_media_search_external')) {
    function th_media_search_external(?PDO $pdo, array $params): array {
        th_media_ensure_schema($pdo);
        $query = trim((string)($params['query'] ?? ''));
        $query = substr($query, 0, 160);
        $category = trim((string)($params['category'] ?? ''));
        $suggestedQueries = th_media_suggested_queries($query, $category);

        if ($query === '') {
            return [
                'success' => false,
                'status' => 'empty',
                'message' => 'Enter a search keyword (e.g. diesel fuel, basmati rice, medical syringe).',
                'results' => [],
                'providers' => [],
                'effective_query' => '',
                'fallback_step' => 0,
                'suggested_queries' => $suggestedQueries,
                'page' => 1,
                'hasMore' => false,
            ];
        }
        $page = max(1, min(20, intval($params['page'] ?? 1)));
        $perPage = max(6, min(24, intval($params['perPage'] ?? 16)));
        $bypassCache = !empty($params['bypassCache']) || !empty($params['bypass_cache']);
        $excludeAssigned = !isset($params['excludeAssigned']) || !empty($params['excludeAssigned']);
        $providerReq = strtolower(trim((string)($params['provider'] ?? 'auto')));

        $pixabayKey = th_media_get_optional_pixabay_key();
        $cacheKey = hash('sha256', "v3|{$providerReq}|" . ($pixabayKey !== '' ? 'pb' : 'wm') . '|' . strtolower($query) . '|' . strtolower($category) . "|p{$page}|n{$perPage}");

        $cachedRows = null;
        $providersUsed = [];
        $effectiveQuery = $query;
        $fallbackStep = 0;
        $errors = [];

        if (!$bypassCache && $pdo) {
            try {
                $stC = $pdo->prepare('SELECT provider, response_json FROM media_search_cache WHERE cache_key = ? AND expires_at > NOW() LIMIT 1');
                $stC->execute([$cacheKey]);
                $cRow = $stC->fetch(PDO::FETCH_ASSOC);
                if ($cRow && !empty($cRow['response_json'])) {
                    $decoded = json_decode((string)$cRow['response_json'], true);
                    if (is_array($decoded) && isset($decoded['results'])) {
                        $cachedRows = $decoded['results'];
                        $providersUsed = $decoded['providers'] ?? explode(',', (string)$cRow['provider']);
                        $effectiveQuery = (string)($decoded['effective_query'] ?? $query);
                        $fallbackStep = (int)($decoded['fallback_step'] ?? 0);
                    }
                }
            } catch (Throwable $e) {}
        }

        if ($cachedRows === null) {
            $collected = [];
            $seenDl = [];
            $appendUnique = function (array $batch) use (&$collected, &$seenDl): void {
                foreach ($batch as $item) {
                    $dl = strtolower(trim((string)($item['downloadUrl'] ?? '')));
                    if ($dl === '' || isset($seenDl[$dl])) continue;
                    $seenDl[$dl] = true;
                    $collected[] = $item;
                }
            };

            // Provider A: Optional Pixabay API (silent env read, never required)
            if ($pixabayKey !== '' && ($providerReq === 'auto' || $providerReq === 'pixabay')) {
                $pbQuery = th_media_clean_core_query($query) ?: $query;
                $pbUrl = 'https://pixabay.com/api/?key=' . rawurlencode($pixabayKey)
                    . '&q=' . rawurlencode($pbQuery)
                    . '&image_type=photo&safesearch=true&per_page=' . $perPage
                    . '&page=' . $page . '&min_width=600';
                $pbRes = th_media_safe_fetch_bytes($pbUrl, 2097152, 10, 'application/json');
                if (!empty($pbRes['ok'])) {
                    $json = json_decode($pbRes['body'], true);
                    if (is_array($json) && !empty($json['hits']) && is_array($json['hits'])) {
                        $providersUsed[] = 'pixabay';
                        $pbBatch = [];
                        foreach ($json['hits'] as $hit) {
                            $w = (int)($hit['imageWidth'] ?? $hit['webformatWidth'] ?? 0);
                            $h = (int)($hit['imageHeight'] ?? $hit['webformatHeight'] ?? 0);
                            if ($w < TH_MEDIA_MIN_WIDTH || $h < TH_MEDIA_MIN_HEIGHT) continue;
                            $ar = $w / $h;
                            if ($ar < 0.55 || $ar > 2.1) continue;
                            $largeUrl = (string)($hit['largeImageURL'] ?? $hit['webformatURL'] ?? '');
                            $thumbUrl = (string)($hit['webformatURL'] ?? $hit['previewURL'] ?? $largeUrl);
                            if ($largeUrl === '') continue;
                            $author = trim((string)($hit['user'] ?? 'Pixabay contributor'));
                            $pbBatch[] = [
                                'id' => 'pb_' . ($hit['id'] ?? md5($largeUrl)),
                                'provider' => 'pixabay',
                                'title' => trim((string)($hit['tags'] ?? $query)),
                                'thumbUrl' => $thumbUrl,
                                'downloadUrl' => $largeUrl,
                                'pageUrl' => (string)($hit['pageURL'] ?? ''),
                                'width' => $w,
                                'height' => $h,
                                'author' => $author,
                                'licenseNote' => 'Pixabay License — ' . $author,
                            ];
                        }
                        $appendUnique($pbBatch);
                        if (!empty($pbBatch)) {
                            $effectiveQuery = $pbQuery;
                        }
                    }
                } else {
                    $errors[] = 'Pixabay: ' . ($pbRes['error'] ?: 'unavailable');
                }
            }

            // Provider B: Wikimedia Commons API with 3-step auto-fallback cascade whenever < 4 usable photos return
            if ($providerReq === 'auto' || $providerReq === 'wikimedia' || ($providerReq === 'pixabay' && count($collected) < 4)) {
                $cleanCore = th_media_clean_core_query($query);
                $broad2 = th_media_broad_2word_query($query);
                $catKw = th_media_category_keyword_query($query, $category);

                $attempts = [
                    [0, $query],
                    [1, $cleanCore],
                    [2, $broad2],
                    [3, $catKw],
                ];
                $triedQueries = [];
                foreach ($attempts as [$step, $qCandidate]) {
                    $qNorm = strtolower(trim($qCandidate));
                    if ($qNorm === '' || isset($triedQueries[$qNorm])) continue;
                    $triedQueries[$qNorm] = true;

                    $wmBatch = th_media_fetch_wikimedia_for_query($qCandidate, $page, $perPage, $errors);
                    if (!empty($wmBatch)) {
                        if (!in_array('wikimedia', $providersUsed, true)) {
                            $providersUsed[] = 'wikimedia';
                        }
                        $beforeCnt = count($collected);
                        $appendUnique($wmBatch);
                        if ($beforeCnt < 4 && count($collected) > $beforeCnt) {
                            $effectiveQuery = $qCandidate;
                            $fallbackStep = $step;
                        }
                    }
                    if (count($collected) >= 4) {
                        break;
                    }
                }
            }

            $cachedRows = $collected;
            if ($pdo && !empty($collected)) {
                try {
                    $exp = date('Y-m-d H:i:s', time() + TH_MEDIA_CACHE_TTL_SEC);
                    $payloadJson = json_encode([
                        'results' => $collected,
                        'providers' => array_values(array_unique($providersUsed)),
                        'effective_query' => $effectiveQuery,
                        'fallback_step' => $fallbackStep,
                    ], JSON_UNESCAPED_SLASHES);
                    $stSave = $pdo->prepare('INSERT INTO media_search_cache (cache_key, provider, response_json, expires_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE provider = VALUES(provider), response_json = VALUES(response_json), expires_at = VALUES(expires_at)');
                    $stSave->execute([$cacheKey, implode(',', array_unique($providersUsed)), $payloadJson, $exp]);
                } catch (Throwable $e) {}
            }
        }

        // Strict filtering: never return quarantined URLs or already-assigned URLs
        $exclude = th_media_get_assigned_and_quarantined_hashes($pdo);
        $final = [];
        $seenUrls = [];
        foreach (($cachedRows ?? []) as $item) {
            $dl = strtolower(trim((string)($item['downloadUrl'] ?? '')));
            if ($dl === '' || isset($seenUrls[$dl])) continue;
            $seenUrls[$dl] = true;
            if ($excludeAssigned && isset($exclude['urls'][$dl])) continue;
            $final[] = $item;
        }

        $status = 'ok';
        $message = '';
        if (empty($final)) {
            if (!empty($errors) && empty($providersUsed)) {
                $status = 'provider_error';
                $message = 'External photo search failed: ' . implode(' | ', $errors) . '. Switch to Commodity Media Vault or Direct Upload.';
            } else {
                $status = 'empty';
                $message = 'No matching high-resolution photographs found for "' . $query . '". Click a suggested chip below, Commodity Media Vault, or Direct Upload.';
            }
        }

        return [
            'success' => $status !== 'provider_error',
            'status' => $status,
            'message' => $message,
            'results' => array_slice($final, 0, $perPage),
            'totalFound' => count($final),
            'providers' => array_values(array_unique($providersUsed)),
            'pixabayEnabled' => $pixabayKey !== '',
            'effective_query' => $effectiveQuery,
            'fallback_step' => $fallbackStep,
            'suggested_queries' => $suggestedQueries,
            'page' => $page,
            'hasMore' => count($final) >= max(4, (int)floor($perPage * 0.6)),
            'cached' => !$bypassCache && empty($errors) && !empty($final),
            'errors' => $errors,
        ];
    }
}

if (!function_exists('th_media_load_active_rows')) {
    function th_media_load_active_rows(?PDO $pdo): array {
        $rows = [];
        if (!$pdo) return $rows;

        $prodTables = th_media_product_tables($pdo);
        $loadedProd = [];
        foreach ($prodTables as $tbl) {
            $hasStatus = th_media_column_exists($pdo, $tbl, 'status');
            $hasCat = th_media_column_exists($pdo, $tbl, 'category');
            $hasLocked = th_media_column_exists($pdo, $tbl, 'image_locked');
            $hasAssetId = th_media_column_exists($pdo, $tbl, 'image_asset_id');
            $hasImgUpd = th_media_column_exists($pdo, $tbl, 'image_updated_at');
            $hasImages = th_media_column_exists($pdo, $tbl, 'images');
            $hasName = th_media_column_exists($pdo, $tbl, 'name');
            $titleCol = th_media_column_exists($pdo, $tbl, 'title') ? 'title' : ($hasName ? 'name' : 'id');
            $where = $hasStatus ? "WHERE UPPER(COALESCE(status, 'ACTIVE')) NOT IN ('DELETED','ARCHIVED','TRASH','INACTIVE','REMOVED')" : '';
            $sql = "SELECT id, `{$titleCol}` AS title"
                . ($hasCat ? ", COALESCE(category, 'General') AS category" : ", 'General' AS category")
                . ", COALESCE(image_url, '') AS image_url"
                . ($hasImages ? ", COALESCE(images, '') AS images" : ", '' AS images")
                . ($hasLocked ? ", COALESCE(image_locked, 0) AS image_locked" : ", 0 AS image_locked")
                . ($hasAssetId ? ", image_asset_id" : ", NULL AS image_asset_id")
                . ($hasImgUpd ? ", image_updated_at" : ", NULL AS image_updated_at")
                . " FROM `{$tbl}` {$where} ORDER BY id DESC";
            try {
                $st = $pdo->query($sql);
                if ($st) {
                    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                        $key = $tbl . ':' . (int)$r['id'];
                        if (isset($loadedProd[$key])) continue;
                        $loadedProd[$key] = true;
                        $img = trim((string)($r['image_url'] ?? ''));
                        if ($img === '' && !empty($r['images'])) {
                            $decoded = json_decode((string)$r['images'], true);
                            if (is_array($decoded) && !empty($decoded[0]) && is_string($decoded[0])) {
                                $img = trim($decoded[0]);
                            }
                        }
                        $rows[] = [
                            'entityType' => 'product',
                            'table' => $tbl,
                            'id' => (int)$r['id'],
                            'title' => (string)($r['title'] ?? ''),
                            'category' => (string)($r['category'] ?? 'General'),
                            'commodityTag' => th_media_normalize_tag((string)($r['category'] ?? ''), (string)($r['title'] ?? '')),
                            'imageUrl' => $img,
                            'imageLocked' => !empty($r['image_locked']),
                            'imageAssetId' => $r['image_asset_id'] ? (int)$r['image_asset_id'] : null,
                            'imageUpdatedAt' => $r['image_updated_at'] ? (string)$r['image_updated_at'] : null,
                        ];
                    }
                }
            } catch (Throwable $e) {}
        }

        if (th_media_table_exists($pdo, 'rfqs')) {
            $hasStatus = th_media_column_exists($pdo, 'rfqs', 'status');
            $hasLocked = th_media_column_exists($pdo, 'rfqs', 'image_locked');
            $hasAssetId = th_media_column_exists($pdo, 'rfqs', 'image_asset_id');
            $hasImgUpd = th_media_column_exists($pdo, 'rfqs', 'image_updated_at');
            $where = $hasStatus ? "WHERE UPPER(COALESCE(status, 'ACTIVE')) NOT IN ('DELETED','ARCHIVED','TRASH','INACTIVE','REMOVED')" : '';
            $sql = "SELECT id, COALESCE(title, '') AS title, COALESCE(category, 'General') AS category, COALESCE(image_url, '') AS image_url, COALESCE(images, '') AS images"
                . ($hasLocked ? ", COALESCE(image_locked, 0) AS image_locked" : ", 0 AS image_locked")
                . ($hasAssetId ? ", image_asset_id" : ", NULL AS image_asset_id")
                . ($hasImgUpd ? ", image_updated_at" : ", NULL AS image_updated_at")
                . " FROM rfqs {$where} ORDER BY id DESC";
            try {
                $st = $pdo->query($sql);
                if ($st) {
                    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                        $img = trim((string)($r['image_url'] ?? ''));
                        if ($img === '' && !empty($r['images'])) {
                            $decoded = json_decode((string)$r['images'], true);
                            if (is_array($decoded) && !empty($decoded[0]) && is_string($decoded[0])) {
                                $img = trim($decoded[0]);
                            }
                        }
                        $rows[] = [
                            'entityType' => 'rfq',
                            'table' => 'rfqs',
                            'id' => (int)$r['id'],
                            'title' => (string)($r['title'] ?? ''),
                            'category' => (string)($r['category'] ?? 'General'),
                            'commodityTag' => th_media_normalize_tag((string)($r['category'] ?? ''), (string)($r['title'] ?? '')),
                            'imageUrl' => $img,
                            'imageLocked' => !empty($r['image_locked']),
                            'imageAssetId' => $r['image_asset_id'] ? (int)$r['image_asset_id'] : null,
                            'imageUpdatedAt' => $r['image_updated_at'] ? (string)$r['image_updated_at'] : null,
                        ];
                    }
                }
            } catch (Throwable $e) {}
        }

        return $rows;
    }
}

if (!function_exists('th_media_count_orphaned_disk_files')) {
    function th_media_count_orphaned_disk_files(array $activeRows): array {
        $referenced = [];
        foreach ($activeRows as $r) {
            $u = strtolower(trim((string)($r['imageUrl'] ?? '')));
            if ($u !== '') {
                $p = (string)parse_url($u, PHP_URL_PATH);
                if ($p !== '') $referenced[basename($p)] = true;
            }
        }
        $orphans = 0;
        $totalDisk = 0;
        if (is_dir(TH_MEDIA_UPLOAD_DIR)) {
            $files = @scandir(TH_MEDIA_UPLOAD_DIR);
            if (is_array($files)) {
                foreach ($files as $f) {
                    if ($f === '.' || $f === '..' || $f[0] === '.') continue;
                    if (!preg_match('/\.(webp|jpe?g|png)$/i', $f)) continue;
                    $totalDisk++;
                    if (!isset($referenced[strtolower($f)])) {
                        $orphans++;
                    }
                }
            }
        }
        return ['orphanedDiskFiles' => $orphans, 'totalMediaDiskFiles' => $totalDisk];
    }
}

if (!function_exists('th_media_catalog_snapshot')) {
    function th_media_catalog_snapshot(?PDO $pdo): array {
        th_media_ensure_schema($pdo);
        $rows = th_media_load_active_rows($pdo);
        $productCount = 0;
        $rfqCount = 0;
        $lockedCount = 0;
        $changedLiveCount = 0;
        $categories = [];
        foreach ($rows as $r) {
            if ($r['entityType'] === 'product') $productCount++;
            else $rfqCount++;
            if (!empty($r['imageLocked'])) $lockedCount++;
            if (!empty($r['imageUpdatedAt'])) $changedLiveCount++;
            $c = trim((string)($r['category'] ?? ''));
            if ($c !== '') $categories[strtolower($c)] = true;
        }
        if ($pdo && th_media_table_exists($pdo, 'categories')) {
            try {
                $catDbCount = (int)$pdo->query('SELECT COUNT(*) FROM categories')->fetchColumn();
                $categoryCount = $catDbCount > 0 ? $catDbCount : count($categories);
            } catch (Throwable $e) {
                $categoryCount = count($categories);
            }
        } else {
            $categoryCount = count($categories);
        }

        $disk = th_media_count_orphaned_disk_files($rows);
        $vaultCount = 0;
        $quarantinedCount = 0;
        if ($pdo) {
            try {
                $vaultCount = (int)$pdo->query("SELECT COUNT(*) FROM media_assets WHERE status = 'approved'")->fetchColumn();
                $quarantinedCount = (int)$pdo->query("SELECT COUNT(*) FROM media_assets WHERE status = 'quarantined'")->fetchColumn();
            } catch (Throwable $e) {}
        }

        return [
            'success' => true,
            'sourceOfTruth' => 'mysql',
            'productCount' => $productCount,
            'rfqCount' => $rfqCount,
            'totalCount' => $productCount + $rfqCount,
            'categoryCount' => $categoryCount,
            'lockedCount' => $lockedCount,
            'changedLiveCount' => $changedLiveCount,
            'vaultCount' => $vaultCount,
            'quarantinedCount' => $quarantinedCount,
            'orphanedDiskFiles' => $disk['orphanedDiskFiles'],
            'totalMediaDiskFiles' => $disk['totalMediaDiskFiles'],
            'pixabayEnabled' => th_media_get_optional_pixabay_key() !== '',
            'primaryProductTable' => th_media_primary_product_table($pdo),
            'commodityTags' => th_media_commodity_tags(),
            'timestamp' => time(),
        ];
    }
}

if (!function_exists('th_media_fingerprint_row_image')) {
    function th_media_fingerprint_row_image(?PDO $pdo, array $row, array &$assetCache, array &$fileCache): array {
        $url = trim((string)($row['imageUrl'] ?? ''));
        $normPath = strtolower((string)strtok(parse_url($url, PHP_URL_PATH) ?: $url, '?#'));
        $out = [
            'url' => $url,
            'normPath' => $normPath,
            'isLocal' => false,
            'existsOnDisk' => false,
            'byteSize' => 0,
            'width' => 0,
            'height' => 0,
            'sha256' => '',
            'dhash' => '',
            'suspicious' => th_media_is_suspicious_filename($url),
            'assetStatus' => '',
            'pixelFlag' => '',
            'pixelReason' => '',
        ];

        $assetId = $row['imageAssetId'] ?? null;
        if ($assetId && isset($assetCache[$assetId])) {
            $a = $assetCache[$assetId];
            $out['sha256'] = (string)($a['sha256'] ?? '');
            $out['dhash'] = (string)($a['dhash'] ?? '');
            $out['width'] = (int)($a['width'] ?? 0);
            $out['height'] = (int)($a['height'] ?? 0);
            $out['byteSize'] = (int)($a['byte_size'] ?? 0);
            $out['assetStatus'] = (string)($a['status'] ?? '');
        }

        $localPath = th_media_resolve_local_path($url);
        if ($localPath !== null) {
            $out['isLocal'] = true;
            $out['existsOnDisk'] = true;
            if (isset($fileCache[$localPath])) {
                $fc = $fileCache[$localPath];
                $out['byteSize'] = $fc['byteSize'];
                $out['width'] = $fc['width'];
                $out['height'] = $fc['height'];
                if ($out['sha256'] === '') $out['sha256'] = $fc['sha256'];
                if ($out['dhash'] === '') $out['dhash'] = $fc['dhash'];
                $out['pixelFlag'] = $fc['pixelFlag'] ?? '';
                $out['pixelReason'] = $fc['pixelReason'] ?? '';
            } else {
                $sz = (int)@filesize($localPath);
                $sha = $sz > 0 ? (string)@hash_file('sha256', $localPath) : '';
                $w = 0;
                $h = 0;
                $dh = '';
                $pFlag = '';
                $pReason = '';
                if ($sz > 0) {
                    $info = @getimagesize($localPath);
                    if (is_array($info)) {
                        $w = (int)($info[0] ?? 0);
                        $h = (int)($info[1] ?? 0);
                    }
                    if (function_exists('imagecreatefromstring') && $sz <= 6291456) {
                        $bytes = @file_get_contents($localPath);
                        if ($bytes !== false && $bytes !== '') {
                            $im = @imagecreatefromstring($bytes);
                            if ($im) {
                                $dh = th_media_compute_dhash($im);
                                $px = th_media_inspect_gd_pixels($im, $w ?: imagesx($im), $h ?: imagesy($im));
                                $pFlag = (string)($px['flag'] ?? '');
                                $pReason = (string)($px['reason'] ?? '');
                                @imagedestroy($im);
                            }
                        }
                    }
                }
                $fileCache[$localPath] = [
                    'byteSize' => $sz,
                    'width' => $w,
                    'height' => $h,
                    'sha256' => $sha,
                    'dhash' => $dh,
                    'pixelFlag' => $pFlag,
                    'pixelReason' => $pReason,
                ];
                $out['byteSize'] = $sz;
                $out['width'] = $w;
                $out['height'] = $h;
                if ($out['sha256'] === '') $out['sha256'] = $sha;
                if ($out['dhash'] === '') $out['dhash'] = $dh;
                $out['pixelFlag'] = $pFlag;
                $out['pixelReason'] = $pReason;
            }
        } elseif ($url !== '' && !preg_match('/^https?:\/\//i', $url)) {
            $out['isLocal'] = true;
            $out['existsOnDisk'] = false;
        }
        return $out;
    }
}

if (!function_exists('th_media_load_asset_cache')) {
    function th_media_load_asset_cache(?PDO $pdo): array {
        $map = [];
        if (!$pdo) return $map;
        try {
            $st = $pdo->query('SELECT id, sha256, dhash, width, height, byte_size, status FROM media_assets LIMIT 5000');
            if ($st) {
                foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $a) {
                    $map[(int)$a['id']] = $a;
                }
            }
        } catch (Throwable $e) {}
        return $map;
    }
}

if (!function_exists('th_media_scan_duplicates')) {
    function th_media_scan_duplicates(?PDO $pdo): array {
        th_media_ensure_schema($pdo);
        $rows = th_media_load_active_rows($pdo);
        $assetCache = th_media_load_asset_cache($pdo);
        $fileCache = [];

        $enriched = [];
        foreach ($rows as $idx => $r) {
            $fp = th_media_fingerprint_row_image($pdo, $r, $assetCache, $fileCache);
            $r['fp'] = $fp;
            $enriched[$idx] = $r;
        }

        // Union-Find clustering by normalized path, sha256, OR dHash Hamming <= 6
        $n = count($enriched);
        $parent = range(0, max(0, $n - 1));
        $find = function ($x) use (&$parent) {
            while ($parent[$x] !== $x) {
                $parent[$x] = $parent[$parent[$x]];
                $x = $parent[$x];
            }
            return $x;
        };
        $union = function ($a, $b) use (&$parent, $find) {
            $ra = $find($a);
            $rb = $find($b);
            if ($ra !== $rb) $parent[$rb] = $ra;
        };

        $byPath = [];
        $bySha = [];
        $dhashItems = [];
        for ($i = 0; $i < $n; $i++) {
            $fp = $enriched[$i]['fp'];
            if ($fp['url'] === '') continue;
            if ($fp['normPath'] !== '' && $fp['normPath'] !== '/') {
                if (isset($byPath[$fp['normPath']])) {
                    $union($i, $byPath[$fp['normPath']]);
                } else {
                    $byPath[$fp['normPath']] = $i;
                }
            }
            if ($fp['sha256'] !== '') {
                if (isset($bySha[$fp['sha256']])) {
                    $union($i, $bySha[$fp['sha256']]);
                } else {
                    $bySha[$fp['sha256']] = $i;
                }
            }
            if ($fp['dhash'] !== '' && strlen($fp['dhash']) === 16) {
                $dhashItems[] = [$i, $fp['dhash']];
            }
        }

        // Near-duplicate perceptual dHash comparison (cap pairwise cost to stay fast on shared hosting)
        $dhCount = count($dhashItems);
        if ($dhCount > 1) {
            // Compare unique dHash buckets for speed
            $uniqueDh = [];
            foreach ($dhashItems as [$idx, $dh]) {
                $uniqueDh[$dh][] = $idx;
            }
            $keys = array_keys($uniqueDh);
            $uk = count($keys);
            for ($a = 0; $a < $uk; $a++) {
                $groupA = $uniqueDh[$keys[$a]];
                for ($k = 1; $k < count($groupA); $k++) {
                    $union($groupA[0], $groupA[$k]);
                }
                if ($uk <= 450) {
                    for ($b = $a + 1; $b < $uk; $b++) {
                        if (th_media_hamming_distance($keys[$a], $keys[$b]) <= TH_MEDIA_DHASH_DUP_THRESHOLD) {
                            $union($groupA[0], $uniqueDh[$keys[$b]][0]);
                        }
                    }
                }
            }
        }

        $groups = [];
        for ($i = 0; $i < $n; $i++) {
            if ($enriched[$i]['fp']['url'] === '') continue;
            $root = $find($i);
            $groups[$root][] = $enriched[$i];
        }

        $clusters = [];
        $duplicateRowCount = 0;
        $exactCount = 0;
        $nearCount = 0;
        foreach ($groups as $items) {
            if (count($items) < 2) continue;
            $uniqueShas = [];
            $uniquePaths = [];
            foreach ($items as $it) {
                if ($it['fp']['sha256'] !== '') $uniqueShas[$it['fp']['sha256']] = true;
                if ($it['fp']['normPath'] !== '') $uniquePaths[$it['fp']['normPath']] = true;
            }
            $matchType = (count($uniquePaths) <= 1 || count($uniqueShas) <= 1) ? 'exact_duplicate' : 'near_duplicate_dhash';
            if ($matchType === 'exact_duplicate') $exactCount++;
            else $nearCount++;
            $duplicateRowCount += count($items);
            $first = $items[0];
            $clusters[] = [
                'clusterId' => substr(md5($first['fp']['sha256'] ?: $first['fp']['normPath'] ?: $first['fp']['url']), 0, 12),
                'matchType' => $matchType,
                'count' => count($items),
                'thumbnailUrl' => $first['imageUrl'],
                'sha256' => $first['fp']['sha256'],
                'dhash' => $first['fp']['dhash'],
                'items' => array_map(function ($it) {
                    return [
                        'entityType' => $it['entityType'],
                        'table' => $it['table'],
                        'id' => $it['id'],
                        'title' => $it['title'],
                        'category' => $it['category'],
                        'commodityTag' => $it['commodityTag'],
                        'imageUrl' => $it['imageUrl'],
                        'imageLocked' => $it['imageLocked'],
                    ];
                }, $items),
            ];
        }

        usort($clusters, function ($a, $b) {
            return $b['count'] <=> $a['count'];
        });

        return [
            'success' => true,
            'clusterCount' => count($clusters),
            'duplicateRowCount' => $duplicateRowCount,
            'exactClusters' => $exactCount,
            'nearDuplicateClusters' => $nearCount,
            'clusters' => $clusters,
            'threshold' => TH_MEDIA_DHASH_DUP_THRESHOLD,
        ];
    }
}

if (!function_exists('th_media_health_audit')) {
    function th_media_health_audit(?PDO $pdo, bool $checkRemoteHead = false): array {
        th_media_ensure_schema($pdo);
        $rows = th_media_load_active_rows($pdo);
        $assetCache = th_media_load_asset_cache($pdo);
        $fileCache = [];

        $dupScan = th_media_scan_duplicates($pdo);
        $dupMemberMap = [];
        foreach ($dupScan['clusters'] as $cl) {
            foreach ($cl['items'] as $it) {
                $dupMemberMap[$it['entityType'] . ':' . $it['id']] = $cl['matchType'];
            }
        }

        $counts = [
            'healthy' => 0,
            'missing_file' => 0,
            'broken_remote' => 0,
            'tiny_low_res' => 0,
            'blank_solid' => 0,
            'logo_text' => 0,
            'suspicious_graphic' => 0,
            'exact_duplicate' => 0,
            'near_duplicate_dhash' => 0,
            'quarantined' => 0,
            'needsFix' => 0,
            'duplicateRows' => $dupScan['duplicateRowCount'],
            'locked' => 0,
            'changedLive' => 0,
        ];

        $remoteChecked = 0;
        $audited = [];
        foreach ($rows as $r) {
            $fp = th_media_fingerprint_row_image($pdo, $r, $assetCache, $fileCache);
            $key = $r['entityType'] . ':' . $r['id'];
            $status = 'healthy';
            $reason = '';

            if ($r['imageLocked']) $counts['locked']++;
            if ($r['imageUpdatedAt']) $counts['changedLive']++;

            if ($fp['assetStatus'] === 'quarantined') {
                $status = 'quarantined';
                $reason = 'Assigned asset is quarantined';
            } elseif ($fp['url'] === '') {
                $status = 'missing_file';
                $reason = 'No image assigned';
            } elseif ($fp['isLocal'] && !$fp['existsOnDisk']) {
                $status = 'missing_file';
                $reason = 'Local file missing on disk (404)';
            } elseif ($fp['isLocal'] && $fp['byteSize'] <= 0) {
                $status = 'missing_file';
                $reason = 'Local file is 0 bytes';
            } elseif (!empty($fp['pixelFlag']) && in_array($fp['pixelFlag'], ['blank_solid', 'logo_text', 'tiny_low_res', 'missing_file'], true)) {
                $status = $fp['pixelFlag'];
                $reason = $fp['pixelReason'] ?: 'Failed local pixel check';
            } elseif ($fp['suspicious']) {
                $status = 'suspicious_graphic';
                $reason = 'Legacy suspicious/non-photo filename flagged';
            } elseif ($fp['width'] > 0 && ($fp['width'] < TH_MEDIA_MIN_WIDTH || $fp['height'] < TH_MEDIA_MIN_HEIGHT || ($fp['height'] > 0 && (($fp['width'] / $fp['height']) < 0.55 || ($fp['width'] / $fp['height']) > 2.1)))) {
                $status = 'tiny_low_res';
                $reason = "Low resolution or extreme crop ({$fp['width']}x{$fp['height']}px)";
            } elseif ($checkRemoteHead && !$fp['isLocal'] && preg_match('/^https?:\/\//i', $fp['url']) && $remoteChecked < 30) {
                $remoteChecked++;
                $checkUrl = th_media_validate_remote_url($fp['url']);
                if (empty($checkUrl['ok'])) {
                    $status = 'broken_remote';
                    $reason = 'Blocked or invalid remote URL';
                } elseif (function_exists('curl_init')) {
                    $ch = curl_init($fp['url']);
                    curl_setopt_array($ch, [
                        CURLOPT_NOBODY => true,
                        CURLOPT_FOLLOWLOCATION => false,
                        CURLOPT_TIMEOUT => 4,
                        CURLOPT_CONNECTTIMEOUT => 3,
                        CURLOPT_USERAGENT => TH_MEDIA_USER_AGENT,
                        CURLOPT_SSL_VERIFYPEER => true,
                    ]);
                    @curl_exec($ch);
                    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                    curl_close($ch);
                    if ($code < 200 || $code >= 400) {
                        $status = 'broken_remote';
                        $reason = "Remote URL returned HTTP {$code}";
                    }
                }
            }

            if ($status === 'healthy' && isset($dupMemberMap[$key])) {
                $status = $dupMemberMap[$key];
                $reason = $status === 'exact_duplicate' ? 'Exact duplicate image across cards' : 'Near-duplicate image (dHash match)';
            }

            if (isset($counts[$status])) $counts[$status]++;
            if ($status !== 'healthy') $counts['needsFix']++;

            $audited[] = [
                'entityType' => $r['entityType'],
                'table' => $r['table'],
                'id' => $r['id'],
                'title' => $r['title'],
                'category' => $r['category'],
                'commodityTag' => $r['commodityTag'],
                'imageUrl' => $r['imageUrl'],
                'imageLocked' => $r['imageLocked'],
                'imageAssetId' => $r['imageAssetId'],
                'imageUpdatedAt' => $r['imageUpdatedAt'],
                'health' => $status,
                'reason' => $reason,
                'width' => $fp['width'],
                'height' => $fp['height'],
                'byteSize' => $fp['byteSize'],
                'sha256' => $fp['sha256'],
                'dhash' => $fp['dhash'],
            ];
        }

        $disk = th_media_count_orphaned_disk_files($rows);
        return [
            'success' => true,
            'sourceOfTruth' => 'mysql',
            'totalRows' => count($rows),
            'counts' => $counts,
            'orphanedDiskFiles' => $disk['orphanedDiskFiles'],
            'duplicateClusters' => $dupScan['clusters'],
            'rows' => $audited,
            'timestamp' => time(),
        ];
    }
}

if (!function_exists('th_media_assign_image')) {
    function th_media_assign_image(?PDO $pdo, array $params): array {
        if (!$pdo) {
            return ['ok' => false, 'httpStatus' => 503, 'error' => 'Database unavailable.'];
        }
        th_media_ensure_schema($pdo);

        $entityType = strtolower(trim((string)($params['entityType'] ?? 'product')));
        $entityId = intval($params['entityId'] ?? 0);
        if ($entityId <= 0 || !in_array($entityType, ['product', 'rfq'], true)) {
            return ['ok' => false, 'httpStatus' => 400, 'error' => 'Invalid entityType or entityId.'];
        }

        $targetTable = $entityType === 'rfq' ? 'rfqs' : trim((string)($params['table'] ?? th_media_primary_product_table($pdo)));
        if (!in_array($targetTable, ['listings', 'products', 'rfqs'], true) || !th_media_table_exists($pdo, $targetTable)) {
            return ['ok' => false, 'httpStatus' => 404, 'error' => 'Target table does not exist.'];
        }

        $forceUnlock = !empty($params['forceUnlock']);
        $lockOnSave = !isset($params['lock']) || !empty($params['lock']);
        $commodityTag = th_media_normalize_tag((string)($params['commodityTag'] ?? 'General B2B'));

        // Check lock state before doing network work
        if (th_media_column_exists($pdo, $targetTable, 'image_locked')) {
            $stLock = $pdo->prepare("SELECT image_locked FROM `{$targetTable}` WHERE id = ? LIMIT 1");
            $stLock->execute([$entityId]);
            $curLock = $stLock->fetchColumn();
            if ($curLock === false) {
                return ['ok' => false, 'httpStatus' => 404, 'error' => 'Record not found.'];
            }
            if ((int)$curLock === 1 && !$forceUnlock) {
                return ['ok' => false, 'httpStatus' => 409, 'locked' => true, 'error' => 'This image is locked. Click "Unlock & Replace" to override it.'];
            }
        }

        // Resolve/store asset bytes locally so zero hotlinks are ever stored
        $assetId = intval($params['assetId'] ?? 0);
        $publicPath = '';
        $sha256 = '';
        $dhash = '';
        $sourceUrl = trim((string)($params['sourceUrl'] ?? $params['remoteUrl'] ?? ''));
        $licenseNote = trim((string)($params['licenseNote'] ?? ''));
        $author = trim((string)($params['author'] ?? ''));
        $source = trim((string)($params['source'] ?? 'upload'));

        if ($assetId > 0) {
            $stA = $pdo->prepare('SELECT id, file_path, sha256, dhash, status FROM media_assets WHERE id = ? LIMIT 1');
            $stA->execute([$assetId]);
            $asset = $stA->fetch(PDO::FETCH_ASSOC);
            if (!$asset) {
                return ['ok' => false, 'httpStatus' => 404, 'error' => 'Media asset not found.'];
            }
            if (($asset['status'] ?? '') === 'quarantined') {
                return ['ok' => false, 'httpStatus' => 409, 'error' => 'Cannot assign a quarantined image asset.'];
            }
            $publicPath = (string)$asset['file_path'];
            $sha256 = (string)$asset['sha256'];
            $dhash = (string)$asset['dhash'];
        } elseif ($sourceUrl !== '' && preg_match('/^https?:\/\//i', $sourceUrl)) {
            $dl = th_media_safe_fetch_bytes($sourceUrl, TH_MEDIA_MAX_BYTES, 15, 'image/*');
            if (empty($dl['ok'])) {
                return ['ok' => false, 'httpStatus' => 400, 'error' => 'Failed to download remote photo: ' . ($dl['error'] ?: 'HTTP error')];
            }
            $cleanSource = in_array($source, ['pixabay', 'wikimedia', 'vault', 'upload'], true) ? $source : 'upload';
            $stored = th_media_process_and_store($pdo, $dl['body'], [
                'commodityTag' => $commodityTag,
                'source' => $cleanSource,
                'sourceUrl' => $sourceUrl,
                'licenseNote' => $licenseNote,
                'author' => $author,
                'isLocked' => $lockOnSave,
                'minWidth' => in_array($cleanSource, ['wikimedia', 'pixabay'], true) ? 400 : TH_MEDIA_MIN_WIDTH,
                'minHeight' => in_array($cleanSource, ['wikimedia', 'pixabay'], true) ? 260 : TH_MEDIA_MIN_HEIGHT,
            ]);
            if (empty($stored['ok'])) {
                return ['ok' => false, 'httpStatus' => 400, 'error' => $stored['error'] ?? 'Could not process image.'];
            }
            $assetId = (int)$stored['assetId'];
            $publicPath = (string)$stored['filePath'];
            $sha256 = (string)$stored['sha256'];
            $dhash = (string)$stored['dhash'];
        } else {
            return ['ok' => false, 'httpStatus' => 400, 'error' => 'Provide an assetId or public image URL.'];
        }

        // Atomic MySQL transaction
        try {
            $pdo->beginTransaction();
            $imagesJson = json_encode([$publicPath], JSON_UNESCAPED_SLASHES);
            $sets = ['image_url = ?'];
            $vals = [$publicPath];
            if (th_media_column_exists($pdo, $targetTable, 'images')) {
                $sets[] = 'images = ?';
                $vals[] = $imagesJson;
            }
            if (th_media_column_exists($pdo, $targetTable, 'image_asset_id') && $assetId > 0) {
                $sets[] = 'image_asset_id = ?';
                $vals[] = $assetId;
            }
            if (th_media_column_exists($pdo, $targetTable, 'image_locked')) {
                $sets[] = 'image_locked = ?';
                $vals[] = $lockOnSave ? 1 : 0;
            }
            if (th_media_column_exists($pdo, $targetTable, 'image_updated_at')) {
                $sets[] = 'image_updated_at = NOW()';
            }
            $vals[] = $entityId;
            $stUpd = $pdo->prepare("UPDATE `{$targetTable}` SET " . implode(', ', $sets) . ' WHERE id = ?');
            $stUpd->execute($vals);

            if ($assetId > 0) {
                $stMap = $pdo->prepare('INSERT INTO media_usage_map (entity_type, entity_id, asset_id) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE asset_id = VALUES(asset_id), updated_at = NOW()');
                $stMap->execute([$entityType, $entityId, $assetId]);
            }
            $stOv = $pdo->prepare('INSERT INTO media_overrides (entity_type, entity_id, image_url, sha256, dhash, image_locked, updated_at) VALUES (?, ?, ?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), sha256 = VALUES(sha256), dhash = VALUES(dhash), image_locked = VALUES(image_locked), updated_at = NOW()');
            $stOv->execute([$entityType, (string)$entityId, $publicPath, $sha256, $dhash, $lockOnSave ? 1 : 0]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            return ['ok' => false, 'httpStatus' => 500, 'error' => 'Database transaction failed while saving image.'];
        }

        // Mirror immediately into universal JSON stores & bust public image cache so incognito reflects the change instantly
        try {
            $uploadsDirSync = __DIR__ . '/assets/uploads';
            if (!is_dir($uploadsDirSync) && is_dir(__DIR__ . '/public/assets/uploads')) {
                $uploadsDirSync = __DIR__ . '/public/assets/uploads';
            }
            if (function_exists('th_load_merged_image_state') && function_exists('th_save_image_state_atomic')) {
                $syncState = th_load_merged_image_state($uploadsDirSync);
                $nowMsSync = (int)round(microtime(true) * 1000);
                $nowIsoSync = gmdate('Y-m-d\TH:i:s\Z');
                $keysToSync = [(string)$entityId];
                if ($entityType === 'product' && ctype_digit((string)$entityId)) {
                    $keysToSync[] = 'prod-db-' . $entityId;
                } elseif ($entityType === 'rfq' && ctype_digit((string)$entityId)) {
                    $keysToSync[] = 'rfq-' . $entityId;
                }
                foreach ($keysToSync as $syncKey) {
                    $syncState['overrides'][$syncKey] = [
                        'primary' => $publicPath,
                        'gallery' => [$publicPath],
                        'format' => strtoupper(pathinfo(parse_url($publicPath, PHP_URL_PATH) ?: $publicPath, PATHINFO_EXTENSION) ?: 'WEBP'),
                        'updatedAt' => $nowIsoSync,
                        'imageUpdatedAt' => $nowMsSync,
                        'updatedBy' => 'admin-manual',
                        'locked' => $lockOnSave,
                        'serverVerified' => true,
                        'verifiedAt' => $nowIsoSync,
                    ];
                }
                th_save_image_state_atomic($uploadsDirSync, $syncState);
            } elseif (function_exists('th_invalidate_public_image_cache')) {
                th_invalidate_public_image_cache($uploadsDirSync);
            }
        } catch (Throwable $syncErr) {
            // Non-fatal: MySQL media_overrides already committed and get_product_images merges from it
        }

        return [
            'ok' => true,
            'entityType' => $entityType,
            'table' => $targetTable,
            'entityId' => $entityId,
            'assetId' => $assetId,
            'filePath' => $publicPath,
            'sha256' => $sha256,
            'dhash' => $dhash,
            'imageLocked' => $lockOnSave,
            'updatedAt' => date('Y-m-d H:i:s'),
        ];
    }
}

if (!function_exists('th_media_vault_list')) {
    function th_media_vault_list(?PDO $pdo, array $params = []): array {
        th_media_ensure_schema($pdo);
        $tag = trim((string)($params['commodityTag'] ?? ''));
        $status = trim((string)($params['status'] ?? 'approved'));
        if (!in_array($status, ['approved', 'quarantined', 'rejected', 'all'], true)) {
            $status = 'approved';
        }
        $assets = [];
        $tagCounts = [];
        if ($pdo) {
            try {
                $stCnt = $pdo->query("SELECT commodity_tag, COUNT(*) AS cnt FROM media_assets WHERE status = 'approved' GROUP BY commodity_tag");
                if ($stCnt) {
                    foreach ($stCnt->fetchAll(PDO::FETCH_ASSOC) as $c) {
                        $tagCounts[(string)$c['commodity_tag']] = (int)$c['cnt'];
                    }
                }
                $where = [];
                $binds = [];
                if ($status !== 'all') {
                    $where[] = 'm.status = ?';
                    $binds[] = $status;
                }
                if ($tag !== '' && strtolower($tag) !== 'all') {
                    $where[] = 'm.commodity_tag = ?';
                    $binds[] = $tag;
                }
                $whereSql = !empty($where) ? ('WHERE ' . implode(' AND ', $where)) : '';
                $sql = "SELECT m.id, m.file_path, m.sha256, m.dhash, m.width, m.height, m.mime, m.byte_size, m.commodity_tag, m.source, m.source_url, m.license_note, m.status, m.is_locked, m.created_at,
                    (SELECT COUNT(*) FROM media_usage_map u WHERE u.asset_id = m.id) AS usage_count
                    FROM media_assets m {$whereSql} ORDER BY m.id DESC LIMIT 300";
                $st = $pdo->prepare($sql);
                $st->execute($binds);
                $assets = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
            } catch (Throwable $e) {}
        }
        return [
            'success' => true,
            'tags' => th_media_commodity_tags(),
            'tagCounts' => $tagCounts,
            'assets' => $assets,
        ];
    }
}

if (!function_exists('th_media_pick_distinct_vault_asset')) {
    function th_media_pick_distinct_vault_asset(?PDO $pdo, string $commodityTag, array &$usedAssetIds, array &$usedDhashes): ?array {
        if (!$pdo) return null;
        $tag = th_media_normalize_tag($commodityTag);
        // Round-robin by lowest active usage_count first so neighbouring cards never repeat the same photo
        $queries = [
            ["SELECT m.id, m.file_path, m.sha256, m.dhash, (SELECT COUNT(*) FROM media_usage_map u WHERE u.asset_id = m.id) AS uc FROM media_assets m WHERE m.status = 'approved' AND m.commodity_tag = ? ORDER BY uc ASC, m.id ASC LIMIT 250", [$tag]],
            ["SELECT m.id, m.file_path, m.sha256, m.dhash, (SELECT COUNT(*) FROM media_usage_map u WHERE u.asset_id = m.id) AS uc FROM media_assets m WHERE m.status = 'approved' AND m.commodity_tag = 'General B2B' ORDER BY uc ASC, m.id ASC LIMIT 250", []],
            ["SELECT m.id, m.file_path, m.sha256, m.dhash, (SELECT COUNT(*) FROM media_usage_map u WHERE u.asset_id = m.id) AS uc FROM media_assets m WHERE m.status = 'approved' ORDER BY uc ASC, m.id ASC LIMIT 250", []],
        ];
        foreach ($queries as [$sql, $binds]) {
            try {
                $st = $pdo->prepare($sql);
                $st->execute($binds);
                foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $a) {
                    $aid = (int)$a['id'];
                    if (isset($usedAssetIds[$aid])) continue;
                    $dh = (string)($a['dhash'] ?? '');
                    $nearUsed = false;
                    if ($dh !== '') {
                        foreach ($usedDhashes as $udh) {
                            if (th_media_hamming_distance($dh, $udh) <= TH_MEDIA_DHASH_DUP_THRESHOLD) {
                                $nearUsed = true;
                                break;
                            }
                        }
                    }
                    if ($nearUsed) continue;
                    $usedAssetIds[$aid] = true;
                    if ($dh !== '') $usedDhashes[] = $dh;
                    return $a;
                }
            } catch (Throwable $e) {}
        }
        return null;
    }
}

if (!function_exists('th_media_deduplicate_cluster')) {
    function th_media_deduplicate_cluster(?PDO $pdo, array $items, bool $forceUnlock = false): array {
        if (!$pdo || count($items) < 2) {
            return ['ok' => false, 'error' => 'Provide a duplicate cluster with at least 2 items.'];
        }
        th_media_ensure_schema($pdo);

        // Keep locked items first (or first item in cluster) on the shared photo
        $usedAssetIds = [];
        $usedDhashes = [];
        try {
            $stUsed = $pdo->query('SELECT m.id, m.dhash FROM media_usage_map u INNER JOIN media_assets m ON m.id = u.asset_id LIMIT 5000');
            if ($stUsed) {
                foreach ($stUsed->fetchAll(PDO::FETCH_ASSOC) as $u) {
                    $usedAssetIds[(int)$u['id']] = true;
                    if (!empty($u['dhash'])) $usedDhashes[] = (string)$u['dhash'];
                }
            }
        } catch (Throwable $e) {}

        $kept = null;
        foreach ($items as $it) {
            if (!empty($it['imageLocked'])) {
                $kept = $it;
                break;
            }
        }
        if ($kept === null) {
            $kept = $items[0];
        }

        $replaced = 0;
        $skippedLocked = 0;
        $noVaultLeft = 0;
        $changes = [];
        foreach ($items as $it) {
            if ($it['entityType'] === $kept['entityType'] && (int)$it['id'] === (int)$kept['id']) {
                continue;
            }
            if (!empty($it['imageLocked']) && !$forceUnlock) {
                $skippedLocked++;
                continue;
            }
            $tag = th_media_normalize_tag((string)($it['category'] ?? ''), (string)($it['title'] ?? ''));
            $alt = th_media_pick_distinct_vault_asset($pdo, $tag, $usedAssetIds, $usedDhashes);
            if (!$alt) {
                $noVaultLeft++;
                continue;
            }
            $assign = th_media_assign_image($pdo, [
                'entityType' => (string)$it['entityType'],
                'table' => (string)($it['table'] ?? ''),
                'entityId' => (int)$it['id'],
                'assetId' => (int)$alt['id'],
                'commodityTag' => $tag,
                'forceUnlock' => $forceUnlock,
                'lock' => false,
            ]);
            if (!empty($assign['ok'])) {
                $replaced++;
                $changes[] = $assign;
            }
        }

        return [
            'ok' => true,
            'kept' => $kept,
            'replaced' => $replaced,
            'skippedLocked' => $skippedLocked,
            'noVaultLeft' => $noVaultLeft,
            'changes' => $changes,
            'message' => $replaced > 0
                ? "Replaced {$replaced} duplicate card(s) with distinct Commodity Vault photos."
                : ($noVaultLeft > 0 ? 'Not enough unused approved photos in the matching Commodity Vault. Upload more Vault photos first.' : 'No unlocked duplicate cards needed replacement.'),
        ];
    }
}

if (!function_exists('th_media_quarantine_asset')) {
    function th_media_quarantine_asset(?PDO $pdo, array $params): array {
        if (!$pdo) {
            return ['ok' => false, 'error' => 'Database unavailable.'];
        }
        th_media_ensure_schema($pdo);

        $assetId = intval($params['assetId'] ?? 0);
        $url = trim((string)($params['url'] ?? ''));
        $sha256 = strtolower(trim((string)($params['sha256'] ?? '')));
        $dhash = strtolower(trim((string)($params['dhash'] ?? '')));
        $reason = substr(trim((string)($params['reason'] ?? 'Quarantined by Admin')), 0, 250);

        if ($assetId <= 0 && $sha256 === '' && $url === '') {
            return ['ok' => false, 'error' => 'Provide assetId, sha256, or url to quarantine.'];
        }

        if ($assetId > 0) {
            $st = $pdo->prepare('SELECT * FROM media_assets WHERE id = ? LIMIT 1');
            $st->execute([$assetId]);
            $asset = $st->fetch(PDO::FETCH_ASSOC);
            if ($asset) {
                $sha256 = (string)$asset['sha256'];
                $dhash = (string)$asset['dhash'];
                $url = $url !== '' ? $url : (string)$asset['file_path'];
                $pdo->prepare("UPDATE media_assets SET status = 'quarantined', license_note = CONCAT(COALESCE(license_note, ''), ' | QUARANTINED: ', ?) WHERE id = ?")
                    ->execute([$reason, $assetId]);
            }
        } else {
            if ($sha256 === '' && $url !== '') {
                $local = th_media_resolve_local_path($url);
                if ($local) {
                    $sha256 = (string)@hash_file('sha256', $local);
                    $bytes = @file_get_contents($local);
                    if ($bytes && function_exists('imagecreatefromstring')) {
                        $im = @imagecreatefromstring($bytes);
                        if ($im) {
                            $dhash = th_media_compute_dhash($im);
                            @imagedestroy($im);
                        }
                    }
                } else {
                    $sha256 = hash('sha256', strtolower($url));
                }
            }
            $stFind = $pdo->prepare('SELECT id FROM media_assets WHERE sha256 = ? LIMIT 1');
            $stFind->execute([$sha256]);
            $foundId = (int)$stFind->fetchColumn();
            if ($foundId > 0) {
                $assetId = $foundId;
                $pdo->prepare("UPDATE media_assets SET status = 'quarantined', dhash = IF(dhash='', ?, dhash) WHERE id = ?")
                    ->execute([$dhash, $assetId]);
            } else {
                $stIns = $pdo->prepare("INSERT INTO media_assets (file_path, sha256, dhash, commodity_tag, source, source_url, license_note, status, is_locked) VALUES (?, ?, ?, 'General B2B', 'upload', ?, ?, 'quarantined', 1)");
                $stIns->execute([substr($url, 0, 255), $sha256, $dhash, substr($url, 0, 1000), 'QUARANTINED: ' . $reason]);
                $assetId = (int)$pdo->lastInsertId();
            }
        }

        // Replace unlocked cards referencing this quarantined asset/url with matching Vault photo or clear to branded fallback
        $rows = th_media_load_active_rows($pdo);
        $usedAssetIds = [];
        $usedDhashes = [];
        $normTarget = strtolower((string)strtok(parse_url($url, PHP_URL_PATH) ?: $url, '?#'));
        $replaced = 0;
        $cleared = 0;
        foreach ($rows as $r) {
            if (!empty($r['imageLocked'])) continue;
            $rowNorm = strtolower((string)strtok(parse_url($r['imageUrl'], PHP_URL_PATH) ?: $r['imageUrl'], '?#'));
            $matchesAsset = ($assetId > 0 && $r['imageAssetId'] === $assetId);
            $matchesUrl = ($normTarget !== '' && $rowNorm === $normTarget);
            if (!$matchesAsset && !$matchesUrl) continue;

            $alt = th_media_pick_distinct_vault_asset($pdo, $r['commodityTag'], $usedAssetIds, $usedDhashes);
            if ($alt) {
                $assign = th_media_assign_image($pdo, [
                    'entityType' => $r['entityType'],
                    'table' => $r['table'],
                    'entityId' => $r['id'],
                    'assetId' => (int)$alt['id'],
                    'commodityTag' => $r['commodityTag'],
                    'lock' => false,
                ]);
                if (!empty($assign['ok'])) $replaced++;
            } else {
                $tbl = $r['table'];
                if (in_array($tbl, ['listings', 'products', 'rfqs'], true)) {
                    $sets = ["image_url = ''"];
                    if (th_media_column_exists($pdo, $tbl, 'images')) $sets[] = "images = '[]'";
                    if (th_media_column_exists($pdo, $tbl, 'image_asset_id')) $sets[] = 'image_asset_id = NULL';
                    if (th_media_column_exists($pdo, $tbl, 'image_updated_at')) $sets[] = 'image_updated_at = NOW()';
                    $pdo->prepare("UPDATE `{$tbl}` SET " . implode(', ', $sets) . ' WHERE id = ?')->execute([$r['id']]);
                    try {
                        $pdo->prepare('DELETE FROM media_overrides WHERE entity_type = ? AND entity_id = ?')->execute([$r['entityType'], (string)$r['id']]);
                    } catch (Throwable $eOv) {}
                    $cleared++;
                }
            }
        }

        return [
            'ok' => true,
            'assetId' => $assetId,
            'sha256' => $sha256,
            'replacedWithVault' => $replaced,
            'clearedToFallback' => $cleared,
        ];
    }
}

if (!function_exists('th_media_vault_auto_assign')) {
    function th_media_vault_auto_assign(?PDO $pdo, array $params = []): array {
        if (!$pdo) return ['ok' => false, 'error' => 'Database unavailable.'];
        th_media_ensure_schema($pdo);
        $filterTag = trim((string)($params['commodityTag'] ?? ''));
        $audit = th_media_health_audit($pdo, false);
        $usedAssetIds = [];
        $usedDhashes = [];
        try {
            $stUsed = $pdo->query('SELECT m.id, m.dhash FROM media_usage_map u INNER JOIN media_assets m ON m.id = u.asset_id LIMIT 5000');
            if ($stUsed) {
                foreach ($stUsed->fetchAll(PDO::FETCH_ASSOC) as $u) {
                    $usedAssetIds[(int)$u['id']] = true;
                    if (!empty($u['dhash'])) $usedDhashes[] = (string)$u['dhash'];
                }
            }
        } catch (Throwable $e) {}

        $assigned = 0;
        $skippedLocked = 0;
        $outOfVault = 0;
        foreach ($audit['rows'] as $r) {
            if ($r['health'] === 'healthy') continue;
            if ($filterTag !== '' && strtolower($filterTag) !== 'all' && strtolower($r['commodityTag']) !== strtolower($filterTag)) continue;
            if (!empty($r['imageLocked'])) {
                $skippedLocked++;
                continue;
            }
            $alt = th_media_pick_distinct_vault_asset($pdo, $r['commodityTag'], $usedAssetIds, $usedDhashes);
            if (!$alt) {
                $outOfVault++;
                continue;
            }
            $res = th_media_assign_image($pdo, [
                'entityType' => $r['entityType'],
                'table' => $r['table'],
                'entityId' => $r['id'],
                'assetId' => (int)$alt['id'],
                'commodityTag' => $r['commodityTag'],
                'lock' => false,
            ]);
            if (!empty($res['ok'])) $assigned++;
        }

        return [
            'ok' => true,
            'assigned' => $assigned,
            'skippedLocked' => $skippedLocked,
            'outOfVault' => $outOfVault,
            'message' => "Assigned {$assigned} distinct approved Vault photos ({$skippedLocked} locked skipped, {$outOfVault} awaiting more Vault images).",
        ];
    }
}
