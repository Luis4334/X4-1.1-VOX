# Resumen de Integración y Evolución HART — X4-1.1-VOX

> **Nota histórica:** La primera sección conserva la bitácora original del 18 de mayo de 2026 cuando se inició la conexión con el gateway HRT-711. La sección final resume el estado actual en producción (Diciembre 2026).

---

## Registro Histórico Inicial (18 de Mayo de 2026)

1. **Conexión Inicial Gateway HRT-711 (`192.168.255.1:502`)**:
   * Se estableció comunicación Modbus TCP hacia el ICP DAS HRT-711 y se validó la lectura del bloque Float Format a partir del registro `1300`.
2. **Base Inicial en HMI (`Config HART`)**:
   * Se creó la primera tabla de monitoreo en `static/js/app.js` con selección de `HART Device Index` y persistencia inicial de parámetros en `hart_config.json`.
   * *Nota:* En esa fase inicial la inyección directa hacia el SoftPLC (`V`), el almacenamiento de slots en base de datos, las unidades `°C` y el manejo de errores quedaban pendientes.

---

## Actualización al Estado Actual (Diciembre 2026 — Completado)

Todos los objetivos planteados en la sesión inicial ya fueron implementados, optimizados y validados en campo:

* **Persistencia híbrida**: Los parámetros TCP del gateway permanecen en `hart_config.json`, mientras que los 15 slots de instrumentos (`instrument_type`, `hart_device_index`, `enabled`, `pv1_var..pv4_var`) se almacenan en **SQLite3 WAL (`hart_channel_config`)**.
* **Ciclo rápido + Push WebSocket (`0.25 s`)**: El poller HART ejecuta lectura en bloque (`leer_lote_hart`) con `TCP_NODELAY`, preferencia automática `FC4/FC3` y emite el evento **`hart_live`** cada **0.25 s (4 Hz)** hacia `Config HART` junto con la telemetría de latencia (`ms`).
* **Unidades y precisión**: `PV4` (temperatura) se lee directamente en **`°C`**, `PV3` en **`psia`**, y los valores `PV1`–`PV4` en `Config HART` se muestran con **10 decimales**.
* **Inyección directa en SoftPLC + Zeroing ante errores**: Los canales HART alimentan directamente `V` con arbitraje automático frente a Modbus RTU, DAQ 4–20 mA y Modo Manual; ante cualquier falla de comunicación o lazo abierto, `reset_hart_channel_vars()` fuerza **`0.0`** en memoria, UI (badge **`ERR`**) y reportes Excel.

Para referencia técnica completa del protocolo actual, consulte [`documentacion_mapeo_hart.md`](documentacion_mapeo_hart.md) y [`DOCUMENTACION.md`](DOCUMENTACION.md).
