<?php
/**
 * Trade Heaven — Automated Full Site & MySQL Backup Engine
 * Target path on BigRock: /home/{cpanel_user}/scripts/run_backup.php
 * Permissions: chmod 700 run_backup.php
 *
 * Usage (cPanel Cron or CLI):
 *   /usr/local/bin/php /home/{cpanel_user}/scripts/run_backup.php
 */

if (php_sapi_name() !== 'cli' && !defined('TH_BACKUP_RUNNER_ALLOWED')) {
    http_response_code(403);
    exit('Forbidden');
}

@set_time_limit(600);
@ini_set('memory_limit', '512M');
error_reporting(0);
ini_set('display_errors', '0');

if (!function_exists('th_run_full_backup')) {
    function th_run_full_backup(string $configPath = ''): array {
        $startedAt = microtime(true);
        $timestamp = gmdate('Ymd_His');

        if ($configPath === '') {
            $candidates = [
                dirname(__DIR__) . '/private_config.php',
                (getenv('HOME') ? rtrim((string)getenv('HOME'), '/') . '/private_config.php' : ''),
            ];
            foreach ($candidates as $cand) {
                if ($cand !== '' && is_file($cand)) {
                    $configPath = $cand;
                    break;
                }
            }
        }
        if ($configPath === '' || !is_file($configPath)) {
            return ['success' => false, 'error' => 'Private configuration file not found outside public_html.'];
        }

        if (!defined('TH_PRIVATE_CONFIG_ALLOWED')) {
            define('TH_PRIVATE_CONFIG_ALLOWED', true);
        }
        $cfg = require $configPath;
        if (!is_array($cfg)) {
            return ['success' => false, 'error' => 'Invalid private configuration format.'];
        }

        $backupDir = rtrim((string)($cfg['paths']['backup_dir'] ?? dirname($configPath) . '/site_backups'), '/');
        $publicDir = rtrim((string)($cfg['paths']['public_html'] ?? dirname($configPath) . '/public_html'), '/');
        $retentionDays = max(1, (int)($cfg['backup']['retention_days'] ?? 14));
        $maxAttachBytes = (int)($cfg['backup']['max_email_attach_bytes'] ?? (15 * 1024 * 1024));

        if (!is_dir($backupDir)) {
            @mkdir($backupDir, 0700, true);
        }
        $denyHt = $backupDir . '/.htaccess';
        if (!is_file($denyHt)) {
            @file_put_contents($denyHt, "Require all denied\n");
        }

        $lockFp = @fopen($backupDir . '/.backup.lock', 'c');
        if ($lockFp && !@flock($lockFp, LOCK_EX | LOCK_NB)) {
            @fclose($lockFp);
            return ['success' => false, 'error' => 'Another backup job is currently running.'];
        }

        $dbFileName = "th_db_{$timestamp}.sql.gz";
        $dbFilePath = $backupDir . '/' . $dbFileName;
        $zipFileName = "th_files_{$timestamp}.zip";
        $zipFilePath = $backupDir . '/' . $zipFileName;

        $dbOk = false;
        $dbMethod = 'none';
        $dbCfg = is_array($cfg['db'] ?? null) ? $cfg['db'] : [];
        $dbHost = (string)($dbCfg['host'] ?? 'localhost');
        $dbPort = (int)($dbCfg['port'] ?? 3306);
        $dbName = (string)($dbCfg['name'] ?? '');
        $dbUser = (string)($dbCfg['user'] ?? '');
        $dbPass = (string)($dbCfg['pass'] ?? '');

        if ($dbName !== '' && $dbUser !== '' && strpos($dbName, 'CHANGE_ME') === false && function_exists('proc_open')) {
            $cnfPath = $backupDir . '/.my_' . bin2hex(random_bytes(6)) . '.cnf';
            $cnfBody = "[client]\n"
                . 'host=' . $dbHost . "\n"
                . 'port=' . $dbPort . "\n"
                . 'user=' . $dbUser . "\n"
                . 'password="' . str_replace(['\\', '"'], ['\\\\', '\\"'], $dbPass) . "\"\n";
            if (@file_put_contents($cnfPath, $cnfBody) !== false) {
                @chmod($cnfPath, 0600);
                $cmd = 'mysqldump --defaults-extra-file=' . escapeshellarg($cnfPath)
                    . ' --single-transaction --routines --triggers --quick --skip-lock-tables '
                    . escapeshellarg($dbName);
                $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
                $proc = @proc_open($cmd, $descriptors, $pipes);
                if (is_resource($proc)) {
                    @fclose($pipes[0]);
                    $gz = @gzopen($dbFilePath, 'wb6');
                    if ($gz) {
                        $bytesWritten = 0;
                        while (!feof($pipes[1])) {
                            $chunk = fread($pipes[1], 65536);
                            if ($chunk !== false && $chunk !== '') {
                                gzwrite($gz, $chunk);
                                $bytesWritten += strlen($chunk);
                            }
                        }
                        gzclose($gz);
                        @fclose($pipes[1]);
                        @stream_get_contents($pipes[2]);
                        @fclose($pipes[2]);
                        $exitCode = proc_close($proc);
                        if ($exitCode === 0 && $bytesWritten > 64) {
                            $dbOk = true;
                            $dbMethod = 'mysqldump';
                        } else {
                            @unlink($dbFilePath);
                        }
                    } else {
                        @fclose($pipes[1]);
                        @fclose($pipes[2]);
                        proc_close($proc);
                    }
                }
                @unlink($cnfPath);
            }
        }

        if (!$dbOk && $dbName !== '' && $dbUser !== '' && strpos($dbName, 'CHANGE_ME') === false && class_exists('PDO')) {
            try {
                $dsn = "mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset=utf8mb4";
                $pdo = new PDO($dsn, $dbUser, $dbPass, [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_TIMEOUT => 10,
                ]);
                $gz = @gzopen($dbFilePath, 'wb6');
                if ($gz) {
                    gzwrite($gz, "-- Trade Heaven MySQL Backup\n-- Generated: " . gmdate('c') . "\nSET FOREIGN_KEY_CHECKS=0;\n\n");
                    $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_NUM);
                    foreach ($tables as $tRow) {
                        $table = (string)$tRow[0];
                        $quotedTable = '`' . str_replace('`', '``', $table) . '`';
                        $createRow = $pdo->query("SHOW CREATE TABLE {$quotedTable}")->fetch(PDO::FETCH_NUM);
                        if (!empty($createRow[1])) {
                            gzwrite($gz, "DROP TABLE IF EXISTS {$quotedTable};\n{$createRow[1]};\n\n");
                        }
                        $rowsStmt = $pdo->query("SELECT * FROM {$quotedTable}");
                        if ($rowsStmt) {
                            while ($row = $rowsStmt->fetch(PDO::FETCH_ASSOC)) {
                                $cols = array_map(fn($c) => '`' . str_replace('`', '``', (string)$c) . '`', array_keys($row));
                                $vals = array_map(function($v) use ($pdo) {
                                    if ($v === null) return 'NULL';
                                    return $pdo->quote((string)$v);
                                }, array_values($row));
                                gzwrite($gz, "INSERT INTO {$quotedTable} (" . implode(',', $cols) . ') VALUES (' . implode(',', $vals) . ");\n");
                            }
                            gzwrite($gz, "\n");
                        }
                    }
                    gzwrite($gz, "SET FOREIGN_KEY_CHECKS=1;\n");
                    gzclose($gz);
                    if (is_file($dbFilePath) && filesize($dbFilePath) > 64) {
                        $dbOk = true;
                        $dbMethod = 'pdo-php';
                    }
                }
            } catch (Throwable $e) {
                @unlink($dbFilePath);
            }
        }

        if ($dbOk) {
            @chmod($dbFilePath, 0600);
        }

        $zipOk = false;
        $excludeDirs = array_map('strtolower', (array)($cfg['backup']['zip_exclude_dirs'] ?? ['node_modules', 'site_backups', '.git', 'cache', 'tmp', 'logs']));
        $excludeExts = array_map('strtolower', (array)($cfg['backup']['zip_exclude_exts'] ?? ['log', 'map', 'tmp', 'bak', 'sql', 'gz']));
        $fileCount = 0;

        if (class_exists('ZipArchive') && is_dir($publicDir)) {
            $zip = new ZipArchive();
            if ($zip->open($zipFilePath, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true) {
                $baseLen = strlen($publicDir) + 1;
                $it = new RecursiveIteratorIterator(
                    new RecursiveDirectoryIterator($publicDir, FilesystemIterator::SKIP_DOTS),
                    RecursiveIteratorIterator::SELF_FIRST
                );
                foreach ($it as $item) {
                    $fullPath = $item->getPathname();
                    $relPath = ltrim(str_replace('\\', '/', substr($fullPath, $baseLen)), '/');
                    if ($relPath === '') continue;
                    $segments = explode('/', strtolower($relPath));
                    $skip = false;
                    foreach ($segments as $seg) {
                        if (in_array($seg, $excludeDirs, true)) {
                            $skip = true;
                            break;
                        }
                    }
                    if ($skip) continue;
                    if ($item->isDir()) {
                        $zip->addEmptyDir($relPath);
                        continue;
                    }
                    $ext = strtolower($item->getExtension());
                    if ($ext !== '' && in_array($ext, $excludeExts, true)) continue;
                    $baseName = strtolower($item->getBasename());
                    if ($baseName === '.th_jwt_secret' || $baseName === 'private_config.php') continue;
                    if ($item->isReadable() && $item->isFile()) {
                        $zip->addFile($fullPath, $relPath);
                        $fileCount++;
                    }
                }
                $zip->close();
                if (is_file($zipFilePath) && filesize($zipFilePath) > 0) {
                    @chmod($zipFilePath, 0600);
                    $zipOk = true;
                }
            }
        }

        $prunedCount = 0;
        $cutoffTs = time() - ($retentionDays * 86400);
        foreach (glob($backupDir . '/th_*') ?: [] as $oldFile) {
            if (!is_file($oldFile)) continue;
            $base = basename($oldFile);
            if (!preg_match('/^th_(?:db|files)_\d{8}_\d{6}\.(?:sql\.gz|zip)$/', $base)) continue;
            if (@filemtime($oldFile) < $cutoffTs) {
                if (@unlink($oldFile)) $prunedCount++;
            }
        }

        $dbSize = $dbOk && is_file($dbFilePath) ? (int)filesize($dbFilePath) : 0;
        $zipSize = $zipOk && is_file($zipFilePath) ? (int)filesize($zipFilePath) : 0;
        $durationSec = round(microtime(true) - $startedAt, 2);

        $emailSent = false;
        $emailNote = 'skipped';
        $smtp = is_array($cfg['smtp'] ?? null) ? $cfg['smtp'] : [];
        $vendorAutoload = (string)($cfg['paths']['vendor_autoload'] ?? '');
        if (
            !empty($smtp['enabled']) &&
            !empty($smtp['to_email']) &&
            strpos((string)$smtp['to_email'], 'CHANGE_ME') === false &&
            strpos((string)($smtp['username'] ?? ''), 'CHANGE_ME') === false &&
            $vendorAutoload !== '' &&
            is_file($vendorAutoload)
        ) {
            try {
                require_once $vendorAutoload;
                if (class_exists('PHPMailer\\PHPMailer\\PHPMailer')) {
                    $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
                    $mail->isSMTP();
                    $mail->Host = (string)$smtp['host'];
                    $mail->SMTPAuth = true;
                    $mail->Username = (string)$smtp['username'];
                    $mail->Password = (string)$smtp['password'];
                    $enc = strtolower((string)($smtp['encryption'] ?? 'ssl'));
                    $mail->SMTPSecure = ($enc === 'tls')
                        ? \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS
                        : \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS;
                    $mail->Port = (int)($smtp['port'] ?? 465);
                    $mail->setFrom((string)$smtp['from_email'], (string)($smtp['from_name'] ?? 'Trade Heaven Backups'));
                    $mail->addAddress((string)$smtp['to_email']);
                    $statusLabel = ($dbOk || $zipOk) ? 'SUCCESS' : 'FAILED';
                    $mail->Subject = "[Trade Heaven] Backup {$statusLabel} — {$timestamp} UTC";
                    $attachedDb = false;
                    if ($dbOk && $dbSize > 0 && $dbSize < $maxAttachBytes) {
                        $mail->addAttachment($dbFilePath, $dbFileName);
                        $attachedDb = true;
                    }
                    $mail->Body = "Trade Heaven Automated Backup Report\n"
                        . "===================================\n"
                        . "Timestamp (UTC): {$timestamp}\n"
                        . "Duration: {$durationSec}s\n"
                        . "Database Backup: " . ($dbOk ? "{$dbFileName} (" . round($dbSize / 1024 / 1024, 2) . " MB, {$dbMethod})" : 'FAILED') . "\n"
                        . "Files Backup: " . ($zipOk ? "{$zipFileName} (" . round($zipSize / 1024 / 1024, 2) . " MB, {$fileCount} files)" : 'FAILED') . "\n"
                        . "Retention Pruned: {$prunedCount} archive(s) older than {$retentionDays} days\n"
                        . "SQL Attachment: " . ($attachedDb ? 'Attached (.sql.gz under 15 MB limit)' : 'Not attached (over limit or unavailable — download from Admin Backups)') . "\n"
                        . "Files ZIP Attachment: Never emailed for security/size limits.\n";
                    $mail->send();
                    $emailSent = true;
                    $emailNote = $attachedDb ? 'sent_with_sql' : 'sent_summary_only';
                }
            } catch (Throwable $e) {
                $emailNote = 'smtp_error';
            }
        }

        if ($lockFp) {
            @flock($lockFp, LOCK_UN);
            @fclose($lockFp);
        }

        return [
            'success' => ($dbOk || $zipOk),
            'timestamp' => $timestamp,
            'duration_sec' => $durationSec,
            'db_backup' => $dbOk ? ['file' => $dbFileName, 'bytes' => $dbSize, 'method' => $dbMethod] : null,
            'files_backup' => $zipOk ? ['file' => $zipFileName, 'bytes' => $zipSize, 'files_count' => $fileCount] : null,
            'pruned_count' => $prunedCount,
            'retention_days' => $retentionDays,
            'email_sent' => $emailSent,
            'email_note' => $emailNote,
        ];
    }
}

if (php_sapi_name() === 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    $res = th_run_full_backup();
    echo json_encode($res, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
    exit(!empty($res['success']) ? 0 : 1);
}
