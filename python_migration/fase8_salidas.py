"""
═══════════════════════════════════════════════════════════════════════════════
  Orinoco SoftPLC — FASE 8: Salidas y Cierre de Ciclo
  Migrado de: P09_SALI.LSF

  INTEGRACIÓN MODBUS RTU:
    Después de que las Fases 4-6 calculan las CVs (posiciones de válvulas),
    esta fase las convierte al formato entero de la DAQ y las escribe
    físicamente en el hardware vía Modbus write_register.

    Flujo de datos:
      Fase 6 (PID) → fb_LEVEL_PID_r_CVEU (0-100%) ──┐
      Fase 6 (PID) → fb_PRESS_PID_r_CVEU (0-100%) ──┤
                                                      ↓
                                    × escala_salida → entero DAQ
                                                      ↓
                                    write_register → DAQ física
═══════════════════════════════════════════════════════════════════════════════
"""

import logging
import time
from global_vars import V
import modbus_daq as _mdaq

logger = logging.getLogger("orinoco.fase8.salidas")

# ─────────────────────────────────────────────────────────────
# MAPA DE SALIDAS ANALÓGICAS MODBUS  — ICP DAS M-7026
# ─────────────────────────────────────────────────────────────
#
# El M-7026 en el tab AO del DCON Utility muestra:
#   Range: 4000~20000   (sin "Engineering format")
#   4000  = 4 mA
#   20000 = 20 mA
#
# La variable interna V.r_Local_2_O_ChXData ya viene en este
# rango exacto (salida del bloque FB_SCL con EUmin=4000,
# EUmax=20000), así que se escribe DIRECTAMENTE sin conversión.
#
# Registros Holding (FC06 - Write Single Register, ICP DAS M-7026):
#   AO Channel 0 → Modbus address 32 (0x0020 / 40033)
#   AO Channel 1 → Modbus address 33 (0x0021 / 40034)
#   Trama verificada en DCON Utility: [01 06 00 20 27 10 92 3C] ==> OK
#
# Formato tuple: (var_en_V, addr_modbus, scale_min, scale_max, desc)
# ─────────────────────────────────────────────────────────────

_OUTPUT_MAP = [
    # (variable_en_V,          addr, scale_min, scale_max, descripción)
    ("r_Local_2_O_Ch0Data",    32,   4000.0,    20000.0,   "LCV-01 Válvula Nivel   [AO CH0]"),
    ("r_Local_2_O_Ch1Data",    33,   4000.0,    20000.0,   "PCV-01 Válvula Presión [AO CH1]"),
]

# Caché del último valor AO enviado por canal para no saturar el bus RS-485 cada 100 ms
_LAST_AO_SENT = {}          # { addr: raw_int }
_LAST_AO_SYNC_TS = 0.0      # timestamp del último envío periódico exitoso
_AO_REFRESH_INTERVAL = 2.0  # segundos entre reenvíos de seguridad si el valor no cambió
_NEXT_AO_RETRY_TS = 0.0     # cooldown independiente para AO cuando el esclavo no responde
_AO_RETRY_COOLDOWN = 2.0    # reintentar cada 2 s si falla la escritura AO


def force_ao_resync():
    """Fuerza el reenvío inmediato de todos los canales AO en el próximo ciclo de scan."""
    global _LAST_AO_SYNC_TS, _NEXT_AO_RETRY_TS
    _LAST_AO_SENT.clear()
    _LAST_AO_SYNC_TS = 0.0
    _NEXT_AO_RETRY_TS = 0.0


def _eu_to_raw_m7026(eu_val: float, min_val: float = 4000.0, max_val: float = 20000.0, var_name: str = "") -> int:
    """
    Convierte el valor interno de salida al entero crudo que espera el M-7026 en su registro AO.
    - En fase6_pid.py, V.r_Local_2_O_Ch0Data y Ch1Data se calculan con FB_SCL en rango 4000..20000
      a partir de fb_LEVEL_PID.r_CVEU (0..100%) y fb_PRESS_PID.r_CVEU (0..100%).
    - Si el usuario configura scale_min/scale_max distinto en la UI (ej. 0..65535 o 0..20000),
      reescalamos proporcionalmente desde el % de apertura (0..100%) hacia [min_val, max_val].
    """
    pct = None
    if var_name == "r_Local_2_O_Ch0Data" and hasattr(V, "fb_LEVEL_PID"):
        pct = float(getattr(V.fb_LEVEL_PID, "r_CVEU", 0.0))
    elif var_name == "r_Local_2_O_Ch1Data" and hasattr(V, "fb_PRESS_PID"):
        pct = float(getattr(V.fb_PRESS_PID, "r_CVEU", 0.0))

    if pct is not None:
        pct_clamped = max(0.0, min(100.0, pct))
        scaled = min_val + (pct_clamped / 100.0) * (max_val - min_val)
        return int(round(max(min(min_val, max_val), min(max(min_val, max_val), scaled))))

    return int(round(max(min(min_val, max_val), min(max(min_val, max_val), eu_val))))

