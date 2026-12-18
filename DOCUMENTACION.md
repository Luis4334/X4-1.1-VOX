# Documentación Técnica del Sistema — X4-1.1-VOX (MFM Orinoco)

**Actualizado:** Diciembre 2026  
**Versión operativa:** X4-1.1-VOX Portable / SQLite3 WAL (`launcher.py` + `db_sqlite.py` + `app.py`)

Este documento describe la arquitectura completa del sistema **MFM Orinoco (X4-1.1-VOX)**: hilos de ejecución en tiempo real, comunicaciones industriales (HART HRT-711, Modbus RTU, DAQ M-7026 y puente Modbus TCP Rubicon), base de datos autónoma **SQLite3 WAL**, manejo determinista de errores de comunicación (`ERR` / reseteo a `0`), personalización de reportes y empaquetado portable (`X4-VOX.exe`).

> Para instrucciones de uso en planta dirigidas al operador, consulte [`MANUAL_OPERADOR_X4_VOX.md`](MANUAL_OPERADOR_X4_VOX.md).

---

## 1. Arquitectura General y Hilos en Tiempo Real

Al iniciar (`launcher.py` / `X4-VOX.exe` o `app.py`), el sistema levanta cuatro hilos daemon coordinados dentro del proceso Python principal y, de forma opcional e independiente, el puente Modbus TCP hacia el PLC Rubicon:

| Componente / Hilo | Cadencia / Activación | Archivo Principal | Acceso a BD | Función |
|---|---|---|---|---|
| **Hilo 1 — `ScanEngine` (SoftPLC)** | Ciclo fijo **1000 ms (1 s)** (`SCAN_CYCLE_TARGET_MS`) | `python_migration/scan_engine.py` | Ninguno directo | Ejecuta fases 1–9 (escalamiento, densidades, caudales, pruebas, PID `PIC-01`/`LIC-01`, salidas AO). |
| **Hilo 2 — `WSUpdater`** | Emisión `process_data` cada **250 ms** | `app.py` (`websocket_updater`) | Ligero: `ping_db()` cada ~2 s (8 ciclos); `_persist_lecturas()` + `_check_and_record_alarmas()` cada ~5 s (20 ciclos) | Publica variables en vivo a Vue 3 por Socket.IO aplicando `_get_comm_errors()` (fuerza a `0.0` las variables en error), evalúa transiciones de alarma y guarda histórico. |
| **Hilo 3 — `HARTPoller`** | Ciclo rápido **0.25 s (4 Hz)** (`_HART_POLL_INTERVAL`) | `app.py` + `python_migration/comunicacion_hart.py` | Lee/invalida caché de slots `hart_channel_config` | Lee en bloque el Gateway TCP **ICP DAS HRT-711** (`TCP_NODELAY`), inyecta en `V`, resetea a `0.0` en fallo y emite push WebSocket **`hart_live`** en cada ciclo. |
| **Hilo 4 — `ModbusRTUPoller`** | Bucle cada **~1 s** | `app.py` (`_modbus_rtu_background_poller`) | Mantiene valores en RAM (`_MODBUS_CMD_VALUES`); actualiza `current_val` al cambiar | Sondea comandos `FC1..FC4` con puerto serial persistente (`modbus_pool`). Aplica umbral de **3 fallos consecutivos** antes de zerificar (`_reset_modbus_command_vars`). |
| **Servidor Web + REST** | Bajo demanda (HTTP `:5000`) | `app.py` (Flask + Werkzeug) | Lecturas/escrituras puntuales | Sirve HMI Vue 3 offline, API REST, carga/descarga de reportes `.xlsx` (`openpyxl`) y estado BD. |
| **Puente Rubicon (Opcional)** | Suscripción Socket.IO + TCP `:502` | `rubicon_modbus_server.py` (`iniciar_puente_rubicon.bat`) | Ninguno | Proceso independiente que expone 21 variables + caudales + heartbeat como Esclavo Modbus TCP. |

