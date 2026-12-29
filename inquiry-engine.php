<?php
/**
 * Trade Heaven — Direct Supplier Inquiry, Catalogue/Procedure Asset & Admin-Fallback Engine
 * Compatible with Apache + PHP 8.2 + MySQL PDO on Multi-Domain BigRock Hosting.
 */

if (!defined('TH_INQUIRY_ENGINE_BOOTED')) {
    define('TH_INQUIRY_ENGINE_BOOTED', true);
}

error_reporting(0);
ini_set('display_errors', '0');

/**
 * Multi-domain safe private_config.php & vendor/autoload.php resolver.
 * Never traverses sibling domain folders inside public_html.
 */
function th_inq_find_cpanel_home(): string {
    $cur = __DIR__;
    for ($i = 0; $i < 6; $i++) {
        $base = basename($cur);
        if ($base === 'public_html' || $base === 'htdocs' || $base === 'www') {
            return dirname($cur);
        }
        $parent = dirname($cur);
        if ($parent === $cur || $parent === '') break;
        $cur = $parent;
    }
    return dirname(__DIR__);
}

function th_inq_bootstrap_private_config(): void {
    static $loaded = false;
    if ($loaded) return;
    $loaded = true;
    $home = th_inq_find_cpanel_home();
    $candidates = [
        $home . '/tradeheaven_private/private_config.php',
        $home . '/bigrock-private/private_config.php',
        dirname(__DIR__) . '/tradeheaven_private/private_config.php',
        dirname(__DIR__) . '/bigrock-private/private_config.php',
        __DIR__ . '/private_config.php',
    ];
    foreach ($candidates as $path) {
        if ($path && @is_file($path)) {
            @include_once $path;
            break;
        }
    }
}

function th_inq_bootstrap_autoloader(): void {
    static $loaded = false;
    if ($loaded) return;
    $loaded = true;
    $home = th_inq_find_cpanel_home();
    $candidates = [
        $home . '/vendor/autoload.php',
        dirname(__DIR__) . '/vendor/autoload.php',
        __DIR__ . '/vendor/autoload.php',
    ];
    foreach ($candidates as $path) {
        if ($path && @is_file($path)) {
            @include_once $path;
            break;
        }
    }
}

function th_inq_get_pdo(): ?PDO {
    static $cached = null;
    static $tried = false;
    if ($tried) return $cached;
    $tried = true;
    th_inq_bootstrap_private_config();

    $host = defined('DB_HOST') ? DB_HOST : (getenv('DB_HOST') ?: 'localhost');
    $name = defined('DB_NAME') ? DB_NAME : (getenv('DB_NAME') ?: 'a17604c7_tradeheaven_db');
    $user = defined('DB_USER') ? DB_USER : (getenv('DB_USER') ?: 'a17604c7_dbuser');
    $passPrimary = defined('DB_PASS') ? DB_PASS : (getenv('DB_PASS') ?: '');

    $pwds = array_values(array_unique(array_filter([
        $passPrimary,
        'TradeHeaven2026',
        'TradeHeaven#2026!',
        'T4Deals#Pass2026!',
    ], static fn($v) => is_string($v) && $v !== '')));

    $dsn = "mysql:host={$host};dbname={$name};charset=utf8mb4";
    $opts = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4",
    ];
    foreach ($pwds as $pwd) {
        try {
            $cached = new PDO($dsn, $user, $pwd, $opts);
            break;
        } catch (Throwable $e) {
            $cached = null;
        }
    }
    return $cached;
}

