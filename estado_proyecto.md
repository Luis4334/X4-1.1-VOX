# Estado Actual del Proyecto: X4-1.1-VOX (MFM Orinoco)

**Última actualización:** Diciembre 2026  
**Versión de Software:** X4-1.1-VOX (Portable `X4-VOX.exe` + SQLite3 WAL)

---

## Resumen Ejecutivo

El sistema **MFM Orinoco (X4-1.1-VOX)** se encuentra en estado **operativo y productivo**, ejecutándose de forma 100 % autónoma y offline en Windows con el SoftPLC migrado completamente a Python (`python_migration/`) y servido mediante interfaz web SCADA/HMI en tiempo real (`Flask` + `Socket.IO` + `Vue 3`).

---

## Subsistemas Completados y Verificados

1. **Base de Datos Autónoma SQLite3 WAL (`db_sqlite.py`)**:
   * Migración completa desde XAMPP/MySQL hacia SQLite3 nativo en modo `WAL` (`x4.db`) con `synchronous=FULL`, verificación automática de integridad al arranque, respaldos automáticos rotativos en `backups/` (5 versiones), autorrecuperación desde cuarentena y semilla inicial (`db_seed/seed_config.json`).
2. **Motor SoftPLC y Control PID (`python_migration/`)**:
   * Ciclo determinista de **1000 ms (1 s)** ejecutando las 9 fases completas (`fase1_sistema.py` a `fase9_mejora.py`).
   * Lazos `PIC-01` (`PCV-01`) y `LIC-01` (`LCV-01`) con transferencia sin saltos, anti-windup, paro seguro (`Deshab. Lazos`: `LCV-01 → 100 %`, `PCV-01 → 0 %`) y protección automática ante sobrepresión por `SP HH` de `PI-01` / `PI-02`.
3. **Comunicación HART Optimizada (`python_migration/comunicacion_hart.py`)**:
   * Lectura rápida del gateway **ICP DAS HRT-711** cada **0.25 s (4 Hz)** con `TCP_NODELAY`, lectura en bloque con preferencia automática `FC4/FC3`, deduplicación en fallback por `hart_device_index`, guardia `NaN/Inf`, **PV4 directo en °C**, **10 decimales** en `Config HART`, telemetría de latencia y push WebSocket **`hart_live`**.
4. **Manejo de Errores y Reseteo a `0` (`ERR`)**:
   * Ante falla de comunicación en canales HART o comandos Modbus RTU (tras 3 fallos consecutivos), el sistema fuerza **`0.0`** en memoria `V`, vistas `Config HART` / `Configuración Modbus`, diagrama P&ID (`Inicio / Proceso`), tarjetas de `Monitor Variables` (con badge rojo **`ERR`**) e históricos/reportes (`lecturas_proceso`), evitando datos congelados.
5. **Pruebas de Pozo, Reportes Configurables y Puente Rubicon**:
   * Histórico de pruebas (`Completada` / `Abortada` / `En progreso`) con exportación Excel (`.xlsx`) de 2 hojas personalizable desde **`Config de Reporte`** (`report_config.json`).
   * Botón en **`Rangos y Alarmas`** para ocultar/mostrar columnas extra (`Mín/Máx`, `DB`, `RAW`).
   * Puente Modbus TCP Esclavo (`rubicon_modbus_server.py` / `iniciar_puente_rubicon.bat`) para publicación de datos hacia PLC Rubicon en puerto `502`.
6. **Distribución Portable (`X4-VOX.exe`) y Documentación**:
   * Compilación PyInstaller sin consola (`installer/build_exe.bat`) con todos los recursos web y fuentes empaquetados offline.
   * Manual operativo completo pantalla por pantalla publicado en [`MANUAL_OPERADOR_X4_VOX.md`](MANUAL_OPERADOR_X4_VOX.md).