# ─────────────────────────────────────────────────────────────
# Salidas digitales (relés)
# NOTA: Los coils addr=0 y addr=1 se deshabilitan temporalmente
# porque el M-7026 puede usar el mismo espacio de dirección
# que los registros AO (addr=0 y addr=1). Habilitar solo si
# tienes un módulo DO separado con su propio slave ID.
# ─────────────────────────────────────────────────────────────
_COIL_DISABLED = True   # ← Cambiar a False si hay módulo DO separado

_COIL_MAP = [
    # (variable_en_V,      addr,  descripción)
    ("b_Local_1_O_Data_0", 0,    "VLV-01 (NOT b_VLV_01)"),   # TODO addr coil
    ("b_Local_1_O_Data_5", 1,    "AUX_RELE vigilancia"),      # TODO addr coil
]


def _needs_ao_send(now: float) -> bool:
    """Retorna True si algún canal AO cambió de valor o si toca el refresco periódico."""
    if not _OUTPUT_MAP or now < _NEXT_AO_RETRY_TS:
        return False
    if (now - _LAST_AO_SYNC_TS) >= _AO_REFRESH_INTERVAL:
        return True
    for (var_name, addr, scale_min, scale_max, _desc) in _OUTPUT_MAP:
        eu_val = float(getattr(V, var_name, scale_min))
        raw_int = _eu_to_raw_m7026(eu_val, scale_min, scale_max, var_name=var_name)
        if _LAST_AO_SENT.get(addr) != raw_int:
            return True
    return False


def _escribir_salidas_analogicas(client) -> bool:
    """
    Escribe las CVs de los PIDs como registros Modbus RTU (FC06) en la DAQ M-7026.
    En el ICP DAS M-7026 (Firmware 0B01, modo Modbus RTU):
      - CH:0 (LCV-01) está en el registro 0x0020 (32 decimal)
      - CH:1 (PCV-01) está en el registro 0x0021 (33 decimal)
      - Rango +4 ~ +20 mA = 4000 ~ 20000 (entero directo vía FC06 write_register)
    """
    global _LAST_AO_SYNC_TS, _NEXT_AO_RETRY_TS
    if not _OUTPUT_MAP:
        return True

    now = time.monotonic()
    if now < _NEXT_AO_RETRY_TS:
        return False

    force_refresh = (now - _LAST_AO_SYNC_TS) >= _AO_REFRESH_INTERVAL
    slave_id = int(_mdaq.DAQ_SLAVE_ID)

    if not hasattr(V, "_daq_ao_status") or not isinstance(getattr(V, "_daq_ao_status", None), dict):
        V._daq_ao_status = {}

    ok = True
    any_sent = False
    any_success = False
    for idx, (var_name, addr, scale_min, scale_max, desc) in enumerate(_OUTPUT_MAP):
        try:
            eu_val  = float(getattr(V, var_name, scale_min))
            raw_int = _eu_to_raw_m7026(eu_val, scale_min, scale_max, var_name=var_name)
            if not force_refresh and _LAST_AO_SENT.get(addr) == raw_int:
                continue

            if any_sent:
                # Pausa inter-trama (5 ms > 3.5 caracteres a 9600 bps) para el UART del M-7026
                time.sleep(0.005)

            any_sent = True
            span = max(1.0, (scale_max - scale_min))
            ma_val = 4.0 + ((raw_int - scale_min) / span) * 16.0

            # En el M-7026, el canal físico 0 corresponde al registro Modbus 32 (0x0020)
            # y el canal físico 1 corresponde al registro Modbus 33 (0x0021).
            primary_addr = (addr + 32) if addr in (0, 1) else addr

            logger.debug(
                f"→ AO write_register(addr={primary_addr} [0x{primary_addr:04X}], value={raw_int}"
                f", {ma_val:.2f}mA, slave={slave_id}) [{desc}]"
            )

            result = None
            used_addr = primary_addr

            # 1) Escribir con FC06 (Write Single Register) en registro 32/33 (0x0020/0x0021)
            try:
                result = client.write_register(
                    address=primary_addr,
                    value=raw_int,
                    slave=slave_id,
                )
            except TypeError:
                result = client.write_register(
                    address=primary_addr,
                    value=raw_int,
                    unit=slave_id,
                )

            # 2) Respaldo: si el usuario configuró 0/1 en otro modelo de módulo y 32/33 devolvió excepción Modbus
            if (result is None or result.isError()) and primary_addr != addr:
                time.sleep(0.005)
                try:
                    res_alt = client.write_register(
                        address=addr,
                        value=raw_int,
                        slave=slave_id,
                    )
                except TypeError:
                    res_alt = client.write_register(
                        address=addr,
                        value=raw_int,
                        unit=slave_id,
                    )
                if res_alt is not None and not res_alt.isError():
                    result = res_alt
                    used_addr = addr

            if result is None or result.isError():
                err_str = f"Slave {slave_id} reg {primary_addr} (0x{primary_addr:04X}) sin respuesta ({result})"
                logger.warning(f"⚠️ AO {desc} no pudo escribirse en {_mdaq.DAQ_PORT}: {err_str}")
                V._daq_ao_status[var_name] = {
                    "ok": False,
                    "raw_sent": raw_int,
                    "ma_sent": round(ma_val, 2),
                    "error": err_str,
                    "ts": time.strftime("%H:%M:%S"),
                }
                ok = False
            else:
                _LAST_AO_SENT[addr] = raw_int
                any_success = True
                V._daq_ao_status[var_name] = {
                    "ok": True,
                    "raw_sent": raw_int,
                    "ma_sent": round(ma_val, 2),
                    "error": "",
                    "ts": f"{time.strftime('%H:%M:%S')} (Reg {used_addr}/0x{used_addr:04X})",
                }

        except Exception as e:
            err_str = str(e)
            logger.warning(f"⚠️ Excepción escribiendo AO {desc}: {err_str}")
            V._daq_ao_status[var_name] = {
                "ok": False,
                "raw_sent": None,
                "ma_sent": None,
                "error": err_str,
                "ts": time.strftime("%H:%M:%S"),
            }
            ok = False

    if any_success:
        _mdaq.mark_slave_ok()
        V._daq_last_success = time.monotonic()

    if any_sent:
        if ok:
            _LAST_AO_SYNC_TS = now
            _NEXT_AO_RETRY_TS = 0.0
        else:
            _NEXT_AO_RETRY_TS = now + _AO_RETRY_COOLDOWN

    return ok


