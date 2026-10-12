@echo off
chcp 65001 >nul
echo ============================================
echo  X4 VOX - Generador del ejecutable
echo ============================================
cd /d "%~dp0\.."

echo [1/5] Instalando dependencias de compilacion...
python -m pip install -r requirements.txt pyinstaller pyserial openpyxl simple-pid || goto :err

echo [2/5] Descargando fuentes para modo offline...
if not exist static\fonts python installer\fetch_fonts.py

echo [3/5] Preparando icono y SQL...
for %%f in (static\img\*.ico) do copy /Y "%%f" installer\icon.ico >nul
if not exist installer\x4_schema.sql echo ERROR: falta installer\x4_schema.sql & goto :err

echo [4/5] Compilando con PyInstaller...
python -m PyInstaller installer\X4-VOX.spec --noconfirm --clean --distpath dist --workpath build || goto :err

echo [5/5] Listo. Ejecutable en: dist\X4-VOX\X4-VOX.exe
pause
exit /b 0
:err
echo *** FALLO LA COMPILACION ***
pause
exit /b 1
