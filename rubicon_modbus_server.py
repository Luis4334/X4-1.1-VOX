# -*- coding: utf-8 -*-
"""
rubicon_modbus_server.py  --  Puente Modbus TCP (Esclavo / Servidor) X4-VOX -> PLC Rubicon
===========================================================================================
Script independiente en segundo plano que:
  1. Se suscribe en tiempo real a los datos de proceso de X4-VOX (Socket.IO http://127.0.0.1:5000).
  2. Publica un Servidor (Esclavo) Modbus TCP en el puerto 502 (0.0.0.0:502) para que el
     PLC Rubicon conectado por cable Ethernet lea los registros desde la IP de este PC.
  3. Expone cada variable en DOS bloques simultáneos (tanto en Holding Registers FC03 [4x]
     como en Input Registers FC04 [3x]):
       - Bloque Float32 IEEE-754 (2 registros por variable): direcciones 0..37  (40001..40038)
       - Bloque Int16 escalado x100 (1 registro por variable): direcciones 100..118 (40101..40119)
       - Heartbeat (contador vivo 0..65535 cada actualización): dirección 198 (40199)
       - Estado conexión X4-VOX (1=OK, 0=Desconectado): dirección 199 (40200)

Uso:
    python rubicon_modbus_server.py
    python rubicon_modbus_server.py --port 502 --order ABCD
    python rubicon_modbus_server.py --order CDAB   # Si el Rubicon usa Word-Swap en Float32
"""
from __future__ import annotations

import argparse
import logging
import socket
import struct
import threading
import time

import socketio
from pymodbus.datastore import (
    ModbusSequentialDataBlock,
    ModbusServerContext,
    ModbusSlaveContext,
)
from pymodbus.server import StartTcpServer

# ─────────────────────────────────────────────────────────────────────────────
# CONFIGURACIÓN PRINCIPAL
# ─────────────────────────────────────────────────────────────────────────────
DEFAULT_X4_URL = "http://127.0.0.1:5000"
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = 502
DEFAULT_FLOAT_ORDER = "ABCD"   # "ABCD" (Big-Endian estándar) | "CDAB" (Word-Swap) | "BADC" | "DCBA"

# ─────────────────────────────────────────────────────────────────────────────
# MAPA DE REGISTROS MODBUS TCP (0-based -> 1-based 40001+)
#   (addr_float, addr_int16_x100, key_en_X4, descripcion, unidad)
# ─────────────────────────────────────────────────────────────────────────────
REGISTER_MAP = [
    (0,  100, "r_WC",                   "Corte de Agua (WC)",                  "%"),
    (2,  101, "r_P_Gas",                "Presión de Gas (PI-01)",              "PSIG"),
    (4,  102, "r_P_Oil",                "Presión de Crudo (PI-02)",            "PSIG"),
    (6,  103, "r_T_Oil_C",              "Temperatura Crudo (TI-01)",           "°C"),
    (8,  104, "r_T_Gas",                "Temperatura Gas (TI-02)",             "°C"),
    (10, 105, "r_LIT_001",              "Nivel Separador (LI-01)",             "%"),
    (12, 106, "r_GVoidF",               "Fracción de Gas GVF (GAS-01)",        "%"),
    (14, 107, "r_v_oil_medida",         "Viscosidad Crudo (VI-01)",            "cP"),
    (16, 108, "r_PDT_02",               "DP Wedge Líquido (PDI-02)",           "inH2O"),
    (18, 109, "PDI_01",                 "DP Laminar Alta (PDI-01)",            "inH2O"),
    (20, 110, "PDI_03",                 "DP Laminar Baja (PDI-03)",            "inH2O"),
    (22, 111, "r_Transmisor_Gas",       "DP Wedge Gas (PDI-04)",               "inH2O"),
    (24, 112, "Q_Liq",                  "Caudal Líquido en Línea",             "BPD"),
    (26, 113, "Q_Crudo",                "Caudal Crudo en Línea",               "BPD"),
    (28, 114, "Q_Neto",                 "Caudal Crudo Neto",                   "BPD"),
    (30, 115, "Q_Agua",                 "Caudal Agua en Línea",                "BPD"),
    (32, 116, "Q_Dil",                  "Caudal Diluente",                     "BPD"),
    (34, 117, "Q_Gas",                  "Caudal Gas Estándar (FI-03)",         "MSCFD"),
    (36, 118, "Coriolis_Density",       "Densidad Coriolis",                   "g/cm3"),
    (38, 119, "Coriolis_Temp",          "Temperatura Coriolis",                "°C"),
    (40, 120, "Coriolis_Vol_flow_Rate", "Caudal Volumétrico Coriolis",         "BPD"),
]