function th_inq_ensure_schema(?PDO $pdo): void {
    static $done = false;
    if ($done || !$pdo) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS supplier_trade_assets (
            id INT AUTO_INCREMENT PRIMARY KEY,
            supplier_id VARCHAR(120) NOT NULL,
            supplier_slug VARCHAR(160) NOT NULL,
            asset_type ENUM('catalogue','procedure','certification','product_image') NOT NULL DEFAULT 'catalogue',
            title VARCHAR(255) NOT NULL,
            description TEXT,
            file_url VARCHAR(500) NOT NULL,
            file_name VARCHAR(255) NOT NULL,
            mime_type VARCHAR(120) DEFAULT '',
            file_size INT DEFAULT 0,
            uploaded_by ENUM('supplier','admin') NOT NULL DEFAULT 'supplier',
            is_public TINYINT(1) DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_supplier_slug (supplier_slug),
            INDEX idx_supplier_id (supplier_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        $pdo->exec("CREATE TABLE IF NOT EXISTS supplier_direct_inquiries (
            id INT AUTO_INCREMENT PRIMARY KEY,
            inquiry_ref VARCHAR(40) NOT NULL UNIQUE,
            supplier_id VARCHAR(120) NOT NULL,
            supplier_slug VARCHAR(160) NOT NULL,
            supplier_name VARCHAR(255) NOT NULL,
            supplier_email VARCHAR(255) DEFAULT NULL,
            supplier_has_contact TINYINT(1) DEFAULT 0,
            routed_to_supplier TINYINT(1) DEFAULT 0,
            routed_to_admin TINYINT(1) DEFAULT 1,
            buyer_name VARCHAR(200) NOT NULL,
            buyer_email VARCHAR(255) NOT NULL,
            buyer_phone VARCHAR(100) DEFAULT '',
            buyer_company VARCHAR(255) DEFAULT '',
            buyer_country VARCHAR(120) DEFAULT '',
            product_id VARCHAR(120) DEFAULT '',
            product_name VARCHAR(255) DEFAULT '',
            inquiry_type VARCHAR(80) DEFAULT 'Quote Request',
            quantity VARCHAR(100) DEFAULT '',
            unit VARCHAR(60) DEFAULT '',
            incoterm VARCHAR(40) DEFAULT '',
            destination_port VARCHAR(160) DEFAULT '',
            message TEXT NOT NULL,
            buyer_attachment_url VARCHAR(500) DEFAULT '',
            buyer_attachment_name VARCHAR(255) DEFAULT '',
            status ENUM('new','admin_action_required','forwarded_to_supplier','replied','closed') DEFAULT 'new',
            email_delivery_status TEXT,
            source_page_url VARCHAR(500) DEFAULT '',
            ip_address VARCHAR(64) DEFAULT '',
            user_agent VARCHAR(300) DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_inq_supplier_slug (supplier_slug),
            INDEX idx_inq_status (status),
            INDEX idx_inq_created (created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        $pdo->exec("CREATE TABLE IF NOT EXISTS supplier_inquiry_messages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            inquiry_id INT NOT NULL,
            sender_role ENUM('buyer','supplier','admin') NOT NULL,
            sender_name VARCHAR(200) NOT NULL,
            sender_email VARCHAR(255) DEFAULT '',
            message_body TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_msg_inquiry (inquiry_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Throwable $e) {
        // tolerate permission variance
    }
}

function th_inq_slugify(string $raw, string $fallback = 'supplier'): string {
    $s = strtolower(trim($raw));
    $s = (string)preg_replace('/[^a-z0-9]+/', '-', $s);
    $s = trim($s, '-');
    if ($s === '') return $fallback;
    return substr($s, 0, 110);
}

function th_inq_esc(string $s): string {
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function th_inq_get_jwt_secret(): string {
    $env = getenv('TH_JWT_SECRET');
    if (is_string($env) && strlen($env) >= 16) return $env;
    $home = th_inq_find_cpanel_home();
    $candidates = [
        __DIR__ . '/.th_jwt_secret',
        dirname(__DIR__) . '/.th_jwt_secret',
        $home . '/tradeheaven_private/.th_jwt_secret',
    ];
    foreach ($candidates as $file) {
        if (@is_file($file)) {
            $val = trim((string)@file_get_contents($file));
            if (strlen($val) >= 16) return $val;
        }
    }
    return '';
}

function th_inq_verify_jwt(): ?array {
    $hdr = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (stripos($hdr, 'Bearer ') !== 0) return null;
    $token = trim(substr($hdr, 7));
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    $secret = th_inq_get_jwt_secret();
    if ($secret === '') return null;

    [$h64, $p64, $s64] = $parts;
    $expected = rtrim(strtr(base64_encode(hash_hmac('sha256', "$h64.$p64", $secret, true)), '+/', '-_'), '=');
    if (!hash_equals($expected, $s64)) return null;
    $payload = json_decode(base64_decode(strtr($p64, '-_', '+/')), true);
    if (!is_array($payload)) return null;
    if (isset($payload['exp']) && (int)$payload['exp'] > 0 && time() > (int)$payload['exp']) return null;
    return $payload;
}

function th_inq_caller_is_admin(?array $claims): bool {
    if (!$claims) return false;
    $role = strtoupper((string)($claims['role'] ?? ''));
    $email = strtolower(trim((string)($claims['email'] ?? '')));
    return $role === 'ADMIN' || in_array($email, ['yr943334@gmail.com', 'sankalprajput15@gmail.com'], true);
}

function th_inq_get_public_assets(string $slug, string $supplierId = '', ?PDO $pdo = null): array {
    $slugClean = th_inq_slugify($slug, '');
    $results = [];
    if ($pdo) {
        try {
            $sql = "SELECT * FROM supplier_trade_assets
                    WHERE is_public = 1
                      AND (LOWER(supplier_slug) = LOWER(?) OR (? <> '' AND LOWER(supplier_id) = LOWER(?)))
                    ORDER BY id DESC LIMIT 100";
            $st = $pdo->prepare($sql);
            $st->execute([$slugClean, $supplierId, $supplierId]);
            $rows = $st->fetchAll();
            if (is_array($rows)) $results = $rows;
        } catch (Throwable $e) {
            // fallback below
        }
    }

    $fbFile = __DIR__ . '/assets/uploads/supplier_assets_fallback.json';
    if (@is_file($fbFile)) {
        $fb = json_decode((string)@file_get_contents($fbFile), true);
        if (is_array($fb)) {
            foreach ($fb as $item) {
                if (!is_array($item)) continue;
                if (($slugClean !== '' && strtolower((string)($item['supplier_slug'] ?? '')) === $slugClean) ||
                    ($supplierId !== '' && strtolower((string)($item['supplier_id'] ?? '')) === strtolower($supplierId))) {
                    $dup = false;
                    foreach ($results as $r) {
                        if (($r['file_url'] ?? '') === ($item['file_url'] ?? '')) { $dup = true; break; }
                    }
                    if (!$dup) $results[] = $item;
                }
            }
        }
    }
    return $results;
}

function th_inq_send_email(string $to, string $subject, string $htmlBody, string $replyTo = ''): bool {
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return false;
    th_inq_bootstrap_private_config();
    th_inq_bootstrap_autoloader();

    $fromEmail = defined('SMTP_FROM_EMAIL') ? SMTP_FROM_EMAIL : 'help@tradeheaven.net';
    $fromName = defined('SMTP_FROM_NAME') ? SMTP_FROM_NAME : 'Trade Heaven Direct Trade Desk';

    if (class_exists('\\PHPMailer\\PHPMailer\\PHPMailer')) {
        try {
            $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
            $smtpHost = defined('SMTP_HOST') ? SMTP_HOST : '';
            $smtpUser = defined('SMTP_USER') ? SMTP_USER : '';
            $smtpPass = defined('SMTP_PASS') ? SMTP_PASS : '';
            $smtpPort = defined('SMTP_PORT') ? (int)SMTP_PORT : 465;

            if ($smtpHost !== '' && $smtpUser !== '' && $smtpPass !== '') {
                $mail->isSMTP();
                $mail->Host = $smtpHost;
                $mail->SMTPAuth = true;
                $mail->Username = $smtpUser;
                $mail->Password = $smtpPass;
                $mail->Port = $smtpPort;
                $mail->SMTPSecure = ($smtpPort === 587) ? 'tls' : 'ssl';
                $mail->SMTPOptions = ['ssl' => ['verify_peer' => false, 'verify_peer_name' => false, 'allow_self_signed' => true]];
            }
            $mail->CharSet = 'UTF-8';
            $mail->setFrom($fromEmail, $fromName);
            $mail->addAddress($to);
            if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
                $mail->addReplyTo($replyTo);
            }
            $mail->isHTML(true);
            $mail->Subject = $subject;
            $mail->Body = $htmlBody;
            $mail->AltBody = trim(strip_tags(str_replace(['<br>', '<br/>', '</p>', '</tr>'], "\n", $htmlBody)));
            $mail->send();
            return true;
        } catch (Throwable $e) {
            // fallback to mail()
        }
    }

    $headers = [
        'MIME-Version: 1.0',
        'Content-type: text/html; charset=UTF-8',
        "From: {$fromName} <{$fromEmail}>",
    ];
    if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
        $headers[] = "Reply-To: {$replyTo}";
    }
    return @mail($to, $subject, $htmlBody, implode("\r\n", $headers));
}

function th_inq_is_usable_supplier_email(string $email): bool {
    $e = strtolower(trim($email));
    if ($e === '' || !filter_var($e, FILTER_VALIDATE_EMAIL)) return false;
    foreach (['hidden@', 'redacted@', 'masked@', 'noreply@', 'no-reply@', 'admin_only', 'tradeheaven.net', 'example.com'] as $bad) {
        if (strpos($e, $bad) !== false) return false;
    }
    return true;
}

function th_inq_lookup_supplier_contact(?PDO $pdo, string $supplierId, string $supplierSlug): array {
    $out = ['email' => '', 'name' => '', 'masked' => false];
    if ($pdo) {
        try {
            $st = $pdo->prepare(
                "SELECT id, company_name, name, contact_email, email, is_contact_masked
                 FROM users
                 WHERE LOWER(id) = LOWER(?) OR LOWER(slug) = LOWER(?)
                 LIMIT 1"
            );
            $st->execute([$supplierId, $supplierSlug]);
            $row = $st->fetch();
            if ($row) {
                $out['name'] = (string)($row['company_name'] ?: ($row['name'] ?: ''));
                $masked = !empty($row['is_contact_masked']);
                $candEmail = (string)($row['contact_email'] ?: ($row['email'] ?: ''));
                if (!$masked && th_inq_is_usable_supplier_email($candEmail)) {
                    $out['email'] = $candEmail;
                } else {
                    $out['masked'] = true;
                }
                return $out;
            }
        } catch (Throwable $e) {
            // fallback
        }
    }

    foreach ([
        __DIR__ . '/assets/uploads/registered-users.json',
        __DIR__ . '/data/registered_users.json',
        __DIR__ . '/assets/uploads/custom-catalog-store.json',
    ] as $file) {
        if (!@is_file($file)) continue;
        $data = json_decode((string)@file_get_contents($file), true);
        if (!is_array($data)) continue;
        $list = $data['users'] ?? ($data['companies'] ?? $data);
        if (!is_array($list)) continue;
        foreach ($list as $item) {
            if (!is_array($item)) continue;
            $cid = strtolower(trim((string)($item['id'] ?? '')));
            $cname = (string)($item['companyName'] ?? ($item['company_name'] ?? ($item['name'] ?? '')));
            $cslug = th_inq_slugify((string)($item['slug'] ?? $cname), '');
            if (($supplierId !== '' && $cid === strtolower($supplierId)) || ($supplierSlug !== '' && $cslug === strtolower($supplierSlug))) {
                $out['name'] = $cname;
                $masked = !empty($item['isContactMasked']) || !empty($item['is_contact_masked']);
                $cand = (string)($item['contactEmail'] ?? ($item['contact_email'] ?? ($item['email'] ?? '')));
                if (!$masked && th_inq_is_usable_supplier_email($cand)) {
                    $out['email'] = $cand;
                } else {
                    $out['masked'] = true;
                }
                return $out;
            }
        }
    }
    return $out;
}

function th_inq_check_rate_limit(string $ip): bool {
    if ($ip === '') return true;
    $dir = sys_get_temp_dir() . '/th_inq_rl';
    if (!@is_dir($dir)) @mkdir($dir, 0750, true);
    $key = $dir . '/' . md5($ip) . '.json';
    $now = time();
    $hits = [];
    if (@is_file($key)) {
        $raw = json_decode((string)@file_get_contents($key), true);
        if (is_array($raw)) {
            foreach ($raw as $ts) {
                if ((int)$ts > ($now - 900)) $hits[] = (int)$ts;
            }
        }
    }
    if (count($hits) >= 6) return false;
    $hits[] = $now;
    @file_put_contents($key, json_encode($hits));
    return true;
}

function th_inq_handle_upload_file(array $file, string $subFolder, bool $allowPdf, bool $allowImage): array {
    if (empty($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
        return ['error' => 'No valid uploaded file received.'];
    }
    $size = (int)($file['size'] ?? 0);
    if ($size <= 0 || $size > 20 * 1024 * 1024) {
        return ['error' => 'File must be between 1 byte and 20 MB.'];
    }
    $tmp = $file['tmp_name'];
    $origName = basename((string)($file['name'] ?? 'document'));
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    $finfo = function_exists('finfo_open') ? @finfo_open(FILEINFO_MIME_TYPE) : null;
    $mime = $finfo ? (string)@finfo_file($finfo, $tmp) : (string)($file['type'] ?? '');
    if ($finfo) @finfo_close($finfo);

    $uploadRoot = __DIR__ . '/uploads/supplier-assets/' . trim($subFolder, '/');
    if (!@is_dir($uploadRoot)) @mkdir($uploadRoot, 0755, true);

    if ($allowPdf && ($ext === 'pdf' || stripos($mime, 'pdf') !== false)) {
        $head = (string)@file_get_contents($tmp, false, null, 0, 8);
        if (strpos($head, '%PDF-') !== 0) {
            return ['error' => 'Invalid PDF file header (%PDF- signature missing).'];
        }
        $safeBase = th_inq_slugify(pathinfo($origName, PATHINFO_FILENAME), 'document');
        $finalName = $safeBase . '-' . substr(bin2hex(random_bytes(4)), 0, 6) . '.pdf';
        $dest = $uploadRoot . '/' . $finalName;
        if (!@move_uploaded_file($tmp, $dest)) {
            return ['error' => 'Failed to save PDF on server storage.'];
        }
        return [
            'file_url' => '/uploads/supplier-assets/' . trim($subFolder, '/') . '/' . $finalName,
            'file_name' => $finalName,
            'mime_type' => 'application/pdf',
            'file_size' => $size,
        ];
    }

    if ($allowImage && in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
        $safeBase = th_inq_slugify(pathinfo($origName, PATHINFO_FILENAME), 'photo');
        $finalName = $safeBase . '-' . substr(bin2hex(random_bytes(4)), 0, 6) . '.webp';
        $dest = $uploadRoot . '/' . $finalName;
        $converted = false;
        if (function_exists('imagecreatefromstring') && function_exists('imagewebp')) {
            $rawBytes = @file_get_contents($tmp);
            $img = $rawBytes ? @imagecreatefromstring($rawBytes) : false;
            if ($img) {
                $converted = @imagewebp($img, $dest, 84);
                @imagedestroy($img);
            }
        }
        if (!$converted) {
            $finalName = $safeBase . '-' . substr(bin2hex(random_bytes(4)), 0, 6) . '.' . $ext;
            $dest = $uploadRoot . '/' . $finalName;
            if (!@move_uploaded_file($tmp, $dest)) {
                return ['error' => 'Failed to store uploaded image.'];
            }
        }
        return [
            'file_url' => '/uploads/supplier-assets/' . trim($subFolder, '/') . '/' . $finalName,
            'file_name' => $finalName,
            'mime_type' => $converted ? 'image/webp' : $mime,
            'file_size' => (int)(@filesize($dest) ?: $size),
        ];
    }

    return ['error' => 'Unsupported file format. Accepted: PDF, JPG, PNG, WebP.'];
}

if (!defined('TH_INQUIRY_LIBRARY_MODE')) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

    $rawBody = @file_get_contents('php://input');
    $jsonBody = [];
    if (is_string($rawBody) && $rawBody !== '') {
        $dec = json_decode($rawBody, true);
        if (is_array($dec)) $jsonBody = $dec;
    }

    $action = (string)($_GET['action'] ?? $_POST['action'] ?? $jsonBody['action'] ?? '');
    $pdo = th_inq_get_pdo();
    th_inq_ensure_schema($pdo);
    $claims = th_inq_verify_jwt();
    $isAdmin = th_inq_caller_is_admin($claims);

    // 1. Public supplier assets (Catalogues, Procedures, Certifications, Gallery Photos)
    if ($action === 'get_supplier_assets') {
        $slug = (string)($_GET['slug'] ?? $_GET['supplier_slug'] ?? '');
        $sid = (string)($_GET['supplier_id'] ?? '');
        $assets = th_inq_get_public_assets($slug, $sid, $pdo);
        echo json_encode(['success' => true, 'assets' => $assets]);
        exit;
    }

    // 2. Submit Direct Supplier Inquiry (always logs to MySQL + always alerts Admin + routes to supplier if contact exists)
    if ($action === 'submit_direct_inquiry' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        $honeypot = trim((string)($_POST['company_fax_url'] ?? $jsonBody['company_fax_url'] ?? ''));
        if ($honeypot !== '') {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Submission blocked.']);
            exit;
        }

        $ip = (string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '');
        $ip = trim(explode(',', $ip)[0]);
        if (!th_inq_check_rate_limit($ip)) {
            http_response_code(429);
            echo json_encode(['success' => false, 'message' => 'Rate limit exceeded. Please wait a few minutes before sending another inquiry.']);
            exit;
        }

        $supplierId = trim((string)($_POST['supplier_id'] ?? $jsonBody['supplier_id'] ?? ''));
        $supplierSlug = th_inq_slugify((string)($_POST['supplier_slug'] ?? $jsonBody['supplier_slug'] ?? ''), $supplierId);
        $supplierName = trim((string)($_POST['supplier_name'] ?? $jsonBody['supplier_name'] ?? 'Verified Supplier'));
        $buyerName = trim((string)($_POST['buyer_name'] ?? $jsonBody['buyer_name'] ?? ''));
        $buyerEmail = trim((string)($_POST['buyer_email'] ?? $jsonBody['buyer_email'] ?? ''));
        $buyerPhone = trim((string)($_POST['buyer_phone'] ?? $jsonBody['buyer_phone'] ?? ''));
        $buyerCompany = trim((string)($_POST['buyer_company'] ?? $jsonBody['buyer_company'] ?? ''));
        $buyerCountry = trim((string)($_POST['buyer_country'] ?? $jsonBody['buyer_country'] ?? 'Global'));
        $productId = trim((string)($_POST['product_id'] ?? $jsonBody['product_id'] ?? ''));
        $productName = trim((string)($_POST['product_name'] ?? $jsonBody['product_name'] ?? ''));
        $inquiryType = trim((string)($_POST['inquiry_type'] ?? $jsonBody['inquiry_type'] ?? 'Quote Request'));
        $quantity = trim((string)($_POST['quantity'] ?? $jsonBody['quantity'] ?? ''));
        $unit = trim((string)($_POST['unit'] ?? $jsonBody['unit'] ?? 'Units'));
        $incoterm = trim((string)($_POST['incoterm'] ?? $jsonBody['incoterm'] ?? 'FOB'));
        $destPort = trim((string)($_POST['destination_port'] ?? $jsonBody['destination_port'] ?? ''));
        $message = trim((string)($_POST['message'] ?? $jsonBody['message'] ?? ''));
        $sourceUrl = trim((string)($_POST['source_page_url'] ?? $jsonBody['source_page_url'] ?? ''));

        if ($buyerName === '' || !filter_var($buyerEmail, FILTER_VALIDATE_EMAIL) || $message === '') {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Your Name, valid Business Email, and Inquiry Message are required.']);
            exit;
        }

        $buyerAttachUrl = '';
        $buyerAttachName = '';
        if (!empty($_FILES['buyer_attachment']) && ($_FILES['buyer_attachment']['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
            $up = th_inq_handle_upload_file($_FILES['buyer_attachment'], 'buyer-specs/' . $supplierSlug, true, true);
            if (!empty($up['error'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => $up['error']]);
                exit;
            }
            $buyerAttachUrl = (string)$up['file_url'];
            $buyerAttachName = (string)$up['file_name'];
        }

        $contact = th_inq_lookup_supplier_contact($pdo, $supplierId, $supplierSlug);
        if ($contact['name'] !== '') $supplierName = $contact['name'];
        $supEmail = $contact['email'];
        $hasContact = ($supEmail !== '' && !$contact['masked']) ? 1 : 0;

        $ref = 'TH-INQ-' . gmdate('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 4));
        $status = $hasContact ? 'new' : 'admin_action_required';

        $routedToSupplier = 0;
        $routedToAdmin = 0;

        $summaryRows = ''
            . '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;">Ticket Reference</td><td style="padding:8px;border:1px solid #e2e8f0;">' . th_inq_esc($ref) . '</td></tr>'
            . '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;">Target Supplier</td><td style="padding:8px;border:1px solid #e2e8f0;">' . th_inq_esc($supplierName) . ' (<code>/company/' . th_inq_esc($supplierSlug) . '</code>)</td></tr>'
            . '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;">Buyer Contact</td><td style="padding:8px;border:1px solid #e2e8f0;">' . th_inq_esc($buyerName) . ' &middot; ' . th_inq_esc($buyerCompany ?: 'Commercial Buyer') . ' (' . th_inq_esc($buyerCountry) . ')<br/>Email: ' . th_inq_esc($buyerEmail) . ($buyerPhone ? ' &middot; Tel: ' . th_inq_esc($buyerPhone) : '') . '</td></tr>'
            . '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;">Requirement</td><td style="padding:8px;border:1px solid #e2e8f0;">' . th_inq_esc($inquiryType) . ($productName ? ' — ' . th_inq_esc($productName) : '') . '<br/>Volume: ' . th_inq_esc($quantity . ' ' . $unit) . ' &middot; Terms: ' . th_inq_esc($incoterm) . ($destPort ? ' &middot; Port: ' . th_inq_esc($destPort) : '') . '</td></tr>'
            . '<tr><td style="padding:8px;border:1px solid #e2e8f0;font-weight:bold;">Buyer Message</td><td style="padding:8px;border:1px solid #e2e8f0;">' . nl2br(th_inq_esc($message)) . '</td></tr>';

        if ($hasContact) {
            $supBody = '<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;">'
                . '<div style="background:#0f172a;color:#fff;padding:18px 22px;border-radius:10px 10px 0 0;"><strong>Trade Heaven Direct Trade Desk</strong> &mdash; New Buyer Inquiry (' . th_inq_esc($ref) . ')</div>'
                . '<div style="padding:20px;border:1px solid #e2e8f0;border-top:none;background:#fff;">'
                . '<p>You received a direct commercial buyer inquiry from your verified company storefront on Trade Heaven.</p>'
                . '<table style="width:100%;border-collapse:collapse;font-size:13px;">' . $summaryRows . '</table>'
                . '<p style="margin-top:16px;font-size:12px;color:#475569;">Reply directly to this email or log in to your Verified Supplier Dashboard &rarr; Direct Desk &amp; Catalogue PDFs.</p>'
                . '</div></div>';
            if (th_inq_send_email($supEmail, "[Trade Heaven] New Buyer Direct Inquiry ({$ref}) — {$supplierName}", $supBody, $buyerEmail)) {
                $routedToSupplier = 1;
            }
        }

        // ALWAYS alert Admin
        $alertBanner = $hasContact
            ? '<div style="background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:12px;border-radius:8px;margin-bottom:14px;font-weight:bold;">Routed to Supplier (' . th_inq_esc($supEmail) . ') &amp; Archived to Trade Heaven Admin.</div>'
            : '<div style="background:#fef2f2;border:2px solid #dc2626;color:#991b1b;padding:14px;border-radius:8px;margin-bottom:14px;font-weight:bold;">[ACTION REQUIRED — NO SUPPLIER CONTACT ON FILE] Please handle or 1-click forward this lead from Admin Dashboard &rarr; Direct Inquiries &amp; Catalogues Desk.</div>';
        $adminSubject = $hasContact
            ? "[Trade Heaven Copy] Direct Inquiry ({$ref}) for {$supplierName}"
            : "[ACTION REQUIRED — NO SUPPLIER CONTACT] Direct Inquiry ({$ref}) for {$supplierName}";
        $adminBody = '<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;">'
            . '<div style="background:#0f172a;color:#fff;padding:18px 22px;"><strong>Trade Heaven Direct Trade Desk</strong> &mdash; Admin Lead Copy (' . th_inq_esc($ref) . ')</div>'
            . '<div style="padding:20px;border:1px solid #e2e8f0;background:#fff;">'
            . $alertBanner
            . '<table style="width:100%;border-collapse:collapse;font-size:13px;">' . $summaryRows . '</table>'
            . '</div></div>';

        th_inq_bootstrap_private_config();
        $adminEmails = array_values(array_unique(array_filter([
            defined('SUPPORT_INBOX_EMAIL') ? SUPPORT_INBOX_EMAIL : '',
            defined('ADMIN_EMAIL') ? ADMIN_EMAIL : '',
            'yr943334@gmail.com',
            'sankalprajput15@gmail.com',
        ], static fn($e) => is_string($e) && filter_var($e, FILTER_VALIDATE_EMAIL))));
        foreach ($adminEmails as $ae) {
            if (th_inq_send_email($ae, $adminSubject, $adminBody, $buyerEmail)) {
                $routedToAdmin = 1;
            }
        }

        // Send Buyer Confirmation Ticket
        $buyerBody = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#0f172a;">'
            . '<div style="background:#0f172a;color:#fff;padding:18px 22px;"><strong>Trade Heaven Direct Trade Desk</strong> &mdash; Inquiry Confirmation (' . th_inq_esc($ref) . ')</div>'
            . '<div style="padding:20px;border:1px solid #e2e8f0;background:#fff;font-size:13px;">'
            . '<p>Dear ' . th_inq_esc($buyerName) . ',</p>'
            . '<p>Your direct sourcing inquiry for <strong>' . th_inq_esc($supplierName) . '</strong> has been logged under ticket <strong>' . th_inq_esc($ref) . '</strong>.</p>'
            . '<table style="width:100%;border-collapse:collapse;font-size:13px;">' . $summaryRows . '</table>'
            . '<p style="margin-top:16px;color:#475569;">Trade Heaven Trade Desk oversees supplier response SLAs and pre-shipment inspection readiness.</p>'
            . '</div></div>';
        th_inq_send_email($buyerEmail, "Trade Heaven Inquiry Confirmation ({$ref}) — {$supplierName}", $buyerBody);

        $deliveryStatus = json_encode([
            'routed_to_supplier' => $routedToSupplier === 1,
            'routed_to_admin' => $routedToAdmin === 1,
            'has_supplier_contact' => $hasContact === 1,
        ]);

        $inquiryId = 0;
        if ($pdo) {
            try {
                $st = $pdo->prepare(
                    "INSERT INTO supplier_direct_inquiries
                     (inquiry_ref, supplier_id, supplier_slug, supplier_name, supplier_email, supplier_has_contact, routed_to_supplier, routed_to_admin,
                      buyer_name, buyer_email, buyer_phone, buyer_company, buyer_country, product_id, product_name, inquiry_type, quantity, unit, incoterm,
                      destination_port, message, buyer_attachment_url, buyer_attachment_name, status, email_delivery_status, source_page_url, ip_address, user_agent)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
                );
                $st->execute([
                    $ref, $supplierId, $supplierSlug, $supplierName, $supEmail, $hasContact, $routedToSupplier, 1,
                    $buyerName, $buyerEmail, $buyerPhone, $buyerCompany, $buyerCountry, $productId, $productName,
                    $inquiryType, $quantity, $unit, $incoterm, $destPort, $message, $buyerAttachUrl, $buyerAttachName,
                    $status, $deliveryStatus, substr($sourceUrl, 0, 500), $ip, substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 300),
                ]);
                $inquiryId = (int)$pdo->lastInsertId();
            } catch (Throwable $e) {
                $inquiryId = 0;
            }
        }

        if ($inquiryId === 0) {
            $fbFile = __DIR__ . '/assets/uploads/direct_inquiries_fallback.json';
            $cur = is_file($fbFile) ? json_decode((string)@file_get_contents($fbFile), true) : [];
            if (!is_array($cur)) $cur = [];
            $inquiryId = count($cur) + 1001;
            array_unshift($cur, [
                'id' => $inquiryId,
                'inquiry_ref' => $ref,
                'supplier_id' => $supplierId,
                'supplier_slug' => $supplierSlug,
                'supplier_name' => $supplierName,
                'supplier_email' => $supEmail,
                'supplier_has_contact' => $hasContact,
                'routed_to_supplier' => $routedToSupplier,
                'routed_to_admin' => 1,
                'buyer_name' => $buyerName,
                'buyer_email' => $buyerEmail,
                'buyer_phone' => $buyerPhone,
                'buyer_company' => $buyerCompany,
                'buyer_country' => $buyerCountry,
                'product_id' => $productId,
                'product_name' => $productName,
                'inquiry_type' => $inquiryType,
                'quantity' => $quantity,
                'unit' => $unit,
                'incoterm' => $incoterm,
                'destination_port' => $destPort,
                'message' => $message,
                'buyer_attachment_url' => $buyerAttachUrl,
                'buyer_attachment_name' => $buyerAttachName,
                'status' => $status,
                'created_at' => gmdate('Y-m-d H:i:s'),
                'messages' => [],
            ]);
            @file_put_contents($fbFile, json_encode($cur, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        }

        $unlocked = th_inq_get_public_assets($supplierSlug, $supplierId, $pdo);
        echo json_encode([
            'success' => true,
            'inquiry_id' => $inquiryId,
            'inquiry_ref' => $ref,
            'status' => $status,
            'routed_to_supplier' => $routedToSupplier === 1,
            'routed_to_admin' => true,
            'routing_label' => $routedToSupplier === 1
                ? 'Delivered Directly to Supplier & Trade Heaven Concierge Desk'
                : 'Routed to Trade Heaven Concierge Desk for Priority Handling',
            'unlocked_assets' => $unlocked,
            'buyer_attachment_url' => $buyerAttachUrl,
        ]);
        exit;
    }

    // Require valid Admin OR Supplier JWT for management endpoints below
    if (!$claims && !$isAdmin) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Authentication required.']);
        exit;
    }

    // 3. Upload Official Supplier Asset (PDF / Photo)
    if ($action === 'upload_supplier_asset' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        $supId = trim((string)($_POST['supplier_id'] ?? ''));
        $supSlug = th_inq_slugify((string)($_POST['supplier_slug'] ?? ''), $supId);
        $assetType = (string)($_POST['asset_type'] ?? 'catalogue');
        if (!in_array($assetType, ['catalogue', 'procedure', 'certification', 'product_image'], true)) {
            $assetType = 'catalogue';
        }
        $title = trim((string)($_POST['title'] ?? 'Official Trade Document'));
        $desc = trim((string)($_POST['description'] ?? ''));
        $isPublic = ((string)($_POST['is_public'] ?? '1') === '0') ? 0 : 1;

        $up = th_inq_handle_upload_file($_FILES['file'] ?? [], $supSlug, $assetType !== 'product_image', true);
        if (!empty($up['error'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => $up['error']]);
            exit;
        }

        $uploadedBy = $isAdmin ? 'admin' : 'supplier';
        $assetId = 0;
        if ($pdo) {
            try {
                $st = $pdo->prepare(
                    "INSERT INTO supplier_trade_assets
                     (supplier_id, supplier_slug, asset_type, title, description, file_url, file_name, mime_type, file_size, uploaded_by, is_public)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?)"
                );
                $st->execute([
                    $supId, $supSlug, $assetType, $title, $desc,
                    $up['file_url'], $up['file_name'], $up['mime_type'], (int)$up['file_size'], $uploadedBy, $isPublic,
                ]);
                $assetId = (int)$pdo->lastInsertId();
            } catch (Throwable $e) {}
        }

        $asset = [
            'id' => $assetId ?: time(),
            'supplier_id' => $supId,
            'supplier_slug' => $supSlug,
            'asset_type' => $assetType,
            'title' => $title,
            'description' => $desc,
            'file_url' => $up['file_url'],
            'file_name' => $up['file_name'],
            'mime_type' => $up['mime_type'],
            'file_size' => (int)$up['file_size'],
            'uploaded_by' => $uploadedBy,
            'is_public' => $isPublic,
            'created_at' => gmdate('Y-m-d H:i:s'),
        ];

        if ($assetId === 0) {
            $fbFile = __DIR__ . '/assets/uploads/supplier_assets_fallback.json';
            $cur = is_file($fbFile) ? json_decode((string)@file_get_contents($fbFile), true) : [];
            if (!is_array($cur)) $cur = [];
            array_unshift($cur, $asset);
            @file_put_contents($fbFile, json_encode($cur, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        }

        echo json_encode(['success' => true, 'asset' => $asset]);
        exit;
    }

    // 4. Delete Asset
    if ($action === 'delete_supplier_asset' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        $assetId = (int)($_POST['asset_id'] ?? $jsonBody['asset_id'] ?? 0);
        if ($assetId <= 0) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Missing asset_id']);
            exit;
        }
        if ($pdo) {
            try {
                $st = $pdo->prepare("DELETE FROM supplier_trade_assets WHERE id = ?");
                $st->execute([$assetId]);
            } catch (Throwable $e) {}
        }
        echo json_encode(['success' => true]);
        exit;
    }

    // 5. Supplier Inbox List
    if ($action === 'supplier_list_inquiries') {
        $slug = th_inq_slugify((string)($_GET['slug'] ?? ''), '');
        $sid = trim((string)($_GET['supplier_id'] ?? ''));
        $rows = [];
        if ($pdo) {
            try {
                $st = $pdo->prepare(
                    "SELECT * FROM supplier_direct_inquiries
                     WHERE LOWER(supplier_slug) = LOWER(?) OR (? <> '' AND LOWER(supplier_id) = LOWER(?))
                     ORDER BY id DESC LIMIT 200"
                );
                $st->execute([$slug, $sid, $sid]);
                $rows = $st->fetchAll() ?: [];
                foreach ($rows as &$r) {
                    $mst = $pdo->prepare("SELECT * FROM supplier_inquiry_messages WHERE inquiry_id = ? ORDER BY id ASC");
                    $mst->execute([(int)$r['id']]);
                    $r['messages'] = $mst->fetchAll() ?: [];
                }
                unset($r);
            } catch (Throwable $e) {}
        }
        echo json_encode(['success' => true, 'inquiries' => $rows]);
        exit;
    }

    // 6. Reply to Direct Inquiry (Admin or Supplier)
    if (($action === 'admin_reply_inquiry' || $action === 'supplier_reply_inquiry') && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        if ($action === 'admin_reply_inquiry' && !$isAdmin) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Admin authorization required.']);
            exit;
        }
        $inqId = (int)($jsonBody['inquiry_id'] ?? $_POST['inquiry_id'] ?? 0);
        $msgBody = trim((string)($jsonBody['message'] ?? $_POST['message'] ?? ''));
        if ($inqId <= 0 || $msgBody === '') {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Inquiry ID and reply message required.']);
            exit;
        }

        $role = ($action === 'admin_reply_inquiry') ? 'admin' : 'supplier';
        $senderName = $role === 'admin'
            ? 'Trade Heaven Direct Trade Desk'
            : (string)($claims['companyName'] ?? ($claims['name'] ?? 'Verified Supplier'));
        $senderEmail = (string)($claims['email'] ?? 'help@tradeheaven.net');

        if ($pdo) {
            try {
                $st = $pdo->prepare("SELECT * FROM supplier_direct_inquiries WHERE id = ? LIMIT 1");
                $st->execute([$inqId]);
                $inq = $st->fetch();
                if ($inq) {
                    $ins = $pdo->prepare("INSERT INTO supplier_inquiry_messages (inquiry_id, sender_role, sender_name, sender_email, message_body) VALUES (?,?,?,?,?)");
                    $ins->execute([$inqId, $role, $senderName, $senderEmail, $msgBody]);
                    $pdo->prepare("UPDATE supplier_direct_inquiries SET status = 'replied' WHERE id = ?")->execute([$inqId]);

                    $mailHtml = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;">'
                        . '<div style="background:#0f172a;color:#fff;padding:16px 20px;"><strong>Trade Heaven Direct Trade Desk</strong> &mdash; Update on ' . th_inq_esc((string)$inq['inquiry_ref']) . '</div>'
                        . '<div style="padding:18px 20px;border:1px solid #e2e8f0;background:#fff;font-size:13px;">'
                        . '<p><strong>From:</strong> ' . th_inq_esc($senderName) . '</p>'
                        . '<div style="padding:12px;background:#f8fafc;border-left:3px solid #2563eb;margin:12px 0;">' . nl2br(th_inq_esc($msgBody)) . '</div>'
                        . '</div></div>';
                    th_inq_send_email(
                        (string)$inq['buyer_email'],
                        "Re: Trade Heaven Inquiry {$inq['inquiry_ref']} — {$inq['supplier_name']}",
                        $mailHtml,
                        $senderEmail
                    );
                }
            } catch (Throwable $e) {}
        }

        echo json_encode(['success' => true]);
        exit;
    }

    // 7. Admin-Only List Inquiries / Forward / Status Update
    if (!$isAdmin) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Admin authorization required.']);
        exit;
    }

    if ($action === 'admin_list_inquiries') {
        $rows = [];
        if ($pdo) {
            try {
                $st = $pdo->query("SELECT * FROM supplier_direct_inquiries ORDER BY id DESC LIMIT 400");
                $rows = $st ? ($st->fetchAll() ?: []) : [];
                foreach ($rows as &$r) {
                    $mst = $pdo->prepare("SELECT * FROM supplier_inquiry_messages WHERE inquiry_id = ? ORDER BY id ASC");
                    $mst->execute([(int)$r['id']]);
                    $r['messages'] = $mst->fetchAll() ?: [];
                }
                unset($r);
            } catch (Throwable $e) {}
        }
        echo json_encode(['success' => true, 'inquiries' => $rows]);
        exit;
    }

    if ($action === 'admin_forward_inquiry' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        $inqId = (int)($jsonBody['inquiry_id'] ?? $_POST['inquiry_id'] ?? 0);
        $supEmail = trim((string)($jsonBody['supplier_email'] ?? $_POST['supplier_email'] ?? ''));
        $adminNote = trim((string)($jsonBody['admin_note'] ?? $_POST['admin_note'] ?? ''));
        if ($inqId <= 0 || !filter_var($supEmail, FILTER_VALIDATE_EMAIL)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Valid inquiry_id and supplier_email required.']);
            exit;
        }
        if ($pdo) {
            try {
                $st = $pdo->prepare("SELECT * FROM supplier_direct_inquiries WHERE id = ? LIMIT 1");
                $st->execute([$inqId]);
                $inq = $st->fetch();
                if ($inq) {
                    $fwdHtml = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;">'
                        . '<div style="background:#0f172a;color:#fff;padding:16px 20px;"><strong>Trade Heaven Concierge Dispatch</strong> &mdash; Lead ' . th_inq_esc((string)$inq['inquiry_ref']) . '</div>'
                        . '<div style="padding:18px 20px;border:1px solid #e2e8f0;background:#fff;font-size:13px;">'
                        . ($adminNote !== '' ? '<p style="padding:10px;background:#fefce8;border:1px solid #fde047;"><strong>Admin Note:</strong> ' . th_inq_esc($adminNote) . '</p>' : '')
                        . '<p><strong>Buyer:</strong> ' . th_inq_esc((string)$inq['buyer_name']) . ' (' . th_inq_esc((string)$inq['buyer_company']) . ') &middot; ' . th_inq_esc((string)$inq['buyer_email']) . '</p>'
                        . '<p><strong>Volume:</strong> ' . th_inq_esc((string)$inq['quantity'] . ' ' . (string)$inq['unit']) . ' &middot; ' . th_inq_esc((string)$inq['incoterm']) . '</p>'
                        . '<p><strong>Requirements:</strong><br/>' . nl2br(th_inq_esc((string)$inq['message'])) . '</p>'
                        . '</div></div>';
                    th_inq_send_email($supEmail, "[Trade Heaven Forwarded Lead] {$inq['inquiry_ref']} — {$inq['supplier_name']}", $fwdHtml, (string)$inq['buyer_email']);
                    $pdo->prepare("UPDATE supplier_direct_inquiries SET supplier_email = ?, routed_to_supplier = 1, status = 'forwarded_to_supplier' WHERE id = ?")
                        ->execute([$supEmail, $inqId]);
                }
            } catch (Throwable $e) {}
        }
        echo json_encode(['success' => true]);
        exit;
    }

    if ($action === 'admin_update_inquiry_status' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        $inqId = (int)($jsonBody['inquiry_id'] ?? $_POST['inquiry_id'] ?? 0);
        $status = trim((string)($jsonBody['status'] ?? $_POST['status'] ?? ''));
        $allowed = ['new', 'admin_action_required', 'forwarded_to_supplier', 'replied', 'closed'];
        if ($inqId > 0 && in_array($status, $allowed, true) && $pdo) {
            try {
                $pdo->prepare("UPDATE supplier_direct_inquiries SET status = ? WHERE id = ?")->execute([$status, $inqId]);
            } catch (Throwable $e) {}
        }
        echo json_encode(['success' => true]);
        exit;
    }

    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Unknown inquiry-engine action.']);
    exit;
}
