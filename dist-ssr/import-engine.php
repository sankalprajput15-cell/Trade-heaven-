<?php
// Trade Heaven — Server-Side Smart Importer & Direct Google Verification Engine
// Uses ONLY server-side GEMINI_API_KEY with hardcoded gemini-3.5-flash-lite.
// Zero third-party search providers or extra secret env vars.
// Uses only single-line comments to stay 100% safe for PHP 8.2 php -l.

if (PHP_SAPI !== 'cli' && isset($_SERVER['SCRIPT_FILENAME']) && realpath((string)$_SERVER['SCRIPT_FILENAME']) === realpath(__FILE__)) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['status' => 'error', 'message' => 'Direct access forbidden.']);
    exit;
}

if (!defined('TH_IMPORT_GEMINI_MODEL')) {
    define('TH_IMPORT_GEMINI_MODEL', 'gemini-3.5-flash-lite');
}
if (!defined('TH_IMPORT_DEFAULT_DAILY_CAP')) {
    define('TH_IMPORT_DEFAULT_DAILY_CAP', 100);
}
if (!defined('TH_IMPORT_MAX_ROWS_PER_PUBLISH')) {
    define('TH_IMPORT_MAX_ROWS_PER_PUBLISH', 10);
}
if (!defined('TH_IMPORT_MAX_IMAGE_BYTES')) {
    define('TH_IMPORT_MAX_IMAGE_BYTES', 512000);
}
if (!defined('TH_IMPORT_MAX_IMAGE_DIM')) {
    define('TH_IMPORT_MAX_IMAGE_DIM', 1600);
}

if (!function_exists('th_import_sectors')) {
    function th_import_sectors(): array {
        return [
            'Energy & Petroleum',
            'Solar & Renewable Energy',
            'Agriculture & Food',
            'Metals, Minerals & Metallurgy',
            'Chemicals, Plastics & Polymers',
            'Machinery & Industrial Equipment',
            'Electronics & Electrical',
            'Apparel, Textiles & Leather',
            'Construction & Building Materials',
            'Medical, Health & Beauty',
            'Packaging, Paper & Office',
            'Vehicles & Automotive',
            'Business Services & Logistics',
        ];
    }
}

if (!function_exists('th_import_env_value')) {
    function th_import_env_value(string $name): string {
        $val = getenv($name);
        if ($val !== false && trim((string)$val) !== '') {
            return trim((string)$val);
        }
        if (isset($_ENV[$name]) && trim((string)$_ENV[$name]) !== '') {
            return trim((string)$_ENV[$name]);
        }
        if (isset($_SERVER[$name]) && trim((string)$_SERVER[$name]) !== '') {
            return trim((string)$_SERVER[$name]);
        }
        return '';
    }
}

if (!function_exists('th_import_gemini_key')) {
    function th_import_gemini_key(): string {
        return th_import_env_value('GEMINI_API_KEY');
    }
}

if (!function_exists('th_import_slugify')) {
    function th_import_slugify(string $text): string {
        $s = strtolower(trim($text));
        $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
        $s = trim($s, '-');
        return substr($s !== '' ? $s : 'entry', 0, 110);
    }
}

if (!function_exists('th_import_load_social_helpers')) {
    function th_import_load_social_helpers(): bool {
        if (!function_exists('th_social_fetch_website') && is_file(__DIR__ . '/social-enrich.php')) {
            require_once __DIR__ . '/social-enrich.php';
        }
        return function_exists('th_social_fetch_website');
    }
}

if (!function_exists('th_import_normalize_sector')) {
    function th_import_normalize_sector(string $raw): string {
        $sectors = th_import_sectors();
        $clean = trim($raw);
        if ($clean === '') {
            return 'Business Services & Logistics';
        }
        $lower = strtolower($clean);
        foreach ($sectors as $sec) {
            if (strtolower($sec) === $lower) {
                return $sec;
            }
        }
        $map = [
            'Energy & Petroleum' => ['diesel', 'en590', 'fuel', 'petroleum', 'oil', 'gas', 'lng', 'lpg', 'jet a1', 'bitumen', 'crude', 'energy', 'lubricant', 'bunker', 'mazut', 'petrochemical'],
            'Solar & Renewable Energy' => ['solar', 'photovoltaic', 'pv ', 'inverter', 'wind turbine', 'renewable', 'battery storage', 'lithium'],
            'Agriculture & Food' => ['wheat', 'rice', 'sugar', 'grain', 'corn', 'soybean', 'coffee', 'cocoa', 'spice', 'sunflower', 'olive oil', 'food', 'fruit', 'vegetable', 'beef', 'poultry', 'dairy', 'agri', 'flour', 'pulse', 'nut', 'tea', 'fertilizer'],
            'Metals, Minerals & Metallurgy' => ['steel', 'iron', 'copper', 'aluminum', 'aluminium', 'gold', 'silver', 'zinc', 'nickel', 'coal', 'mineral', 'ore', 'metal', 'alloy', 'cathode', 'scrap', 'rebar', 'billet'],
            'Chemicals, Plastics & Polymers' => ['chemical', 'plastic', 'polymer', 'resin', 'pvc', 'hdpe', 'ldpe', 'pp ', 'pet ', 'acid', 'solvent', 'caustic', 'soda', 'methanol', 'ethanol', 'rubber', 'silicone', 'pigment', 'urea'],
            'Machinery & Industrial Equipment' => ['machine', 'machinery', 'pump', 'valve', 'compressor', 'generator', 'turbine', 'bearing', 'conveyor', 'forklift', 'crane', 'cnc', 'boiler', 'industrial', 'hardware', 'tool', 'equipment'],
            'Electronics & Electrical' => ['electronic', 'electrical', 'cable', 'wire', 'transformer', 'switchgear', 'led', 'sensor', 'pcb', 'circuit', 'motor', 'semiconductor', 'display', 'audio', 'telecom'],
            'Apparel, Textiles & Leather' => ['apparel', 'garment', 'textile', 'fabric', 'cotton', 'yarn', 'leather', 'belt', 'shoe', 'footwear', 'clothing', 'shirt', 'denim', 'jacket', 'bag', 'wool'],
            'Construction & Building Materials' => ['cement', 'clinker', 'concrete', 'brick', 'tile', 'marble', 'granite', 'timber', 'wood', 'plywood', 'glass', 'roofing', 'pipe', 'gypsum', 'construction', 'building', 'insulation', 'paint'],
            'Medical, Health & Beauty' => ['medical', 'pharma', 'surgical', 'glove', 'mask', 'hospital', 'health', 'beauty', 'cosmetic', 'skincare', 'hygiene', 'supplement', 'dental', 'diagnostic'],
            'Packaging, Paper & Office' => ['packaging', 'carton', 'box', 'paper', 'pulp', 'kraft', 'corrugated', 'bottle', 'jar', 'pallet', 'stretch film', 'label', 'stationery', 'office'],
            'Vehicles & Automotive' => ['auto', 'vehicle', 'truck', 'car', 'tire', 'tyre', 'tractor', 'trailer', 'spare part', 'engine', 'brake', 'ev ', 'motorcycle', 'fleet'],
            'Business Services & Logistics' => ['logistic', 'freight', 'shipping', 'forwarder', 'broker', 'consult', 'customs', 'warehouse', 'cargo', 'supply chain', 'service', 'trading', 'inspection'],
        ];
        foreach ($map as $sector => $keywords) {
            foreach ($keywords as $kw) {
                $kwClean = trim($kw);
                if (strlen($kwClean) <= 3) {
                    if (preg_match('/\b' . preg_quote($kwClean, '/') . '\b/i', $lower)) {
                        return $sector;
                    }
                } elseif (strpos($lower, $kw) !== false) {
                    return $sector;
                }
            }
        }
        return 'Business Services & Logistics';
    }
}

if (!function_exists('th_import_add_column_safe')) {
    function th_import_add_column_safe(PDO $pdo, string $table, string $column, string $definition): void {
        if (!preg_match('/^[a-zA-Z0-9_]+$/', $table) || !preg_match('/^[a-zA-Z0-9_]+$/', $column)) {
            return;
        }
        try {
            $pdo->query("SELECT `{$column}` FROM `{$table}` LIMIT 1");
            return;
        } catch (Throwable $e) {
            // Column missing or table absent
        }
        try {
            $pdo->exec("ALTER TABLE `{$table}` ADD COLUMN `{$column}` {$definition}");
        } catch (Throwable $e) {
            // Ignore when table does not exist or column already added concurrently
        }
    }
}

