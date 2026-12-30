<?php
declare(strict_types=1);

/**
 * Trade Heaven (tradeheaven.net) — Bulk Verified Lead Deduplication & Import Endpoint
 * Upload to cPanel: public_html/api/bulk_import_leads.php
 *
 * Protected by X-Admin-Key header (or Authorization: Bearer <ADMIN_SECRET_KEY>).
 * Supports two modes via JSON POST body:
 *   - mode: "check_only" -> checks duplicates against `buyers` & `suppliers` without writing
 *   - mode: "commit"     -> saves approved rows in a single MySQL transaction
 *
 * duplicate_action: "skip" | "merge_missing"
 * Returns exact counts: { success, inserted, skipped_duplicates, updated, errors, results }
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

$body = read_json_body();
$mode = ($body['mode'] ?? 'commit') === 'check_only' ? 'check_only' : 'commit';
$duplicateAction = ($body['duplicate_action'] ?? 'skip') === 'merge_missing' ? 'merge_missing' : 'skip';
$leads = $body['leads'] ?? null;

if (!is_array($leads) || count($leads) === 0) {
    json_response(['success' => false, 'error' => 'Provide a non-empty leads array.'], 400);
}
if (count($leads) > 250) {
    json_response(['success' => false, 'error' => 'Batch limit exceeded. Max 250 leads per request.'], 400);
}

function norm_lower(string $val, int $maxLen = 190): string
{
    $clean = preg_replace('/\s+/', ' ', trim($val)) ?? '';
    if (function_exists('mb_strtolower')) {
        $clean = mb_strtolower($clean, 'UTF-8');
    } else {
        $clean = strtolower($clean);
    }
    return clean_text($clean, $maxLen);
}

function sanitize_whatsapp_digits(string $raw): string
{
    $digits = preg_replace('/\D+/', '', $raw) ?? '';
    if (strlen($digits) < 7 || strlen($digits) > 16) {
        return '';
    }
    return $digits;
}

function sanitize_http_url(string $raw, int $maxLen = 500): string
{
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return '';
    }
    if (!preg_match('/^https?:\/\//i', $trimmed)) {
        if (strpos($trimmed, ':') !== false) {
            // Block javascript:, data:, vbscript:, etc.
            return '';
        }
        $trimmed = 'https://' . $trimmed;
    }
    $parts = parse_url($trimmed);
    if (!is_array($parts)) {
        return '';
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    if ($scheme !== 'http' && $scheme !== 'https') {
        return '';
    }
    if (empty($parts['host']) || strpos((string) $parts['host'], '.') === false) {
        return '';
    }
    return clean_text($trimmed, $maxLen);
}

function sanitize_email(string $raw): ?string
{
    $email = norm_lower($raw, 190);
    if ($email === '') {
        return null;
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return null;
    }
    return $email;
}

function normalize_lead(array $raw): array
{
    $roleRaw = strtolower(trim((string) ($raw['role'] ?? 'buyer')));
    $role = $roleRaw === 'supplier' ? 'supplier' : 'buyer';
    $companyName = clean_text($raw['company_name'] ?? '', 190);
    $country = clean_text($raw['country'] ?? '', 100);
    $city = clean_text($raw['city'] ?? '', 120);
    $category = clean_text($raw['category'] ?? '', 150);
    $productsTraded = clean_text($raw['products_traded'] ?? '', 2000);
    $emailNorm = sanitize_email((string) ($raw['email'] ?? ''));
    $whatsappDigits = sanitize_whatsapp_digits((string) ($raw['whatsapp_number'] ?? ''));
    $website = sanitize_http_url((string) ($raw['website'] ?? ''), 255);
    $verifRaw = trim((string) ($raw['verification_status'] ?? 'Pending'));
    $verificationStatus = strcasecmp($verifRaw, 'Verified') === 0 ? 'Verified' : 'Pending';
    $sourceUrl = sanitize_http_url((string) ($raw['source_url'] ?? ''), 500);
    $tradePreferences = clean_text($raw['trade_preferences'] ?? '', 2000);
    $notes = clean_text($raw['notes'] ?? '', 2000);

    return [
        'company_name' => $companyName,
        'company_name_norm' => norm_lower($companyName, 190),
        'role' => $role,
        'country' => $country,
        'country_norm' => norm_lower($country, 100),
        'city' => $city,
        'category' => $category,
        'products_traded' => $productsTraded,
        'email' => $emailNorm,
        'email_normalized' => $emailNorm,
        'whatsapp_number' => $whatsappDigits,
        'website' => $website,
        'verification_status' => $verificationStatus,
        'source_url' => $sourceUrl,
        'trade_preferences' => $tradePreferences,
        'notes' => $notes,
    ];
}

function find_existing_duplicate(PDO $pdo, string $table, array $lead): ?array
{
    $allowedTables = ['buyers', 'suppliers'];
    if (!in_array($table, $allowedTables, true)) {
        return null;
    }

    // Check by normalized email
    if ($lead['email_normalized'] !== null && $lead['email_normalized'] !== '') {
        $stmt = $pdo->prepare("SELECT * FROM `{$table}` WHERE `email_normalized` = :email LIMIT 1");
        $stmt->execute([':email' => $lead['email_normalized']]);
        $row = $stmt->fetch();
        if (is_array($row)) {
            return ['row' => $row, 'reason' => 'email'];
        }
    }

    // Check by sanitized WhatsApp / phone digits
    if ($lead['whatsapp_number'] !== '') {
        $stmt = $pdo->prepare("SELECT * FROM `{$table}` WHERE `whatsapp_number` = :wa AND `whatsapp_number` != '' LIMIT 1");
        $stmt->execute([':wa' => $lead['whatsapp_number']]);
        $row = $stmt->fetch();
        if (is_array($row)) {
            return ['row' => $row, 'reason' => 'whatsapp_number'];
        }
    }

    // Check by exact normalized company_name + country
    if ($lead['company_name_norm'] !== '' && $lead['country_norm'] !== '') {
        $stmt = $pdo->prepare(
            "SELECT * FROM `{$table}` WHERE `company_name_norm` = :name AND `country_norm` = :country LIMIT 1"
        );
        $stmt->execute([
            ':name' => $lead['company_name_norm'],
            ':country' => $lead['country_norm'],
        ]);
        $row = $stmt->fetch();
        if (is_array($row)) {
            return ['row' => $row, 'reason' => 'company_name+country'];
        }
    }

    return null;
}

try {
    $pdo = get_pdo();
} catch (Throwable $e) {
    json_response(['success' => false, 'error' => 'Database connection failed. Check api/config.php credentials.'], 500);
}

$inserted = 0;
$skippedDuplicates = 0;
$updated = 0;
$errors = [];
$results = [];

// Track in-batch duplicates so two identical rows in the same payload are flagged cleanly
$seenEmails = [];
$seenWhatsapp = [];
$seenNameCountry = [];

$executeInsert = static function (PDO $pdo, string $table, array $lead): int {
    $sql = "INSERT INTO `{$table}` (
        `company_name`, `company_name_norm`, `role`, `country`, `country_norm`,
        `city`, `category`, `products_traded`, `email`, `email_normalized`,
        `whatsapp_number`, `website`, `verification_status`, `source_url`,
        `trade_preferences`, `notes`
    ) VALUES (
        :company_name, :company_name_norm, :role, :country, :country_norm,
        :city, :category, :products_traded, :email, :email_normalized,
        :whatsapp_number, :website, :verification_status, :source_url,
        :trade_preferences, :notes
    )";
    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':company_name' => $lead['company_name'],
        ':company_name_norm' => $lead['company_name_norm'],
        ':role' => $lead['role'],
        ':country' => $lead['country'],
        ':country_norm' => $lead['country_norm'],
        ':city' => $lead['city'],
        ':category' => $lead['category'],
        ':products_traded' => $lead['products_traded'],
        ':email' => $lead['email'],
        ':email_normalized' => $lead['email_normalized'],
        ':whatsapp_number' => $lead['whatsapp_number'],
        ':website' => $lead['website'],
        ':verification_status' => $lead['verification_status'],
        ':source_url' => $lead['source_url'],
        ':trade_preferences' => $lead['trade_preferences'],
        ':notes' => $lead['notes'],
    ]);
    return (int) $pdo->lastInsertId();
};

$executeMergeMissing = static function (PDO $pdo, string $table, array $existing, array $lead): bool {
    $fieldsToFill = [
        'city',
        'category',
        'products_traded',
        'whatsapp_number',
        'website',
        'source_url',
        'trade_preferences',
        'notes',
    ];
    $sets = [];
    $params = [':id' => (int) $existing['id']];

    foreach ($fieldsToFill as $col) {
        $existingVal = trim((string) ($existing[$col] ?? ''));
        $incomingVal = trim((string) ($lead[$col] ?? ''));
        if ($existingVal === '' && $incomingVal !== '') {
            $sets[] = "`{$col}` = :{$col}";
            $params[":{$col}"] = $incomingVal;
        }
    }

    // Only fill email when currently empty and incoming email is valid
    if (empty($existing['email_normalized']) && !empty($lead['email_normalized'])) {
        $sets[] = "`email` = :email";
        $sets[] = "`email_normalized` = :email_normalized";
        $params[':email'] = $lead['email'];
        $params[':email_normalized'] = $lead['email_normalized'];
    }

    // Upgrade verification status Pending -> Verified if incoming row is verified
    if (($existing['verification_status'] ?? 'Pending') !== 'Verified' && $lead['verification_status'] === 'Verified') {
        $sets[] = "`verification_status` = 'Verified'";
    }

    if (count($sets) === 0) {
        return false;
    }

    $sql = "UPDATE `{$table}` SET " . implode(', ', $sets) . " WHERE `id` = :id";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return true;
};

if ($mode === 'commit') {
    $pdo->beginTransaction();
}

try {
    foreach ($leads as $index => $rawLead) {
        if (!is_array($rawLead)) {
            $errors[] = "Row #{$index}: invalid record object.";
            continue;
        }
        $lead = normalize_lead($rawLead);

        if ($lead['company_name'] === '' || $lead['country'] === '') {
            $errors[] = "Row #{$index}: company_name and country are required.";
            $results[] = [
                'index' => $index,
                'status' => 'error',
                'is_duplicate' => false,
                'duplicate_reason' => '',
                'message' => 'Missing required company_name or country.',
            ];
            continue;
        }

        $table = $lead['role'] === 'supplier' ? 'suppliers' : 'buyers';
        $ncKey = $table . '|' . $lead['company_name_norm'] . '|' . $lead['country_norm'];

        // Check in-batch collision first
        $inBatchReason = '';
        if ($lead['email_normalized'] !== null && isset($seenEmails[$table . '|' . $lead['email_normalized']])) {
            $inBatchReason = 'email (duplicate in batch)';
        } elseif ($lead['whatsapp_number'] !== '' && isset($seenWhatsapp[$table . '|' . $lead['whatsapp_number']])) {
            $inBatchReason = 'whatsapp_number (duplicate in batch)';
        } elseif (isset($seenNameCountry[$ncKey])) {
            $inBatchReason = 'company_name+country (duplicate in batch)';
        }

        // Check database collision in target table (`buyers` or `suppliers`)
        $dbMatch = $inBatchReason === '' ? find_existing_duplicate($pdo, $table, $lead) : null;
        $isDuplicate = $inBatchReason !== '' || $dbMatch !== null;
        $reason = $inBatchReason !== '' ? $inBatchReason : ($dbMatch['reason'] ?? '');

        if ($mode === 'check_only') {
            if ($isDuplicate) {
                $skippedDuplicates++;
            }
            $results[] = [
                'index' => $index,
                'status' => $isDuplicate ? 'duplicate' : 'ready',
                'is_duplicate' => $isDuplicate,
                'duplicate_reason' => $reason,
                'existing_id' => $dbMatch['row']['id'] ?? null,
                'table' => $table,
            ];
            if ($lead['email_normalized'] !== null) {
                $seenEmails[$table . '|' . $lead['email_normalized']] = true;
            }
            if ($lead['whatsapp_number'] !== '') {
                $seenWhatsapp[$table . '|' . $lead['whatsapp_number']] = true;
            }
            $seenNameCountry[$ncKey] = true;
            continue;
        }

        // Commit mode
        if ($isDuplicate) {
            if ($duplicateAction === 'merge_missing' && $dbMatch !== null) {
                try {
                    $didUpdate = $executeMergeMissing($pdo, $table, $dbMatch['row'], $lead);
                    if ($didUpdate) {
                        $updated++;
                        $results[] = [
                            'index' => $index,
                            'status' => 'updated',
                            'is_duplicate' => true,
                            'duplicate_reason' => $reason,
                            'id' => (int) $dbMatch['row']['id'],
                            'table' => $table,
                            'message' => 'Merged missing fields into existing record.',
                        ];
                    } else {
                        $skippedDuplicates++;
                        $results[] = [
                            'index' => $index,
                            'status' => 'skipped_duplicate',
                            'is_duplicate' => true,
                            'duplicate_reason' => $reason,
                            'id' => (int) $dbMatch['row']['id'],
                            'table' => $table,
                            'message' => 'No missing fields to update.',
                        ];
                    }
                } catch (PDOException $ex) {
                    error_log('bulk_import_leads merge error: ' . $ex->getMessage());
                    $errors[] = "Row #{$index} ({$lead['company_name']}): database merge error.";
                    $results[] = [
                        'index' => $index,
                        'status' => 'error',
                        'is_duplicate' => true,
                        'duplicate_reason' => $reason,
                        'message' => 'Database merge error.',
                    ];
                }
            } else {
                $skippedDuplicates++;
                $results[] = [
                    'index' => $index,
                    'status' => 'skipped_duplicate',
                    'is_duplicate' => true,
                    'duplicate_reason' => $reason,
                    'table' => $table,
                    'message' => "Skipped duplicate ({$reason}).",
                ];
            }
            continue;
        }

        try {
            $newId = $executeInsert($pdo, $table, $lead);
            $inserted++;
            if ($lead['email_normalized'] !== null) {
                $seenEmails[$table . '|' . $lead['email_normalized']] = true;
            }
            if ($lead['whatsapp_number'] !== '') {
                $seenWhatsapp[$table . '|' . $lead['whatsapp_number']] = true;
            }
            $seenNameCountry[$ncKey] = true;
            $results[] = [
                'index' => $index,
                'status' => 'inserted',
                'is_duplicate' => false,
                'duplicate_reason' => '',
                'id' => $newId,
                'table' => $table,
                'message' => "Saved to {$table} table.",
            ];
        } catch (PDOException $ex) {
            if ((string) $ex->getCode() === '23000') {
                $skippedDuplicates++;
                $results[] = [
                    'index' => $index,
                    'status' => 'skipped_duplicate',
                    'is_duplicate' => true,
                    'duplicate_reason' => 'unique_index_constraint',
                    'table' => $table,
                    'message' => 'Duplicate caught by MySQL unique index.',
                ];
            } else {
                $errors[] = "Row #{$index} ({$lead['company_name']}): insert failed.";
                $results[] = [
                    'index' => $index,
                    'status' => 'error',
                    'is_duplicate' => false,
                    'duplicate_reason' => '',
                    'message' => 'Database insert error.',
                ];
            }
        }
    }

    if ($mode === 'commit' && $pdo->inTransaction()) {
        $pdo->commit();
    }

    json_response([
        'success' => true,
        'mode' => $mode,
        'duplicate_action' => $duplicateAction,
        'inserted' => $inserted,
        'skipped_duplicates' => $skippedDuplicates,
        'updated' => $updated,
        'errors' => $errors,
        'results' => $results,
    ]);
} catch (Throwable $e) {
    if ($mode === 'commit' && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('bulk_import_leads transaction error: ' . $e->getMessage());
    json_response([
        'success' => false,
        'inserted' => 0,
        'skipped_duplicates' => 0,
        'updated' => 0,
        'errors' => ['Transaction rolled back due to a database error.'],
    ], 500);
}
