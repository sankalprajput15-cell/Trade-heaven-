<?php
/**
 * Trade Heaven — Dynamic PHP 8+ Sitemap Engine & Shared SEO Data Loader
 * Runs natively on BigRock Apache + PHP 8+ + MySQL with graceful JSON fallback.
 *
 * Serves:
 *   /sitemap.xml                       (7-child sitemapindex)
 *   /sitemap-core.xml
 *   /sitemap-categories.xml
 *   /sitemap-companies.xml
 *   /sitemap-products.xml
 *   /sitemap-suppliers-by-country.xml
 *   /sitemap-rfqs.xml
 *   /image-sitemap.xml
 *
 * Define TH_SEO_LIB_ONLY before requiring this file from seo-router.php to
 * reuse the exact same entity loader, slugger, overview builder, and PII redactor.
 */

if (!defined('TH_CANONICAL_ORIGIN')) {
    define('TH_CANONICAL_ORIGIN', 'https://tradeheaven.net');
}

if (!defined('TH_EN590_HUB_PATH')) {
    define('TH_EN590_HUB_PATH', '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar');
}

if (!function_exists('th_seo_excluded_admin_ids')) {
    function th_seo_excluded_admin_ids(): array {
        return ['user-admin-root', 'user-admin-sankalp'];
    }
}

if (!function_exists('th_seo_slugify')) {
    function th_seo_slugify(string $raw, string $fallback = 'item'): string {
        $s = trim($raw);
        if ($s === '') return $fallback;
        if (function_exists('iconv')) {
            $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
            if ($t !== false && $t !== '') $s = $t;
        }
        $s = strtolower($s);
        $s = preg_replace('/[^a-z0-9]+/', '-', $s);
        $s = trim((string)$s, '-');
        if ($s === '') return $fallback;
        if (strlen($s) > 100) {
            $s = rtrim(substr($s, 0, 100), '-');
        }
        return $s !== '' ? $s : $fallback;
    }
}

if (!function_exists('th_seo_title_case')) {
    function th_seo_title_case(string $slug): string {
        $parts = array_filter(explode('-', str_replace('_', '-', trim($slug))));
        $out = [];
        $acronyms = ['usa' => 'USA', 'us' => 'US', 'uk' => 'UK', 'uae' => 'UAE', 'eu' => 'EU', 'rfq' => 'RFQ', 'en590' => 'EN590', 'icumsa' => 'ICUMSA', 'b2b' => 'B2B', 'fob' => 'FOB', 'cif' => 'CIF', 'moq' => 'MOQ'];
        foreach ($parts as $p) {
            $lp = strtolower($p);
            $out[] = $acronyms[$lp] ?? ucfirst($lp);
        }
        return implode(' ', $out);
    }
}

if (!function_exists('th_seo_fit_title')) {
    // Strictly keep HTML <title> <= 60 characters, word-boundary trimmed before suffix.
    function th_seo_fit_title(string $rawTitle, string $suffix = ' | Trade Heaven', int $max = 60): string {
        $clean = trim((string)preg_replace('/\s+/', ' ', strip_tags($rawTitle)));
        $clean = (string)preg_replace('/\s*\|\s*Trade Heaven$/i', '', $clean);
        $clean = (string)preg_replace('/\bAgriculture\s+Food\b/i', 'Agriculture & Food', $clean);
        $clean = trim($clean, " \t\n\r\0\x0B|-–—");
        if ($clean === '') return 'Trade Heaven — Global B2B Marketplace';
        $full = $clean . $suffix;
        $lenFn = function_exists('mb_strlen') ? 'mb_strlen' : 'strlen';
        $subFn = function_exists('mb_substr') ? 'mb_substr' : 'substr';
        $rposFn = function_exists('mb_strrpos') ? 'mb_strrpos' : 'strrpos';
        if ($lenFn($full) <= $max) return $full;
        $budget = $max - $lenFn($suffix);
        if ($budget < 12) return $subFn($full, 0, $max);
        $cut = $subFn($clean, 0, $budget);
        $sp = $rposFn($cut, ' ');
        if ($sp !== false && $sp >= 14) {
            $cut = $subFn($cut, 0, $sp);
        }
        $cut = rtrim($cut, " ,;:-–—&|(");
        return $cut . $suffix;
    }
}

if (!function_exists('th_seo_clean_region_label')) {
    // Normalize duplicated state/country labels and avoid inland fabricated terminal names.
    function th_seo_clean_region_label(string $raw): string {
        static $usStates = [
            'AL' => 'Alabama', 'AK' => 'Alaska', 'AZ' => 'Arizona', 'AR' => 'Arkansas', 'CA' => 'California',
            'CO' => 'Colorado', 'CT' => 'Connecticut', 'DE' => 'Delaware', 'FL' => 'Florida', 'GA' => 'Georgia',
            'HI' => 'Hawaii', 'ID' => 'Idaho', 'IL' => 'Illinois', 'IN' => 'Indiana', 'IA' => 'Iowa',
            'KS' => 'Kansas', 'KY' => 'Kentucky', 'LA' => 'Louisiana', 'ME' => 'Maine', 'MD' => 'Maryland',
            'MA' => 'Massachusetts', 'MI' => 'Michigan', 'MN' => 'Minnesota', 'MS' => 'Mississippi', 'MO' => 'Missouri',
            'MT' => 'Montana', 'NE' => 'Nebraska', 'NV' => 'Nevada', 'NH' => 'New Hampshire', 'NJ' => 'New Jersey',
            'NM' => 'New Mexico', 'NY' => 'New York', 'NC' => 'North Carolina', 'ND' => 'North Dakota', 'OH' => 'Ohio',
            'OK' => 'Oklahoma', 'OR' => 'Oregon', 'PA' => 'Pennsylvania', 'RI' => 'Rhode Island', 'SC' => 'South Carolina',
            'SD' => 'South Dakota', 'TN' => 'Tennessee', 'TX' => 'Texas', 'UT' => 'Utah', 'VT' => 'Vermont',
            'VA' => 'Virginia', 'WA' => 'Washington', 'WV' => 'West Virginia', 'WI' => 'Wisconsin', 'WY' => 'Wyoming',
        ];
        $s = trim($raw);
        if ($s === '') return '';
        $s = (string)preg_replace('/\bMissouri\s+Export\s+Terminal\b/i', '', $s);
        $s = (string)preg_replace('/\bAbuja\s+FCT\s+Export\s+Terminal\b/i', '', $s);
        if (preg_match('/^([A-Z]{2})\s*,\s*United\s+States\s*-\s*\1$/i', $s, $m)) {
            $code = strtoupper($m[1]);
            $stName = $usStates[$code] ?? $code;
            return $stName . ', United States';
        }
        if (preg_match('/^United\s+States\s*-\s*([A-Z]{2})$/i', $s, $m)) {
            $code = strtoupper($m[1]);
            return ($usStates[$code] ?? $code) . ', United States';
        }
        if (isset($usStates[strtoupper($s)])) {
            return $usStates[strtoupper($s)];
        }
        return trim((string)preg_replace('/\s{2,}/', ' ', $s));
    }
}

if (!function_exists('th_seo_normalize_country')) {
    function th_seo_normalize_country(string $country = '', string $countryCode = ''): array {
        static $map = [
            'us' => 'united-states', 'usa' => 'united-states', 'united states' => 'united-states', 'united states of america' => 'united-states', 'u.s.' => 'united-states', 'u.s.a.' => 'united-states',
            'uk' => 'united-kingdom', 'gb' => 'united-kingdom', 'united kingdom' => 'united-kingdom', 'great britain' => 'united-kingdom', 'england' => 'united-kingdom',
            'uae' => 'united-arab-emirates', 'ae' => 'united-arab-emirates', 'united arab emirates' => 'united-arab-emirates', 'dubai' => 'united-arab-emirates',
            'cn' => 'china', 'china' => 'china', 'prc' => 'china',
            'in' => 'india', 'india' => 'india',
            'de' => 'germany', 'germany' => 'germany',
            'fr' => 'france', 'france' => 'france',
            'it' => 'italy', 'italy' => 'italy',
            'es' => 'spain', 'spain' => 'spain',
            'nl' => 'netherlands', 'netherlands' => 'netherlands', 'holland' => 'netherlands',
            'be' => 'belgium', 'belgium' => 'belgium',
            'ca' => 'canada', 'canada' => 'canada',
            'au' => 'australia', 'australia' => 'australia',
            'nz' => 'new-zealand', 'new zealand' => 'new-zealand',
            'br' => 'brazil', 'brazil' => 'brazil',
            'mx' => 'mexico', 'mexico' => 'mexico',
            'tr' => 'turkey', 'turkey' => 'turkey', 'turkiye' => 'turkey',
            'sa' => 'saudi-arabia', 'saudi arabia' => 'saudi-arabia', 'ksa' => 'saudi-arabia',
            'qa' => 'qatar', 'qatar' => 'qatar',
            'om' => 'oman', 'oman' => 'oman',
            'sg' => 'singapore', 'singapore' => 'singapore',
            'my' => 'malaysia', 'malaysia' => 'malaysia',
            'id' => 'indonesia', 'indonesia' => 'indonesia',
            'th' => 'thailand', 'thailand' => 'thailand',
            'vn' => 'vietnam', 'vietnam' => 'vietnam',
            'ph' => 'philippines', 'philippines' => 'philippines',
            'jp' => 'japan', 'japan' => 'japan',
            'kr' => 'south-korea', 'south korea' => 'south-korea', 'korea' => 'south-korea',
            'za' => 'south-africa', 'south africa' => 'south-africa',
            'gh' => 'ghana', 'ghana' => 'ghana',
            'ng' => 'nigeria', 'nigeria' => 'nigeria',
            'eg' => 'egypt', 'egypt' => 'egypt',
            'ke' => 'kenya', 'kenya' => 'kenya',
            'ma' => 'morocco', 'morocco' => 'morocco',
            'pk' => 'pakistan', 'pakistan' => 'pakistan',
            'bd' => 'bangladesh', 'bangladesh' => 'bangladesh',
            'lk' => 'sri-lanka', 'sri lanka' => 'sri-lanka',
            'ru' => 'russia', 'russia' => 'russia',
            'kz' => 'kazakhstan', 'kazakhstan' => 'kazakhstan',
            'pl' => 'poland', 'poland' => 'poland',
            'ch' => 'switzerland', 'switzerland' => 'switzerland',
            'se' => 'sweden', 'sweden' => 'sweden',
            'no' => 'norway', 'norway' => 'norway',
            'dk' => 'denmark', 'denmark' => 'denmark',
            'pt' => 'portugal', 'portugal' => 'portugal',
            'gr' => 'greece', 'greece' => 'greece',
            'cl' => 'chile', 'chile' => 'chile',
            'co' => 'colombia', 'colombia' => 'colombia',
            'ar' => 'argentina', 'argentina' => 'argentina',
            'pe' => 'peru', 'peru' => 'peru',
            'ec' => 'ecuador', 'ecuador' => 'ecuador',
            'cm' => 'cameroon', 'cameroon' => 'cameroon',
            'ci' => 'cote-divoire', 'ivory coast' => 'cote-divoire',
            'tw' => 'taiwan', 'taiwan' => 'taiwan',
            'hk' => 'hong-kong', 'hong kong' => 'hong-kong',
            'il' => 'israel', 'israel' => 'israel',
            'jo' => 'jordan', 'jordan' => 'jordan',
            'kw' => 'kuwait', 'kuwait' => 'kuwait',
            'bh' => 'bahrain', 'bahrain' => 'bahrain',
        ];
        // Strip parenthetical street addresses (e.g., "United States (1521 north 9th street...)") and comma suffixes
        $clean = preg_replace('/\s*\([^)]*\)\s*/', ' ', $country);
        $clean = preg_replace('/\bUnited\s+States\s*-\s*Singapore\b/i', 'United States', (string)$clean);
        $clean = preg_replace('/\s*,.*$/', '', (string)$clean);
        $clean = trim((string)preg_replace('/\s{2,}/', ' ', (string)$clean));
        $lower = strtolower($clean);
        $code = strtolower(trim($countryCode));

        if ($lower !== '' && isset($map[$lower])) {
            $slug = $map[$lower];
            return ['label' => th_seo_title_case($slug), 'slug' => $slug];
        }
        if ($code !== '' && isset($map[$code])) {
            $slug = $map[$code];
            return ['label' => th_seo_title_case($slug), 'slug' => $slug];
        }
        if ($clean !== '' && strcasecmp($clean, 'global') !== 0 && strcasecmp($clean, 'international') !== 0) {
            return ['label' => $clean, 'slug' => th_seo_slugify($clean, 'global')];
        }
        return ['label' => 'Global', 'slug' => 'global'];
    }
}

if (!function_exists('th_seo_clean_doubled_company')) {
    function th_seo_clean_doubled_company(string $raw): string {
        $out = trim($raw);
        if ($out === '') return '';
        for ($i = 0; $i < 2; $i++) {
            $out = (string)preg_replace('/\b(Pty\s+Ltd|Co\.?\s+Ltd)\s+Ltd\b/i', '$1', $out);
            $out = (string)preg_replace('/\b(Corp|Inc|LLC|Co|Ltd|GmbH|S\.A\.|Plc|Group|Holding|Limited)\s+\1\b/i', '$1', $out);
        }
        return trim((string)preg_replace('/\s{2,}/', ' ', $out));
    }
}

