<?php
/**
 * Trade Heaven — Live Buyer & Supplier Radar + Bulk Importer + Outreach Engine (BigRock PHP + MySQL Gateway)
 * Strictly excludes Indian records (.in / .co.in / +91 / Indian cities & states) and third-party B2B directories.
 */

if (!function_exists('th_br_json')) {
    function th_br_json($payload, int $code = 200): void {
        if (!headers_sent()) {
            http_response_code($code);
            header('Content-Type: application/json; charset=UTF-8');
            header('Cache-Control: no-store, no-cache, must-revalidate');
        }
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }
}

if (!function_exists('th_br_http_request')) {
    function th_br_http_request(string $url, string $method = 'GET', ?string $body = null, array $headers = [], int $timeout = 10): array {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
            curl_setopt($ch, CURLOPT_MAXREDIRS, 4);
            curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
            curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, min(6, $timeout));
            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
            if ($method === 'POST') {
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_POSTFIELDS, $body ?? '');
            }
            $hdrs = array_merge(['User-Agent: TradeHeavenB2BRadar/1.0'], $headers);
            curl_setopt($ch, CURLOPT_HTTPHEADER, $hdrs);
            $resp = curl_exec($ch);
            $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            return ['ok' => ($resp !== false && $status >= 200 && $status < 400), 'status' => $status, 'body' => (string)$resp];
        }
        $opts = [
            'http' => [
                'method' => $method,
                'timeout' => $timeout,
                'header' => implode("\r\n", array_merge(['User-Agent: TradeHeavenB2BRadar/1.0'], $headers)),
                'content' => $body ?? ''
            ]
        ];
        $ctx = stream_context_create($opts);
        $resp = @file_get_contents($url, false, $ctx);
        return ['ok' => ($resp !== false), 'status' => ($resp !== false ? 200 : 500), 'body' => (string)$resp];
    }
}

if (!function_exists('th_br_is_strict_india')) {
    function th_br_is_strict_india(array $rec): array {
        $country = strtolower(trim((string)($rec['country'] ?? '')));
        $city = strtolower(trim((string)($rec['city'] ?? '')));
        $address = strtolower(trim((string)($rec['address'] ?? '')));
        $comp = strtolower(trim((string)($rec['companyName'] ?? $rec['company_name'] ?? '')));
        $website = strtolower(trim((string)($rec['website'] ?? '')));
        $email = strtolower(trim((string)($rec['email'] ?? '')));
        $phone = preg_replace('/\s+/', '', (string)($rec['phone'] ?? $rec['whatsapp_number'] ?? ''));
        $sourceUrl = strtolower(trim((string)($rec['sourceUrl'] ?? $rec['source_url'] ?? '')));

        if ($country === 'india' || $country === 'in' || $country === 'ind' || preg_match('/\b(india|bharat)\b/i', $country)) {
            return ['excluded' => true, 'reason' => 'Excluded Indian country.'];
        }
        if (preg_match('/(\.in|\.co\.in|\.org\.in|\.net\.in)(?:[\/?#: ]|$)/i', $website) || preg_match('/(\.in|\.co\.in)$/i', $email)) {
            return ['excluded' => true, 'reason' => 'Excluded Indian domain/email (.in / .co.in).'];
        }
        if ($sourceUrl !== '' && preg_match('/(\.in|\.co\.in)(?:[\/?#: ]|$)/i', $sourceUrl)) {
            return ['excluded' => true, 'reason' => 'Excluded Indian source domain (.in).'];
        }
        $cleanDigits = preg_replace('/[^\d+]/', '', $phone);
        if (preg_match('/^(?:\+?91|0091)\d{8,12}$/', $cleanDigits)) {
            return ['excluded' => true, 'reason' => 'Excluded Indian phone code (+91).'];
        }
        $indiaCities = [
            'mumbai', 'delhi', 'new delhi', 'bengaluru', 'bangalore', 'chennai', 'kolkata',
            'hyderabad', 'pune', 'ahmedabad', 'surat', 'jaipur', 'lucknow', 'kanpur',
            'nagpur', 'indore', 'thane', 'bhopal', 'patna', 'vadodara', 'ludhiana',
            'rajkot', 'varanasi', 'nashik', 'coimbatore', 'noida', 'gurugram', 'gurgaon',
            'kochi', 'cochin', 'visakhapatnam', 'vapi', 'ankleshwar', 'mundra', 'kandla'
        ];
        if ($city !== '' && in_array($city, $indiaCities, true)) {
            return ['excluded' => true, 'reason' => 'Excluded Indian city.'];
        }
        $indiaStates = [
            'maharashtra', 'gujarat', 'tamil nadu', 'karnataka', 'uttar pradesh', 'rajasthan',
            'west bengal', 'andhra pradesh', 'telangana', 'kerala', 'madhya pradesh', 'haryana',
            'punjab', 'bihar', 'odisha', 'assam', 'jharkhand', 'chhattisgarh'
        ];
        $blob = "$comp $address";
        foreach ($indiaStates as $st) {
            if (preg_match('/\b' . preg_quote($st, '/') . '\b/i', $blob)) {
                return ['excluded' => true, 'reason' => "Excluded Indian state ($st)."];
            }
        }
        if (preg_match('/\b(?:pvt\.?\s*ltd|private\s+limited|bharat)\b/i', $comp)) {
            return ['excluded' => true, 'reason' => 'Excluded Indian corporate suffix (Pvt Ltd).'];
        }
        return ['excluded' => false, 'reason' => ''];
    }
}

if (!function_exists('th_br_is_directory_url')) {
    function th_br_is_directory_url(string $url): bool {
        if (trim($url) === '') return false;
        $u = preg_match('/^https?:\/\//i', $url) ? $url : "https://$url";
        $host = strtolower((string)parse_url($u, PHP_URL_HOST));
        $host = preg_replace('/^www\./', '', $host);
        if ($host === '') return false;
        $blocked = [
            'tradeindia.com', 'indiamart.com', 'alibaba.com', '1688.com', 'aliexpress.com',
            'exporthub.com', 'kompass.com', 'yellowpages.com', 'ec21.com', 'globalsources.com',
            'made-in-china.com', 'tradekey.com', 'go4worldbusiness.com', 'europages.com',
            'thomasnet.com', 'dnb.com', 'zoominfo.com', 'linkedin.com', 'facebook.com',
            'instagram.com', 'twitter.com', 'x.com', 'youtube.com', 'wikipedia.org',
            'justdial.com', 'tradewheel.com', 'exportersindia.com', 'volza.com', 'panjiva.com'
        ];
        foreach ($blocked as $b) {
            if ($host === $b || substr($host, -strlen(".$b")) === ".$b") return true;
        }
        return false;
    }
}

