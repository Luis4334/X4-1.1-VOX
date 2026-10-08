import re

schema = """-- ============================================================
-- Archivo de 19 tablas completamente vacias para X4 VOX
-- ============================================================

CREATE TABLE IF NOT EXISTS configuracion_actual (
    id INT AUTO_INCREMENT PRIMARY KEY,
    instrumento VARCHAR(20) NOT NULL UNIQUE,
    descripcion VARCHAR(100),
    modo ENUM('Auto','Manual') DEFAULT 'Manual',
    PV FLOAT DEFAULT 0.0,
    CV FLOAT DEFAULT 0.0,
    SP FLOAT DEFAULT 0.0,
    CV_manual FLOAT DEFAULT 0.0,
    SP_manual FLOAT DEFAULT 0.0,
    Kp FLOAT DEFAULT 1.0,
    Ki FLOAT DEFAULT 0.1,
    Kd FLOAT DEFAULT 0.01,
    activo TINYINT(1) DEFAULT 1,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tabla_configuracion_alarma (
    id INT AUTO_INCREMENT PRIMARY KEY,
    instrumento VARCHAR(20) NOT NULL UNIQUE,
    descripcion VARCHAR(100),
    unidad VARCHAR(20),
    minimo FLOAT DEFAULT 0.0,
    maximo FLOAT DEFAULT 100.0,
    SP_HH FLOAT DEFAULT 95.0,
    SP_H FLOAT DEFAULT 90.0,
    SP_L FLOAT DEFAULT 10.0,
    SP_LL FLOAT DEFAULT 5.0,
    DB FLOAT DEFAULT 2.0,
    RAW_H FLOAT DEFAULT NULL,
    RAW_L FLOAT DEFAULT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lecturas_proceso (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    instrumento VARCHAR(20) NOT NULL,
    valor FLOAT NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_instrumento_ts (instrumento, timestamp)
);

CREATE TABLE IF NOT EXISTS valores_agregados (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    instrumento VARCHAR(30) NOT NULL,
    valor_promedio FLOAT NOT NULL,
    n_muestras TINYINT DEFAULT 5,
    fuente ENUM('simulacion','modbus') DEFAULT 'simulacion',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_va_instrumento_ts (instrumento, timestamp)
);

CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('admin','operador','visualizador') DEFAULT 'operador',
    activo TINYINT(1) DEFAULT 1
);

CREATE TABLE IF NOT EXISTS hart_channel_config (
    channel_idx TINYINT UNSIGNED NOT NULL COMMENT 'Indice de slot (0 a 14)',
    v_name VARCHAR(64) NOT NULL COMMENT 'Nombre de la variable V (fija, ej: HART_CH0)',
    description VARCHAR(120) NOT NULL COMMENT 'Descripcion/Tag del instrumento',
    hart_device_address TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'HART Device Address del HG Tool (1-15). Usado como slave_id Modbus.',
    slave_id TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Alias de hart_device_address para compatibilidad Modbus (1-15)',
    enabled TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1=activo, 0=deshabilitado/ignorado',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (channel_idx)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Configuracion de canales Modbus HART (HRT-711 multi-drop)';

CREATE TABLE IF NOT EXISTS pvt_balance_config (
    id INT PRIMARY KEY DEFAULT 1,
    pvt_mode INT DEFAULT 0,
    temp_yac FLOAT DEFAULT 0.0,
    rso FLOAT DEFAULT 0.0,
    bo FLOAT DEFAULT 1.0,
    api_form_real FLOAT DEFAULT 0.0,
    api_form_teo FLOAT DEFAULT 0.0,
    api_mez_real FLOAT DEFAULT 0.0,
    api_mez_teo FLOAT DEFAULT 0.0,
    api_dil_real FLOAT DEFAULT 0.0,
    api_dil_teo FLOAT DEFAULT 0.0,
    q_dil_real FLOAT DEFAULT 0.0,
    q_dil_teo FLOAT DEFAULT 0.0,
    q_net_real FLOAT DEFAULT 0.0,
    q_net_teo FLOAT DEFAULT 0.0,
    q_net_dil_real FLOAT DEFAULT 0.0,
    q_net_dil_teo FLOAT DEFAULT 0.0,
    q_agua_real FLOAT DEFAULT 0.0,
    q_agua_teo FLOAT DEFAULT 0.0,
    q_total_real FLOAT DEFAULT 0.0,
    q_total_teo FLOAT DEFAULT 0.0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS prueba_configuracion (
    id INT PRIMARY KEY DEFAULT 1,
    codigo_pozo VARCHAR(64) DEFAULT '',
    lugar VARCHAR(64) DEFAULT '',
    pozo VARCHAR(32) DEFAULT '',
    temp_yac FLOAT DEFAULT 0.0,
    api_formacion FLOAT DEFAULT 0.0,
    api_mezcla FLOAT DEFAULT 0.0,
    api_diluente FLOAT DEFAULT 0.0,
    caudal_diluente FLOAT DEFAULT 0.0,
    duracion_horas INT DEFAULT 0,
    combo_metodo INT DEFAULT 0,
    combo_inyeccion INT DEFAULT 0,
    fecha_dd INT DEFAULT 0,
    fecha_mm INT DEFAULT 0,
    fecha_aaaa INT DEFAULT 0,
    hora_hh INT DEFAULT 0,
    hora_mm INT DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS historico_pruebas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo_pozo VARCHAR(64) DEFAULT '',
    lugar VARCHAR(64) DEFAULT '',
    pozo VARCHAR(32) DEFAULT '',
    metodo VARCHAR(32) DEFAULT '',
    rpm VARCHAR(32) DEFAULT '',
    inyeccion VARCHAR(32) DEFAULT '',
    temp_yac FLOAT DEFAULT 0.0,
    api_formacion FLOAT DEFAULT 0.0,
    api_mezcla FLOAT DEFAULT 0.0,
    api_diluente FLOAT DEFAULT 0.0,
    caudal_diluente FLOAT DEFAULT 0.0,
    duracion_horas FLOAT DEFAULT 0.0,
    fecha_inicio DATETIME NOT NULL,
    fecha_fin DATETIME DEFAULT NULL,
    estado VARCHAR(20) DEFAULT 'En progreso'
);

CREATE TABLE IF NOT EXISTS modbus_rtu_devices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL DEFAULT 'Dispositivo',
    port VARCHAR(20) NOT NULL DEFAULT 'COM3',
    baudrate INT NOT NULL DEFAULT 9600,
    slave_id INT NOT NULL DEFAULT 1,
    parity VARCHAR(2) NOT NULL DEFAULT 'N',
    stopbits TINYINT NOT NULL DEFAULT 1,
    enabled TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS modbus_rtu_commands (
    id INT AUTO_INCREMENT PRIMARY KEY,
    device_id INT NOT NULL,
    cmd_name VARCHAR(100) NOT NULL DEFAULT '',
    enabled TINYINT(1) NOT NULL DEFAULT 1,
    internal_address VARCHAR(100) NOT NULL DEFAULT '',
    poll_interval INT NOT NULL DEFAULT 1,
    reg_count INT NOT NULL DEFAULT 2,
    swap_code VARCHAR(30) NOT NULL DEFAULT 'No Change',
    node_address INT NOT NULL DEFAULT 1,
    modbus_function VARCHAR(60) NOT NULL DEFAULT 'FC 3 - Read Holding Registers (4X)',
    mb_address INT NOT NULL DEFAULT 0,
    num_variables INT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS modbus_rtu_variables (
    id INT AUTO_INCREMENT PRIMARY KEY,
    command_id INT NOT NULL,
    var_index INT NOT NULL DEFAULT 0,
    var_name VARCHAR(100) NOT NULL DEFAULT '',
    var_label VARCHAR(100) NOT NULL DEFAULT '',
    is_process_var TINYINT(1) NOT NULL DEFAULT 0,
    current_val DOUBLE DEFAULT NULL,
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS canvas_layout (
    id INT AUTO_INCREMENT PRIMARY KEY,
    element_id VARCHAR(50) NOT NULL UNIQUE,
    data_json TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daq_channel_config (
    channel_addr TINYINT UNSIGNED NOT NULL COMMENT 'Direccion Modbus (Offset) de 0 a 7',
    v_name VARCHAR(64) NOT NULL COMMENT 'Nombre variable en obj V (ej. r_PT_001)',
    description VARCHAR(120) NOT NULL COMMENT 'Descripcion o Tag',
    ma_min FLOAT NOT NULL DEFAULT 4.0 COMMENT 'Corriente minima del transmisor (mA)',
    ma_max FLOAT NOT NULL DEFAULT 20.0 COMMENT 'Corriente maxima del transmisor (mA)',
    eu_inst_min FLOAT NOT NULL DEFAULT 0.0 COMMENT 'Valor de ingenieria en 4 mA (rango bajo)',
    eu_inst_max FLOAT NOT NULL DEFAULT 100.0 COMMENT 'Valor de ingenieria en 20 mA (rango alto)',
    enabled TINYINT(1) NOT NULL DEFAULT 1,
    mapped_var VARCHAR(64) NULL DEFAULT NULL COMMENT 'Variable EU de proceso vinculada',
    scl_tag VARCHAR(32) NULL DEFAULT NULL COMMENT 'Tag SCL en V para mapeo',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (channel_addr)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Config DAQ M-7017 (Entradas Analogicas)';

CREATE TABLE IF NOT EXISTS daq_connection_config (
    id TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Siempre 1 (fila unica)',
    port VARCHAR(32) NOT NULL DEFAULT 'COM3' COMMENT 'Puerto Serial (COM1, /dev/ttyUSB0...)',
    baudrate INT UNSIGNED NOT NULL DEFAULT 9600 COMMENT 'Velocidad baudios (9600, 19200...)',
    slave_id TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'ID Modbus del M-7017',
    enabled TINYINT(1) NOT NULL DEFAULT 0 COMMENT '0 = desactivado, 1 = activado',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Configuracion conexion al modulo DAQ';

CREATE TABLE IF NOT EXISTS instrument_selection_config (
    id INT PRIMARY KEY,
    b_Control_PID_Gas BOOLEAN DEFAULT FALSE,
    b_PID_POSIC_SW BOOLEAN DEFAULT FALSE,
    b_Sw_Wedge_Gas BOOLEAN DEFAULT FALSE,
    b_SW_DIL_MEDIDO_CALC BOOLEAN DEFAULT FALSE,
    b_Sw_Wedge_Gas_2 BOOLEAN DEFAULT FALSE,
    b_SEL_LAMINAR BOOLEAN DEFAULT FALSE,
    b_SEL_T_baja BOOLEAN DEFAULT FALSE,
    b_sw_AM_Laminar_Wedge_x BOOLEAN DEFAULT FALSE,
    b_sw_AM_Laminar_Wedge_y BOOLEAN DEFAULT FALSE,
    b_sel_tipo_instrum_dil BOOLEAN DEFAULT FALSE,
    b_AUTO_GAS_01 BOOLEAN DEFAULT FALSE,
    b_SEL_VLV_GAS_01 BOOLEAN DEFAULT FALSE,
    b_DESHABILITA_PID BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daq_ao_config (
    channel_addr INT PRIMARY KEY,
    v_name VARCHAR(64) NOT NULL,
    description VARCHAR(120),
    scale_min FLOAT DEFAULT 4000.0,
    scale_max FLOAT DEFAULT 20000.0,
    enabled BOOLEAN DEFAULT TRUE,
    modbus_addr INT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS historico_alarmas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    instrumento VARCHAR(20),
    descripcion VARCHAR(120),
    unidad VARCHAR(20),
    valor FLOAT,
    nivel VARCHAR(20),
    sp_activo FLOAT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS propiedades_config (
    parametro VARCHAR(64) PRIMARY KEY,
    valor FLOAT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
"""

with open('19_tablas_vacias.sql', 'w', encoding='utf-8') as f:
    f.write(schema)
print("19_tablas_vacias.sql generated successfully")