ADDR_HEARTBEAT = 198   # 40199: contador 0..65535 (incrementa en cada paquete recibido de X4)
ADDR_X4_OK     = 199   # 40200: 1 = X4-VOX conectado enviando datos, 0 = desconectado
TOTAL_REGS     = 220

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("rubicon.bridge")


def encode_float32(value: float, order: str = "ABCD") -> list[int]:
    """Codifica un float IEEE-754 en 2 registros uint16 según el orden de bytes/palabras."""
    try:
        f = float(value)
        if f != f or f in (float("inf"), float("-inf")):
            f = 0.0
    except (TypeError, ValueError):
        f = 0.0

    raw = struct.pack(">f", f)  # A B C D
    a, b, c, d = raw[0], raw[1], raw[2], raw[3]
    order = order.upper()
    if order == "ABCD":
        ordered = bytes([a, b, c, d])
    elif order == "CDAB":
        ordered = bytes([c, d, a, b])
    elif order == "BADC":
        ordered = bytes([b, a, d, c])
    elif order == "DCBA":
        ordered = bytes([d, c, b, a])
    else:
        ordered = bytes([a, b, c, d])
    r0, r1 = struct.unpack(">HH", ordered)
    return [r0, r1]


def encode_int16_x100(value: float) -> int:
    """Codifica un float como entero 16-bit con signo escalado x100 (en formato uint16 Modbus)."""
    try:
        v = int(round(float(value) * 100.0))
    except (TypeError, ValueError):
        v = 0
    v = max(-32768, min(32767, v))
    return v & 0xFFFF


def create_modbus_context() -> tuple[ModbusSlaveContext, ModbusServerContext]:
    """Crea el datastore Modbus (Holding FC03 + Input FC04 sincronizados, 0-based)."""
    store = ModbusSlaveContext(
        di=ModbusSequentialDataBlock(0, [0] * 16),
        co=ModbusSequentialDataBlock(0, [0] * 16),
        hr=ModbusSequentialDataBlock(0, [0] * TOTAL_REGS),
        ir=ModbusSequentialDataBlock(0, [0] * TOTAL_REGS),
        zero_mode=True,
    )
    # single=True responde a cualquier Slave/Unit ID que envíe el PLC Rubicon
    context = ModbusServerContext(slaves=store, single=True)
    return store, context


def update_registers_from_process(
    store: ModbusSlaveContext,
    proc: dict,
    float_order: str,
    heartbeat: int,
    x4_ok: bool = True,
) -> None:
    """Actualiza los bloques Holding (FC03) e Input (FC04) con el diccionario process de X4-VOX."""
    for addr_f, addr_i, key, _desc, _unit in REGISTER_MAP:
        val = proc.get(key, 0.0)
        regs_f = encode_float32(val, float_order)
        reg_i = [encode_int16_x100(val)]
        # Escribir en Holding Registers (fc=3) e Input Registers (fc=4)
        store.setValues(3, addr_f, regs_f)
        store.setValues(4, addr_f, regs_f)
        store.setValues(3, addr_i, reg_i)
        store.setValues(4, addr_i, reg_i)

    status_regs = [heartbeat & 0xFFFF, 1 if x4_ok else 0]
    store.setValues(3, ADDR_HEARTBEAT, status_regs)
    store.setValues(4, ADDR_HEARTBEAT, status_regs)


def get_local_ips() -> list[str]:
    ips = []
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip not in ips and not ip.startswith("127."):
                ips.append(ip)
    except Exception:
        pass
    return ips or ["127.0.0.1"]