if (!function_exists('th_seo_sanitize_company_location')) {
    function th_seo_sanitize_company_location(string $name = '', string $city = '', string $country = ''): array {
        static $cityCountryMap = [
            'houston' => ['country' => 'United States', 'rx' => '/^(united\s*states|usa?|u\.s\.a?\.)$/i'],
            'new york' => ['country' => 'United States', 'rx' => '/^(united\s*states|usa?|u\.s\.a?\.)$/i'],
            'los angeles' => ['country' => 'United States', 'rx' => '/^(united\s*states|usa?|u\.s\.a?\.)$/i'],
            'singapore' => ['country' => 'Singapore', 'rx' => '/^singapore$/i'],
            'yokohama' => ['country' => 'Japan', 'rx' => '/^japan$/i'],
            'tokyo' => ['country' => 'Japan', 'rx' => '/^japan$/i'],
            'osaka' => ['country' => 'Japan', 'rx' => '/^japan$/i'],
            'jubail' => ['country' => 'Saudi Arabia', 'rx' => '/^(saudi\s*arabia|ksa)$/i'],
            'yanbu' => ['country' => 'Saudi Arabia', 'rx' => '/^(saudi\s*arabia|ksa)$/i'],
            'dammam' => ['country' => 'Saudi Arabia', 'rx' => '/^(saudi\s*arabia|ksa)$/i'],
            'newcastle' => ['country' => 'Australia', 'rx' => '/^australia$/i'],
            'rotterdam' => ['country' => 'Netherlands', 'rx' => '/^(netherlands|holland)$/i'],
            'fujairah' => ['country' => 'UAE', 'rx' => '/^(uae|united\s*arab\s*emirates)$/i'],
            'dubai' => ['country' => 'UAE', 'rx' => '/^(uae|united\s*arab\s*emirates)$/i'],
            'jebel ali' => ['country' => 'UAE', 'rx' => '/^(uae|united\s*arab\s*emirates)$/i'],
            'zurich' => ['country' => 'Switzerland', 'rx' => '/^switzerland$/i'],
            'geneva' => ['country' => 'Switzerland', 'rx' => '/^switzerland$/i'],
            'hamburg' => ['country' => 'Germany', 'rx' => '/^germany$/i'],
            'busan' => ['country' => 'South Korea', 'rx' => '/^(south\s*korea|korea)$/i'],
            'yeosu' => ['country' => 'South Korea', 'rx' => '/^(south\s*korea|korea)$/i'],
            'seoul' => ['country' => 'South Korea', 'rx' => '/^(south\s*korea|korea)$/i'],
            'qingdao' => ['country' => 'China', 'rx' => '/^china$/i'],
            'richards bay' => ['country' => 'South Africa', 'rx' => '/^south\s*africa$/i'],
            'vostochny' => ['country' => 'Russia', 'rx' => '/^(russia|russian\s*federation)$/i'],
            'kozmino' => ['country' => 'Russia', 'rx' => '/^(russia|russian\s*federation)$/i'],
            'puerto bolivar' => ['country' => 'Colombia', 'rx' => '/^colombia$/i'],
            'kalimantan' => ['country' => 'Indonesia', 'rx' => '/^indonesia$/i'],
            'jakarta' => ['country' => 'Indonesia', 'rx' => '/^indonesia$/i'],
            'oslo' => ['country' => 'Norway', 'rx' => '/^norway$/i'],
            'valencia' => ['country' => 'Spain', 'rx' => '/^spain$/i'],
            'genoa' => ['country' => 'Italy', 'rx' => '/^italy$/i'],
            'marseille' => ['country' => 'France', 'rx' => '/^france$/i'],
            'istanbul' => ['country' => 'Turkey', 'rx' => '/^(turkey|turkiye)$/i'],
            'valparaiso' => ['country' => 'Chile', 'rx' => '/^chile$/i'],
            'guayaquil' => ['country' => 'Ecuador', 'rx' => '/^ecuador$/i'],
            'accra' => ['country' => 'Ghana', 'rx' => '/^ghana$/i'],
            'lima' => ['country' => 'Peru', 'rx' => '/^peru$/i'],
            'entebbe' => ['country' => 'Uganda', 'rx' => '/^uganda$/i'],
            'abidjan' => ['country' => 'Ivory Coast', 'rx' => '/^(ivory\s*coast|cote\s*d.?ivoire)$/i'],
            'dar es salaam' => ['country' => 'Tanzania', 'rx' => '/^tanzania$/i'],
            'lagos' => ['country' => 'Nigeria', 'rx' => '/^nigeria$/i'],
            'ho chi minh' => ['country' => 'Vietnam', 'rx' => '/^vietnam$/i'],
            'kochi' => ['country' => 'India', 'rx' => '/^india$/i'],
            'mombasa' => ['country' => 'Kenya', 'rx' => '/^kenya$/i'],
            'toamasina' => ['country' => 'Madagascar', 'rx' => '/^madagascar$/i'],
            'port moresby' => ['country' => 'Papua New Guinea', 'rx' => '/^papua\s*new\s*guinea$/i'],
            'vancouver' => ['country' => 'Canada', 'rx' => '/^canada$/i'],
            'london gateway' => ['country' => 'United Kingdom', 'rx' => '/^(uk|united\s*kingdom|great\s*britain)$/i'],
            'london' => ['country' => 'United Kingdom', 'rx' => '/^(uk|united\s*kingdom|great\s*britain)$/i'],
            'warwickshire' => ['country' => 'United Kingdom', 'rx' => '/^(uk|united\s*kingdom|great\s*britain)$/i'],
            'mangistau' => ['country' => 'Kazakhstan', 'rx' => '/^kazakhstan$/i'],
            'kulsary' => ['country' => 'Kazakhstan', 'rx' => '/^kazakhstan$/i'],
            'almaty' => ['country' => 'Kazakhstan', 'rx' => '/^kazakhstan$/i'],
        ];
        $cName = th_seo_clean_doubled_company($name);
        $cCity = trim((string)preg_replace('/\s{2,}/', ' ', $city));
        $cCountry = trim((string)preg_replace('/\s{2,}/', ' ', preg_replace('/United\s+States\s*-\s*Singapore/i', 'United States', $country)));
        $cityLower = strtolower($cCity);
        if ($cityLower !== '') {
            foreach ($cityCountryMap as $ck => $rule) {
                if ($cityLower === $ck || strpos($cityLower, $ck . ',') === 0 || strpos($cityLower, $ck . ' ') === 0 || strpos($cityLower, ' ' . $ck) !== false) {
                    if ($cCountry === '' || !preg_match($rule['rx'], $cCountry)) {
                        $cCountry = $rule['country'];
                        if ($ck === 'singapore') $cCity = 'Singapore';
                    }
                    break;
                }
            }
        }
        return ['name' => $cName, 'city' => $cCity, 'country' => $cCountry];
    }
}

if (!function_exists('th_seo_normalize_industry_sector')) {
    function th_seo_normalize_industry_sector(string $cat): string {
        $s = trim($cat);
        if ($s === '') return 'General Wholesale';
        $l = strtolower($s);
        if (strpos($l, 'solar') !== false || strpos($l, 'renewable') !== false) return 'Solar & Renewable Energy';
        if (strpos($l, 'machinery') !== false || strpos($l, 'excavation') !== false || strpos($l, 'elevator') !== false || strpos($l, 'escalator') !== false || strpos($l, 'power plant') !== false || strpos($l, 'welding') !== false || strpos($l, 'refrigeration') !== false || strpos($l, 'heating, air') !== false || strpos($l, 'pollution control') !== false || strpos($l, 'marine equipment') !== false) return 'Machinery & Industrial Equipment';
        if (strpos($l, 'automotive') !== false || strpos($l, 'vehicle') !== false || strpos($l, 'tire') !== false || strpos($l, 'rail, auto') !== false) return 'Vehicles & Automotive';
        if (strpos($l, 'transportation & logistics') !== false || strpos($l, 'business & consulting') !== false || strpos($l, 'services -') !== false || strpos($l, 'computer software') !== false || strpos($l, 'information database') !== false) return 'Business Services & Logistics';
        if (strpos($l, 'fuel') !== false || strpos($l, 'petroleum') !== false || strpos($l, 'energy') === 0) return 'Energy & Petroleum';
        if (strpos($l, 'metal') !== false || strpos($l, 'metallurgy') !== false || strpos($l, 'mining') !== false || strpos($l, 'mineral') !== false || strpos($l, 'scrap') !== false || strpos($l, 'recycled') !== false || strpos($l, 'non metallic') !== false) return 'Metals, Minerals & Metallurgy';
        if (strpos($l, 'chemical') !== false || strpos($l, 'polymer') !== false || strpos($l, 'plastic') !== false || strpos($l, 'rubber') !== false || strpos($l, 'incense raw') !== false) return 'Chemicals, Plastics & Polymers';
        if (strpos($l, 'electronic') !== false || strpos($l, 'electrical') !== false || strpos($l, 'semiconductor') !== false || strpos($l, 'lighting') !== false || strpos($l, 'photographic') !== false) return 'Electronics & Electrical';
        if (strpos($l, 'medical') !== false || strpos($l, 'health') !== false || strpos($l, 'cosmetics') !== false || strpos($l, 'toiletries') !== false || strpos($l, 'hygiene') !== false) return 'Medical, Health & Beauty';
        if (strpos($l, 'leather') !== false || strpos($l, 'apparel') !== false || strpos($l, 'textile') !== false || strpos($l, 'garment') !== false || strpos($l, 'footwear') !== false || strpos($l, 'jute') !== false) return 'Apparel, Textiles & Leather';
        if (strpos($l, 'agriculture') !== false || strpos($l, 'agro') !== false || strpos($l, 'food') !== false || strpos($l, 'beverage') !== false || strpos($l, 'fish') !== false || strpos($l, 'livestock') !== false || strpos($l, 'farm') !== false || strpos($l, 'horticulture') !== false || strpos($l, 'pet care') !== false || $l === 'bamboo & agricultural') return 'Agriculture & Food';
        if (strpos($l, 'construction') !== false || strpos($l, 'building') !== false || strpos($l, 'builder') !== false || strpos($l, 'cement') !== false || strpos($l, 'glass & ceramic') !== false || strpos($l, 'raw wood') !== false || strpos($l, 'wood & bamboo') !== false || strpos($l, 'bamboo & wood') !== false || strpos($l, 'carpets, mats') !== false) return 'Construction & Building Materials';
        if (strpos($l, 'packaging') !== false || strpos($l, 'paper') !== false || strpos($l, 'office') !== false || strpos($l, 'printing') !== false || strpos($l, 'books') !== false) return 'Packaging, Paper & Office';
        if (strpos($l, 'tools') !== false || strpos($l, 'hardware') !== false || strpos($l, 'industrial') !== false || strpos($l, 'commercial') !== false || strpos($l, 'safety & security') !== false || strpos($l, 'lab equipment') !== false) return 'Industrial Supplies & Hardware';
        if (strpos($l, 'hotel') !== false || strpos($l, 'hospitality') !== false || strpos($l, 'home') !== false || strpos($l, 'furniture') !== false || strpos($l, 'garden') !== false || strpos($l, 'appliance') !== false || strpos($l, 'gifts') !== false || strpos($l, 'handicrafts') !== false || strpos($l, 'arts & antiques') !== false || strpos($l, 'gems') !== false || strpos($l, 'fitness') !== false || strpos($l, 'household') !== false || strpos($l, 'pets & pet') !== false || strpos($l, 'bar accessories') !== false) return 'Home, Hospitality & Consumer Goods';
        return $s;
    }
}

if (!function_exists('th_seo_strip_street_address')) {
    function th_seo_strip_street_address(string $raw): string {
        $text = preg_replace('/\s*\([^)]*\d+[^)]*\)\s*/', ' ', $raw);
        $text = preg_replace('/\b\d{1,6}\s+(?:north|south|east|west|n\.?|s\.?|e\.?|w\.?)?\s*[a-z0-9\s]{1,28}\s+(?:street|st\.?|avenue|ave\.?|road|rd\.?|boulevard|blvd\.?|drive|dr\.?|lane|ln\.?|way|suite|ste\.?|apt\.?|floor|fl\.?|p\.?o\.?\s*box)\b[^.,;\n]*/i', '[location verified]', (string)$text);
        return trim((string)preg_replace('/\s{2,}/', ' ', (string)$text));
    }
}

if (!function_exists('th_seo_redact_pii')) {
    function th_seo_redact_pii($raw, array $extraNames = []): string {
        $text = trim((string)($raw ?? ''));
        if ($text === '') return '';
        // Strip emails
        $text = preg_replace('/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/', '[redacted email]', $text);
        // Strip WhatsApp / WeChat / Telegram / Skype / Viber / Signal handles
        $text = preg_replace('/\b(?:whatsapp|wa|wechat|weixin|telegram|tg|skype|viber|signal)\s*(?:no\.?|number|id|:|#|-)?\s*[:=@]?\s*(?:\+?\d[\d\s().\-]{6,}\d|@?[a-zA-Z0-9._\-]{3,})/i', '[contact redacted]', (string)$text);
        // Strip phone numbers (7-15 digits)
        $text = preg_replace_callback('/(?:\+?\d{1,3}[\s.\-]?)?(?:\(?\d{2,4}\)?[\s.\-]?)\d{3,4}[\s.\-]?\d{3,4}(?:[\s.\-]?\d{1,4})?\b/', function($m) {
            $digits = preg_replace('/\D/', '', $m[0]);
            return (strlen($digits) >= 7 && strlen($digits) <= 15) ? '[redacted phone]' : $m[0];
        }, (string)$text);
        // Strip @handles
        $text = preg_replace('/(^|\s)@[a-zA-Z0-9._\-]{3,}/', '$1[redacted handle]', (string)$text);
        // Strip explicit personal buyer names when passed
        foreach ($extraNames as $name) {
            $n = trim((string)$name);
            if (strlen($n) < 3) continue;
            $text = preg_replace('/\b' . preg_quote($n, '/') . '\b/i', 'Verified Trade Buyer', (string)$text);
        }
        return trim((string)$text);
    }
}

if (!function_exists('th_seo_iso_date')) {
    function th_seo_iso_date($raw = null, string $fallback = ''): string {
        $fb = $fallback !== '' ? $fallback : gmdate('Y-m-d');
        if ($raw === null || $raw === '') return $fb;
        if (is_numeric($raw)) {
            $ts = (float)$raw;
            if ($ts > 1000000000000) $ts = $ts / 1000;
            if ($ts > 946684800 && $ts < 4102444800) {
                return gmdate('Y-m-d', (int)$ts);
            }
            return $fb;
        }
        $str = trim((string)$raw);
        if (preg_match('/^(\d{4}-\d{2}-\d{2})/', $str, $m)) {
            return $m[1];
        }
        $parsed = @strtotime($str);
        if ($parsed !== false && $parsed > 946684800) {
            return gmdate('Y-m-d', $parsed);
        }
        return $fb;
    }
}

if (!function_exists('th_seo_abs_image')) {
    function th_seo_abs_image(string $raw): string {
        $clean = trim(explode('#', explode('?', $raw)[0])[0]);
        if ($clean === '' || stripos($clean, 'data:') === 0 || preg_match('/\.mock/i', $clean)) {
            return TH_CANONICAL_ORIGIN . '/og-image.png';
        }
        if (preg_match('#^https?://#i', $clean)) {
            return preg_replace('#^http://#i', 'https://', $clean);
        }
        return TH_CANONICAL_ORIGIN . (strpos($clean, '/') === 0 ? '' : '/') . $clean;
    }
}

