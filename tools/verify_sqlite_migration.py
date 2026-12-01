# -*- coding: utf-8 -*-
"""
verify_sqlite_migration.py
Verifica db_sqlite.py contra el esquema de produccion (seed), los .sql del proyecto y
TODAS las sentencias SQL de app.py.  Usa una BD temporal: no toca x4.db.

    python tools/verify_sqlite_migration.py
"""
import ast
import datetime
import json
import os
import re
import sys
import tempfile
import threading
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

TMP = tempfile.mkdtemp(prefix="x4_verify_")
os.environ["X4_DB_PATH"] = os.path.join(TMP, "x4.db")
os.environ["X4_BACKUP_DIR"] = os.path.join(TMP, "backups")

import db_sqlite as db  # noqa: E402

FAILS = []


def check(name, cond, extra=""):
    print(("  [OK]   " if cond else "  [FAIL] ") + name + (("  -> " + str(extra)) if extra else ""))
    if not cond:
        FAILS.append(name)


def section(t):
    print("\n== " + t)


# ---------------------------------------------------------------- 1. arranque
section("1. startup() + PRAGMAs")
rep = db.startup(os.path.join(ROOT, "db_seed", "seed_config.json"))
check("journal_mode = wal", str(rep["journal_mode"]).lower() == "wal", rep["journal_mode"])
check("synchronous = FULL (2)", rep["synchronous"] == 2, rep["synchronous"])
check("foreign_keys = ON", rep["foreign_keys"] == 1)
check("x4.db creada", os.path.isfile(db.DB_PATH))

# ---------------------------------------------------------------- 2. tablas/columnas
section("2. Tablas y columnas vs. esquema de produccion (seed_config.json)")
seed = json.load(open(os.path.join(ROOT, "db_seed", "seed_config.json"), encoding="utf-8"))["tables"]
conn = db.get_connection()
cur = conn.cursor(dictionary=True)
cur.execute("SHOW TABLES")
have_tables = {list(r.values())[0] for r in cur.fetchall()}
check("23 tablas del seed presentes", set(seed) <= have_tables, sorted(set(seed) - have_tables))
check("sin tablas inesperadas", have_tables == set(db.TABLES), sorted(have_tables ^ set(db.TABLES)))
print("      tablas (%d): %s" % (len(have_tables), ", ".join(sorted(have_tables))))
cols_by_table = {}
for t in sorted(seed):
    cur.execute("SHOW COLUMNS FROM %s" % t)
    cols = [r["Field"] for r in cur.fetchall()]
    cols_by_table[t] = cols
    missing = [c for c in seed[t]["columns"] if c not in cols]
    extra = [c for c in cols if c not in seed[t]["columns"]]
    check("%-28s %2d cols" % (t, len(cols)) + (("  (+%s)" % ",".join(extra)) if extra else ""), not missing, missing)

