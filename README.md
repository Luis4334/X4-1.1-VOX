# MFM ORINOCO — Sistema SCADA/HMI de Medición Multifásica (X4-1.1-VOX)

Sistema integral de adquisición de datos, cálculo multifásico (SoftPLC en Python) e interfaz web SCADA/HMI en tiempo real para el **Medidor Multifásico Orinoco (X4-1.1-VOX)**. Opera 100 % offline en Windows mediante base de datos autónoma **SQLite3 WAL** (sin dependencias de XAMPP/MySQL) y cuenta con empaquetado portable en ejecutable único (**`X4-VOX.exe`**).

---

## Arquitectura y Características Principales

* **Motor SoftPLC (`python_migration/`)**: Ciclo determinista de **1000 ms (1 s)** (`SCAN_CYCLE_TARGET_MS = 1000`, 9 fases + inicio/cierre) migrado desde ISaGRAF IEC 61131-3: escalamiento 4–20 mA, termodinámica/densidades, caudales (Laminar, Wedge Líquido, Wedge Gas, Vortex), totalizadores de prueba de pozo, balance de masa, lazos PID (`PIC-01` / `LIC-01`), curvas IPR y salidas analógicas.
* **Backend Web + Tiempo Real (`app.py`)**: Servidor **Flask + Flask-SocketIO** en puerto `5000` (`http://localhost:5000`).
  * Emisión WebSocket `process_data` cada **250 ms** hacia todas las pantallas HMI.
  * Evaluación automática de alarmas (`HH`, `H`, `L`, `LL`, retorno `OK` con banda muerta `DB`) y persistencia histórica en BD cada **~5 s**.
  * Reseteo automático a **`0.0`** en memoria, UI (badge rojo `ERR`) y reportes ante fallas de comunicación HART o Modbus RTU (evitando datos congelados).
* **Adquisición Industrial Multi-Fuente**:
  * **HART sobre Modbus TCP (Gateway ICP DAS HRT-711)**: Ciclo de **0.25 s (4 Hz)** con `TCP_NODELAY`, lectura en bloque con preferencia automática `FC4/FC3`, guardia `NaN/Inf`, deduplicación por `hart_device_index`, temperaturas `PV4` directas en **°C**, **10 decimales** en `Config HART` y push WebSocket `hart_live`.
  * **Modbus RTU Serial (`modbus_pool`)**: Sondeo continuo en caché RAM con lectura en bloque, tolerancia de 3 fallos consecutivos antes de marcar `ERR` / `0.0000`, orden de bytes configurable (`ABCD`, `CDAB`, `DCBA`, `BADC`).
  * **DAQ Analógico/Digital (ICP DAS M-7026)**: 6 canales AI (4–20 mA), 2 salidas AO (`LCV-01` / `PCV-01`) con resincronización inmediata `FC06`.
* **Base de Datos Autónoma (`db_sqlite.py`)**: **SQLite3 en modo WAL** (`x4.db`) con `synchronous=FULL`, verificación automática de integridad al arrancar, respaldos rotativos en `backups/` (últimos 5), autorrecuperación desde cuarentena e inicialización limpia desde `db_seed/seed_config.json`.
* **Puente Modbus TCP hacia PLC Rubicon (`rubicon_modbus_server.py`)**: Servicio independiente que publica las 21 variables clave, caudales y diagnóstico en puerto `502` (`FC03`/`FC04`, Float32 + Int16 × 100).
* **HMI Offline (Vue 3 + Chart.js + Tailwind CSS)**: Todos los scripts y fuentes (`static/css/fonts.css`, `static/fonts/`) están empaquetados localmente sin requerir internet.

---

## Estructura del Proyecto

