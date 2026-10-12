# -*- mode: python ; coding: utf-8 -*-
import os
from PyInstaller.utils.hooks import collect_submodules, collect_data_files

ROOT = os.path.abspath(os.path.join(SPECPATH, ".."))
MIG = os.path.join(ROOT, "python_migration")

hidden = (
    collect_submodules("engineio") + collect_submodules("socketio")
    + collect_submodules("flask_socketio") + collect_submodules("mysql.connector")
    + collect_submodules("pymodbus") + collect_submodules("serial")
    + collect_submodules("simple_websocket") + collect_submodules("openpyxl")
    + collect_submodules("simple_pid")
    + ["mysql.connector.plugins.mysql_native_password",
       "mysql.connector.plugins.caching_sha2_password",
       "mysql.connector.plugins.sha256_password",
       "mysql.connector.locales.eng.client_error",
       "pymysql", "dns", "eventlet", "db_bootstrap"]
    + [f[:-3] for f in os.listdir(MIG) if f.endswith(".py")]   # modulos de python_migration
)

datas = [
    (os.path.join(ROOT, "index.html"), "."),
    (os.path.join(ROOT, "login.html"), "."),
    (os.path.join(ROOT, "static"), "static"),
    (os.path.join(MIG, "retained_vars.json"), "."),
    (os.path.join(MIG, "config_files"), "config_files"),
    (os.path.join(ROOT, "db_seed"), "db_seed"),
    (os.path.join(ROOT, "installer", "x4_schema.sql"), "sql"),
    (os.path.join(ROOT, "installer", "x4_seed_usuarios.sql"), "sql"),
    (os.path.join(ROOT, "config.py"), "."),
]
datas += collect_data_files("openpyxl")

a = Analysis(
    [os.path.join(ROOT, "launcher.py")],
    pathex=[ROOT, MIG],
    binaries=[],
    datas=datas,
    hiddenimports=hidden,
    excludes=["tkinter", "matplotlib", "numpy", "pandas", "PyQt5", "PySide6"],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, [],
    exclude_binaries=True,
    name="X4-VOX",
    console=True,                      # ventana de log; cerrarla detiene el programa
    icon=os.path.join(ROOT, "installer", "icon.ico"),
)
coll = COLLECT(
    exe, a.binaries, a.datas,
    strip=False, upx=False,
    name="X4-VOX",
)