if (!function_exists('th_import_ensure_schema')) {
    function th_import_ensure_schema(?PDO $pdo): void {
        static $done = false;
        if ($done || !$pdo) {
            return;
        }
        $done = true;

        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS import_batches (
                id INT AUTO_INCREMENT PRIMARY KEY,
                admin_id VARCHAR(190) NOT NULL DEFAULT 'admin',
                source_type VARCHAR(60) NOT NULL DEFAULT 'file',
                source_label VARCHAR(255) NOT NULL DEFAULT 'Manual Import',
                total_rows INT NOT NULL DEFAULT 0,
                approved_rows INT NOT NULL DEFAULT 0,
                skipped_rows INT NOT NULL DEFAULT 0,
                google_checks_run INT NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

            $pdo->exec("CREATE TABLE IF NOT EXISTS import_staging_rows (
                id INT AUTO_INCREMENT PRIMARY KEY,
                batch_id INT NOT NULL,
                entity_type VARCHAR(30) NOT NULL DEFAULT 'supplier',
                payload_json LONGTEXT,
                raw_excerpt TEXT,
                contact_visibility VARCHAR(30) NOT NULL DEFAULT 'admin_only',
                verification_status VARCHAR(40) NOT NULL DEFAULT 'imported_unverified',
                duplicate_of_type VARCHAR(30) DEFAULT '',
                duplicate_of_id VARCHAR(120) DEFAULT '',
                warnings_json TEXT,
                compliance_flag VARCHAR(60) DEFAULT '',
                google_check_status VARCHAR(40) DEFAULT 'unchecked',
                google_checked_at DATETIME DEFAULT NULL,
                image_candidates_json LONGTEXT,
                selected_image_url TEXT,
                status VARCHAR(30) NOT NULL DEFAULT 'pending',
                published_entity_id VARCHAR(120) DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_import_staging_batch (batch_id),
                INDEX idx_import_staging_status (status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

            $pdo->exec("CREATE TABLE IF NOT EXISTS api_usage_counters (
                metric VARCHAR(80) NOT NULL,
                period_key VARCHAR(40) NOT NULL,
                count INT NOT NULL DEFAULT 0,
                PRIMARY KEY (metric, period_key)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {
            // Leave silent on restricted DB permissions
        }

        $optionalCols = [
            'import_batch_id' => 'INT DEFAULT NULL',
            'contact_visibility' => "VARCHAR(30) DEFAULT 'admin_only'",
            'verification_status' => "VARCHAR(40) DEFAULT 'imported_unverified'",
            'source_website_url' => "VARCHAR(500) DEFAULT ''",
            'source_notes' => 'TEXT',
        ];

        $candidateTables = ['users', 'listings', 'rfqs', 'suppliers', 'products'];
        foreach ($candidateTables as $tbl) {
            $exists = false;
            try {
                $st = $pdo->prepare('SHOW TABLES LIKE ?');
                $st->execute([$tbl]);
                $exists = (bool)$st->fetchColumn();
            } catch (Throwable $e) {
                $exists = false;
            }
            if (!$exists) {
                continue;
            }
            foreach ($optionalCols as $col => $def) {
                th_import_add_column_safe($pdo, $tbl, $col, $def);
            }
        }
    }
}

if (!function_exists('th_import_usage_summary')) {
    function th_import_usage_summary(?PDO $pdo): array {
        $today = gmdate('Y-m-d');
        $used = 0;
        $cap = TH_IMPORT_DEFAULT_DAILY_CAP;
        if ($pdo) {
            try {
                $st = $pdo->prepare('SELECT count FROM api_usage_counters WHERE metric = ? AND period_key = ? LIMIT 1');
                $st->execute(['google_grounding_daily', $today]);
                $val = $st->fetchColumn();
                if ($val !== false) {
                    $used = max(0, (int)$val);
                }
                $stCap = $pdo->prepare('SELECT count FROM api_usage_counters WHERE metric = ? AND period_key = ? LIMIT 1');
                $stCap->execute(['google_grounding_daily_cap', 'config']);
                $capVal = $stCap->fetchColumn();
                if ($capVal !== false && (int)$capVal >= 1) {
                    $cap = (int)$capVal;
                }
            } catch (Throwable $e) {
                // Use defaults
            }
        }
        return [
            'periodKey' => $today,
            'googleChecksUsedToday' => $used,
            'dailyCap' => $cap,
            'remainingToday' => max(0, $cap - $used),
            'model' => TH_IMPORT_GEMINI_MODEL,
            'geminiConfigured' => th_import_gemini_key() !== '',
        ];
    }
}

if (!function_exists('th_import_set_daily_cap')) {
    function th_import_set_daily_cap(?PDO $pdo, int $cap): array {
        $safeCap = max(1, min(5000, $cap));
        if ($pdo) {
            try {
                $st = $pdo->prepare('INSERT INTO api_usage_counters (metric, period_key, count) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE count = VALUES(count)');
                $st->execute(['google_grounding_daily_cap', 'config', $safeCap]);
            } catch (Throwable $e) {
                // Ignore if read-only
            }
        }
        return th_import_usage_summary($pdo);
    }
}

if (!function_exists('th_import_increment_grounding_usage')) {
    function th_import_increment_grounding_usage(?PDO $pdo, int $batchId = 0): void {
        if (!$pdo) {
            return;
        }
        $today = gmdate('Y-m-d');
        try {
            $st = $pdo->prepare('INSERT INTO api_usage_counters (metric, period_key, count) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE count = count + 1');
            $st->execute(['google_grounding_daily', $today]);
        } catch (Throwable $e) {
            // Ignore counter error
        }
        if ($batchId > 0) {
            try {
                $stB = $pdo->prepare('UPDATE import_batches SET google_checks_run = google_checks_run + 1 WHERE id = ?');
                $stB->execute([$batchId]);
            } catch (Throwable $e) {
                // Ignore batch counter error
            }
        }
    }
}

if (!function_exists('th_import_extract_sanctions_flag')) {
    function th_import_extract_sanctions_flag(array $row): string {
        $haystack = strtolower(implode(' ', [
            (string)($row['country'] ?? ''),
            (string)($row['city'] ?? ''),
            (string)($row['companyName'] ?? $row['company_name'] ?? ''),
            (string)($row['address'] ?? ''),
            (string)($row['description'] ?? ''),
            (string)($row['email'] ?? ''),
        ]));
        $restricted = [
            'north korea', 'dprk', 'pyongyang',
            'iran', 'tehran', 'bandar abbas',
            'syria', 'damascus',
            'cuba', 'havana',
            'crimea', 'donetsk', 'luhansk',
            'ofac', 'sdn list', 'sanctioned entity',
            'belarus', 'minsk',
            'myanmar military', 'venezuela pdvsa', 'rosneft', 'gazprombank',
        ];
        foreach ($restricted as $term) {
            if (strpos($haystack, $term) !== false) {
                return 'review_sanctions';
            }
        }
        return '';
    }
}

if (!function_exists('th_import_gemini_interact')) {
    function th_import_gemini_interact($input, array $options = []): array {
        $apiKey = th_import_gemini_key();
        if ($apiKey === '') {
            return [
                'ok' => false,
                'reason' => 'missing_api_key',
                'error' => 'GEMINI_API_KEY is not configured on the server.',
            ];
        }

        if (!function_exists('curl_init')) {
            return [
                'ok' => false,
                'reason' => 'curl_unavailable',
                'error' => 'Server cURL extension is unavailable.',
            ];
        }

        $allowedThinkingLevels = ['minimal', 'low', 'medium', 'high'];
        $thinkingLevel = strtolower(trim((string)($options['thinking_level'] ?? 'minimal')));
        if (!in_array($thinkingLevel, $allowedThinkingLevels, true)) {
            $thinkingLevel = 'minimal';
        }

        $payload = [
            'model' => TH_IMPORT_GEMINI_MODEL,
            'input' => $input,
            'store' => false,
            'generation_config' => [
                'thinking_level' => $thinkingLevel,
            ],
        ];

        if (!empty($options['system_instruction']) && is_string($options['system_instruction'])) {
            $payload['system_instruction'] = $options['system_instruction'];
        }
        if (!empty($options['response_format']) && is_array($options['response_format'])) {
            $payload['response_format'] = $options['response_format'];
        }
        if (!empty($options['tools']) && is_array($options['tools'])) {
            $payload['tools'] = $options['tools'];
        }

        $body = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($body === false) {
            return ['ok' => false, 'reason' => 'json_encode_error', 'error' => 'Failed to encode request payload.'];
        }

        $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/interactions');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 45,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $apiKey,
            ],
        ]);

        $raw = curl_exec($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($raw === false || $raw === '') {
            return [
                'ok' => false,
                'reason' => 'network_error',
                'error' => $curlErr !== '' ? $curlErr : 'Empty response from Gemini Interactions API.',
            ];
        }

        $decoded = json_decode($raw, true);
        if ($httpCode < 200 || $httpCode >= 300 || !is_array($decoded)) {
            $msg = is_array($decoded) ? (string)($decoded['error']['message'] ?? $decoded['message'] ?? '') : '';
            if ($msg === '') {
                $msg = 'HTTP ' . $httpCode . ' from Gemini Interactions API.';
            }
            return [
                'ok' => false,
                'reason' => $httpCode === 429 ? 'rate_limited' : 'api_error',
                'httpCode' => $httpCode,
                'error' => substr($msg, 0, 300),
            ];
        }

        // Read strictly from steps (never legacy outputs field)
        $textParts = [];
        $citations = [];
        $searchSuggestionsHtml = '';

        $steps = $decoded['steps'] ?? [];
        if (is_array($steps)) {
            foreach ($steps as $step) {
                if (!is_array($step)) {
                    continue;
                }
                $stepType = (string)($step['type'] ?? '');
                if ($stepType === 'google_search_result' || $stepType === 'tool_result') {
                    $results = $step['result'] ?? $step['results'] ?? [];
                    if (is_array($results)) {
                        foreach ($results as $r) {
                            if (!is_array($r)) {
                                continue;
                            }
                            if (!empty($r['url']) || !empty($r['title'])) {
                                $citations[] = [
                                    'title' => substr((string)($r['title'] ?? ''), 0, 180),
                                    'url' => (string)($r['url'] ?? ''),
                                    'snippet' => substr((string)($r['snippet'] ?? $r['rendered_content'] ?? ''), 0, 400),
                                ];
                            }
                            if (!empty($r['search_suggestions_html']) && $searchSuggestionsHtml === '') {
                                $searchSuggestionsHtml = (string)$r['search_suggestions_html'];
                            }
                        }
                    }
                    if (!empty($step['search_suggestions_html']) && $searchSuggestionsHtml === '') {
                        $searchSuggestionsHtml = (string)$step['search_suggestions_html'];
                    }
                }

                $content = $step['content'] ?? [];
                if (is_array($content) && ($stepType === 'model_output' || $stepType === '' || $stepType === 'message')) {
                    foreach ($content as $part) {
                        if (!is_array($part)) {
                            continue;
                        }
                        if (isset($part['text']) && is_string($part['text'])) {
                            $textParts[] = $part['text'];
                        }
                        if (!empty($part['annotations']) && is_array($part['annotations'])) {
                            foreach ($part['annotations'] as $ann) {
                                if (!is_array($ann)) {
                                    continue;
                                }
                                $annUrl = (string)($ann['source'] ?? $ann['url'] ?? '');
                                if ($annUrl !== '') {
                                    $citations[] = [
                                        'title' => substr((string)($ann['title'] ?? ''), 0, 180),
                                        'url' => $annUrl,
                                        'snippet' => substr((string)($ann['text'] ?? ''), 0, 300),
                                    ];
                                }
                            }
                        }
                        if (!empty($part['search_suggestions_html']) && $searchSuggestionsHtml === '') {
                            $searchSuggestionsHtml = (string)$part['search_suggestions_html'];
                        }
                    }
                }
            }
        }

        $deduped = [];
        $seenUrls = [];
        foreach ($citations as $cit) {
            $u = trim((string)($cit['url'] ?? ''));
            if ($u === '' || isset($seenUrls[$u])) {
                continue;
            }
            $seenUrls[$u] = true;
            $deduped[] = $cit;
        }

        return [
            'ok' => true,
            'text' => trim(implode("\n", $textParts)),
            'citations' => array_slice($deduped, 0, 12),
            'searchSuggestionsHtml' => $searchSuggestionsHtml,
        ];
    }
}

if (!function_exists('th_import_find_duplicate')) {
    function th_import_find_duplicate(?PDO $pdo, array $row): array {
        if (!$pdo) {
            return ['type' => '', 'id' => ''];
        }
        $entityType = strtolower((string)($row['entityType'] ?? $row['entity_type'] ?? 'supplier'));
        $company = trim((string)($row['companyName'] ?? $row['company_name'] ?? ''));
        $email = strtolower(trim((string)($row['email'] ?? '')));
        $website = strtolower(trim((string)($row['website'] ?? '')));
        $title = trim((string)($row['title'] ?? $row['productName'] ?? ''));

        $domain = '';
        if ($website !== '') {
            $w = preg_match('#^https?://#i', $website) ? $website : 'https://' . $website;
            $host = (string)parse_url($w, PHP_URL_HOST);
            $domain = preg_replace('/^www\./i', '', strtolower($host)) ?? '';
        }

        try {
            if ($entityType === 'product' && $title !== '') {
                $st = $pdo->prepare('SELECT id FROM listings WHERE LOWER(title) = LOWER(?) LIMIT 1');
                $st->execute([$title]);
                $id = $st->fetchColumn();
                if ($id !== false) {
                    return ['type' => 'product', 'id' => (string)$id];
                }
            }
            if ($entityType === 'rfq' && $title !== '') {
                $st = $pdo->prepare('SELECT id FROM rfqs WHERE LOWER(title) = LOWER(?) LIMIT 1');
                $st->execute([$title]);
                $id = $st->fetchColumn();
                if ($id !== false) {
                    return ['type' => 'rfq', 'id' => (string)$id];
                }
            }
            if ($email !== '') {
                $st = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
                $st->execute([$email]);
                $id = $st->fetchColumn();
                if ($id !== false) {
                    return ['type' => 'supplier', 'id' => (string)$id];
                }
            }
            if ($company !== '') {
                $st = $pdo->prepare('SELECT id FROM users WHERE LOWER(company_name) = LOWER(?) LIMIT 1');
                $st->execute([$company]);
                $id = $st->fetchColumn();
                if ($id !== false) {
                    return ['type' => 'supplier', 'id' => (string)$id];
                }
            }
            if ($domain !== '' && strlen($domain) >= 4) {
                $st = $pdo->prepare('SELECT id FROM users WHERE LOWER(website) LIKE ? LIMIT 1');
                $st->execute(['%' . $domain . '%']);
                $id = $st->fetchColumn();
                if ($id !== false) {
                    return ['type' => 'supplier', 'id' => (string)$id];
                }
            }
        } catch (Throwable $e) {
            return ['type' => '', 'id' => ''];
        }
        return ['type' => '', 'id' => ''];
    }
}

if (!function_exists('th_import_clean_phone_php')) {
    function th_import_clean_phone_php(string $raw): array {
        $warnings = [];
        $s = trim($raw);
        if ($s === '') {
            return ['phone' => '', 'warnings' => []];
        }
        $hadTrailingDash = (bool)preg_match('/[-–—\s]+$/', $s);
        $s = preg_replace('/[-–—\s]+$/', '', $s) ?? $s;

        if (preg_match('/^\+0+(\d)/', $s)) {
            $warnings[] = 'Malformed international phone prefix detected — please verify country dial code.';
        }

        $digits = preg_replace('/\D+/', '', $s) ?? '';
        if (strlen($digits) >= 16 && strlen($digits) % 2 === 0) {
            $half = intdiv(strlen($digits), 2);
            $left = substr($digits, 0, $half);
            $right = substr($digits, $half);
            if ($left === $right) {
                $s = (strpos(ltrim($s), '+') === 0 ? '+' : '') . $left;
                $digits = $left;
                $warnings[] = 'Collapsed duplicated phone digits.';
            }
        } elseif (preg_match('/^\+?(\d{8,15})[-–—\s\/]+(\d{8,15})$/', $s, $m) && $m[1] === $m[2]) {
            $s = (strpos(ltrim($s), '+') === 0 ? '+' : '') . $m[1];
            $digits = $m[1];
            $warnings[] = 'Collapsed duplicated phone digits.';
        }

        if ($hadTrailingDash) {
            $warnings[] = 'Phone appeared clipped (trailing dash) — verify full number.';
        }
        if (strlen($digits) > 0 && strlen($digits) < 8) {
            $warnings[] = 'Phone has fewer than 8 digits (likely clipped).';
        }
        return ['phone' => trim($s), 'warnings' => $warnings];
    }
}

if (!function_exists('th_import_sanitize_extracted_row')) {
    function th_import_sanitize_extracted_row(?PDO $pdo, array $raw): array {
        $entityType = strtolower(trim((string)($raw['entityType'] ?? $raw['entity_type'] ?? 'supplier')));
        if (!in_array($entityType, ['supplier', 'buyer', 'product', 'rfq'], true)) {
            $entityType = 'supplier';
        }

        $warnings = [];
        if (!empty($raw['warnings']) && is_array($raw['warnings'])) {
            foreach ($raw['warnings'] as $w) {
                if (is_string($w) && trim($w) !== '') {
                    $warnings[] = trim($w);
                }
            }
        }

        $phoneClean = th_import_clean_phone_php((string)($raw['phone'] ?? ''));
        foreach ($phoneClean['warnings'] as $pw) {
            $warnings[] = $pw;
        }

        $website = trim((string)($raw['website'] ?? ''));
        if ($website !== '' && !preg_match('#^https?://#i', $website)) {
            $website = 'https://' . ltrim($website, '/');
        }
        if ($website !== '' && !filter_var($website, FILTER_VALIDATE_URL)) {
            $warnings[] = 'Website URL looks invalid.';
            $website = '';
        }

        $email = trim((string)($raw['email'] ?? ''));
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $warnings[] = 'Email format looks invalid.';
        }

        $row = [
            'entityType' => $entityType,
            'companyName' => substr(trim((string)($raw['companyName'] ?? $raw['company_name'] ?? '')), 0, 200),
            'title' => substr(trim((string)($raw['title'] ?? $raw['productName'] ?? '')), 0, 220),
            'contactName' => substr(trim((string)($raw['contactName'] ?? $raw['contact_name'] ?? '')), 0, 140),
            'email' => substr($email, 0, 190),
            'phone' => substr($phoneClean['phone'], 0, 60),
            'website' => substr($website, 0, 300),
            'country' => substr(trim((string)($raw['country'] ?? '')), 0, 100),
            'city' => substr(trim((string)($raw['city'] ?? '')), 0, 100),
            'address' => substr(trim((string)($raw['address'] ?? '')), 0, 300),
            'sector' => th_import_normalize_sector((string)($raw['sector'] ?? $raw['category'] ?? '')),
            'subCategory' => substr(trim((string)($raw['subCategory'] ?? $raw['sub_category'] ?? '')), 0, 120),
            'description' => substr(trim((string)($raw['description'] ?? '')), 0, 1200),
            'price' => substr(trim((string)($raw['price'] ?? '')), 0, 80),
            'moq' => substr(trim((string)($raw['moq'] ?? '')), 0, 60),
            'unit' => substr(trim((string)($raw['unit'] ?? '')), 0, 40),
            'incoterms' => substr(trim((string)($raw['incoterms'] ?? '')), 0, 40),
            'destinationPort' => substr(trim((string)($raw['destinationPort'] ?? '')), 0, 140),
            'rawExcerpt' => substr(trim((string)($raw['rawExcerpt'] ?? '')), 0, 500),
            'contactVisibility' => 'admin_only',
            'verificationStatus' => 'imported_unverified',
            'warnings' => array_values(array_unique($warnings)),
            'complianceFlag' => '',
            'duplicateOfType' => '',
            'duplicateOfId' => '',
        ];

        $row['complianceFlag'] = th_import_extract_sanctions_flag($row);
        if ($row['complianceFlag'] === 'review_sanctions') {
            $row['warnings'][] = 'Flagged for sanctions/compliance review before publishing.';
        }

        $dup = th_import_find_duplicate($pdo, $row);
        if ($dup['type'] !== '') {
            $row['duplicateOfType'] = $dup['type'];
            $row['duplicateOfId'] = $dup['id'];
            $row['warnings'][] = 'Possible duplicate of existing ' . $dup['type'] . ' #' . $dup['id'] . '.';
        }

        return $row;
    }
}

if (!function_exists('th_import_deterministic_parse')) {
    function th_import_deterministic_parse(string $text): array {
        $rows = [];
        $blocks = preg_split('/\r?\n\s*\r?\n+/', trim($text)) ?: [];
        if (count($blocks) === 1 && strpos($text, "\n") !== false) {
            $lines = array_values(array_filter(array_map('trim', explode("\n", $text))));
            if (count($lines) >= 2) {
                $blocks = $lines;
            }
        }
        foreach (array_slice($blocks, 0, 50) as $block) {
            $b = trim($block);
            if (strlen($b) < 6) {
                continue;
            }
            $email = '';
            if (preg_match('/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/', $b, $m)) {
                $email = $m[0];
            }
            $website = '';
            if (preg_match('/https?:\/\/[^\s,;\)]+/i', $b, $m)) {
                $website = rtrim($m[0], '.');
            }
            $phone = '';
            if (preg_match('/(?:\+\d{1,3}[\s\-]?)?(?:\(?\d{2,4}\)?[\s\-]?)?\d{3,5}[\s\-]?\d{3,6}/', $b, $m)) {
                $cand = trim($m[0]);
                if (strlen(preg_replace('/\D+/', '', $cand) ?? '') >= 7) {
                    $phone = $cand;
                }
            }
            $firstLine = trim(strtok($b, "\n") ?: $b);
            $isBuyer = (bool)preg_match('/\b(want to buy|wtb|looking for|need urgently|rfq|buyer|quotation|quote requested)\b/i', $b);
            $rows[] = [
                'entityType' => $isBuyer ? 'rfq' : 'supplier',
                'companyName' => $isBuyer ? '' : substr($firstLine, 0, 140),
                'title' => $isBuyer ? substr($firstLine, 0, 160) : '',
                'email' => $email,
                'phone' => $phone,
                'website' => $website,
                'sector' => th_import_normalize_sector($b),
                'description' => substr(preg_replace('/\s+/', ' ', $b) ?? '', 0, 420),
                'rawExcerpt' => substr($b, 0, 320),
            ];
        }
        return $rows;
    }
}

if (!function_exists('th_import_extract_ai')) {
    function th_import_extract_ai(?PDO $pdo, array $input): array {
        $rawText = trim((string)($input['text'] ?? ''));
        $imageDataUrl = trim((string)($input['imageDataUrl'] ?? ''));
        $sourceLabel = substr(trim((string)($input['sourceLabel'] ?? 'Smart Import')), 0, 180);
        $defaultEntityType = strtolower(trim((string)($input['defaultEntityType'] ?? 'auto')));

        if ($rawText === '' && $imageDataUrl === '') {
            return ['success' => false, 'message' => 'Provide text or an image to extract.'];
        }

        if (strlen($rawText) > 28000) {
            $rawText = substr($rawText, 0, 28000);
        }

        $sectorsList = implode(' | ', th_import_sectors());
        $systemInstruction = implode("\n", [
            'You are a strict B2B trade data extraction engine for Trade Heaven.',
            'Extract real business records (suppliers, buyers, products, or RFQs) from the provided source text or image.',
            'CRITICAL RULES:',
            '- Never fabricate prices, specs, ports, addresses, phone numbers, certifications, or founding years.',
            '- Separate buyers/RFQs from suppliers/manufacturers/traders/brokers.',
            '- Map sector strictly to ONE of these 13 canonical sectors: ' . $sectorsList,
            '- Rewrite concise, factual descriptions with zero marketing fluff and zero mention of third-party B2B marketplaces.',
            '- Ignore boilerplate navigation, footers, copyright lines, pagination, or cookie banners.',
            '- Leave unknown fields as empty strings.',
            '- Return strict JSON matching the schema.',
        ]);

        $schema = [
            'type' => 'object',
            'properties' => [
                'records' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'entityType' => ['type' => 'string', 'enum' => ['supplier', 'buyer', 'product', 'rfq']],
                            'companyName' => ['type' => 'string'],
                            'title' => ['type' => 'string'],
                            'contactName' => ['type' => 'string'],
                            'email' => ['type' => 'string'],
                            'phone' => ['type' => 'string'],
                            'website' => ['type' => 'string'],
                            'country' => ['type' => 'string'],
                            'city' => ['type' => 'string'],
                            'address' => ['type' => 'string'],
                            'sector' => ['type' => 'string'],
                            'subCategory' => ['type' => 'string'],
                            'description' => ['type' => 'string'],
                            'price' => ['type' => 'string'],
                            'moq' => ['type' => 'string'],
                            'unit' => ['type' => 'string'],
                            'incoterms' => ['type' => 'string'],
                            'destinationPort' => ['type' => 'string'],
                            'rawExcerpt' => ['type' => 'string'],
                        ],
                        'required' => ['entityType', 'companyName', 'title', 'email', 'phone', 'website', 'country', 'sector', 'description'],
                    ],
                ],
            ],
            'required' => ['records'],
        ];

        $promptText = 'Source label: ' . $sourceLabel . "\n";
        if (in_array($defaultEntityType, ['supplier', 'buyer', 'product', 'rfq'], true)) {
            $promptText .= 'Preferred entity type hint: ' . $defaultEntityType . "\n";
        }
        if ($rawText !== '') {
            $promptText .= "\nSOURCE CONTENT:\n" . $rawText;
        } else {
            $promptText .= "\nExtract all B2B suppliers, buyers, products, or RFQs visible in the attached image.";
        }

        $inputContent = [['type' => 'text', 'text' => $promptText]];
        if ($imageDataUrl !== '' && preg_match('/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+\/=\s]+)$/', $imageDataUrl, $imgMatch)) {
            $mime = $imgMatch[1] === 'image/jpg' ? 'image/jpeg' : $imgMatch[1];
            $b64 = preg_replace('/\s+/', '', $imgMatch[2]) ?? '';
            if (strlen($b64) <= 6500000) {
                $inputContent[] = [
                    'type' => 'image',
                    'mime_type' => $mime,
                    'data' => $b64,
                ];
            }
        }

        $res = th_import_gemini_interact(
            [['role' => 'user', 'content' => $inputContent]],
            [
                'system_instruction' => $systemInstruction,
                'thinking_level' => 'minimal',
                'response_format' => [
                    'type' => 'text',
                    'mime_type' => 'application/json',
                    'schema' => $schema,
                ],
            ]
        );

        $usedFallback = false;
        $fallbackReason = '';
        $parsedRecords = [];

        if (!empty($res['ok']) && !empty($res['text'])) {
            $txt = trim($res['text']);
            if (preg_match('/^```(?:json)?\s*(.+?)\s*```$/is', $txt, $m)) {
                $txt = $m[1];
            }
            $json = json_decode($txt, true);
            if (is_array($json) && isset($json['records']) && is_array($json['records'])) {
                $parsedRecords = $json['records'];
            }
        }

        if (empty($parsedRecords)) {
            $usedFallback = true;
            $fallbackReason = !empty($res['ok']) ? 'empty_ai_result' : (string)($res['reason'] ?? 'fallback');
            if ($rawText !== '') {
                $parsedRecords = th_import_deterministic_parse($rawText);
            }
        }

        $sanitized = [];
        foreach (array_slice($parsedRecords, 0, 100) as $rec) {
            if (!is_array($rec)) {
                continue;
            }
            $sanitized[] = th_import_sanitize_extracted_row($pdo, $rec);
        }

        return [
            'success' => true,
            'model' => TH_IMPORT_GEMINI_MODEL,
            'usedFallback' => $usedFallback,
            'fallbackReason' => $fallbackReason,
            'rows' => $sanitized,
            'count' => count($sanitized),
            'usage' => th_import_usage_summary($pdo),
        ];
    }
}