```mermaid
flowchart LR
    subgraph Campo["Instrumentos y Redes de Campo"]
        HRT["Gateway HART<br/>ICP DAS HRT-711 (TCP :502)"]
        RTU["Esclavos Modbus RTU<br/>(Coriolis / Aux / RS-485)"]
        M7026["Módulo DAQ M-7026<br/>(AI 4-20mA / AO LCV-PCV)"]
    end

    subgraph Core["Proceso X4-VOX.exe / app.py"]
        HP["HARTPoller (0.25 s)<br/>TCP_NODELAY + Bloque FC4/FC3"]
        MP["ModbusRTUPoller (~1 s)<br/>3 fallos -> Zero + ERR"]
        SE["SoftPLC ScanEngine (1000 ms)<br/>Fases 1..9 + PID + Arbitraje V"]
        WS["WSUpdater (250 ms WS / 5 s BD)<br/>Zeroing + Alarmas + Lecturas"]
        DB[("SQLite3 WAL<br/>x4.db + backups/")]
    end

    subgraph Clientes["Clientes y Sistemas Externos"]
        UI["HMI Web Vue 3<br/>http://localhost:5000"]
        RUB["Puente Rubicon (:502)<br/>rubicon_modbus_server.py"]
    end

    HRT -->|Modbus TCP| HP --> SE
    RTU -->|Serial COM| MP --> SE
    M7026 <-->|Serial COM| SE
    SE <--> WS
    WS <-->|WAL + Seed| DB
    HP -->|hart_live 250ms| UI
    WS -->|process_data 250ms| UI
    WS -->|Socket.IO| RUB
```

---

## 2. Comunicaciones Industriales y Manejo de Errores

### 2.1 Gateway HART (ICP DAS HRT-711) — Optimizaciones Activas

Implementado en `python_migration/comunicacion_hart.py` y consumido desde `app.py`:

* **Baja latencia (`TCP_NODELAY` + Push WebSocket)**: Se desactiva el algoritmo de Nagle en el socket TCP y el poller corre a **`0.25 s` (4 Hz)**. Al completar cada lectura emite el evento Socket.IO **`hart_live`** con todas las variables y telemetría, eliminando retardos artificiales en `Config HART`.
* **Lectura en bloque (`leer_lote_hart`) y preferencia FC4/FC3 (`_read_with_preferred_fc`)**: Lee en una sola transacción Modbus hasta 120 registros continuos del bloque Float Format del HRT-711 (`reg = 1300 + hart_device_index × 10`, 5 floats BADC: `pv_current`, `PV1`, `PV2`, `PV3`, `PV4`), recordando el último Function Code exitoso (`FC4` o `FC3`) y evitando reintentos redundantes cuando existe error de transporte (`_is_transport_error`).
* **Deduplicación en fallback por `hart_device_index`**: Si la lectura en bloque falla y se activa lectura individual, agrupa canales que compartan el mismo `hart_device_index` para consultar al gateway una sola vez por dirección física.
* **Protección `NaN/Inf` y unidades corregidas**: `_parse_registers` valida `math.isfinite` sobre cada float antes de inyectar en `V`. **`PV4` se interpreta directamente en `°C`** (sin conversión heredada `°F → °C`) y `PV3` en **`psia`**.
* **Telemetría en vivo (`get_hart_stats()`)**: Reporta latencia de lectura (`read_ms`), modo (`Bloque` o `Ind.`), función utilizada (`FC4` / `FC3`) y antigüedad de los datos (`stale_after = 5.0 s`).
* **Visualización de precisión**: `HartConfigPage` muestra **10 decimales** en `PV1`–`PV4` para detectar microvariaciones en laboratorio y campo.

### 2.2 Política Determinista de Errores (`ERR` y Reseteo a `0.00`)

Para evitar que un transmisor congelado o desconectado siga reportando su último valor válido (contaminando promedios y reportes de pozo), el sistema aplica **zeroing obligatorio** ante falla de comunicación:

