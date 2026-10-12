# -*- coding: utf-8 -*-
"""
db_bootstrap.py  --  X4 VOX / MFM ORINOCO
=========================================
Resiliencia de la base de datos para un equipo industrial en campo
(cortes de energia repentinos, BD perdida/vacia/reinstalada).

QUE RESUELVE
------------
1. **La configuracion (tags, rangos, alarmas, canales HART/DAQ/Modbus, PID,
   propiedades, calibracion, usuarios...) no vive SOLO en MySQL.**
   Cada vez que cambia, se guarda una "instantanea" (snapshot) en archivos JSON
   con checksum, escritos de forma ATOMICA (tmp + fsync + os.replace), de modo
   que un corte de luz nunca deja un archivo a medias.

2. **Si la BD esta vacia, no existe o le faltan tablas/tags**, al arrancar se
   recrea el esquema (DDL exacto tomado de la BD en produccion) y se restauran
   los datos desde (a) el snapshot mas reciente valido, o (b) el seed
   distribuible `db_seed/seed_config.json`.  El operador NO tiene que volver a
   configurar nada: solo se sobrescriben los valores vivos que van llegando.

3. **Mantenimiento automatico**: purga por lotes de series de tiempo antiguas,
   dump logico diario (mysqldump comprimido) con rotacion, copia opcional a un
   segundo disco (`X4_BACKUP_MIRROR`).

REGLAS DE RESTAURACION (para no pisar el trabajo del operador)
--------------------------------------------------------------
* Tabla inexistente           -> se crea con su DDL.
* Tabla "catalogo" (MERGE)    -> se insertan SOLO las filas que faltan
                                 (INSERT IGNORE); nunca se sobrescribe lo existente.
* Resto de tablas de config   -> se rellenan unicamente si estan VACIAS, usando la
                                 primera fuente que contenga esa tabla con datos.
* Series de tiempo            -> solo estructura (nunca se restauran datos aqui).

USO COMO LIBRERIA (app.py)
--------------------------
    import db_bootstrap
    db_bootstrap.ensure_ready(DB_CONFIG, RUNTIME_DIR, seed_path)
    db_bootstrap.ResilienceWorker(DB_CONFIG, RUNTIME_DIR, ...).start()

USO COMO HERRAMIENTA (CLI)
--------------------------
    python db_bootstrap.py status        # fuentes de restauracion disponibles
    python db_bootstrap.py snapshot      # fuerza un snapshot ahora
    python db_bootstrap.py export-seed   # regenera db_seed/seed_config.json desde la BD viva
    python db_bootstrap.py restore       # equivalente a lo que hace el arranque
    python db_bootstrap.py selftest      # prueba restaurar en una BD temporal (no toca x4)
"""
from __future__ import annotations

import base64
import datetime as _dt
import decimal
import glob
import gzip
import hashlib
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time

import mysql.connector

log = logging.getLogger("orinoco.dbboot")

FORMAT_VERSION = 1

# --------------------------------------------------------------------------
# Politica de datos
# --------------------------------------------------------------------------
# Series de tiempo: SOLO estructura en snapshots/seed (los datos van al dump diario).
TIMESERIES_TABLES = {"lecturas_proceso", "valores_agregados"}

# Tablas cuyo DDL va al seed pero SIN datos (historicos / estado transitorio / sensibles).
SEED_NODATA_TABLES = {
    "usuarios", "historico_alarmas", "historico_pruebas",
    "prueba_configuracion", "prueba_pozo",
}

# Tablas "catalogo" con clave natural fija: se completan las filas FALTANTES
# (por PK/UNIQUE) aunque la tabla no este vacia.  Ej.: una tag nueva de alarma.
MERGE_TABLES = {
    "tabla_configuracion_alarma",   # UNIQUE instrumento  (rangos y alarmas por tag)
    "hart_channel_config",          # PK channel_idx      (15 slots HART)
    "configuracion_actual",         # UNIQUE instrumento  (lazos PID)
    "propiedades_config",           # PK parametro
    "daq_channel_config",           # canales AI de la DAQ
    "daq_ao_config",                # canales AO de la DAQ
    "daq_connection_config",        # id=1
    "instrument_selection_config",  # id=1
    "pvt_balance_config",           # id=1
    "pvt_config",
    "calibracion_config",
}

