# -*- coding: utf-8 -*-
"""
optimizar_my_ini.py
===================
Script de hardening industrial para MySQL / MariaDB en XAMPP.

Acciones:
1. Respalda C:\\xampp\\mysql\\bin\\my.ini con fecha y hora.
2. Elimina la linea 'innodb_force_recovery = 1'.
3. Ajusta los parametros de InnoDB para tolerancia a fallas de energia y alto rendimiento:
   - innodb_buffer_pool_size = 256M (en lugar de 16M)
   - innodb_log_file_size = 64M (en lugar de 5M)
   - innodb_flush_log_at_trx_commit = 2 (reduce desgaste de disco y cuelgues por I/O)
   - innodb_doublewrite = 1 (proteccion contra corrupcion por apagones repentinos)
   - skip-name-resolve (acelera conexiones locales sin resolucion DNS lenta)
"""
import os
import shutil
import datetime

MY_INI = r"C:\xampp\mysql\bin\my.ini"

def optimizar():
    if not os.path.isfile(MY_INI):
        print(f"ERROR: No se encontro {MY_INI}")
        return False

    ts = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_path = f"{MY_INI}.backup_{ts}"
    shutil.copy2(MY_INI, backup_path)
    print(f"[*] Respaldo creado en: {backup_path}")

    with open(MY_INI, "r", encoding="utf-8", errors="replace") as f:
        lines = f.readlines()

    nuevas_lineas = []
    modificado_recovery = False

    for line in lines:
        stripped = line.strip().lower()
        if stripped.startswith("innodb_force_recovery"):
            nuevas_lineas.append(f"# {line.strip()}  # Desactivado para operacion normal el {ts}\n")
            modificado_recovery = True
            print("[-] Desactivado: innodb_force_recovery = 1")
        elif stripped.startswith("innodb_buffer_pool_size"):
            nuevas_lineas.append("innodb_buffer_pool_size = 256M\n")
            print("[+] Optimizado: innodb_buffer_pool_size = 256M")
        elif stripped.startswith("innodb_log_file_size"):
            nuevas_lineas.append("innodb_log_file_size = 64M\n")
            print("[+] Optimizado: innodb_log_file_size = 64M")
        elif stripped.startswith("innodb_flush_log_at_trx_commit"):
            nuevas_lineas.append("innodb_flush_log_at_trx_commit = 2\n")
            print("[+] Optimizado: innodb_flush_log_at_trx_commit = 2")
        else:
            nuevas_lineas.append(line)

    # Asegurar que se inserte skip-name-resolve e innodb_doublewrite si no estaban en [mysqld]
    contenido = "".join(nuevas_lineas)
    if "skip-name-resolve" not in contenido:
        contenido = contenido.replace("[mysqld]", "[mysqld]\nskip-name-resolve\ninnodb_doublewrite = 1")
        print("[+] Agregado: skip-name-resolve e innodb_doublewrite = 1")

    with open(MY_INI, "w", encoding="utf-8") as f:
        f.write(contenido)

    print("\n[OK] my.ini ha sido optimizado con exito para entorno industrial.")
    return True

if __name__ == "__main__":
    optimizar()