def print_register_table(port: int, float_order: str) -> None:
    ips = ", ".join(get_local_ips())
    print("\n" + "=" * 78)
    print("  PUENTE MODBUS TCP (SERVIDOR / ESCLAVO)  X4-VOX -> PLC RUBICON")
    print("=" * 78)
    print(f"  IP(s) de este PC : {ips}")
    print(f"  Puerto Modbus TCP: {port}   |   Unit/Slave ID: cualquiera (ej. 1)")
    print(f"  Orden Float32    : {float_order}   |   Funciones soportadas: FC03 (4x) y FC04 (3x)")
    print("-" * 78)
    print(f"  {'Tag X4-VOX':<24} {'Float32 (0-b / 4x)':<20} {'Int16 x100 (0-b / 4x)':<22} {'Unidad'}")
    print("-" * 78)
    for af, ai, key, _desc, unit in REGISTER_MAP:
        f_str = f"{af:2d}-{af+1:<2d} ({40001+af}-{40002+af})"
        i_str = f"{ai:3d}   ({40001+ai})"
        print(f"  {key:<24} {f_str:<20} {i_str:<22} {unit}")
    print("-" * 78)
    print(f"  {'Heartbeat (0..65535)':<24} {'198 (40199)':<20}")
    print(f"  {'Estado X4 (1=OK,0=Off)':<24} {'199 (40200)':<20}")
    print("=" * 78 + "\n", flush=True)


def run_x4_subscriber(store: ModbusSlaveContext, x4_url: str, float_order: str) -> None:
    """Hilo daemon que mantiene conexión Socket.IO con X4-VOX y actualiza los registros Modbus."""
    sio = socketio.Client(reconnection=True, reconnection_attempts=0, reconnection_delay=2, logger=False)
    state = {"hb": 0, "last_log": 0.0}

    @sio.event
    def connect():
        log.info(f"Conectado a X4-VOX ({x4_url}) — recibiendo tags en vivo...")

    @sio.event
    def disconnect():
        log.warning("Desconectado de X4-VOX — marcando estado=0 y reintentando...")
        store.setValues(3, ADDR_X4_OK, [0])
        store.setValues(4, ADDR_X4_OK, [0])

    @sio.on("process_data")
    def on_process_data(payload):
        proc = (payload or {}).get("process") or {}
        if not proc:
            return
        state["hb"] = (state["hb"] + 1) & 0xFFFF
        update_registers_from_process(store, proc, float_order, state["hb"], x4_ok=True)

        now = time.monotonic()
        if now - state["last_log"] >= 5.0:
            state["last_log"] = now
            log.info(
                f"Sync OK [HB={state['hb']}] | "
                f"r_WC={proc.get('r_WC', 0):.2f}% | "
                f"PI-01={proc.get('r_P_Gas', 0):.2f} | "
                f"TI-01={proc.get('r_T_Oil_C', 0):.2f}°C | "
                f"LI-01={proc.get('r_LIT_001', 0):.2f}% | "
                f"Q_Liq={proc.get('Q_Liq', 0):.2f} | "
                f"Q_Gas={proc.get('Q_Gas', 0):.3f}"
            )

    while True:
        try:
            if not sio.connected:
                sio.connect(x4_url, wait_timeout=5)
            time.sleep(2.0)
        except Exception as e:
            log.warning(f"Esperando a que X4-VOX arranque en {x4_url}... ({e})")
            store.setValues(3, ADDR_X4_OK, [0])
            store.setValues(4, ADDR_X4_OK, [0])
            time.sleep(3.0)


def main():
    parser = argparse.ArgumentParser(description="Servidor Modbus TCP X4-VOX -> PLC Rubicon")
    parser.add_argument("--host", default=DEFAULT_HOST, help="IP local de escucha (default: 0.0.0.0)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="Puerto Modbus TCP (default: 502)")
    parser.add_argument("--x4-url", default=DEFAULT_X4_URL, help="URL de X4-VOX (default: http://127.0.0.1:5000)")
    parser.add_argument(
        "--order",
        default=DEFAULT_FLOAT_ORDER,
        choices=["ABCD", "CDAB", "BADC", "DCBA"],
        help="Orden de bytes Float32 (default: ABCD)",
    )
    args = parser.parse_args()

    store, context = create_modbus_context()
    print_register_table(args.port, args.order)

    t = threading.Thread(
        target=run_x4_subscriber,
        args=(store, args.x4_url, args.order),
        daemon=True,
        name="X4Subscriber",
    )
    t.start()

    log.info(f"Iniciando Servidor Modbus TCP en {args.host}:{args.port} ...")
    try:
        StartTcpServer(context=context, address=(args.host, args.port))
    except PermissionError:
        log.error(
            f"Permiso denegado al abrir puerto {args.port}. "
            "Ejecuta la terminal como Administrador o usa otro puerto (--port 5020)."
        )
    except OSError as e:
        log.error(f"No se pudo abrir {args.host}:{args.port}: {e}")


if __name__ == "__main__":
    main()
