"""
X4 VOX - Lanzador de producción
================================
Ejecutable que:
  1. Localiza XAMPP (C:\\xampp u otras rutas / variable XAMPP_DIR).
  2. Arranca MySQL de XAMPP si no está corriendo.
  3. Crea la base de datos 'x4' (esquema + usuarios) si no existe.
  4. Inicia el servidor del programa (Flask + SoftPLC) en el puerto 5000.
  5. Abre el navegador en http://localhost:5000

100% offline: todas las librerías, JS, CSS y fuentes viajan dentro del ejecutable.
"""
import os
import sys
import time
import socket
import subprocess
import threading
import webbrowser

PORT_WEB = 5000
PORT_DB = 3306

FROZEN = getattr(sys, "frozen", False)
RES_DIR = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
EXE_DIR = os.path.dirname(sys.executable) if FROZEN else os.path.dirname(os.path.abspath(__file__))
os.chdir(EXE_DIR)

CREATE_NO_WINDOW = 0x08000000


def log(msg):
    print(f"[X4-VOX] {msg}", flush=True)


def port_open(port, host="127.0.0.1", timeout=1.0):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def find_xampp():
    cands = [os.environ.get("XAMPP_DIR"), r"C:\xampp", r"D:\xampp", r"E:\xampp",
             r"C:\Program Files\xampp", r"C:\Program Files (x86)\xampp"]
    for c in cands:
        if c and os.path.isfile(os.path.join(c, "mysql", "bin", "mysqld.exe")):
            return c
    return None


_MYSQL_STARTED_BY_US = False

def ensure_mysql(xampp):
    global _MYSQL_STARTED_BY_US
    if port_open(PORT_DB):
        log("MySQL ya está en ejecución.")
        return True
    mysqld = os.path.join(xampp, "mysql", "bin", "mysqld.exe")
    ini = os.path.join(xampp, "mysql", "bin", "my.ini")
    log("Iniciando MySQL de XAMPP...")
    args = [mysqld]
    if os.path.isfile(ini):
        args.append(f"--defaults-file={ini}")
    args.append("--standalone")
    subprocess.Popen(args, cwd=os.path.join(xampp, "mysql", "bin"),
                     creationflags=CREATE_NO_WINDOW,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(60):
        if port_open(PORT_DB):
            log("MySQL iniciado.")
            _MYSQL_STARTED_BY_US = True
            return True
        time.sleep(1)
    return False


def shutdown_mysql(xampp):
    """Apagado limpio de MySQL para prevenir corrupción en InnoDB."""
    global _MYSQL_STARTED_BY_US
    if not _MYSQL_STARTED_BY_US or not xampp:
        return
    admin = os.path.join(xampp, "mysql", "bin", "mysqladmin.exe")
    if os.path.isfile(admin):
        log("Deteniendo MySQL de XAMPP limpiamente (mysqladmin shutdown)...")
        try:
            subprocess.run([admin, "-u", "root", "shutdown"],
                           capture_output=True, timeout=15, creationflags=CREATE_NO_WINDOW)
            log("MySQL detenido limpiamente.")
        except Exception as e:
            log(f"Aviso al detener MySQL: {e}")
        _MYSQL_STARTED_BY_US = False


def run_sql_file(xampp, path, db=None):
    mysql = os.path.join(xampp, "mysql", "bin", "mysql.exe")
    cmd = [mysql, "-u", "root", "--default-character-set=utf8mb4"]
    if db:
        cmd.append(db)
    with open(path, "rb") as f:
        r = subprocess.run(cmd, stdin=f, capture_output=True, creationflags=CREATE_NO_WINDOW)
    if r.returncode != 0:
        log(f"Error SQL ({os.path.basename(path)}): {r.stderr.decode('utf-8', 'replace')[:300]}")
    return r.returncode == 0


def ensure_database(xampp):
    mysql = os.path.join(xampp, "mysql", "bin", "mysql.exe")
    r = subprocess.run([mysql, "-u", "root", "-N", "-e",
                        "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='x4'"],
                       capture_output=True, creationflags=CREATE_NO_WINDOW)
    count = 0
    try:
        count = int(r.stdout.decode().strip() or 0)
    except ValueError:
        pass
    if count > 0:
        log(f"Base de datos 'x4' encontrada ({count} tablas).")
        return
    log("Base de datos 'x4' no existe. Creándola (primera ejecución)...")
    sql_dir = os.path.join(RES_DIR, "sql")
    run_sql_file(xampp, os.path.join(sql_dir, "x4_schema.sql"))
    run_sql_file(xampp, os.path.join(sql_dir, "x4_seed_usuarios.sql"), db="x4")
    log("Base de datos 'x4' creada.")


def open_browser():
    for _ in range(90):
        if port_open(PORT_WEB):
            break
        time.sleep(1)
    webbrowser.open(f"http://localhost:{PORT_WEB}")


def main():
    print("=" * 60)
    print("  X4 VOX - MFM ORINOCO  (versión de producción)")
    print("  Cierre esta ventana para detener el programa.")
    print("=" * 60)

    if port_open(PORT_WEB):
        log("El programa ya está en ejecución. Abriendo navegador...")
        webbrowser.open(f"http://localhost:{PORT_WEB}")
        return

    xampp = find_xampp()
    if not xampp:
        log("ERROR: No se encontró XAMPP. Instálelo en C:\\xampp (o defina XAMPP_DIR).")
        input("Presione ENTER para salir...")
        return
    if not ensure_mysql(xampp):
        log("ERROR: No se pudo iniciar MySQL. Inícielo desde el panel de XAMPP.")
        input("Presione ENTER para salir...")
        return
    ensure_database(xampp)

    threading.Thread(target=open_browser, daemon=True).start()

    try:
        import app as x4_app
        x4_app.main()
    finally:
        shutdown_mysql(xampp)


if __name__ == "__main__":
    main()