def _escribir_salidas_digitales(client) -> bool:
    """
    Escribe los coils (salidas digitales / relés) en la DAQ.
    Retorna True si todas las escrituras fueron exitosas.
    Si _COIL_DISABLED = True, omite las escrituras para evitar
    interferir con los registros AO en el mismo espacio de direcciones.
    """
    if _COIL_DISABLED:
        logger.debug("Coils deshabilitados (_COIL_DISABLED=True) — omitiendo escritura DO")
        return True

    slave_id = int(_mdaq.DAQ_SLAVE_ID)
    ok = True
    for (var_name, addr, desc) in _COIL_MAP:
        try:
            val = bool(getattr(V, var_name, False))
            logger.info(f"→ Enviando peticion Modbus RTU: write_coil(addr={addr}, value={val}, slave={slave_id})")
            try:
                result = client.write_coil(
                    address=addr,
                    value=val,
                    slave=slave_id,
                )
            except TypeError:
                result = client.write_coil(
                    address=addr,
                    value=val,
                    unit=slave_id,
                )
            if result is None or result.isError():
                logger.warning(f"Error escribiendo coil {desc} addr={addr}: {result}")
                ok = False
        except Exception as e:
            logger.error(f"Excepción escribiendo coil {desc}: {e}")
            ok = False

    return ok


def p09_salidas():
    """
    Migrado de P09_SALI.LSF.

    Secuencia:
      1. Actualiza los registros internos V.QD0_x / V.QX0_x (como antes)
      2. Si hay DAQ conectada y no está en simulación, escribe físicamente en el hardware
         — salidas analógicas (válvulas LCV-01, PCV-01)
         — salidas digitales  (relés, válvulas on/off)
      3. Independiente de b_Error_DAQ (lectura AI): aunque todos los canales AI estén
         deshabilitados o en HART/Modbus, las válvulas AO siguen escribiéndose en el M-7026.
    """
    V.t_P09_duracion.reset()

    # ── 1. Actualizar registros internos (igual que antes) ────────────────
    # Salidas discretas internas
    V.QX0_0 = V.b_Local_1_O_Data_0   # NOT b_VLV_01 (ya invertido por p05_main)
    V.QX0_1 = V.b_Local_1_O_Data_5   # AUX_RELE de vigilancia

    # Salidas analógicas internas (rango 0-32767 del VP-25W6 original)
    V.QD0_0 = int(V.r_Local_2_O_Ch0Data)   # LCV-01
    V.QD0_1 = int(V.r_Local_2_O_Ch1Data)   # PCV-01

    # ── 2. Escribir en hardware físico vía Modbus RTU ─────────────────────
    # NOTA CRÍTICA: No bloqueamos por V.b_Error_DAQ ni por el cooldown de AI,
    # para que las válvulas AO reciban señal incluso cuando los canales AI están
    # deshabilitados (ej. transmisores leídos por HART o Modbus RTU).
    if not V.b_simular_ai and _OUTPUT_MAP:
        now = time.monotonic()
        if _needs_ao_send(now):
            client = _mdaq.get_ao_client()
            if client is not None:
                port_lock = _mdaq.get_lock()
                if port_lock.acquire(timeout=0.45):
                    try:
                        _escribir_salidas_analogicas(client)
                        _escribir_salidas_digitales(client)
                    finally:
                        port_lock.release()
                else:
                    logger.debug("DAQ bus ocupado (timeout lock 450ms) — reintentando escritura AO en próximo scan")

    V.i_P09_duracion_mSeg = V.t_P09_duracion.read()