# Si alguna de estas tablas baja de >0 filas a 0 filas, se considera BD perdida:
# NO se sobrescribe el snapshot bueno y se intenta restaurar.
CRITICAL_TABLES = (
    "tabla_configuracion_alarma", "hart_channel_config",
    "daq_channel_config", "configuracion_actual",
)

# Columnas que cambian solas (lecturas vivas): no cuentan como "cambio de config".
VOLATILE_COLUMNS = {
    "*": {"updated_at"},
    "modbus_rtu_variables": {"current_val"},
    "configuracion_actual": {"PV", "CV"},
}

ROLLING_MAX_ROWS = 20000      # tablas mas grandes -> solo DDL en snapshots rolling
SEED_MAX_ROWS = 200000
SNAPSHOT_KEEP = 30            # snapshots rotativos conservados
DUMP_KEEP = 7                 # dumps diarios conservados

_IS_WIN = os.name == "nt"
_CREATE_NO_WINDOW = 0x08000000 if _IS_WIN else 0


# --------------------------------------------------------------------------
# Utilidades: escritura atomica y (de)serializacion de valores SQL
# --------------------------------------------------------------------------
def atomic_write(path: str, data: bytes) -> None:
    """Escribe `path` de forma atomica y durable (sobrevive a un corte de luz)."""
    folder = os.path.dirname(os.path.abspath(path))
    os.makedirs(folder, exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)          # atomico en NTFS/ext4


