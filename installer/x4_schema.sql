
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `x4` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci */;

USE `x4`;
DROP TABLE IF EXISTS `calibracion_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `calibracion_config` (
  `parametro` varchar(50) NOT NULL,
  `valor` double NOT NULL,
  PRIMARY KEY (`parametro`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `calibracion_medidores`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `calibracion_medidores` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tipo` enum('wedge_gas','wedge_crudo','laminar') NOT NULL,
  `parametro` varchar(50) NOT NULL,
  `valor` float NOT NULL DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tipo_param` (`tipo`,`parametro`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `canvas_layout`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `canvas_layout` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `var_name` varchar(100) NOT NULL,
  `var_label` varchar(100) NOT NULL DEFAULT '',
  `color` varchar(30) NOT NULL DEFAULT 'blue',
  `pos_x` int(11) NOT NULL DEFAULT 20,
  `pos_y` int(11) NOT NULL DEFAULT 20,
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `configuracion_actual`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `configuracion_actual` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `instrumento` varchar(20) NOT NULL,
  `descripcion` varchar(100) DEFAULT NULL,
  `modo` enum('Auto','Manual') DEFAULT 'Manual',
  `PV` float DEFAULT 0,
  `CV` float DEFAULT 0,
  `SP` float DEFAULT 0,
  `CV_manual` float DEFAULT 0,
  `SP_manual` float DEFAULT 0,
  `Kp` float DEFAULT 1,
  `Ki` float DEFAULT 0.1,
  `Kd` float DEFAULT 0.01,
  `activo` tinyint(1) DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `instrumento` (`instrumento`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `daq_channel_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `daq_channel_config` (
  `channel_addr` tinyint(3) unsigned NOT NULL COMMENT 'Dirección Modbus del canal (0=CH:00...5=CH:05)',
  `v_name` varchar(64) NOT NULL COMMENT 'Nombre de la variable en V (ej: r_Local_2_I_Ch0Data)',
  `description` varchar(120) NOT NULL COMMENT 'Descripción del instrumento (ej: LIT-001 Nivel)',
  `scale` float NOT NULL DEFAULT 1000 COMMENT 'Divisor Engineering Format (1000=mA, 10=bar...)',
  `eu_min` float NOT NULL DEFAULT 4 COMMENT 'Valor EU mínimo (mA vivos min)',
  `eu_max` float NOT NULL DEFAULT 20 COMMENT 'Valor EU máximo (mA vivos max)',
  `enabled` tinyint(1) NOT NULL DEFAULT 1 COMMENT '1=canal activo, 0=ignorado',
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `modbus_addr` tinyint(3) unsigned NOT NULL DEFAULT 0 COMMENT 'Direccion Modbus fisica asignada a esta variable V',
  PRIMARY KEY (`channel_addr`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Configuración de canales AI Modbus DAQ';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `daq_connection_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `daq_connection_config` (
  `id` tinyint(3) unsigned NOT NULL DEFAULT 1 COMMENT 'Siempre 1 — fila única',
  `port` varchar(20) NOT NULL DEFAULT 'COM3',
  `baudrate` int(10) unsigned NOT NULL DEFAULT 9600,
  `bytesize` tinyint(4) NOT NULL DEFAULT 8,
  `parity` char(1) NOT NULL DEFAULT 'N' COMMENT 'N=Ninguno E=Par O=Impar',
  `stopbits` tinyint(4) NOT NULL DEFAULT 1,
  `timeout_ms` smallint(6) NOT NULL DEFAULT 80 COMMENT 'Timeout de respuesta en ms',
  `slave_id` tinyint(3) unsigned NOT NULL DEFAULT 1,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `hart_channel_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `hart_channel_config` (
  `channel_idx` int(3) unsigned NOT NULL COMMENT 'Indice de slot (0 a 14)',
  `v_name` varchar(64) NOT NULL COMMENT 'Nombre de la variable V (fija, ej: HART_CH0)',
  `description` varchar(120) NOT NULL COMMENT 'Descripcion/Tag del instrumento',
  `hart_device_index` tinyint(3) unsigned NOT NULL DEFAULT 0 COMMENT 'N en HART Device N del HG Tool (0-based). Determina la direccion Modbus: 1300 + N*10',
  `hart_device_address` tinyint(3) unsigned NOT NULL DEFAULT 1 COMMENT 'HART Device Address del HG Tool (1-15)',
  `slave_id` tinyint(3) unsigned NOT NULL DEFAULT 1 COMMENT 'ID de esclavo Modbus (1 a 15)',
  `enabled` tinyint(1) NOT NULL DEFAULT 1 COMMENT '1=activo, 0=deshabilitado/ignorado',
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `instrument_type` varchar(20) NOT NULL DEFAULT 'NONE' COMMENT 'Rol fijo del slot: LAMINAR_A, WEDGE_LIQ, WEDGE_GAS, LAMINAR_B, NIVEL, NONE',
  PRIMARY KEY (`channel_idx`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Configuracion de canales Modbus HART';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `historico_pruebas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `historico_pruebas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `codigo_pozo` varchar(64) DEFAULT '',
  `lugar` varchar(64) DEFAULT '',
  `pozo` varchar(32) DEFAULT '',
  `metodo` varchar(32) DEFAULT '',
  `rpm` varchar(32) DEFAULT '',
  `inyeccion` varchar(32) DEFAULT '',
  `temp_yac` float DEFAULT 0,
  `api_formacion` float DEFAULT 0,
  `api_mezcla` float DEFAULT 0,
  `api_diluente` float DEFAULT 0,
  `caudal_diluente` float DEFAULT 0,
  `duracion_horas` float DEFAULT 0,
  `fecha_inicio` datetime NOT NULL,
  `fecha_fin` datetime DEFAULT NULL,
  `estado` varchar(20) DEFAULT 'En progreso',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `instrument_selection_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `instrument_selection_config` (
  `id` int(11) NOT NULL,
  `b_Control_PID_Gas` tinyint(1) DEFAULT NULL,
  `b_PID_POSIC_SW` tinyint(1) DEFAULT NULL,
  `b_Sw_Wedge_Gas` tinyint(1) DEFAULT NULL,
  `b_SW_DIL_MEDIDO_CALC` tinyint(1) DEFAULT NULL,
  `b_Sw_Wedge_Gas_2` tinyint(1) DEFAULT NULL,
  `b_SEL_LAMINAR` tinyint(1) DEFAULT NULL,
  `b_SEL_T_baja` tinyint(1) DEFAULT NULL,
  `b_sw_AM_Laminar_Wedge_x` tinyint(1) DEFAULT NULL,
  `b_sw_AM_Laminar_Wedge_y` tinyint(1) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `b_sel_tipo_instrum_dil` tinyint(1) DEFAULT 0,
  `b_AUTO_GAS_01` tinyint(1) DEFAULT 0,
  `b_SEL_VLV_GAS_01` tinyint(1) DEFAULT 0,
  `b_DESHABILITA_PID` tinyint(1) DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `lecturas_proceso`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `lecturas_proceso` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `instrumento` varchar(20) NOT NULL,
  `valor` float NOT NULL,
  `timestamp` timestamp NOT NULL DEFAULT current_timestamp(),
  `prueba_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_instrumento_ts` (`instrumento`,`timestamp`)
) ENGINE=InnoDB AUTO_INCREMENT=950934 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `modbus_rtu_commands`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `modbus_rtu_commands` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `device_id` int(11) NOT NULL,
  `cmd_name` varchar(100) NOT NULL DEFAULT '',
  `enabled` tinyint(1) NOT NULL DEFAULT 1,
  `internal_address` varchar(100) NOT NULL DEFAULT '',
  `poll_interval` int(11) NOT NULL DEFAULT 1,
  `reg_count` int(11) NOT NULL DEFAULT 2,
  `swap_code` varchar(30) NOT NULL DEFAULT 'No Change',
  `node_address` int(11) NOT NULL DEFAULT 1,
  `modbus_function` varchar(60) NOT NULL DEFAULT 'FC 3 - Read Holding Registers (4X)',
  `mb_address` int(11) NOT NULL DEFAULT 0,
  `num_variables` int(11) NOT NULL DEFAULT 1,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `modbus_rtu_devices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `modbus_rtu_devices` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL DEFAULT 'Dispositivo',
  `port` varchar(20) NOT NULL DEFAULT 'COM3',
  `baudrate` int(11) NOT NULL DEFAULT 9600,
  `slave_id` int(11) NOT NULL DEFAULT 1,
  `parity` varchar(2) NOT NULL DEFAULT 'N',
  `stopbits` tinyint(4) NOT NULL DEFAULT 1,
  `enabled` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `modbus_rtu_variables`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `modbus_rtu_variables` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `command_id` int(11) NOT NULL,
  `var_index` int(11) NOT NULL DEFAULT 0,
  `var_name` varchar(100) NOT NULL DEFAULT '',
  `var_label` varchar(100) NOT NULL DEFAULT '',
  `is_process_var` tinyint(1) NOT NULL DEFAULT 0,
  `current_val` double DEFAULT NULL,
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `propiedades_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `propiedades_config` (
  `parametro` varchar(50) NOT NULL,
  `valor` float DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`parametro`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `prueba_configuracion`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `prueba_configuracion` (
  `id` int(11) NOT NULL,
  `lugar` varchar(16) DEFAULT '',
  `pozo` varchar(6) DEFAULT '',
  `metodo` varchar(6) DEFAULT '',
  `rpm` varchar(4) DEFAULT '',
  `inyeccion` varchar(4) DEFAULT '',
  `temp_yac` float DEFAULT 0,
  `api_formacion` float DEFAULT 0,
  `api_mezcla` float DEFAULT 0,
  `api_diluente` float DEFAULT 0,
  `caudal_diluente` float DEFAULT 0,
  `duracion_horas` int(11) DEFAULT 0,
  `combo_metodo` int(11) DEFAULT 0,
  `combo_inyeccion` int(11) DEFAULT 0,
  `fecha_dd` int(11) DEFAULT 0,
  `fecha_mm` int(11) DEFAULT 0,
  `fecha_aaaa` int(11) DEFAULT 0,
  `hora_hh` int(11) DEFAULT 0,
  `hora_mm` int(11) DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `prueba_pozo`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `prueba_pozo` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_pozo` varchar(100) DEFAULT NULL,
  `operador` varchar(100) DEFAULT NULL,
  `observaciones` text DEFAULT NULL,
  `fecha_inicio` datetime NOT NULL DEFAULT current_timestamp(),
  `fecha_fin` datetime DEFAULT NULL,
  `duracion_seg` int(11) DEFAULT 0,
  `est_q_liquido` float DEFAULT 0,
  `est_q_crudo` float DEFAULT 0,
  `est_q_neto` float DEFAULT 0,
  `est_q_diluente` float DEFAULT 0,
  `est_q_agua` float DEFAULT 0,
  `est_q_gas_std` float DEFAULT 0,
  `q_liquido` float DEFAULT 0,
  `q_crudo` float DEFAULT 0,
  `q_neto` float DEFAULT 0,
  `q_diluente` float DEFAULT 0,
  `q_agua` float DEFAULT 0,
  `q_gas` float DEFAULT 0,
  `estado` enum('en_curso','completada','cancelada') DEFAULT 'en_curso',
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_fecha` (`fecha_inicio`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `pvt_balance_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pvt_balance_config` (
  `id` int(11) NOT NULL DEFAULT 1,
  `pvt_mode` int(11) DEFAULT 0,
  `temp_yac` float DEFAULT 0,
  `rso` float DEFAULT 0,
  `bo` float DEFAULT 1,
  `api_form_real` float DEFAULT 0,
  `api_form_teo` float DEFAULT 0,
  `api_mez_real` float DEFAULT 0,
  `api_mez_teo` float DEFAULT 0,
  `api_dil_real` float DEFAULT 0,
  `api_dil_teo` float DEFAULT 0,
  `q_dil_real` float DEFAULT 0,
  `q_dil_teo` float DEFAULT 0,
  `q_net_real` float DEFAULT 0,
  `q_net_teo` float DEFAULT 0,
  `q_net_dil_real` float DEFAULT 0,
  `q_net_dil_teo` float DEFAULT 0,
  `q_agua_real` float DEFAULT 0,
  `q_agua_teo` float DEFAULT 0,
  `q_total_real` float DEFAULT 0,
  `q_total_teo` float DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `pvt_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pvt_config` (
  `parametro` varchar(50) NOT NULL,
  `valor` double NOT NULL,
  PRIMARY KEY (`parametro`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tabla_configuracion_alarma`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tabla_configuracion_alarma` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `instrumento` varchar(20) NOT NULL,
  `descripcion` varchar(100) DEFAULT NULL,
  `unidad` varchar(20) DEFAULT NULL,
  `minimo` float DEFAULT 0,
  `maximo` float DEFAULT 100,
  `SP_HH` float DEFAULT 95,
  `SP_H` float DEFAULT 90,
  `SP_L` float DEFAULT 10,
  `SP_LL` float DEFAULT 5,
  `DB` float DEFAULT 2,
  `RAW_H` float DEFAULT NULL,
  `RAW_L` float DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `modo_manual` tinyint(1) NOT NULL DEFAULT 0,
  `valor_manual` float DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `instrumento` (`instrumento`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `usuarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `rol` enum('admin','operador','visualizador') DEFAULT 'operador',
  `activo` tinyint(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `valores_agregados`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `valores_agregados` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `instrumento` varchar(30) NOT NULL,
  `valor_promedio` float NOT NULL,
  `n_muestras` tinyint(4) DEFAULT 5,
  `fuente` enum('simulacion','modbus') DEFAULT 'simulacion',
  `timestamp` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_va_instrumento_ts` (`instrumento`,`timestamp`)
) ENGINE=InnoDB AUTO_INCREMENT=15966 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

