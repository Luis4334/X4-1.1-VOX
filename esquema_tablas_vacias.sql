-- Archivo con las tablas encontradas en el codigo fuente (completamente vacias)\n\nCREATE TABLE IF NOT EXISTS configuracion_actual (

    id              INT AUTO_INCREMENT PRIMARY KEY,
    instrumento     VARCHAR(20) NOT NULL UNIQUE,
    descripcion     VARCHAR(100),
    modo            ENUM('Auto','Manual') DEFAULT 'Manual',
    -- PV es actualizado por comunicacion-modbus.py (promedio de lote)
    PV              FLOAT DEFAULT 0.0,
    CV              FLOAT DEFAULT 0.0,
    SP              FLOAT DEFAULT 0.0,
    CV_manual       FLOAT DEFAULT 0.0,
    SP_manual       FLOAT DEFAULT 0.0,
    Kp              FLOAT DEFAULT 1.0,
    Ki              FLOAT DEFAULT 0.1,
    Kd              FLOAT DEFAULT 0.01,
    activo          TINYINT(1) DEFAULT 1,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

);

CREATE TABLE IF NOT EXISTS tabla_configuracion_alarma (

    id              INT AUTO_INCREMENT PRIMARY KEY,
    instrumento     VARCHAR(20) NOT NULL UNIQUE,
    descripcion     VARCHAR(100),
    unidad          VARCHAR(20),
    minimo          FLOAT DEFAULT 0.0,
    maximo          FLOAT DEFAULT 100.0,
    SP_HH           FLOAT DEFAULT 95.0,
    SP_H            FLOAT DEFAULT 90.0,
    SP_L            FLOAT DEFAULT 10.0,
    SP_LL           FLOAT DEFAULT 5.0,
    DB              FLOAT DEFAULT 2.0,
    RAW_H           FLOAT DEFAULT NULL,
    RAW_L           FLOAT DEFAULT NULL,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

);

CREATE TABLE IF NOT EXISTS lecturas_proceso (

    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    instrumento     VARCHAR(20) NOT NULL,
    valor           FLOAT NOT NULL,
    timestamp       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_instrumento_ts (instrumento, timestamp)

);

CREATE TABLE IF NOT EXISTS valores_agregados (

    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    instrumento     VARCHAR(30) NOT NULL,
    valor_promedio  FLOAT NOT NULL,
    n_muestras      TINYINT DEFAULT 5,
    fuente          ENUM('simulacion','modbus') DEFAULT 'simulacion',
    timestamp       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_va_instrumento_ts (instrumento, timestamp)

);

CREATE TABLE IF NOT EXISTS usuarios (

    id              INT AUTO_INCREMENT PRIMARY KEY,
    username        VARCHAR(50) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    rol             ENUM('admin','operador','visualizador') DEFAULT 'operador',
    activo          TINYINT(1) DEFAULT 1

);

CREATE TABLE IF NOT EXISTS hart_channel_config (

  `channel_idx`          TINYINT UNSIGNED NOT NULL COMMENT 'Indice de slot (0 a 14)',
  `v_name`               VARCHAR(64)  NOT NULL        COMMENT 'Nombre de la variable V (fija, ej: HART_CH0)',
  `description`          VARCHAR(120) NOT NULL        COMMENT 'Descripcion/Tag del instrumento',
  `hart_device_address`  TINYINT UNSIGNED NOT NULL DEFAULT 1
                         COMMENT 'HART Device Address del HG Tool (1-15). Usado como slave_id Modbus.',
  `slave_id`             TINYINT UNSIGNED NOT NULL DEFAULT 1
                         COMMENT 'Alias de hart_device_address para compatibilidad Modbus (1-15)',
  `enabled`              TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '1=activo, 0=deshabilitado/ignorado',
  `updated_at`           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`channel_idx`)

);