def _enc(v):
    if v is None or isinstance(v, (bool, int, str, float)):
        return v
    if isinstance(v, decimal.Decimal):
        return {"$": "dec", "v": str(v)}
    if isinstance(v, _dt.datetime):
        return {"$": "dt", "v": v.isoformat(sep=" ")}
    if isinstance(v, _dt.date):
        return {"$": "d", "v": v.isoformat()}
    if isinstance(v, _dt.timedelta):
        total = int(v.total_seconds())
        sign = "-" if total < 0 else ""
        total = abs(total)
        return {"$": "td", "v": "%s%d:%02d:%02d" % (sign, total // 3600, (total % 3600) // 60, total % 60)}
    if isinstance(v, (bytes, bytearray)):
        return {"$": "b64", "v": base64.b64encode(bytes(v)).decode("ascii")}
    if isinstance(v, (set, frozenset)):
        return {"$": "set", "v": ",".join(sorted(v))}
    return str(v)


def _dec(v):
    if isinstance(v, dict) and "$" in v:
        kind = v["$"]
        if kind == "dec":
            return decimal.Decimal(v["v"])
        if kind == "b64":
            return base64.b64decode(v["v"])
        return v["v"]              # dt / d / td / set  -> cadena aceptada por MySQL
    return v


_AI_RE = re.compile(r"\sAUTO_INCREMENT=\d+", re.IGNORECASE)


def _volatile_idx(table: str, columns: list) -> set:
    vol = set(VOLATILE_COLUMNS.get("*", ())) | set(VOLATILE_COLUMNS.get(table, ()))
    return {i for i, c in enumerate(columns) if c in vol}


def _checksum(tables: dict) -> str:
    raw = json.dumps(tables, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _content_hash(tables: dict) -> str:
    """Hash de la configuracion IGNORANDO columnas volatiles y el contador AUTO_INCREMENT."""
    h = hashlib.sha256()
    for name in sorted(tables):
        t = tables[name]
        h.update(name.encode("utf-8"))
        h.update(_AI_RE.sub("", t.get("ddl", "")).encode("utf-8"))
        idx = _volatile_idx(name, t.get("columns", []))
        for row in t.get("rows", []):
            row = [None if i in idx else x for i, x in enumerate(row)]
            h.update(json.dumps(row, sort_keys=True, default=str).encode("utf-8"))
    return h.hexdigest()


def _connect(db_config: dict, database: bool = True, timeout: int = 10):
    cfg = dict(db_config)
    cfg.setdefault("connection_timeout", timeout)
    if not database:
        cfg.pop("database", None)
    return mysql.connector.connect(**cfg)


# --------------------------------------------------------------------------
# Exportar / guardar / cargar snapshots
# --------------------------------------------------------------------------
def export_snapshot(db_config: dict, *, nodata=(), max_rows: int = ROLLING_MAX_ROWS) -> dict:
    """Lee esquema + datos de configuracion con una vista consistente (1 sola transaccion)."""
    conn = _connect(db_config)
    try:
        cur = conn.cursor()
        cur.execute("START TRANSACTION WITH CONSISTENT SNAPSHOT")
        cur.execute("SELECT VERSION()")
        server = cur.fetchone()[0]
        cur.execute("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
        names = sorted(r[0] for r in cur.fetchall())
        tables = {}
        for name in names:
            cur.execute("SHOW CREATE TABLE `%s`" % name)
            ddl = cur.fetchone()[1]
            entry = {"ddl": ddl, "columns": [], "rows": [], "data_included": False, "rowcount": None}
            if name in TIMESERIES_TABLES or name in nodata:
                cur.execute("SELECT * FROM `%s` LIMIT 0" % name)
                cur.fetchall()
                entry["columns"] = [d[0] for d in cur.description]
            else:
                cur.execute("SELECT * FROM `%s` LIMIT %d" % (name, max_rows + 1))
                rows = cur.fetchall()
                entry["columns"] = [d[0] for d in cur.description]
                if len(rows) <= max_rows:
                    entry["rows"] = [[_enc(v) for v in r] for r in rows]
                    entry["data_included"] = True
                    entry["rowcount"] = len(rows)
                else:
                    entry["truncated"] = True
            tables[name] = entry
        conn.rollback()
    finally:
        try:
            conn.close()
        except Exception:
            pass
    return {
        "format": FORMAT_VERSION,
        "created": _dt.datetime.now().isoformat(timespec="seconds"),
        "database": db_config.get("database"),
        "server": server,
        "tables": tables,
        "content_hash": _content_hash(tables),
        "checksum": _checksum(tables),
    }


def read_snapshot(path: str, verify: bool = True):
    """Carga un snapshot; devuelve None si esta corrupto/ilegible/checksum invalido."""
    try:
        with open(path, "rb") as f:
            snap = json.loads(f.read().decode("utf-8"))
        if snap.get("format") != FORMAT_VERSION or "tables" not in snap:
            return None
        if verify and snap.get("checksum") and snap["checksum"] != _checksum(snap["tables"]):
            log.warning("Snapshot con checksum invalido (descartado): %s", path)
            return None
        return snap
    except Exception as e:
        log.warning("Snapshot ilegible (descartado): %s (%s)", path, e)
        return None


def snapshot_dir(runtime_dir: str) -> str:
    return os.path.join(runtime_dir, "x4_config_snapshots")


def backup_dir(runtime_dir: str) -> str:
    return os.path.join(runtime_dir, "x4_backups")


def _mirror_dir():
    m = os.environ.get("X4_BACKUP_MIRROR", "").strip()
    return m or None


def _copy_to_mirror(path: str, sub: str) -> None:
    m = _mirror_dir()
    if not m:
        return
    try:
        dst = os.path.join(m, sub)
        os.makedirs(dst, exist_ok=True)
        shutil.copy2(path, os.path.join(dst, os.path.basename(path)))
    except Exception as e:
        log.warning("No se pudo copiar a la ubicacion espejo %s: %s", m, e)


def write_snapshot(snap: dict, runtime_dir: str, keep: int = SNAPSHOT_KEEP) -> str:
    folder = snapshot_dir(runtime_dir)
    name = "snap_%s.json" % _dt.datetime.now().strftime("%Y%m%d_%H%M%S")
    path = os.path.join(folder, name)
    atomic_write(path, json.dumps(snap, separators=(",", ":")).encode("utf-8"))
    files = sorted(glob.glob(os.path.join(folder, "snap_*.json")))
    for old in files[:-keep]:
        try:
            os.remove(old)
        except OSError:
            pass
    _copy_to_mirror(path, "x4_config_snapshots")
    return path


def _snapshot_files(runtime_dir: str) -> list:
    files = glob.glob(os.path.join(snapshot_dir(runtime_dir), "snap_*.json"))
    m = _mirror_dir()
    if m:
        files += glob.glob(os.path.join(m, "x4_config_snapshots", "snap_*.json"))
    return sorted(files, key=os.path.basename, reverse=True)      # mas reciente primero


def load_sources(runtime_dir: str, seed_path=None, max_snapshots: int = 3) -> list:
    """Fuentes de restauracion en orden de prioridad: snapshots recientes validos, luego seed."""
    sources = []
    for p in _snapshot_files(runtime_dir):
        s = read_snapshot(p)
        if s:
            sources.append((os.path.basename(p), s))
            if len(sources) >= max_snapshots:
                break
    if seed_path and os.path.isfile(seed_path):
        seed = read_snapshot(seed_path, verify=False)
        if seed:
            sources.append(("seed", seed))
        else:
            log.error("El seed no se pudo leer: %s", seed_path)
    return sources


# --------------------------------------------------------------------------
# Servidor / restauracion
# --------------------------------------------------------------------------
def wait_for_server(db_config: dict, wait_seconds: float = 45, interval: float = 2.0) -> bool:
    """Espera a que el servidor MySQL acepte conexiones (arranque de Windows: el servicio puede tardar)."""
    deadline = time.monotonic() + max(0.0, wait_seconds)
    first = True
    while True:
        try:
            c = _connect(db_config, database=False, timeout=5)
            c.close()
            return True
        except Exception as e:
            if first:
                log.warning("Esperando al servidor MySQL (%s)...", str(e)[:120])
                first = False
            if time.monotonic() >= deadline:
                return False
            time.sleep(interval)


def _insert_ignore(cur, table: str, columns: list, rows: list) -> int:
    if not rows or not columns:
        return 0
    cols = ",".join("`%s`" % c for c in columns)
    ph = ",".join(["%s"] * len(columns))
    sql = "INSERT IGNORE INTO `%s` (%s) VALUES (%s)" % (table, cols, ph)
    done = 0
    for i in range(0, len(rows), 500):
        chunk = [tuple(_dec(v) for v in r) for r in rows[i:i + 500]]
        cur.executemany(sql, chunk)
        done += cur.rowcount if cur.rowcount and cur.rowcount > 0 else 0
    return done


def restore_missing(db_config: dict, sources: list, users_seed_sql=None) -> dict:
    """Crea tablas faltantes y repone datos de configuracion segun las reglas del modulo."""
    report = {"created_tables": [], "filled_tables": {}, "merged_rows": {}, "source": None}
    if not sources:
        return report
    conn = _connect(db_config)
    try:
        cur = conn.cursor()
        cur.execute("SET FOREIGN_KEY_CHECKS=0")
        cur.execute("SET SESSION sql_mode='NO_AUTO_VALUE_ON_ZERO'")
        cur.execute("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
        existing = {r[0] for r in cur.fetchall()}

        names = []
        for _, s in sources:
            for t in s["tables"]:
                if t not in names:
                    names.append(t)

        for t in names:
            ddl_src = next(s for _, s in sources if t in s["tables"])
            if t not in existing:
                ddl = re.sub(r"^\s*CREATE\s+TABLE", "CREATE TABLE IF NOT EXISTS",
                             ddl_src["tables"][t]["ddl"], count=1, flags=re.IGNORECASE)
                cur.execute(ddl)
                conn.commit()
                existing.add(t)
                report["created_tables"].append(t)
                log.warning("Tabla recreada desde snapshot/seed: %s", t)
            if t in TIMESERIES_TABLES:
                continue

            cur.execute("SELECT COUNT(*) FROM `%s`" % t)
            n = cur.fetchone()[0]

            if t in MERGE_TABLES:
                added = 0
                for label, s in sources:
                    e = s["tables"].get(t)
                    if e and e.get("data_included") and e["rows"]:
                        added += _insert_ignore(cur, t, e["columns"], e["rows"])
                conn.commit()
                if added:
                    report["merged_rows"][t] = added
                    log.warning("Tags/filas faltantes repuestas en %s: %d", t, added)
            elif n == 0:
                # Primera fuente que CONTENGA la tabla con datos incluidos
                for label, s in sources:
                    e = s["tables"].get(t)
                    if e and e.get("data_included"):
                        added = _insert_ignore(cur, t, e["columns"], e["rows"])
                        conn.commit()
                        if added:
                            report["filled_tables"][t] = added
                            report["source"] = report["source"] or label
                            log.warning("Tabla vacia '%s' restaurada (%d filas) desde %s", t, added, label)
                        break

        # Usuarios: si siguen vacios, sembrar los predeterminados del instalador
        if "usuarios" in existing:
            cur.execute("SELECT COUNT(*) FROM `usuarios`")
            if cur.fetchone()[0] == 0 and users_seed_sql and os.path.isfile(users_seed_sql):
                with open(users_seed_sql, "r", encoding="utf-8", errors="replace") as f:
                    for line in f:
                        if line.lstrip().upper().startswith("INSERT"):
                            cur.execute(line.strip())
                conn.commit()
                report["filled_tables"]["usuarios"] = "predeterminados"
                log.warning("Tabla 'usuarios' vacia: se sembraron los usuarios predeterminados")
        cur.execute("SET FOREIGN_KEY_CHECKS=1")
    finally:
        try:
            conn.close()
        except Exception:
            pass
    if report["created_tables"] or report["filled_tables"] or report["merged_rows"]:
        report["source"] = report["source"] or sources[0][0]
    return report


def ensure_ready(db_config: dict, runtime_dir: str, seed_path=None, wait_seconds: float = 45,
                 users_seed_sql=None) -> dict:
    """Garantiza que la BD existe y tiene esquema + configuracion. Seguro de llamar siempre."""
    result = {"server": False, "restored": False, "report": {}}
    if not wait_for_server(db_config, wait_seconds):
        log.error("MySQL no responde: la app arranca en modo degradado y reintentara en segundo plano.")
        return result
    result["server"] = True
    dbname = db_config.get("database")
    try:
        c = _connect(db_config, database=False)
        cur = c.cursor()
        cur.execute("CREATE DATABASE IF NOT EXISTS `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci" % dbname)
        c.commit()
        c.close()
        sources = load_sources(runtime_dir, seed_path)
        if not sources:
            log.warning("Sin snapshots ni seed: no hay de donde restaurar la configuracion.")
            return result
        rep = restore_missing(db_config, sources, users_seed_sql)
        result["report"] = rep
        result["restored"] = bool(rep["created_tables"] or rep["filled_tables"] or rep["merged_rows"])
        if result["restored"]:
            log.warning("BD restaurada desde '%s': tablas creadas=%s rellenadas=%s repuestas=%s",
                        rep["source"], rep["created_tables"], rep["filled_tables"], rep["merged_rows"])
        else:
            log.info("BD verificada: esquema y configuracion completos (fuentes: %s)",
                     ", ".join(l for l, _ in sources))
    except Exception as e:
        log.error("Error verificando/restaurando la BD: %s", e)
    return result


# --------------------------------------------------------------------------
# Mantenimiento: purga y dump diario
# --------------------------------------------------------------------------
_PURGE_TARGETS = {"lecturas_proceso": "timestamp", "valores_agregados": "timestamp"}


def purge_timeseries(db_config: dict, days: int, batch: int = 5000, max_batches: int = 400) -> dict:
    """Borra series de tiempo mas viejas que `days` dias, por lotes pequenos (sin bloquear la BD)."""
    out = {}
    if days <= 0:
        return out
    cutoff = (_dt.datetime.now() - _dt.timedelta(days=days)).strftime("%Y-%m-%d %H:%M:%S")
    for table, col in _PURGE_TARGETS.items():
        total = 0
        try:
            conn = _connect(db_config)
            cur = conn.cursor()
            for _ in range(max_batches):
                cur.execute("DELETE FROM `%s` WHERE `%s` < %%s ORDER BY id LIMIT %d" % (table, col, batch), (cutoff,))
                n = cur.rowcount
                conn.commit()
                total += max(n, 0)
                if n < batch:
                    break
                time.sleep(0.2)
            conn.close()
        except Exception as e:
            log.warning("Purga de %s fallo: %s", table, e)
        out[table] = total
        if total:
            log.info("Purga: %s -> %d filas anteriores a %s", table, total, cutoff)
    return out


def find_mysqldump():
    env = os.environ.get("X4_MYSQLDUMP")
    if env and os.path.isfile(env):
        return env
    w = shutil.which("mysqldump")
    if w:
        return w
    cands = [r"C:\xampp\mysql\bin\mysqldump.exe", r"D:\xampp\mysql\bin\mysqldump.exe"]
    for base in (r"C:\Program Files", r"C:\Program Files (x86)"):
        cands += sorted(glob.glob(os.path.join(base, "MariaDB*", "bin", "mysqldump.exe")), reverse=True)
        cands += sorted(glob.glob(os.path.join(base, "MySQL", "MySQL Server*", "bin", "mysqldump.exe")), reverse=True)
    return next((c for c in cands if os.path.isfile(c)), None)


def dump_database(db_config: dict, runtime_dir: str, keep: int = DUMP_KEEP):
    """Dump logico comprimido y verificado (termina en 'Dump completed')."""
    exe = find_mysqldump()
    if not exe:
        log.warning("mysqldump no encontrado: dump diario omitido (defina X4_MYSQLDUMP).")
        return None
    folder = backup_dir(runtime_dir)
    os.makedirs(folder, exist_ok=True)
    final = os.path.join(folder, "x4_dump_%s.sql.gz" % _dt.datetime.now().strftime("%Y%m%d_%H%M%S"))
    tmp = final + ".tmp"
    cmd = [exe, "--host=%s" % db_config.get("host", "127.0.0.1"), "--port=%s" % db_config.get("port", 3306),
           "--user=%s" % db_config.get("user", "root"), "--single-transaction", "--quick", "--routines",
           "--events", "--default-character-set=utf8mb4", "--databases", db_config.get("database", "x4")]
    env = dict(os.environ, MYSQL_PWD=db_config.get("password") or "")
    tail = b""
    err_file = tempfile.TemporaryFile()
    try:
        with gzip.open(tmp, "wb", compresslevel=6) as gz:
            p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=err_file, env=env,
                                 creationflags=_CREATE_NO_WINDOW)
            while True:
                chunk = p.stdout.read(1 << 20)
                if not chunk:
                    break
                gz.write(chunk)
                tail = (tail + chunk)[-4096:]
            rc = p.wait()
        err_file.seek(0)
        err = err_file.read().decode("utf-8", "replace")[:300]
        if rc != 0 or b"Dump completed" not in tail:
            raise RuntimeError("mysqldump rc=%s %s" % (rc, err))
        with open(tmp, "rb") as f:
            os.fsync(f.fileno())
        os.replace(tmp, final)
    except Exception as e:
        log.error("Dump diario fallo: %s", e)
        try:
            os.remove(tmp)
        except OSError:
            pass
        return None
    finally:
        err_file.close()
    for old in sorted(glob.glob(os.path.join(folder, "x4_dump_*.sql.gz")))[:-keep]:
        try:
            os.remove(old)
        except OSError:
            pass
    _copy_to_mirror(final, "x4_backups")
    log.info("Dump logico guardado: %s (%.1f MB)", final, os.path.getsize(final) / 1048576.0)
    return final


# --------------------------------------------------------------------------
# Hilo de resiliencia (snapshot continuo + mantenimiento + auto-reparacion)
# --------------------------------------------------------------------------
class ResilienceWorker(threading.Thread):
    """Hilo daemon unico. Usa sus PROPIAS conexiones (no consume el pool de la app)."""

    def __init__(self, db_config, runtime_dir, *, seed_path=None, users_seed_sql=None,
                 snapshot_interval=30, tick_interval=60, on_tick=None, on_restored=None,
                 retention_days=365, dump_every_hours=24, boot_ok=True):
        super().__init__(daemon=True, name="DBResilience")
        self.db_config = db_config
        self.runtime_dir = runtime_dir
        self.seed_path = seed_path
        self.users_seed_sql = users_seed_sql
        self.snapshot_interval = snapshot_interval
        self.tick_interval = tick_interval
        self.on_tick = on_tick
        self.on_restored = on_restored
        self.retention_days = retention_days
        self.dump_every = dump_every_hours * 3600
        self._ready = boot_ok
        self._last_hash = None
        self._last_counts = {}
        self._last_warn = 0.0
        self._state_path = os.path.join(backup_dir(runtime_dir), "maintenance_state.json")
        self._stop = threading.Event()

    # -- estado persistente de mantenimiento --------------------------------
    def _state(self) -> dict:
        try:
            with open(self._state_path, "r") as f:
                return json.load(f)
        except Exception:
            return {}

    def _save_state(self, st: dict) -> None:
        try:
            atomic_write(self._state_path, json.dumps(st).encode())
        except Exception:
            pass

    def _warn(self, msg, *a):
        if time.monotonic() - self._last_warn > 60:      # sin inundar el log
            self._last_warn = time.monotonic()
            log.warning(msg, *a)

    # -- logica -------------------------------------------------------------
    def _recover(self):
        res = ensure_ready(self.db_config, self.runtime_dir, self.seed_path, wait_seconds=0,
                           users_seed_sql=self.users_seed_sql)
        if res["server"]:
            self._ready = True
            if res["restored"] and self.on_restored:
                try:
                    self.on_restored(res["report"])
                except Exception as e:
                    log.error("on_restored fallo: %s", e)
        return res

    def snapshot_if_changed(self) -> bool:
        snap = export_snapshot(self.db_config, nodata=(), max_rows=ROLLING_MAX_ROWS)
        counts = {t: snap["tables"][t]["rowcount"] or 0 for t in CRITICAL_TABLES if t in snap["tables"]}
        lost = [t for t in CRITICAL_TABLES if self._last_counts.get(t, 0) > 0 and counts.get(t, 0) == 0]
        if lost:
            log.error("Tablas criticas vacias (%s): BD perdida. Se conserva el ultimo snapshot "
                      "bueno y se intenta restaurar.", lost)
            self._recover()
            return False
        if snap["content_hash"] == self._last_hash:
            return False
        path = write_snapshot(snap, self.runtime_dir)
        self._last_hash = snap["content_hash"]
        self._last_counts = counts
        log.info("Snapshot de configuracion guardado: %s", os.path.basename(path))
        return True

    def _prime_from_disk(self):
        for p in _snapshot_files(self.runtime_dir):
            s = read_snapshot(p)
            if s:
                self._last_hash = s.get("content_hash")
                self._last_counts = {t: (s["tables"][t].get("rowcount") or 0)
                                     for t in CRITICAL_TABLES if t in s["tables"]}
                return

    def _maintenance(self):
        st = self._state()
        now = time.time()
        if self.retention_days > 0 and now - st.get("last_purge", 0) > 86400:
            purge_timeseries(self.db_config, self.retention_days)
            st["last_purge"] = now
            self._save_state(st)
        if self.dump_every > 0 and now - st.get("last_dump", 0) > self.dump_every:
            if dump_database(self.db_config, self.runtime_dir):
                st["last_dump"] = now
                self._save_state(st)

    def stop(self):
        self._stop.set()

    def run(self):
        self._prime_from_disk()
        t_snap = t_tick = t_maint = 0.0
        log.info("Hilo de resiliencia activo (snapshot cada %ss, retencion %s dias)",
                 self.snapshot_interval, self.retention_days or "sin purga")
        time.sleep(10)                       # no competir con el arranque
        while not self._stop.is_set():
            now = time.monotonic()
            try:
                if not self._ready:
                    self._recover()
                if self._ready and now - t_snap >= self.snapshot_interval:
                    t_snap = now
                    self.snapshot_if_changed()
                if now - t_tick >= self.tick_interval:
                    t_tick = now
                    if self.on_tick:
                        self.on_tick()
                if self._ready and now - t_maint >= 3600:
                    t_maint = now
                    self._maintenance()
            except Exception as e:
                self._warn("Resiliencia BD: %s (se reintentara)", str(e)[:200])
                if "Can't connect" in str(e) or "Lost connection" in str(e) or "2003" in str(e):
                    self._ready = False
            self._stop.wait(5)


# --------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------
def _default_paths():
    here = os.path.dirname(os.path.abspath(__file__))
    return here, os.path.join(here, "db_seed", "seed_config.json"), \
        os.path.join(here, "installer", "x4_seed_usuarios.sql")


def _cli_db_config():
    return dict(host=os.environ.get("X4_DB_HOST", "127.0.0.1"),
                port=int(os.environ.get("X4_DB_PORT", "3306")),
                user=os.environ.get("X4_DB_USER", "root"),
                password=os.environ.get("X4_DB_PASSWORD", ""),
                database=os.environ.get("X4_DB_NAME", "x4"),
                charset="utf8mb4", connection_timeout=10)


def _selftest(cfg, runtime_dir, seed, users_sql) -> int:
    test_db = "x4_selftest"
    tcfg = dict(cfg, database=test_db)
    root = _connect(cfg, database=False)
    cur = root.cursor()
    cur.execute("DROP DATABASE IF EXISTS `%s`" % test_db)
    cur.execute("CREATE DATABASE `%s` CHARACTER SET utf8mb4" % test_db)
    root.commit()
    try:
        res = ensure_ready(tcfg, runtime_dir, seed, wait_seconds=5, users_seed_sql=users_sql)
        rep = res["report"]
        print("Tablas creadas :", len(rep.get("created_tables", [])))
        print("Tablas rellenas:", rep.get("filled_tables"))
        print("Filas repuestas:", rep.get("merged_rows"))
        sources = load_sources(runtime_dir, seed)
        ok = True
        conn = _connect(tcfg)
        c = conn.cursor()
        newest = sources[0][1]
        for t, e in sorted(newest["tables"].items()):
            if not e.get("data_included"):
                continue
            c.execute("SELECT COUNT(*) FROM `%s`" % t)
            n = c.fetchone()[0]
            exp = e["rowcount"]
            flag = "OK " if n == exp else "FALLA"
            ok &= (n == exp)
            print("  %-30s esperado=%-6s restaurado=%-6s %s" % (t, exp, n, flag))
        conn.close()
        print("RESULTADO:", "TODO CORRECTO" if ok else "HAY DIFERENCIAS")
        return 0 if ok else 1
    finally:
        cur.execute("DROP DATABASE IF EXISTS `%s`" % test_db)
        root.commit()
        root.close()


def main(argv=None):
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
    argv = argv or sys.argv[1:]
    cmd = argv[0] if argv else "status"
    here, seed, users_sql = _default_paths()
    runtime = os.environ.get("X4_DATA_DIR") or here
    cfg = _cli_db_config()

    if cmd == "status":
        print("Runtime dir :", runtime)
        for label, s in load_sources(runtime, seed, max_snapshots=10):
            n = sum(1 for e in s["tables"].values() if e.get("data_included"))
            print("  fuente %-26s creada=%s tablas=%d (con datos=%d)" % (label, s.get("created"), len(s["tables"]), n))
        return 0
    if cmd == "snapshot":
        snap = export_snapshot(cfg)
        print("Snapshot:", write_snapshot(snap, runtime))
        return 0
    if cmd == "export-seed":
        snap = export_snapshot(cfg, nodata=SEED_NODATA_TABLES, max_rows=SEED_MAX_ROWS)
        out = sys.argv[2] if len(sys.argv) > 2 else seed
        atomic_write(out, json.dumps(snap, indent=1).encode("utf-8"))
        rows = {t: e["rowcount"] for t, e in snap["tables"].items() if e.get("data_included")}
        print("Seed escrito:", out)
        print("Filas por tabla:", rows)
        return 0
    if cmd == "restore":
        print(json.dumps(ensure_ready(cfg, runtime, seed, wait_seconds=10, users_seed_sql=users_sql), indent=1, default=str))
        return 0
    if cmd == "selftest":
        return _selftest(cfg, runtime, seed, users_sql)
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
