<?php
declare(strict_types=1);

/**
 * Trade Heaven (tradeheaven.net) — Rate-Limited Outreach Email Queue / Sender
 * Upload to cPanel: public_html/api/send_outreach_email.php
 *
 * Protected by X-Admin-Key header (or Authorization: Bearer <ADMIN_SECRET_KEY>).
 * Safeguards domain sender reputation on BigRock cPanel:
 *   - Hard max of 20 emails per batch
 *   - Hourly cap checked against `lead_outreach_log` table (default 60/hour)
 *   - 24-hour per-recipient dedupe guard (no accidental double-sends)
 *   - Header-injection stripping & RFC email validation
 *   - Supports mode: "queue" (safe Roundcube/cron queue) or "send" (PHP mail / SMTP env)
 */

require_once __DIR__ . '/config.php';

apply_cors_headers(false);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['success' => false, 'error' => 'Method not allowed. Use POST.'], 405);
}

$adminKey = get_request_header('X-Admin-Key');
if ($adminKey === '') {
    $authHeader = get_request_header('Authorization');
    if (preg_match('/^Bearer\s+(.+)$/i', $authHeader, $m)) {
        $adminKey = trim($m[1]);
    }
}
if (!verify_secret_key(ADMIN_SECRET_KEY, $adminKey)) {
    json_response(['success' => false, 'error' => 'Unauthorized: invalid or missing admin key.'], 401);
}

define('OUTREACH_MAX_PER_BATCH', 20);
define('OUTREACH_MAX_PER_HOUR', 60);
define('OUTREACH_DEFAULT_FROM', getenv('TH_OUTREACH_FROM_EMAIL') ?: 'trade@tradeheaven.net');
define('OUTREACH_DEFAULT_FROM_NAME', getenv('TH_OUTREACH_FROM_NAME') ?: 'Trade Heaven Global Desk');

function strip_header_crlf(string $value): string
{
    return trim(str_replace(["\r", "\n", "%0a", "%0d", "\0"], ' ', $value));
}

function encode_mime_header(string $value): string
{
    $clean = strip_header_crlf($value);
    if (function_exists('mb_encode_mimeheader')) {
        return mb_encode_mimeheader($clean, 'UTF-8', 'B');
    }
    return $clean;
}

$body = read_json_body();
$messages = $body['messages'] ?? null;
$mode = ($body['mode'] ?? 'queue') === 'send' ? 'send' : 'queue';
$confirmed = (bool) ($body['confirmed'] ?? false);

if (!$confirmed) {
    json_response(['success' => false, 'error' => 'Explicit confirmation required before dispatching emails.'], 400);
}
if (!is_array($messages) || count($messages) === 0) {
    json_response(['success' => false, 'error' => 'Provide at least one email message.'], 400);
}
if (count($messages) > OUTREACH_MAX_PER_BATCH) {
    json_response([
        'success' => false,
        'error' => 'Batch exceeds the safety limit of ' . OUTREACH_MAX_PER_BATCH . ' emails per run.',
    ], 400);
}

$fromEmail = strip_header_crlf((string) ($body['from_email'] ?? OUTREACH_DEFAULT_FROM));
if (!filter_var($fromEmail, FILTER_VALIDATE_EMAIL)) {
    $fromEmail = OUTREACH_DEFAULT_FROM;
}
$fromName = strip_header_crlf((string) ($body['from_name'] ?? OUTREACH_DEFAULT_FROM_NAME));

try {
    $pdo = get_pdo();
} catch (Throwable $e) {
    json_response(['success' => false, 'error' => 'Database connection failed. Check api/config.php credentials.'], 500);
}

// Enforce hourly domain reputation cap
try {
    $hourlyStmt = $pdo->query(
        "SELECT COUNT(*) AS cnt FROM `lead_outreach_log`
         WHERE `status` IN ('sent', 'queued')
           AND `created_at` >= (UTC_TIMESTAMP() - INTERVAL 1 HOUR)"
    );
    $sentLastHour = (int) (($hourlyStmt->fetch()['cnt']) ?? 0);
    if (($sentLastHour + count($messages)) > OUTREACH_MAX_PER_HOUR) {
        $remaining = max(0, OUTREACH_MAX_PER_HOUR - $sentLastHour);
        json_response([
            'success' => false,
            'error' => "Hourly safety limit reached ({$sentLastHour}/" . OUTREACH_MAX_PER_HOUR . "). You can send up to {$remaining} more email(s) this hour.",
        ], 429);
    }
} catch (Throwable $e) {
    json_response(['success' => false, 'error' => 'Could not verify outreach rate limit table. Run the migration SQL first.'], 500);
}

$batchId = 'out_' . date('YmdHis') . '_' . bin2hex(random_bytes(4));
$queuedCount = 0;
$sentCount = 0;
$skippedCount = 0;
$failedCount = 0;
$results = [];

$dupCheckStmt = $pdo->prepare(
    "SELECT COUNT(*) AS cnt FROM `lead_outreach_log`
     WHERE `recipient_email` = :email
       AND `status` IN ('sent', 'queued')
       AND `created_at` >= (UTC_TIMESTAMP() - INTERVAL 24 HOUR)"
);

