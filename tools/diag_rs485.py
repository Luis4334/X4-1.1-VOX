# -*- coding: utf-8 -*-
"""
Diagnostico RS-485 crudo para X4-VOX.
Envia tramas Modbus RTU y muestra los BYTES CRUDOS recibidos, para distinguir:
  - SIN RESPUESTA (nada en el bus)
  - ECO (el puerto recibe su propia trama -> puerto RS-485 con eco / modo RS-232)
  - RESPUESTA CORTADA (llegan bytes pero CRC malo -> conmutacion TX/RX lenta)
  - OK
Prueba combinaciones de baudrate, paridad, RTS/DTR y Slave IDs.
Guarda todo en diag_rs485_log.txt junto al ejecutable.
"""
import os
import sys
import time

import serial
import serial.tools.list_ports

LOG_LINES = []


def log(msg=""):
    print(msg)
    LOG_LINES.append(msg)


def crc16(data: bytes) -> bytes:
    crc = 0xFFFF
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return bytes([crc & 0xFF, crc >> 8])


def frame(slave, fc, addr, count):
    body = bytes([slave, fc, addr >> 8, addr & 0xFF, count >> 8, count & 0xFF])
    return body + crc16(body)


def hx(b: bytes) -> str:
    return " ".join(f"{x:02X}" for x in b) if b else "(nada)"


def classify(req: bytes, rx: bytes, slave: int) -> str:
    if not rx:
        return "SIN RESPUESTA"
    data = rx
    tag = ""
    if data.startswith(req):
        tag = "ECO + "
        data = data[len(req):]
        if not data:
            return "SOLO ECO (el puerto recibe lo que transmite)"
    # Buscar una respuesta valida dentro de lo recibido
    for i in range(len(data)):
        if data[i] != slave:
            continue
        for end in range(i + 5, len(data) + 1):
            chunk = data[i:end]
            if crc16(chunk[:-2]) == chunk[-2:]:
                pre = f"{i} bytes basura antes + " if i else ""
                return tag + pre + "OK (CRC valido)"
    return tag + "RESPUESTA CORRUPTA / CORTADA (CRC invalido)"


def probe(ser, req, wait_s=0.6):
    ser.reset_input_buffer()
    ser.write(req)
    ser.flush()
    t0 = time.time()
    rx = b""
    last = t0
    while time.time() - t0 < wait_s:
        n = ser.in_waiting
        if n:
            rx += ser.read(n)
            last = time.time()
        elif rx and time.time() - last > 0.05:
            break
        time.sleep(0.002)
    return rx, (last - t0) * 1000 if rx else None


def main():
    log("=" * 70)
    log(" DIAGNOSTICO RS-485 X4-VOX  -  " + time.strftime("%Y-%m-%d %H:%M:%S"))
    log("=" * 70)
    ports = list(serial.tools.list_ports.comports())
    log("Puertos detectados:")
    for p in ports:
        log(f"  {p.device:8s} | {p.description} | HWID={p.hwid}")
    if not ports:
        log("  (ninguno)")
    log("")

    port = sys.argv[1] if len(sys.argv) > 1 else input("Puerto a probar (ej. COM1): ").strip().upper()
    ids_txt = sys.argv[2] if len(sys.argv) > 2 else (input("Slave IDs a probar [1,6]: ").strip() or "1,6")
    slaves = [int(x) for x in ids_txt.replace(" ", "").split(",") if x]

    bauds = [9600, 19200, 38400, 4800, 115200]
    parities = [("N", serial.PARITY_NONE), ("E", serial.PARITY_EVEN), ("O", serial.PARITY_ODD)]
    lines = [(None, None), (True, True), (False, False), (True, False), (False, True)]

    found = []
    for baud in bauds:
        for pname, par in parities:
            for rts, dtr in lines:
                try:
                    ser = serial.Serial(port, baud, bytesize=8, parity=par, stopbits=1, timeout=0)
                except Exception as e:
                    log(f"[ERROR] No se pudo abrir {port}: {e}")
                    return
                try:
                    if rts is not None:
                        ser.rts = rts
                        ser.dtr = dtr
                    time.sleep(0.1)
                    lab = "por defecto" if rts is None else f"RTS={int(rts)} DTR={int(dtr)}"
                    for s in slaves:
                        for fc, addr, cnt, name in [(4, 0, 1, "FC04 AI0"), (3, 32, 2, "FC03 HR32-33")]:
                            req = frame(s, fc, addr, cnt)
                            rx, ms = probe(ser, req)
                            res = classify(req, rx, s)
                            show = baud == 9600 and pname == "N" or "OK" in res or "ECO" in res or "CORRUPTA" in res
                            if show:
                                t = f"{ms:.0f}ms" if ms is not None else "-"
                                log(f"{baud:6d} 8{pname}1 {lab:14s} ID{s:<3d} {name:13s} -> {res}  [{t}]")
                                log(f"        TX: {hx(req)}")
                                log(f"        RX: {hx(rx)}")
                            if "OK" in res:
                                found.append((s, baud, pname, lab))
                finally:
                    ser.close()

    log("")
    log("=" * 70)
    log(" RESUMEN")
    log("=" * 70)
    for s in slaves:
        hits = [f for f in found if f[0] == s]
        if hits:
            combos = sorted({f"{b} 8{p}1 ({l})" for _, b, p, l in hits})
            log(f" Slave {s}: RESPONDE con -> " + "; ".join(combos))
        else:
            log(f" Slave {s}: NO RESPONDE en ninguna combinacion")
    log("")
    log("Interpretacion rapida:")
    log(" * SOLO ECO           -> COM1 esta en modo RS-232/RS-485 con eco. Revisar BIOS/jumpers.")
    log(" * CORRUPTA / CORTADA -> llega la respuesta pero se pierde el inicio: conmutacion")
    log("                         TX->RX lenta. Subir 'Response Delay' del M-7026 a 10-20 ms.")
    log(" * Responde solo con RTS/DTR fijo -> el convertidor necesita alimentacion por RTS/DTR.")
    log(" * NO RESPONDE nada   -> el M-7026 no recibe la trama: cableado, alimentacion o A/B.")

    out = os.path.join(os.path.dirname(os.path.abspath(sys.executable if getattr(sys, "frozen", False) else __file__)),
                       "diag_rs485_log.txt")
    with open(out, "w", encoding="utf-8") as f:
        f.write("\n".join(LOG_LINES))
    log(f"\nLog guardado en: {out}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    input("\nPresione ENTER para salir...")

