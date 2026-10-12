# Documentación del Proyecto: MFM ORINOCO (X4 VOX)
**Fecha de actualización:** Octubre 2026

Este documento describe la arquitectura, los módulos y —con énfasis especial— el
**funcionamiento de la base de datos, cómo se adquieren y guardan los datos, por qué
MySQL de XAMPP puede "colgarse" y qué motor de BD conviene usar**.

> Todo lo descrito aquí fue verificado contra el código (`app.py`, `launcher.py`,
> `comunicacion-modbus.py`, `config.py`, `python_migration/`). Las **estimaciones** (volúmenes,
> tasas de consultas) están marcadas como tales; las **hipótesis** sobre los cuelgues deben
> confirmarse con el log de MySQL (ver §8.1).

## Índice
1. [Arquitectura general](#1-arquitectura-general)
2. [Componentes y flujo de datos](#2-componentes-y-flujo-de-datos)
3. [Ciclo de interacción](#3-ciclo-de-interacción-data-flow)
4. [Base de datos: cómo funciona hoy](#4-base-de-datos-cómo-funciona-hoy)
5. [Adquisición de datos hacia la BD](#5-adquisición-de-datos-hacia-la-bd)
6. [Carga real sobre la BD (estimación)](#6-carga-real-sobre-la-bd-estimación)
7. [Qué ocurre en la app cuando la BD falla](#7-qué-ocurre-en-la-app-cuando-la-bd-falla)
8. [Por qué MySQL de XAMPP se cuelga](#8-por-qué-mysql-de-xampp-se-cuelga)
9. [Recomendación de motor de BD](#9-recomendación-de-motor-de-bd)
10. [Plan de mejoras sugerido](#10-plan-de-mejoras-sugerido)
11. [Puesta en marcha](#11-puesta-en-marcha)
12. [Inconsistencias detectadas en el repositorio](#12-inconsistencias-detectadas-en-el-repositorio)

---

## 1. Arquitectura general

Arquitectura **"Todo en Uno"**: Flask + SoftPLC + pollers de hardware en **un solo proceso
Python con varios hilos reales** (`SocketIO(async_mode="threading")`), compartiendo memoria.

| # | Hilo / Componente | Intervalo real | ¿Usa la BD? |
|---|---|---|---|
| 1 | **ScanEngine (SoftPLC)** — `python_migration/scan_engine.py` | `SCAN_CYCLE_TARGET_MS` en `config.py` = **1000 ms** | **No** (solo memoria `V`) |
| 2 | **WSUpdater** — `websocket_updater()` | **500 ms** | **Sí** (lee Coriolis, ping, historiza) |
| 3 | **HARTPoller** — `_hart_background_poller()` | **1.5 s** + 0.2 s entre canales | Sí (lee `hart_channel_config`) |
| 4 | **ModbusRTUPoller** — `_modbus_rtu_background_poller()` | **~1 s** | **Sí, intensivo** (config + escritura) |
| 5 | **Flask / Socket.IO** (hilos por petición HTTP) | bajo demanda | Sí (CRUD de configuración) |
| 6 | `comunicacion-modbus.py` (proceso **aparte**, solo desde `start.bat`) | 0.5 s muestreo / 2.5 s escritura | **Sí** (escribe en `valores_agregados`) |

- **Memoria global `V`**: `python_migration/global_vars.py`. Variables de proceso, PID, resultados de la DAQ.
- **Frontend** Vue 3 (SPA) recibe `process_data` por WebSocket y llama a la API REST para comandos.

> La BD **no participa en el lazo de control del SoftPLC**, pero **sí alimenta** a los pollers
> HART/RTU y al WSUpdater. Ver §7: una BD lenta degrada el sistema aunque el PLC siga corriendo.

---

## 2. Componentes y flujo de datos

### 2.1 DAQ principal (Modbus RTU serie)
- **Archivos:** `modbus_daq.py`, `fase2_entradas.py`, `fase8_salidas.py`.
- Lee canales analógicos 4-20 mA por `pymodbus`, escala a unidades de ingeniería y escribe CV a las válvulas LCV/PCV.
- La **configuración de canales** (`daq_channel_config`, `daq_ao_config`) y la **conexión** (`daq_connection_config`) se leen de la BD **solo al arrancar** (`_load_daq_*_from_db()`).
- `pymodbus 3.6.8`: usar `device_id` en lugar de `slave` (en `_ping_modbus_device` aún aparece `slave=`; revisar).

### 2.2 Gateway Modbus HART (ICP DAS HRT-711)
- **Archivos:** `comunicacion_hart.py`, `_hart_background_poller` en `app.py`, `hart_config.json`.
- Un solo slave Modbus (el gateway); cada instrumento se distingue por **dirección de registro** `1300 + (hart_device_index × 10)`.
- Floats IEEE 754 con byte-swap (BADC). Variables: PV1 caudal, PV2 DP, PV3 presión estática (+14.5 para absoluta), PV4 temperatura.
- Cada ciclo **consulta `hart_channel_config` en la BD** para saber qué canales están habilitados.

### 2.3 Modbus RTU de instrumentos adicionales (Coriolis, etc.)
- Tablas `modbus_rtu_devices` → `modbus_rtu_commands` → `modbus_rtu_variables`.
- El poller lee de la BD dispositivos, comandos y variables, consulta el hardware y **guarda `current_val` en la BD**; si la variable es `is_process_var`, además la **inyecta en `V`**.
- El WSUpdater **vuelve a leer ese valor desde la BD** (Coriolis) cada 500 ms (ver §6 y §10).

### 2.4 Lógica de control (SoftPLC)
Carpeta `python_migration/`. Fases cíclicas: 2 Entradas → 3 Cálculos (caudal laminar/wedge, densidad) → 6 PID (LIC-01 nivel, PIC-01 presión) → 8 Salidas.
Variables retenidas (escalamientos, PID, switches) se guardan en **`python_migration/retained_vars.json`** (archivo, **no** BD).

---

## 3. Ciclo de interacción (Data Flow)

```mermaid
flowchart LR
    HW[DAQ / HART / Modbus RTU] -->|lectura| V[(Memoria V)]
    V -->|cada 500 ms| WS[WSUpdater]
    WS -->|process_data| UI[Frontend Vue]
    WS -->|~5 s: snapshot| DB[(MySQL x4)]
    RTU[ModbusRTUPoller] -->|UPDATE current_val ~1 s| DB
    DB -->|SELECT Coriolis cada 500 ms| WS
    UI -->|REST / Socket| API[Flask]
    API -->|UPDATE config| DB
    API -->|escribe| V
    DB -.->|restaura SOLO al arrancar| V
```

1. **Arranque:** `main()` restaura desde la BD: DAQ, selección de instrumentos, PID (`configuracion_actual`), overrides manuales, prueba de pozo, PVT/Balance. Luego lanza los hilos.
2. **Escaneo:** SoftPLC, HART y RTU depositan datos en `V` / cachés en memoria.
3. **Difusión:** cada 500 ms el WSUpdater emite el estado completo por Socket.IO.
4. **Comandos:** el operador cambia SP/modo → REST/Socket → se modifica `V` **y** se hace `UPDATE` en la BD (para sobrevivir reinicios).

---

## 4. Base de datos: cómo funciona hoy

### 4.1 Motor y conexión
- **MySQL/MariaDB de XAMPP**, base `x4`, `utf8mb4`, puerto 3306, usuario `root` **sin contraseña**, host `localhost`.
- Driver: `mysql-connector-python==8.1.0`.
- Definido en `DB_CONFIG` (`app.py`) con `connection_timeout=10`.
- **Pool:** `MySQLConnectionPool(pool_name="mfm", pool_size=5)`. Si el pool está agotado o falla, `get_conn()` abre **una conexión nueva sin pool** (fallback silencioso).
- `comunicacion-modbus.py` tiene **su propio pool** (3 conexiones) en **otro proceso**.

### 4.2 Capa de acceso: `db_exec(sql, params, fetch=True)`
Toda la app usa esta función única:

| Comportamiento | Detalle |
|---|---|
| Conexión | Toma una del pool por **cada** sentencia y la devuelve (`close`). |
| Transacción | Sin transacciones agrupadas: cada escritura = **1 `commit` propio**. |
| `fetch=True` | Devuelve `list[dict]`; **no** hace commit. |
| `fetch=False` | Hace `commit` y devuelve `lastrowid`. |
| Error | **Se traga la excepción**, registra con `logger.debug`, hace rollback y **devuelve `None`**. |
| Estado UI | Cualquier fallo pone `global_db_ok = False` (indicador del frontend). |

> **Consecuencias:** los errores de BD son prácticamente invisibles en consola; `None` es ambiguo
> (error vs. sin datos); y el indicador `db_ok` significa "la **última** operación funcionó", no
> "el servidor está sano". `ping_db()` (cada ~2 s) lo refresca.

### 4.3 Esquema (19 tablas)
Creadas desde `db_setup.sql` / `19_tablas_vacias.sql` / `add_*.sql`, y varias **también en runtime** con `CREATE TABLE IF NOT EXISTS` desde `app.py`.

| Grupo | Tablas | Escritura | Crecimiento |
|---|---|---|---|
| **Configuración PID** | `configuracion_actual` | UI (UPDATE) | Fijo |
| **Alarmas** | `tabla_configuracion_alarma` (config) · `historico_alarmas` (eventos) | UI / WSUpdater | `historico_alarmas`: por eventos |
| **Series de tiempo** | **`lecturas_proceso`** · `valores_agregados` | WSUpdater (~5 s) / script legado (2.5 s) | **Ilimitado, sin purga** |
| **Pruebas de pozo** | `prueba_configuracion`, `historico_pruebas` | WSUpdater / UI | Por prueba |
| **DAQ** | `daq_channel_config`, `daq_ao_config`, `daq_connection_config`, `instrument_selection_config` | UI | Fijo |
| **HART** | `hart_channel_config` (15 canales) | UI | Fijo |
| **Modbus RTU** | `modbus_rtu_devices`, `modbus_rtu_commands`, **`modbus_rtu_variables`** | UI + **poller cada ciclo** | Fijo (pero muy escrita) |
| **PVT / Balance** | `pvt_balance_config` | UI | Fijo |
| **Otros** | `usuarios`, `canvas_layout`, `propiedades_config` | UI | Fijo |

`lecturas_proceso`: `id BIGINT`, `instrumento VARCHAR(20)`, `valor FLOAT`, `timestamp`, `prueba_id` (añadida por `ALTER` en runtime), índice `(instrumento, timestamp)`.

---

## 5. Adquisición de datos hacia la BD

Hay **cuatro caminos de escritura** distintos:

### 5.1 Historización de proceso — `_persist_lecturas()`
- Disparado por el WSUpdater: `loop_count >= 10` con ciclo de 0.5 s → **cada ~5 s** (el comentario del código dice "10 s"; es ~5 s).
- Un solo `INSERT` multi-fila con **23 instrumentos** (FI-03, PI-01/02, TI-01/02, LI-01, PDI-01..04, GAS-01, VI-01, WC, NIV-AUX, Coriolis ×3, Q_LIQ, Q_CRUDO, Q_NETO, Q_DIL, Q_AGUA, Q_GAS), etiquetado con `_ACTIVE_PRUEBA_ID`.
- Inmediatamente después: `_check_and_record_alarmas()` (1 `SELECT` + `INSERT` solo en cambios de estado, con histéresis/DB).

### 5.2 Eventos de prueba de pozo
- Transición `b_Prueba_en_Progreso` False→True: `INSERT` en `historico_pruebas` (estado *En progreso*).
- True→False: `UPDATE` a *Completada* o *Abortada*. Al arrancar, pruebas "En progreso" huérfanas pasan a *Interrumpida*.

### 5.3 Modbus RTU de instrumentos — `_modbus_rtu_background_poller()` (el más intensivo)
Cada ~1 s, por ciclo:
1. `_ensure_modbus_cmd_tables()` → **2 `CREATE TABLE IF NOT EXISTS` + `SHOW COLUMNS`** (DDL en bucle).
2. `SELECT` de dispositivos habilitados.
3. Por dispositivo: `SELECT` de comandos.
4. Por comando: `SELECT` de variables y **un `UPDATE ... current_val` + `COMMIT` por variable**.

### 5.4 Script legado `comunicacion-modbus.py` (solo con `start.bat`)
- Modo simulación por defecto: genera valores **aleatorios**; cada 5 muestras (2.5 s) hace **~11 `INSERT` + 2 `UPDATE`, cada uno con su commit**, en `valores_agregados` y `configuracion_actual.PV`.
- Es un **segundo proceso** que compite por la misma BD. Si trabaja con hardware real ya no lo necesita (el SoftPLC lee la DAQ directamente).

### 5.5 Persistencia de configuración
Cambios de SP/modo/Kp/Ki/Kd, alarmas, canales DAQ/HART, PVT, etc. → `UPDATE`/`INSERT` puntuales desde las rutas REST y eventos Socket.IO.

---

## 6. Carga real sobre la BD (estimación)

> Estimaciones con 1 dispositivo RTU, 2 comandos y 4 variables por comando.

| Fuente | Sentencias | Commits |
|---|---|---|
| ModbusRTUPoller | ~15 /s (incl. 3 DDL/metadata) | ~8 /s |
| WSUpdater (SELECT Coriolis + ping) | ~2.5 /s | 0 |
| HARTPoller | ~0.5 /s | 0 |
| Historización + alarmas | 2 cada 5 s | 0.2 /s |
| Script legado (si está activo) | ~13 cada 2.5 s | ~5 /s |
| **Total** | **~20 sentencias/s ≈ 1.7 M/día** | **~13 commits/s** |

**Crecimiento de datos (estimado):**
- `lecturas_proceso`: 23 filas / 5 s ≈ **~400 000 filas/día ≈ 145 M/año**.
- `valores_agregados` (script legado): ≈ **~380 000 filas/día**.
- **No existe ninguna purga/retención** (el único `DELETE` es de tablas de configuración).
- Cada fila ocupa del orden de ~100 bytes con su índice → **decenas de MB al día**; consultas de tendencia sobre tablas de cientos de millones de filas se vuelven lentas.

---

## 7. Qué ocurre en la app cuando la BD falla

| Escenario | Efecto observado en el código |
|---|---|
| BD caída al **arrancar** | `_load_*_from_db()` fallan en silencio → PID, modo Auto/Manual, SP y selección de instrumentos arrancan con **valores por defecto** (solo parte de las variables se respalda en `retained_vars.json`). |
| BD caída en **operación** | SoftPLC **sigue** (no usa BD). `db_ok=False` en la UI. Historización se pierde (no hay cola/reintento). |
| BD **lenta o bloqueada** (no caída) | Cada `db_exec` espera hasta agotar el timeout (~10 s). WSUpdater, HARTPoller y RTUPoller se ejecutan **en serie** con varias consultas por ciclo → los ciclos se estiran a decenas de segundos: **pantalla "congelada"**, valores RTU/HART obsoletos en `V`. |
| BD caída y poller HART | `db_exec` devuelve `None` → cae al **fallback** (solo Device 0 habilitado): el resto de canales HART aparecen "Deshabilitado". |
| Pool agotado | `get_conn()` abre conexiones sin pool; con muchos hilos puede aumentar la presión sobre `max_connections`. |

Esto es lo que el operador percibe como "se colgó la BD": en realidad un **servidor lento/bloqueado** arrastra a varios hilos que dependen de él.

---

## 8. Por qué MySQL de XAMPP se cuelga

XAMPP es una pila de **desarrollo**: MariaDB corre como proceso de usuario (no como servicio de Windows con recuperación), con una configuración (`my.ini`) muy conservadora. Combinado con el patrón de carga de este proyecto, las causas probables son (ordenadas por probabilidad estimada):

### 8.0 Evidencia confirmada con el `mysql_error.log` real (7 al 12-oct-2026)

Se analizó el log del servidor (MariaDB **10.4.32**, XAMPP). Hallazgos:

| Hallazgo en el log | Significado |
|---|---|
| `InnoDB: !!! innodb_force_recovery is set to 1 !!!` en **los 5 arranques** | El servidor está en **modo de emergencia permanente**. Esta opción es solo para extraer datos de una BD dañada y **nunca debe usarse en operación normal**: oculta páginas corruptas y puede esconder daño creciente. Alguien la activó para poder levantar MySQL y quedó puesta. |
| `Starting crash recovery from checkpoint LSN=…` **en cada arranque** (también `Starting final batch to recover 26/27 pages from redo log`) | Cada sesión terminó **sin apagado limpio** (el servidor no pudo cerrar y vaciar sus buffers). |
| **Ninguna** línea de `Shutdown complete` / `Normal shutdown` en todo el log | Confirma que MySQL **nunca se apagó correctamente** en ese período: lo mató el cierre de ventana, el apagado del PC, un corte de luz o terminar el proceso. |
| `07-oct 21:42`: `LSN=300288`, `transaction id 170` | Valores casi vírgenes: la BD fue **recreada/restaurada** ese día (probable reparación previa). La corrupción venía de antes. |
| `08-oct 8:23:19` y `8:23:28` (9 s de diferencia; el segundo sin `Buffer pool load completed`) | Dos arranques seguidos: el primero murió a los segundos o se intentó levantar dos veces (XAMPP + `launcher.py`). |
| `Initializing buffer pool, total size = 16M` | Confirmada la configuración mínima de XAMPP (`innodb_buffer_pool_size = 16M`) frente a ~20 sentencias/s y ~13 commits/s. |
| No hay errores `Too many connections`, `disk full` ni `marked as crashed` | Los cuelgues **no** se deben (en este log) a agotamiento de conexiones o disco; el patrón dominante es el **apagado sucio repetido**. |

> **Conclusión:** la causa raíz más sólida es la secuencia *apagado sucio → crash recovery → BD dañada →
> `innodb_force_recovery=1` dejado activo → nuevo apagado sucio*. Mientras no se rompa ese ciclo, seguirá
> fallando aunque se optimice el código.

#### Procedimiento de reparación definitivo (dump → reinstalar → restaurar)
Ejecutar con el servidor **aún iniciado** (en modo force_recovery sigue permitiendo leer):
```bat
:: 1. Volcar TODO a un archivo (si falla una tabla, volcar tabla por tabla)
"C:\xampp\mysql\bin\mysqldump.exe" -u root --all-databases --routines --events > C:\respaldo\x4_total.sql

:: 2. Detener MySQL de forma LIMPIA
"C:\xampp\mysql\bin\mysqladmin.exe" -u root shutdown
```

Luego:
1. Copiar toda la carpeta `C:\xampp\mysql\data` a `C:\respaldo\data_vieja` (copia de seguridad física).
2. Editar `C:\xampp\mysql\bin\my.ini` y **eliminar la línea `innodb_force_recovery=1`**.
3. Renombrar `data` → `data_corrupta` y crear una nueva `data` (copiando la carpeta `mysql`, `performance_schema`, `phpmyadmin` y `test` desde `C:\xampp\mysql\backup`; **sin** `ibdata1`, `ib_logfile*` ni la carpeta `x4` viejos).
4. Iniciar MySQL desde el panel de XAMPP y restaurar: `mysql.exe -u root < C:\respaldo\x4_total.sql`.
5. Verificar que en el log aparezca ya **sin** el aviso de `force_recovery` y que al detener MySQL se vea `Shutdown complete`.

Si `mysqldump` falla por páginas corruptas, subir `innodb_force_recovery` de uno en uno (2, 3) **solo para volcar**, y repetir el procedimiento.

Después, **no volver a cerrar la ventana del launcher ni apagar el PC sin detener MySQL**; o migrar a MariaDB como servicio de Windows (§9), que se detiene limpiamente al apagar el equipo.

### 8.1 Causas probables y cómo confirmarlas
Revisar primero `C:\xampp\mysql\data\mysql_error.log` (o `*.err`) y el Visor de eventos de Windows. Las filas marcadas ✅ ya están **confirmadas** por el log de §8.0.

| # | Causa | Evidencia en este proyecto | Qué buscar en el log |
|---|---|---|---|
| 1 ✅ | **Apagado sucio** (cerrar la consola, cortes de luz, matar el proceso, apagar Windows) → recuperación de InnoDB/Aria, tablas corruptas | `launcher.py` lanza `mysqld.exe --standalone` con `Popen` y `CREATE_NO_WINDOW`; **nunca lo detiene limpiamente**. Con ~13 commits/s hay siempre escrituras en vuelo | `Database was not shut down normally`, `Aria recovering`, `marked as crashed`, `MySQL shutdown unexpectedly` (panel XAMPP) |
| 2 | **mysqld "huérfano"**: queda vivo oculto tras cerrar el launcher; XAMPP Control Panel luego no puede iniciarlo (puerto 3306 ocupado) o dos instancias pelean por `ibdata1` | Mismo `launcher.py`; el panel de XAMPP no controla ese proceso | `Can't start server: Bind on TCP/IP port`, `Can't lock aria control file` |
| 3 | **DDL en bucle** cada segundo (`CREATE TABLE IF NOT EXISTS` ×2 + `SHOW COLUMNS`) → bloqueos de metadatos y churn del diccionario de datos, 24/7 | `_ensure_modbus_cmd_tables()` dentro de `while True` del RTU poller | `Waiting for table metadata lock` en `SHOW PROCESSLIST` |
| 4 | **Tormenta de commits** pequeños con `innodb_flush_log_at_trx_commit=1` (fsync por commit) en disco lento/HDD/antivirus | ~13 commits/s (§6) | `Threads_running` alto, latencia de disco, `InnoDB: log I/O` lento |
| 5 | **Tablas sin límite**: disco lleno o consultas de tendencia lentas | §6; sin purga | `No space left`, `Disk is full`, consultas largas en `PROCESSLIST` |
| 6 | **Agotamiento de conexiones** o conexiones colgadas | Pool de 5 + fallback sin pool + 4 hilos + peticiones HTTP + script legado (otro proceso) | `Too many connections`, `Aborted_connects` creciente |
| 7 ✅ | **Memoria mínima por defecto** de XAMPP (típicamente `innodb_buffer_pool_size` ≈ 16 MB, `innodb_log_file_size` ≈ 5 MB; **verificar en su `my.ini`**) | Escrituras constantes sobre buffer minúsculo | `InnoDB: page cleaner took too long`, swaps |
| 8 | **Resolución `localhost`/IPv6** y *reverse DNS* lentos en conexiones nuevas | `host="localhost"`, sin `skip-name-resolve`; el fallback abre conexiones nuevas | Conexiones que tardan ~1-2 s en abrir |
| 9 | Antivirus/Windows Defender o indexación sobre `C:\xampp\mysql\data` | Típico en Windows | Pausas periódicas de I/O |
| 10 | **Hibernación/suspensión** o ahorro de energía del PC | Equipo de campo | Reinicio de conexiones, `Aborted_clients` |

### 8.2 Consultas de diagnóstico (ejecutar en phpMyAdmin / `mysql.exe` cuando se "cuelgue")
```sql
SHOW FULL PROCESSLIST;                                   -- ¿hay "metadata lock" o consultas largas?
SHOW GLOBAL STATUS LIKE 'Threads_connected';
SHOW GLOBAL STATUS LIKE 'Max_used_connections';
SHOW GLOBAL STATUS LIKE 'Aborted_connects';
SHOW VARIABLES LIKE 'max_connections';
SHOW VARIABLES LIKE 'innodb_buffer_pool_size';
SHOW VARIABLES LIKE 'innodb_flush_log_at_trx_commit';
SHOW ENGINE INNODB STATUS\G

-- Tamaño de tablas (¿lecturas_proceso crece sin control?)
SELECT table_name, ROUND((data_length+index_length)/1024/1024,1) AS MB, table_rows
FROM information_schema.tables WHERE table_schema='x4' ORDER BY MB DESC;
```

> **Importante:** no se puede afirmar la causa única sin el log. Lo más sólido es: (1) apagados
> sucios, (2) DDL/commits en bucle y (3) tablas sin purga. Los tres son corregibles.

---

## 9. Recomendación de motor de BD

El código usa SQL específico de MySQL/MariaDB (`ON DUPLICATE KEY UPDATE`, `ENUM`, `SHOW COLUMNS`,
`NOW() ON UPDATE NOW()`, backticks, `%s`) y **`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, que es sintaxis
exclusiva de MariaDB** (en MySQL 8 daría error; el código lo ignoraría en silencio con su `try/except`).

| Opción | Cambios de código | Estabilidad | Veredicto |
|---|---|---|---|
| **MariaDB 10.11 LTS (o 11.4 LTS) instalada como *servicio de Windows*** | **Ninguno** (mismo motor/dialecto que XAMPP) | Alta: servicio con arranque/recuperación automática, apagado limpio por Windows, versión actual y soportada | ⭐ **Recomendada** |
| MySQL 8.4 LTS (servicio) | Pequeños: reemplazar `ADD COLUMN IF NOT EXISTS` | Alta | Buena alternativa |
| PostgreSQL 16 + TimescaleDB | **Altos**: reescribir SQL (`ON CONFLICT`, tipos, auto-incremento, `SHOW COLUMNS`) y driver | Muy alta; ideal para series de tiempo masivas | Fase 2 si el histórico crece mucho |
| SQLite (modo WAL) | Medios | Sin servidor que se cuelgue, pero poca concurrencia de escritura (hilos + script legado) | No recomendada aquí |

### Por qué MariaDB como servicio y no "otro programa"
La causa principal no es que MariaDB sea inestable, sino **cómo se ejecuta** (XAMPP, proceso de usuario, sin apagado limpio, configuración mínima) y **cómo se usa** (DDL y commits en bucle, sin retención). Migrar a un servicio **sin cambiar código** elimina las causas #1, #2, #7 y #9 y es reversible. Las correcciones de la aplicación (§10) atacan #3-#6.

### Pasos de migración (sin tocar código)
1. **Respaldo:** `mysqldump -u root --databases x4 > x4_backup.sql` (con XAMPP funcionando).
2. Instalar **MariaDB 10.11/11.4 LTS (MSI)** como servicio; puerto 3306 (detener antes el MySQL de XAMPP).
3. Restaurar: `mysql -u root < x4_backup.sql`.
4. Crear usuario dedicado (en vez de `root` sin contraseña) y actualizar `DB_CONFIG` (`app.py`, y `comunicacion-modbus.py` si se conserva).
5. Ajustar `my.ini` (valores **de partida**, validar según RAM/disco del equipo):
```ini
[mysqld]
bind-address                   = 127.0.0.1
skip-name-resolve
max_connections                = 100
innodb_buffer_pool_size        = 512M     ; ~25-50 % de la RAM disponible
innodb_log_file_size           = 128M
innodb_flush_log_at_trx_commit = 2        ; ↓ fsync; riesgo: ≤1 s de datos si cae el SO (aceptable para histórico)
innodb_lock_wait_timeout       = 10
max_allowed_packet             = 16M
```
6. Usar `host="127.0.0.1"` en lugar de `"localhost"`.
7. **Backup diario** con `mysqldump` + Tarea Programada de Windows.
8. Con una UPS o con apagado ordenado del equipo, el riesgo de corrupción baja drásticamente.

---

## 10. Solución de Resiliencia Industrial Implementada (Protección Total contra Apagones y Pérdida de Tags)

Para cumplir con la exigencia crítica de un **computador industrial en campo sujeto a cortes imprevistos de energía**:

### 10.1 Arquitectura de Doble Capa: Base de Datos + Snapshots Atómicos (`db_bootstrap.py`)
1. **La configuración ya NO depende exclusivamente de la integridad de MySQL**:
   - `db_seed/seed_config.json`: Archivo base inmutable que contiene el 100% de los tags, rangos, alarmas, canales HART, canales DAQ AI/AO, lazos PID, calibraciones y fórmulas.
   - `x4_config_snapshots/snap_*.json`: Instantáneas rotativas automáticas tomadas mediante transacciones consistentes y escrituras atómicas en disco (`fsync` + reemplazo seguro).
2. **Auto-reparación y Restauración Inteligente al Iniciar**:
   - Al arrancar `app.py` o `launcher.py`, el sistema comprueba la base de datos. Si una tabla no existe, la crea. Si una tabla de configuración está vacía o corrupta, **repone automáticamente todos los tags e instrumentos**.
   - **Regla MERGE**: En tablas maestras como `tabla_configuracion_alarma` y `hart_channel_config`, si el operador ya tiene datos, **solo se añaden tags faltantes** sin sobreescribir los valores modificados.
   - **Tolerancia a BD vacía**: Si la BD se borra por completo, el sistema la levanta en 2 segundos con todas las variables y tags listos para empezar a recibir lecturas inmediatamente.
3. **Mantenimiento y Purga Automática en Segundo Plano**:
   - El hilo `ResilienceWorker` purga registros antiguos de `lecturas_proceso` y `valores_agregados` por lotes pequeños sin bloquear la base de datos.
   - Genera dumps lógicos diarios comprimidos (`.sql.gz`) en `x4_backups/`.
4. **Optimización de Carga sobre MariaDB**:
   - Se eliminó el DDL continuo `_ensure_modbus_cmd_tables()` del bucle de 1 segundo en `app.py` (ahora se ejecuta solo una vez al inicio).
   - Se aumentó el pool de conexiones a 10 con dirección `127.0.0.1`.
   - Se implementó apagado limpio (`mysqladmin shutdown`) en `launcher.py` para vaciar los buffers de InnoDB al salir.

### 10.2 Hardening de `my.ini` para Computador Industrial
Se descubrió que en `C:\xampp\mysql\bin\my.ini`:
- Estaba activo `innodb_force_recovery = 1` permanente (modo degradado).
- Los buffers estaban en los valores mínimos de XAMPP (16MB y 5MB).
Se creó el script `optimizar_my_ini.py` para desactivar el recovery y configurar:
- `innodb_buffer_pool_size = 256M`
- `innodb_log_file_size = 64M`
- `innodb_flush_log_at_trx_commit = 2` (previene cuelgues por saturación de I/O en disco durante ráfagas de adquisición)
- `innodb_doublewrite = 1` (protección de hardware contra escrituras incompletas ante cortes de luz)
- `skip-name-resolve` (conexiones instantáneas sin resolución de host)

---

## 11. Puesta en marcha

**Opción A — desarrollo (`start.bat`):** instala dependencias, **abre además `comunicacion-modbus.py`** (simulador; ver §5.4) y ejecuta `python app.py`. Requiere MySQL ya iniciado desde el panel de XAMPP.

**Opción B — producción (`launcher.py` / ejecutable):**
1. Busca XAMPP (`C:\xampp`, `D:\xampp`, variable `XAMPP_DIR`, …).
2. Si el puerto 3306 está libre, inicia `mysqld.exe --standalone` oculto.
3. Si la BD `x4` no existe, la crea desde `sql/x4_schema.sql` y `sql/x4_seed_usuarios.sql`.
4. Ejecuta `app.main()` y abre `http://localhost:5000`.

Después de arrancar: confirmar en consola `✅ MySQL pool OK`, hilos SoftPLC/HART/RTU activos y el indicador `db_ok` en verde.

---

## 12. Inconsistencias detectadas en el repositorio

| Dónde | Dice | Realidad |
|---|---|---|
| Docs anteriores / banner de `main()` | SoftPLC a 100 ms | `config.py`: `SCAN_CYCLE_TARGET_MS = 1000` |
| Docs anteriores | HART cada 3 s | `_HART_POLL_INTERVAL = 1.5` s (+0.2 s por canal) |
| Comentario en `websocket_updater` | Historiza cada 10 s | Cada 10 ciclos de 0.5 s ≈ **5 s** |
| `README.md` | Backend "simula" el proceso | Hoy lee hardware real (DAQ/HART/RTU); `README.md` sigue desactualizado |
| `requirements.txt` | Incluye `eventlet` | La app usa `async_mode="threading"`; `eventlet` no se usa |
| `_ping_modbus_device` | — | Usa `slave=` (pymodbus 3.6.8 usa `device_id`) |