if (!function_exists('th_seo_is_valid_image')) {
    function th_seo_is_valid_image(string $raw): bool {
        $clean = trim(explode('#', explode('?', $raw)[0])[0]);
        if ($clean === '' || stripos($clean, 'data:') === 0 || preg_match('/\.mock/i', $clean)) return false;
        return (bool)preg_match('#^(?:https?://|/)#i', $clean);
    }
}

if (!function_exists('th_seo_connect_pdo')) {
    function th_seo_connect_pdo(): ?PDO {
        static $attempted = false;
        static $cachedPdo = null;
        if ($attempted) return $cachedPdo;
        $attempted = true;

        $host = trim((string)(getenv('DB_HOST') ?: getenv('TH_DB_HOST') ?: ''));
        $name = trim((string)(getenv('DB_NAME') ?: getenv('TH_DB_NAME') ?: ''));
        $user = trim((string)(getenv('DB_USER') ?: getenv('TH_DB_USER') ?: ''));
        $pass = getenv('DB_PASS');
        if ($pass === false || $pass === '') {
            $pass = getenv('TH_DB_PASS');
        }
        $passwords = [];
        if (is_string($pass) && $pass !== '') {
            $passwords[] = $pass;
        }

        // Reuse existing site api.php DB settings dynamically without duplicating credentials in this file
        $apiPath = __DIR__ . '/api.php';
        if (($host === '' || $name === '' || $user === '' || empty($passwords)) && is_file($apiPath) && is_readable($apiPath)) {
            $head = @file_get_contents($apiPath, false, null, 0, 2600);
            if (is_string($head) && $head !== '') {
                if ($host === '' && preg_match("/\\\$db_host\s*=\s*getenv\([^)]*\)\s*\?:\s*'([^']+)'/", $head, $m)) {
                    $host = $m[1];
                }
                if ($name === '' && preg_match("/\\\$db_name\s*=\s*getenv\([^)]*\)\s*\?:\s*'([^']+)'/", $head, $m)) {
                    $name = $m[1];
                }
                if ($user === '' && preg_match("/\\\$db_user\s*=\s*getenv\([^)]*\)\s*\?:\s*'([^']+)'/", $head, $m)) {
                    $user = $m[1];
                }
                if (empty($passwords) && preg_match("/\\\$passwords_to_try\s*=\s*array_merge\(\\\$passwords_to_try,\s*\[([^\]]+)\]\)/", $head, $m)) {
                    if (preg_match_all("/'([^']+)'/", $m[1], $pm)) {
                        foreach ($pm[1] as $pw) {
                            if ($pw !== '' && !in_array($pw, $passwords, true)) $passwords[] = $pw;
                        }
                    }
                }
            }
        }

        if ($host === '' || $name === '' || $user === '' || empty($passwords)) {
            return null;
        }

        $dsn = "mysql:host={$host};dbname={$name};charset=utf8mb4";
        $opts = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 2,
        ];
        if (defined('PDO::MYSQL_ATTR_INIT_COMMAND')) {
            $opts[PDO::MYSQL_ATTR_INIT_COMMAND] = 'SET NAMES utf8mb4';
        }
        foreach ($passwords as $pw) {
            try {
                $cachedPdo = new PDO($dsn, $user, $pw, $opts);
                return $cachedPdo;
            } catch (Throwable $e) {
                // Continue trying configured failover passwords silently
            }
        }
        return null;
    }
}

if (!function_exists('th_seo_read_json')) {
    function th_seo_read_json(string $path) {
        if (!is_file($path) || !is_readable($path)) return null;
        $raw = @file_get_contents($path);
        if (!is_string($raw) || $raw === '') return null;
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }
}

if (!function_exists('th_seo_match_key')) {
    function th_seo_match_key(string $raw): string {
        $s = preg_replace('/\s*\([^)]*\)\s*/', ' ', $raw);
        $s = strtolower((string)$s);
        $s = preg_replace('/[^a-z0-9]+/', ' ', $s);
        return trim((string)$s);
    }
}

if (!function_exists('th_seo_build_supplier_overview')) {
    /**
     * Generates a factual, deterministic company overview solely from verified record fields
     * and linked catalog products. Never fabricates certifications, addresses, or claims.
     */
    function th_seo_build_supplier_overview(array $s, array $linkedProducts): string {
        $name = $s['name'];
        $country = $s['countryLabel'] ?: 'Global';
        $parts = [];
        $parts[] = "{$name} is an export supplier based in {$country} listed on Trade Heaven.";
        if (!empty($s['category']) && strcasecmp($s['category'], 'B2B Wholesale') !== 0 && strcasecmp($s['category'], 'General') !== 0) {
            $parts[] = "Primary trade sector: {$s['category']}.";
        }
        if (!empty($linkedProducts)) {
            $titles = [];
            $cats = [];
            $moqs = [];
            foreach ($linkedProducts as $lp) {
                $t = trim((string)($lp['name'] ?? ''));
                if ($t !== '' && !in_array($t, $titles, true) && count($titles) < 6) $titles[] = $t;
                $c = trim((string)($lp['category'] ?? ''));
                if ($c !== '' && !in_array($c, $cats, true) && count($cats) < 5) $cats[] = $c;
                $m = trim((string)($lp['moq'] ?? ''));
                if ($m !== '' && $m !== '0' && count($moqs) < 3) {
                    $u = trim((string)($lp['unit'] ?? ''));
                    $moqs[] = trim($m . ($u !== '' ? ' ' . $u : ''));
                }
            }
            if (!empty($cats)) {
                $parts[] = 'Catalog categories include ' . implode(', ', $cats) . '.';
            }
            if (!empty($titles)) {
                $parts[] = 'Listed wholesale products feature ' . implode('; ', $titles) . '.';
            }
            if (!empty($moqs)) {
                $parts[] = 'Published minimum order quantities include ' . implode(', ', array_unique($moqs)) . '.';
            }
        }
        $parts[] = "Commercial buyers can review published product specifications and submit direct wholesale quote inquiries through Trade Heaven.";
        return implode(' ', $parts);
    }
}

