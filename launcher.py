"""
X4 VOX - Lanzador de producción (SQLite3 WAL nativo, 100% libre de XAMPP/MySQL)
================================================================================
Ejecutable que:
  1. Verifica e inicializa la base de datos local 'x4.db' en modo WAL y realiza
     el respaldo automático al arrancar (dentro de app.main()).
  2. Inicia el servidor del programa (Flask + SoftPLC) en el puerto 5000.
  3. Abre el navegador en http://localhost:5000

100% offline y autónomo: no requiere XAMPP ni servicios externos.
"""
import os
import sys
import time
import socket
import threading
import webbrowser

PORT_WEB = 5000

FROZEN = getattr(sys, "frozen", False)
RES_DIR = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
EXE_DIR = os.path.dirname(sys.executable) if FROZEN else os.path.dirname(os.path.abspath(__file__))
os.chdir(EXE_DIR)


def _setup_windowless_streams():
    """En modo sin consola (console=False), sys.stdout/sys.stderr son None en Windows.
    Redirige ambos a x4_vox.log (rotando a .bak si supera 5 MB) para evitar errores
    en print(), logging, Flask y Werkzeug."""
    if sys.stdout is not None and sys.stderr is not None:
        return
    log_path = os.path.join(EXE_DIR, "x4_vox.log")
    try:
        if os.path.exists(log_path) and os.path.getsize(log_path) > 5 * 1024 * 1024:
            bak_path = log_path + ".bak"
            if os.path.exists(bak_path):
                os.remove(bak_path)
            os.replace(log_path, bak_path)
        stream = open(log_path, "a", encoding="utf-8", errors="replace", buffering=1)
    except OSError:
        stream = open(os.devnull, "w", encoding="utf-8", errors="replace")
    if sys.stdout is None:
        sys.stdout = stream
    if sys.stderr is None:
        sys.stderr = stream


_setup_windowless_streams()


def log(msg):
    print(f"[X4-VOX] {msg}", flush=True)


def port_open(port, host="127.0.0.1", timeout=1.0):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def open_browser():
    for _ in range(90):
        if port_open(PORT_WEB):
            break
        time.sleep(1)
    webbrowser.open(f"http://localhost:{PORT_WEB}")


def main():
    print("=" * 60)
    print("  X4 VOX - MFM ORINOCO  (SQLite3 WAL Industrial)")
    print("  Cierre esta ventana para detener el programa.")
    print("=" * 60)

    if port_open(PORT_WEB):
        log("El programa ya está en ejecución. Abriendo navegador...")
        webbrowser.open(f"http://localhost:{PORT_WEB}")
        return

    threading.Thread(target=open_browser, daemon=True).start()

    import app as x4_app
    x4_app.main()


if __name__ == "__main__":
    main()