# columnas declaradas en los .sql de migracion del proyecto
section("3. Columnas de los .sql del proyecto")
SQL_COLS = {
    "daq_channel_config": ["channel_addr", "v_name", "description", "scale", "eu_min", "eu_max", "enabled",
                           "modbus_addr", "updated_at", "ma_min", "ma_max", "eu_inst_min", "eu_inst_max",
                           "mapped_var", "scl_tag"],                                    # add_daq_config_table/v2
    "daq_connection_config": ["id", "port", "baudrate", "bytesize", "parity", "stopbits", "timeout_ms",
                              "slave_id", "updated_at"],                                # add_daq_connection_config
    "valores_agregados": ["id", "instrumento", "valor_promedio", "n_muestras", "fuente", "timestamp"],
    "hart_channel_config": ["channel_idx", "v_name", "description", "hart_device_index", "hart_device_address",
                            "slave_id", "enabled", "updated_at", "instrument_type"],    # migrate_hart_instrument_type
    "instrument_selection_config": ["id", "b_Control_PID_Gas", "b_PID_POSIC_SW", "b_Sw_Wedge_Gas",
                                    "b_SW_DIL_MEDIDO_CALC", "b_Sw_Wedge_Gas_2", "b_SEL_LAMINAR", "b_SEL_T_baja",
                                    "b_sw_AM_Laminar_Wedge_x", "b_sw_AM_Laminar_Wedge_y", "b_sel_tipo_instrum_dil",
                                    "b_AUTO_GAS_01", "b_SEL_VLV_GAS_01", "b_DESHABILITA_PID", "updated_at"],
    "lecturas_proceso": ["id", "instrumento", "valor", "timestamp", "prueba_id"],
    "configuracion_actual": ["id", "instrumento", "descripcion", "modo", "PV", "CV", "SP", "CV_manual",
                             "SP_manual", "Kp", "Ki", "Kd", "activo", "updated_at"],
    "tabla_configuracion_alarma": ["id", "instrumento", "descripcion", "unidad", "minimo", "maximo", "SP_HH", "SP_H",
                                   "SP_L", "SP_LL", "DB", "RAW_H", "RAW_L", "updated_at", "modo_manual",
                                   "valor_manual"],
    "usuarios": ["id", "username", "password_hash", "rol", "activo"],
    "pvt_balance_config": ["id", "pvt_mode", "temp_yac", "rso", "bo", "api_form_real", "api_form_teo",
                           "api_mez_real", "api_mez_teo", "api_dil_real", "api_dil_teo", "q_dil_real", "q_dil_teo",
                           "q_net_real", "q_net_teo", "q_net_dil_real", "q_net_dil_teo", "q_agua_real",
                           "q_agua_teo", "q_total_real", "q_total_teo", "updated_at"],
}
for t, cols in SQL_COLS.items():
    miss = [c for c in cols if c not in cols_by_table[t]]
    check("%-28s" % t, not miss, miss)

# ---------------------------------------------------------------- 3. app.py
section("4. Las sentencias SQL de app.py compilan en SQLite (EXPLAIN)")
src = open(os.path.join(ROOT, "app.py"), encoding="utf-8").read()


def lit(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.JoinedStr):
        return "".join(str(v.value) if isinstance(v, ast.Constant) else "{" + ast.unparse(v.value) + "}"
                       for v in node.values)
    if isinstance(node, ast.BinOp):
        a, b = lit(node.left), lit(node.right)
        return (a or "") + (b or "")
    return None


stmts = []
for n in ast.walk(ast.parse(src)):
    if isinstance(n, ast.Call) and ast.unparse(n.func) == "db_exec" and n.args:
        s = lit(n.args[0])
        if s:
            stmts.append((n.lineno, s))
stmts.sort()
bad = []
warn = []          # bugs PREEXISTENTES de app.py (fallan igual en MySQL); se corrigen en el Paso 3
checked = 0
raw = conn._raw
for ln, s in stmts:
    s = re.sub(r"VALUES \{placeholders\}", "VALUES (%s,%s,%s)", s)
    s = re.sub(r"ADD COLUMN IF NOT EXISTS \{col\} \{col_type\}", "ADD COLUMN IF NOT EXISTS b_DESHABILITA_PID BOOLEAN", s)
    s = re.sub(r"SET \{set_clause\}", "SET pvt_mode = %s", s)
    s = re.sub(r"\{[^}]*\}", "%s", s)
    first = s.strip().split(None, 1)[0].upper()
    if first in ("SHOW", "ALTER", "CREATE"):
        c2 = conn.cursor(dictionary=True)
        try:
            c2.execute(s)           # el wrapper emula / omite / traduce
            if first in ("SHOW",):
                c2.fetchall()
            checked += 1
        except Exception as e:
            if "duplicate column" in str(e):      # app.py lo protege con SHOW COLUMNS; MySQL falla igual
                checked += 1
            else:
                bad.append((ln, s[:70], e))
        continue
    t = db._translate_dml(s)
    t = t.replace(db._LASTID_TOKEN, "0")
    nparams = t.count("?")
    try:
        raw.execute("EXPLAIN " + t, (None,) * nparams)
        checked += 1
    except Exception as e:
        if "no such column: id" in str(e) and re.search(r"SELECT id FROM (hart_channel_config|daq_channel_config)", t):
            warn.append((ln, t[:80], e))
            checked += 1
        else:
            bad.append((ln, t[:90], e))