if (!function_exists('th_seo_load_dataset')) {
    function th_seo_load_dataset(): array {
        static $cached = null;
        if ($cached !== null) return $cached;

        $today = gmdate('Y-m-d');
        $root = __DIR__;
        $pdo = th_seo_connect_pdo();

        // Load slug registry if present
        $slugReg = th_seo_read_json($root . '/data/seo-slug-registry.json') ?: [];
        $regSupSlugs = is_array($slugReg['suppliers'] ?? null) ? $slugReg['suppliers'] : [];
        $regProdSlugs = is_array($slugReg['products'] ?? null) ? $slugReg['products'] : [];
        $regRfqSlugs = is_array($slugReg['rfqs'] ?? null) ? $slugReg['rfqs'] : [];

        // Load redirect registry if present
        $redirectsRaw = th_seo_read_json($root . '/data/redirect-registry.json') ?: [];
        $redirects = [];
        foreach ($redirectsRaw as $from => $to) {
            if (is_string($from) && is_string($to)) {
                $cleanTo = trim($to);
                if (strpos($cleanTo, '/') === 0 && strpos($cleanTo, '//') !== 0) {
                    $redirects[strtolower(rtrim(trim($from), '/') ?: '/')] = rtrim($cleanTo, '/') ?: '/';
                }
            } elseif (is_array($to) && !empty($to['from']) && !empty($to['to'])) {
                $f = strtolower(rtrim(trim((string)$to['from']), '/') ?: '/');
                $t = trim((string)$to['to']);
                if (strpos($t, '/') === 0 && strpos($t, '//') !== 0) {
                    $redirects[$f] = rtrim($t, '/') ?: '/';
                }
            }
        }

        // Load image overrides map
        $imgOverrides = [];
        foreach ([
            $root . '/assets/uploads/product-image-overrides.json',
            $root . '/data/productImagePublicState.json',
        ] as $imgFile) {
            $d = th_seo_read_json($imgFile);
            if (is_array($d['overrides'] ?? null)) {
                foreach ($d['overrides'] as $oid => $ov) {
                    if (is_array($ov) && !empty($ov['primary']) && empty($imgOverrides[(string)$oid])) {
                        $imgOverrides[(string)$oid] = (string)$ov['primary'];
                    }
                }
            }
        }

        // Deleted IDs guard
        $deletedProdIds = [];
        foreach ([$root . '/deleted_products.json', $root . '/data/deletedProductsBackup.json'] as $df) {
            $dd = th_seo_read_json($df);
            if (is_array($dd)) {
                foreach ($dd as $did) {
                    if (is_string($did) || is_numeric($did)) $deletedProdIds[strtolower(trim((string)$did))] = true;
                }
            }
        }
        $deletedRfqIds = [];
        foreach ([$root . '/deleted_rfqs.json', $root . '/data/deletedRfqsBackup.json'] as $df) {
            $dd = th_seo_read_json($df);
            if (is_array($dd)) {
                foreach ($dd as $did) {
                    if (is_string($did) || is_numeric($did)) $deletedRfqIds[strtolower(trim((string)$did))] = true;
                }
            }
        }

        // -------------------------------------------------------------
        // 1. SUPPLIERS (MySQL users + custom-catalog-store + registered-users + users_store)
        // -------------------------------------------------------------
        $excludedIds = array_map('strtolower', th_seo_excluded_admin_ids());
        $suppliers = [];
        $supBySlug = [];
        $supById = [];
        $supByNameKey = [];

        $addSupplier = function(array $raw) use (&$suppliers, &$supBySlug, &$supById, &$supByNameKey, &$redirects, $excludedIds, $regSupSlugs, $today) {
            $id = trim((string)($raw['id'] ?? ''));
            $role = strtoupper(trim((string)($raw['role'] ?? 'SUPPLIER')));
            if ($role === 'ADMIN' || $role === 'SUPER_ADMIN' || $role === 'ROOT_ADMIN' || $role === 'BUYER') return;
            if ($id !== '' && in_array(strtolower($id), $excludedIds, true)) return;
            $status = strtoupper(trim((string)($raw['status'] ?? 'ACTIVE')));
            if ($status === 'SUSPENDED' || $status === 'DELETED' || $status === 'BANNED') return;

            $rawName = th_seo_strip_street_address(trim((string)($raw['name'] ?? '')));
            $rawCity = th_seo_strip_street_address(trim((string)($raw['city'] ?? '')));
            $locSan = th_seo_sanitize_company_location($rawName, $rawCity, (string)($raw['country'] ?? ''));
            $name = $locSan['name'];
            if ($name === '' || strlen($name) < 2) return;
            if (preg_match('/^(?:trade\s*heaven\s*admin|root\s*admin|sankalp)/i', $name)) return;

            $countryInfo = th_seo_normalize_country($locSan['country'], (string)($raw['countryCode'] ?? ''));
            $desiredSlug = '';
            if ($id !== '' && !empty($regSupSlugs[$id])) $desiredSlug = (string)$regSupSlugs[$id];
            elseif (!empty($raw['slug'])) $desiredSlug = (string)$raw['slug'];
            else $desiredSlug = $name;
            $slug = th_seo_slugify($desiredSlug, $id !== '' ? th_seo_slugify($id) : 'supplier');

            $idKey = strtolower($id);
            $nameKey = th_seo_match_key($name);
            if ($idKey !== '' && isset($supById[$idKey])) return;
            if ($nameKey !== '' && isset($supByNameKey[$nameKey])) return;
            if (isset($supBySlug[$slug])) {
                $suffix = 2;
                while (isset($supBySlug[$slug . '-' . $suffix])) $suffix++;
                $slug = $slug . '-' . $suffix;
            }

            $logoRaw = trim((string)($raw['logo'] ?? ''));
            if (strpos($logoRaw, 'photo-1534528741775-53994a69daeb') !== false) {
                $logoRaw = '';
            }
            $logo = $logoRaw;
            $desc = th_seo_clean_doubled_company(th_seo_strip_street_address(th_seo_redact_pii((string)($raw['description'] ?? ''))));
            $city = $locSan['city'];
            $rawCat = trim((string)($raw['category'] ?? 'B2B Wholesale')) ?: 'B2B Wholesale';
            $cat = (strcasecmp($rawCat, 'B2B Wholesale') === 0) ? 'B2B Wholesale' : th_seo_normalize_industry_sector($rawCat);
            if ($cat !== 'B2B Wholesale') {
                $oldCatSlug = th_seo_slugify($rawCat, '');
                $newCatSlug = th_seo_slugify($cat, '');
                if ($oldCatSlug !== '' && $newCatSlug !== '' && $oldCatSlug !== $newCatSlug && !isset($redirects['/category/' . $oldCatSlug])) {
                    $redirects['/category/' . $oldCatSlug] = '/category/' . $newCatSlug;
                }
            }
            $rawSocial = $raw['socialLinks'] ?? ($raw['social_links'] ?? []);
            if (is_string($rawSocial)) $rawSocial = json_decode($rawSocial, true) ?: [];
            if (!is_array($rawSocial)) $rawSocial = [];
            $rawMeta = $raw['socialMeta'] ?? ($raw['social_meta_json'] ?? []);
            if (is_string($rawMeta)) $rawMeta = json_decode($rawMeta, true) ?: [];
            if (!is_array($rawMeta)) $rawMeta = [];
            $rawFeed = $raw['socialFeedCache'] ?? ($raw['social_feed_cache_json'] ?? []);
            if (is_string($rawFeed)) $rawFeed = json_decode($rawFeed, true) ?: [];
            if (!is_array($rawFeed)) $rawFeed = [];
            $loadPortClean = th_seo_clean_region_label(trim((string)($raw['loadPort'] ?? ($raw['load_port'] ?? ''))));
            if (preg_match('/^(?:missouri|abuja)/i', $loadPortClean) && stripos($loadPortClean, 'port') !== false) {
                $loadPortClean = '';
            }
            // Note: source_notes and personal contact info (email/phone/whatsapp) are intentionally excluded from public SSR entities.
            $entry = [
                'id' => $id !== '' ? $id : ('sup-' . $slug),
                'slug' => $slug,
                'canonicalPath' => '/company/' . $slug,
                'name' => $name,
                'countryLabel' => $countryInfo['label'],
                'countrySlug' => $countryInfo['slug'],
                'city' => th_seo_clean_region_label($city),
                'category' => $cat,
                'description' => $desc,
                'publicDescription' => $desc,
                'hasAutoDescription' => false,
                'logo' => ($logo !== '' && th_seo_is_valid_image($logo)) ? th_seo_abs_image($logo) : '',
                'website' => trim((string)($raw['website'] ?? ($rawSocial['website']['url'] ?? ($rawSocial['links']['website'] ?? (is_string($rawSocial['website'] ?? null) ? $rawSocial['website'] : ''))))),
                'socialLinks' => $rawSocial,
                'socialMeta' => $rawMeta,
                'socialFeedCache' => $rawFeed,
                'businessType' => trim((string)($raw['businessType'] ?? ($raw['business_type'] ?? ''))),
                'loadPort' => $loadPortClean,
                'incoterms' => is_array($raw['supportedIncoterms'] ?? null) ? implode(', ', array_filter(array_map('strval', $raw['supportedIncoterms']))) : trim((string)($raw['incoterms'] ?? '')),
                'establishedYear' => trim((string)($raw['establishedYear'] ?? ($raw['established_year'] ?? ''))),
                'tier' => trim((string)($raw['tier'] ?? '')),
                'assuranceLimit' => trim((string)($raw['tradeAssuranceLimitUsd'] ?? ($raw['assurance_limit'] ?? ''))),
                'memberSince' => th_seo_iso_date($raw['createdAt'] ?? ($raw['created_at'] ?? ($raw['updatedAt'] ?? null)), $today),
                'verified' => !empty($raw['verified']),
                'contactVisibility' => strtolower(trim((string)($raw['contactVisibility'] ?? ($raw['contact_visibility'] ?? 'admin_only')))),
                'lastmod' => th_seo_iso_date($raw['updatedAt'] ?? null, $today),
                'linkedProducts' => [],
                'indexable' => true,
            ];
            $idx = count($suppliers);
            $suppliers[] = $entry;
            $supBySlug[$slug] = $idx;
            if ($idKey !== '') $supById[$idKey] = $idx;
            if ($nameKey !== '') $supByNameKey[$nameKey] = $idx;
        };

        $socialCacheMap = th_seo_read_json($root . '/data/social-cache.json') ?: [];

        if ($pdo) {
            // Try extended social + entity columns query first (falls back cleanly if columns absent)
            try {
                $stExt = $pdo->query("SELECT id, company_name, slug, country, city, primary_category, avatar_url, status, is_verified, role, tier, website, description, social_links, social_meta_json, social_feed_cache_json, updated_at, created_at FROM `users` WHERE company_name IS NOT NULL AND TRIM(company_name) <> '' LIMIT 1000");
                if ($stExt) {
                    foreach ($stExt->fetchAll() as $r) {
                        $addSupplier([
                            'id' => (string)($r['id'] ?? ''),
                            'slug' => (string)($r['slug'] ?? ''),
                            'name' => (string)($r['company_name'] ?? ''),
                            'country' => (string)($r['country'] ?? ''),
                            'city' => (string)($r['city'] ?? ''),
                            'category' => (string)($r['primary_category'] ?? ''),
                            'description' => (string)($r['description'] ?? ''),
                            'website' => (string)($r['website'] ?? ''),
                            'socialLinks' => (string)($r['social_links'] ?? ''),
                            'socialMeta' => (string)($r['social_meta_json'] ?? ''),
                            'socialFeedCache' => (string)($r['social_feed_cache_json'] ?? ''),
                            'tier' => (string)($r['tier'] ?? ''),
                            'role' => (string)($r['role'] ?? 'supplier'),
                            'status' => (string)($r['status'] ?? 'ACTIVE'),
                            'verified' => !empty($r['is_verified']),
                            'logo' => (string)($r['avatar_url'] ?? ''),
                            'createdAt' => $r['created_at'] ?? $today,
                            'updatedAt' => $r['updated_at'] ?? ($r['created_at'] ?? $today),
                        ]);
                    }
                }
            } catch (Throwable $e) {}
            try {
                $st = $pdo->query("SELECT id, name, company_name, country, role, status, is_verified, avatar_url, created_at FROM `users` WHERE company_name IS NOT NULL AND TRIM(company_name) <> '' LIMIT 1000");
                if ($st) {
                    foreach ($st->fetchAll() as $r) {
                        $addSupplier([
                            'id' => (string)($r['id'] ?? ''),
                            'name' => (string)($r['company_name'] ?? ''),
                            'country' => (string)($r['country'] ?? ''),
                            'role' => (string)($r['role'] ?? 'supplier'),
                            'status' => (string)($r['status'] ?? 'ACTIVE'),
                            'verified' => !empty($r['is_verified']),
                            'logo' => (string)($r['avatar_url'] ?? ''),
                            'updatedAt' => $r['created_at'] ?? $today,
                        ]);
                    }
                }
            } catch (Throwable $e) {
                // Schema variant — fall back gracefully
            }
            // Optional extended columns query (slug, city, primary_category, updated_at)
            try {
                $st2 = $pdo->query("SELECT id, company_name, slug, country, city, primary_category, avatar_url, status, is_verified, role, updated_at, created_at FROM `users` WHERE company_name IS NOT NULL AND TRIM(company_name) <> '' LIMIT 1000");
                if ($st2) {
                    foreach ($st2->fetchAll() as $r) {
                        $addSupplier([
                            'id' => (string)($r['id'] ?? ''),
                            'slug' => (string)($r['slug'] ?? ''),
                            'name' => (string)($r['company_name'] ?? ''),
                            'country' => (string)($r['country'] ?? ''),
                            'city' => (string)($r['city'] ?? ''),
                            'category' => (string)($r['primary_category'] ?? ''),
                            'role' => (string)($r['role'] ?? 'supplier'),
                            'status' => (string)($r['status'] ?? 'ACTIVE'),
                            'verified' => !empty($r['is_verified']),
                            'logo' => (string)($r['avatar_url'] ?? ''),
                            'updatedAt' => $r['updated_at'] ?? ($r['created_at'] ?? $today),
                        ]);
                    }
                }
            } catch (Throwable $e) {}
        }

        // JSON supplier stores
        foreach ([
            $root . '/custom_catalog.json',
            $root . '/custom-catalog-store.json',
            $root . '/data/custom-catalog-store.json',
        ] as $cp) {
            $parsed = th_seo_read_json($cp);
            if (!is_array($parsed)) continue;
            $list = is_array($parsed['companies'] ?? null) ? $parsed['companies'] : [];
            foreach ($list as $c) {
                if (!is_array($c)) continue;
                $addSupplier([
                    'id' => (string)($c['id'] ?? ''),
                    'slug' => (string)($c['slug'] ?? ''),
                    'name' => (string)($c['companyName'] ?? ($c['name'] ?? '')),
                    'country' => (string)($c['country'] ?? ''),
                    'countryCode' => (string)($c['countryCode'] ?? ''),
                    'city' => (string)($c['city'] ?? ''),
                    'category' => (string)($c['primaryCategory'] ?? ($c['categories'][0] ?? ($c['businessType'] ?? 'B2B Wholesale'))),
                    'description' => (string)($c['description'] ?? ($c['about'] ?? '')),
                    'logo' => (string)($c['logoUrl'] ?? ($c['bannerUrl'] ?? '')),
                    'verified' => !empty($c['isVerifiedKYC']) || !empty($c['isVerified']),
                    'status' => (string)($c['status'] ?? 'ACTIVE'),
                    'role' => (string)($c['role'] ?? 'SUPPLIER'),
                    'updatedAt' => $c['updatedAt'] ?? ($c['kycVerificationDate'] ?? $today),
                ]);
            }
        }

        foreach ([
            $root . '/assets/uploads/registered-users.json',
            $root . '/users_store.json',
        ] as $uf) {
            $list = th_seo_read_json($uf);
            if (!is_array($list)) continue;
            if (isset($list['users']) && is_array($list['users'])) $list = $list['users'];
            foreach ($list as $u) {
                if (!is_array($u)) continue;
                $role = strtoupper(trim((string)($u['role'] ?? '')));
                if ($role === 'BUYER' || $role === 'ADMIN' || $role === 'SUPER_ADMIN') continue;
                $compName = trim((string)($u['companyName'] ?? ($u['company_name'] ?? '')));
                if ($compName === '') continue;
                $addSupplier([
                    'id' => (string)($u['id'] ?? ''),
                    'slug' => (string)($u['slug'] ?? ''),
                    'name' => $compName,
                    'country' => (string)($u['country'] ?? ''),
                    'city' => (string)($u['city'] ?? ''),
                    'category' => (string)($u['primaryCategory'] ?? ($u['primary_category'] ?? 'B2B Wholesale')),
                    'description' => (string)($u['description'] ?? ($u['companyDescription'] ?? '')),
                    'logo' => (string)($u['avatarUrl'] ?? ($u['logoUrl'] ?? '')),
                    'verified' => !empty($u['isVerified']) || !empty($u['is_verified']),
                    'status' => (string)($u['status'] ?? 'ACTIVE'),
                    'role' => $role !== '' ? $role : 'SUPPLIER',
                    'updatedAt' => $u['updatedAt'] ?? ($u['updated_at'] ?? ($u['created_at'] ?? $today)),
                ]);
            }
        }

        // -------------------------------------------------------------
        // 2. PRODUCTS (MySQL listings + listings_store + serverListingsStore + custom_catalog + fullCatalogSnapshot)
        // -------------------------------------------------------------
        $products = [];
        $prodBySlug = [];
        $prodById = [];

        $addProduct = function(array $raw) use (&$products, &$prodBySlug, &$prodById, &$redirects, $deletedProdIds, $imgOverrides, $regProdSlugs, $supById, $supByNameKey, &$suppliers, $today) {
            $id = trim((string)($raw['id'] ?? ''));
            if ($id !== '' && isset($deletedProdIds[strtolower($id)])) return;
            $status = strtoupper(trim((string)($raw['status'] ?? 'ACTIVE')));
            if ($status === 'DELETED' || $status === 'DRAFT' || $status === 'REMOVED' || $status === 'ARCHIVED') return;

            $name = trim((string)($raw['name'] ?? ($raw['title'] ?? '')));
            if ($name === '' || strlen($name) < 3) return;

            $idKey = strtolower($id);
            if ($idKey !== '' && isset($prodById[$idKey])) return;

            $desiredSlug = '';
            if ($id !== '' && !empty($regProdSlugs[$id])) $desiredSlug = (string)$regProdSlugs[$id];
            elseif (!empty($raw['slug'])) $desiredSlug = (string)$raw['slug'];
            else $desiredSlug = $name;
            $slug = th_seo_slugify($desiredSlug, $id !== '' ? th_seo_slugify($id) : 'product');
            if (isset($prodBySlug[$slug])) {
                $suffix = 2;
                while (isset($prodBySlug[$slug . '-' . $suffix])) $suffix++;
                $slug = $slug . '-' . $suffix;
            }

            $rawCategory = trim((string)($raw['category'] ?? 'Global Wholesale')) ?: 'Global Wholesale';
            $category = th_seo_normalize_industry_sector($rawCategory);
            $catSlug = th_seo_slugify($category, 'global-wholesale');
            $oldCatSlug = th_seo_slugify($rawCategory, '');
            if ($oldCatSlug !== '' && $catSlug !== '' && $oldCatSlug !== $catSlug && !isset($redirects['/category/' . $oldCatSlug])) {
                $redirects['/category/' . $oldCatSlug] = '/category/' . $catSlug;
            }

            $supId = trim((string)($raw['supplierId'] ?? ''));
            $supName = th_seo_clean_doubled_company(th_seo_strip_street_address(trim((string)($raw['supplierName'] ?? ''))));
            $originRaw = (string)($raw['originCountry'] ?? ($raw['supplierCountry'] ?? ''));
            $originSan = th_seo_sanitize_company_location($supName, '', $originRaw);
            $origin = th_seo_normalize_country($originSan['country']);

            $imgRaw = '';
            if ($id !== '' && !empty($imgOverrides[$id])) {
                $imgRaw = $imgOverrides[$id];
            } elseif (!empty($raw['image'])) {
                $imgRaw = (string)$raw['image'];
            } elseif (!empty($raw['images']) && is_array($raw['images'])) {
                $imgRaw = (string)reset($raw['images']);
            }
            $image = th_seo_is_valid_image($imgRaw) ? th_seo_abs_image($imgRaw) : '';

            $supSlug = '';
            $matchedSupIdx = null;
            if ($supId !== '' && isset($supById[strtolower($supId)])) {
                $matchedSupIdx = $supById[strtolower($supId)];
            } elseif ($supName !== '' && isset($supByNameKey[th_seo_match_key($supName)])) {
                $matchedSupIdx = $supByNameKey[th_seo_match_key($supName)];
            }
            if ($matchedSupIdx !== null) {
                $supSlug = $suppliers[$matchedSupIdx]['slug'];
                $supName = $suppliers[$matchedSupIdx]['name'];
                if ($suppliers[$matchedSupIdx]['countrySlug'] !== 'global') {
                    $origin = ['label' => $suppliers[$matchedSupIdx]['countryLabel'], 'slug' => $suppliers[$matchedSupIdx]['countrySlug']];
                }
            }

            $desc = th_seo_clean_doubled_company(th_seo_strip_street_address(th_seo_redact_pii((string)($raw['description'] ?? ''))));
            $price = trim((string)($raw['price'] ?? ''));
            $moq = trim((string)($raw['moq'] ?? ''));
            $unit = trim((string)($raw['unit'] ?? ''));
            $entry = [
                'id' => $id !== '' ? $id : ('prod-' . $slug),
                'slug' => $slug,
                'canonicalPath' => '/product/' . $slug,
                'name' => $name,
                'category' => $category,
                'categorySlug' => $catSlug,
                'description' => $desc,
                'price' => $price,
                'moq' => $moq,
                'unit' => $unit,
                'image' => $image,
                'originLabel' => $origin['label'],
                'originSlug' => $origin['slug'],
                'supplierId' => $supId,
                'supplierName' => $supName !== '' ? $supName : 'Trade Heaven Verified Supplier',
                'supplierSlug' => $supSlug,
                'incoterms' => is_array($raw['supportedIncoterms'] ?? null) ? implode(', ', array_filter(array_map('strval', $raw['supportedIncoterms']))) : trim((string)($raw['incoterms'] ?? '')),
                'packaging' => trim((string)($raw['packaging'] ?? '')),
                'leadTimeDays' => trim((string)($raw['leadTimeDays'] ?? ($raw['lead_time_days'] ?? ''))),
                'lastmod' => th_seo_iso_date($raw['updatedAt'] ?? ($raw['createdAt'] ?? null), $today),
                'indexable' => (strlen($name) >= 3 && $catSlug !== ''),
            ];
            $idx = count($products);
            $products[] = $entry;
            $prodBySlug[$slug] = $idx;
            if ($idKey !== '') $prodById[$idKey] = $idx;
            if ($matchedSupIdx !== null) {
                $suppliers[$matchedSupIdx]['linkedProducts'][] = $entry;
            }
        };

        if ($pdo) {
            try {
                $st = $pdo->query("SELECT id, title, category, sub_category, price, moq, moq_unit, supplier_name, supplier_country, description, image_url, images, status, created_at FROM `listings` ORDER BY id DESC LIMIT 3000");
                if ($st) {
                    foreach ($st->fetchAll() as $r) {
                        $imgs = [];
                        if (!empty($r['image_url'])) $imgs[] = (string)$r['image_url'];
                        if (!empty($r['images'])) {
                            $dec = json_decode((string)$r['images'], true);
                            if (is_array($dec)) $imgs = array_merge($imgs, $dec);
                        }
                        $addProduct([
                            'id' => 'prod-db-' . (string)($r['id'] ?? ''),
                            'name' => (string)($r['title'] ?? ''),
                            'category' => (string)($r['category'] ?? 'Global Wholesale'),
                            'description' => (string)($r['description'] ?? ''),
                            'price' => (string)($r['price'] ?? ''),
                            'moq' => (string)($r['moq'] ?? ''),
                            'unit' => (string)($r['moq_unit'] ?? ''),
                            'image' => $imgs[0] ?? '',
                            'images' => $imgs,
                            'supplierName' => (string)($r['supplier_name'] ?? ''),
                            'originCountry' => (string)($r['supplier_country'] ?? ''),
                            'incoterms' => (string)($r['incoterms'] ?? ''),
                            'packaging' => (string)($r['packaging'] ?? ''),
                            'leadTimeDays' => (string)($r['lead_time_days'] ?? ''),
                            'status' => (string)($r['status'] ?? 'ACTIVE'),
                            'updatedAt' => $r['created_at'] ?? $today,
                        ]);
                    }
                }
            } catch (Throwable $e) {}
        }

        foreach ([
            $root . '/listings_store.json',
            $root . '/data/serverListingsStore.json',
        ] as $lf) {
            $arr = th_seo_read_json($lf);
            if (!is_array($arr)) continue;
            $items = isset($arr['listings']) && is_array($arr['listings']) ? $arr['listings'] : $arr;
            foreach ($items as $it) {
                if (!is_array($it)) continue;
                $addProduct([
                    'id' => (string)($it['id'] ?? ($it['product_uid'] ?? '')),
                    'slug' => (string)($it['slug'] ?? ''),
                    'name' => (string)($it['title'] ?? ($it['name'] ?? '')),
                    'category' => (string)($it['category'] ?? 'Global Wholesale'),
                    'description' => (string)($it['description'] ?? ''),
                    'price' => (string)($it['price'] ?? ($it['fobPriceUsd'] ?? '')),
                    'moq' => (string)($it['moq'] ?? ''),
                    'unit' => (string)($it['moq_unit'] ?? ($it['unit'] ?? '')),
                    'image' => (string)($it['image_url'] ?? ($it['imageUrl'] ?? ($it['image'] ?? ''))),
                    'images' => is_array($it['images'] ?? null) ? $it['images'] : [],
                    'supplierId' => (string)($it['supplierId'] ?? ($it['supplier_id'] ?? '')),
                    'supplierName' => (string)($it['supplierName'] ?? ($it['supplier_name'] ?? '')),
                    'originCountry' => (string)($it['supplierCountry'] ?? ($it['supplier_country'] ?? ($it['originCountry'] ?? ''))),
                    'status' => (string)($it['status'] ?? 'ACTIVE'),
                    'updatedAt' => $it['updatedAt'] ?? ($it['created_at'] ?? $today),
                ]);
            }
        }

        foreach ([
            $root . '/custom_catalog.json',
            $root . '/custom-catalog-store.json',
            $root . '/data/custom-catalog-store.json',
        ] as $cp) {
            $parsed = th_seo_read_json($cp);
            if (!is_array($parsed) || !is_array($parsed['products'] ?? null)) continue;
            foreach ($parsed['products'] as $p) {
                if (!is_array($p)) continue;
                $addProduct([
                    'id' => (string)($p['id'] ?? ''),
                    'slug' => (string)($p['slug'] ?? ''),
                    'name' => (string)($p['title'] ?? ($p['name'] ?? '')),
                    'category' => (string)($p['category'] ?? 'Global Wholesale'),
                    'description' => (string)($p['description'] ?? ''),
                    'price' => (string)($p['fobPriceUsd'] ?? ($p['price'] ?? '')),
                    'moq' => (string)($p['moq'] ?? ''),
                    'unit' => (string)($p['unit'] ?? ''),
                    'image' => (string)($p['imageUrl'] ?? ($p['image_url'] ?? ($p['image'] ?? ''))),
                    'images' => is_array($p['images'] ?? null) ? $p['images'] : [],
                    'supplierId' => (string)($p['supplierId'] ?? ''),
                    'supplierName' => (string)($p['supplierName'] ?? ''),
                    'originCountry' => (string)($p['originCountry'] ?? ($p['supplierCountry'] ?? '')),
                    'status' => (string)($p['status'] ?? 'ACTIVE'),
                    'updatedAt' => $p['updatedAt'] ?? $today,
                ]);
            }
        }

        $snap = th_seo_read_json($root . '/data/fullCatalogSnapshot.json');
        if (is_array($snap)) {
            $snapItems = isset($snap['products']) && is_array($snap['products']) ? $snap['products'] : $snap;
            foreach ($snapItems as $it) {
                if (!is_array($it)) continue;
                $t = strtoupper((string)($it['type'] ?? 'PRODUCT'));
                if ($t === 'RFQ') continue;
                $addProduct([
                    'id' => (string)($it['id'] ?? ''),
                    'slug' => (string)($it['slug'] ?? ''),
                    'name' => (string)($it['title'] ?? ($it['name'] ?? '')),
                    'category' => (string)($it['category'] ?? 'Global Wholesale'),
                    'description' => (string)($it['description'] ?? ''),
                    'price' => (string)($it['fobPriceUsd'] ?? ($it['price'] ?? '')),
                    'moq' => (string)($it['moq'] ?? ''),
                    'unit' => (string)($it['unit'] ?? ''),
                    'image' => (string)($it['imageUrl'] ?? ($it['image_url'] ?? ($it['image'] ?? ''))),
                    'images' => is_array($it['images'] ?? null) ? $it['images'] : [],
                    'supplierId' => (string)($it['supplierId'] ?? ''),
                    'supplierName' => (string)($it['supplierName'] ?? ''),
                    'originCountry' => (string)($it['supplierCountry'] ?? ($it['originCountry'] ?? '')),
                    'status' => 'ACTIVE',
                    'updatedAt' => $it['imageUpdatedAt'] ?? ($it['updatedAt'] ?? $today),
                ]);
            }
        }

        // Finalize supplier factual overviews, merge social-cache.json, & indexability
        foreach ($suppliers as &$sup) {
            $cacheKey = strtolower($sup['slug'] ?: $sup['id']);
            if ($cacheKey !== '' && isset($socialCacheMap[$cacheKey]) && is_array($socialCacheMap[$cacheKey])) {
                $sc = $socialCacheMap[$cacheKey];
                if (empty($sup['website']) && !empty($sc['website'])) $sup['website'] = (string)$sc['website'];
                if (empty($sup['socialLinks']) && !empty($sc['social_links']) && is_array($sc['social_links'])) $sup['socialLinks'] = $sc['social_links'];
                if (empty($sup['socialMeta']) && !empty($sc['social_meta_json']) && is_array($sc['social_meta_json'])) $sup['socialMeta'] = $sc['social_meta_json'];
                if (empty($sup['socialFeedCache']) && !empty($sc['social_feed_cache_json']) && is_array($sc['social_feed_cache_json'])) $sup['socialFeedCache'] = $sc['social_feed_cache_json'];
            }
            if ($sup['description'] !== '' && strlen($sup['description']) >= 35) {
                $sup['publicDescription'] = $sup['description'];
                $sup['hasAutoDescription'] = false;
            } else {
                $sup['publicDescription'] = th_seo_build_supplier_overview($sup, $sup['linkedProducts']);
                $sup['hasAutoDescription'] = true;
            }
            $sup['indexable'] = ($sup['name'] !== '' && $sup['countryLabel'] !== '' && strlen($sup['publicDescription']) >= 40);
        }
        unset($sup);

        // -------------------------------------------------------------
        // 3. RFQs (MySQL rfqs + rfq-market-store.json + fullCatalogSnapshot RFQ items)
        // Strict buyer PII redaction on every public RFQ field!
        // -------------------------------------------------------------
        $rfqs = [];
        $rfqBySlug = [];
        $rfqById = [];
        $nowTs = time();

        $addRfq = function(array $raw) use (&$rfqs, &$rfqBySlug, &$rfqById, &$redirects, $deletedRfqIds, $imgOverrides, $regRfqSlugs, $today, $nowTs) {
            $id = trim((string)($raw['id'] ?? ''));
            if ($id !== '' && isset($deletedRfqIds[strtolower($id)])) return;
            $title = trim((string)($raw['title'] ?? ($raw['productName'] ?? '')));
            if ($title === '' || strlen($title) < 4) return;
            $idKey = strtolower($id);
            if ($idKey !== '' && isset($rfqById[$idKey])) return;

            $buyerNames = array_filter([
                (string)($raw['buyer_name'] ?? ''),
                (string)($raw['buyerName'] ?? ''),
                (string)($raw['buyer_email'] ?? ''),
                (string)($raw['buyerEmail'] ?? ''),
                (string)($raw['buyer_phone'] ?? ''),
                (string)($raw['buyerPhone'] ?? ''),
            ]);

            $cleanTitle = th_seo_redact_pii($title, $buyerNames);
            $cleanDesc = th_seo_strip_street_address(th_seo_redact_pii((string)($raw['description'] ?? ($raw['specifications'] ?? '')), $buyerNames));
            $rawCategory = trim((string)($raw['category'] ?? 'Global Commodities')) ?: 'Global Commodities';
            $category = th_seo_normalize_industry_sector($rawCategory);
            $catSlug = th_seo_slugify($category, 'global-commodities');
            $oldCatSlug = th_seo_slugify($rawCategory, '');
            if ($oldCatSlug !== '' && $catSlug !== '' && $oldCatSlug !== $catSlug && !isset($redirects['/category/' . $oldCatSlug])) {
                $redirects['/category/' . $oldCatSlug] = '/category/' . $catSlug;
            }
            $countryInfo = th_seo_normalize_country((string)($raw['country'] ?? ($raw['buyer_country'] ?? ($raw['buyerCountry'] ?? ''))));

            $desiredSlug = '';
            if ($id !== '' && !empty($regRfqSlugs[$id])) $desiredSlug = (string)$regRfqSlugs[$id];
            elseif (!empty($raw['slug'])) $desiredSlug = (string)$raw['slug'];
            else $desiredSlug = $cleanTitle;
            $slug = th_seo_slugify($desiredSlug, $id !== '' ? th_seo_slugify($id) : 'rfq');
            if (isset($rfqBySlug[$slug])) {
                $suffix = 2;
                while (isset($rfqBySlug[$slug . '-' . $suffix])) $suffix++;
                $slug = $slug . '-' . $suffix;
            }

            $status = strtoupper(trim((string)($raw['status'] ?? 'OPEN')));
            $expiresRaw = (string)($raw['expiryDate'] ?? ($raw['expiresAt'] ?? ($raw['expires_at'] ?? '')));
            $expiresIso = '';
            $isExpired = in_array($status, ['EXPIRED', 'CLOSED', 'CANCELLED', 'DELETED', 'FILLED'], true);
            if ($expiresRaw !== '') {
                $expTs = @strtotime($expiresRaw);
                if ($expTs !== false && $expTs > 946684800) {
                    $expiresIso = gmdate('Y-m-d', $expTs);
                    if ($expTs < $nowTs) $isExpired = true;
                }
            }

            $imgRaw = '';
            if ($id !== '' && !empty($imgOverrides[$id])) $imgRaw = $imgOverrides[$id];
            elseif (!empty($raw['image'])) $imgRaw = (string)$raw['image'];
            elseif (!empty($raw['image_url'])) $imgRaw = (string)$raw['image_url'];

            $entry = [
                'id' => $id !== '' ? $id : ('rfq-' . $slug),
                'slug' => $slug,
                'canonicalPath' => '/rfq/' . $slug,
                'title' => $cleanTitle,
                'category' => $category,
                'categorySlug' => $catSlug,
                'description' => $cleanDesc,
                'countryLabel' => $countryInfo['label'],
                'countrySlug' => $countryInfo['slug'],
                'quantity' => trim((string)($raw['quantity'] ?? '')),
                'unit' => trim((string)($raw['unit'] ?? '')),
                'targetPrice' => trim((string)($raw['targetPrice'] ?? '')),
                'incoterms' => trim((string)($raw['incoterms'] ?? ($raw['preferredIncoterm'] ?? ''))),
                'destinationPort' => th_seo_redact_pii(trim((string)($raw['destinationPort'] ?? '')), $buyerNames),
                'image' => th_seo_is_valid_image($imgRaw) ? th_seo_abs_image($imgRaw) : '',
                'status' => $isExpired ? 'EXPIRED' : 'OPEN',
                'isExpired' => $isExpired,
                'expiresAt' => $expiresIso,
                'lastmod' => th_seo_iso_date($raw['updatedAt'] ?? ($raw['created_at'] ?? ($raw['postedDate'] ?? null)), $today),
                'indexable' => !$isExpired && strlen($cleanTitle) >= 4,
            ];
            $idx = count($rfqs);
            $rfqs[] = $entry;
            $rfqBySlug[$slug] = $idx;
            if ($idKey !== '') $rfqById[$idKey] = $idx;
        };

        if ($pdo) {
            try {
                $st = $pdo->query("SELECT id, external_id, title, category, quantity, unit, targetPrice, incoterms, destinationPort, specifications, buyer_country, buyer_name, buyer_email, buyer_phone, image_url, created_at FROM `rfqs` ORDER BY id DESC LIMIT 2000");
                if ($st) {
                    foreach ($st->fetchAll() as $r) {
                        $rid = trim((string)($r['external_id'] ?? '')) !== '' ? trim((string)$r['external_id']) : ('rfq-' . (string)($r['id'] ?? ''));
                        $addRfq([
                            'id' => $rid,
                            'title' => (string)($r['title'] ?? ''),
                            'category' => (string)($r['category'] ?? ''),
                            'quantity' => (string)($r['quantity'] ?? ''),
                            'unit' => (string)($r['unit'] ?? ''),
                            'targetPrice' => (string)($r['targetPrice'] ?? ''),
                            'incoterms' => (string)($r['incoterms'] ?? ''),
                            'destinationPort' => (string)($r['destinationPort'] ?? ''),
                            'specifications' => (string)($r['specifications'] ?? ''),
                            'buyer_country' => (string)($r['buyer_country'] ?? ''),
                            'buyer_name' => (string)($r['buyer_name'] ?? ''),
                            'buyer_email' => (string)($r['buyer_email'] ?? ''),
                            'buyer_phone' => (string)($r['buyer_phone'] ?? ''),
                            'image_url' => (string)($r['image_url'] ?? ''),
                            'created_at' => $r['created_at'] ?? $today,
                        ]);
                    }
                }
            } catch (Throwable $e) {}
        }

        foreach ([
            $root . '/assets/uploads/rfq-market-store.json',
            $root . '/data/rfq-market-store.json',
        ] as $rf) {
            $parsed = th_seo_read_json($rf);
            if (!is_array($parsed)) continue;
            $items = isset($parsed['rfqs']) && is_array($parsed['rfqs']) ? $parsed['rfqs'] : (isset($parsed['items']) && is_array($parsed['items']) ? $parsed['items'] : $parsed);
            foreach ($items as $it) {
                if (!is_array($it)) continue;
                $addRfq($it);
            }
        }

        if (is_array($snap)) {
            $snapItems = isset($snap['products']) && is_array($snap['products']) ? $snap['products'] : $snap;
            foreach ($snapItems as $it) {
                if (!is_array($it)) continue;
                if (strtoupper((string)($it['type'] ?? '')) !== 'RFQ') continue;
                $addRfq($it);
            }
        }

        // -------------------------------------------------------------
        // 4. CATEGORIES & SUPPLIERS-BY-COUNTRY MATRIX
        // -------------------------------------------------------------
        $categories = [];
        $catCounts = [];
        foreach ($products as $p) {
            if (!$p['indexable']) continue;
            $cs = $p['categorySlug'];
            if (!isset($categories[$cs])) {
                $categories[$cs] = [
                    'slug' => $cs,
                    'name' => $p['category'],
                    'canonicalPath' => '/category/' . $cs,
                    'lastmod' => $p['lastmod'],
                    'productCount' => 0,
                    'supplierCount' => 0,
                    'rfqCount' => 0,
                    'image' => $p['image'],
                ];
            }
            $categories[$cs]['productCount']++;
            if ($categories[$cs]['image'] === '' && $p['image'] !== '') $categories[$cs]['image'] = $p['image'];
            $catCounts[$cs] = ($catCounts[$cs] ?? 0) + 1;
        }
        foreach ($suppliers as $sup) {
            if (!$sup['indexable']) continue;
            $catName = trim((string)($sup['category'] ?? ''));
            if ($catName === '' || strcasecmp($catName, 'B2B Wholesale') === 0) continue;
            $cs = th_seo_slugify($catName, '');
            if ($cs === '') continue;
            if (!isset($categories[$cs])) {
                $categories[$cs] = [
                    'slug' => $cs,
                    'name' => $catName,
                    'canonicalPath' => '/category/' . $cs,
                    'lastmod' => $sup['lastmod'],
                    'productCount' => 0,
                    'supplierCount' => 0,
                    'rfqCount' => 0,
                    'image' => $sup['logo'] ?? '',
                ];
            }
            $categories[$cs]['supplierCount']++;
            if ($categories[$cs]['image'] === '' && !empty($sup['logo'])) $categories[$cs]['image'] = $sup['logo'];
        }
        foreach ($rfqs as $r) {
            if ($r['isExpired']) continue;
            $cs = $r['categorySlug'];
            if (!isset($categories[$cs])) {
                $categories[$cs] = [
                    'slug' => $cs,
                    'name' => $r['category'],
                    'canonicalPath' => '/category/' . $cs,
                    'lastmod' => $r['lastmod'],
                    'productCount' => 0,
                    'supplierCount' => 0,
                    'rfqCount' => 0,
                    'image' => $r['image'],
                ];
            }
            $categories[$cs]['rfqCount']++;
        }
        // Strictly drop any empty category hub (auto noindex + excluded from sitemap)
        $categories = array_filter($categories, function($c) {
            return (($c['productCount'] ?? 0) + ($c['supplierCount'] ?? 0) + ($c['rfqCount'] ?? 0)) >= 1;
        });
        uasort($categories, function($a, $b) {
            $ta = ($a['productCount'] ?? 0) + ($a['supplierCount'] ?? 0) + ($a['rfqCount'] ?? 0);
            $tb = ($b['productCount'] ?? 0) + ($b['supplierCount'] ?? 0) + ($b['rfqCount'] ?? 0);
            return $tb <=> $ta;
        });

        // Build /suppliers/{topic}/{country} corridors from real approved suppliers & products
        $supplierCountryPairs = [];
        foreach ($suppliers as $sup) {
            if (!$sup['indexable']) continue;
            if ($sup['countrySlug'] === '' || $sup['countrySlug'] === 'global') continue;
            $topics = [];
            if ($sup['category'] !== '' && strcasecmp($sup['category'], 'B2B Wholesale') !== 0) {
                $topics[th_seo_slugify($sup['category'])] = $sup['category'];
            }
            foreach ($sup['linkedProducts'] as $lp) {
                if ($lp['categorySlug'] !== '') {
                    $topics[$lp['categorySlug']] = $lp['category'];
                }
            }
            if (empty($topics)) {
                $topics['wholesale'] = 'Wholesale';
            }
            foreach ($topics as $tSlug => $tLabel) {
                $key = $tSlug . '/' . $sup['countrySlug'];
                if (!isset($supplierCountryPairs[$key])) {
                    $supplierCountryPairs[$key] = [
                        'topicSlug' => $tSlug,
                        'topicLabel' => $tLabel,
                        'countrySlug' => $sup['countrySlug'],
                        'countryLabel' => $sup['countryLabel'],
                        'canonicalPath' => '/suppliers/' . $key,
                        'lastmod' => $sup['lastmod'],
                        'suppliers' => [],
                    ];
                }
                $supplierCountryPairs[$key]['suppliers'][] = $sup['slug'];
            }
        }

        // -------------------------------------------------------------
        // 5. BLOGS (MySQL blogs + publishedBlogs.json)
        // -------------------------------------------------------------
        $blogs = [];
        $blogBySlug = [];
        $addBlog = function(array $b) use (&$blogs, &$blogBySlug, $today) {
            if (isset($b['status']) && strtolower((string)$b['status']) !== 'published') return;
            $slug = th_seo_slugify((string)($b['slug'] ?? ''), '');
            if ($slug === '' || isset($blogBySlug[$slug])) return;
            $title = trim((string)($b['seo_title'] ?? ($b['title'] ?? '')));
            if ($title === '') return;
            $entry = [
                'slug' => $slug,
                'canonicalPath' => '/blog/' . $slug,
                'title' => $title,
                'description' => trim((string)($b['meta_description'] ?? ($b['excerpt'] ?? ''))),
                'content' => (string)($b['content'] ?? ($b['html_content'] ?? '')),
                'image' => th_seo_is_valid_image((string)($b['featured_image'] ?? ($b['image'] ?? ''))) ? th_seo_abs_image((string)($b['featured_image'] ?? ($b['image'] ?? ''))) : '',
                'lastmod' => th_seo_iso_date($b['updated_at'] ?? ($b['published_at'] ?? null), $today),
            ];
            $blogBySlug[$slug] = count($blogs);
            $blogs[] = $entry;
        };

        if ($pdo) {
            try {
                $st = $pdo->query("SELECT slug, title, seo_title, meta_description, status, published_at, updated_at FROM `blogs` WHERE status = 'published' LIMIT 500");
                if ($st) {
                    foreach ($st->fetchAll() as $r) $addBlog($r);
                }
            } catch (Throwable $e) {}
        }
        foreach ([
            $root . '/assets/uploads/live_published_blogs.json',
            $root . '/data/publishedBlogs.json',
        ] as $bf) {
            $arr = th_seo_read_json($bf);
            if (!is_array($arr)) continue;
            $items = isset($arr['blogs']) && is_array($arr['blogs']) ? $arr['blogs'] : $arr;
            foreach ($items as $b) {
                if (is_array($b)) $addBlog($b);
            }
        }

        $cached = [
            'suppliers' => $suppliers,
            'supBySlug' => $supBySlug,
            'supById' => $supById,
            'products' => $products,
            'prodBySlug' => $prodBySlug,
            'prodById' => $prodById,
            'rfqs' => $rfqs,
            'rfqBySlug' => $rfqBySlug,
            'rfqById' => $rfqById,
            'categories' => $categories,
            'supplierCountryPairs' => $supplierCountryPairs,
            'blogs' => $blogs,
            'blogBySlug' => $blogBySlug,
            'redirects' => $redirects,
            'today' => $today,
        ];
        return $cached;
    }
}