1. **En HART (`reset_hart_channel_vars`)**: Cuando el gateway falla, el registro da timeout o el lazo reporta corriente abierta (`pv_current < 1.0 mA` con PVs en `0`), las variables destino de ese canal en `V` (y derivadas como `r_DP_Simeflum`) se ponen en **`0.0`** (respetando únicamente variables en **Modo Manual** o propiedad de Modbus RTU). En `Config HART`, las columnas `PV1`–`PV4` aparecen en rojo como **`0.0000000000`** con estado **`ERROR`**.
2. **En Modbus RTU (`_reset_modbus_command_vars`)**: Para evitar falsas alarmas por ruido transitorio RS-485, un comando previamente conectado tolera **2 fallos aislados**; al **3er fallo consecutivo** (o ante caída del puerto COM o falla en test manual) marca estado **`ERR`**, fuerza `0.0` en `V`, `_CORIOLIS_CACHE`, `modbus_rtu_variables` y derivadas (`r_Q_DIL_MEDIDO`, `r_nivel_aux`, `r_DP_Simeflum`).
3. **En `Inicio / Proceso`, Canvas y Reportes (`_get_comm_errors`)**: En cada ciclo de `websocket_updater()`, cualquier variable con error activo se sobrescribe a **`0.0`** en `process_data` **antes** de emitirse a pantalla y **antes** de persistirse en `lecturas_proceso`. Las tarjetas en `Inicio / Proceso` y las tarjetas personalizadas del Canvas cambian a rojo, despliegan el badge **`ERR`** y muestran **`0.00`** / **`0.0000`**.

### 2.3 Arbitraje de Fuentes por Variable (`global_vars.py`)

Existe exclusión mutua estricta para garantizar un único origen activo por variable de proceso:

1. **Prioridad 1 — `Modo Manual` (`Rangos y Alarmas`)**: Inyectado en `V.instrument_overrides`, anula cualquier fuente de campo y suprime el badge `ERR`.
2. **Prioridad 2..4 — Última fuente configurada (`HART` / `Modbus RTU` / `DAQ 4–20 mA`)**: Al habilitar o vincular un tag en cualquiera de las tres pantallas de hardware, el backend deshabilita automáticamente la misma variable en las otras dos fuentes.

### 2.4 Puente Modbus TCP hacia PLC Rubicon (`rubicon_modbus_server.py`)

Script auxiliar independiente (`iniciar_puente_rubicon.bat`) que escucha eventos Socket.IO desde `http://127.0.0.1:5000` y publica un **Esclavo Modbus TCP en `0.0.0.0:502`** (tanto en `FC03 Holding` como en `FC04 Input Registers`):
* **Bloque Float32 IEEE-754**: direcciones `0..41` (`40001..40042`, 2 registros por variable; orden configurable con `--order ABCD|CDAB|BADC|DCBA`).
* **Bloque Int16 escalado ×100**: direcciones `100..120` (`40101..40121`, 1 registro por variable).
* **Diagnóstico**: dirección `198` (`40199`) = Heartbeat (`0..65535`); dirección `199` (`40200`) = Estado conexión X4-VOX (`1 = OK`, `0 = Desconectado`).

---

## 3. Base de Datos Autónoma: SQLite3 WAL (`db_sqlite.py`)

> **Nota de evolución histórica:** En versiones anteriores (Octubre 2026) el sistema dependía de XAMPP / MySQL (`db_bootstrap.py` / `mysql-connector-python`), lo que ocasionaba bloqueos por apagados bruscos y pérdida de servicio externo. Toda esa capa fue reemplazada por **SQLite3 WAL integrado (`db_sqlite.py`)**, eliminando por completo la necesidad de instalar o ejecutar XAMPP/MySQL.

### 3.1 Configuración y Garantías de Integridad