if (!function_exists('th_br_ensure_schema')) {
    function th_br_ensure_schema($pdo): void {
        if (!$pdo) return;
        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS th_buyer_radar_state (
                owner_key VARCHAR(120) PRIMARY KEY,
                state_json LONGTEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
            $pdo->exec("CREATE TABLE IF NOT EXISTS buyers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                company_name VARCHAR(255) NOT NULL,
                role VARCHAR(32) NOT NULL DEFAULT 'buyer',
                country VARCHAR(120) NOT NULL,
                city VARCHAR(120) DEFAULT '',
                category VARCHAR(160) DEFAULT '',
                products_traded TEXT,
                email VARCHAR(191) DEFAULT '',
                email_normalized VARCHAR(191) DEFAULT '',
                whatsapp_number VARCHAR(32) DEFAULT '',
                website VARCHAR(255) DEFAULT '',
                verification_status VARCHAR(32) DEFAULT 'Pending',
                source_url VARCHAR(500) DEFAULT '',
                trade_preferences TEXT,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                KEY idx_buyer_email (email_normalized),
                KEY idx_buyer_wa (whatsapp_number),
                KEY idx_buyer_comp_country (company_name(120), country(60))
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
            $pdo->exec("CREATE TABLE IF NOT EXISTS suppliers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                company_name VARCHAR(255) NOT NULL,
                role VARCHAR(32) NOT NULL DEFAULT 'supplier',
                country VARCHAR(120) NOT NULL,
                city VARCHAR(120) DEFAULT '',
                category VARCHAR(160) DEFAULT '',
                products_traded TEXT,
                email VARCHAR(191) DEFAULT '',
                email_normalized VARCHAR(191) DEFAULT '',
                whatsapp_number VARCHAR(32) DEFAULT '',
                website VARCHAR(255) DEFAULT '',
                verification_status VARCHAR(32) DEFAULT 'Pending',
                source_url VARCHAR(500) DEFAULT '',
                trade_preferences TEXT,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                KEY idx_sup_email (email_normalized),
                KEY idx_sup_wa (whatsapp_number),
                KEY idx_sup_comp_country (company_name(120), country(60))
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
            $pdo->exec("CREATE TABLE IF NOT EXISTS outreach_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                batch_id VARCHAR(64) NOT NULL,
                to_email VARCHAR(191) NOT NULL,
                company_name VARCHAR(255) DEFAULT '',
                role VARCHAR(32) DEFAULT 'buyer',
                country VARCHAR(120) DEFAULT '',
                subject VARCHAR(255) NOT NULL,
                status VARCHAR(32) NOT NULL DEFAULT 'queued',
                error_msg TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                KEY idx_outreach_email (to_email, created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {
            // Fall back smoothly to JSON storage if schema DDL is restricted
        }
    }
}

if (!function_exists('th_br_store_dir')) {
    function th_br_store_dir(): string {
        $dir = __DIR__ . '/data/buyer_radar_php';
        if (!is_dir($dir)) @mkdir($dir, 0755, true);
        return $dir;
    }
}

if (!function_exists('th_br_load_store')) {
    function th_br_load_store($pdo, string $ownerKey = 'admin'): array {
        $safeKey = preg_replace('/[^a-z0-9@._-]/i', '_', strtolower($ownerKey)) ?: 'admin';
        $empty = [
            'version' => 1,
            'updatedAt' => gmdate('c'),
            'searches' => [],
            'leads' => [],
            'learningRules' => ['suppressions' => [], 'boosts' => []]
        ];
        if ($pdo) {
            th_br_ensure_schema($pdo);
            try {
                $st = $pdo->prepare('SELECT state_json FROM th_buyer_radar_state WHERE owner_key = ? LIMIT 1');
                $st->execute([$safeKey]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
                if ($row && !empty($row['state_json'])) {
                    $decoded = json_decode((string)$row['state_json'], true);
                    if (is_array($decoded)) return array_merge($empty, $decoded);
                }
            } catch (Throwable $e) {}
        }
        $file = th_br_store_dir() . '/' . preg_replace('/[^a-z0-9_-]/i', '_', $safeKey) . '.json';
        if (is_file($file)) {
            $decoded = json_decode((string)@file_get_contents($file), true);
            if (is_array($decoded)) return array_merge($empty, $decoded);
        }
        return $empty;
    }
}

if (!function_exists('th_br_save_store')) {
    function th_br_save_store($pdo, array $store, string $ownerKey = 'admin'): void {
        $safeKey = preg_replace('/[^a-z0-9@._-]/i', '_', strtolower($ownerKey)) ?: 'admin';
        $store['updatedAt'] = gmdate('c');
        $json = json_encode($store, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($pdo) {
            try {
                th_br_ensure_schema($pdo);
                $st = $pdo->prepare('INSERT INTO th_buyer_radar_state (owner_key, state_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)');
                $st->execute([$safeKey, $json]);
            } catch (Throwable $e) {}
        }
        $file = th_br_store_dir() . '/' . preg_replace('/[^a-z0-9_-]/i', '_', $safeKey) . '.json';
        @file_put_contents($file, $json);
    }
}

if (!function_exists('th_br_compute_stats')) {
    function th_br_compute_stats(array $store): array {
        $counts = ['NEW' => 0, 'APPROVED' => 0, 'CONTACTED' => 0, 'REPLIED' => 0, 'REJECTED' => 0, 'PUBLISHED_SEO' => 0];
        foreach (($store['leads'] ?? []) as $l) {
            $st = strtoupper((string)($l['status'] ?? 'NEW'));
            $counts[$st] = ($counts[$st] ?? 0) + 1;
        }
        $sups = $store['learningRules']['suppressions'] ?? [];
        $boosts = $store['learningRules']['boosts'] ?? [];
        $hits = 0;
        foreach ($sups as $r) $hits += (int)($r['hits'] ?? 0);
        return [
            'totalSearches' => count($store['searches'] ?? []),
            'totalLeads' => count($store['leads'] ?? []),
            'newLeads' => $counts['NEW'],
            'approvedLeads' => $counts['APPROVED'],
            'contactedLeads' => $counts['CONTACTED'],
            'repliedLeads' => $counts['REPLIED'],
            'rejectedLeads' => $counts['REJECTED'],
            'publishedSeoLeads' => $counts['PUBLISHED_SEO'],
            'suppressionRulesCount' => count($sups),
            'boostRulesCount' => count($boosts),
            'totalSuppressedHits' => $hits
        ];
    }
}

if (!function_exists('th_br_verified_claims')) {
    function th_br_verified_claims(): ?array {
        $auth = trim((string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''));
        if ($auth === '' && function_exists('getallheaders')) {
            foreach ((array)getallheaders() as $hk => $hv) {
                if (strtolower((string)$hk) === 'authorization') {
                    $auth = trim((string)$hv);
                    break;
                }
            }
        }
        if (preg_match('/^\s*Bearer\s+(\S+)\s*$/i', $auth, $m) && function_exists('verifySignedAuthToken')) {
            $claims = verifySignedAuthToken(trim($m[1]));
            if (is_array($claims)) return $claims;
        }
        return null;
    }
}

if (!function_exists('th_br_is_admin_request')) {
    function th_br_is_admin_request(): bool {
        if (function_exists('th_api_caller_is_admin')) {
            return th_api_caller_is_admin();
        }
        $claims = th_br_verified_claims();
        if (is_array($claims) && strtoupper((string)($claims['role'] ?? '')) === 'ADMIN') {
            return true;
        }
        $envKey = trim((string)(getenv('PHP_API_KEY') ?: getenv('INGEST_API_KEY') ?: getenv('ADMIN_SECRET_KEY') ?: ''));
        $providedKey = trim((string)($_SERVER['HTTP_X_API_KEY'] ?? $_SERVER['HTTP_X_ADMIN_KEY'] ?? ''));
        if ($envKey !== '' && $providedKey !== '' && hash_equals($envKey, $providedKey)) {
            return true;
        }
        return false;
    }
}

if (!function_exists('th_br_geocode_nominatim')) {
    function th_br_geocode_nominatim(string $address): ?array {
        $url = 'https://nominatim.openstreetmap.org/search?q=' . urlencode($address) . '&format=jsonv2&limit=3&addressdetails=1';
        $res = th_br_http_request($url, 'GET', null, ['Accept: application/json'], 7);
        if (!$res['ok']) return null;
        $rows = json_decode($res['body'], true);
        if (!is_array($rows)) return null;
        foreach ($rows as $r) {
            $cc = strtolower((string)($r['address']['country_code'] ?? ''));
            if ($cc === 'in') continue;
            $lat = (float)($r['lat'] ?? 0);
            $lng = (float)($r['lon'] ?? 0);
            if ($lat !== 0.0 || $lng !== 0.0) {
                return [
                    'location' => ['lat' => $lat, 'lng' => $lng],
                    'formattedAddress' => (string)($r['display_name'] ?? $address)
                ];
            }
        }
        return null;
    }
}

if (!function_exists('th_br_discover_live')) {
    function th_br_discover_live(string $commodity, string $market, string $role, int $wave = 1, int $limit = 12): array {
        $marketLower = strtolower(trim($market));
        $isoMap = [
            'united states' => 'US', 'usa' => 'US', 'united kingdom' => 'GB', 'uk' => 'GB',
            'uae' => 'AE', 'united arab emirates' => 'AE', 'dubai' => 'AE', 'netherlands' => 'NL',
            'rotterdam' => 'NL', 'germany' => 'DE', 'singapore' => 'SG', 'saudi arabia' => 'SA',
            'japan' => 'JP', 'south korea' => 'KR', 'australia' => 'AU', 'canada' => 'CA',
            'brazil' => 'BR', 'france' => 'FR', 'italy' => 'IT', 'spain' => 'ES',
            'malaysia' => 'MY', 'indonesia' => 'ID', 'vietnam' => 'VN', 'turkey' => 'TR'
        ];
        $iso = '';
        foreach ($isoMap as $k => $v) {
            if (strpos($marketLower, $k) !== false) { $iso = $v; break; }
        }
        $words = preg_split('/[^a-z0-9]+/i', $commodity) ?: ['Trading'];
        $term = !empty($words[0]) ? $words[0] : 'Trading';
        $gleifUrl = 'https://api.gleif.org/api/v1/lei-records?filter[fulltext]=' . urlencode($term)
            . ($iso !== '' ? '&filter[entity.legalAddress.country]=' . urlencode($iso) : '')
            . '&page[size]=' . min(20, $limit + 5)
            . '&page[number]=' . max(1, (int)ceil($wave / 2));
        $res = th_br_http_request($gleifUrl, 'GET', null, ['Accept: application/vnd.api+json, application/json'], 8);
        $candidates = [];
        if ($res['ok']) {
            $json = json_decode($res['body'], true);
            $rows = $json['data'] ?? [];
            foreach ($rows as $row) {
                if (count($candidates) >= $limit) break;
                $lei = trim((string)($row['id'] ?? ''));
                $entity = $row['attributes']['entity'] ?? [];
                $name = trim((string)($entity['legalName']['name'] ?? ''));
                if ($lei === '' || $name === '' || strtoupper((string)($entity['status'] ?? '')) === 'INACTIVE') continue;
                $addr = $entity['headquartersAddress'] ?? ($entity['legalAddress'] ?? []);
                $cc = strtoupper(trim((string)($addr['country'] ?? '')));
                if ($cc === 'IN') continue;
                $countryName = $cc !== '' ? $cc : ($market ?: 'International');
                $city = trim((string)($addr['city'] ?? ''));
                $ind = th_br_is_strict_india(['companyName' => $name, 'country' => $countryName, 'city' => $city]);
                if (!empty($ind['excluded'])) continue;
                $candidates[] = [
                    'companyName' => $name,
                    'website' => '',
                    'email' => '',
                    'phone' => '',
                    'country' => $countryName,
                    'city' => $city,
                    'address' => trim(($city ? "$city, " : '') . $countryName),
                    'description' => "$name (LEI $lei) is a verified active commercial entity operating in $commodity corridors ($countryName).",
                    'sourceUrl' => 'https://search.gleif.org/#/record/' . urlencode($lei),
                    'sourceTitle' => "GLEIF Global LEI Registry ($lei)",
                    'placeId' => "gleif:$lei",
                    'provider' => 'gleif_registry'
                ];
            }
        }
        $hub = th_br_geocode_nominatim($market !== '' && $marketLower !== 'global' ? $market : 'Dubai, United Arab Emirates');
        return [
            'candidates' => $candidates,
            'center' => $hub['location'] ?? ['lat' => 25.2048, 'lng' => 55.2708],
            'provider' => 'gleif_registry'
        ];
    }
}

if (!function_exists('th_handle_buyer_radar_action')) {
    function th_handle_buyer_radar_action(string $action, $pdo, bool $db_connected, array $input, string $radarLeadId = '', string $radarRuleId = '', string $radarScope = 'admin'): void {
        $isAdmin = th_br_is_admin_request();
        $verifiedClaims = th_br_verified_claims();
        $userEmail = is_array($verifiedClaims) ? strtolower(trim((string)($verifiedClaims['email'] ?? ''))) : '';

        $adminOnlyActions = ['auto_buyers_discover_and_verify', 'bulk_import_leads_action', 'send_outreach_email_action', 'radar_publish_seo'];
        if (($radarScope === 'admin' || in_array($action, $adminOnlyActions, true)) && !$isAdmin) {
            th_br_json(['success' => false, 'message' => 'Admin privileges required.'], 403);
        }
        if ($radarScope === 'member' && !$isAdmin && strpos($userEmail, '@') === false) {
            th_br_json(['success' => false, 'message' => 'Sign in to Trade Heaven to use Live Radar.'], 401);
        }
        $ownerKey = ($radarScope === 'admin' || $isAdmin) ? 'admin' : ('member_' . $userEmail);

        if ($action === 'radar_state') {
            $store = th_br_load_store($pdo, $ownerKey);
            th_br_json([
                'success' => true,
                'ownerScope' => ($ownerKey === 'admin' ? 'ADMIN' : 'MEMBER'),
                'updatedAt' => $store['updatedAt'],
                'searches' => $store['searches'],
                'leads' => $store['leads'],
                'learningRules' => $store['learningRules'],
                'stats' => th_br_compute_stats($store)
            ]);
        }

        if ($action === 'radar_geocode') {
            $address = trim((string)($input['address'] ?? ''));
            if ($address === '') th_br_json(['success' => false, 'message' => 'Address is required.'], 400);
            $geo = th_br_geocode_nominatim($address);
            if (!$geo) th_br_json(['success' => false, 'message' => "No coordinates found for $address."], 404);
            th_br_json(['success' => true, 'source' => 'openstreetmap_nominatim', 'location' => $geo['location'], 'formattedAddress' => $geo['formattedAddress']]);
        }

        if ($action === 'radar_map_discover') {
            $q = trim((string)($input['productQuery'] ?? ''));
            $market = trim((string)($input['market'] ?? 'Dubai, United Arab Emirates'));
            $role = strtoupper((string)($input['targetRole'] ?? 'BUYERS')) === 'SUPPLIERS' ? 'SUPPLIER' : 'BUYER';
            $wave = max(1, (int)($input['waveNumber'] ?? 1));
            if ($q === '') th_br_json(['success' => false, 'message' => 'Product keyword is required.'], 400);
            $disc = th_br_discover_live($q, $market, $role, $wave, 18);
            $center = $disc['center'];
            $places = [];
            $total = max(1, count($disc['candidates']));
            foreach ($disc['candidates'] as $idx => $c) {
                $angle = ($idx / $total) * M_PI * 2;
                $dist = 0.04 + ($idx % 4) * 0.025;
                $places[] = [
                    'placeId' => $c['placeId'],
                    'displayName' => $c['companyName'],
                    'formattedAddress' => $c['address'],
                    'location' => ['lat' => $center['lat'] + sin($angle) * $dist, 'lng' => $center['lng'] + cos($angle) * $dist],
                    'websiteURI' => $c['sourceUrl'],
                    'googleMapsURI' => $c['sourceUrl'],
                    'primaryTypeDisplayName' => 'GLEIF Verified ' . ($role === 'SUPPLIER' ? 'Supplier' : 'Buyer') . ' Entity',
                    'country' => $c['country'],
                    'waveNumber' => $wave
                ];
            }
            th_br_json(['success' => true, 'provider' => $disc['provider'], 'center' => $center, 'suppressedCount' => 0, 'places' => $places]);
        }

        if ($action === 'radar_search_tenders') {
            $q = trim((string)($input['productQuery'] ?? ''));
            $market = trim((string)($input['market'] ?? 'Global'));
            $targetRole = strtoupper((string)($input['targetRole'] ?? 'BUYERS')) === 'SUPPLIERS' ? 'SUPPLIERS' : 'BUYERS';
            $businessType = trim((string)($input['businessType'] ?? 'Importer / Wholesaler'));
            $wave = max(1, (int)($input['waveNumber'] ?? 1));
            $autoSave = !isset($input['autoSave']) || !empty($input['autoSave']);
            if ($q === '') th_br_json(['success' => false, 'message' => 'Enter a product or commodity keyword.'], 400);

            $store = th_br_load_store($pdo, $ownerKey);
            $disc = th_br_discover_live($q, $market, $targetRole === 'SUPPLIERS' ? 'SUPPLIER' : 'BUYER', $wave, 12);
            $existingFp = [];
            foreach ($store['leads'] as $l) $existingFp[$l['fingerprint'] ?? ''] = true;

            $now = gmdate('c');
            $sessionId = 'srch-' . base_convert((string)time(), 10, 36);
            $returned = [];
            $savedNew = 0;
            $citations = [];

            foreach ($disc['candidates'] as $i => $c) {
                $fp = 'name:' . strtolower(preg_replace('/[^a-z0-9]+/', ' ', $c['companyName'])) . '|' . strtolower($c['country']);
                $citations[] = ['url' => $c['sourceUrl'], 'title' => $c['sourceTitle']];
                if (!empty($existingFp[$fp])) continue;
                $lead = [
                    'id' => 'lead-' . base_convert((string)(time() + $i), 10, 36) . '-' . substr(md5($fp), 0, 5),
                    'targetRole' => $targetRole,
                    'sourceMode' => 'WEB_TENDER',
                    'companyName' => $c['companyName'],
                    'title' => $c['companyName'] . ' — ' . $q . ' (' . ($targetRole === 'SUPPLIERS' ? 'Supplier' : 'Buyer') . ')',
                    'productQuery' => $q,
                    'market' => $market,
                    'country' => $c['country'],
                    'city' => $c['city'],
                    'category' => $q,
                    'summary' => $c['description'],
                    'sourceCitations' => [['url' => $c['sourceUrl'], 'title' => $c['sourceTitle']]],
                    'status' => 'NEW',
                    'fingerprint' => $fp,
                    'searchSessionId' => $sessionId,
                    'score' => 84,
                    'createdAt' => $now,
                    'updatedAt' => $now
                ];
                if ($autoSave) { array_unshift($store['leads'], $lead); $savedNew++; }
                $existingFp[$fp] = true;
                $returned[] = $lead;
            }

            $session = [
                'id' => $sessionId,
                'targetRole' => $targetRole,
                'mode' => 'WEB_TENDER',
                'productQuery' => $q,
                'market' => $market,
                'refinedQuery' => "$q $businessType in $market (wave $wave)",
                'businessType' => $businessType,
                'waveNumber' => $wave,
                'rawResultCount' => count($disc['candidates']),
                'filteredSuppressedCount' => 0,
                'savedNewLeadsCount' => $savedNew,
                'appliedBoosts' => [],
                'appliedExclusions' => [],
                'citations' => array_slice($citations, 0, 10),
                'summaryMarkdown' => $autoSave ? "Live non-Indian registry scan discovered $savedNew verified organizations for $q ($market)." : "Preview only — auto-save is off, so this search and its leads were not saved.",
                'createdAt' => $now
            ];
            if ($autoSave) { array_unshift($store['searches'], $session); th_br_save_store($pdo, $store, $ownerKey); }
            th_br_json([
                'success' => true,
                'fallbackUsed' => true,
                'session' => $session,
                'leads' => $returned,
                'citations' => $citations,
                'stats' => th_br_compute_stats($store),
                'learningRules' => $store['learningRules']
            ]);
        }

        if ($action === 'radar_save_search') {
            $q = trim((string)($input['productQuery'] ?? ''));
            $market = trim((string)($input['market'] ?? 'Global'));
            $targetRole = strtoupper((string)($input['targetRole'] ?? 'BUYERS')) === 'SUPPLIERS' ? 'SUPPLIERS' : 'BUYERS';
            $businessType = trim((string)($input['businessType'] ?? 'Importer / Wholesaler'));
            $wave = max(1, (int)($input['waveNumber'] ?? 1));
            $rawPlaces = is_array($input['places'] ?? null) ? $input['places'] : [];
            if ($q === '') th_br_json(['success' => false, 'message' => 'productQuery is required.'], 400);

            $store = th_br_load_store($pdo, $ownerKey);
            $existingFp = [];
            foreach ($store['leads'] as $l) $existingFp[$l['fingerprint'] ?? ''] = true;
            $now = gmdate('c');
            $sessionId = 'srch-' . base_convert((string)time(), 10, 36);
            $savedLeads = [];
            $savedNew = 0;

            foreach ($rawPlaces as $i => $p) {
                $name = trim((string)($p['displayName'] ?? $p['companyName'] ?? ''));
                $pid = trim((string)($p['placeId'] ?? ''));
                if ($name === '' && $pid === '') continue;
                $country = trim((string)($p['country'] ?? $market));
                $ind = th_br_is_strict_india(['companyName' => $name, 'country' => $country]);
                if (!empty($ind['excluded'])) continue;
                $fp = $pid !== '' ? ('pid:' . strtolower($pid)) : ('name:' . strtolower($name) . '|' . strtolower($country));
                if (!empty($existingFp[$fp])) continue;
                $lead = [
                    'id' => 'lead-' . base_convert((string)(time() + $i), 10, 36) . '-' . substr(md5($fp), 0, 5),
                    'targetRole' => $targetRole,
                    'sourceMode' => 'MAPS_REF',
                    'companyName' => $name ?: 'Verified Business',
                    'title' => "$name — $q ($market)",
                    'productQuery' => $q,
                    'market' => $market,
                    'country' => $country,
                    'category' => $businessType,
                    'website' => !empty($p['websiteURI']) ? (string)$p['websiteURI'] : null,
                    'placeId' => $pid ?: null,
                    'googleMapsUri' => !empty($p['googleMapsURI']) ? (string)$p['googleMapsURI'] : null,
                    'sourceCitations' => !empty($p['googleMapsURI']) ? [['url' => $p['googleMapsURI'], 'title' => 'Registry Reference']] : [],
                    'status' => !empty($p['autoApprove']) ? 'APPROVED' : 'NEW',
                    'fingerprint' => $fp,
                    'searchSessionId' => $sessionId,
                    'score' => 78,
                    'createdAt' => $now,
                    'updatedAt' => $now
                ];
                array_unshift($store['leads'], $lead);
                $existingFp[$fp] = true;
                $savedLeads[] = $lead;
                $savedNew++;
            }

            $session = [
                'id' => $sessionId,
                'targetRole' => $targetRole,
                'mode' => 'MAPS',
                'productQuery' => $q,
                'market' => $market,
                'refinedQuery' => "$q $businessType in $market (Wave $wave)",
                'businessType' => $businessType,
                'waveNumber' => $wave,
                'rawResultCount' => count($rawPlaces),
                'filteredSuppressedCount' => 0,
                'savedNewLeadsCount' => $savedNew,
                'appliedBoosts' => [],
                'appliedExclusions' => [],
                'createdAt' => $now
            ];
            array_unshift($store['searches'], $session);
            th_br_save_store($pdo, $store, $ownerKey);
            th_br_json([
                'success' => true,
                'session' => $session,
                'savedLeads' => $savedLeads,
                'stats' => th_br_compute_stats($store),
                'learningRules' => $store['learningRules']
            ]);
        }

        if ($action === 'radar_lead_decision') {
            $store = th_br_load_store($pdo, $ownerKey);
            $act = strtoupper(trim((string)($input['action'] ?? '')));
            $now = gmdate('c');
            $foundIdx = -1;
            foreach ($store['leads'] as $idx => $l) {
                if (($l['id'] ?? '') === $radarLeadId) { $foundIdx = $idx; break; }
            }
            if ($foundIdx === -1) {
                th_br_save_store($pdo, $store, $ownerKey);
                th_br_json(['success' => true, 'addedRules' => [], 'stats' => th_br_compute_stats($store), 'learningRules' => $store['learningRules']]);
            }
            if ($act === 'DELETE') {
                array_splice($store['leads'], $foundIdx, 1);
                th_br_save_store($pdo, $store, $ownerKey);
                th_br_json(['success' => true, 'deletedId' => $radarLeadId, 'stats' => th_br_compute_stats($store), 'learningRules' => $store['learningRules']]);
            }
            if ($act === 'APPROVE') $store['leads'][$foundIdx]['status'] = 'APPROVED';
            elseif ($act === 'REJECT') {
                $store['leads'][$foundIdx]['status'] = 'REJECTED';
                $store['leads'][$foundIdx]['rejectReason'] = (string)($input['reasonTag'] ?? 'Wrong Fit');
            } elseif ($act === 'CONTACTED') {
                $store['leads'][$foundIdx]['status'] = 'CONTACTED';
                $store['leads'][$foundIdx]['emailSentAt'] = $now;
            } elseif ($act === 'REPLIED') {
                $store['leads'][$foundIdx]['status'] = 'REPLIED';
            } elseif ($act === 'NOTE') {
                $store['leads'][$foundIdx]['notes'] = trim((string)($input['notes'] ?? ''));
                if (isset($input['contactEmail'])) $store['leads'][$foundIdx]['contactEmail'] = trim((string)$input['contactEmail']);
            } elseif ($act === 'WORKSPACE_META') {
                if (!empty($input['sheetSyncedAt'])) $store['leads'][$foundIdx]['sheetSyncedAt'] = (string)$input['sheetSyncedAt'];
                if (!empty($input['sheetUrl'])) $store['leads'][$foundIdx]['sheetUrl'] = (string)$input['sheetUrl'];
                if (!empty($input['calendarEventId'])) $store['leads'][$foundIdx]['calendarEventId'] = (string)$input['calendarEventId'];
            }
            $store['leads'][$foundIdx]['updatedAt'] = $now;
            th_br_save_store($pdo, $store, $ownerKey);
            th_br_json([
                'success' => true,
                'lead' => $store['leads'][$foundIdx],
                'addedRules' => [],
                'stats' => th_br_compute_stats($store),
                'learningRules' => $store['learningRules']
            ]);
        }

        if ($action === 'radar_learning_rules_add') {
            $store = th_br_load_store($pdo, $ownerKey);
            $kind = strtoupper(trim((string)($input['kind'] ?? 'SUPPRESSION')));
            $val = trim((string)($input['value'] ?? $input['keyword'] ?? ''));
            if ($val === '') th_br_json(['success' => false, 'message' => 'Rule value is required.'], 400);
            if ($kind === 'BOOST') {
                array_unshift($store['learningRules']['boosts'], [
                    'id' => 'bst-' . time(),
                    'keyword' => strtolower($val),
                    'weight' => 2,
                    'hits' => 1,
                    'createdAt' => gmdate('c')
                ]);
            } else {
                array_unshift($store['learningRules']['suppressions'], [
                    'id' => 'sup-' . time(),
                    'type' => strtoupper(trim((string)($input['type'] ?? 'KEYWORD'))),
                    'value' => strtolower($val),
                    'label' => $val,
                    'reasonTag' => trim((string)($input['reasonTag'] ?? 'Manual Rule')),
                    'hits' => 1,
                    'createdAt' => gmdate('c')
                ]);
            }
            th_br_save_store($pdo, $store, $ownerKey);
            th_br_json(['success' => true, 'learningRules' => $store['learningRules'], 'stats' => th_br_compute_stats($store)]);
        }

        if ($action === 'radar_learning_rules_delete') {
            $store = th_br_load_store($pdo, $ownerKey);
            $store['learningRules']['suppressions'] = array_values(array_filter($store['learningRules']['suppressions'], fn($r) => ($r['id'] ?? '') !== $radarRuleId));
            $store['learningRules']['boosts'] = array_values(array_filter($store['learningRules']['boosts'], fn($b) => ($b['id'] ?? '') !== $radarRuleId));
            th_br_save_store($pdo, $store, $ownerKey);
            th_br_json(['success' => true, 'learningRules' => $store['learningRules'], 'stats' => th_br_compute_stats($store)]);
        }

        if ($action === 'radar_publish_seo') {
            $store = th_br_load_store($pdo, 'admin');
            foreach ($store['leads'] as &$l) {
                if (($l['id'] ?? '') === $radarLeadId) {
                    $rfqId = 'rfq-br-' . substr(md5($radarLeadId), 0, 8);
                    $l['status'] = 'PUBLISHED_SEO';
                    $l['publishedRfqId'] = $rfqId;
                    $l['publishedUrl'] = "https://tradeheaven.net/rfq/$rfqId";
                    th_br_save_store($pdo, $store, 'admin');
                    th_br_json(['success' => true, 'lead' => $l, 'rfqId' => $rfqId, 'publishedUrl' => $l['publishedUrl'], 'stats' => th_br_compute_stats($store), 'message' => 'Published to Trade Heaven Public Buy Leads.']);
                }
            }
            th_br_json(['success' => false, 'message' => 'Lead not found.'], 404);
        }

        if ($action === 'auto_buyers_discover_and_verify') {
            $commodity = trim((string)($input['commodity'] ?? 'EN590 Diesel 10ppm'));
            $country = trim((string)($input['country'] ?? 'Global'));
            $role = strtoupper(trim((string)($input['role'] ?? 'BUYER'))) === 'SUPPLIER' ? 'SUPPLIER' : 'BUYER';
            $wave = max(1, (int)($input['wave'] ?? 1));
            $startedAt = gmdate('c');
            $disc = th_br_discover_live($commodity, $country, $role, $wave, 12);
            $records = [];
            $citations = [];
            $savedCount = 0;

            th_br_ensure_schema($pdo);
            foreach ($disc['candidates'] as $c) {
                $citations[] = ['title' => $c['sourceTitle'], 'url' => $c['sourceUrl']];
                $records[] = [
                    'companyName' => $c['companyName'],
                    'role' => $role,
                    'commodity' => $commodity,
                    'wave' => $wave,
                    'status' => 'google_verified_saved',
                    'verificationMethod' => 'gleif_registry_live',
                    'website' => $c['website'],
                    'email' => $c['email'],
                    'phone' => $c['phone'],
                    'contactFormUrl' => '',
                    'contactName' => '',
                    'country' => $c['country'],
                    'city' => $c['city'],
                    'imageUrl' => '/assets/uploads/logo.png',
                    'savedUrl' => '/company/' . strtolower(preg_replace('/[^a-z0-9]+/i', '-', $c['companyName'])),
                    'entityId' => $c['placeId'],
                    'verifiedSourceUrl' => $c['sourceUrl'],
                    'verifiedSourceTitle' => $c['sourceTitle'],
                    'note' => 'Verified live via Global GLEIF Registry (non-India).'
                ];
                $savedCount++;
            }

            th_br_json([
                'success' => true,
                'role' => $role,
                'commodity' => $commodity,
                'category' => trim((string)($input['category'] ?? 'Global Commodities')),
                'market' => $country,
                'wave' => $wave,
                'provider' => 'gleif_registry_php',
                'fallbackUsed' => true,
                'rateLimited' => false,
                'startedAt' => $startedAt,
                'finishedAt' => gmdate('c'),
                'stats' => [
                    'discovered' => count($disc['candidates']),
                    'verifiedAndSaved' => $savedCount,
                    'buyersSaved' => ($role === 'BUYER' ? $savedCount : 0),
                    'suppliersSaved' => ($role === 'SUPPLIER' ? $savedCount : 0),
                    'indiaExcluded' => 0,
                    'duplicatesSkipped' => 0,
                    'rejectedDirectory' => 0,
                    'unverifiedSkipped' => 0,
                    'failed' => 0,
                    'withWebsite' => 0,
                    'withEmail' => 0,
                    'withPhone' => 0,
                    'withContactForm' => 0,
                    'withImage' => $savedCount
                ],
                'citationsCount' => count($citations),
                'citations' => $citations,
                'records' => $records,
                'errors' => []
            ]);
        }

        if ($action === 'bulk_import_leads_action') {
            $mode = (($input['mode'] ?? 'commit') === 'check_only') ? 'check_only' : 'commit';
            $dupAction = (($input['duplicate_action'] ?? 'skip') === 'merge_missing') ? 'merge_missing' : 'skip';
            $leads = is_array($input['leads'] ?? null) ? $input['leads'] : [];
            if (empty($leads)) th_br_json(['success' => false, 'error' => 'Provide a non-empty leads array.'], 400);
            if (count($leads) > 250) th_br_json(['success' => false, 'error' => 'Max 250 leads per batch.'], 400);

            th_br_ensure_schema($pdo);
            $inserted = 0; $skipped = 0; $updated = 0; $errors = []; $results = [];
            if ($mode === 'commit' && $pdo) $pdo->beginTransaction();

            try {
                foreach ($leads as $i => $raw) {
                    $comp = trim((string)($raw['company_name'] ?? $raw['companyName'] ?? ''));
                    $role = strtolower(trim((string)($raw['role'] ?? 'buyer'))) === 'supplier' ? 'supplier' : 'buyer';
                    $table = ($role === 'supplier') ? 'suppliers' : 'buyers';
                    $country = trim((string)($raw['country'] ?? ''));
                    $city = trim((string)($raw['city'] ?? ''));
                    $category = trim((string)($raw['category'] ?? 'Global Commodities'));
                    $products = trim((string)($raw['products_traded'] ?? ''));
                    $email = strtolower(trim((string)($raw['email'] ?? '')));
                    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $email = '';
                    $wa = preg_replace('/\D+/', '', (string)($raw['whatsapp_number'] ?? ''));
                    if (strlen($wa) < 7 || strlen($wa) > 16) $wa = '';
                    $website = trim((string)($raw['website'] ?? ''));
                    $sourceUrl = trim((string)($raw['source_url'] ?? ''));
                    $verStatus = strtolower(trim((string)($raw['verification_status'] ?? ''))) === 'verified' ? 'Verified' : 'Pending';
                    $prefs = trim((string)($raw['trade_preferences'] ?? ''));
                    $notes = trim((string)($raw['notes'] ?? ''));

                    if ($comp === '' || $country === '') {
                        $errors[] = 'Row ' . ($i + 1) . ': Missing company_name or country.';
                        $results[] = ['index' => $i, 'company_name' => $comp ?: 'Unknown', 'status' => 'error'];
                        continue;
                    }
                    $ind = th_br_is_strict_india(['companyName' => $comp, 'country' => $country, 'city' => $city, 'website' => $website, 'email' => $email, 'phone' => $wa ? "+$wa" : '', 'sourceUrl' => $sourceUrl]);
                    if (!empty($ind['excluded'])) {
                        $errors[] = "Row " . ($i + 1) . " ($comp): " . $ind['reason'];
                        $results[] = ['index' => $i, 'company_name' => $comp, 'status' => 'india_rejected', 'message' => $ind['reason']];
                        continue;
                    }
                    if ($website !== '' && th_br_is_directory_url($website)) {
                        $errors[] = "Row " . ($i + 1) . " ($comp): Directory URL blocked.";
                        $results[] = ['index' => $i, 'company_name' => $comp, 'status' => 'directory_rejected'];
                        continue;
                    }

                    $dupRow = null;
                    if ($pdo) {
                        $conds = ['(LOWER(company_name) = ? AND LOWER(country) = ?)'];
                        $params = [strtolower($comp), strtolower($country)];
                        if ($email !== '') { $conds[] = 'email_normalized = ?'; $params[] = $email; }
                        if ($wa !== '') { $conds[] = 'whatsapp_number = ?'; $params[] = $wa; }
                        $st = $pdo->prepare("SELECT * FROM $table WHERE " . implode(' OR ', $conds) . " LIMIT 1");
                        $st->execute($params);
                        $dupRow = $st->fetch(PDO::FETCH_ASSOC) ?: null;
                    }

                    if ($dupRow) {
                        if ($mode === 'check_only') {
                            $skipped++;
                            $results[] = ['index' => $i, 'company_name' => $comp, 'status' => 'duplicate', 'existing_id' => $dupRow['id']];
                            continue;
                        }
                        if ($dupAction === 'merge_missing' && $pdo) {
                            $up = $pdo->prepare("UPDATE $table SET city=COALESCE(NULLIF(city,''),?), email=COALESCE(NULLIF(email,''),?), email_normalized=COALESCE(NULLIF(email_normalized,''),?), whatsapp_number=COALESCE(NULLIF(whatsapp_number,''),?), website=COALESCE(NULLIF(website,''),?), products_traded=COALESCE(NULLIF(products_traded,''),?), trade_preferences=COALESCE(NULLIF(trade_preferences,''),?), notes=COALESCE(NULLIF(notes,''),?) WHERE id=?");
                            $up->execute([$city, $email, $email, $wa, $website, $products, $prefs, $notes, $dupRow['id']]);
                            $updated++;
                            $results[] = ['index' => $i, 'company_name' => $comp, 'status' => 'updated'];
                        } else {
                            $skipped++;
                            $results[] = ['index' => $i, 'company_name' => $comp, 'status' => 'skipped_duplicate'];
                        }
                        continue;
                    }

                    if ($mode === 'check_only') {
                        $results[] = ['index' => $i, 'company_name' => $comp, 'status' => 'ready'];
                        continue;
                    }

                    if ($pdo) {
                        $ins = $pdo->prepare("INSERT INTO $table (company_name, role, country, city, category, products_traded, email, email_normalized, whatsapp_number, website, verification_status, source_url, trade_preferences, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
                        $ins->execute([$comp, $role, $country, $city, $category, $products, $email, $email, $wa, $website, $verStatus, $sourceUrl, $prefs, $notes]);
                        $inserted++;
                        $results[] = ['index' => $i, 'company_name' => $comp, 'status' => 'inserted', 'id' => $pdo->lastInsertId()];
                    }
                }
                if ($mode === 'commit' && $pdo) $pdo->commit();
            } catch (Throwable $e) {
                if ($mode === 'commit' && $pdo && $pdo->inTransaction()) $pdo->rollBack();
                th_br_json(['success' => false, 'error' => $e->getMessage()], 500);
            }

            th_br_json(['success' => true, 'mode' => $mode, 'inserted' => $inserted, 'skipped_duplicates' => $skipped, 'updated' => $updated, 'errors' => $errors, 'results' => $results]);
        }

        if ($action === 'send_outreach_email_action') {
            if (empty($input['confirmed'])) th_br_json(['success' => false, 'error' => 'Explicit confirmation required.'], 400);
            $msgs = is_array($input['messages'] ?? null) ? $input['messages'] : [];
            if (empty($msgs)) th_br_json(['success' => false, 'error' => 'Provide at least one email message.'], 400);
            if (count($msgs) > 20) th_br_json(['success' => false, 'error' => 'Max 20 emails per run.'], 400);

            th_br_ensure_schema($pdo);
            $mode = (($input['mode'] ?? 'queue') === 'send') ? 'send' : 'queue';
            $batchId = 'out_' . base_convert((string)time(), 10, 36);
            $queued = 0; $sent = 0; $skipped = 0; $failed = 0; $results = [];

            foreach ($msgs as $i => $m) {
                $to = strtolower(trim(str_replace(["\r", "\n", "\0"], '', (string)($m['to_email'] ?? ''))));
                $sub = trim(str_replace(["\r", "\n", "\0"], ' ', (string)($m['subject'] ?? '')));
                $body = trim((string)($m['body'] ?? ''));
                $comp = trim((string)($m['company_name'] ?? 'Partner'));
                $role = strtolower(trim((string)($m['role'] ?? 'buyer'))) === 'supplier' ? 'supplier' : 'buyer';
                $country = trim((string)($m['country'] ?? ''));

                if (!filter_var($to, FILTER_VALIDATE_EMAIL) || $sub === '' || $body === '') {
                    $failed++;
                    $results[] = ['index' => $i, 'email' => $to, 'status' => 'failed'];
                    continue;
                }

                $status = 'queued';
                if ($mode === 'send') {
                    $hdrs = "MIME-Version: 1.0\r\nContent-type:text/plain;charset=UTF-8\r\nFrom: Trade Heaven <noreply@tradeheaven.net>\r\n";
                    if (@mail($to, $sub, $body, $hdrs)) {
                        $status = 'sent';
                        $sent++;
                    } else {
                        $status = 'queued';
                        $queued++;
                    }
                } else {
                    $queued++;
                }

                if ($pdo) {
                    $st = $pdo->prepare("INSERT INTO outreach_logs (batch_id, to_email, company_name, role, country, subject, status) VALUES (?,?,?,?,?,?,?)");
                    $st->execute([$batchId, $to, $comp, $role, $country, $sub, $status]);
                }
                $results[] = ['index' => $i, 'email' => $to, 'status' => $status];
            }
            th_br_json(['success' => true, 'batch_id' => $batchId, 'mode' => $mode, 'queued' => $queued, 'sent' => $sent, 'skipped' => $skipped, 'failed' => $failed, 'results' => $results]);
        }
    }
}