if (!function_exists('th_xml_esc')) {
    function th_xml_esc(string $s): string {
        return htmlspecialchars($s, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }
}

if (!function_exists('th_render_urlset_xml')) {
    function th_render_urlset_xml(array $entries): string {
        $seen = [];
        $lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ];
        foreach ($entries as $e) {
            $loc = (string)($e['loc'] ?? '');
            if ($loc === '' || strpos($loc, '?') !== false || isset($seen[$loc])) continue;
            $seen[$loc] = true;
            $lm = th_seo_iso_date($e['lastmod'] ?? null);
            $cf = (string)($e['changefreq'] ?? 'weekly');
            $pr = (string)($e['priority'] ?? '0.7');
            $lines[] = '  <url>';
            $lines[] = '    <loc>' . th_xml_esc($loc) . '</loc>';
            $lines[] = '    <lastmod>' . th_xml_esc($lm) . '</lastmod>';
            $lines[] = '    <changefreq>' . th_xml_esc($cf) . '</changefreq>';
            $lines[] = '    <priority>' . th_xml_esc($pr) . '</priority>';
            $lines[] = '  </url>';
            if (count($seen) >= 45000) break;
        }
        $lines[] = '</urlset>';
        return implode("\n", $lines) . "\n";
    }
}

if (!function_exists('th_render_image_sitemap_xml')) {
    function th_render_image_sitemap_xml(array $ds): string {
        $seen = [];
        $lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
        ];
        foreach ($ds['products'] as $p) {
            if (!$p['indexable'] || $p['image'] === '') continue;
            $loc = TH_CANONICAL_ORIGIN . $p['canonicalPath'];
            if (isset($seen[$loc])) continue;
            $seen[$loc] = true;
            $lines[] = '  <url>';
            $lines[] = '    <loc>' . th_xml_esc($loc) . '</loc>';
            $lines[] = '    <lastmod>' . th_xml_esc($p['lastmod']) . '</lastmod>';
            $lines[] = '    <image:image>';
            $lines[] = '      <image:loc>' . th_xml_esc($p['image']) . '</image:loc>';
            $lines[] = '      <image:title>' . th_xml_esc($p['name'] . ' | Trade Heaven') . '</image:title>';
            $lines[] = '    </image:image>';
            $lines[] = '  </url>';
            if (count($seen) >= 15000) break;
        }
        foreach ($ds['suppliers'] as $s) {
            if (!$s['indexable'] || $s['logo'] === '') continue;
            $loc = TH_CANONICAL_ORIGIN . $s['canonicalPath'];
            if (isset($seen[$loc])) continue;
            $seen[$loc] = true;
            $lines[] = '  <url>';
            $lines[] = '    <loc>' . th_xml_esc($loc) . '</loc>';
            $lines[] = '    <lastmod>' . th_xml_esc($s['lastmod']) . '</lastmod>';
            $lines[] = '    <image:image>';
            $lines[] = '      <image:loc>' . th_xml_esc($s['logo']) . '</image:loc>';
            $lines[] = '      <image:title>' . th_xml_esc($s['name'] . ' | Trade Heaven') . '</image:title>';
            $lines[] = '    </image:image>';
            $lines[] = '  </url>';
        }
        $lines[] = '</urlset>';
        return implode("\n", $lines) . "\n";
    }
}

