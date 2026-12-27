<?php
// Trade Heaven — Dynamic 1200x630 Open Graph Social Card Generator (PHP GD)
// Cached under /data/og-cache/ with graceful fallback to /og-image.png.

if (!defined('TH_SEO_LIB_ONLY')) {
    define('TH_SEO_LIB_ONLY', true);
}
require_once __DIR__ . '/sitemap.php';

$type = strtolower(trim((string)($_GET['type'] ?? 'company')));
$slug = th_seo_slugify((string)($_GET['slug'] ?? ''), '');

$serveFallback = function(): void {
    $fallback = __DIR__ . '/og-image.png';
    if (is_file($fallback)) {
        header('Content-Type: image/png');
        header('Cache-Control: public, max-age=86400');
        readfile($fallback);
        exit;
    }
    http_response_code(404);
    exit;
};

if ($slug === '' || !function_exists('imagecreatetruecolor')) {
    $serveFallback();
}

$ds = th_seo_load_dataset();
$title = 'Trade Heaven Verified Entity';
$subtitle = 'Global B2B Wholesale Marketplace';
$badge = 'VERIFIED SUPPLIER';

if ($type === 'product' && isset($ds['prodBySlug'][$slug])) {
    $p = $ds['products'][$ds['prodBySlug'][$slug]];
    $title = $p['name'];
    $subtitle = $p['category'] . ' • ' . $p['originLabel'];
    $badge = 'WHOLESALE PRODUCT LISTING';
} elseif ($type === 'verify' && isset($ds['supBySlug'][$slug])) {
    $s = $ds['suppliers'][$ds['supBySlug'][$slug]];
    $title = $s['name'];
    $subtitle = $s['countryLabel'] . ' • ' . ($s['category'] ?: 'B2B Wholesale');
    $badge = !empty($s['verified']) ? 'KYB VERIFICATION RECORD' : 'SUPPLIER PROFILE';
} elseif ($type === 'products' && isset($ds['supBySlug'][$slug])) {
    $s = $ds['suppliers'][$ds['supBySlug'][$slug]];
    $title = $s['name'] . ' — Catalog';
    $subtitle = count($s['linkedProducts']) . ' Wholesale Listings • ' . $s['countryLabel'];
    $badge = 'COMPANY PRODUCT CATALOG';
} elseif (isset($ds['supBySlug'][$slug])) {
    $s = $ds['suppliers'][$ds['supBySlug'][$slug]];
    $title = $s['name'];
    $subtitle = $s['countryLabel'] . ' • ' . ($s['category'] ?: 'B2B Wholesale');
    $badge = !empty($s['verified']) ? 'VERIFIED SUPPLIER' : 'ACTIVE SUPPLIER';
} else {
    $serveFallback();
}

$cacheDir = __DIR__ . '/data/og-cache';
if (!is_dir($cacheDir)) @mkdir($cacheDir, 0755, true);
$cacheHash = md5($type . '|' . $slug . '|' . $title . '|' . $subtitle . '|' . $badge);
$cacheFile = $cacheDir . '/' . preg_replace('/[^a-z0-9_-]/', '', $type) . '-' . $cacheHash . '.png';

if (is_file($cacheFile) && (time() - (int)@filemtime($cacheFile)) < 604800) {
    header('Content-Type: image/png');
    header('Cache-Control: public, max-age=604800');
    readfile($cacheFile);
    exit;
}

$w = 1200;
$h = 630;
$im = @imagecreatetruecolor($w, $h);
if (!$im) $serveFallback();

$white = imagecolorallocate($im, 255, 255, 255);
$navy = imagecolorallocate($im, 15, 23, 42);
$blue = imagecolorallocate($im, 29, 78, 216);
$emeraldBg = imagecolorallocate($im, 236, 253, 245);
$emeraldTxt = imagecolorallocate($im, 4, 120, 87);
$emeraldBorder = imagecolorallocate($im, 16, 185, 129);
$slate = imagecolorallocate($im, 71, 85, 105);
$lightBorder = imagecolorallocate($im, 226, 232, 240);
$softBg = imagecolorallocate($im, 248, 250, 252);

