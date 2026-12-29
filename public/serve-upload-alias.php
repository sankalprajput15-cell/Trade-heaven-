<?php
/**
 * Ultra-lightweight static virtual-image-alias resolver for Apache / BigRock cPanel.
 * Resolves missing /assets/uploads/<name> requests via direct match, virtual-image-aliases.json,
 * timestamp/extension normalization, or slug-prefix match across real files on disk,
 * serving valid assets with 1-year immutable caching and genuine HTTP 404 for invalid paths.
 */
declare(strict_types=1);

$rawFile = isset($_GET['f']) ? (string)$_GET['f'] : '';
$fileName = basename(trim(strtok($rawFile, '?') ?: ''));

if ($fileName === '' || !preg_match('/^[a-zA-Z0-9._-]+\.(webp|jpe?g|png|gif|avif|svg)$/i', $fileName)) {
    header('Cache-Control: public, max-age=300');
    http_response_code(404);
    exit;
}

$uploadsDir = __DIR__ . '/assets/uploads';
if (!is_dir($uploadsDir) && is_dir(__DIR__ . '/public/assets/uploads')) {
    $uploadsDir = __DIR__ . '/public/assets/uploads';
}
$realUploadsDir = realpath($uploadsDir);
if ($realUploadsDir === false) {
    header('Cache-Control: public, max-age=300');
    http_response_code(404);
    exit;
}

/**
 * Helper to locate a real file safely by exact name, lowercase extension, or swapped extension.
 */
$tryFindRealFile = static function (string $candidateName) use ($realUploadsDir): ?string {
    $base = basename($candidateName);
    if ($base === '') {
        return null;
    }
    $path = $realUploadsDir . DIRECTORY_SEPARATOR . $base;
    if (is_file($path)) {
        return $path;
    }
    $dotPos = strrpos($base, '.');
    if ($dotPos === false) {
        return null;
    }
    $stem = substr($base, 0, $dotPos);
    $extLower = strtolower(substr($base, $dotPos + 1));
    $exts = array_values(array_unique([$extLower, 'webp', 'jpg', 'jpeg', 'png']));
    foreach ($exts as $tryExt) {
        $tryPath = $realUploadsDir . DIRECTORY_SEPARATOR . $stem . '.' . $tryExt;
        if (is_file($tryPath)) {
            return $tryPath;
        }
    }
    return null;
};

$resolvedFile = $tryFindRealFile($fileName);

// 2. Virtual image alias map lookup (supports chained aliases up to 8 hops)
if ($resolvedFile === null) {
    $aliasCandidates = [
        $realUploadsDir . DIRECTORY_SEPARATOR . 'virtual-image-aliases.json',
        __DIR__ . '/data/virtual-image-aliases.json',
        __DIR__ . '/public/data/virtual-image-aliases.json',
    ];
    foreach ($aliasCandidates as $aliasFile) {
        if (!is_file($aliasFile)) {
            continue;
        }
        $rawJson = @file_get_contents($aliasFile);
        if (!$rawJson) {
            continue;
        }
        $map = @json_decode($rawJson, true);
        if (!is_array($map)) {
            continue;
        }

        $cur = $fileName;
        $curLower = strtolower($fileName);
        $hops = 0;
        while ($hops < 8) {
            $nextRaw = $map[$cur] ?? ($map[$curLower] ?? null);
            if (!is_string($nextRaw)) {
                break;
            }
            $next = basename(trim($nextRaw));
            if ($next === '' || $next === $cur) {
                break;
            }
            $cur = $next;
            $curLower = strtolower($next);
            $hops++;
            $hit = $tryFindRealFile($cur);
            if ($hit !== null) {
                $resolvedFile = $hit;
                break 2;
            }
        }
    }
}

// 3. Fallback: strip trailing millisecond timestamp (e.g. foo-1795634123889.webp -> foo.webp)
if ($resolvedFile === null) {
    $stripped = preg_replace('/-\d{10,14}(\.(?:webp|jpe?g|png|gif|avif|svg))$/i', '$1', $fileName);
    if (is_string($stripped) && $stripped !== '' && $stripped !== $fileName) {
        $resolvedFile = $tryFindRealFile($stripped);
    }
}

// 4. Fallback: long B2B slug prefix match (handles rotated hex hash / timestamp suffixes)
if ($resolvedFile === null && preg_match('/^(?:trade-heaven|auto|cat)-([a-z0-9-]+?)-(?:[a-f0-9]{8,14}|\d{10,14})\.(?:webp|jpe?g|png|gif|avif)$/i', $fileName, $m)) {
    $slugStem = strtolower($m[1]);
    if (strlen($slugStem) >= 12) {
        $prefixes = array_unique([
            'trade-heaven-' . $slugStem,
            'auto-' . $slugStem,
            'cat-' . $slugStem,
        ]);
        foreach ($prefixes as $prefix) {
            $matches = @glob($realUploadsDir . DIRECTORY_SEPARATOR . $prefix . '-*', GLOB_NOSORT);
            if (is_array($matches) && count($matches) > 0) {
                foreach ($matches as $candidate) {
                    if (is_file($candidate)) {
                        $resolvedFile = $candidate;
                        break 2;
                    }
                }
            }
        }
    }
}

if ($resolvedFile === null) {
    header('Cache-Control: public, max-age=300');
    http_response_code(404);
    exit;
}

// Strict path confinement check
$realTarget = realpath($resolvedFile);
if ($realTarget === false || strpos($realTarget, $realUploadsDir . DIRECTORY_SEPARATOR) !== 0 || !is_file($realTarget)) {
    header('Cache-Control: public, max-age=300');
    http_response_code(404);
    exit;
}

$ext = strtolower(pathinfo($realTarget, PATHINFO_EXTENSION));
$mimeMap = [
    'webp' => 'image/webp',
    'jpg'  => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png'  => 'image/png',
    'gif'  => 'image/gif',
    'avif' => 'image/avif',
    'svg'  => 'image/svg+xml',
];
$mime = $mimeMap[$ext] ?? 'application/octet-stream';
$size = @filesize($realTarget);
$mtime = @filemtime($realTarget) ?: time();
$etag = '"' . md5($realTarget . ':' . $size . ':' . $mtime) . '"';

header('Content-Type: ' . $mime);
header('Cache-Control: public, max-age=31536000, immutable');
header('ETag: ' . $etag);
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
header('X-Content-Type-Options: nosniff');

if (isset($_SERVER['HTTP_IF_NONE_MATCH']) && trim((string)$_SERVER['HTTP_IF_NONE_MATCH']) === $etag) {
    http_response_code(304);
    exit;
}

if ($size !== false) {
    header('Content-Length: ' . $size);
}
readfile($realTarget);
exit;