CREATE TABLE IF NOT EXISTS pvt_balance_config (

    `id`             INT PRIMARY KEY DEFAULT 1,
    `pvt_mode`       INT DEFAULT 0,
    `temp_yac`       FLOAT DEFAULT 0.0,
    `rso`            FLOAT DEFAULT 0.0,
    `bo`             FLOAT DEFAULT 1.0,
    `api_form_real`  FLOAT DEFAULT 0.0,
    `api_form_teo`   FLOAT DEFAULT 0.0,
    `api_mez_real`   FLOAT DEFAULT 0.0,
    `api_mez_teo`    FLOAT DEFAULT 0.0,
    `api_dil_real`   FLOAT DEFAULT 0.0,
    `api_dil_teo`    FLOAT DEFAULT 0.0,
    `q_dil_real`     FLOAT DEFAULT 0.0,
    `q_dil_teo`      FLOAT DEFAULT 0.0,
    `q_net_real`     FLOAT DEFAULT 0.0,
    `q_net_teo`      FLOAT DEFAULT 0.0,
    `q_net_dil_real` FLOAT DEFAULT 0.0,
    `q_net_dil_teo`  FLOAT DEFAULT 0.0,
    `q_agua_real`    FLOAT DEFAULT 0.0,
    `q_agua_teo`     FLOAT DEFAULT 0.0,
    `q_total_real`   FLOAT DEFAULT 0.0,
    `q_total_teo`    FLOAT DEFAULT 0.0,
    `updated_at`     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

);

