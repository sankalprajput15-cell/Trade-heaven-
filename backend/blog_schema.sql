-- Trade Heaven (tradeheaven.net) — Automated B2B SEO Blog & Visibility Tracker Schema
-- Import this file into cPanel phpMyAdmin for a fresh Trade Heaven MySQL database.
-- For existing databases that already have `blogs`, run `backend/seo_blog_tracker_migration.sql`.

CREATE TABLE IF NOT EXISTS `blogs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(190) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `seo_title` VARCHAR(60) NOT NULL DEFAULT '',
    `meta_description` VARCHAR(160) NOT NULL,
    `target_region` ENUM('USA', 'Canada', 'Europe', 'Global') NOT NULL DEFAULT 'USA',
    `target_country` ENUM('us', 'ca', 'gb') NOT NULL DEFAULT 'us',
    `primary_keyword` VARCHAR(160) NOT NULL,
    `long_tail_keywords` JSON NULL,
    `content_html` LONGTEXT NOT NULL,
    `faq_json` JSON NOT NULL,
    `schema_json_ld` LONGTEXT NOT NULL,
    `status` ENUM('published', 'draft') NOT NULL DEFAULT 'published',
    `indexing_status` ENUM('Pending', 'Indexed', 'Not Indexed') NOT NULL DEFAULT 'Pending',
    `gsc_impressions` INT UNSIGNED NOT NULL DEFAULT 0,
    `gsc_clicks` INT UNSIGNED NOT NULL DEFAULT 0,
    `gsc_ctr` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    `gsc_avg_position` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    `gsc_last_synced_at` TIMESTAMP NULL DEFAULT NULL,
    `published_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uniq_blog_slug` (`slug`),
    KEY `idx_blog_status_region_published` (`status`, `target_region`, `published_at`),
    KEY `idx_blog_indexing_status` (`indexing_status`, `gsc_impressions`),
    KEY `idx_blog_published_at` (`published_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `seo_tracker_settings` (
    `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    `looker_studio_embed_url` VARCHAR(1024) NOT NULL DEFAULT '',
    `gsc_property_url` VARCHAR(255) NOT NULL DEFAULT 'sc-domain:tradeheaven.net',
    `default_target_country` ENUM('us', 'ca', 'gb') NOT NULL DEFAULT 'us',
    `last_gsc_csv_import_at` TIMESTAMP NULL DEFAULT NULL,
    `last_gsc_csv_filename` VARCHAR(255) NOT NULL DEFAULT '',
    `last_gsc_matched_rows` INT UNSIGNED NOT NULL DEFAULT 0,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `seo_tracker_settings` (`id`, `looker_studio_embed_url`, `gsc_property_url`, `default_target_country`)
VALUES (1, '', 'sc-domain:tradeheaven.net', 'us');
