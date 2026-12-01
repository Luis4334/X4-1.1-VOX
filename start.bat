@echo off
chcp 65001 >nul
echo ================================================
echo  MFM ORINOCO - Lanzador Principal (SQLite3 WAL)
echo ================================================
echo.
echo [1/2] Verificando dependencias Python...
pip install -r requirements.txt
echo.
echo [2/2] Iniciando servidor Flask + SoftPLC en puerto 5000...
echo       Base de datos local: x4.db (modo industrial WAL, sin XAMPP)
echo       Abre: http://localhost:5000
echo.
python app.py
pause