$insertLogStmt = $pdo->prepare(
    "INSERT INTO `lead_outreach_log`
     (`batch_id`, `recipient_email`, `company_name`, `role`, `country`, `subject`, `channel`, `status`, `error_message`, `sent_at`)
     VALUES
     (:batch_id, :recipient_email, :company_name, :role, :country, :subject, :channel, :status, :error_message, :sent_at)"
);

foreach ($messages as $idx => $msg) {
    if (!is_array($msg)) {
        $failedCount++;
        $results[] = ['index' => $idx, 'status' => 'failed', 'error' => 'Invalid message entry.'];
        continue;
    }

    $toEmail = strtolower(strip_header_crlf((string) ($msg['to_email'] ?? '')));
    if ($toEmail === '' || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
        $failedCount++;
        $results[] = ['index' => $idx, 'email' => $toEmail, 'status' => 'failed', 'error' => 'Invalid recipient email.'];
        continue;
    }

    $companyName = clean_text($msg['company_name'] ?? '', 190);
    $role = strtolower(trim((string) ($msg['role'] ?? 'buyer'))) === 'supplier' ? 'supplier' : 'buyer';
    $country = clean_text($msg['country'] ?? '', 100);
    $subject = strip_header_crlf(clean_text($msg['subject'] ?? '', 255));
    $textBody = trim((string) ($msg['body'] ?? ''));

    if ($subject === '' || $textBody === '') {
        $failedCount++;
        $results[] = ['index' => $idx, 'email' => $toEmail, 'status' => 'failed', 'error' => 'Subject and body are required.'];
        continue;
    }

    // Prevent double-sending to the same recipient within 24 hours
    $dupCheckStmt->execute([':email' => $toEmail]);
    $recentCount = (int) (($dupCheckStmt->fetch()['cnt']) ?? 0);
    if ($recentCount > 0) {
        $skippedCount++;
        $insertLogStmt->execute([
            ':batch_id' => $batchId,
            ':recipient_email' => $toEmail,
            ':company_name' => $companyName,
            ':role' => $role,
            ':country' => $country,
            ':subject' => $subject,
            ':channel' => $mode === 'send' ? 'php_mail' : 'queue',
            ':status' => 'skipped',
            ':error_message' => 'Already emailed or queued in the past 24 hours.',
            ':sent_at' => null,
        ]);
        $results[] = ['index' => $idx, 'email' => $toEmail, 'status' => 'skipped', 'reason' => 'Already sent/queued within 24h.'];
        continue;
    }

    if ($mode === 'queue') {
        $insertLogStmt->execute([
            ':batch_id' => $batchId,
            ':recipient_email' => $toEmail,
            ':company_name' => $companyName,
            ':role' => $role,
            ':country' => $country,
            ':subject' => $subject,
            ':channel' => 'queue',
            ':status' => 'queued',
            ':error_message' => '',
            ':sent_at' => null,
        ]);
        $queuedCount++;
        $results[] = ['index' => $idx, 'email' => $toEmail, 'status' => 'queued'];
        continue;
    }

    // Send immediately via cPanel PHP mail() using safe UTF-8 headers
    $headers = [
        'From: ' . encode_mime_header($fromName) . " <{$fromEmail}>",
        'Reply-To: ' . $fromEmail,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        'X-Mailer: TradeHeaven-Outreach/1.0',
    ];
    $ok = @mail($toEmail, encode_mime_header($subject), $textBody, implode("\r\n", $headers));

    if ($ok) {
        $insertLogStmt->execute([
            ':batch_id' => $batchId,
            ':recipient_email' => $toEmail,
            ':company_name' => $companyName,
            ':role' => $role,
            ':country' => $country,
            ':subject' => $subject,
            ':channel' => 'php_mail',
            ':status' => 'sent',
            ':error_message' => '',
            ':sent_at' => gmdate('Y-m-d H:i:s'),
        ]);
        $sentCount++;
        $results[] = ['index' => $idx, 'email' => $toEmail, 'status' => 'sent'];
    } else {
        $insertLogStmt->execute([
            ':batch_id' => $batchId,
            ':recipient_email' => $toEmail,
            ':company_name' => $companyName,
            ':role' => $role,
            ':country' => $country,
            ':subject' => $subject,
            ':channel' => 'php_mail',
            ':status' => 'failed',
            ':error_message' => 'mail() returned false — verify cPanel SMTP / mail routing.',
            ':sent_at' => null,
        ]);
        $failedCount++;
        $results[] = ['index' => $idx, 'email' => $toEmail, 'status' => 'failed', 'error' => 'Server mail() failed.'];
    }
}

json_response([
    'success' => true,
    'batch_id' => $batchId,
    'mode' => $mode,
    'queued' => $queuedCount,
    'sent' => $sentCount,
    'skipped' => $skippedCount,
    'failed' => $failedCount,
    'results' => $results,
]);