for b in bad:
    print("      linea %s: %s -> %s" % b)
for w in warn:
    print("      [AVISO preexistente] linea %s: %s -> %s  (tambien falla en MySQL)" % w)
check("%d/%d sentencias OK (%d avisos preexistentes)" % (checked, len(stmts), len(warn)), not bad)

# ---------------------------------------------------------------- 4. comportamiento
section("5. Comportamiento del wrapper (compatibilidad con mysql.connector)")
cur = conn.cursor(dictionary=True)
cur.execute("SELECT * FROM tabla_configuracion_alarma ORDER BY instrumento")
rows = cur.fetchall()
check("filas son dict estandar", rows and type(rows[0]) is dict)
check("12 alarmas por defecto", len(rows) == 12, len(rows))
check("claves con mayuscula original (SP_HH, DB)", "SP_HH" in rows[0] and "DB" in rows[0])
json.dumps(rows, default=db.json_default)
check("jsonify-able (json.dumps ok)", True)

cur.execute("SELECT * FROM tabla_configuracion_alarma WHERE instrumento=%s", ("fi-03",))
check("comparacion insensible a mayusculas (como MySQL)", len(cur.fetchall()) == 1)

cur.execute("SELECT updated_at FROM configuracion_actual LIMIT 1")
r = cur.fetchone()
check("TIMESTAMP -> datetime", isinstance(r["updated_at"], datetime.datetime), type(r["updated_at"]))
diff = abs((datetime.datetime.now() - r["updated_at"]).total_seconds())
check("fecha por defecto en HORA LOCAL (no UTC)", diff < 300, "%.0fs" % diff)

ci = conn.cursor()
ci.execute("INSERT INTO historico_alarmas (instrumento, descripcion, unidad, valor, nivel, sp_activo) VALUES (%s,%s,%s,%s,%s,%s)",
           ("PI-01", "t", "PSIG", 1.5, "HH", 95))
conn.commit()
check("lastrowid de INSERT", ci.lastrowid >= 1, ci.lastrowid)
cu = conn.cursor()
cu.execute("UPDATE historico_alarmas SET nivel=%s WHERE id=%s", ("H", ci.lastrowid))
conn.commit()
check("rowcount de UPDATE = 1", cu.rowcount == 1, cu.rowcount)
check("lastrowid de UPDATE = 0 (como MySQL)", cu.lastrowid == 0)

# ON DUPLICATE KEY UPDATE
cur.execute("INSERT INTO propiedades_config (parametro, valor) VALUES (%s, %s) ON DUPLICATE KEY UPDATE valor=%s", ("r_test", 1.0, 1.0))
cur.execute("INSERT INTO propiedades_config (parametro, valor) VALUES (%s, %s) ON DUPLICATE KEY UPDATE valor=%s", ("r_test", 2.0, 2.0))
conn.commit()
cur.execute("SELECT valor FROM propiedades_config WHERE parametro='r_test'")
check("ON DUPLICATE KEY UPDATE (upsert)", cur.fetchone()["valor"] == 2.0)
cur.execute("SELECT COUNT(*) AS n FROM propiedades_config WHERE parametro='r_test'")
check("  sin filas duplicadas", cur.fetchone()["n"] == 1)