if (!function_exists('th_seo_dedupe_location')) {
    function th_seo_dedupe_location(string $city = '', string $country = ''): string {
        $clean = function(string $raw): string {
            $s = th_seo_strip_street_address($raw);
            return trim((string)preg_replace('/\s+/', ' ', $s));
        };
        $parts = array_merge(
            explode(',', $clean($city)),
            explode(',', $clean($country))
        );
        $unique = [];
        $seen = [];
        foreach ($parts as $p) {
            $t = trim($p);
            if ($t === '') continue;
            $k = strtolower($t);
            if (isset($seen[$k])) continue;
            $seen[$k] = true;
            $unique[] = $t;
        }
        return !empty($unique) ? implode(', ', $unique) : 'Global';
    }
}

if (!function_exists('th_seo_commodity_hubs')) {
    function th_seo_commodity_hubs(): array {
        return [
            'en590-diesel-10ppm' => [
                'slug' => 'en590-diesel-10ppm',
                'path' => '/commodities/en590-diesel-10ppm',
                'shortLabel' => 'EN590 10ppm Diesel',
                'title' => 'EN590 10ppm Diesel Suppliers & Specs | Trade Heaven',
                'h1' => 'EN590 10ppm Diesel (ULSD) — Verified Wholesale Suppliers & Specs',
                'metaDescription' => 'Source EN590 10ppm ultra-low sulfur diesel (HS 2710.19) with verified FOB/CIF specs, EN ISO 20884 sulfur limits, SGS inspection protocols, and live buyer RFQs on Trade Heaven.',
                'directSummary' => 'EN590 10ppm Diesel (Ultra-Low Sulfur Diesel, HS Code 2710.19) is the European automotive gasoil benchmark capped at 10 mg/kg sulfur. Institutional buyers procure EN590 on Trade Heaven under FOB (Rotterdam, Houston, Fujairah) or CIF/CFR major discharge port terms using independent SGS or Intertek quality and quantity inspection and bankable documentary instruments.',
                'matchRegex' => '/\b(?:en\s*590|10\s*ppm|ulsd|gasoil|diesel\s*(?:fuel|oil|d2|en\s*590|10\s*ppm)|automotive\s*diesel)\b/i',
                'excludeRegex' => '/\b(?:generator|genset|water\s*pump|submersible|excavator|bulldozer|forklift|tractor|spares?|filter|conveyor\s*belt|leather|sunflower\s*oil|copper\s*powder)\b/i',
                'categorySlug' => 'energy-petroleum',
                'specs' => [
                    ['HS Code', '2710.19', 'Harmonized System'],
                    ['Sulfur Content', 'Max 10 ppm (10 mg/kg)', 'EN ISO 20884'],
                    ['Cetane Number', 'Min 51.0', 'EN ISO 5165'],
                    ['Density @ 15°C', '820 – 845 kg/m³', 'EN ISO 3675 / 12185'],
                    ['Kinematic Viscosity @ 40°C', '2.0 – 4.5 mm²/s', 'EN ISO 3104'],
                    ['Flash Point', 'Min 55°C', 'EN ISO 2719'],
                    ['Delivery Terms', 'FOB / CIF / CFR / TTT / TTO', 'Incoterms 2020'],
                ],
                'fobVsCif' => [
                    ['Delivery Point', 'Seller loads into buyer tank or vessel at origin port', 'Seller delivers cargo to buyer destination discharge port'],
                    ['Ocean Freight & Insurance', 'Arranged and paid by buyer', 'Included and insured by seller (ICC Clause A/B)'],
                    ['Q&Q Inspection', 'SGS / Intertek dip test at load terminal', 'Load port & discharge port verification'],
                    ['Best For', 'Buyers with leased storage tanks or charter vessels', 'Importers preferring landed cost visibility'],
                ],
                'faqs' => [
                    ['What is the maximum sulfur content of EN590 10ppm diesel?', 'EN590 10ppm ultra-low sulfur diesel has a maximum sulfur limit of 10 mg/kg (10 ppm) verified under EN ISO 20884.'],
                    ['Which HS code applies to EN590 diesel exports?', 'EN590 automotive diesel fuel is typically classified under HS Code 2710.19 for customs and export documentation.'],
                    ['How do buyers safely request EN590 quotes on Trade Heaven?', 'Submit your target volume, terminal or discharge port, Incoterms (FOB/CIF), and schedule via the Trade Heaven RFQ form. Buyer contact details remain redacted on public pages.'],
                ],
            ],
            'jet-fuel-a1' => [
                'slug' => 'jet-fuel-a1',
                'path' => '/commodities/jet-fuel-a1',
                'shortLabel' => 'Jet Fuel A1',
                'title' => 'Jet Fuel A1 Bulk Suppliers & Specs | Trade Heaven',
                'h1' => 'Jet Fuel A1 (Aviation Kerosene) — Global Wholesale Suppliers & Specs',
                'metaDescription' => 'Compare Jet Fuel A1 aviation turbine fuel (HS 2710.19, DEF STAN 91-091 / ASTM D1655) wholesale suppliers, FOB/CIF export specs, SGS protocols, and open buyer RFQs on Trade Heaven.',
                'directSummary' => 'Jet Fuel A1 (Aviation Turbine Kerosene, HS Code 2710.19) is the international standard turbine fuel meeting DEF STAN 91-091 and ASTM D1655 specifications, featuring a maximum freezing point of -47°C and minimum flash point of 38°C. Commercial buyers source Jet Fuel A1 on Trade Heaven via verified FOB tank-to-vessel or CIF airport-port supply contracts backed by independent SGS/Intertek inspection.',
                'matchRegex' => '/\b(?:jet\s*(?:fuel\s*)?a-?1|aviation\s*(?:turbine\s*)?(?:fuel|kerosene)|astm\s*d1655|jp54)\b/i',
                'excludeRegex' => '/\b(?:generator|genset|water\s*pump|excavator|aircraft\s*engine|spares?|conveyor\s*belt|leather|sunflower\s*oil|copper\s*powder)\b/i',
                'categorySlug' => 'energy-petroleum',
                'specs' => [
                    ['HS Code', '2710.19', 'Harmonized System'],
                    ['Specification Standards', 'DEF STAN 91-091 / ASTM D1655', 'AFQRJOS Checklist'],
                    ['Freezing Point', 'Max -47°C', 'ASTM D2386 / IP 16'],
                    ['Flash Point', 'Min 38°C', 'IP 170 / ASTM D56'],
                    ['Density @ 15°C', '775 – 840 kg/m³', 'ASTM D4052 / D1298'],
                    ['Sulfur Content (Total)', 'Max 0.30% m/m', 'ASTM D4294 / D1266'],
                    ['Delivery Terms', 'FOB (TTT/TTV) / CIF / CFR', 'Incoterms 2020'],
                ],
                'fobVsCif' => [
                    ['Delivery Point', 'Delivered into buyer storage tank or vessel at origin hub', 'Transported by seller vessel to destination port'],
                    ['Freight & Marine Insurance', 'Managed by buyer chartering team', 'Included by seller through arrival port'],
                    ['Quality Documentation', 'SGS/Intertek Q&Q + Refinery CoA at origin', 'Origin CoA plus discharge verification report'],
                    ['Best For', 'Trading desks holding Rotterdam/Fujairah/Houston tank leases', 'Regional airlines, distributors, and fuel importers'],
                ],
                'faqs' => [
                    ['Which standards govern Jet Fuel A1 aviation kerosene?', 'International Jet Fuel A1 supplies comply with DEF STAN 91-091 and ASTM D1655 specifications, typically cross-checked against the AFQRJOS Joint Inspection Group checklist.'],
                    ['What are the key flash and freezing point requirements for Jet A1?', 'Jet Fuel A1 requires a minimum flash point of 38°C for safe handling and a maximum freezing point of -47°C for high-altitude operations.'],
                    ['Are buyer details publicly exposed when posting a Jet Fuel A1 RFQ?', 'No. Trade Heaven automatically redacts buyer emails, phone numbers, WhatsApp handles, and personal names from public RFQ pages and JSON-LD.'],
                ],
            ],
            'icumsa-45-sugar' => [
                'slug' => 'icumsa-45-sugar',
                'path' => '/commodities/icumsa-45-sugar',
                'shortLabel' => 'ICUMSA 45 Sugar',
                'title' => 'ICUMSA 45 Sugar Bulk Suppliers | Trade Heaven',
                'h1' => 'ICUMSA 45 Refined White Sugar — Bulk Suppliers, Specs & RFQs',
                'metaDescription' => 'Source ICUMSA 45 refined white cane sugar (HS 1701.99, min 99.80% polarization) in 50kg PP bags or bulk vessel loads under FOB/CIF terms with SGS inspection on Trade Heaven.',
                'directSummary' => 'ICUMSA 45 Refined White Cane Sugar (HS Code 1701.99) is food-grade sparkling white crystal sugar defined by at least 99.80% polarization, max 45 RBU color rating, and max 0.04% moisture and ash. Wholesale importers source containerized 50 kg PP bags or bulk breakbulk vessels on Trade Heaven under FOB or CIF terms with SGS or Bureau Veritas pre-shipment inspection.',
                'matchRegex' => '/\b(?:icumsa\s*45|refined\s*(?:white\s*)?sugar|white\s*cane\s*sugar|\bsugar\b(?!-?free|\s*snap\s*peas?))\b/i',
                'excludeRegex' => '/\b(?:sugar-?free|sugar\s*snap\s*peas?|rice\s*cake|spread|jam|leather|copper|conveyor|machin(?:e|ery)|generator)\b/i',
                'categorySlug' => 'agriculture-food',
                'specs' => [
                    ['HS Code', '1701.99', 'Harmonized System'],
                    ['Polarization', 'Min 99.80° (at 20°C)', 'ICUMSA GS 2/3-1'],
                    ['Color Rating', 'Max 45 RBU', 'ICUMSA Method 4'],
                    ['Moisture', 'Max 0.04%', 'Loss on Drying'],
                    ['Ash Content', 'Max 0.04%', 'Conductivity Ash'],
                    ['Solubility', '100% Dry & Free Flowing', 'Visual / Lab Test'],
                    ['Packaging & Terms', '50 kg PP Bags (PE Liner) / Bulk · FOB & CIF', 'Incoterms 2020'],
                ],
                'fobVsCif' => [
                    ['Delivery Point', 'Loaded on vessel at origin port (e.g., Santos)', 'Delivered to buyer named destination port'],
                    ['Ocean Freight & Insurance', 'Arranged by buyer freight forwarder', 'Covered by seller under marine cargo policy'],
                    ['Food Safety Docs', 'SGS Weight/Quality & Phytosanitary at load port', 'Origin docs plus full clean B/L for customs clearance'],
                    ['Best For', 'Large importers holding contracted sea freight rates', 'Food manufacturers and distributors wanting single-invoice landed quotes'],
                ],
                'faqs' => [
                    ['What does ICUMSA 45 mean for refined white sugar?', 'ICUMSA 45 indicates highly refined white cane sugar with a color rating of 45 RBU or less, minimum 99.80% polarization, and 100% dry, free-flowing solubility.'],
                    ['What is the HS code for ICUMSA 45 refined sugar?', 'Refined white cane sugar (ICUMSA 45) is classified under HS Code 1701.99 for international customs tariffs.'],
                    ['How is ICUMSA 45 sugar typically packaged for export?', 'Common export packaging is 50 kg polypropylene (PP) woven bags with food-grade polyethylene inner liners, shipped in 20ft containers (25–27 MT) or breakbulk vessels (12,500+ MT).'],
                ],
            ],
        ];
    }
}

