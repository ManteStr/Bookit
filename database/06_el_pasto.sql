-- BookIT email confirmation and availability notification support.
-- Run after database/02_pakeitimai.sql in phpMyAdmin.
SET NAMES utf8mb4;

ALTER TABLE `rezervacijos`
  ADD COLUMN IF NOT EXISTS `pastaba` VARCHAR(500) NULL AFTER `pabaigos_laikas`,
  ADD COLUMN IF NOT EXISTS `patvirtinimo_zetonas` CHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS `galioja_iki` DATETIME NULL;

-- Subscription statuses: aktyvi (waiting), issiusta (notification sent).
ALTER TABLE `pranesimu_prenumeratos`
  MODIFY `statusas` VARCHAR(20) NOT NULL DEFAULT 'aktyvi';