CREATE TABLE IF NOT EXISTS prueba_configuracion (

                id INT PRIMARY KEY,
                lugar VARCHAR(16) DEFAULT '',
                pozo VARCHAR(6) DEFAULT '',
                metodo VARCHAR(6) DEFAULT '',
                rpm VARCHAR(4) DEFAULT '',
                inyeccion VARCHAR(4) DEFAULT '',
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
            )
        """, fetch=False)

        # 1b. Crear tabla historico_pruebas si no existe
        db_exec("""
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
            )
        """, fetch=False)

        # 1c. Migrar tabla lecturas_proceso para agregar columna prueba_id si no existe
        try:
            cols = db_exec("SHOW COLUMNS FROM lecturas_proceso LIKE 'prueba_id'")
            if not cols:
                db_exec("ALTER TABLE lecturas_proceso ADD COLUMN prueba_id INT DEFAULT NULL", fetch=False)
                logger.info("MIGRATION: Added column 'prueba_id' to table 'lecturas_proceso'")
        except Exception as em:
            logger.error(f"Error en migracion column prueba_id: {em}")
        
        # 2. Intentar cargar el registro id=1
        rows = db_exec("SELECT * FROM prueba_configuracion WHERE id = 1")
        if rows:
            row = rows[0]
            # Escribir en V
            V.as_Codigo_pozo_17 = str(row.get("lugar", ""))
            V.as_Codigo_pozo_03 = str(row.get("pozo", ""))
            V.as_Codigo_pozo_06 = str(row.get("metodo", ""))
            V.as_Codigo_pozo_08 = str(row.get("rpm", ""))
            V.as_Codigo_pozo_18 = str(row.get("inyeccion", ""))
            
            V.r_T_Yac_C = float(row.get("temp_yac", 0.0))
            V.r_API_formacion_BM = float(row.get("api_formacion", 0.0))
            V.r_API_2 = float(row.get("api_mezcla", 0.0))
            V.r_API_1 = float(row.get("api_diluente", 0.0))
            V.r_caudal_dil_BM = float(row.get("caudal_diluente", 0.0))
            
            V.i_duracion_prueba_horas = int(row.get("duracion_horas", 0))
            V.i_posicion_combo_box_1 = int(row.get("combo_metodo", 0))
            V.i_posicion_combo_box_2 = int(row.get("combo_inyeccion", 0))
            
            # Cargar fecha/hora de inicio
            arr = list(getattr(V, "ad_IHM_HORA_inicio", [0]*8))
            arr[2] = int(row.get("fecha_dd", 0))
            arr[1] = int(row.get("fecha_mm", 0))
            arr[0] = int(row.get("fecha_aaaa", 0))
            arr[3] = int(row.get("hora_hh", 0))
            arr[4] = int(row.get("hora_mm", 0))
            V.ad_IHM_HORA_inicio = arr
            
            print("  [OK] Configuracion de prueba de pozo restaurada desde BD")
        else:
            print("  [INFO] No hay configuracion de prueba previa en la BD")

        # 3. Limpiar o recuperar pruebas en progreso
        pep = bool(getattr(V, "b_Prueba_en_Progreso", False))
        if pep:
            running = db_exec("SELECT * FROM historico_pruebas WHERE estado = 'En progreso' ORDER BY id DESC LIMIT 1")
            if running:
                _ACTIVE_PRUEBA_ID = running[0]["id"]
                _LAST_PRUEBA_EN_PROGRESO = True
                print(f"  [OK] Re-conectado a prueba activa en BD ID: {_ACTIVE_PRUEBA_ID}")
            else:
                # Crear una nueva si no existe
                codigo = str(getattr(V, "as_Codigo_pozo_16", ""))
                lugar = str(getattr(V, "as_Codigo_pozo_17", ""))
                pozo = str(getattr(V, "as_Codigo_pozo_03", ""))
                metodo = str(getattr(V, "as_Codigo_pozo_06", ""))
                rpm = str(getattr(V, "as_Codigo_pozo_08", ""))
                inyeccion = str(getattr(V, "as_Codigo_pozo_18", ""))
                temp_yac = float(getattr(V, "r_T_Yac_C", 0.0))
                api_form = float(getattr(V, "r_API_formacion_BM", 0.0))
                api_mezc = float(getattr(V, "r_API_2", 0.0))
                api_dil = float(getattr(V, "r_API_1", 0.0))
                caud_dil = float(getattr(V, "r_caudal_dil_BM", 0.0))
                duracion = float(getattr(V, "i_duracion_prueba_horas", 0.0))
                
                _ACTIVE_PRUEBA_ID = db_exec("""
                    INSERT INTO historico_pruebas (
                        codigo_pozo, lugar, pozo, metodo, rpm, inyeccion,
                        temp_yac, api_formacion, api_mezcla, api_diluente, caudal_diluente,
                        duracion_horas, fecha_inicio, estado
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(), 'En progreso')
                """, (codigo, lugar, pozo, metodo, rpm, inyeccion,
                      temp_yac, api_form, api_mezc, api_dil, caud_dil, duracion), fetch=False)
                _LAST_PRUEBA_EN_PROGRESO = True
                print(f"  [OK] Creado registro de prueba activa detectada al arrancar: ID {_ACTIVE_PRUEBA_ID}")
        else:
            db_exec("UPDATE historico_pruebas SET estado = 'Interrumpida', fecha_fin = NOW() WHERE estado = 'En progreso'", fetch=False)
            _ACTIVE_PRUEBA_ID = None
            _LAST_PRUEBA_EN_PROGRESO = False

    except Exception as e:
        logger.error(f"Error inicializando/cargando configuracion de prueba: {e}")


def _init_and_load_pvt_balance_config():
    """Crea la tabla pvt_balance_config si no existe y restaura sus valores en V."""
    try:
        db_exec("""
            CREATE TABLE IF NOT EXISTS pvt_balance_config (
                id             INT PRIMARY KEY DEFAULT 1,
                pvt_mode       INT DEFAULT 0,
                temp_yac       FLOAT DEFAULT 0.0,
                rso            FLOAT DEFAULT 0.0,
                bo             FLOAT DEFAULT 1.0,
                api_form_real  FLOAT DEFAULT 0.0,
                api_form_teo   FLOAT DEFAULT 0.0,
                api_mez_real   FLOAT DEFAULT 0.0,
                api_mez_teo    FLOAT DEFAULT 0.0,
                api_dil_real   FLOAT DEFAULT 0.0,
                api_dil_teo    FLOAT DEFAULT 0.0,
                q_dil_real     FLOAT DEFAULT 0.0,
                q_dil_teo      FLOAT DEFAULT 0.0,
                q_net_real     FLOAT DEFAULT 0.0,
                q_net_teo      FLOAT DEFAULT 0.0,
                q_net_dil_real FLOAT DEFAULT 0.0,
                q_net_dil_teo  FLOAT DEFAULT 0.0,
                q_agua_real    FLOAT DEFAULT 0.0,
                q_agua_teo     FLOAT DEFAULT 0.0,
                q_total_real   FLOAT DEFAULT 0.0,
                q_total_teo    FLOAT DEFAULT 0.0,
                updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        """, fetch=False)

        rows = db_exec("SELECT * FROM pvt_balance_config WHERE id = 1")
        if rows:
            row = rows[0]
            mode = int(row.get("pvt_mode", 0))
            V.b_PB_PVT = bool(mode == 1)
            rso = float(row.get("rso", 0.0))
            bo = float(row.get("bo", 1.0))
            V.r_Rso_PT2 = rso
            V.r_Bo2 = bo if bo > 0 else 1.0
            if V.b_PB_PVT:
                V.r_Rso_PT = V.r_Rso_PT2
                V.r_Bo = V.r_Bo2
            
            # Cargar resto de variables en V
            if "temp_yac" in row: V.r_T_Yac_C = float(row["temp_yac"])
            if "api_form_real" in row: V.r_API_formacion_BM = float(row["api_form_real"])
            if "api_mez_real" in row: V.r_API_2 = float(row["api_mez_real"])
            if "api_dil_real" in row: V.r_API_1 = float(row["api_dil_real"])
            if "q_dil_real" in row: V.r_caudal_dil_BM = float(row["q_dil_real"])

            print(f"  [OK] Configuracion PVT y Balance de Masa restaurada desde BD (modo={'INGRESADA' if mode==1 else 'CALCULADA'}, RSO={rso}, BO={bo}
);

CREATE TABLE IF NOT EXISTS modbus_rtu_devices (

                id           INT AUTO_INCREMENT PRIMARY KEY,
                name         VARCHAR(100) NOT NULL DEFAULT 'Dispositivo',
                port         VARCHAR(20)  NOT NULL DEFAULT 'COM3',
                baudrate     INT          NOT NULL DEFAULT 9600,
                slave_id     INT          NOT NULL DEFAULT 1,
                parity       VARCHAR(2)   NOT NULL DEFAULT 'N',
                stopbits     TINYINT      NOT NULL DEFAULT 1,
                enabled      TINYINT(1)   NOT NULL DEFAULT 1,
                created_at   DATETIME     DEFAULT NOW(),
                updated_at   DATETIME     DEFAULT NOW() ON UPDATE NOW()
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
            fetch=False
        )
        # Auto-migración: añadir columnas faltantes en tablas ya existentes
        _cols = {r.get('Field') for r in (db_exec("SHOW COLUMNS FROM modbus_rtu_devices") or [])}
        if 'parity' not in _cols:
            db_exec("ALTER TABLE modbus_rtu_devices ADD COLUMN parity VARCHAR(2) NOT NULL DEFAULT 'N' AFTER slave_id", fetch=False)
            logger.info("[ModbusRTU] Columna 'parity' agregada a modbus_rtu_devices")
        if 'stopbits' not in _cols:
            db_exec("ALTER TABLE modbus_rtu_devices ADD COLUMN stopbits TINYINT NOT NULL DEFAULT 1 AFTER parity", fetch=False)
            logger.info("[ModbusRTU] Columna 'stopbits' agregada a modbus_rtu_devices")
    except Exception as e:
        logger.warning(f"[ModbusRTU] No se pudo crear/migrar tabla: {e}")

# Crear la tabla al importar
try:
    _ensure_modbus_rtu_table()
except Exception:
    pass


@app.route("/api/modbus_rtu/devices", methods=["GET"])
def modbus_rtu_get_devices():
    """Retorna todos los dispositivos Modbus RTU configurados."""
    try:
        _ensure_modbus_rtu_table()
        rows = db_exec("SELECT * FROM modbus_rtu_devices ORDER BY id")
        return jsonify(rows or [])
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/modbus_rtu/devices", methods=["POST"])
def modbus_rtu_save_device():
    """
    Crea o actualiza un dispositivo Modbus RTU.
    Payload: { id (opcional), name, port, baudrate, slave_id, parity, stopbits, enabled }
    """
    d = request.get_json() or {}
    name     = str(d.get("name",     "Dispositivo"))[:100]
    port     = str(d.get("port",     "COM3")).upper()[:20]
    baudrate = int(d.get("baudrate", 9600))
    slave_id = int(d.get("slave_id", 1))
    parity   = str(d.get("parity",   "N")).upper()[:2]
    stopbits = int(d.get("stopbits", 1))
    enabled  = bool(d.get("enabled", True))
    dev_id   = d.get("id")

    try:
        _ensure_modbus_rtu_table()
        if dev_id:
            db_exec(
                """UPDATE modbus_rtu_devices
                   SET name=%s, port=%s, baudrate=%s, slave_id=%s,
                       parity=%s, stopbits=%s, enabled=%s, updated_at=NOW()
                   WHERE id=%s""",
                (name, port, baudrate, slave_id, parity, stopbits, enabled, int(dev_id)),
                fetch=False
            )
            new_id = int(dev_id)
        else:
            db_exec(
                """INSERT INTO modbus_rtu_devices (name, port, baudrate, slave_id, parity, stopbits, enabled)
                   VALUES (%s, %s, %s, %s, %s, %s, %s
);

CREATE TABLE IF NOT EXISTS modbus_rtu_commands (

            id               INT AUTO_INCREMENT PRIMARY KEY,
            device_id        INT NOT NULL,
            cmd_name         VARCHAR(100)  NOT NULL DEFAULT '',
            enabled          TINYINT(1)   NOT NULL DEFAULT 1,
            internal_address VARCHAR(100) NOT NULL DEFAULT '',
            poll_interval    INT          NOT NULL DEFAULT 1,
            reg_count        INT          NOT NULL DEFAULT 2,
            swap_code        VARCHAR(30)  NOT NULL DEFAULT 'No Change',
            node_address     INT          NOT NULL DEFAULT 1,
            modbus_function  VARCHAR(60)  NOT NULL DEFAULT 'FC 3 - Read Holding Registers (4X
);

CREATE TABLE IF NOT EXISTS modbus_rtu_variables (

            id              INT AUTO_INCREMENT PRIMARY KEY,
            command_id      INT          NOT NULL,
            var_index       INT          NOT NULL DEFAULT 0,
            var_name        VARCHAR(100) NOT NULL DEFAULT '',
            var_label       VARCHAR(100) NOT NULL DEFAULT '',
            is_process_var  TINYINT(1)   NOT NULL DEFAULT 0,
            current_val     DOUBLE       DEFAULT NULL,
            updated_at      DATETIME     DEFAULT NOW() ON UPDATE NOW()
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""", fetch=False)

        # Migración: agregar columna is_process_var si no existe (tablas creadas antes de esta versión)
        cols = {r.get('Field') for r in (db_exec("SHOW COLUMNS FROM modbus_rtu_variables") or [])}
        if 'is_process_var' not in cols:
            db_exec("ALTER TABLE modbus_rtu_variables ADD COLUMN is_process_var TINYINT(1) NOT NULL DEFAULT 0 AFTER var_label", fetch=False)
            logger.info("[ModbusRTU] Columna 'is_process_var' agregada a modbus_rtu_variables")
    except Exception as e:
        logger.warning(f"[ModbusRTU-CMD] No se pudo crear tabla: {e}")

try:
    _ensure_modbus_cmd_tables()
except Exception:
    pass



def _apply_swap_code(registers, swap_code, num_regs=2):
    """
    Aplica el swap code a los registros crudos Modbus y devuelve float32 o int.

    Convenciones de byte order estándar ProSoft / Prolink:
      - No Change         (0): ABCD (Big-Endian, MSW first)
      - Word Swap         (1): CDAB (LSW first)
      - Word and Byte Swap(2): DCBA (Little-Endian completo)
      - Byte Swap         (3): BADC (Swap de bytes dentro de cada palabra de 16-bit)

    Para registros de 16-bit (num_regs=1):
      - No Change / Word Swap:          MSB primero (A B)
      - Byte Swap / Word and Byte Swap: LSB primero (B A)
    """
    import struct as _struct

    if not registers:
        return None

    try:
        if num_regs == 1 or len(registers) == 1:
            raw = registers[0] & 0xFFFF
            if swap_code in ('Byte Swap', 'Word and Byte Swap'):
                raw = ((raw & 0xFF) << 8) | ((raw >> 8) & 0xFF)
            return _struct.unpack('>h', _struct.pack('>H', raw))[0]

        # 2 registros = 32 bits
        r0 = registers[0] & 0xFFFF
        r1 = registers[1] & 0xFFFF
        A = (r0 >> 8) & 0xFF; B = r0 & 0xFF
        C = (r1 >> 8) & 0xFF; D = r1 & 0xFF

        if swap_code == 'No Change':
            raw_bytes = bytes([A, B, C, D])
        elif swap_code == 'Word Swap':
            raw_bytes = bytes([C, D, A, B])
        elif swap_code == 'Word and Byte Swap':
            raw_bytes = bytes([D, C, B, A])
        elif swap_code == 'Byte Swap':
            raw_bytes = bytes([B, A, D, C])
        else:
            raw_bytes = bytes([A, B, C, D])

        val = _struct.unpack('>f', raw_bytes)[0]
        # Evitar valores NaN / Inf
        import math as _math
        if _math.isnan(val) or _math.isinf(val):
            return None
        return round(val, 6)
    except Exception as e:
        logger.debug(f"[SwapCode] Error interpretando registros {registers}: {e}")
        return None


@app.route("/api/modbus_rtu/devices/<int:dev_id>/commands", methods=["GET"])
def modbus_rtu_get_commands(dev_id):
    """Lista todos los comandos del dispositivo, con sus variables."""
    try:
        _ensure_modbus_cmd_tables()
        cmds = db_exec(
            "SELECT * FROM modbus_rtu_commands WHERE device_id=%s ORDER BY sort_order, id",
            (dev_id,)
        ) or []
        for cmd in cmds:
            cmd_id = cmd.get("id") or cmd.get("cmd_id")
            vars_rows = db_exec(
                "SELECT * FROM modbus_rtu_variables WHERE command_id=%s ORDER BY var_index",
                (cmd_id,)
            ) or []
            cmd["variables"] = vars_rows
        return jsonify(cmds)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/modbus_rtu/commands", methods=["POST"])
def modbus_rtu_save_command():
    """
    Crea o actualiza un comando Modbus RTU.
    Payload: { id?, device_id, cmd_name, enabled, internal_address, poll_interval,
               reg_count, swap_code, node_address, modbus_function, mb_address,
               num_variables, sort_order }
    """
    d = request.get_json() or {}
    required = ["device_id"]
    if not all(k in d for k in required):
        return jsonify({"error": "Falta device_id"}), 400

    cmd_id      = d.get("id")
    device_id   = int(d["device_id"])
    cmd_name    = str(d.get("cmd_name", ""))[:100]
    enabled     = bool(d.get("enabled", True))
    int_addr    = str(d.get("internal_address", ""))[:100]
    poll_int    = int(d.get("poll_interval", 1))
    reg_count   = max(1, int(d.get("reg_count", 2)))
    swap_code   = str(d.get("swap_code", "No Change"))[:30]
    node_addr   = int(d.get("node_address", 1))
    mb_func     = str(d.get("modbus_function", "FC 3 - Read Holding Registers (4X
);

CREATE TABLE IF NOT EXISTS canvas_layout (

            id         INT AUTO_INCREMENT PRIMARY KEY,
            var_name   VARCHAR(100) NOT NULL,
            var_label  VARCHAR(100) NOT NULL DEFAULT '',
            color      VARCHAR(30)  NOT NULL DEFAULT 'blue',
            pos_x      INT          NOT NULL DEFAULT 20,
            pos_y      INT          NOT NULL DEFAULT 20,
            updated_at DATETIME     DEFAULT NOW() ON UPDATE NOW()
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""", fetch=False)
    except Exception as e:
        logger.warning(f"[CanvasLayout] No se pudo crear tabla: {e}")

try:
    _ensure_canvas_layout_table()
except Exception:
    pass


@app.route("/api/modbus_rtu/variables/list", methods=["GET"])
def canvas_list_modbus_variables():
    """
    Retorna TODAS las variables disponibles para el Monitor de Variables:
      - Modbus RTU: tabla modbus_rtu_variables (var_name, var_label, current_val)
      - DAQ AI:     canales analógicos de la DAQ (var, desc, valor en mA o EU)
      - HART:       canales HART habilitados (v_name, description, pv1.value)
    Cada entrada incluye un campo 'source' = 'modbus' | 'daq' | 'hart'.
    Usado por el Monitor de Variables para poblar el selector automáticamente.
    """
    result = []

    # ── 1. Variables Modbus RTU ───────────────────────────────────────────────
    try:
        _ensure_modbus_cmd_tables()
        rows = db_exec(
            """SELECT v.id, v.var_name, v.var_label, v.current_val
               FROM modbus_rtu_variables v
               WHERE v.var_name IS NOT NULL AND v.var_name != ''
               ORDER BY v.var_name"""
        ) or []
        for r in rows:
            result.append({
                "source":      "modbus",
                "id":          r.get("id"),
                "var_name":    r.get("var_name", ""),
                "var_label":   r.get("var_label", ""),
                "current_val": float(r["current_val"]) if r.get("current_val") is not None else None,
            })
    except Exception as e:
        logger.warning(f"[CanvasLayout] Error listando variables Modbus: {e}")

    # ── 2. Variables DAQ (canales AI) ─────────────────────────────────────────
    try:
        import fase2_entradas as _f2
        snapshot = getattr(_f2.V, "_daq_channel_snapshot", None) or []
        for ch in snapshot:
            var_name = ch.get("var") or f"DAQ_CH{ch.get('ch', '?')}"
            desc     = ch.get("desc") or var_name
            # Valor en mA; si open_wire→ None
            ma_val   = ch.get("ma")
            current_val = float(ma_val) if ma_val is not None else None
            result.append({
                "source":      "daq",
                "id":          None,
                "var_name":    var_name,
                "var_label":   desc,
                "current_val": current_val,
            })
    except Exception as e:
        logger.warning(f"[CanvasLayout] Error listando variables DAQ: {e}")

    # ── 3. Variables HART (canales habilitados) ───────────────────────────────
    try:
        # Leer configuración de canales de la BD para obtener descripción/etiqueta
        hart_cfg_rows = db_exec(
            "SELECT channel_idx, v_name, description, enabled FROM hart_channel_config ORDER BY channel_idx"
        ) or []
        hart_cfg = {int(r["channel_idx"]): r for r in hart_cfg_rows}

        with _HART_CACHE_LOCK:
            for idx, res in sorted(_HART_LATEST_RESULTS.items()):
                cfg     = hart_cfg.get(idx, {})
                enabled = int(cfg.get("enabled", 1))
                if not enabled:
                    continue
                v_name  = cfg.get("v_name") or f"HART_CH{idx}"
                desc    = cfg.get("description") or v_name
                
                # Exponer la corriente de lazo (mA)
                pv_curr = res.get("pv_current")
                if pv_curr is not None:
                    result.append({
                        "source":      "hart",
                        "id":          None,
                        "var_name":    f"{v_name}_mA",
                        "var_label":   f"{desc} (Corriente
);

CREATE TABLE IF NOT EXISTS daq_channel_config (

  `channel_addr`  TINYINT UNSIGNED NOT NULL COMMENT 'Dirección Modbus del canal (0=CH:00...5=CH:05)',
  `v_name`        VARCHAR(64)  NOT NULL        COMMENT 'Nombre de la variable en V (ej: r_Local_2_I_Ch0Data)',
  `description`   VARCHAR(120) NOT NULL        COMMENT 'Descripción del instrumento (ej: LIT-001 Nivel)',
  `scale`         FLOAT        NOT NULL DEFAULT 1000.0 COMMENT 'Divisor Engineering Format (1000=mA, 10=bar...)',
  `eu_min`        FLOAT        NOT NULL DEFAULT 4.0    COMMENT 'Valor EU mínimo (mA vivos min)',
  `eu_max`        FLOAT        NOT NULL DEFAULT 20.0   COMMENT 'Valor EU máximo (mA vivos max)',
  `enabled`       TINYINT(1)   NOT NULL DEFAULT 1      COMMENT '1=canal activo, 0=ignorado',
  `modbus_addr`   TINYINT UNSIGNED NOT NULL DEFAULT 0    COMMENT 'Dirección Modbus física asignada a esta variable V',
  `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`channel_addr`)

);

CREATE TABLE IF NOT EXISTS daq_connection_config (

  `id`         TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Siempre 1 — fila única',
  `port`       VARCHAR(20)  NOT NULL DEFAULT 'COM3',
  `baudrate`   INT UNSIGNED NOT NULL DEFAULT 9600,
  `bytesize`   TINYINT      NOT NULL DEFAULT 8,
  `parity`     CHAR(1)      NOT NULL DEFAULT 'N'   COMMENT 'N=Ninguno E=Par O=Impar',
  `stopbits`   TINYINT      NOT NULL DEFAULT 1,
  `timeout_ms` SMALLINT     NOT NULL DEFAULT 80    COMMENT 'Timeout de respuesta en ms',
  `slave_id`   TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `daq_single_row` CHECK (`id` = 1)

);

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