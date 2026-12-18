# Documentación Técnica: Comunicación, Mapeo y Diagnóstico HART (HRT-711) en X4-VOX

Esta guía documenta en detalle cómo el sistema **X4-1.1-VOX** se comunica con el gateway **ICP DAS HRT-711**, extrae las variables primarias (`PV1`–`PV4`) de cada instrumento HART, las visualiza en tiempo real con **10 decimales** y garantiza el reseteo seguro a **`0.0`** cuando ocurre un error de comunicación.

---

## 1. Arquitectura y Flujo de Datos (0.25 s + WebSocket `hart_live`)

El sondeo HART funciona en un hilo dedicado (`_hart_background_poller` en `app.py`) con cadencia de **`0.25 s` (4 Hz)** y emite directamente por WebSocket (`hart_live`) hacia la HMI sin esperar al refresco REST:

```mermaid
flowchart LR
    H[Gateway ICP DAS HRT-711<br/>Modbus TCP IP:502] -->|TCP_NODELAY<br/>Bloque FC4/FC3 cada 0.25s| P[comunicacion_hart.py<br/>leer_lote_hart / _read_with_preferred_fc]
    P -->|BADC Float32 + NaN/Inf guard<br/>reg = 1300 + idx * 10| D[_parse_registers]
    D -->|CONECTADO| V[Inyección en V.*<br/>hart_owns + PV4 en °C]
    D -->|ERROR o lazo abierto < 1 mA| Z[reset_hart_channel_vars<br/>Fuerza 0.0 en V + comm_errors]
    V & Z --> C[_HART_LAST_RESULT + Stats ms]
    C -->|Push WebSocket hart_live| UI1[Config HART: 10 dec / ERROR en rojo]
    C -->|WS process_data 250ms| UI2[Inicio / Proceso + Canvas: 0.00 + badge ERR]
    C -->|cada ~5s| BD[(SQLite3 WAL: lecturas_proceso = 0.0)]
```

---

## 2. Protocolo Modbus TCP y Dirección de Registros Multi-Drop

* **Cliente TCP persistente de baja latencia**: Configurado con **`TCP_NODELAY`** en [`python_migration/comunicacion_hart.py`](python_migration/comunicacion_hart.py) para evitar pausas de Nagle en paquetes pequeños Modbus TCP.
* **Mapeo Multi-Drop Float Format del HRT-711**:
  Cada slot físico `hart_device_index` (`0` a `14`) ocupa **10 registros Modbus** consecutivos (5 floats IEEE-754 de 32 bits en formato **`BADC`**, Word Swap):

  $$\text{Dirección Base} = 1300 + (\text{hart\_device\_index} \times 10)$$

| Offset de Registro (16 bits) | Parámetro | Tipo / Orden Bytes | Significado | Unidad por Defecto (según Rol) |
|---|---|---|---|---|
| `base + 0 .. +1` | **Corriente de lazo** (`pv_current`) | Float32 `BADC` | Corriente HART `4–20 mA` | `mA` |
| `base + 2 .. +3` | **`PV1`** | Float32 `BADC` | Variable Primaria 1 | Caudal / `%` / `inH2O` (según rol) |
| `base + 4 .. +5` | **`PV2`** | Float32 `BADC` | Variable Primaria 2 | DP `inH2O` / Temp. WC / EU |
| `base + 6 .. +7` | **`PV3`** (`TV`) | Float32 `BADC` | Variable Terciaria | **`psia`** (`14.5 + raw_tv`) |
| `base + 8 .. +9` | **`PV4`** (`QV`) | Float32 `BADC` | Variable Cuaternaria (Temperatura) | **`°C`** *(lectura directa, sin conversión °F → °C)* |

### Optimizaciones de Lectura y Resiliencia