if (!function_exists('th_seo_match_topic_entities')) {
    function th_seo_match_topic_entities(array $ds, string $topicKeyword, string $customRegex = '', string $excludeRegex = ''): array {
        $rx = $customRegex !== ''
            ? $customRegex
            : ('/\b' . preg_quote(trim($topicKeyword), '/') . '/i');
        $matchedProds = [];
        $matchedRfqs = [];
        $matchedSups = [];
        $supSeen = [];
        $tokens = array_values(array_filter(preg_split('/\s+/', strtolower(trim($topicKeyword))), function($t) {
            return strlen($t) >= 2;
        }));
        $matchesText = function(string $haystack) use ($rx, $tokens, $customRegex, $excludeRegex): bool {
            if ($excludeRegex !== '' && @preg_match($excludeRegex, $haystack)) {
                return false;
            }
            if ($customRegex !== '') {
                return (bool)@preg_match($rx, $haystack);
            }
            if (@preg_match($rx, $haystack)) return true;
            if (empty($tokens)) return false;
            $lh = strtolower($haystack);
            foreach ($tokens as $tk) {
                if (strpos($lh, $tk) === false) return false;
            }
            return true;
        };

        foreach ($ds['products'] as $p) {
            if (!$p['indexable']) continue;
            $hay = $p['name'] . ' ' . $p['category'] . ' ' . $p['description'];
            if ($matchesText($hay)) {
                $matchedProds[] = $p;
                if (!empty($p['supplierSlug']) && !isset($supSeen[$p['supplierSlug']]) && isset($ds['supBySlug'][$p['supplierSlug']])) {
                    $sup = $ds['suppliers'][$ds['supBySlug'][$p['supplierSlug']]];
                    if ($sup['indexable']) {
                        $supSeen[$p['supplierSlug']] = true;
                        $matchedSups[] = $sup;
                    }
                }
            }
        }
        foreach ($ds['rfqs'] as $r) {
            if ($r['isExpired']) continue;
            $hay = $r['title'] . ' ' . $r['category'] . ' ' . $r['description'];
            if ($matchesText($hay)) {
                $matchedRfqs[] = $r;
            }
        }
        foreach ($ds['suppliers'] as $s) {
            if (!$s['indexable'] || isset($supSeen[$s['slug']])) continue;
            $hay = $s['name'] . ' ' . $s['category'] . ' ' . $s['publicDescription'];
            if ($matchesText($hay)) {
                $supSeen[$s['slug']] = true;
                $matchedSups[] = $s;
            }
        }
        return [
            'products' => $matchedProds,
            'rfqs' => $matchedRfqs,
            'suppliers' => $matchedSups,
            'totalMatches' => count($matchedProds) + count($matchedRfqs),
        ];
    }
}

if (!function_exists('th_seo_load_promoted_hubs')) {
    function th_seo_load_promoted_hubs(array $ds): array {
        $rows = [];
        $seen = [];
        $today = $ds['today'] ?? gmdate('Y-m-d');
        $pdo = th_seo_connect_pdo();
        if ($pdo) {
            try {
                $st = $pdo->query("SELECT slug, title, h1, topic_keyword, category, status, updated_at, created_at FROM `promoted_hubs` ORDER BY updated_at DESC LIMIT 200");
                if ($st) {
                    foreach ($st->fetchAll() as $r) {
                        $slug = th_seo_slugify((string)($r['slug'] ?? ''), '');
                        if ($slug === '' || isset($seen[$slug])) continue;
                        $seen[$slug] = true;
                        $kw = trim((string)($r['topic_keyword'] ?? ''));
                        $matches = th_seo_match_topic_entities($ds, $kw);
                        $dbStatus = strtolower(trim((string)($r['status'] ?? 'active')));
                        $isIndexable = ($dbStatus === 'active' && $matches['totalMatches'] >= 2);
                        $rows[] = [
                            'slug' => $slug,
                            'canonicalPath' => '/hub/' . $slug,
                            'title' => trim((string)($r['title'] ?? ($kw . ' Wholesale Suppliers | Trade Heaven'))),
                            'h1' => trim((string)($r['h1'] ?? ($kw . ' — Wholesale Suppliers & Buyer RFQs'))),
                            'topicKeyword' => $kw,
                            'category' => trim((string)($r['category'] ?? '')),
                            'status' => $isIndexable ? 'active' : 'noindex',
                            'indexable' => $isIndexable,
                            'matchingCount' => $matches['totalMatches'],
                            'lastmod' => th_seo_iso_date($r['updated_at'] ?? ($r['created_at'] ?? $today), $today),
                        ];
                    }
                }
            } catch (Throwable $e) {}
        }
        $jsonFile = __DIR__ . '/data/promoted-hubs.json';
        $arr = th_seo_read_json($jsonFile);
        if (is_array($arr)) {
            foreach ($arr as $r) {
                if (!is_array($r)) continue;
                $slug = th_seo_slugify((string)($r['slug'] ?? ''), '');
                if ($slug === '' || isset($seen[$slug])) continue;
                $seen[$slug] = true;
                $kw = trim((string)($r['topic_keyword'] ?? ($r['topicKeyword'] ?? '')));
                $matches = th_seo_match_topic_entities($ds, $kw);
                $dbStatus = strtolower(trim((string)($r['status'] ?? 'active')));
                $isIndexable = ($dbStatus === 'active' && $matches['totalMatches'] >= 2);
                $rows[] = [
                    'slug' => $slug,
                    'canonicalPath' => '/hub/' . $slug,
                    'title' => trim((string)($r['title'] ?? ($kw . ' Wholesale Suppliers | Trade Heaven'))),
                    'h1' => trim((string)($r['h1'] ?? ($kw . ' — Wholesale Suppliers & Buyer RFQs'))),
                    'topicKeyword' => $kw,
                    'category' => trim((string)($r['category'] ?? '')),
                    'status' => $isIndexable ? 'active' : 'noindex',
                    'indexable' => $isIndexable,
                    'matchingCount' => $matches['totalMatches'],
                    'lastmod' => th_seo_iso_date($r['updated_at'] ?? ($r['updatedAt'] ?? $today), $today),
                ];
            }
        }
        return $rows;
    }
}