# upsert DAQ real de app.py (con NOW() y 14 columnas)
cur.execute("""INSERT INTO daq_channel_config (channel_addr, v_name, description, scale, eu_min, eu_max, enabled, modbus_addr,
   ma_min, ma_max, eu_inst_min, eu_inst_max, mapped_var, scl_tag) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
   ON DUPLICATE KEY UPDATE v_name=%s, description=%s, scale=%s, eu_min=%s, eu_max=%s, enabled=%s, modbus_addr=%s,
   ma_min=%s, ma_max=%s, eu_inst_min=%s, eu_inst_max=%s, mapped_var=%s, scl_tag=%s, updated_at=NOW()""",
            (0, "v", "d", 1000, 4, 20, 1, 0, 4, 20, 0, 250, "r_LIT_001", "LIT") + ("v2", "d2", 1000, 4, 20, 1, 0, 4, 20, 0, 300, "r_LIT_001", "LIT"))
conn.commit()
cur.execute("SELECT v_name, eu_inst_max, mapped_var FROM daq_channel_config WHERE channel_addr=0")
r = cur.fetchone()
check("upsert DAQ (14 cols + NOW())", r["v_name"] == "v2" and r["eu_inst_max"] == 300, r)

# INSERT IGNORE
cur.execute("INSERT IGNORE INTO daq_ao_config (channel_addr, v_name, description, scale_min, scale_max, enabled, modbus_addr) VALUES (0,'x','x',1,2,1,99)")
conn.commit()
cur.execute("SELECT modbus_addr FROM daq_ao_config WHERE channel_addr=0")
check("INSERT IGNORE no pisa la fila existente", cur.fetchone()["modbus_addr"] == 32)

# LAST_INSERT_ID + dispositivos
cur.execute("INSERT INTO modbus_rtu_devices (name, port, baudrate, slave_id, parity, stopbits, enabled) VALUES (%s,%s,%s,%s,%s,%s,%s)",
            ("Disp", "COM1", 9600, 6, "N", 1, True))
conn.commit()
cur.execute("SELECT LAST_INSERT_ID() AS id")
lid = cur.fetchone()["id"]
cur.execute("SELECT name FROM modbus_rtu_devices WHERE id=%s", (lid,))
check("SELECT LAST_INSERT_ID()", cur.fetchone()["name"] == "Disp", lid)

# SHOW COLUMNS ... LIKE / ALTER ... IF NOT EXISTS / CREATE ... IF NOT EXISTS (DDL MySQL)
cur.execute("SHOW COLUMNS FROM lecturas_proceso LIKE 'prueba_id'")
check("SHOW COLUMNS ... LIKE", len(cur.fetchall()) == 1)
cur.execute("SHOW COLUMNS FROM lecturas_proceso LIKE 'no_existe'")
check("SHOW COLUMNS ... LIKE (inexistente)", cur.fetchall() == [])
cur.execute("ALTER TABLE instrument_selection_config ADD COLUMN IF NOT EXISTS b_DESHABILITA_PID BOOLEAN DEFAULT FALSE")
cur.execute("ALTER TABLE instrument_selection_config ADD COLUMN IF NOT EXISTS b_nuevo BOOLEAN DEFAULT FALSE")
cur.execute("SHOW COLUMNS FROM instrument_selection_config LIKE 'b_nuevo'")
check("ALTER ADD COLUMN IF NOT EXISTS (nueva)", len(cur.fetchall()) == 1)
cur.execute("ALTER TABLE modbus_rtu_devices ADD COLUMN parity2 VARCHAR(2) NOT NULL DEFAULT 'N' AFTER slave_id")
cur.execute("SHOW COLUMNS FROM modbus_rtu_devices LIKE 'parity2'")
check("ALTER ADD COLUMN ... AFTER", len(cur.fetchall()) == 1)
try:
    cur.execute("ALTER TABLE modbus_rtu_devices ADD COLUMN parity2 VARCHAR(2)")
    check("ADD COLUMN duplicada lanza error (como MySQL)", False)
except Exception:
    check("ADD COLUMN duplicada lanza error (como MySQL)", True)
cur.execute("CREATE TABLE IF NOT EXISTS modbus_rtu_devices (id INT AUTO_INCREMENT PRIMARY KEY) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4")
cur.execute("""CREATE TABLE IF NOT EXISTS t_mysql (
    id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(20) NOT NULL DEFAULT 'x', estado ENUM('a','b') DEFAULT 'a',
    n TINYINT UNSIGNED NOT NULL DEFAULT 1, updated_at DATETIME DEFAULT NOW() ON UPDATE NOW(),
    INDEX idx_n (n)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""")
