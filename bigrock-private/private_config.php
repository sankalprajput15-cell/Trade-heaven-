<?php
/**
 * Trade Heaven — Private Server Configuration (STORE OUTSIDE public_html!)
 * Target path on BigRock: /home/{cpanel_user}/private_config.php
 * Permissions: chmod 600 private_config.php
 *
 * Replace every CHANGE_ME placeholder on the server only.
 * NEVER commit real passwords or SMTP secrets to Git.
 */

if (php_sapi_name() !== 'cli' && !defined('TH_PRIVATE_CONFIG_ALLOWED')) {
    http_response_code(403);
    exit('Forbidden');
}

return [
    'db' => [
        'host' => 'localhost',
        'port' => 3306,
        'name' => 'CHANGE_ME_DB_NAME',
        'user' => 'CHANGE_ME_DB_USER',
        'pass' => 'CHANGE_ME_DB_PASS',
        'charset' => 'utf8mb4',
    ],
    'paths' => [
        'public_html' => '/home/CHANGE_ME_CPANEL_USER/public_html',
        'backup_dir' => '/home/CHANGE_ME_CPANEL_USER/site_backups',
        'vendor_autoload' => '/home/CHANGE_ME_CPANEL_USER/vendor/autoload.php',
        'jwt_secret_file' => '/home/CHANGE_ME_CPANEL_USER/public_html/.th_jwt_secret',
    ],
    'backup' => [
        'retention_days' => 14,
        'max_email_attach_bytes' => 15 * 1024 * 1024,
        'zip_exclude_dirs' => [
            'node_modules',
            'site_backups',
            '.git',
            'cache',
            'tmp',
            'logs',
            'dist-ssr',
        ],
        'zip_exclude_exts' => ['log', 'map', 'tmp', 'bak', 'sql', 'gz'],
    ],
    'smtp' => [
        'enabled' => true,
        'host' => 'mail.tradeheaven.net',
        'port' => 465,
        'encryption' => 'ssl',
        'username' => 'CHANGE_ME_SMTP_USER',
        'password' => 'CHANGE_ME_SMTP_PASS',
        'from_email' => 'noreply@tradeheaven.net',
        'from_name' => 'Trade Heaven Backup System',
        'to_email' => 'CHANGE_ME_ADMIN_EMAIL',
    ],
    'admin_emails' => [
        'CHANGE_ME_ADMIN_EMAIL',
    ],
];