imagefill($im, 0, 0, $softBg);

// Outer card safe zone (centered 1080x560 inside 1200x630)
imagefilledrectangle($im, 60, 35, 1140, 595, $white);
imagerectangle($im, 60, 35, 1140, 595, $lightBorder);

// Top navy accent bar
imagefilledrectangle($im, 60, 35, 1140, 50, $navy);
imagefilledrectangle($im, 60, 35, 360, 50, $blue);

// Badge pill
imagefilledrectangle($im, 104, 102, 420, 146, $emeraldBg);
imagerectangle($im, 104, 102, 420, 146, $emeraldBorder);
imagefilledellipse($im, 128, 124, 12, 12, $emeraldBorder);

// Locate TTF font if available on server
$fontPaths = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf',
];
$fontBold = '';
foreach ($fontPaths as $fp) {
    if (is_file($fp) && is_readable($fp)) {
        $fontBold = $fp;
        break;
    }
}
$fontRegPaths = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
    '/usr/share/fonts/dejavu/DejaVuSans.ttf',
];
$fontReg = $fontBold;
foreach ($fontRegPaths as $fp) {
    if (is_file($fp) && is_readable($fp)) {
        $fontReg = $fp;
        break;
    }
}

$wrapLines = function(string $text, int $maxChars, int $maxLines = 2): array {
    $words = preg_split('/\s+/', trim($text)) ?: [];
    $lines = [];
    $cur = '';
    foreach ($words as $wd) {
        $try = $cur === '' ? $wd : ($cur . ' ' . $wd);
        if (strlen($try) <= $maxChars) {
            $cur = $try;
        } else {
            if ($cur !== '') $lines[] = $cur;
            $cur = $wd;
            if (count($lines) >= $maxLines) break;
        }
    }
    if ($cur !== '' && count($lines) < $maxLines) $lines[] = $cur;
    return $lines;
};

if ($fontBold !== '') {
    imagettftext($im, 13, 0, 146, 130, $emeraldTxt, $fontBold, $badge);
    $titleLines = $wrapLines($title, 28, 2);
    $y = 245;
    foreach ($titleLines as $ln) {
        imagettftext($im, 38, 0, 104, $y, $navy, $fontBold, $ln);
        $y += 58;
    }
    imagettftext($im, 20, 0, 104, max($y + 20, 390), $slate, $fontReg, substr($subtitle, 0, 58));

    // Bottom separator & branding
    imageline($im, 104, 488, 1096, 488, $lightBorder);
    imagettftext($im, 22, 0, 104, 540, $navy, $fontBold, 'Trade Heaven');
    imagettftext($im, 16, 0, 320, 540, $blue, $fontReg, 'Global B2B Wholesale Marketplace');
    imagettftext($im, 18, 0, 880, 540, $slate, $fontBold, 'tradeheaven.net');
} else {
    imagestring($im, 4, 144, 116, $badge, $emeraldTxt);
    $titleLines = $wrapLines($title, 52, 2);
    $y = 225;
    foreach ($titleLines as $ln) {
        imagestring($im, 5, 104, $y, $ln, $navy);
        $y += 32;
    }
    imagestring($im, 4, 104, 340, substr($subtitle, 0, 72), $slate);
    imageline($im, 104, 488, 1096, 488, $lightBorder);
    imagestring($im, 5, 104, 520, 'Trade Heaven  |  tradeheaven.net', $navy);
}

ob_start();
imagepng($im, null, 7);
$pngData = ob_get_clean();
imagedestroy($im);

if (is_string($pngData) && $pngData !== '') {
    if (is_dir($cacheDir) && is_writable($cacheDir)) {
        @file_put_contents($cacheFile, $pngData, LOCK_EX);
    }
    header('Content-Type: image/png');
    header('Cache-Control: public, max-age=604800');
    echo $pngData;
    exit;
}

$serveFallback();
