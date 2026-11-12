import threading
import logging

logger = logging.getLogger("orinoco.modbus_pool")

# Pool de clientes Modbus persistentes por puerto — evita el PermissionError 13
# en drivers Windows (CH340, FTDI) al abrir/cerrar el puerto.
_MODBUS_CLIENTS = {}
_MODBUS_CLIENTS_LOCK = threading.Lock()
_MODBUS_PORT_ERRORS = {}

# Locks de transacción por puerto — serializa los accesos de varios hilos
# (poller + endpoints /test y /poll) al mismo bus Modbus RS-485.
_MODBUS_PORT_LOCKS = {}
_MODBUS_PORT_LOCKS_META = threading.Lock()


def _make_key(port, baudrate, parity='N', stopbits=1):
    return f"{str(port).upper()}:{int(baudrate)}:{str(parity).upper()}:{int(stopbits)}"


def get_port_lock(port, baudrate, parity='N', stopbits=1):
    """Retorna (o crea) el lock de transacción para el puerto dado."""
    key = _make_key(port, baudrate, parity, stopbits)
    with _MODBUS_PORT_LOCKS_META:
        if key not in _MODBUS_PORT_LOCKS:
            _MODBUS_PORT_LOCKS[key] = threading.Lock()
        return _MODBUS_PORT_LOCKS[key]


def _is_client_socket_open(client) -> bool:
    """Verifica si el puerto serial subyacente del cliente pymodbus está realmente abierto."""
    if client is None:
        return False
    sock = getattr(client, "socket", None)
    if sock is not None:
        return bool(getattr(sock, "is_open", True))
    if hasattr(client, "is_socket_open"):
        try:
            return bool(client.is_socket_open())
        except Exception:
            pass
    return bool(getattr(client, "connected", False))


def is_port_open(port, baudrate, parity='N', stopbits=1) -> bool:
    """Retorna True si el puerto COM ya está abierto en el pool."""
    key = _make_key(port, baudrate, parity, stopbits)
    with _MODBUS_CLIENTS_LOCK:
        client = _MODBUS_CLIENTS.get(key)
        return _is_client_socket_open(client)


def get_port_error(port, baudrate, parity='N', stopbits=1) -> str:
    """Retorna el último error al intentar abrir el puerto físico COM (o '' si abrió bien)."""
    key = _make_key(port, baudrate, parity, stopbits)
    with _MODBUS_CLIENTS_LOCK:
        return _MODBUS_PORT_ERRORS.get(key, "")


def get_or_create_modbus_client(port, baudrate, parity='N', stopbits=1):
    """
    Retorna un cliente Modbus RTU persistente para el puerto dado.
    Si no existe o el puerto serial se cerró, intenta abrirlo y verifica connect().
    """
    port = str(port).upper()
    baudrate = int(baudrate)
    parity = str(parity).upper()
    stopbits = int(stopbits)
    key = _make_key(port, baudrate, parity, stopbits)
    with _MODBUS_CLIENTS_LOCK:
        client = _MODBUS_CLIENTS.get(key)
        if client is not None and _is_client_socket_open(client):
            _MODBUS_PORT_ERRORS[key] = ""
            return client

        # Si existía pero su socket se cerró, limpiarlo antes de recrear
        if client is not None:
            try:
                getattr(client, "_real_close", client.close)()
            except Exception:
                pass
            _MODBUS_CLIENTS.pop(key, None)

        try:
            from pymodbus.client import ModbusSerialClient
            try:
                client = ModbusSerialClient(
                    port=port, baudrate=baudrate, bytesize=8,
                    parity=parity, stopbits=stopbits, timeout=0.25, retries=0
                )
            except TypeError:
                client = ModbusSerialClient(
                    port=port, baudrate=baudrate, bytesize=8,
                    parity=parity, stopbits=stopbits, timeout=0.25
                )
            ok = client.connect()
            if not ok or not _is_client_socket_open(client):
                try:
                    client.close()
                except Exception:
                    pass
                err_msg = f"No se pudo abrir el puerto {port} (verifique que exista y no esté usado por otro programa)"
                _MODBUS_PORT_ERRORS[key] = err_msg
                logger.warning(f"[ModbusPool] {err_msg}")
                return None

            # CRÍTICO (pymodbus 3.6.x):
            # SyncModbusTransactionManager.execute() llama automáticamente a self.client.close()
            # cada vez que CUALQUIER esclavo RS-485 no responde (No Response received).
            # En un bus RS-485 compartido, eso cierra el puerto COM físico de Windows cada pocos
            # segundos, desconectando la DAQ/válvulas y causando PermissionError(13) en CH340/FTDI.
            # Interceptamos client.close() para mantener el puerto serial abierto y solo limpiar el buffer.
            client._real_close = client.close

            def _keep_alive_close(_c=client):
                sock = getattr(_c, "socket", None)
                if sock is not None and getattr(sock, "is_open", False):
                    try:
                        sock.reset_input_buffer()
                    except Exception:
                        pass
                    _c.last_frame_end = None
                    return
                _c._real_close()

            client.close = _keep_alive_close

            _MODBUS_CLIENTS[key] = client
            _MODBUS_PORT_ERRORS[key] = ""
            logger.info(f"[ModbusPool] Puerto {key} abierto OK (persistente anti-drop)")
            return client
        except Exception as e:
            err_msg = f"No se pudo abrir {port}: {e}"
            _MODBUS_PORT_ERRORS[key] = err_msg
            logger.warning(f"[ModbusPool] No se pudo crear cliente {key}: {e}")
            return None


def invalidate_modbus_client(port, baudrate, parity='N', stopbits=1):
    """Cierra y elimina el cliente persistente de un puerto (para reconexión física)."""
    key = _make_key(port, baudrate, parity, stopbits)
    with _MODBUS_CLIENTS_LOCK:
        client = _MODBUS_CLIENTS.pop(key, None)
        if client:
            try:
                getattr(client, "_real_close", client.close)()
            except Exception:
                pass
            logger.info(f"[ModbusPool] Cliente cerrado para {key}")
