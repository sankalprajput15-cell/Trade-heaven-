-- =============================================================================
-- Trade Heaven (tradeheaven.net) — Global Verified Lead Discovery,
-- Bulk Importer & One-Click Outreach Engine — MySQL / MariaDB Schema
-- Safe for BigRock cPanel phpMyAdmin (MySQL 5.7+ / 8.0+ / MariaDB 10.3+)
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- -----------------------------------------------------------------------------
-- 1. BUYERS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `buyers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_name` VARCHAR(190) NOT NULL,
  `company_name_norm` VARCHAR(190) NOT NULL COMMENT 'Lowercase trimmed company name for strict deduplication',
  `role` ENUM('buyer') NOT NULL DEFAULT 'buyer',
  `country` VARCHAR(100) NOT NULL,
  `country_norm` VARCHAR(100) NOT NULL COMMENT 'Lowercase trimmed country for strict deduplication',
  `city` VARCHAR(120) NOT NULL DEFAULT '',
  `category` VARCHAR(150) NOT NULL DEFAULT '',
  `products_traded` TEXT NULL,
  `email` VARCHAR(190) NULL DEFAULT NULL,
  `email_normalized` VARCHAR(190) NULL DEFAULT NULL COMMENT 'Lowercase trimmed email; NULL when empty so multiple blanks do not collide',
  `whatsapp_number` VARCHAR(32) NOT NULL DEFAULT '' COMMENT 'Sanitized digits only with country code (e.g. 971501234567)',
  `website` VARCHAR(255) NOT NULL DEFAULT '',
  `verification_status` ENUM('Pending', 'Verified') NOT NULL DEFAULT 'Pending',
  `source_url` VARCHAR(500) NOT NULL DEFAULT '',
  `trade_preferences` TEXT NULL COMMENT 'Incoterms, MOQ, target commodities, packaging, etc.',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_buyers_company_country` (`company_name_norm`, `country_norm`),
  UNIQUE KEY `uq_buyers_email_norm` (`email_normalized`),
  KEY `idx_buyers_whatsapp` (`whatsapp_number`),
  KEY `idx_buyers_country_cat` (`country_norm`, `category`(100)),
  KEY `idx_buyers_verification` (`verification_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. SUPPLIERS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_name` VARCHAR(190) NOT NULL,
  `company_name_norm` VARCHAR(190) NOT NULL COMMENT 'Lowercase trimmed company name for strict deduplication',
  `role` ENUM('supplier') NOT NULL DEFAULT 'supplier',
  `country` VARCHAR(100) NOT NULL,
  `country_norm` VARCHAR(100) NOT NULL COMMENT 'Lowercase trimmed country for strict deduplication',
  `city` VARCHAR(120) NOT NULL DEFAULT '',
  `category` VARCHAR(150) NOT NULL DEFAULT '',
  `products_traded` TEXT NULL,
  `email` VARCHAR(190) NULL DEFAULT NULL,
  `email_normalized` VARCHAR(190) NULL DEFAULT NULL COMMENT 'Lowercase trimmed email; NULL when empty so multiple blanks do not collide',
  `whatsapp_number` VARCHAR(32) NOT NULL DEFAULT '' COMMENT 'Sanitized digits only with country code (e.g. 49401234567)',
  `website` VARCHAR(255) NOT NULL DEFAULT '',
  `verification_status` ENUM('Pending', 'Verified') NOT NULL DEFAULT 'Pending',
  `source_url` VARCHAR(500) NOT NULL DEFAULT '',
  `trade_preferences` TEXT NULL COMMENT 'Incoterms, MOQ, supply capacity, target markets, etc.',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_suppliers_company_country` (`company_name_norm`, `country_norm`),
  UNIQUE KEY `uq_suppliers_email_norm` (`email_normalized`),
  KEY `idx_suppliers_whatsapp` (`whatsapp_number`),
  KEY `idx_suppliers_country_cat` (`country_norm`, `category`(100)),
  KEY `idx_suppliers_verification` (`verification_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. OUTREACH EMAIL LOG & RATE-LIMIT QUEUE TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lead_outreach_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `batch_id` VARCHAR(64) NOT NULL,
  `recipient_email` VARCHAR(190) NOT NULL,
  `company_name` VARCHAR(190) NOT NULL DEFAULT '',
  `role` ENUM('buyer', 'supplier') NOT NULL DEFAULT 'buyer',
  `country` VARCHAR(100) NOT NULL DEFAULT '',
  `subject` VARCHAR(255) NOT NULL,
  `channel` ENUM('smtp', 'php_mail', 'queue') NOT NULL DEFAULT 'queue',
  `status` ENUM('queued', 'sent', 'failed', 'skipped') NOT NULL DEFAULT 'queued',
  `error_message` VARCHAR(500) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_outreach_batch` (`batch_id`),
  KEY `idx_outreach_recipient_time` (`recipient_email`, `created_at`),
  KEY `idx_outreach_status_time` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
