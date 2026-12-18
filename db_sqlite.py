# -*- coding: utf-8 -*-
"""
db_sqlite.py  --  X4 VOX / MFM ORINOCO
======================================
Gestor de base de datos SQLite3 nativo en modo industrial WAL.

Reemplaza a MySQL/XAMPP manteniendo la API que usa app.py
(``conn.cursor(dictionary=True)``, ``%s``, ``NOW()``, ``ON DUPLICATE KEY``...).

BLINDAJE ANTI-APAGONES
----------------------
* ``PRAGMA journal_mode=WAL``   -> el archivo principal nunca queda a medias.
* ``PRAGMA synchronous=FULL``   -> cada COMMIT llega al disco (configurable con
                                   X4_SQLITE_SYNC=NORMAL si se prioriza velocidad).
* ``PRAGMA foreign_keys=ON``, ``busy_timeout=30 s``.
* ``backup_db()`` al arrancar: integrity_check + copia con ``Connection.backup()``
  en ``backups/`` (se conservan los 5 ultimos).  Si ``x4.db`` esta corrupta se
  pone en cuarentena y se restaura el ultimo respaldo valido.

COMPATIBILIDAD CON mysql.connector
----------------------------------
* ``get_connection()`` devuelve una conexion de un pool; ``conn.close()`` la
  devuelve al pool (igual que ``MySQLConnectionPool``).
* ``cursor(dictionary=True)`` -> filas ``dict`` estandar.
* Columnas TIMESTAMP/DATETIME/DATE se devuelven como ``datetime``/``date``
  (igual que MySQL), asi el codigo existente (``.strftime``, restas de
  fechas) sigue funcionando.  ``json_default`` serializa esas fechas como
  ``YYYY-MM-DD HH:MM:SS``.
* Los textos usan ``COLLATE NOCASE`` (MySQL utf8mb4_general_ci es insensible
  a mayusculas) y las fechas por defecto usan hora LOCAL (SQLite usaria UTC).

USO
---
    import db_sqlite
    db_sqlite.startup(seed_path)            # backup_db() + init_db()
    conn = db_sqlite.get_connection()
    cur  = conn.cursor(dictionary=True)
    cur.execute("SELECT * FROM usuarios WHERE username=%s", ("admin",))
    rows = cur.fetchall(); cur.close(); conn.close()

CLI:  python db_sqlite.py [init|backup|check|tables]
"""
from __future__ import annotations

import atexit
import datetime as _dt
import decimal
import functools
import glob
import json
import logging
import os
import queue
import re
import shutil
import sqlite3
import sys
import threading
import time

log = logging.getLogger("orinoco.sqlite")

# ──────────────────────────────────────────────────────────────────────────
# Configuracion
# ──────────────────────────────────────────────────────────────────────────
if getattr(sys, "frozen", False):
    APP_DIR = os.path.dirname(sys.executable)
else:
    APP_DIR = os.path.dirname(os.path.abspath(__file__))

DB_PATH = os.environ.get("X4_DB_PATH") or os.path.join(APP_DIR, "x4.db")
BACKUP_DIR = os.environ.get("X4_BACKUP_DIR") or os.path.join(APP_DIR, "backups")
BACKUP_KEEP = 5                     # respaldos conservados
CORRUPT_KEEP = 3                    # copias corruptas en cuarentena conservadas
POOL_SIZE = 10
BUSY_TIMEOUT_S = 30.0
SYNCHRONOUS = os.environ.get("X4_SQLITE_SYNC", "FULL").strip().upper()
if SYNCHRONOUS not in ("FULL", "NORMAL", "EXTRA"):
    SYNCHRONOUS = "FULL"
SCHEMA_VERSION = 1

_TS_FMT = "%Y-%m-%d %H:%M:%S"
_NOW_LOCAL = "datetime('now','localtime')"

if sqlite3.sqlite_version_info < (3, 35, 0):          # UPSERT sin objetivo de conflicto
    log.warning("SQLite %s < 3.35: 'ON DUPLICATE KEY UPDATE' puede no traducirse bien.",
                sqlite3.sqlite_version)

# ──────────────────────────────────────────────────────────────────────────
# Adaptadores / conversores de tipos  (reemplazan los obsoletos de Python 3.12)
# ──────────────────────────────────────────────────────────────────────────
def _parse_ts(text: str):
    s = text.strip()
    try:
        if len(s) >= 19:
            return _dt.datetime.strptime(s[:19].replace("T", " "), _TS_FMT)
        if len(s) == 10:
            return _dt.datetime.strptime(s, "%Y-%m-%d")
    except ValueError:
        pass
    return text                                       # '0000-00-00' u otro: se devuelve tal cual


def _conv_timestamp(b: bytes):
    return _parse_ts(b.decode("utf-8", "replace"))


def _conv_date(b: bytes):
    v = _parse_ts(b.decode("utf-8", "replace"))
    return v.date() if isinstance(v, _dt.datetime) else v


sqlite3.register_adapter(_dt.datetime, lambda v: v.strftime(_TS_FMT))   # TIMESTAMP(0) como MySQL
sqlite3.register_adapter(_dt.date, lambda v: v.isoformat())
sqlite3.register_adapter(decimal.Decimal, float)
sqlite3.register_converter("TIMESTAMP", _conv_timestamp)
sqlite3.register_converter("DATETIME", _conv_timestamp)
sqlite3.register_converter("DATE", _conv_date)

_TS_PARAM_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?(\.\d+)?Z?$")


def _norm_param(p):
    """Normaliza parametros: fechas ISO 'YYYY-MM-DDTHH:MM' -> 'YYYY-MM-DD HH:MM:SS'.

    SQLite compara fechas como TEXTO; sin esto 'T' (0x54) > ' ' (0x20) rompe los
    filtros BETWEEN que llegan desde <input type="datetime-local"> del frontend.
    """
    if isinstance(p, str):
        m = _TS_PARAM_RE.match(p)
        if m:
            return "%s %s%s" % (m.group(1), m.group(2), m.group(3) or ":00")
        return p
    if isinstance(p, bool):
        return int(p)
    return p


def _norm_params(params):
    if params is None:
        return ()
    if isinstance(params, dict):
        return {k: _norm_param(v) for k, v in params.items()}
    return tuple(_norm_param(p) for p in params)


