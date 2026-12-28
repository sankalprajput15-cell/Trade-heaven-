<?php
// Trade Heaven — Zero-Touch Supplier Auto-Publisher RSS 2.0 Feed
// Mapped via .htaccess to https://tradeheaven.net/feed/suppliers.xml
// Designed for Make.com, Buffer, or Zapier auto-posting to LinkedIn & Facebook.

if (!defined('TH_SEO_LIB_ONLY')) {
    define('TH_SEO_LIB_ONLY', true);
}
require_once __DIR__ . '/sitemap.php';
if (is_file(__DIR__ . '/social-enrich.php')) {
    require_once __DIR__ . '/social-enrich.php';
}

$ds = th_seo_load_dataset();
$suppliers = array_values(array_filter($ds['suppliers'], function($s) {
    return !empty($s['indexable']);
}));

usort($suppliers, function($a, $b) {
    return strcmp((string)($b['lastmod'] ?? ''), (string)($a['lastmod'] ?? ''));
});

$suppliers = array_slice($suppliers, 0, 50);

header('Content-Type: application/rss+xml; charset=utf-8');
header('Cache-Control: public, max-age=900, s-maxage=1800');

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">' . "\n";
echo "  <channel>\n";
echo '    <title>Trade Heaven — Newly Approved Global Suppliers</title>' . "\n";
echo '    <link>' . th_xml_esc(TH_CANONICAL_ORIGIN . '/suppliers') . "</link>\n";
echo '    <description>Live B2B supplier directory feed with 1200x630 social cards and ready-to-publish captions for Trade Heaven.</description>' . "\n";
echo '    <language>en-us</language>' . "\n";
echo '    <atom:link href="' . th_xml_esc(TH_CANONICAL_ORIGIN . '/feed/suppliers.xml') . '" rel="self" type="application/rss+xml" />' . "\n";
echo '    <lastBuildDate>' . gmdate(DATE_RSS) . "</lastBuildDate>\n";

foreach ($suppliers as $sup) {
    $companyUrl = TH_CANONICAL_ORIGIN . '/company/' . $sup['slug'];
    $verifyUrl = TH_CANONICAL_ORIGIN . '/verify/' . $sup['slug'];
    $ogUrl = TH_CANONICAL_ORIGIN . '/og-card.php?type=company&slug=' . rawurlencode($sup['slug']);
    $pubTs = @strtotime((string)($sup['lastmod'] ?? '')) ?: time();
    $pubDate = gmdate(DATE_RSS, $pubTs);

    $sectorTag = preg_replace('/[^A-Za-z0-9]/', '', (string)($sup['category'] ?: 'Wholesale'));
    $countryTag = preg_replace('/[^A-Za-z0-9]/', '', (string)($sup['countryLabel'] ?: 'Global'));
    $rawHashtags = ['#TradeHeaven', '#B2BWholesale', '#GlobalTrade'];
    if ($sectorTag !== '') $rawHashtags[] = '#' . $sectorTag;
    if ($countryTag !== '') $rawHashtags[] = '#' . $countryTag;
    $seenTags = [];
    $uniqueTags = [];
    foreach ($rawHashtags as $ht) {
        $key = strtolower($ht);
        if (isset($seenTags[$key])) continue;
        $seenTags[$key] = true;
        $uniqueTags[] = $ht;
    }

    $socialSameAs = function_exists('th_social_extract_same_as')
        ? th_social_extract_same_as($sup['socialLinks'] ?? [], (string)($sup['website'] ?? ''))
        : [];
    $socialLine = !empty($socialSameAs) ? ("\nOfficial Links: " . implode(' | ', array_slice($socialSameAs, 0, 3))) : '';

    $caption = "Welcome to Trade Heaven: {$sup['name']} ({$sup['countryLabel']})\n"
        . "Primary Sector: {$sup['category']}\n"
        . "Storefront: {$companyUrl}\n"
        . "Verification Record: {$verifyUrl}"
        . $socialLine
        . "\n\n" . implode(' ', $uniqueTags);

    echo "    <item>\n";
    echo '      <title>' . th_xml_esc($sup['name'] . ' — Supplier in ' . $sup['countryLabel']) . "</title>\n";
    echo '      <link>' . th_xml_esc($companyUrl) . "</link>\n";
    echo '      <guid isPermaLink="true">' . th_xml_esc($companyUrl) . "</guid>\n";
    echo '      <pubDate>' . th_xml_esc($pubDate) . "</pubDate>\n";
    echo '      <description>' . th_xml_esc($caption) . "</description>\n";
    echo '      <media:content url="' . th_xml_esc($ogUrl) . '" medium="image" type="image/png" width="1200" height="630" />' . "\n";
    echo "    </item>\n";
}

echo "  </channel>\n";
echo "</rss>\n";