cur.execute("INSERT INTO t_mysql (nombre) VALUES ('k')")
conn.commit()
cur.execute("SELECT * FROM t_mysql")
check("CREATE TABLE de MySQL traducido (AUTO_INCREMENT/ENUM/ON UPDATE/INDEX)", cur.fetchone()["id"] == 1)

# updated_at automatico (trigger ON UPDATE CURRENT_TIMESTAMP)
cur.execute("UPDATE configuracion_actual SET updated_at='2000-01-01 00:00:00' WHERE instrumento='PIC-01'")
cur.execute("UPDATE configuracion_actual SET SP=%s WHERE instrumento=%s", (77.0, "PIC-01"))
conn.commit()
cur.execute("SELECT updated_at FROM configuracion_actual WHERE instrumento='PIC-01'")
check("updated_at se refresca solo (ON UPDATE CURRENT_TIMESTAMP)", cur.fetchone()["updated_at"].year >= 2026)

# filtros de fecha
cur.execute("DELETE FROM lecturas_proceso")
now = datetime.datetime.now().replace(microsecond=0)
cur.execute("INSERT INTO lecturas_proceso (instrumento, valor, timestamp) VALUES (%s,%s,%s)", ("PI-01", 1.0, now))
cur.execute("INSERT INTO lecturas_proceso (instrumento, valor) VALUES (%s,%s)", ("PI-01", 2.0))
conn.commit()
d0 = (now - datetime.timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M")      # <input type=datetime-local>
d1 = (now + datetime.timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M")
cur.execute("SELECT * FROM lecturas_proceso WHERE timestamp BETWEEN %s AND %s ORDER BY timestamp ASC LIMIT 15000", (d0, d1))
check("BETWEEN con fecha ISO 'YYYY-MM-DDTHH:MM' (datetime-local)", len(cur.fetchall()) == 2)
cur.execute("SELECT * FROM lecturas_proceso WHERE timestamp BETWEEN %s AND %s", (now - datetime.timedelta(hours=1), now + datetime.timedelta(hours=1)))
check("BETWEEN con objetos datetime", len(cur.fetchall()) == 2)
cur.execute("SELECT instrumento, valor FROM lecturas_proceso WHERE prueba_id = %s AND timestamp = (SELECT MAX(timestamp) FROM lecturas_proceso WHERE prueba_id = %s)", (1, 1))
check("subconsulta MAX(timestamp)", cur.fetchall() == [])
cur.execute("SELECT * FROM lecturas_proceso LIMIT 1")
ts = cur.fetchone()["timestamp"]
check("timestamp serializable como 'YYYY-MM-DD HH:MM:SS'",
      json.loads(json.dumps({"t": ts}, default=db.json_default))["t"] == ts.strftime("%Y-%m-%d %H:%M:%S"))
cur.execute("SELECT * FROM lecturas_proceso WHERE timestamp > DATE_SUB(NOW(), INTERVAL 5 MINUTE)")
check("DATE_SUB(NOW(), INTERVAL n MINUTE)", len(cur.fetchall()) == 2)

# INSERT multi-fila de lecturas (como app.py linea ~1196)
vals = []
for i in range(40):
    vals += ["T%02d" % i, float(i), None]
ph = ", ".join(["(%s, %s, %s)"] * 40)
cur.execute("INSERT INTO lecturas_proceso (instrumento, valor, prueba_id) VALUES " + ph, tuple(vals))
conn.commit()
check("INSERT multi-fila (40 instrumentos)", cur.rowcount == 40, cur.rowcount)

# pool: close() devuelve la conexion
conn.close()
c_a = db.get_connection(); raw_a = c_a._raw; c_a.close()
c_b = db.get_connection()
check("close() devuelve la conexion al pool (reuso)", c_b._raw is raw_a)
check("ping(reconnect=True)", c_b.ping(reconnect=True, attempts=1, delay=0) is None)
c_b.close()
# rollback automatico de lo no confirmado (paridad MySQL)
c = db.get_connection(); cc = c.cursor(); cc.execute("INSERT INTO canvas_layout (var_name) VALUES ('zzz')"); c.close()
c = db.get_connection(); cc = c.cursor(dictionary=True); cc.execute("SELECT COUNT(*) AS n FROM canvas_layout WHERE var_name='zzz'")
check("lo no confirmado se descarta al cerrar", cc.fetchone()["n"] == 0); c.close()

# ---------------------------------------------------------------- 5. concurrencia
section("6. Concurrencia (8 hilos escribiendo + 4 leyendo)")
errors = []


def writer(k):
    try:
        for i in range(150):
            c = db.get_connection(); q = c.cursor()
            q.execute("INSERT INTO valores_agregados (instrumento, valor_promedio, n_muestras, fuente) VALUES (%s,%s,%s,%s)",
                      ("W%d" % k, float(i), 5, "modbus"))
            c.commit(); c.close()
    except Exception as e:
        errors.append(repr(e))


def reader():
    try:
        for i in range(150):
            c = db.get_connection(); q = c.cursor(dictionary=True)
            q.execute("SELECT * FROM valores_agregados ORDER BY timestamp DESC LIMIT 20"); q.fetchall(); c.close()
    except Exception as e:
        errors.append(repr(e))


t0 = time.time()
ths = [threading.Thread(target=writer, args=(k,)) for k in range(8)] + [threading.Thread(target=reader) for _ in range(4)]
[t.start() for t in ths]; [t.join() for t in ths]
c = db.get_connection(); q = c.cursor(dictionary=True); q.execute("SELECT COUNT(*) AS n FROM valores_agregados WHERE instrumento LIKE 'W%'"); n = q.fetchone()["n"]; c.close()
check("1200 inserts concurrentes sin 'database is locked'", not errors and n == 1200, "%s filas, %.1fs, errores=%s" % (n, time.time() - t0, errors[:2]))

# ---------------------------------------------------------------- 6. backup / recuperacion
section("7. backup_db(): integrity_check + backup() + rotacion (5) + recuperacion")
db.shutdown()
made = []
for i in range(7):
    p = db.backup_db()
    made.append(p)
    time.sleep(1.05)
check("respaldos creados", all(made))
files = db._list_backups()
check("se conservan solo los ultimos 5", len(files) == 5, len(files))
ok, d = db.integrity_check(files[-1])
check("respaldo pasa integrity_check", ok, d)

# corromper x4.db y arrancar: debe restaurar
db.reset_pool()
with open(db.DB_PATH, "r+b") as f:
    f.seek(0); f.write(b"ESTO NO ES SQLITE " * 200)
for sfx in ("-wal", "-shm"):
    if os.path.exists(db.DB_PATH + sfx):
        os.remove(db.DB_PATH + sfx)
ok_c, _ = db.integrity_check()
check("x4.db corrupta detectada", not ok_c)
rep2 = db.startup()
ok_r, _ = db.integrity_check()
check("x4.db restaurada desde el ultimo respaldo", ok_r)
check("copia corrupta en cuarentena", len(os.listdir(os.path.join(db.BACKUP_DIR, "corrupt"))) >= 1)
c = db.get_connection(); q = c.cursor(dictionary=True); q.execute("SELECT COUNT(*) AS n FROM tabla_configuracion_alarma"); n_al = q.fetchone()["n"]; c.close()
check("datos intactos tras la restauracion", n_al == 12, n_al)
db.shutdown()

print("\n" + ("=" * 60))
print("RESULTADO: %s  (%d fallos)" % ("TODO OK" if not FAILS else "HAY FALLOS", len(FAILS)))
for f in FAILS:
    print("  - " + f)
sys.exit(1 if FAILS else 0)
