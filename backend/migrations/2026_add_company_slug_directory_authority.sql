-- ============================================================================
-- Trade Heaven (tradeheaven.net) — Directory Authority SEO Migration
-- Safe, idempotent MySQL 5.7+ / 8.0+ / MariaDB migration (BigRock compatible)
-- Adds indexed unique `slug`, `primary_category`, `city`, and `slug_updated_at`
-- plus a permanent redirect lookup table for legacy ID-based company URLs.
-- ============================================================================

SET @db_name := DATABASE();

-- 1. Safely add `slug` column to `users` (primary supplier/company table)
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'users' AND COLUMN_NAME = 'slug'
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `slug` VARCHAR(255) NULL DEFAULT NULL AFTER `company_name`',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Safely add `primary_category` column to `users`
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'users' AND COLUMN_NAME = 'primary_category'
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `primary_category` VARCHAR(150) NOT NULL DEFAULT ''''',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. Safely add `city` column to `users`
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'users' AND COLUMN_NAME = 'city'
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `city` VARCHAR(150) NOT NULL DEFAULT ''''',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 4. Safely add `slug_updated_at` column to `users`
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'users' AND COLUMN_NAME = 'slug_updated_at'
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `slug_updated_at` TIMESTAMP NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 5. Safely add `updated_at` column to `users` (for ISO <lastmod> in sitemap-companies.xml)
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'users' AND COLUMN_NAME = 'updated_at'
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 6. Safely add UNIQUE INDEX `idx_users_slug` on `users(slug)`
SET @idx_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'users' AND INDEX_NAME = 'idx_users_slug'
);
SET @sql_stmt := IF(
  @idx_exists = 0,
  'ALTER TABLE `users` ADD UNIQUE INDEX `idx_users_slug` (`slug`)',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 7. Safely add `slug` + UNIQUE INDEX to `companies` table if it exists in this database
SET @tbl_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'companies'
);
SET @col_exists := IF(
  @tbl_exists > 0,
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
   WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'companies' AND COLUMN_NAME = 'slug'),
  1
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE `companies` ADD COLUMN `slug` VARCHAR(255) NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists := IF(
  @tbl_exists > 0,
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
   WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'companies' AND INDEX_NAME = 'idx_companies_slug'),
  1
);
SET @sql_stmt := IF(
  @idx_exists = 0,
  'ALTER TABLE `companies` ADD UNIQUE INDEX `idx_companies_slug` (`slug`)',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 8. Permanent 301 Redirect & Slug History Table (resolves old IDs and renamed slugs)
CREATE TABLE IF NOT EXISTS `company_slug_redirects` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `company_id` VARCHAR(120) NOT NULL,
  `old_slug` VARCHAR(255) NOT NULL,
  `canonical_slug` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `idx_old_slug` (`old_slug`),
  KEY `idx_company_id` (`company_id`),
  KEY `idx_canonical_slug` (`canonical_slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