if (!function_exists('th_import_google_verify')) {
    function th_import_google_verify(?PDO $pdo, array $row, array $opts = []): array {
        $companyName = trim((string)($row['companyName'] ?? $row['company_name'] ?? $row['title'] ?? ''));
        $country = trim((string)($row['country'] ?? ''));
        $website = trim((string)($row['website'] ?? ''));
        $phone = trim((string)($row['phone'] ?? ''));
        $overrideCap = !empty($opts['overrideCap']);
        $batchId = (int)($opts['batchId'] ?? 0);

        if ($companyName === '') {
            return [
                'success' => false,
                'httpStatus' => 400,
                'status' => 'invalid_row',
                'message' => 'Company or listing name is required for Google verification.',
            ];
        }

        $usage = th_import_usage_summary($pdo);
        if (empty($usage['geminiConfigured'])) {
            return [
                'success' => true,
                'verifyStatus' => 'needs_manual_google',
                'message' => 'Server GEMINI_API_KEY is not configured. Use the 1-Click Manual Google buttons below.',
                'citations' => [],
                'proposedDiff' => new stdClass(),
                'searchSuggestionsHtml' => '',
                'usage' => $usage,
            ];
        }

        if ($usage['googleChecksUsedToday'] >= $usage['dailyCap'] && !$overrideCap) {
            return [
                'success' => true,
                'verifyStatus' => 'cap_reached',
                'message' => 'Daily Google Grounding soft cap (' . $usage['dailyCap'] . '/day) reached. Raise the cap or use 1-Click Manual Google buttons.',
                'citations' => [],
                'proposedDiff' => new stdClass(),
                'searchSuggestionsHtml' => '',
                'usage' => $usage,
            ];
        }

        $queryContext = 'Company: ' . $companyName;
        if ($country !== '') {
            $queryContext .= ' | Country: ' . $country;
        }
        if ($website !== '') {
            $queryContext .= ' | Listed website: ' . $website;
        }
        if ($phone !== '') {
            $queryContext .= ' | Listed phone: ' . $phone;
        }

        $systemInstruction = implode("\n", [
            'You are a careful B2B company verification assistant using Google Search grounding.',
            'Verify ONLY publicly available business details: official website, city, country, brief factual description, LinkedIn/Facebook public company URLs, and any public risk/fraud/sanctions mentions.',
            'Never invent values. If a detail is not clearly confirmed by search results, return an empty string.',
            'Return strict JSON with keys: website, country, city, linkedinUrl, facebookUrl, summary, riskNote, confidence (low|medium|high).',
        ]);

        $schema = [
            'type' => 'object',
            'properties' => [
                'website' => ['type' => 'string'],
                'country' => ['type' => 'string'],
                'city' => ['type' => 'string'],
                'linkedinUrl' => ['type' => 'string'],
                'facebookUrl' => ['type' => 'string'],
                'summary' => ['type' => 'string'],
                'riskNote' => ['type' => 'string'],
                'confidence' => ['type' => 'string', 'enum' => ['low', 'medium', 'high']],
            ],
            'required' => ['website', 'country', 'city', 'summary', 'riskNote', 'confidence'],
        ];

        $res = th_import_gemini_interact(
            [['role' => 'user', 'content' => [['type' => 'text', 'text' => 'Verify this B2B entity using Google Search: ' . $queryContext]]]],
            [
                'system_instruction' => $systemInstruction,
                'thinking_level' => 'medium',
                'tools' => [['type' => 'google_search']],
                'response_format' => [
                    'type' => 'text',
                    'mime_type' => 'application/json',
                    'schema' => $schema,
                ],
            ]
        );

        th_import_increment_grounding_usage($pdo, $batchId);
        $updatedUsage = th_import_usage_summary($pdo);

        if (empty($res['ok'])) {
            $errCode = (int)($res['httpCode'] ?? 0);
            $friendlyMsg = in_array($errCode, [401, 402, 403, 429], true)
                ? 'Direct Google check unavailable — use the 1-Click Manual Google buttons below.'
                : ('Direct Google check could not complete (' . ($res['error'] ?? 'API error') . '). Use the 1-Click Manual Google buttons below.');
            return [
                'success' => true,
                'verifyStatus' => 'needs_manual_google',
                'message' => $friendlyMsg,
                'citations' => [],
                'proposedDiff' => new stdClass(),
                'searchSuggestionsHtml' => '',
                'usage' => $updatedUsage,
            ];
        }

        $parsed = [];
        $txt = trim((string)($res['text'] ?? ''));
        if (preg_match('/^```(?:json)?\s*(.+?)\s*```$/is', $txt, $m)) {
            $txt = $m[1];
        }
        $dec = json_decode($txt, true);
        if (is_array($dec)) {
            $parsed = $dec;
        }

        $proposedDiff = [];
        $fieldPairs = [
            'website' => ['current' => $website, 'suggested' => trim((string)($parsed['website'] ?? ''))],
            'country' => ['current' => $country, 'suggested' => trim((string)($parsed['country'] ?? ''))],
            'city' => ['current' => trim((string)($row['city'] ?? '')), 'suggested' => trim((string)($parsed['city'] ?? ''))],
            'description' => ['current' => trim((string)($row['description'] ?? '')), 'suggested' => substr(trim((string)($parsed['summary'] ?? '')), 0, 500)],
        ];
        foreach ($fieldPairs as $field => $pair) {
            if ($pair['suggested'] !== '' && strcasecmp($pair['suggested'], $pair['current']) !== 0) {
                $proposedDiff[$field] = $pair;
            }
        }
        if (!empty($parsed['linkedinUrl']) && filter_var((string)$parsed['linkedinUrl'], FILTER_VALIDATE_URL)) {
            $proposedDiff['linkedinUrl'] = ['current' => '', 'suggested' => trim((string)$parsed['linkedinUrl'])];
        }
        if (!empty($parsed['facebookUrl']) && filter_var((string)$parsed['facebookUrl'], FILTER_VALIDATE_URL)) {
            $proposedDiff['facebookUrl'] = ['current' => '', 'suggested' => trim((string)$parsed['facebookUrl'])];
        }

        $riskNote = trim((string)($parsed['riskNote'] ?? ''));
        $confidence = (string)($parsed['confidence'] ?? 'low');

        return [
            'success' => true,
            'verifyStatus' => $riskNote !== '' ? 'risk_flagged' : (!empty($res['citations']) ? 'google_grounded' : 'no_match'),
            'confidence' => $confidence,
            'riskNote' => substr($riskNote, 0, 400),
            'summary' => substr(trim((string)($parsed['summary'] ?? '')), 0, 600),
            'citations' => $res['citations'] ?? [],
            'searchSuggestionsHtml' => (string)($res['searchSuggestionsHtml'] ?? ''),
            'proposedDiff' => empty($proposedDiff) ? new stdClass() : $proposedDiff,
            'usage' => $updatedUsage,
            'checkedAt' => gmdate('Y-m-d H:i:s'),
        ];
    }
}

