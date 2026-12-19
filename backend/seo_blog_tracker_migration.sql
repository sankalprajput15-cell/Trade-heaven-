-- ============================================================================
-- Trade Heaven (tradeheaven.net)
-- SEO Blog Generator & Search Visibility Tracker — MySQL Migration
-- ============================================================================
-- Compatible with MySQL 8.0+ / MariaDB 10.4+ (cPanel phpMyAdmin safe).
-- Run this migration on your existing Trade Heaven database to add:
--   1. Strict SEO title (<= 60 chars), 4 long-tail buyer keywords, target country
--   2. Google indexing status & Search Console CSV visibility metrics on `blogs`
--   3. `seo_tracker_settings` table for Looker Studio Embed URL (no API keys needed)
-- ============================================================================

-- 1. Upgrade `blogs` table with SEO metadata & GSC visibility tracking columns
ALTER TABLE `blogs`
    ADD COLUMN IF NOT EXISTS `seo_title` VARCHAR(60) NOT NULL DEFAULT '' AFTER `title`,
    ADD COLUMN IF NOT EXISTS `long_tail_keywords` JSON NULL AFTER `primary_keyword`,
    ADD COLUMN IF NOT EXISTS `target_country` ENUM('us', 'ca', 'gb') NOT NULL DEFAULT 'us' AFTER `target_region`,
    ADD COLUMN IF NOT EXISTS `indexing_status` ENUM('Pending', 'Indexed', 'Not Indexed') NOT NULL DEFAULT 'Pending' AFTER `status`,
    ADD COLUMN IF NOT EXISTS `gsc_impressions` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `indexing_status`,
    ADD COLUMN IF NOT EXISTS `gsc_clicks` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `gsc_impressions`,
    ADD COLUMN IF NOT EXISTS `gsc_ctr` DECIMAL(6,2) NOT NULL DEFAULT 0.00 AFTER `gsc_clicks`,
    ADD COLUMN IF NOT EXISTS `gsc_avg_position` DECIMAL(6,2) NOT NULL DEFAULT 0.00 AFTER `gsc_ctr`,
    ADD COLUMN IF NOT EXISTS `gsc_last_synced_at` TIMESTAMP NULL DEFAULT NULL AFTER `gsc_avg_position`;

-- Add index for fast filtering by indexing status & impressions
ALTER TABLE `blogs`
    ADD INDEX IF NOT EXISTS `idx_blog_indexing_status` (`indexing_status`, `gsc_impressions`);

-- Backfill `seo_title` (strictly <= 60 chars) & `target_country` for existing rows
UPDATE `blogs`
SET
    `seo_title` = CASE
        WHEN `seo_title` = '' THEN LEFT(TRIM(`title`), 60)
        ELSE LEFT(TRIM(`seo_title`), 60)
    END,
    `target_country` = CASE
        WHEN `target_region` = 'Canada' THEN 'ca'
        WHEN `target_region` = 'Europe' THEN 'gb'
        ELSE 'us'
    END,
    `indexing_status` = CASE
        WHEN `gsc_impressions` > 0 THEN 'Indexed'
        ELSE `indexing_status`
    END
WHERE `seo_title` = '' OR `gsc_impressions` > 0;

-- 2. Create `seo_tracker_settings` table (Looker Studio Embed URL & Tracker Defaults)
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

-- Seed singleton settings row (id = 1)
INSERT IGNORE INTO `seo_tracker_settings` (
    `id`,
    `looker_studio_embed_url`,
    `gsc_property_url`,
    `default_target_country`
) VALUES (
    1,
    '',
    'sc-domain:tradeheaven.net',
    'us'
);
