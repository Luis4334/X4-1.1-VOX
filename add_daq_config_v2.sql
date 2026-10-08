-- ============================================================
-- Migración: add_daq_config_v2.sql
-- Extiende daq_channel_config con campos de escalamiento completo
-- y variable de proceso vinculada.
-- Ejecutar UNA sola vez en la BD.
-- ============================================================

ALTER TABLE `daq_channel_config`
  ADD COLUMN IF NOT EXISTS `ma_min`      FLOAT        NOT NULL DEFAULT 4.0    COMMENT 'Corriente minima del transmisor (mA) — tipicamente 4.0',
  ADD COLUMN IF NOT EXISTS `ma_max`      FLOAT        NOT NULL DEFAULT 20.0   COMMENT 'Corriente maxima del transmisor (mA) — tipicamente 20.0',
  ADD COLUMN IF NOT EXISTS `eu_inst_min` FLOAT        NOT NULL DEFAULT 0.0    COMMENT 'Valor de ingenieria en 4 mA (rango bajo del instrumento)',
  ADD COLUMN IF NOT EXISTS `eu_inst_max` FLOAT        NOT NULL DEFAULT 100.0  COMMENT 'Valor de ingenieria en 20 mA (rango alto del instrumento)',
  ADD COLUMN IF NOT EXISTS `mapped_var`  VARCHAR(64)  NULL DEFAULT NULL       COMMENT 'Variable EU de proceso vinculada (ej: r_LIT_001)',
  ADD COLUMN IF NOT EXISTS `scl_tag`     VARCHAR(32)  NULL DEFAULT NULL       COMMENT 'Tag SCL en V para mapeo (ej: LIT, FT_01, FT_02...)';

-- Actualizar filas existentes con valores por defecto coherentes
-- (los canales actuales usan rango 4-20 mA y escala 0-100)
UPDATE `daq_channel_config` SET
  ma_min      = 4.0,
  ma_max      = 20.0,
  eu_inst_min = 0.0,
  eu_inst_max = 100.0
WHERE ma_min = 4.0 AND ma_max = 20.0;