if (!function_exists('th_import_fetch_url')) {
    function th_import_fetch_url(?PDO $pdo, string $url): array {
        $u = trim($url);
        if ($u === '') {
            return ['success' => false, 'message' => 'URL is required.'];
        }
        if (!preg_match('#^https?://#i', $u)) {
            $u = 'https://' . ltrim($u, '/');
        }

        if (preg_match('#^https://docs\.google\.com/spreadsheets/d/([a-zA-Z0-9_\-]+)(?:/edit[^\#]*)?(?:\#.*gid=(\d+))?#i', $u, $gm)) {
            $sheetId = $gm[1];
            $gid = '0';
            if (preg_match('/[?&#]gid=(\d+)/', $u, $gm2)) {
                $gid = $gm2[1];
            } elseif (!empty($gm[2])) {
                $gid = $gm[2];
            }
            $u = 'https://docs.google.com/spreadsheets/d/' . $sheetId . '/export?format=csv&gid=' . $gid;
        }

        th_import_load_social_helpers();
        if (!function_exists('th_social_safe_fetch')) {
            return ['success' => false, 'message' => 'URL safety module unavailable.'];
        }

        $fetch = th_social_safe_fetch($u, ['Accept: text/csv, text/plain, text/html, application/json;q=0.9'], 2097152, 3);
        if (empty($fetch['ok'])) {
            return [
                'success' => false,
                'message' => 'Could not fetch URL (' . ($fetch['error'] ?? 'blocked or unreachable') . '). Make sure Google Sheet is shared as "Anyone with link can view".',
            ];
        }

        $contentType = strtolower((string)($fetch['contentType'] ?? 'text/plain'));
        $body = (string)($fetch['body'] ?? '');
        if (strpos($contentType, 'text/html') !== false && strpos($u, 'export?format=csv') === false) {
            $clean = preg_replace('/<(script|style|noscript|nav|footer)[^>]*>.*?<\/\1>/is', ' ', $body) ?? $body;
            $body = trim(html_entity_decode(strip_tags($clean), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
            $body = preg_replace('/[ \t]{2,}/', ' ', $body) ?? $body;
        }

        return [
            'success' => true,
            'url' => (string)($fetch['finalUrl'] ?? $u),
            'contentType' => $contentType,
            'text' => substr($body, 0, 250000),
            'isCsv' => (strpos($contentType, 'csv') !== false || strpos($u, 'export?format=csv') !== false),
        ];
    }
}

if (!function_exists('th_import_enrich_websites')) {
    function th_import_enrich_websites(?PDO $pdo, array $urls): array {
        th_import_load_social_helpers();
        $cleanUrls = [];
        foreach ($urls as $raw) {
            if (!is_string($raw)) {
                continue;
            }
            $u = trim($raw);
            if ($u === '') {
                continue;
            }
            if (!preg_match('#^https?://#i', $u)) {
                $u = 'https://' . ltrim($u, '/');
            }
            if (filter_var($u, FILTER_VALIDATE_URL)) {
                $cleanUrls[] = $u;
            }
        }
        $cleanUrls = array_slice(array_values(array_unique($cleanUrls)), 0, 10);

        $results = [];
        foreach ($cleanUrls as $u) {
            if (!function_exists('th_social_fetch_website')) {
                $results[] = ['url' => $u, 'ok' => false, 'error' => 'Website enricher unavailable.'];
                continue;
            }
            $fetched = th_social_fetch_website($u);
            if (empty($fetched['ok'])) {
                $results[] = ['url' => $u, 'ok' => false, 'error' => (string)($fetched['error'] ?? 'Fetch failed')];
                continue;
            }
            $host = (string)parse_url($u, PHP_URL_HOST);
            $domain = preg_replace('/^www\./i', '', $host) ?? $host;
            $title = trim((string)($fetched['title'] ?? ''));
            $companyGuess = $title !== '' ? trim(explode('|', explode(' - ', $title)[0])[0]) : $domain;
            $row = th_import_sanitize_extracted_row($pdo, [
                'entityType' => 'supplier',
                'companyName' => substr($companyGuess, 0, 140),
                'website' => (string)($fetched['finalUrl'] ?? $u),
                'description' => substr((string)($fetched['description'] ?? ''), 0, 500),
                'sector' => (string)($fetched['description'] ?? $title),
                'rawExcerpt' => substr($title . ' — ' . ($fetched['description'] ?? ''), 0, 320),
            ]);
            $results[] = [
                'url' => $u,
                'ok' => true,
                'row' => $row,
                'socialLinks' => $fetched['socialLinks'] ?? [],
                'imageUrl' => (string)($fetched['ogImage'] ?? ''),
            ];
        }
        return ['success' => true, 'count' => count($results), 'results' => $results];
    }
}

if (!function_exists('th_import_upload_image')) {
    function th_import_upload_image(?PDO $pdo, array $input): array {
        $bytes = '';
        if (!empty($_FILES['image']) && is_array($_FILES['image']) && isset($_FILES['image']['tmp_name']) && is_uploaded_file($_FILES['image']['tmp_name'])) {
            $tmp = $_FILES['image']['tmp_name'];
            $size = (int)($_FILES['image']['size'] ?? 0);
            if ($size <= 0 || $size > 8 * 1024 * 1024) {
                return ['success' => false, 'status' => 400, 'message' => 'Image must be between 1 byte and 8 MB.'];
            }
            $read = file_get_contents($tmp);
            if ($read !== false) {
                $bytes = $read;
            }
        } elseif (!empty($input['dataUrl']) && is_string($input['dataUrl'])) {
            if (!preg_match('/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+\/=\s]+)$/', $input['dataUrl'], $m)) {
                return ['success' => false, 'status' => 400, 'message' => 'Only JPEG, PNG, and WebP data URLs are allowed.'];
            }
            $decoded = base64_decode(preg_replace('/\s+/', '', $m[2]) ?? '', true);
            if ($decoded === false || strlen($decoded) === 0 || strlen($decoded) > 8 * 1024 * 1024) {
                return ['success' => false, 'status' => 400, 'message' => 'Invalid or oversized image payload.'];
            }
            $bytes = $decoded;
        }

        if ($bytes === '') {
            return ['success' => false, 'status' => 400, 'message' => 'No image file provided.'];
        }

        $mime = '';
        if (class_exists('finfo')) {
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mime = (string)$finfo->buffer($bytes);
        } elseif (function_exists('getimagesizefromstring')) {
            $info = @getimagesizefromstring($bytes);
            if (is_array($info) && !empty($info['mime'])) {
                $mime = (string)$info['mime'];
            }
        }

        $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        if (!isset($allowed[$mime])) {
            return ['success' => false, 'status' => 400, 'message' => 'Unsupported image type. Allowed: JPEG, PNG, WebP.'];
        }
        $ext = $allowed[$mime];

        $outBytes = $bytes;
        if (function_exists('imagecreatefromstring')) {
            $src = @imagecreatefromstring($bytes);
            if ($src !== false) {
                $w = imagesx($src);
                $h = imagesy($src);
                $maxDim = TH_IMPORT_MAX_IMAGE_DIM;
                $targetW = $w;
                $targetH = $h;
                if ($w > $maxDim || $h > $maxDim) {
                    $ratio = min($maxDim / max(1, $w), $maxDim / max(1, $h));
                    $targetW = max(1, (int)round($w * $ratio));
                    $targetH = max(1, (int)round($h * $ratio));
                }
                $dst = imagecreatetruecolor($targetW, $targetH);
                if ($mime === 'image/png' || $mime === 'image/webp') {
                    imagealphablending($dst, false);
                    imagesavealpha($dst, true);
                    $trans = imagecolorallocatealpha($dst, 255, 255, 255, 127);
                    imagefilledrectangle($dst, 0, 0, $targetW, $targetH, $trans);
                }
                imagecopyresampled($dst, $src, 0, 0, 0, 0, $targetW, $targetH, $w, $h);
                imagedestroy($src);

                $qualitySteps = [84, 72, 60];
                $encoded = '';
                foreach ($qualitySteps as $q) {
                    ob_start();
                    if ($mime === 'image/png') {
                        imagepng($dst, null, 7);
                    } elseif ($mime === 'image/webp' && function_exists('imagewebp')) {
                        imagewebp($dst, null, $q);
                    } else {
                        imagejpeg($dst, null, $q);
                        $ext = 'jpg';
                    }
                    $candidate = (string)ob_get_clean();
                    if ($candidate !== '') {
                        $encoded = $candidate;
                        if (strlen($candidate) <= TH_IMPORT_MAX_IMAGE_BYTES) {
                            break;
                        }
                    }
                }
                imagedestroy($dst);
                if ($encoded !== '') {
                    $outBytes = $encoded;
                }
            }
        }

        if (strlen($outBytes) > TH_IMPORT_MAX_IMAGE_BYTES * 2) {
            return ['success' => false, 'status' => 400, 'message' => 'Image remains too large after compression.'];
        }

        $uploadDir = __DIR__ . '/uploads/imported';
        if (!is_dir($uploadDir)) {
            @mkdir($uploadDir, 0755, true);
        }
        $filename = 'imp_' . gmdate('Ymd_His') . '_' . bin2hex(random_bytes(6)) . '.' . $ext;
        $fullPath = $uploadDir . '/' . $filename;
        if (file_put_contents($fullPath, $outBytes) === false) {
            return ['success' => false, 'status' => 500, 'message' => 'Failed to save uploaded image.'];
        }

        return [
            'success' => true,
            'url' => '/uploads/imported/' . $filename,
            'bytes' => strlen($outBytes),
            'filename' => $filename,
        ];
    }
}

if (!function_exists('th_import_publish_batch')) {
    function th_import_publish_batch(?PDO $pdo, array $input, string $adminEmail): array {
        if (!$pdo) {
            return ['success' => false, 'message' => 'Database unavailable.'];
        }
        $rows = is_array($input['rows'] ?? null) ? $input['rows'] : [];
        if (empty($rows)) {
            return ['success' => false, 'message' => 'No rows supplied to publish.'];
        }
        $rows = array_slice($rows, 0, TH_IMPORT_MAX_ROWS_PER_PUBLISH);
        $batchId = max(0, (int)($input['batchId'] ?? 0));
        $sourceLabel = substr(trim((string)($input['sourceLabel'] ?? 'Smart Import')), 0, 240);
        $sourceType = substr(trim((string)($input['sourceType'] ?? 'file')), 0, 50);

        if ($batchId === 0) {
            try {
                $stB = $pdo->prepare('INSERT INTO import_batches (admin_id, source_type, source_label, total_rows, approved_rows, skipped_rows, google_checks_run) VALUES (?, ?, ?, ?, 0, 0, 0)');
                $stB->execute([$adminEmail, $sourceType, $sourceLabel, count($rows)]);
                $batchId = (int)$pdo->lastInsertId();
            } catch (Throwable $e) {
                $batchId = 0;
            }
        }

        $published = 0;
        $skipped = 0;
        $results = [];
        $pingUrls = [];

        foreach ($rows as $idx => $rawRow) {
            if (!is_array($rawRow)) {
                $skipped++;
                continue;
            }
            $rowStatus = strtolower(trim((string)($rawRow['status'] ?? 'approved')));
            $entityType = strtolower(trim((string)($rawRow['entityType'] ?? 'supplier')));
            if (!in_array($entityType, ['supplier', 'buyer', 'product', 'rfq'], true)) {
                $entityType = 'supplier';
            }
            $contactVisibility = strtolower(trim((string)($rawRow['contactVisibility'] ?? 'admin_only')));
            if (!in_array($contactVisibility, ['admin_only', 'registered_members', 'public'], true)) {
                $contactVisibility = 'admin_only';
            }
            $verificationStatus = substr(trim((string)($rawRow['verificationStatus'] ?? 'imported_unverified')), 0, 40);
            if ($verificationStatus === '') {
                $verificationStatus = 'imported_unverified';
            }
            $selectedImageUrl = substr(trim((string)($rawRow['selectedImageUrl'] ?? '')), 0, 500);
            $warnings = is_array($rawRow['warnings'] ?? null) ? array_values($rawRow['warnings']) : [];
            $complianceFlag = substr(trim((string)($rawRow['complianceFlag'] ?? th_import_extract_sanctions_flag($rawRow))), 0, 60);
            $googleStatus = substr(trim((string)($rawRow['googleCheckStatus'] ?? 'unchecked')), 0, 40);
            $rawExcerpt = substr(trim((string)($rawRow['rawExcerpt'] ?? '')), 0, 500);
            $imageCandidates = is_array($rawRow['imageCandidates'] ?? null) ? array_slice($rawRow['imageCandidates'], 0, 6) : [];
            $companyName = substr(trim((string)($rawRow['companyName'] ?? '')), 0, 200);
            $title = substr(trim((string)($rawRow['title'] ?? '')), 0, 220);
            $sector = th_import_normalize_sector((string)($rawRow['sector'] ?? ''));
            $subCategory = substr(trim((string)($rawRow['subCategory'] ?? '')), 0, 120);
            $country = substr(trim((string)($rawRow['country'] ?? 'United States')), 0, 100);
            if ($country === '') {
                $country = 'United States';
            }
            $city = substr(trim((string)($rawRow['city'] ?? '')), 0, 100);
            $email = substr(trim((string)($rawRow['email'] ?? '')), 0, 190);
            $phone = substr(trim((string)($rawRow['phone'] ?? '')), 0, 60);
            $website = substr(trim((string)($rawRow['website'] ?? '')), 0, 300);
            $description = substr(trim((string)($rawRow['description'] ?? '')), 0, 1200);
            $price = substr(trim((string)($rawRow['price'] ?? 'Contact for Price')), 0, 80);
            $moqRaw = preg_replace('/\D+/', '', (string)($rawRow['moq'] ?? '1')) ?? '1';
            $moqInt = max(1, (int)$moqRaw);
            $unit = substr(trim((string)($rawRow['unit'] ?? 'Units')), 0, 40);
            $incoterms = substr(trim((string)($rawRow['incoterms'] ?? '')), 0, 40);
            $destinationPort = substr(trim((string)($rawRow['destinationPort'] ?? '')), 0, 140);
            $dupType = substr(trim((string)($rawRow['duplicateOfType'] ?? '')), 0, 30);
            $dupId = substr(trim((string)($rawRow['duplicateOfId'] ?? '')), 0, 120);
            $sourceNotes = 'Imported via Smart Importer (' . $sourceLabel . ') by ' . $adminEmail;

            if ($rowStatus === 'rejected' || $rowStatus === 'skipped') {
                $skipped++;
                if ($batchId > 0) {
                    try {
                        $stR = $pdo->prepare("INSERT INTO import_staging_rows (batch_id, entity_type, payload_json, raw_excerpt, contact_visibility, verification_status, duplicate_of_type, duplicate_of_id, warnings_json, compliance_flag, google_check_status, image_candidates_json, selected_image_url, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rejected')");
                        $stR->execute([
                            $batchId, $entityType, json_encode($rawRow, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                            $rawExcerpt, $contactVisibility, $verificationStatus, $dupType, $dupId,
                            json_encode($warnings), $complianceFlag, $googleStatus,
                            json_encode($imageCandidates, JSON_UNESCAPED_SLASHES), $selectedImageUrl,
                        ]);
                    } catch (Throwable $e) {}
                }
                $results[] = ['index' => $idx, 'status' => 'rejected', 'entityId' => ''];
                continue;
            }

            $publishedId = '';
            $errorMsg = '';
            try {
                if ($entityType === 'product') {
                    $prodTitle = $title !== '' ? $title : $companyName;
                    if ($prodTitle === '') {
                        throw new RuntimeException('Product title is required.');
                    }
                    $location = trim(($city !== '' ? $city . ', ' : '') . $country);
                    $imagesJson = $selectedImageUrl !== '' ? json_encode([$selectedImageUrl], JSON_UNESCAPED_SLASHES) : '[]';
                    $st = $pdo->prepare("INSERT INTO listings (title, category, sub_category, price, moq, moq_unit, supplier_name, supplier_email, supplier_phone, supplier_country, location, description, images, image_url, status, import_batch_id, contact_visibility, verification_status, source_website_url, source_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?)");
                    $st->execute([
                        $prodTitle, $sector, $subCategory, $price !== '' ? $price : 'Contact for Price',
                        $moqInt, $unit !== '' ? $unit : 'Units',
                        $companyName, $email, $phone, $country, $location, $description,
                        $imagesJson, $selectedImageUrl,
                        $batchId > 0 ? $batchId : null, $contactVisibility, $verificationStatus, $website, $sourceNotes,
                    ]);
                    $publishedId = (string)$pdo->lastInsertId();
                    $pingUrls[] = 'https://tradeheaven.net/product/' . th_import_slugify($prodTitle) . '-' . $publishedId;
                } elseif ($entityType === 'rfq') {
                    $rfqTitle = $title !== '' ? $title : $companyName;
                    if ($rfqTitle === '') {
                        throw new RuntimeException('RFQ title is required.');
                    }
                    $extId = 'imp-' . gmdate('Ymd') . '-' . bin2hex(random_bytes(4));
                    $imagesJson = $selectedImageUrl !== '' ? json_encode([$selectedImageUrl], JSON_UNESCAPED_SLASHES) : '[]';
                    $st = $pdo->prepare("INSERT INTO rfqs (external_id, title, category, quantity, unit, targetPrice, incoterms, destinationPort, specifications, buyer_name, buyer_country, buyer_email, buyer_company, buyer_phone, buyer_address, source, image_url, images, import_batch_id, contact_visibility, verification_status, source_website_url, source_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'smart_import', ?, ?, ?, ?, ?, ?, ?)");
                    $st->execute([
                        $extId, $rfqTitle, $sector, (string)$moqInt, $unit !== '' ? $unit : 'Units',
                        $price, $incoterms, $destinationPort, $description,
                        trim((string)($rawRow['contactName'] ?? '')) ?: 'Verified Inquiry',
                        $country, $email, $companyName, $phone,
                        trim((string)($rawRow['address'] ?? '')),
                        $selectedImageUrl, $imagesJson,
                        $batchId > 0 ? $batchId : null, $contactVisibility, $verificationStatus, $website, $sourceNotes,
                    ]);
                    $publishedId = (string)$pdo->lastInsertId();
                    $pingUrls[] = 'https://tradeheaven.net/rfq/' . th_import_slugify($rfqTitle) . '-' . $publishedId;
                } else {
                    $comp = $companyName !== '' ? $companyName : $title;
                    if ($comp === '') {
                        throw new RuntimeException('Company name is required.');
                    }
                    $safeEmail = $email;
                    if ($safeEmail === '' || !filter_var($safeEmail, FILTER_VALIDATE_EMAIL)) {
                        $safeEmail = 'import-' . th_import_slugify($comp) . '-' . bin2hex(random_bytes(3)) . '@placeholder.tradeheaven.net';
                    }
                    $stChk = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1');
                    $stChk->execute([$safeEmail]);
                    if ($stChk->fetchColumn() !== false) {
                        $parts = explode('@', $safeEmail);
                        $safeEmail = $parts[0] . '+imp' . bin2hex(random_bytes(2)) . '@' . ($parts[1] ?? 'placeholder.tradeheaven.net');
                    }
                    $randomPwd = password_hash(bin2hex(random_bytes(16)), PASSWORD_BCRYPT);
                    $role = $entityType === 'buyer' ? 'buyer' : 'supplier';
                    $displayName = trim((string)($rawRow['contactName'] ?? '')) ?: $comp;
                    $isVerified = $verificationStatus === 'google_grounded' ? 1 : 0;

                    $st = $pdo->prepare("INSERT INTO users (name, email, password, company_name, phone, country, role, avatar_url, status, is_verified, website, description, import_batch_id, contact_visibility, verification_status, source_website_url, source_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?, ?)");
                    $st->execute([
                        $displayName, $safeEmail, $randomPwd, $comp, $phone, $country, $role,
                        $selectedImageUrl, $isVerified, $website, $description,
                        $batchId > 0 ? $batchId : null, $contactVisibility, $verificationStatus, $website, $sourceNotes,
                    ]);
                    $publishedId = (string)$pdo->lastInsertId();
                    $pingUrls[] = 'https://tradeheaven.net/company/' . th_import_slugify($comp);
                }

                $published++;
                $results[] = ['index' => $idx, 'status' => 'published', 'entityId' => $publishedId, 'entityType' => $entityType];
            } catch (Throwable $e) {
                $skipped++;
                $errorMsg = substr($e->getMessage(), 0, 200);
                $results[] = ['index' => $idx, 'status' => 'error', 'entityId' => '', 'error' => $errorMsg];
            }

            if ($batchId > 0) {
                try {
                    $stRow = $pdo->prepare('INSERT INTO import_staging_rows (batch_id, entity_type, payload_json, raw_excerpt, contact_visibility, verification_status, duplicate_of_type, duplicate_of_id, warnings_json, compliance_flag, google_check_status, google_checked_at, image_candidates_json, selected_image_url, status, published_entity_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                    $checkedAt = !empty($rawRow['googleCheckedAt']) ? (string)$rawRow['googleCheckedAt'] : null;
                    $stRow->execute([
                        $batchId,
                        $entityType,
                        json_encode($rawRow, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                        $rawExcerpt,
                        $contactVisibility,
                        $verificationStatus,
                        $dupType,
                        $dupId,
                        json_encode($warnings),
                        $complianceFlag,
                        $googleStatus,
                        $checkedAt,
                        json_encode($imageCandidates, JSON_UNESCAPED_SLASHES),
                        $selectedImageUrl,
                        $errorMsg !== '' ? 'error' : 'published',
                        $publishedId,
                    ]);
                } catch (Throwable $e) {}
            }
        }

        if ($batchId > 0) {
            try {
                $stUpd = $pdo->prepare('UPDATE import_batches SET approved_rows = approved_rows + ?, skipped_rows = skipped_rows + ? WHERE id = ?');
                $stUpd->execute([$published, $skipped, $batchId]);
            } catch (Throwable $e) {}
        }

        if (!empty($pingUrls) && is_file(__DIR__ . '/indexnow-ping.php')) {
            require_once __DIR__ . '/indexnow-ping.php';
            if (function_exists('th_indexnow_ping')) {
                @th_indexnow_ping(array_values(array_unique($pingUrls)));
            }
        }

        return [
            'success' => true,
            'batchId' => $batchId,
            'published' => $published,
            'skipped' => $skipped,
            'results' => $results,
            'pingedUrls' => count($pingUrls),
        ];
    }
}
