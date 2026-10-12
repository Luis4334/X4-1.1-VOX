# -*- coding: utf-8 -*-
"""
reparar_xampp_data.py
=====================
Restaura la salud de MariaDB en XAMPP tras corrupcion de 'LSN is in the future'
y error 1130 (Host not allowed).

Pasos:
1. Detiene procesos mysqld.exe en ejecucion.
2. Comenta 'innodb_force_recovery' en C:\\xampp\\mysql\\bin\\my.ini.
3. Respalda C:\\xampp\\mysql\\data como C:\\xampp\\mysql\\data_corrupta_<fecha>.
4. Recrea C:\\xampp\\mysql\\data a partir del backup limpio de fabrica (C:\\xampp\\mysql\\backup).
5. Inicia mysqld temporalmente.
6. Restaura el volcado completo de la base de datos 'x4' desde el archivo de respaldo.
"""
import os
import sys
import time
import shutil
import subprocess
import datetime

XAMPP = r"C:\xampp"
MYSQL_BIN = os.path.join(XAMPP, "mysql", "bin")
MYSQL_DATA = os.path.join(XAMPP, "mysql", "data")
MYSQL_BACKUP = os.path.join(XAMPP, "mysql", "backup")
MY_INI = os.path.join(MYSQL_BIN, "my.ini")
DUMP_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backups", "x4_full_ANTES_DE_CAMBIOS_2026-10-12.sql")

CREATE_NO_WINDOW = 0x08000000 if os.name == "nt" else 0

def log(msg):
    print(f"[REPARAR-XAMPP] {msg}", flush=True)

def kill_mysqld():
    log("Deteniendo procesos mysqld...")
    subprocess.run(["taskkill", "/F", "/IM", "mysqld.exe"],
                   capture_output=True, creationflags=CREATE_NO_WINDOW)
    time.sleep(2)

def arreglar_my_ini():
    if not os.path.isfile(MY_INI):
        return
    with open(MY_INI, "r", encoding="utf-8", errors="replace") as f:
        lines = f.readlines()
    nuevas = []
    for l in lines:
        if l.strip().lower().startswith("innodb_force_recovery"):
            nuevas.append(f"# {l.strip()}  # Desactivado para restaurar salud de BD\n")
            log("Desactivado innodb_force_recovery en my.ini")
        else:
            nuevas.append(l)
    with open(MY_INI, "w", encoding="utf-8") as f:
        f.writelines(nuevas)

def reconstruir_data():
    if not os.path.isdir(MYSQL_BACKUP):
        raise RuntimeError("No se encontro C:\\xampp\\mysql\\backup")
    ts = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_data = f"{MYSQL_DATA}_corrupta_{ts}"
    if os.path.isdir(MYSQL_DATA):
        log(f"Moviendo data corrupta a: {backup_data}")
        os.rename(MYSQL_DATA, backup_data)
    log("Copiando data limpia de fabrica desde C:\\xampp\\mysql\\backup...")
    shutil.copytree(MYSQL_BACKUP, MYSQL_DATA)
    log("Directorio data limpio creado.")

def iniciar_mysqld():
    log("Iniciando mysqld temporal para restauracion...")
    mysqld = os.path.join(MYSQL_BIN, "mysqld.exe")
    args = [mysqld]
    if os.path.isfile(MY_INI):
        args.append(f"--defaults-file={MY_INI}")
    args.append("--standalone")
    p = subprocess.Popen(args, cwd=MYSQL_BIN, creationflags=CREATE_NO_WINDOW,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(30):
        try:
            import socket
            with socket.create_connection(("127.0.0.1", 3306), timeout=1.0):
                log("MariaDB iniciado y escuchando en el puerto 3306.")
                return p
        except OSError:
            time.sleep(1)
    raise RuntimeError("No se pudo iniciar MariaDB en el puerto 3306")

def restaurar_dump():
    if not os.path.isfile(DUMP_FILE):
        raise RuntimeError(f"No se encontro el archivo de respaldo: {DUMP_FILE}")
    log(f"Restaurando base de datos 'x4' desde: {os.path.basename(DUMP_FILE)} (50 MB)...")
    mysql_cli = os.path.join(MYSQL_BIN, "mysql.exe")
    with open(DUMP_FILE, "rb") as f:
        r = subprocess.run([mysql_cli, "-u", "root", "--default-character-set=utf8mb4"],
                           stdin=f, capture_output=True, creationflags=CREATE_NO_WINDOW)
    if r.returncode != 0:
        err = r.stderr.decode("utf-8", "replace")[:300]
        raise RuntimeError(f"Error importando SQL: {err}")
    log("Base de datos 'x4' restaurada exitosamente con todas sus tablas e historicos.")

def main():
    log("=== INICIANDO SANEAMIENTO Y RESTAURACION DE MARIADB ===")
    kill_mysqld()
    arreglar_my_ini()
    reconstruir_data()
    iniciar_mysqld()
    restaurar_dump()
    log("=== PROCESO COMPLETADO EXITOSAMENTE ===")

if __name__ == "__main__":
    main()
