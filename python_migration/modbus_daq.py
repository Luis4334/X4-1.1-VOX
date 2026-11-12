"""
Orinoco SoftPLC — Driver Modbus RTU Compartido
===============================================
Módulo centralizado de comunicación Modbus RTU.
Usado por fase2_entradas.py (lectura) y fase8_salidas.py (escritura).

ESTRATEGIA DE RENDIMIENTO:
  El cliente se abre UNA sola vez y se mantiene conectado entre ciclos.
  Si la conexión se pierde, se reintenta cada RECONNECT_COOLDOWN segundos
  para no saturar el bus en cada ciclo de 100 ms.
"""

import logging
import time
from pymodbus.client import ModbusSerialClient
from global_vars import V

logger = logging.getLogger("orinoco.modbus")

# ─────────────────────────────────────────────────────────────
DAQ_PORT     = "COM8"   # Puerto serial de tu tarjeta DAQ
DAQ_BAUDRATE = 9600     # Baudrate
DAQ_BYTESIZE = 8
DAQ_PARITY   = "N"      # "N"=Ninguno, "E"=Par, "O"=Impar
DAQ_STOPBITS = 1
DAQ_TIMEOUT  = 0.08     # 80 ms < 100 ms del ciclo PLC
DAQ_SLAVE_ID = 1        # ID esclavo Modbus

# Segundos mínimos entre intentos de reconexion (evita spamear el bus)
RECONNECT_COOLDOWN = 1.5
MAX_CONSECUTIVE_ERRORS = 5    # Fallos seguidos antes de declarar sin respuesta

# Estado interno
_CLIENT = None                # Referencia al cliente Modbus activo del pool
_port_open: bool = False      # True si el puerto serial COM está abierto físicamente
_connected: bool = False      # True si el esclavo DAQ respondió o el puerto está operativo
_slave_responding: bool = False  # True si el Slave ID respondió a lectura de registros
_last_attempt: float = 0.0    # timestamp del último intento fallido (para cooldown)
_last_error: str = ""         # mensaje del último error (expuesto a la UI)
_consecutive_errors: int = 0  # contador de fallos consecutivos de lectura AI

import modbus_pool


def check_port_status() -> bool:
    """
    Verifica si el puerto COM configurado para la DAQ está abierto (o puede abrirse)
    sin depender de ningún address o registro Modbus específico.
    """
    global _CLIENT, _port_open, _last_error
    if modbus_pool.is_port_open(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS):
        _CLIENT = modbus_pool.get_or_create_modbus_client(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)
        _port_open = _CLIENT is not None
        return _port_open
    # Intentar abrir el puerto si el cooldown ya pasó
    now = time.monotonic()
    if (now - _last_attempt) >= RECONNECT_COOLDOWN:
        client = modbus_pool.get_or_create_modbus_client(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)
        _CLIENT = client
        if client is not None:
            _port_open = True
            return True
        else:
            _port_open = False
            _last_error = modbus_pool.get_port_error(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS) or f"No se pudo abrir puerto {DAQ_PORT}"
            return False
    return _port_open


def get_ao_client():
    """
    Retorna el cliente Modbus activo desde el pool compartido para escritura AO,
    sin bloquearse por el cooldown de lectura AI (_last_attempt).
    """
    global _CLIENT, _port_open, _last_error
    client = modbus_pool.get_or_create_modbus_client(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)
    _CLIENT = client
    if client is not None:
        _port_open = True
        return client
    _port_open = False
    _last_error = modbus_pool.get_port_error(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS) or f"No se pudo abrir puerto {DAQ_PORT}"
    return None


def get_client():
    """
    Retorna el cliente Modbus activo desde el pool compartido.
    - Respeta RECONNECT_COOLDOWN cuando hubo un fallo previo para no saturar el bus COM cada 100 ms.
    """
    global _CLIENT, _port_open, _connected, _last_attempt, _last_error

    now = time.monotonic()
    # Si estamos en cooldown tras un error de lectura/conexión, esperar antes de reintentar
    if _last_attempt > 0.0 and (now - _last_attempt) < RECONNECT_COOLDOWN:
        _port_open = modbus_pool.is_port_open(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)
        return None

    # Obtener el cliente persistente del pool
    client = modbus_pool.get_or_create_modbus_client(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)
    _CLIENT = client

    if client:
        _port_open = True
        return client

    # Falló al abrir físicamente el puerto COM
    _last_attempt = now
    _port_open = False
    _connected = False
    _slave_responding = False
    V.b_Error_DAQ = True
    _last_error = modbus_pool.get_port_error(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS) or f"No se pudo abrir puerto {DAQ_PORT}"
    logger.warning(f"⚠️ No se pudo abrir puerto DAQ en {DAQ_PORT}: {_last_error}")
    return None


def get_lock():
    """Retorna el lock de transacción para el puerto de la DAQ."""
    return modbus_pool.get_port_lock(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)


def mark_slave_ok():
    """Marca que tanto el puerto COM como la lectura/escritura del Slave ID fueron exitosos."""
    global _port_open, _connected, _slave_responding, _last_attempt, _last_error, _consecutive_errors
    _port_open = True
    _connected = True
    _slave_responding = True
    _last_attempt = 0.0
    _last_error = ""
    _consecutive_errors = 0
    V.b_Error_DAQ = False


def mark_slave_no_response(error_detail: str = ""):
    """
    Se llama cuando el puerto COM SÍ está abierto pero el Slave ID / Address de canales
    no respondió a la petición Modbus.
    IMPORTANTE:
      - Tolera fallos transitorios en el bus RS-485 compartido: solo declara desconexión
        tras MAX_CONSECUTIVE_ERRORS fallos seguidos.
      - NO cierra el puerto COM compartido.
    """
    global _port_open, _connected, _slave_responding, _last_attempt, _last_error, _consecutive_errors
    _port_open = modbus_pool.is_port_open(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)
    _connected = _port_open
    _consecutive_errors += 1
    if _consecutive_errors < MAX_CONSECUTIVE_ERRORS:
        # Fallo aislado por colisión o cambio de turno RS-485: conservar último estado válido
        return
    _slave_responding = False
    V.b_Error_DAQ = True
    _last_attempt = time.monotonic()
    _last_error = error_detail or f"Puerto {DAQ_PORT} abierto OK — Slave {DAQ_SLAVE_ID} sin respuesta en registros AI"
    logger.warning("🟡 DAQ (%s): %s — reintento lectura en %.1f s", DAQ_PORT, _last_error, RECONNECT_COOLDOWN)


def mark_disconnected(error_detail: str = "", close_port: bool = True):
    """
    Llamar cuando se detecta un error físico del puerto serial (ej. desconexión USB,
    PermissionError) o cuando se fuerza reconexión/cambio de puerto.
    """
    global _port_open, _connected, _slave_responding, _last_attempt, _last_error
    _connected = False
    _slave_responding = False
    V.b_Error_DAQ = True
    _last_attempt = time.monotonic()  # inicia cooldown
    if error_detail:
        _last_error = error_detail

    if close_port:
        _port_open = False
        modbus_pool.invalidate_modbus_client(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)
        logger.warning("🟠 Puerto DAQ %s reiniciado — reintento en %.0f s", DAQ_PORT, RECONNECT_COOLDOWN)
    else:
        _port_open = modbus_pool.is_port_open(DAQ_PORT, DAQ_BAUDRATE, DAQ_PARITY, DAQ_STOPBITS)