1. **Lectura en bloque (`leer_lote_hart`)**: Si existen múltiples canales habilitados dentro de un rango menor a 120 registros, se consultan en **una única trama Modbus** para reducir la latencia total a unos pocos milisegundos.
2. **Preferencia automática de Function Code (`_read_with_preferred_fc`)**: Detecta y recuerda si el gateway responde por **FC04 (`read_input_registers`)** o **FC03 (`read_holding_registers`)**. Si ocurre un fallo físico/de transporte (`_is_transport_error`), aborta de inmediato sin duplicar timeouts probando el otro FC.
3. **Deduplicación en lectura individual de respaldo**: Si el bloque falla y cae en lectura canal por canal, agrupa automáticamente slots que apunten al mismo `hart_device_index` para no consultar dos veces la misma dirección física.
4. **Guardia `NaN / Inf`**: Cada valor decodificado se valida con `math.isfinite()`; valores corruptos se reemplazan por `0.0`.
5. **Telemetría (`get_hart_stats()`)**: Registra duración exacta en ms (`read_ms`), modo (`Bloque` o `Ind.`), FC usado y estado `stale` si transcurren más de **5.0 s** sin lectura válida.

---

## 3. Decodificación y Mapeo por Rol o Variable Personalizada

Implementado en `_parse_registers()` dentro de [`python_migration/comunicacion_hart.py`](python_migration/comunicacion_hart.py):

* **Unidades y temperaturas**: Desde la actualización de diciembre 2026, **`PV4` llega desde el transmisor en `°C` y se asigna directamente en `°C`** (`pv_4 = raw_qv; pv4_unit = "°C"`). En `WEDGE_LIQ`, `V.r_T_Oil_C` recibe directamente `pv_4` y `V.r_T_Oil_F` se calcula como `pv_4 * 1.8 + 32.0`.
* **Roles fijos por slot** (`LAMINAR_A`, `WEDGE_LIQ`, `WEDGE_GAS`, `LAMINAR_B`, `NIVEL`, `CORTE_AGUA`, `NIVEL_AUXILIAR`, `NONE`): Inyectan sus variables estándar del SoftPLC cuando no hay mapeo personalizado.
* **Mapeo personalizado (`pv1_var`..`pv4_var`)**: Si el operador asigna una variable destino específica en cualquiera de los 4 PV dentro de `Config HART`, el slot desactiva la inyección automática del rol e inyecta únicamente las variables configuradas. Al guardar, el backend verifica conflictos (`POST /api/hart/check_vars`) y deshabilita automáticamente esa variable en otros slots HART, DAQ 4–20 mA, Modbus RTU o Modo Manual.

---

## 4. Comportamiento ante Errores y Vista en `Config HART` (`static/js/app.js`)

En la pantalla **`Configuracion` → `Config HART` (`HartConfigPage`)**:

* **Precisión de 10 decimales**: `PV1`–`PV4` se renderizan con `.toFixed(10)` (ej. `37.9999084473 °C`), permitiendo detectar cambios mínimos en tiempo real.
* **Detección de falla de transmisor o gateway**: Un slot habilitado pasa a estado **`ERROR`** si hay desconexión/timeout del gateway, error Modbus o señal de lazo abierto (`pv_current < 1.0 mA` y PVs en `0`, etiquetado `"Desc."`).
* **Reseteo obligatorio a `0` (`reset_hart_channel_vars`)**:
  1. En `Config HART`, los valores `PV1`–`PV4` del slot con falla se muestran en **rojo negrita como `0.0000000000`**.
  2. En memoria `V` del SoftPLC, todas las variables vinculadas a ese canal se ponen en **`0.0`** (respetando únicamente si esa variable tiene activo `Modo Manual` en `Rangos y Alarmas` o pertenece a Modbus RTU).
  3. En **`Inicio / Proceso`** y tarjetas del Canvas, los instrumentos afectados muestran fondo rojo, el badge **`ERR`** y valor **`0.00`** (o `0.0000`).
  4. En la base de datos **`x4.db` (`lecturas_proceso`)** se graba **`0.0`**, garantizando que los reportes Excel nunca arrastren valores congelados previos a la falla.