def json_default(o):
    """``default=`` para json/Flask: fechas como 'YYYY-MM-DD HH:MM:SS', Decimal -> float."""
    if isinstance(o, _dt.datetime):
        return o.strftime(_TS_FMT)
    if isinstance(o, _dt.date):
        return o.isoformat()
    if isinstance(o, decimal.Decimal):
        return float(o)
    if isinstance(o, _dt.timedelta):
        t = int(o.total_seconds())
        return "%d:%02d:%02d" % (t // 3600, (t % 3600) // 60, t % 60)
    if isinstance(o, (bytes, bytearray)):
        return o.decode("utf-8", "replace")
    raise TypeError("Object of type %s is not JSON serializable" % type(o).__name__)


# ──────────────────────────────────────────────────────────────────────────
# Traductor MySQL -> SQLite
# ──────────────────────────────────────────────────────────────────────────
_LASTID_TOKEN = "__X4_LAST_INSERT_ID__"
_TLS = threading.local()                  # ultimo lastrowid por hilo (para LAST_INSERT_ID())


def _segments(sql: str):
    """Divide en (es_literal, texto) para NO tocar nada dentro de '...', "..." o `...`."""
    segs, buf, i, n = [], [], 0, len(sql)
    while i < n:
        c = sql[i]
        if c in ("'", '"', "`"):
            if buf:
                segs.append((False, "".join(buf)))
                buf = []
            j = i + 1
            while j < n:
                if sql[j] == c:
                    if j + 1 < n and sql[j + 1] == c:     # comilla duplicada = escape
                        j += 2
                        continue
                    break
                j += 1
            segs.append((True, sql[i:j + 1]))
            i = j + 1
        elif c == "-" and sql.startswith("--", i):
            j = sql.find("\n", i)
            j = n if j < 0 else j
            if buf:
                segs.append((False, "".join(buf)))
                buf = []
            segs.append((True, sql[i:j]))
            i = j
        else:
            buf.append(c)
            i += 1
    if buf:
        segs.append((False, "".join(buf)))
    return segs


_DML_RULES = [
    (re.compile(r"%s"), "?"),
    (re.compile(r"\bINSERT\s+IGNORE\b", re.I), "INSERT OR IGNORE"),
    (re.compile(r"\bON\s+DUPLICATE\s+KEY\s+UPDATE\b", re.I), "ON CONFLICT DO UPDATE SET"),
    (re.compile(r"\bNOW\s*\(\s*\)", re.I), _NOW_LOCAL),
    (re.compile(r"\bCURRENT_TIMESTAMP\b(\s*\(\s*\))?", re.I), _NOW_LOCAL),
    (re.compile(r"\bCURDATE\s*\(\s*\)", re.I), "date('now','localtime')"),
    (re.compile(r"\bLAST_INSERT_ID\s*\(\s*\)", re.I), _LASTID_TOKEN),
    (re.compile(r"\bLIMIT\s+(\d+)\s*,\s*(\d+)\b", re.I), r"LIMIT \2 OFFSET \1"),
]
_RE_DATE_SUB = re.compile(
    r"\bDATE_SUB\(\s*datetime\('now','localtime'\)\s*,\s*INTERVAL\s+(\d+|\?)\s+"
    r"(SECOND|MINUTE|HOUR|DAY|MONTH|YEAR)S?\s*\)", re.I)
_RE_VALUES_FN = re.compile(r"\bVALUES\s*\(\s*(\w+)\s*\)", re.I)
_UPSERT_MARK = "ON CONFLICT DO UPDATE SET"


def _date_sub(m):
    n, unit = m.group(1), m.group(2).lower() + "s"
    if n == "?":
        return "datetime('now','localtime','-' || ? || ' %s')" % unit
    return "datetime('now','localtime','-%s %s')" % (n, unit)


@functools.lru_cache(maxsize=1024)
def _translate_dml(sql: str) -> str:
    out = []
    for is_lit, text in _segments(sql):
        if not is_lit:
            for rx, rep in _DML_RULES:
                text = rx.sub(rep, text)
            text = _RE_DATE_SUB.sub(_date_sub, text)
        out.append(text)
    res = "".join(out)
    k = res.upper().find(_UPSERT_MARK)
    if k >= 0:                                          # VALUES(col) -> excluded.col (solo tras el UPSERT)
        head, tail = res[:k], res[k:]
        res = head + _RE_VALUES_FN.sub(r"excluded.\1", tail)
    return res


# ── DDL (CREATE/ALTER escritos para MySQL) ────────────────────────────────
_RE_IDX_INLINE = re.compile(
    r",\s*(UNIQUE\s+)?(?:INDEX|KEY)\s+`?(\w+)`?\s*\(([^)]*)\)", re.I)


def _translate_ddl_type(text: str) -> str:
    t = text
    t = re.sub(r"\bAUTO_INCREMENT\s*=\s*\d+", "", t, flags=re.I)
    t = re.sub(r"\bENGINE\s*=\s*\w+", "", t, flags=re.I)
    t = re.sub(r"\bDEFAULT\s+CHARSET\s*=\s*\w+", "", t, flags=re.I)
    t = re.sub(r"\bCHARSET\s*=\s*\w+", "", t, flags=re.I)
    t = re.sub(r"\bCOLLATE\s*=\s*\w+", "", t, flags=re.I)
    t = re.sub(r"\bCOMMENT\s*=?\s*'(?:[^']|'')*'", "", t, flags=re.I)
    t = re.sub(r"\bON\s+UPDATE\s+(?:CURRENT_TIMESTAMP|NOW)\s*(?:\(\s*\))?", "", t, flags=re.I)
    t = re.sub(r"\bDEFAULT\s+(?:NOW|CURRENT_TIMESTAMP)\s*(?:\(\s*\))?", "DEFAULT (%s)" % _NOW_LOCAL, t, flags=re.I)
    t = re.sub(r"\bENUM\s*\([^)]*\)", "TEXT", t, flags=re.I)
    t = re.sub(r"\b(?:TINY|SMALL|MEDIUM|BIG)?INT\s*(?:\(\d+\))?\s+UNSIGNED\b", "INTEGER", t, flags=re.I)
    t = re.sub(r"\bUNSIGNED\b", "", t, flags=re.I)
    t = re.sub(r"\bINT\s+(?:NOT\s+NULL\s+)?AUTO_INCREMENT\s+PRIMARY\s+KEY\b", "INTEGER PRIMARY KEY AUTOINCREMENT", t, flags=re.I)
    t = re.sub(r"\bBIGINT\s+(?:NOT\s+NULL\s+)?AUTO_INCREMENT\s+PRIMARY\s+KEY\b", "INTEGER PRIMARY KEY AUTOINCREMENT", t, flags=re.I)
    t = re.sub(r"\bAFTER\s+`?\w+`?", "", t, flags=re.I)
    return t


def _translate_create_table(sql: str):
    """-> (create_sql_sqlite, [create_index_sql...], table, tiene_updated_at)"""
    m = re.match(r"\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?", sql, re.I)
    table = m.group(1)
    body = _translate_ddl_type(sql)
    idx_sql = []
    for im in list(_RE_IDX_INLINE.finditer(body)):
        uniq = "UNIQUE " if im.group(1) else ""
        idx_sql.append("CREATE %sINDEX IF NOT EXISTS %s ON %s (%s)" % (uniq, im.group(2), table, im.group(3)))
    body = _RE_IDX_INLINE.sub("", body).strip()
    has_upd = re.search(r"\bupdated_at\b", body, re.I) is not None
    return body, idx_sql, table, has_upd


def _updated_at_trigger(table: str) -> str:
    """Emula ``ON UPDATE CURRENT_TIMESTAMP`` de MySQL."""
    return (
        "CREATE TRIGGER IF NOT EXISTS trg_%(t)s_upd AFTER UPDATE ON %(t)s FOR EACH ROW "
        "WHEN NEW.updated_at IS OLD.updated_at BEGIN "
        "UPDATE %(t)s SET updated_at = %(now)s WHERE rowid = NEW.rowid; END" % {"t": table, "now": _NOW_LOCAL}
    )


def _table_exists(raw, table: str) -> bool:
    return raw.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=? COLLATE NOCASE", (table,)).fetchone() is not None


def _table_columns(raw, table: str):
    return raw.execute('PRAGMA table_info("%s")' % table).fetchall()


_RE_CREATE = re.compile(r"^\s*CREATE\s+TABLE\b", re.I)
_RE_ALTER_ADD = re.compile(
    r"^\s*ALTER\s+TABLE\s+`?(\w+)`?\s+ADD\s+(?:COLUMN\s+)?(IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?\s+(.*?)\s*;?\s*$", re.I | re.S)
_RE_SHOW_COLS = re.compile(
    r"^\s*SHOW\s+(?:FULL\s+)?(?:COLUMNS|FIELDS)\s+FROM\s+`?(\w+)`?(?:\s+LIKE\s+'([^']*)')?\s*;?\s*$", re.I)
_RE_SHOW_TABLES = re.compile(r"^\s*SHOW\s+(?:FULL\s+)?TABLES\s*;?\s*$", re.I)
_RE_IGNORED = re.compile(r"^\s*(?:USE\s+\S+|SET\s+(?:NAMES|SESSION|@@|FOREIGN_KEY_CHECKS|SQL_MODE|TIME_ZONE)\b.*)\s*;?\s*$", re.I | re.S)
_RE_START_TX = re.compile(r"^\s*START\s+TRANSACTION\b.*$", re.I)


# ──────────────────────────────────────────────────────────────────────────
# Cursor y conexion compatibles con mysql.connector
# ──────────────────────────────────────────────────────────────────────────
class DictCursor:
    """Imita ``mysql.connector`` cursor (con ``dictionary=True`` devuelve ``dict``)."""

    def __init__(self, conn: "PooledConnection", dictionary: bool = False):
        self._conn = conn
        self._dict = bool(dictionary)
        self._cur = conn._raw.cursor()
        self._mem = None            # filas ya materializadas (SHOW COLUMNS, DDL emulado...)
        self._mem_desc = None
        self._kind = ""
        self._lastrowid = 0
        self._mem_rowcount = -1
        self._fetched = 0
        self._names_cache = None

    # ---- propiedades estilo MySQL ----
    @property
    def lastrowid(self):
        return self._lastrowid

    @property
    def rowcount(self):
        if self._mem is not None:
            return self._mem_rowcount
        if self._kind in ("INSERT", "REPLACE", "UPDATE", "DELETE"):
            return self._cur.rowcount
        return self._fetched if self._fetched else -1

    @property
    def description(self):
        return self._mem_desc if self._mem is not None else self._cur.description

    @property
    def column_names(self):
        d = self.description
        return tuple(x[0] for x in d) if d else ()

    @property
    def with_rows(self):
        return bool(self.description)

    # ---- ejecucion ----
    def execute(self, operation, params=None, multi=False):
        self._mem = None
        self._mem_desc = None
        self._fetched = 0
        self._lastrowid = 0
        self._names_cache = None
        stripped = operation.lstrip()
        self._kind = stripped.split(None, 1)[0].upper() if stripped else ""
        if self._special(operation):
            return self
        sql = _translate_dml(operation)
        if _LASTID_TOKEN in sql:
            sql = sql.replace(_LASTID_TOKEN, str(int(getattr(_TLS, "last_id", 0) or 0)))
        self._cur.execute(sql, _norm_params(params))
        if self._kind in ("INSERT", "REPLACE"):
            self._lastrowid = self._cur.lastrowid or 0
            _TLS.last_id = self._lastrowid
        else:
            self._lastrowid = 0
        return self

    def executemany(self, operation, seq_params):
        self._mem = None
        self._fetched = 0
        stripped = operation.lstrip()
        self._kind = stripped.split(None, 1)[0].upper() if stripped else ""
        self._cur.executemany(_translate_dml(operation), [_norm_params(p) for p in seq_params])
        if self._kind in ("INSERT", "REPLACE"):
            self._lastrowid = self._cur.lastrowid or 0
            _TLS.last_id = self._lastrowid
        return self

    def _set_mem(self, rows, names):
        self._mem = list(rows)
        self._mem_desc = tuple((n, None, None, None, None, None, None) for n in names)
        self._mem_rowcount = len(self._mem)

    def _special(self, sql: str) -> bool:
        """Sentencias exclusivas de MySQL que se emulan.  True si se manejo aqui."""
        raw = self._conn._raw
        if _RE_IGNORED.match(sql):
            self._set_mem([], [])
            return True
        if _RE_START_TX.match(sql):
            if not raw.in_transaction:
                raw.execute("BEGIN IMMEDIATE")
            self._set_mem([], [])
            return True
        m = _RE_SHOW_COLS.match(sql)
        if m:
            table, like = m.group(1), m.group(2)
            rx = None
            if like is not None:
                rx = re.compile("^" + re.escape(like).replace("%", ".*").replace("_", ".") + "$", re.I)
            rows = []
            for cid, name, ctype, notnull, dflt, pk in _table_columns(raw, table):
                if rx and not rx.match(name):
                    continue
                rows.append((name, (ctype or "").lower(), "NO" if notnull else "YES",
                             "PRI" if pk else "", dflt, ""))
            self._set_mem(rows, ["Field", "Type", "Null", "Key", "Default", "Extra"])
            return True
        if _RE_SHOW_TABLES.match(sql):
            rows = raw.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall()
            self._set_mem(rows, ["Tables_in_x4"])
            return True
        if _RE_CREATE.match(sql):
            create, idx_sql, table, has_upd = _translate_create_table(sql)
            if re.match(r"\s*CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS", sql, re.I) and _table_exists(raw, table):
                self._set_mem([], [])
                return True
            raw.execute(create)
            for s in idx_sql:
                raw.execute(s)
            if has_upd:
                raw.execute(_updated_at_trigger(table))
            self._set_mem([], [])
            return True
        m = _RE_ALTER_ADD.match(sql)
        if m:
            table, if_not, col, rest = m.group(1), m.group(2), m.group(3), m.group(4)
            if col.lower() in {c[1].lower() for c in _table_columns(raw, table)}:
                if if_not:
                    self._set_mem([], [])
                    return True
                raise sqlite3.OperationalError("duplicate column name: %s" % col)
            rest = _translate_ddl_type(rest)
            raw.execute('ALTER TABLE "%s" ADD COLUMN "%s" %s' % (table, col, rest))
            self._set_mem([], [])
            return True
        return False

    # ---- lectura ----
    def _row(self, r):
        if r is None:
            return None
        if not self._dict:
            return tuple(r)
        if self._names_cache is None:
            self._names_cache = [d[0] for d in (self.description or ())]
        return dict(zip(self._names_cache, r))

    def fetchone(self):
        if self._mem is not None:
            r = self._mem.pop(0) if self._mem else None
        else:
            r = self._cur.fetchone()
        if r is not None:
            self._fetched += 1
        return self._row(r)

    def fetchall(self):
        if self._mem is not None:
            rows, self._mem = self._mem, []
        else:
            rows = self._cur.fetchall()
        self._fetched += len(rows)
        return [self._row(r) for r in rows]

    def fetchmany(self, size=1):
        if self._mem is not None:
            rows, self._mem = self._mem[:size], self._mem[size:]
        else:
            rows = self._cur.fetchmany(size)
        self._fetched += len(rows)
        return [self._row(r) for r in rows]

    def __iter__(self):
        while True:
            r = self.fetchone()
            if r is None:
                return
            yield r

    def close(self):
        try:
            self._cur.close()
        except Exception:
            pass
        return True

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()


def _open_raw() -> sqlite3.Connection:
    """Abre una conexion SQLite con TODOS los blindajes industriales."""
    d = os.path.dirname(DB_PATH)
    if d:
        os.makedirs(d, exist_ok=True)
    raw = sqlite3.connect(
        DB_PATH,
        timeout=BUSY_TIMEOUT_S,
        check_same_thread=False,                    # Flask / Historiador / Pollers
        detect_types=sqlite3.PARSE_DECLTYPES,
        isolation_level="IMMEDIATE",                # BEGIN IMMEDIATE antes de escribir (sin deadlocks de upgrade)
    )
    mode = raw.execute("PRAGMA journal_mode=WAL").fetchone()[0]
    raw.execute("PRAGMA synchronous=%s" % SYNCHRONOUS)
    raw.execute("PRAGMA foreign_keys=ON")
    raw.execute("PRAGMA busy_timeout=%d" % int(BUSY_TIMEOUT_S * 1000))
    raw.execute("PRAGMA wal_autocheckpoint=1000")
    raw.execute("PRAGMA journal_size_limit=67108864")     # el WAL no pasa de 64 MB tras un checkpoint
    raw.execute("PRAGMA temp_store=MEMORY")
    raw.execute("PRAGMA cache_size=-8000")                # 8 MB
    if str(mode).lower() != "wal" and not getattr(_open_raw, "_warned", False):
        _open_raw._warned = True
        log.warning("SQLite no pudo activar WAL (modo=%s). Revise que %s este en un disco local.", mode, DB_PATH)
    return raw


class _Pool:
    def __init__(self, size: int):
        self.size = size
        self._q: "queue.LifoQueue[sqlite3.Connection]" = queue.LifoQueue()

    def acquire(self) -> sqlite3.Connection:
        try:
            return self._q.get_nowait()
        except queue.Empty:
            return _open_raw()

    def release(self, raw: sqlite3.Connection):
        if self._q.qsize() < self.size:
            self._q.put(raw)
        else:
            try:
                raw.close()
            except Exception:
                pass

    def close_all(self):
        while True:
            try:
                raw = self._q.get_nowait()
            except queue.Empty:
                return
            try:
                raw.close()
            except Exception:
                pass


_POOL = _Pool(POOL_SIZE)


class PooledConnection:
    """Imita ``PooledMySQLConnection``: ``close()`` devuelve la conexion al pool."""

    def __init__(self, raw: sqlite3.Connection, pool: _Pool):
        self._raw = raw
        self._pool = pool
        self._closed = False

    def cursor(self, dictionary=False, buffered=None, prepared=None, **kwargs):
        if self._closed:
            raise sqlite3.ProgrammingError("Connection is closed")
        return DictCursor(self, dictionary)

    def commit(self):
        self._raw.commit()

    def rollback(self):
        self._raw.rollback()

    @property
    def in_transaction(self):
        return self._raw.in_transaction

    def start_transaction(self, *a, **k):
        if not self._raw.in_transaction:
            self._raw.execute("BEGIN IMMEDIATE")

    def is_connected(self):
        try:
            self._raw.execute("SELECT 1").fetchone()
            return True
        except Exception:
            return False

    def ping(self, reconnect=True, attempts=1, delay=0):
        try:
            self._raw.execute("SELECT 1").fetchone()
        except Exception:
            if not reconnect:
                raise
            try:
                self._raw.close()
            except Exception:
                pass
            self._raw = _open_raw()

    def close(self):
        if self._closed:
            return
        self._closed = True
        try:
            if self._raw.in_transaction:
                self._raw.rollback()                 # igual que MySQL: lo no confirmado se descarta
        except Exception:
            pass
        self._pool.release(self._raw)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()


def get_connection() -> PooledConnection:
    """Equivalente a ``db_pool.get_connection()`` de mysql.connector."""
    return PooledConnection(_POOL.acquire(), _POOL)


get_conn = get_connection


def reset_pool():
    """Cierra todas las conexiones inactivas (tras restaurar/reemplazar x4.db)."""
    _POOL.close_all()


def ping() -> bool:
    try:
        c = get_connection()
        try:
            c.ping(reconnect=True)
        finally:
            c.close()
        return True
    except Exception:
        return False


def shutdown():
    """Cierre limpio: checkpoint del WAL (deja x4.db autocontenida) y cierra el pool."""
    try:
        raw = _POOL.acquire()
        try:
            raw.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        finally:
            raw.close()
    except Exception as e:                                           # pragma: no cover
        log.debug("wal_checkpoint al cerrar: %s", e)
    reset_pool()


atexit.register(shutdown)

# ──────────────────────────────────────────────────────────────────────────
# Esquema SQLite  (23 tablas; fuente: seed de produccion + app.py + *.sql)
#   TXT  -> TEXT COLLATE NOCASE   (MySQL utf8mb4_general_ci)
#   NOW_ -> (datetime('now','localtime'))   (CURRENT_TIMESTAMP de SQLite es UTC)
# ──────────────────────────────────────────────────────────────────────────
_SCHEMA = [
    # ---------------- configuracion / catalogos ----------------
    """CREATE TABLE IF NOT EXISTS usuarios (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        username      TXT NOT NULL UNIQUE,
        password_hash TXT NOT NULL,
        rol           TXT DEFAULT 'operador' CHECK (rol IN ('admin','operador','visualizador')),
        activo        INTEGER DEFAULT 1
    )""",
    """CREATE TABLE IF NOT EXISTS configuracion_actual (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        instrumento TXT NOT NULL UNIQUE,
        descripcion TXT,
        modo        TXT DEFAULT 'Manual' CHECK (modo IN ('Auto','Manual')),
        PV          REAL DEFAULT 0,
        CV          REAL DEFAULT 0,
        SP          REAL DEFAULT 0,
        CV_manual   REAL DEFAULT 0,
        SP_manual   REAL DEFAULT 0,
        Kp          REAL DEFAULT 1,
        Ki          REAL DEFAULT 0.1,
        Kd          REAL DEFAULT 0.01,
        activo      INTEGER DEFAULT 1,
        updated_at  TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS tabla_configuracion_alarma (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        instrumento  TXT NOT NULL UNIQUE,
        descripcion  TXT,
        unidad       TXT,
        minimo       REAL DEFAULT 0,
        maximo       REAL DEFAULT 100,
        SP_HH        REAL DEFAULT 95,
        SP_H         REAL DEFAULT 90,
        SP_L         REAL DEFAULT 10,
        SP_LL        REAL DEFAULT 5,
        DB           REAL DEFAULT 2,
        RAW_H        REAL DEFAULT NULL,
        RAW_L        REAL DEFAULT NULL,
        updated_at   TIMESTAMP NOT NULL DEFAULT NOW_,
        modo_manual  INTEGER NOT NULL DEFAULT 0,
        valor_manual REAL DEFAULT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS propiedades_config (
        parametro  TXT NOT NULL PRIMARY KEY,
        valor      REAL DEFAULT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS calibracion_config (
        parametro TXT NOT NULL PRIMARY KEY,
        valor     REAL NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS calibracion_medidores (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo       TXT NOT NULL CHECK (tipo IN ('wedge_gas','wedge_crudo','laminar')),
        parametro  TXT NOT NULL,
        valor      REAL NOT NULL DEFAULT 0,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW_,
        CONSTRAINT uq_tipo_param UNIQUE (tipo, parametro)
    )""",
    """CREATE TABLE IF NOT EXISTS pvt_config (
        parametro TXT NOT NULL PRIMARY KEY,
        valor     REAL NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS pvt_balance_config (
        id             INTEGER NOT NULL PRIMARY KEY DEFAULT 1,
        pvt_mode       INTEGER DEFAULT 0,
        temp_yac       REAL DEFAULT 0,
        rso            REAL DEFAULT 0,
        bo             REAL DEFAULT 1,
        api_form_real  REAL DEFAULT 0,
        api_form_teo   REAL DEFAULT 0,
        api_mez_real   REAL DEFAULT 0,
        api_mez_teo    REAL DEFAULT 0,
        api_dil_real   REAL DEFAULT 0,
        api_dil_teo    REAL DEFAULT 0,
        q_dil_real     REAL DEFAULT 0,
        q_dil_teo      REAL DEFAULT 0,
        q_net_real     REAL DEFAULT 0,
        q_net_teo      REAL DEFAULT 0,
        q_net_dil_real REAL DEFAULT 0,
        q_net_dil_teo  REAL DEFAULT 0,
        q_agua_real    REAL DEFAULT 0,
        q_agua_teo     REAL DEFAULT 0,
        q_total_real   REAL DEFAULT 0,
        q_total_teo    REAL DEFAULT 0,
        updated_at     TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS instrument_selection_config (
        id                      INTEGER NOT NULL PRIMARY KEY,
        b_Control_PID_Gas       INTEGER DEFAULT NULL,
        b_PID_POSIC_SW          INTEGER DEFAULT NULL,
        b_Sw_Wedge_Gas          INTEGER DEFAULT NULL,
        b_SW_DIL_MEDIDO_CALC    INTEGER DEFAULT NULL,
        b_Sw_Wedge_Gas_2        INTEGER DEFAULT NULL,
        b_SEL_LAMINAR           INTEGER DEFAULT NULL,
        b_SEL_T_baja            INTEGER DEFAULT NULL,
        b_sw_AM_Laminar_Wedge_x INTEGER DEFAULT NULL,
        b_sw_AM_Laminar_Wedge_y INTEGER DEFAULT NULL,
        updated_at              TIMESTAMP NOT NULL DEFAULT NOW_,
        b_sel_tipo_instrum_dil  INTEGER DEFAULT 0,
        b_AUTO_GAS_01           INTEGER DEFAULT 0,
        b_SEL_VLV_GAS_01        INTEGER DEFAULT 0,
        b_DESHABILITA_PID       INTEGER DEFAULT 0
    )""",
    """CREATE TABLE IF NOT EXISTS canvas_layout (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        var_name   TXT NOT NULL,
        var_label  TXT NOT NULL DEFAULT '',
        color      TXT NOT NULL DEFAULT 'blue',
        pos_x      INTEGER NOT NULL DEFAULT 20,
        pos_y      INTEGER NOT NULL DEFAULT 20,
        updated_at DATETIME DEFAULT NOW_
    )""",
    # ---------------- DAQ / HART / Modbus RTU ----------------
    """CREATE TABLE IF NOT EXISTS daq_connection_config (
        id         INTEGER NOT NULL PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        port       TXT NOT NULL DEFAULT 'COM3',
        baudrate   INTEGER NOT NULL DEFAULT 9600,
        bytesize   INTEGER NOT NULL DEFAULT 8,
        parity     TXT NOT NULL DEFAULT 'N',
        stopbits   INTEGER NOT NULL DEFAULT 1,
        timeout_ms INTEGER NOT NULL DEFAULT 80,
        slave_id   INTEGER NOT NULL DEFAULT 1,
        updated_at DATETIME NOT NULL DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS daq_channel_config (
        channel_addr INTEGER NOT NULL PRIMARY KEY,
        v_name       TXT NOT NULL,
        description  TXT NOT NULL,
        scale        REAL NOT NULL DEFAULT 1000,
        eu_min       REAL NOT NULL DEFAULT 4,
        eu_max       REAL NOT NULL DEFAULT 20,
        enabled      INTEGER NOT NULL DEFAULT 1,
        updated_at   DATETIME NOT NULL DEFAULT NOW_,
        modbus_addr  INTEGER NOT NULL DEFAULT 0,
        ma_min       REAL NOT NULL DEFAULT 4,
        ma_max       REAL NOT NULL DEFAULT 20,
        eu_inst_min  REAL NOT NULL DEFAULT 0,
        eu_inst_max  REAL NOT NULL DEFAULT 100,
        mapped_var   TXT DEFAULT NULL,
        scl_tag      TXT DEFAULT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS daq_ao_config (
        channel_addr INTEGER NOT NULL PRIMARY KEY,
        v_name       TXT NOT NULL,
        description  TXT NOT NULL,
        scale_min    REAL DEFAULT 4000,
        scale_max    REAL DEFAULT 20000,
        enabled      INTEGER DEFAULT 1,
        modbus_addr  INTEGER DEFAULT 32,
        updated_at   TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS hart_channel_config (
        channel_idx         INTEGER NOT NULL PRIMARY KEY,
        v_name              TXT NOT NULL,
        description         TXT NOT NULL,
        hart_device_index   INTEGER NOT NULL DEFAULT 0,
        hart_device_address INTEGER NOT NULL DEFAULT 1,
        slave_id            INTEGER NOT NULL DEFAULT 1,
        enabled             INTEGER NOT NULL DEFAULT 1,
        updated_at          DATETIME NOT NULL DEFAULT NOW_,
        instrument_type     TXT NOT NULL DEFAULT 'NONE'
    )""",
    """CREATE TABLE IF NOT EXISTS modbus_rtu_devices (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        name       TXT NOT NULL DEFAULT 'Dispositivo',
        port       TXT NOT NULL DEFAULT 'COM3',
        baudrate   INTEGER NOT NULL DEFAULT 9600,
        slave_id   INTEGER NOT NULL DEFAULT 1,
        parity     TXT NOT NULL DEFAULT 'N',
        stopbits   INTEGER NOT NULL DEFAULT 1,
        enabled    INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME DEFAULT NOW_,
        updated_at DATETIME DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS modbus_rtu_commands (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id        INTEGER NOT NULL,
        cmd_name         TXT NOT NULL DEFAULT '',
        enabled          INTEGER NOT NULL DEFAULT 1,
        internal_address TXT NOT NULL DEFAULT '',
        poll_interval    INTEGER NOT NULL DEFAULT 1,
        reg_count        INTEGER NOT NULL DEFAULT 2,
        swap_code        TXT NOT NULL DEFAULT 'No Change',
        node_address     INTEGER NOT NULL DEFAULT 1,
        modbus_function  TXT NOT NULL DEFAULT 'FC 3 - Read Holding Registers (4X)',
        mb_address       INTEGER NOT NULL DEFAULT 0,
        num_variables    INTEGER NOT NULL DEFAULT 1,
        sort_order       INTEGER NOT NULL DEFAULT 0,
        created_at       DATETIME DEFAULT NOW_,
        updated_at       DATETIME DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS modbus_rtu_variables (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        command_id     INTEGER NOT NULL,
        var_index      INTEGER NOT NULL DEFAULT 0,
        var_name       TXT NOT NULL DEFAULT '',
        var_label      TXT NOT NULL DEFAULT '',
        is_process_var INTEGER NOT NULL DEFAULT 0,
        current_val    REAL DEFAULT NULL,
        updated_at     DATETIME DEFAULT NOW_
    )""",
    # ---------------- pruebas de pozo ----------------
    """CREATE TABLE IF NOT EXISTS prueba_configuracion (
        id              INTEGER NOT NULL PRIMARY KEY,
        lugar           TXT DEFAULT '',
        pozo            TXT DEFAULT '',
        metodo          TXT DEFAULT '',
        rpm             TXT DEFAULT '',
        inyeccion       TXT DEFAULT '',
        temp_yac        REAL DEFAULT 0,
        api_formacion   REAL DEFAULT 0,
        api_mezcla      REAL DEFAULT 0,
        api_diluente    REAL DEFAULT 0,
        caudal_diluente REAL DEFAULT 0,
        duracion_horas  INTEGER DEFAULT 0,
        combo_metodo    INTEGER DEFAULT 0,
        combo_inyeccion INTEGER DEFAULT 0,
        fecha_dd        INTEGER DEFAULT 0,
        fecha_mm        INTEGER DEFAULT 0,
        fecha_aaaa      INTEGER DEFAULT 0,
        hora_hh         INTEGER DEFAULT 0,
        hora_mm         INTEGER DEFAULT 0,
        updated_at      TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    """CREATE TABLE IF NOT EXISTS prueba_pozo (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre_pozo     TXT DEFAULT NULL,
        operador        TXT DEFAULT NULL,
        observaciones   TXT DEFAULT NULL,
        fecha_inicio    DATETIME NOT NULL DEFAULT NOW_,
        fecha_fin       DATETIME DEFAULT NULL,
        duracion_seg    INTEGER DEFAULT 0,
        est_q_liquido   REAL DEFAULT 0,
        est_q_crudo     REAL DEFAULT 0,
        est_q_neto      REAL DEFAULT 0,
        est_q_diluente  REAL DEFAULT 0,
        est_q_agua      REAL DEFAULT 0,
        est_q_gas_std   REAL DEFAULT 0,
        q_liquido       REAL DEFAULT 0,
        q_crudo         REAL DEFAULT 0,
        q_neto          REAL DEFAULT 0,
        q_diluente      REAL DEFAULT 0,
        q_agua          REAL DEFAULT 0,
        q_gas           REAL DEFAULT 0,
        estado          TXT DEFAULT 'en_curso' CHECK (estado IN ('en_curso','completada','cancelada')),
        updated_at      TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    "CREATE INDEX IF NOT EXISTS idx_fecha ON prueba_pozo (fecha_inicio)",
    """CREATE TABLE IF NOT EXISTS historico_pruebas (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo_pozo     TXT DEFAULT '',
        lugar           TXT DEFAULT '',
        pozo            TXT DEFAULT '',
        metodo          TXT DEFAULT '',
        rpm             TXT DEFAULT '',
        inyeccion       TXT DEFAULT '',
        temp_yac        REAL DEFAULT 0,
        api_formacion   REAL DEFAULT 0,
        api_mezcla      REAL DEFAULT 0,
        api_diluente    REAL DEFAULT 0,
        caudal_diluente REAL DEFAULT 0,
        duracion_horas  REAL DEFAULT 0,
        fecha_inicio    DATETIME NOT NULL,
        fecha_fin       DATETIME DEFAULT NULL,
        estado          TXT DEFAULT 'En progreso'
    )""",
    # ---------------- series de tiempo / historicos ----------------
    """CREATE TABLE IF NOT EXISTS lecturas_proceso (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        instrumento TXT NOT NULL,
        valor       REAL NOT NULL,
        timestamp   TIMESTAMP NOT NULL DEFAULT NOW_,
        prueba_id   INTEGER DEFAULT NULL
    )""",
    "CREATE INDEX IF NOT EXISTS idx_instrumento_ts ON lecturas_proceso (instrumento, timestamp)",
    "CREATE INDEX IF NOT EXISTS idx_lecturas_prueba_ts ON lecturas_proceso (prueba_id, timestamp)",
    "CREATE INDEX IF NOT EXISTS idx_lecturas_ts ON lecturas_proceso (timestamp)",
    """CREATE TABLE IF NOT EXISTS valores_agregados (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        instrumento    TXT NOT NULL,
        valor_promedio REAL NOT NULL,
        n_muestras     INTEGER DEFAULT 5,
        fuente         TXT DEFAULT 'simulacion' CHECK (fuente IN ('simulacion','modbus')),
        timestamp      TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    "CREATE INDEX IF NOT EXISTS idx_va_instrumento_ts ON valores_agregados (instrumento, timestamp)",
    "CREATE INDEX IF NOT EXISTS idx_va_ts ON valores_agregados (timestamp)",
    """CREATE TABLE IF NOT EXISTS historico_alarmas (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        instrumento TXT DEFAULT NULL,
        descripcion TXT DEFAULT NULL,
        unidad      TXT DEFAULT NULL,
        valor       REAL DEFAULT NULL,
        nivel       TXT DEFAULT NULL,
        sp_activo   REAL DEFAULT NULL,
        timestamp   TIMESTAMP NOT NULL DEFAULT NOW_
    )""",
    "CREATE INDEX IF NOT EXISTS idx_ha_ts ON historico_alarmas (timestamp)",
    "CREATE INDEX IF NOT EXISTS idx_ha_inst_ts ON historico_alarmas (instrumento, timestamp)",
]

# Tablas del esquema (se calculan del propio DDL para no mantener dos listas)
TABLES = tuple(sorted(
    re.match(r"CREATE TABLE IF NOT EXISTS (\w+)", s).group(1)
    for s in _SCHEMA if s.startswith("CREATE TABLE")))


def _expand(ddl: str) -> str:
    ddl = re.sub(r"\bTXT\b", "TEXT COLLATE NOCASE", ddl)
    return re.sub(r"\bNOW_\b", "(%s)" % _NOW_LOCAL, ddl)


# ──────────────────────────────────────────────────────────────────────────
# Datos por defecto (generados desde db_seed/seed_config.json de produccion).
# Se insertan con INSERT OR IGNORE: NUNCA pisan lo que el operador ya configuro.
# ──────────────────────────────────────────────────────────────────────────
_DEFAULT_ROWS = {'calibracion_config': {'cols': ['parametro', 'valor'],
                        'rows': [['r_AK_L', 1.5e-05], ['r_BK_L', 0.0], ['r_CK_L', 0.0], ['r_d_L', 0.025], ['r_D_Wedge', 52.5],
                                 ['r_D_wedge_gas', 52.5], ['r_h_wedge_gas', 1.0], ['r_k_mp', 1.3], ['r_K_wedge', 1.3], ['r_L', 0.6], ['r_m', 0.3],
                                 ['r_N_Tubos', 5.0]]},
 'calibracion_medidores': {'cols': ['tipo', 'parametro', 'valor'],
                           'rows': [['wedge_gas', 'r_D_wedge_gas', 52.5], ['wedge_gas', 'r_h_wedge_gas', 34.13], ['wedge_gas', 'r_k_mp', 1.1],
                                    ['wedge_crudo', 'r_D_Wedge', 52.5], ['wedge_crudo', 'r_m', 0.3], ['wedge_crudo', 'r_K_wedge', 1.15],
                                    ['laminar', 'r_d_L', 0.012], ['laminar', 'r_L', 1.5], ['laminar', 'r_N_Tubos', 120.0], ['laminar', 'r_AK_L', 1.0],
                                    ['laminar', 'r_BK_L', 0.5], ['laminar', 'r_CK_L', 0.2]]},
 'configuracion_actual': {'cols': ['instrumento', 'descripcion', 'modo', 'PV', 'CV', 'SP', 'CV_manual', 'SP_manual', 'Kp', 'Ki', 'Kd', 'activo'],
                          'rows': [['PIC-01', 'Control de Presión - Válvula Gas PCV-01', 'Manual', 0.0, 0.0, 50.0, 40.0, 0.0, 1.0, 0.1, 0.0, 1],
                                   ['LIC-01', 'Control de Nivel - Válvula Crudo LCV-01', 'Manual', 0.0, 0.0, 50.0, 10.0, 0.0, 1.0, 0.1, 0.0, 1]]},
 'daq_ao_config': {'cols': ['channel_addr', 'v_name', 'description', 'scale_min', 'scale_max', 'enabled', 'modbus_addr'],
                   'rows': [[0, 'r_Local_2_O_Ch0Data', 'LCV-01 Válvula Nivel   [AO CH0]', 4000.0, 20000.0, 1, 32],
                            [1, 'r_Local_2_O_Ch1Data', 'PCV-01 Válvula Presión [AO CH1]', 4000.0, 20000.0, 1, 33]]},
 'daq_channel_config': {'cols': ['channel_addr', 'v_name', 'description', 'scale', 'eu_min', 'eu_max', 'enabled', 'modbus_addr'],
                        'rows': [[0, 'r_Local_2_I_Ch0Data', 'LIT-01 Transmisor de Nivel', 1000.0, 4.0, 20.0, 0, 0],
                                 [1, 'r_Local_2_I_Ch1Data', 'FT-01 Caudal (DP Baja)', 1000.0, 4.0, 20.0, 1, 1],
                                 [2, 'r_Local_2_I_Ch2Data', 'VORTEX_Q_01 Caudal Gas', 1000.0, 4.0, 20.0, 1, 3],
                                 [3, 'r_Local_2_I_Ch3Data', 'FT-04 Caudal (DP Alta)', 1000.0, 4.0, 20.0, 0, 4],
                                 [4, 'r_Local_4_I_Ch0Data', 'FT-02 DP Wedge', 1000.0, 4.0, 20.0, 1, 5],
                                 [5, 'r_Local_4_I_Ch1Data', 'PT-02 Presion Aceite', 1000.0, 4.0, 20.0, 1, 5]]},
 'daq_connection_config': {'cols': ['id', 'port', 'baudrate', 'bytesize', 'parity', 'stopbits', 'timeout_ms', 'slave_id'],
                           'rows': [[1, 'COM3', 9600, 8, 'N', 1, 80, 1]]},
 'hart_channel_config': {'cols': ['channel_idx', 'v_name', 'description', 'hart_device_index', 'hart_device_address', 'slave_id', 'enabled',
                                  'instrument_type'],
                         'rows': [[0, 'HART_CH0', 'Medidor Laminar (LAMINAR A)', 2, 2, 2, 1, 'LAMINAR_A'],
                                  [1, 'HART_CH1', 'Medidor tipo Cu├▒a (Wedge) L├¡quido', 3, 3, 3, 1, 'WEDGE_LIQ'],
                                  [2, 'HART_CH2', 'Medidor tipo Cu├▒a (Wedge) Gas', 0, 0, 0, 1, 'WEDGE_GAS'],
                                  [3, 'HART_CH1', 'Medidor Laminar (LAMINAR B)', 0, 0, 0, 1, 'LAMINAR_B'],
                                  [4, 'HART_CH4', 'Nivel Separador (LIT-01)', 0, 0, 0, 0, 'NIVEL'],
                                  [5, 'HART_CH5', 'Corte de agua ', 5, 5, 5, 1, 'CORTE_AGUA'],
                                  [6, 'HART_CH6', 'Nivel Auxiliar', 6, 7, 7, 1, 'NIVEL_AUXILIAR'],
                                  [7, 'HART_CH7', 'Instrumento HART 8', 7, 8, 8, 0, 'NONE'],
                                  [8, 'HART_CH8', 'Instrumento HART 9', 8, 9, 9, 0, 'NONE'],
                                  [9, 'HART_CH9', 'Instrumento HART 10', 9, 10, 10, 0, 'NONE'],
                                  [10, 'HART_CH10', 'Instrumento HART 11', 10, 11, 11, 0, 'NONE'],
                                  [11, 'HART_CH11', 'Instrumento HART 12', 11, 12, 12, 0, 'NONE'],
                                  [12, 'HART_CH12', 'Instrumento HART 13', 12, 13, 13, 0, 'NONE'],
                                  [13, 'HART_CH13', 'Instrumento HART 14', 13, 14, 14, 0, 'NONE'],
                                  [14, 'HART_CH14', 'Instrumento HART 15', 14, 15, 15, 0, 'NONE']]},
 'instrument_selection_config': {'cols': ['id', 'b_Control_PID_Gas', 'b_PID_POSIC_SW', 'b_Sw_Wedge_Gas', 'b_SW_DIL_MEDIDO_CALC', 'b_Sw_Wedge_Gas_2',
                                          'b_SEL_LAMINAR', 'b_SEL_T_baja', 'b_sw_AM_Laminar_Wedge_x', 'b_sw_AM_Laminar_Wedge_y',
                                          'b_sel_tipo_instrum_dil', 'b_AUTO_GAS_01', 'b_SEL_VLV_GAS_01', 'b_DESHABILITA_PID'],
                                 'rows': [[1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0]]},
 'propiedades_config': {'cols': ['parametro', 'valor'],
                        'rows': [['r_API_1', 45.0], ['r_API_2', 22.0], ['r_API_formacion_BM', 0.0], ['r_A_ds', 0.3265], ['r_Bo', 0.983213],
                                 ['r_Bo2', 1.0], ['r_B_ds', -1.07], ['r_caudal_dil_BM', 10.0], ['r_C_ds', -0.5339], ['r_D_ds', 0.01569],
                                 ['r_d_D_ref', 0.85], ['r_d_Gas', -3.81674], ['r_d_Oil_ref', 0.985], ['r_E_ds', -0.05165], ['r_PA', 14.7],
                                 ['r_Pc_Gas', 667.8], ['r_RE_L_M', 0.0], ['r_RE_W_M', 0.0], ['r_Rso_PT', 0.0], ['r_Rso_PT2', 0.0], ['r_R_gas', 8.314],
                                 ['r_T_Yac_C', 0.0], ['r_yg', 0.7]]},
 'pvt_config': {'cols': ['parametro', 'valor'],
                'rows': [['r_apiDil_real', 30.7], ['r_apiDil_teo', 30.7], ['r_apiForm_real', 9.3], ['r_apiForm_teo', 9.3], ['r_apiMez_real', 26.0],
                         ['r_apiMez_teo', 25.8], ['r_Bo', 1.1158975155961754], ['r_qAgua_real', 450.0], ['r_qAgua_teo', 440.0], ['r_qDil_real', 0.0],
                         ['r_qDil_teo', 0.0], ['r_qNetDil_real', 1500.0], ['r_qNetDil_teo', 1480.0], ['r_qNet_real', 1500.0], ['r_qNet_teo', 1480.0],
                         ['r_qTotal_real', 1950.0], ['r_qTotal_teo', 1920.0], ['r_Rso_PT', 120.0], ['r_T_Yac_F', 150.0]]},
 'tabla_configuracion_alarma': {'cols': ['instrumento', 'descripcion', 'unidad', 'minimo', 'maximo', 'SP_HH', 'SP_H', 'SP_L', 'SP_LL', 'DB', 'RAW_H',
                                         'RAW_L', 'modo_manual', 'valor_manual'],
                                'rows': [['FI-03', 'Caudal de Gas (FIT-03)', 'MSCFD', 0.0, 250.0, 230.0, 200.0, 5.0, -1.0, 1.0, None, None, 0, None],
                                         ['PI-01', 'Presión de Gas (PIT-01)', 'PSIG', 0.0, 600.0, 580.0, 550.0, 20.0, 10.0, 2.0, None, None, 0, None],
                                         ['TI-01', 'Temp. Crudo / Wedge (TIT-01)', '°C', 0.0, 100.0, 95.0, 90.0, 5.0, 2.0, 1.0, None, None, 0, None],
                                         ['LI-01', 'Nivel Separador (LIT-001)', '%', None, None, None, None, None, None, 2.0, None, None, 0, None],
                                         ['PDI-01', 'DP Laminar A (PDT-01)', 'inH2O', 0.0, 1000.0, 950.0, 900.0, 10.0, 5.0, 2.0, None, None, 0, None],
                                         ['PDI-03', 'DP Laminar B (PDT-03)', 'inH2O', 0.0, 1000.0, 950.0, 900.0, 10.0, 5.0, 2.0, None, None, 0, None],
                                         ['PDI-02', 'DP Wedge Líquido (PDT-02)', 'inH2O', 0.0, 250.0, 240.0, 220.0, 5.0, 2.0, 1.0, None, None, 0,
                                          None],
                                         ['TI-02', 'Temp. Gas (TIT-02)', '°C', 0.0, 100.0, 95.0, 90.0, 5.0, 2.0, 1.0, None, None, 0, None],
                                         ['GAS-01', 'Fracción Gas Void – GVF', '%', 0.0, 100.0, 95.0, 90.0, 5.0, 2.0, 1.0, None, None, 0, None],
                                         ['VI-01', 'Viscosidad Crudo (VIT-01)', 'CP', -2.0, 10.0, 9.5, 9.0, 0.5, 0.2, 0.1, None, None, 0, None],
                                         ['WC', 'Corte de Agua (r_WC)', '%', 0.0, 100.0, 95.0, 90.0, 5.0, 2.0, 1.0, None, None, 0, None],
                                         ['NIV-AUX', 'Nivel Auxiliar (r_nivel_aux)', '%', 0.0, 100.0, 95.0, 90.0, 5.0, 2.0, 2.0, 60.0, 0.0, 0, None],
                                         ['PDI-04', 'DP Gas (r_DP_gas)', 'inH2O', 0.0, 250.0, 240.0, 220.0, 5.0, 2.0, 1.0, None, None, 0, None],
                                         ['PI-02', 'Presión de Crudo (r_P_Oil)', 'PSIG', 0.0, 600.0, 580.0, 550.0, 20.0, 10.0, 2.0, None, None, 0, None]]}}

_DEFAULT_USERS = [
    ("admin", "pbkdf2:sha256:260000$admin123", "admin", 1),
    ("operador", "pbkdf2:sha256:260000$oper456", "operador", 1),
]

# Tablas del seed JSON que NUNCA se restauran con datos (igual que db_bootstrap)
_SEED_NODATA = {"usuarios", "historico_alarmas", "historico_pruebas", "prueba_configuracion", "prueba_pozo"}
_SEED_TIMESERIES = {"lecturas_proceso", "valores_agregados"}
# Tablas "catalogo": se completan las filas que falten aunque la tabla no este vacia
_SEED_MERGE = {
    "tabla_configuracion_alarma", "hart_channel_config", "configuracion_actual", "propiedades_config",
    "daq_channel_config", "daq_ao_config", "daq_connection_config", "instrument_selection_config",
    "pvt_balance_config", "pvt_config", "calibracion_config",
}


def _seed_value(v):
    if isinstance(v, dict) and "$" in v:
        k = v["$"]
        if k == "dec":
            return float(v["v"])
        if k == "b64":
            import base64
            return base64.b64decode(v["v"])
        return v["v"]
    return v


def seed_from_json(raw: sqlite3.Connection, path: str) -> dict:
    """Completa tablas desde un seed JSON de db_bootstrap (config de produccion)."""
    report = {}
    try:
        with open(path, "rb") as f:
            snap = json.loads(f.read().decode("utf-8"))
        tables = snap["tables"]
    except Exception as e:
        log.warning("Seed JSON ilegible (%s): %s", path, e)
        return report
    for name, t in tables.items():
        if name in _SEED_NODATA or name in _SEED_TIMESERIES or not t.get("rows") or not _table_exists(raw, name):
            continue
        has_rows = raw.execute('SELECT 1 FROM "%s" LIMIT 1' % name).fetchone() is not None
        if has_rows and name not in _SEED_MERGE:
            continue
        have = {c[1] for c in _table_columns(raw, name)}
        cols = [c for c in t["columns"] if c in have and c != "updated_at"]
        idx = [i for i, c in enumerate(t["columns"]) if c in cols]
        sql = 'INSERT OR IGNORE INTO "%s" (%s) VALUES (%s)' % (
            name, ",".join('"%s"' % c for c in cols), ",".join("?" * len(cols)))
        n0 = raw.total_changes
        raw.executemany(sql, [tuple(_seed_value(r[i]) for i in idx) for r in t["rows"]])
        report[name] = raw.total_changes - n0
    return report


# ──────────────────────────────────────────────────────────────────────────
# init_db / backup_db
# ──────────────────────────────────────────────────────────────────────────
def init_db(seed_path=None) -> dict:
    """Crea (si faltan) tablas, indices, triggers y datos por defecto.  Idempotente."""
    report = {"created_tables": [], "seeded": {}}
    raw = _POOL.acquire()
    try:
        before = {r[0] for r in raw.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        for ddl in _SCHEMA:
            raw.execute(_expand(ddl))
        # Emulacion de "ON UPDATE CURRENT_TIMESTAMP" de MySQL
        for (tname,) in raw.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall():
            if tname.startswith("sqlite_"):
                continue
            if any(c[1].lower() == "updated_at" for c in _table_columns(raw, tname)):
                raw.execute(_updated_at_trigger(tname))
        report["created_tables"] = sorted(set(TABLES) - before)

        for table, spec in _DEFAULT_ROWS.items():
            cols = spec["cols"]
            sql = 'INSERT OR IGNORE INTO "%s" (%s) VALUES (%s)' % (
                table, ",".join('"%s"' % c for c in cols), ",".join("?" * len(cols)))
            n0 = raw.total_changes
            raw.executemany(sql, [tuple(r) for r in spec["rows"]])
            report["seeded"][table] = raw.total_changes - n0
        raw.execute("INSERT OR IGNORE INTO pvt_balance_config (id, pvt_mode, bo) VALUES (1, 0, 1.0)")
        raw.executemany(
            "INSERT OR IGNORE INTO usuarios (username, password_hash, rol, activo) VALUES (?,?,?,?)", _DEFAULT_USERS)
        if seed_path and os.path.isfile(seed_path):
            report["seed_json"] = seed_from_json(raw, seed_path)
        raw.execute("PRAGMA user_version=%d" % SCHEMA_VERSION)
        raw.commit()
    except Exception:
        raw.rollback()
        raise
    finally:
        _POOL.release(raw)
    if report["created_tables"]:
        log.info("SQLite init_db: tablas creadas: %s", ", ".join(report["created_tables"]))
    return report


def integrity_check(path=None):
    """-> (ok: bool, detalle: str).  Usa PRAGMA integrity_check."""
    path = path or DB_PATH
    if not os.path.isfile(path):
        return False, "no existe"
    try:
        c = sqlite3.connect(path, timeout=BUSY_TIMEOUT_S)
        try:
            rows = c.execute("PRAGMA integrity_check").fetchall()
        finally:
            c.close()
        ok = len(rows) == 1 and str(rows[0][0]).lower() == "ok"
        return ok, "; ".join(str(r[0]) for r in rows[:5])
    except sqlite3.DatabaseError as e:
        return False, str(e)


def _list_backups():
    return sorted(glob.glob(os.path.join(BACKUP_DIR, "x4_backup_*.db")))


def _prune(pattern: str, keep: int):
    files = sorted(glob.glob(pattern))
    for old in files[:-keep] if keep > 0 else files:
        try:
            os.remove(old)
        except OSError:
            pass


def _recover_from_backup():
    """x4.db corrupta: cuarentena + restaura el respaldo valido mas reciente."""
    reset_pool()
    stamp = time.strftime("%Y%m%d_%H%M%S")
    qdir = os.path.join(BACKUP_DIR, "corrupt")
    os.makedirs(qdir, exist_ok=True)
    for suffix in ("", "-wal", "-shm"):
        src = DB_PATH + suffix
        if os.path.exists(src):
            try:
                shutil.move(src, os.path.join(qdir, "x4_CORRUPT_%s.db%s" % (stamp, suffix)))
            except OSError as e:
                log.error("No se pudo poner en cuarentena %s: %s", src, e)
    _prune(os.path.join(qdir, "x4_CORRUPT_*.db"), CORRUPT_KEEP)
    for cand in reversed(_list_backups()):
        ok, _ = integrity_check(cand)
        if ok:
            shutil.copy2(cand, DB_PATH)
            log.warning("x4.db RESTAURADA desde el respaldo %s", os.path.basename(cand))
            return cand
    log.error("No hay respaldo valido: se creara una BD nueva desde los valores por defecto.")
    return None


def backup_db(keep: int = BACKUP_KEEP):
    """Respaldo seguro al arrancar.  Devuelve la ruta del respaldo o None.

    * Si x4.db existe y pasa ``PRAGMA integrity_check`` -> copia con ``Connection.backup()``
      (consistente aunque haya escritores) y conserva solo los ``keep`` ultimos.
    * Si NO la pasa -> cuarentena + restauracion del ultimo respaldo valido.
    """
    if not os.path.isfile(DB_PATH) or os.path.getsize(DB_PATH) == 0:
        return None
    ok, detail = integrity_check(DB_PATH)
    if not ok:
        log.error("x4.db NO pasa integrity_check (%s)", detail)
        _recover_from_backup()
        return None
    os.makedirs(BACKUP_DIR, exist_ok=True)
    final = os.path.join(BACKUP_DIR, "x4_backup_%s.db" % time.strftime("%Y%m%d_%H%M%S"))
    tmp = final + ".tmp"
    src = sqlite3.connect(DB_PATH, timeout=BUSY_TIMEOUT_S)
    dst = sqlite3.connect(tmp)
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()
    ok2, detail2 = integrity_check(tmp)
    if not ok2:
        log.error("El respaldo recien creado no es valido (%s); se descarta.", detail2)
        try:
            os.remove(tmp)
        except OSError:
            pass
        return None
    os.replace(tmp, final)                            # atomico: nunca queda un respaldo a medias
    _prune(os.path.join(BACKUP_DIR, "x4_backup_*.db"), keep)
    log.info("Respaldo creado: %s", final)
    return final


def startup(seed_path=None) -> dict:
    """Secuencia de arranque: respaldo/recuperacion -> init_db()."""
    report = {"db_path": DB_PATH, "backup": backup_db()}
    report.update(init_db(seed_path))
    c = get_connection()
    try:
        report["journal_mode"] = c._raw.execute("PRAGMA journal_mode").fetchone()[0]
        report["synchronous"] = c._raw.execute("PRAGMA synchronous").fetchone()[0]
        report["foreign_keys"] = c._raw.execute("PRAGMA foreign_keys").fetchone()[0]
    finally:
        c.close()
    return report


# ──────────────────────────────────────────────────────────────────────────
# CLI
# ──────────────────────────────────────────────────────────────────────────
def _main(argv):
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
    cmd = argv[1] if len(argv) > 1 else "init"
    if cmd == "check":
        print(integrity_check())
    elif cmd == "backup":
        print(backup_db())
    elif cmd == "tables":
        c = get_connection()
        try:
            cur = c.cursor(dictionary=True)
            for t in TABLES:
                cur.execute("SELECT COUNT(*) AS n FROM %s" % t)
                print("%-30s %s" % (t, cur.fetchone()["n"]))
        finally:
            c.close()
    elif cmd == "show" and len(argv) > 2:
        tname = argv[2]
        limit = int(argv[3]) if len(argv) > 3 else 20
        c = get_connection()
        try:
            cur = c.cursor(dictionary=True)
            cur.execute(f"SELECT * FROM {tname} ORDER BY rowid DESC LIMIT %s", (limit,))
            rows = cur.fetchall()
            print(f"=== {tname} (ultimas {len(rows)} filas) ===")
            for r in rows:
                print(json.dumps(r, ensure_ascii=False, default=json_default))
        finally:
            c.close()
    elif cmd == "watch":
        sec = float(argv[2]) if len(argv) > 2 else 2.0
        print(f"Monitoreando {DB_PATH} cada {sec}s (Ctrl+C para salir)...")
        try:
            while True:
                c = get_connection()
                try:
                    cur = c.cursor(dictionary=True)
                    cur.execute("SELECT COUNT(*) AS n, MAX(timestamp) AS ts FROM lecturas_proceso")
                    lp = cur.fetchone()
                    cur.execute("SELECT COUNT(*) AS n, MAX(timestamp) AS ts FROM historico_alarmas")
                    ha = cur.fetchone()
                    cur.execute("SELECT instrumento, modo, ROUND(PV,2) AS PV, ROUND(CV,2) AS CV, ROUND(SP,2) AS SP, updated_at FROM configuracion_actual")
                    pids = cur.fetchall()
                    print(f"[{time.strftime('%H:%M:%S')}] lecturas_proceso={lp['n']} (ult={lp['ts']}) | alarmas={ha['n']} | PID={json.dumps(pids, default=json_default)}")
                finally:
                    c.close()
                time.sleep(sec)
        except KeyboardInterrupt:
            pass
    else:
        seed = os.path.join(APP_DIR, "db_seed", "seed_config.json")
        print(json.dumps(startup(seed if os.path.isfile(seed) else None), indent=2, default=str))


if __name__ == "__main__":
    _main(sys.argv)