```text
├── app.py                         # Servidor Flask, API REST, Socket.IO, pollers HART/Modbus y persistencia
├── config.py                      # Constantes globales y SCAN_CYCLE_TARGET_MS = 1000
├── db_sqlite.py                   # Motor SQLite3 WAL, respaldos automáticos, cuarentena y seed
├── launcher.py                    # Lanzador sin consola para X4-VOX.exe y apertura automática del navegador
├── rubicon_modbus_server.py       # Puente independiente Modbus TCP Esclavo (:502) hacia PLC Rubicon
├── report_config.json             # Configuración persistente de columnas, variables V.* y metadatos del Excel
├── hart_config.json               # Parámetros de conexión al Gateway ICP DAS HRT-711
├── start.bat                      # Arranque rápido en modo desarrollo (python app.py)
├── iniciar_puente_rubicon.bat     # Arranque rápido del puente Modbus TCP Rubicon (:502)
├── index.html                     # Contenedor principal de la aplicación web HMI
├── db_seed/
│   └── seed_config.json           # Catálogo inicial inmutable para bases limpias / autorrecuperación
├── installer/
│   ├── build_exe.bat              # Script de compilación portable con PyInstaller
│   ├── X4-VOX.spec                # Especificación PyInstaller (genera dist/X4-VOX/X4-VOX.exe)
│   └── fetch_fonts.py             # Descarga/empaquetado de fuentes locales offline
├── python_migration/              # Motor SoftPLC (scan_engine, global_vars, fase1..fase9, HART, DAQ, pool)
└── static/                        # Recursos locales offline (app.js, main.css, fonts.css, img/, js/lib/)
```

---

## Ejecución Rápida

### Modo Portable (Producción Windows)
1. Ejecute **`X4-VOX.exe`** (generado mediante `installer/build_exe.bat`).
2. Se abrirá automáticamente **`http://localhost:5000`** en el navegador (los registros técnicos se guardan en `x4_vox.log`).
3. Para generar una nueva compilación portable: ejecute `installer\build_exe.bat`.

### Modo Desarrollo (desde código fuente)
1. Instale dependencias (si es primera vez): `pip install -r requirements.txt`.
2. Ejecute **`start.bat`** o directamente **`python app.py`**.
3. Opcional: si requiere publicar datos hacia un PLC Rubicon externo, ejecute **`iniciar_puente_rubicon.bat`**.

---

## Índice de Documentación

| Documento | Audiencia / Contenido |
|---|---|
| [`MANUAL_OPERADOR_X4_VOX.md`](MANUAL_OPERADOR_X4_VOX.md) | **Manual completo de operación paso a paso**, pantalla por pantalla (las 17 vistas + modales) |
| [`DOCUMENTACION.md`](DOCUMENTACION.md) | Arquitectura técnica completa, concurrencia, base de datos SQLite3 WAL, resiliencia e ingeniería |
| [`documentacion_mapeo_hart.md`](documentacion_mapeo_hart.md) | Protocolo HART HRT-711, trama BADC, unidades (°C / psia), push 250 ms y zeroing en error |
| [`MANUAL_USUARIO_PID.md`](MANUAL_USUARIO_PID.md) | Guía operativa y sintonización de los lazos `PIC-01` (`PCV-01`) y `LIC-01` (`LCV-01`) |
| [`MANUAL_FORMULAS_Y_VERIFICACION_MIGRACION.md`](MANUAL_FORMULAS_Y_VERIFICACION_MIGRACION.md) | Catálogo completo de ecuaciones científicas y verificación de migración SoftPLC |
| [`CALCULADORA_CAUDAL_LIQUIDO_X4_VOX.md`](CALCULADORA_CAUDAL_LIQUIDO_X4_VOX.md) | Detalle de cálculo de caudal líquido Laminar / Wedge y totalización |
| [`REINGENIERIA_DP_GAS_CUNA_40_89_X4_VOX.md`](REINGENIERIA_DP_GAS_CUNA_40_89_X4_VOX.md) | Reingeniería de presión diferencial para cuña de gas 40.89 mm |
| [`RELACION_FI03_GAS_ATRAPADO_Y_DISUELTO_X4_VOX.md`](RELACION_FI03_GAS_ATRAPADO_Y_DISUELTO_X4_VOX.md) | Relación entre `FI-03`, gas atrapado (`r_Q_gat`) y gas disuelto (`r_Qgsol`) |
| [`estado_proyecto.md`](estado_proyecto.md) | Estado actual del proyecto y resumen de módulos en producción |
| [`resumen_sesion_hart.md`](resumen_sesion_hart.md) | Registro histórico de la integración HART inicial y evolución a la versión actual |

---

## Stack Tecnológico

* **Backend / SoftPLC:** Python 3, Flask, Flask-SocketIO, PyModbus (`3.6.8`), PySerial, OpenPyXL, SQLite3 (WAL).
* **Frontend HMI (100 % Offline):** Vue 3, Chart.js, Tailwind CSS, Socket.IO Client y fuentes locales WOFF2.
* **Empaquetado:** PyInstaller (`6.19.x`) sin consola (`X4-VOX.exe`).
