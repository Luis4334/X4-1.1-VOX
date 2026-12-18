@echo off
chcp 65001 >nul
title X4-VOX -> PLC Rubicon (Modbus TCP Servidor :502)
cd /d "%~dp0"
python rubicon_modbus_server.py --port 502 --order ABCD
pause