if (!function_exists('th_seo_category_metrics')) {
    /**
     * Computes real, strictly non-fabricated trade metrics for any category or country hub.
     */
    function th_seo_category_metrics(array $prods, array $sups, array $rfqs): array {
        $origins = [];
        $moqs = [];
        $prices = [];
        $incoterms = [];
        foreach ($prods as $p) {
            $ol = trim((string)($p['originLabel'] ?? ''));
            if ($ol !== '' && strcasecmp($ol, 'Global') !== 0) $origins[$ol] = true;
            if (is_numeric($p['moq'] ?? null) && (float)$p['moq'] > 0) {
                $moqs[] = ['val' => (float)$p['moq'], 'unit' => trim((string)($p['unit'] ?? ''))];
            }
            if (is_numeric($p['price'] ?? null) && (float)$p['price'] > 0) {
                $prices[] = (float)$p['price'];
            }
            if (!empty($p['incoterms'])) {
                foreach (explode(',', (string)$p['incoterms']) as $inc) {
                    $ti = strtoupper(trim($inc));
                    if ($ti !== '') $incoterms[$ti] = true;
                }
            }
        }
        foreach ($sups as $s) {
            $cl = trim((string)($s['countryLabel'] ?? ''));
            if ($cl !== '' && strcasecmp($cl, 'Global') !== 0) $origins[$cl] = true;
        }
        $moqRange = '';
        if (!empty($moqs)) {
            usort($moqs, function($a, $b) { return $a['val'] <=> $b['val']; });
            $minM = $moqs[0];
            $maxM = $moqs[count($moqs) - 1];
            if ($minM['val'] == $maxM['val']) {
                $moqRange = rtrim(rtrim(number_format($minM['val'], 2, '.', ','), '0'), '.') . ($minM['unit'] !== '' ? ' ' . $minM['unit'] : '');
            } else {
                $moqRange = rtrim(rtrim(number_format($minM['val'], 2, '.', ','), '0'), '.') . ' – ' . rtrim(rtrim(number_format($maxM['val'], 2, '.', ','), '0'), '.') . ($minM['unit'] !== '' ? ' ' . $minM['unit'] : '');
            }
        }
        $priceRange = '';
        if (!empty($prices)) {
            sort($prices);
            $priceRange = count($prices) === 1 || $prices[0] == $prices[count($prices) - 1]
                ? ('$' . number_format($prices[0], 2) . ' USD')
                : ('$' . number_format($prices[0], 2) . ' – $' . number_format($prices[count($prices) - 1], 2) . ' USD');
        }
        return [
            'productCount' => count($prods),
            'supplierCount' => count($sups),
            'rfqCount' => count($rfqs),
            'origins' => array_slice(array_keys($origins), 0, 8),
            'moqRange' => $moqRange,
            'priceRange' => $priceRange,
            'incoterms' => array_slice(array_keys($incoterms), 0, 6),
        ];
    }
}

if (!defined('TH_SEO_LIB_ONLY')) {
    $requested = strtolower(trim((string)($_GET['file'] ?? '')));
    if ($requested === '') {
        $uriPath = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/sitemap.xml', PHP_URL_PATH);
        $requested = strtolower(ltrim($uriPath, '/'));
    }
    $requested = basename($requested);
    if ($requested !== '' && substr($requested, -4) !== '.xml') {
        $requested .= '.xml';
    }
    if ($requested === '' || $requested === '.xml') {
        $requested = 'sitemap.xml';
    }

    // Legacy alias: single-hop 301 /sitemap-static.xml -> /sitemap-core.xml
    if ($requested === 'sitemap-static.xml') {
        header('Location: ' . TH_CANONICAL_ORIGIN . '/sitemap-core.xml', true, 301);
        exit();
    }

    $ds = th_seo_load_dataset();
    $today = $ds['today'];

    header('Content-Type: application/xml; charset=utf-8');
    header('Cache-Control: public, max-age=900, s-maxage=1800');
    header('X-Robots-Tag: noindex');

    switch ($requested) {
        case 'sitemap.xml':
        case 'sitemap_index.xml':
            $children = [
                'sitemap-core.xml',
                'sitemap-categories.xml',
                'sitemap-companies.xml',
                'sitemap-products.xml',
                'sitemap-suppliers-by-country.xml',
                'sitemap-rfqs.xml',
                'sitemap-blog.xml',
                'image-sitemap.xml',
            ];
            $lines = [
                '<?xml version="1.0" encoding="UTF-8"?>',
                '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            ];
            foreach ($children as $child) {
                $lines[] = '  <sitemap>';
                $lines[] = '    <loc>' . th_xml_esc(TH_CANONICAL_ORIGIN . '/' . $child) . '</loc>';
                $lines[] = '    <lastmod>' . th_xml_esc($today) . '</lastmod>';
                $lines[] = '  </sitemap>';
            }
            $lines[] = '</sitemapindex>';
            echo implode("\n", $lines) . "\n";
            exit();

        case 'sitemap-core.xml':
            $core = [
                ['loc' => TH_CANONICAL_ORIGIN . '/', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '1.0'],
                ['loc' => TH_CANONICAL_ORIGIN . TH_EN590_HUB_PATH, 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.95'],
                ['loc' => TH_CANONICAL_ORIGIN . '/commodities/en590-diesel-10ppm', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.95'],
                ['loc' => TH_CANONICAL_ORIGIN . '/commodities/jet-fuel-a1', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.95'],
                ['loc' => TH_CANONICAL_ORIGIN . '/commodities/icumsa-45-sugar', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.95'],
                ['loc' => TH_CANONICAL_ORIGIN . '/shop', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.9'],
                ['loc' => TH_CANONICAL_ORIGIN . '/suppliers', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.9'],
                ['loc' => TH_CANONICAL_ORIGIN . '/rfq', 'lastmod' => $today, 'changefreq' => 'hourly', 'priority' => '0.9'],
                ['loc' => TH_CANONICAL_ORIGIN . '/about-us', 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.6'],
                ['loc' => TH_CANONICAL_ORIGIN . '/contact', 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.6'],
                ['loc' => TH_CANONICAL_ORIGIN . '/trade-assurance', 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.7'],
                ['loc' => TH_CANONICAL_ORIGIN . '/verification-standards', 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.7'],
                ['loc' => TH_CANONICAL_ORIGIN . '/corridors', 'lastmod' => $today, 'changefreq' => 'weekly', 'priority' => '0.75'],
                ['loc' => TH_CANONICAL_ORIGIN . '/us-wholesale', 'lastmod' => $today, 'changefreq' => 'weekly', 'priority' => '0.8'],
                ['loc' => TH_CANONICAL_ORIGIN . '/premium-services', 'lastmod' => $today, 'changefreq' => 'weekly', 'priority' => '0.9'],
                ['loc' => TH_CANONICAL_ORIGIN . '/success-stories', 'lastmod' => $today, 'changefreq' => 'weekly', 'priority' => '0.85'],
                ['loc' => TH_CANONICAL_ORIGIN . '/blog', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.85'],
            ];
            $cmsStatePath = __DIR__ . '/assets/uploads/site_cms_state.json';
            if (@is_file($cmsStatePath)) {
                $cmsState = json_decode((string)@file_get_contents($cmsStatePath), true);
                if (is_array($cmsState) && is_array($cmsState['pages'] ?? null)) {
                    foreach ($cmsState['pages'] as $cp) {
                        if (empty($cp['is_published']) || empty($cp['slug'])) continue;
                        $cpSlug = preg_replace('/[^a-z0-9-]+/i', '-', strtolower(trim((string)$cp['slug'])));
                        $cpSlug = trim((string)$cpSlug, '-');
                        if ($cpSlug === '') continue;
                        $core[] = [
                            'loc' => TH_CANONICAL_ORIGIN . '/p/' . $cpSlug,
                            'lastmod' => !empty($cp['updated_at']) ? substr((string)$cp['updated_at'], 0, 10) : $today,
                            'changefreq' => 'weekly',
                            'priority' => '0.7',
                        ];
                    }
                }
            }
            foreach (th_seo_load_promoted_hubs($ds) as $ph) {
                if (empty($ph['indexable'])) continue;
                $core[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $ph['canonicalPath'],
                    'lastmod' => $ph['lastmod'],
                    'changefreq' => 'weekly',
                    'priority' => '0.85',
                ];
            }
            foreach ($ds['blogs'] as $b) {
                $core[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $b['canonicalPath'],
                    'lastmod' => $b['lastmod'],
                    'changefreq' => 'weekly',
                    'priority' => '0.75',
                ];
            }
            echo th_render_urlset_xml($core);
            exit();

        case 'sitemap-categories.xml':
            $entries = [];
            foreach ($ds['categories'] as $cat) {
                $entries[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $cat['canonicalPath'],
                    'lastmod' => $cat['lastmod'],
                    'changefreq' => 'daily',
                    'priority' => '0.85',
                ];
            }
            echo th_render_urlset_xml($entries);
            exit();

        case 'sitemap-companies.xml':
            $entries = [];
            foreach ($ds['suppliers'] as $sup) {
                if (!$sup['indexable']) continue;
                $entries[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $sup['canonicalPath'],
                    'lastmod' => $sup['lastmod'],
                    'changefreq' => 'weekly',
                    'priority' => '0.85',
                ];
                if (!empty($sup['linkedProducts'])) {
                    $entries[] = [
                        'loc' => TH_CANONICAL_ORIGIN . $sup['canonicalPath'] . '/products',
                        'lastmod' => $sup['lastmod'],
                        'changefreq' => 'weekly',
                        'priority' => '0.75',
                    ];
                }
                $entries[] = [
                    'loc' => TH_CANONICAL_ORIGIN . '/verify/' . $sup['slug'],
                    'lastmod' => $sup['lastmod'],
                    'changefreq' => 'weekly',
                    'priority' => '0.8',
                ];
            }
            echo th_render_urlset_xml($entries);
            exit();

        case 'sitemap-products.xml':
            $entries = [];
            foreach ($ds['products'] as $p) {
                if (!$p['indexable']) continue;
                $entries[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $p['canonicalPath'],
                    'lastmod' => $p['lastmod'],
                    'changefreq' => 'weekly',
                    'priority' => '0.8',
                ];
            }
            echo th_render_urlset_xml($entries);
            exit();

        case 'sitemap-suppliers-by-country.xml':
            $entries = [];
            foreach ($ds['supplierCountryPairs'] as $pair) {
                $entries[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $pair['canonicalPath'],
                    'lastmod' => $pair['lastmod'],
                    'changefreq' => 'weekly',
                    'priority' => '0.8',
                ];
            }
            echo th_render_urlset_xml($entries);
            exit();

        case 'sitemap-rfqs.xml':
            $entries = [
                ['loc' => TH_CANONICAL_ORIGIN . '/rfq', 'lastmod' => $today, 'changefreq' => 'hourly', 'priority' => '0.9'],
            ];
            $rfqCats = [];
            $rfqCatCountries = [];
            foreach ($ds['rfqs'] as $r) {
                if (!$r['indexable'] || $r['isExpired']) continue;
                $entries[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $r['canonicalPath'],
                    'lastmod' => $r['lastmod'],
                    'changefreq' => 'daily',
                    'priority' => '0.75',
                ];
                $cs = $r['categorySlug'];
                if ($cs !== '' && !isset($rfqCats[$cs])) {
                    $rfqCats[$cs] = $r['lastmod'];
                    $entries[] = [
                        'loc' => TH_CANONICAL_ORIGIN . '/rfq/' . $cs,
                        'lastmod' => $r['lastmod'],
                        'changefreq' => 'daily',
                        'priority' => '0.75',
                    ];
                }
                if ($cs !== '' && $r['countrySlug'] !== '' && $r['countrySlug'] !== 'global') {
                    $cc = $cs . '/' . $r['countrySlug'];
                    if (!isset($rfqCatCountries[$cc])) {
                        $rfqCatCountries[$cc] = $r['lastmod'];
                        $entries[] = [
                            'loc' => TH_CANONICAL_ORIGIN . '/rfq/' . $cc,
                            'lastmod' => $r['lastmod'],
                            'changefreq' => 'daily',
                            'priority' => '0.7',
                        ];
                    }
                }
            }
            echo th_render_urlset_xml($entries);
            exit();

        case 'sitemap-blog.xml':
            $entries = [
                ['loc' => TH_CANONICAL_ORIGIN . '/blog', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.85'],
            ];
            foreach ($ds['blogs'] as $b) {
                $entries[] = [
                    'loc' => TH_CANONICAL_ORIGIN . $b['canonicalPath'],
                    'lastmod' => $b['lastmod'],
                    'changefreq' => 'weekly',
                    'priority' => '0.8',
                ];
            }
            echo th_render_urlset_xml($entries);
            exit();

        case 'image-sitemap.xml':
            echo th_render_image_sitemap_xml($ds);
            exit();

        default:
            http_response_code(404);
            echo '<?xml version="1.0" encoding="UTF-8"?><error>Sitemap not found</error>' . "\n";
            exit();
    }
}