* **Archivo único local**: `x4.db` (junto al ejecutable `X4-VOX.exe` o raíz del proyecto; configurable por `X4_DB_PATH`).
* **`PRAGMA` activos**:
  * `journal_mode = WAL` (lecturas concurrentes sin bloquear escrituras de histórico).
  * `synchronous = FULL` por defecto (`X4_SQLITE_SYNC`), garantizando persistencia ante cortes de energía.
  * `foreign_keys = ON`, `busy_timeout = 30000` (30 s), `wal_autocheckpoint = 1000`.
* **Secuencia automática de arranque (`db_sqlite.startup`)**:
  1. Verifica existencia de `x4.db`. Si no existe (o está vacía), crea el esquema completo y siembra los valores base desde **`db_seed/seed_config.json`**.
  2. Ejecuta **`PRAGMA integrity_check`**.
  3. Si la BD pasa integridad, genera un respaldo consistente mediante `Connection.backup()` en **`backups/`** (conservando automáticamente los **5 respaldos más recientes**).
  4. Si detecta corrupción, mueve el archivo dañado a cuarentena (`x4.db.corrupt.<timestamp>`) y **restaura automáticamente el último respaldo sano** (o re-siembra desde `seed_config.json` si no existen respaldos).
* **Monitoreo**: Disponible vía endpoint `GET /api/db/status` y reflejado en el LED superior de la interfaz web (`ping_db()` cada ~2 s).

---

## 4. Evolución Reciente de Interfaz y Reportes (`static/js/app.js`)

* **Configuración de Reportes (`Config de Reporte` / `report_config.json`)**: El operador puede seleccionar qué tags de proceso (23), variables internas del SoftPLC (`V.*`, grabadas en `lecturas_proceso` a partir del momento en que se guarda la configuración), metadatos de prueba (16) y la hoja resumen **`Condiciones y Valores`** se incluyen en los archivos Excel (`.xlsx`) de `Reportes`.
* **`Rangos y Alarmas` — Ocultar columnas extra**: Botón de visibilidad para ocultar/mostrar `Mínimo`, `Máximo`, `DB`, `RAW H` y `RAW L` (persistido en `localStorage['x4_rangos_hide_extra']`). Además, guardar **`SP HH`** en **`PI-01`** o **`PI-02`** actualiza el umbral de disparo automático que deshabilita los lazos PID ante sobrepresión.
* **Recursos 100 % Offline**: Todas las librerías JS/CSS y tipografías WOFF2 (`static/fonts/`, `static/css/fonts.css`) se sirven localmente sin acceso a internet.

---

## 5. Empaquetado Portable (`X4-VOX.exe`) y Puesta en Marcha

### 5.1 Compilación del Ejecutable Portable

Definido en **`installer/X4-VOX.spec`** y automatizado en **`installer/build_exe.bat`** (PyInstaller `6.19.x`):
* Empaqueta `launcher.py` con `console=False`, incluyendo `index.html`, `static/`, `db_seed/`, `config.py`, `python_migration/retained_vars.json` y `python_migration/config_files/`.
* Genera la carpeta distribuible **`dist/X4-VOX/`** con **`X4-VOX.exe`** y su archivo comprimido listo para despliegue.

### 5.2 Flujo de Arranque (`launcher.py` / `start.bat`)

1. Al ejecutar **`X4-VOX.exe`**:
   * Redirige `stdout`/`stderr` hacia **`x4_vox.log`** (rotando a `x4_vox.log.bak` al superar 5 MB).
   * Verifica si el puerto `5000` ya está escuchando: si ya hay una instancia abierta, simplemente abre **`http://localhost:5000`** en el navegador y evita duplicar el proceso.
   * Inicializa SQLite3 WAL (`db_sqlite.startup`), restaura parámetros desde BD a `V`, arranca los 4 hilos de fondo y abre el navegador predeterminado.
2. En modo desarrollo: ejecute **`start.bat`** (`python app.py`).
3. Para integración con PLC externo Rubicon: ejecute **`iniciar_puente_rubicon.bat`** una vez iniciado X4-VOX.
