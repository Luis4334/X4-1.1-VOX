# Manual de Operación Paso a Paso — Sistema X4-1.1 VOX (MFM Orinoco)

Guía operativa completa, pantalla por pantalla, diseñada para el operador e ingeniero de pruebas de pozo. Explica qué hace cada vista, qué botones y parámetros contiene, cómo operarla paso a paso y qué efectos reales produce cada acción sobre las válvulas, las comunicaciones, los cálculos del SoftPLC, la base de datos y los reportes.

---

## Índice de Contenidos y Mapa de Pantallas

| Capítulo | Pantalla / Módulo | Ubicación en el Menú Lateral | Propósito Principal |
|---|---|---|---|
| **1** | **Arranque y Entorno General** | Barra superior y Menú lateral | Encendido del sistema, estado de conexión/BD, navegación y paro seguro de lazos |
| **2** | **Inicio / Proceso (P&ID) + Modal PID** | `Inicio / Proceso` | Supervisión en vivo del separador, instrumentos, alarmas, errores `ERR` y control `PIC-01` / `LIC-01` |
| **3** | **Monitor Variables** | `Monitor Variables` | Personalización de tarjetas extra sobre la imagen P&ID (Modbus RTU, DAQ, HART) |
| **4** | **Histórico de Alarmas** | `Hist. Alarmas` | Consulta en vivo e histórica de transiciones de alarma y exportación a Excel |
| **5.1** | **Inicio de Prueba** | `Prueba` → `Inicio Prueba` | Carga de datos del pozo, inicio, detención validada o aborto de pruebas |
| **5.2** | **Data Cruda** | `Prueba` → `Data Cruda` | Tendencias temporales en vivo de hasta 7 variables de proceso |
| **5.3** | **Prueba Progreso** | `Prueba` → `Prueba Progreso` | Seguimiento en vivo de volúmenes acumulados y tasas estimadas (línea y estándar) |
| **5.4** | **Reportes** | `Prueba` → `Reportes` | Descarga de reportes Excel (`.xlsx`) por rango de fechas o por histórico de pruebas |
| **6.1** | **Propiedades + PVT + Modal DATOS PVT** | `Configuracion` → `Propiedades` (botón `PVT`) | Propiedades físicas de referencia, factores `Z`, modo PVT (Calculada/Ingresada) y Balance de Masa |
| **6.2** | **Rangos y Alarmas** | `Configuracion` → `Rangos y Alarmas` | Umbrales `HH/H/L/LL`, banda muerta `DB`, protección de sobrepresión y Modo Manual |
| **6.3** | **Selección de Instrumentos** | `Configuracion` → `Seleccion Instrumentos` | Conmutación lógica de transmisores, PID gas, diluente, cuña de gas y medidor líquido |
| **6.4** | **Selección de Fórmulas** | `Configuracion` → `Selección de Fórmulas` | Selección de modelos de viscosidad y criterios de conmutación Reynolds/Delta |
| **6.5** | **Datos de Calibración** | `Configuracion` → `Datos Calibración` | Geometría y coeficientes de medidores Wedge Gas, Wedge Crudo y Laminar |
| **6.6** | **Config AI/AO/DI/DO (DAQ)** | `Configuracion` → `Config AI/AO/DI/DO` | Comunicación Modbus RTU con módulo DAQ M-7026, escalamiento 4–20 mA y salidas AO a válvulas |
| **6.7** | **Config HART** | `Configuracion` → `Config HART` | Gateway ICP DAS HRT-711, diagnóstico de 15 slots, mapeo de PV1–PV4 y detección de errores |
| **6.8** | **Configuración Modbus** | `Configuracion` → `Configuración Modbus` | Administración de dispositivos Modbus RTU seriales, comandos, intercambio de bytes y variables |
| **6.9** | **Config de Reporte** | `Configuracion` → `Config de Reporte` | Selección de tags, variables internas `V.*`, metadatos y hoja resumen incluidos en el Excel |
| **7** | **Guías Rápidas de Operación** | Toda la aplicación | Procedimientos paso a paso de turno, prueba de pozo, atención a fallas y prioridad de señales |

---

## Capítulo 1 — Arranque del Sistema y Entorno General

### 1.1 Arranque del Sistema (`X4-VOX.exe` y Acceso Web)

1. **Inicio del ejecutable**: Haga doble clic en `X4-VOX.exe` (o inicie desde código fuente con `python launcher.py` / `start.bat`).
   - El programa corre sin ventana de consola negra y guarda los registros técnicos en `x4_vox.log` (con respaldo automático en `x4_vox.log.bak` si supera 5 MB).
   - Si el puerto `5000` ya está en uso (el sistema ya estaba abierto), no abre un segundo servidor: simplemente abre el navegador en la sesión existente.
2. **Apertura automática del navegador**: Cuando el servidor web queda listo, se abre automáticamente su navegador predeterminado en **`http://localhost:5000`**, entrando directo a la pantalla **`Inicio / Proceso`** (no pide usuario ni contraseña).
   - También puede abrirse desde otra PC en la misma red usando `http://<IP_DEL_EQUIPO>:5000`.
3. **Qué ocurre automáticamente al arrancar**:
   - **Base de datos local offline (`x4.db`)**: El sistema utiliza SQLite3 WAL 100 % autónomo (sin requerir XAMPP ni MySQL). Al encender verifica la integridad de la base y guarda un respaldo automático en la carpeta `backups/` (conserva los últimos 5 respaldos; si detecta corrupción, restaura el último respaldo válido).
   - **Restauración de parámetros**: Carga la configuración de DAQ, selección de instrumentos, PIDs (`PIC-01` y `LIC-01`), propiedades, overrides manuales, protecciones de sobrepresión, datos de prueba (reconectando automáticamente si había una prueba activa) y configuración PVT.
   - **Cuatro motores en segundo plano**:
     - Motor SoftPLC (`ScanEngine`) cada **1000 ms (1 s)** ejecutando cálculos y lazos.
     - Actualización en vivo a pantalla (`WebSocket`) cada **250 ms**, registro histórico y evaluación de alarmas cada **~5 s**.
     - Lector **HART** continuo en tiempo real.
     - Lector **Modbus RTU** continuo.

### 1.2 Barra Superior

De izquierda a derecha muestra:

1. **Logo izquierdo (`Vox X4`)**.
2. **Indicador rojo pulsante `🔴 Prueba en Proceso`**: Aparece únicamente mientras existe una prueba de pozo en ejecución. Sirve como alerta visual permanente sin importar en qué pantalla se encuentre el operador.
3. **Botón de Tema Claro / Oscuro (ícono de Sol ☀️ / Luna 🌙)**: Alterna la interfaz entre modo oscuro y modo claro. La preferencia se recuerda en el navegador (`localStorage`). No afecta cálculos ni comunicaciones.
4. **Reloj digital**: Muestra la hora actual del equipo (`HH:MM:SS`).
5. **LED de estado de conexión y base de datos**:
   - 🟢 **Verde**: Comunicación en tiempo real (WebSocket) activa y base de datos respondiendo correctamente *(nota técnica: el texto emergente histórico dice `"BD MySQL conectada"`, aunque la base activa es SQLite3 local)*.
   - 🟠 **Naranja**: Hay conexión WebSocket con el servidor, pero falló la verificación de la base de datos.
   - 🔴 **Rojo**: Sin conexión WebSocket (el servidor `X4-VOX.exe` se cerró o se perdió conexión con la PC servidor).
6. **Logo derecho (`Vox Home`)**.

### 1.3 Menú Lateral Colapsable y Notificaciones

- **Botón `◀` / `☰`**: Contrae el menú lateral a una barra angosta de íconos (`☰`) o lo expande completo (`◀`). En pantallas pequeñas se contrae automáticamente al seleccionar una opción.
- **Estructura exacta del menú**:
  - `Inicio / Proceso`
  - `Monitor Variables`
  - `Hist. Alarmas`
  - `🧪 Prueba` (submenú desplegable):
    - `Inicio Prueba`
    - `Data Cruda`
    - `Prueba Progreso`
    - `Reportes`
  - `Configuracion` (submenú desplegable):
    - `Propiedades` *(contiene el botón `PVT` para acceder a Cálculos PVT y Balance de Masa)*
    - `Rangos y Alarmas`
    - `Seleccion Instrumentos`
    - `Selección de Fórmulas`
    - `Datos Calibración`
    - `Config AI/AO/DI/DO`
    - `Config HART`
    - `Configuración Modbus`
    - `Config de Reporte`
- **Notificaciones emergentes (`Toasts`)**: Aparecen en la esquina inferior derecha durante **3 segundos** en verde (acción guardada/exitosa) o rojo (advertencia, error o lazos deshabilitados).

### 1.4 Botones Críticos Inferiores del Menú Lateral

1. **Botón `🔴 Deshab. Lazos` / `🟡 Habilit. Lazos`** *(visible en todas las pantallas)*:
   - **Cuando está en rojo (`🔴 Deshab. Lazos`)**: Los lazos PID están activos. Al presionarlo, **deshabilita ambos lazos de control** y envía las válvulas a **posición de falla segura**:
     - **`LCV-01` (Nivel) → `100.0 %` (totalmente abierta)**.
     - **`PCV-01` (Presión) → `0.0 %` (totalmente cerrada)**.
   - **Cuando está en amarillo (`🟡 Habilit. Lazos`)**: Los lazos están deshabilitados. Al presionarlo, devuelve el control a sus modos configurados (`Auto` o `Manual`) **siempre y cuando no exista una condición activa de sobrepresión** (`PI-01 ≥ SP HH` o `PI-02 ≥ SP HH`).
   - *Efecto*: Se guarda inmediatamente en la base de datos (`instrument_selection_config`) y persiste tras reinicios.
2. **Accesos rápidos `⚙️ PIC-01` y `⚙️ LIC-01`** *(visibles únicamente cuando está abierta la pantalla `Inicio / Proceso`)*: Abren la ventana emergente de control PID de cada lazo.

---

## Capítulo 2 — Pantalla `Inicio / Proceso` (P&ID Principal) + Ventana `PidModal`

Es la pantalla principal de operación del separador trifásico. Muestra el diagrama de proceso en tiempo real, el estado de los instrumentos, las válvulas de control y la tabla comparativa de caudales.

### 2.1 Elementos Visibles sobre el Diagrama P&ID

1. **Indicador `Método Activo`** (esquina superior izquierda):
   - `🌀 LAMINAR`: El SoftPLC está calculando el caudal de líquido mediante los medidores laminares.
   - `🔷 WEDGE`: El SoftPLC está calculando el caudal de líquido mediante la cuña de crudo.
   - `❓ INDETERMINADO`: Ninguno de los dos métodos está activo aún.
2. **Banner central `⚠️ LAZOS DESHABILITADOS`**: Aparece cuando los lazos PID fueron deshabilitados manual o automáticamente por sobrepresión. Indica que `LCV-01` está forzada al 100 % y `PCV-01` al 0 %.
3. **Animación del Separador**:
   - Muestra el nivel total del líquido (entre `0`, `50` y `100 %`) usando **`LIT-01`** o **`LIT-01-Aux`** según el selector elegido en `Seleccion Instrumentos`.
   - Divide visualmente el contenido en **capa superior marrón (crudo)** y **capa inferior azul (agua)** según el valor en vivo de **Corte de Agua (`WC %`)**, mostrando la etiqueta `WC XX%` cuando la capa de agua supera el 14 % de altura.
4. **Tarjetas / Tags de Instrumentos** *(solo lectura)*:

| Zona del P&ID | Tag en Pantalla | Variable / Medición | Unidad y Decimales | Tag de Alarma |
|---|---|---|---|---|
| **Separador** | `LIT-01` o `LIT-01-Aux` | Nivel del separador + barra % | `%` (1 dec.) | `LI-01` o `NIV-AUX` |
| **Línea Gas (arriba)** | `FIT-03` | Flujo de gas estándar | `MSCFD` (2 dec.) | `FI-03` |
| **Línea Gas (arriba)** | `PIT-01` | Presión de gas | `PSIG` (2 dec.) | `PI-01` |
| **Línea Gas (arriba)** | `TIT-02` | Temp. gas (y línea sec. temp. crudo `°F`) | `°C` (1 dec.) / `°F` (2 dec.) | `TI-02` *(ícono 🔴 en alarma)* |
| **Línea Líquido (abajo)** | `Laminar A` | Presión diferencial Laminar | `inH2O` (2 dec.) | `PDI-01` |
| **Línea Líquido (abajo)** | `Wedge` | Presión dif. Wedge (y línea sec. `P_Oil`) | `inH2O` (2 dec.) / `PSIG` (2 dec.) | `PDI-02` |
| **Línea Líquido (abajo)** | `TIT-01` | Temperatura de mezcla | `°C` (2 dec.) | `TI-01` |
| **Línea Líquido (abajo)** | `WC` | Corte de agua + barra % | `%` (1 dec.) | `WC` |
| **Línea Líquido (abajo)** | `VIT-01` | Viscosidad medida | `CP` (1 dec.) | `VI-01` |
| **Línea Líquido (abajo)** | `A %GAS-01` | Fracción de vacío de gas (GVF) | `%` (1 dec.) | `GAS-01` *(ícono 🔥 en alarma)* |
| **Bloque Coriolis** | `Densidad` | Densidad medida por Coriolis | `gr/cm³` (3 dec.) | `Coriolis_Density` |
| **Bloque Coriolis** | `Temperatura` | Temperatura medida por Coriolis | `°F` (2 dec.) | `Coriolis_Temp` |
| **Bloque Coriolis** | `Caudal` | Caudal diluente (`r_caudal_dil_BM`) | `BB/D` (2 dec.) | `Coriolis_Vol_flow_Rate` |

5. **Tarjetas personalizadas del `Monitor Variables`**: Si el operador agregó tarjetas extra en `Monitor Variables`, aparecen superpuestas sobre el P&ID en sus coordenadas guardadas (se refrescan cada **1 s**). Si su canal de comunicación falla, muestran borde rojo, etiqueta **`ERR`** y valor **`0.0000`**.

### 2.2 Código Visual de Alarmas y Errores de Comunicación (`ERR` + `0.00`)

- **Alarmas de proceso** *(según los setpoints configurados en `Rangos y Alarmas`, evaluados en orden `HH → H → LL → L`)*:
  - 🔴 **Rojo parpadeante rápido (`HH`)**: Valor igual o mayor a `SP HH`.
  - 🟠 **Ámbar fijo (`H`)**: Valor igual o mayor a `SP H`.
  - 🔴/🟣 **Rojo/púrpura parpadeante (`LL`)**: Valor igual o menor a `SP LL`.
  - 🔵 **Azul fijo (`L`)**: Valor igual o menor a `SP L`.
- **Error de comunicación (`ERR` y reseteo a `0`)**:
  - Cuando un instrumento **HART** o **Modbus RTU** pierde comunicación o entra en falla (y no está en Modo Manual), la tarjeta del P&ID se pone en **rojo oscuro con badge `ERR`** y muestra **`0.00`** (o `0.0` / `0.000` según los decimales del tag).
  - **Efecto importante en datos y reportes**: El sistema fuerza a **`0.0`** esa variable tanto en la memoria del SoftPLC como en el registro histórico de lecturas para los reportes. De esta forma **nunca se guarda un valor congelado antiguo** que pueda falsear una prueba de pozo.

### 2.3 Bloques de Válvulas (`PIC-01 / PCV-01` y `LIC-01 / LCV-01`)

Son los **únicos elementos interactivos (clicables)** dentro del diagrama P&ID:
- Muestran el tag del controlador (`PIC-01` o `LIC-01`), un botón de estado **`Auto`** (verde) o **`Manual`** (naranja), y el porcentaje de apertura actual de la válvula (`PCV-01 XX.X%` y `LCV-01 XX.X%`).
- **Al hacer clic en el botón `Auto` / `Manual`** (o en `⚙️ PIC-01` / `⚙️ LIC-01` en el menú lateral), se abre la ventana emergente **`PidModal`**.

### 2.4 Tabla Inferior de Caudales

Debajo del diagrama aparecen 6 columnas (`Q LIQ (BBLD)`, `Q CRUDO (BBLD)`, `Q NETO (BBLD)`, `Q DIL (BBLD)`, `Q AGUA (BBLD)`, `Q GAS (MCFD)`) con dos filas:
- **`ESTIMADOS`**: Caudales diarios promedio proyectados a partir del volumen acumulado durante la prueba en curso (`Volumen Acumulado / Tiempo Transcurrido × 86400`). Mientras no haya prueba activa o recién iniciada, reflejan el promedio acumulado del ciclo.
- **`MEDIDOS`**: Caudales instantáneos en tiempo real calculados ciclo a ciclo (`Q_Dil` es `0` cuando Inyección de Diluente = `NO`, y `Q_Neto = Q_Crudo - Q_Dil`).

---

### 2.5 Ventana Emergente de Control PID (`PidModal`: `PIC-01` y `LIC-01`)

Permite operar las válvulas de presión/nivel del separador y sintonizar los parámetros del controlador.

#### Campos de la ventana

1. **Encabezado**:
   - `PIC-01 – Control de Presión (PCV-01)` *(o `Control de Nivel (PCV-01)` si en `Seleccion Instrumentos` se asignó el PID de Gas a Nivel)*.
   - `LIC-01 – Control de Nivel (LCV-01)`.
2. **`PV` (solo lectura, 3 decimales)**: Variable de proceso medida en vivo (`PSIG` o `%`).
3. **`CV` (solo lectura, 2 decimales)**: Apertura actual enviada a la válvula (`0.00` a `100.00 %`).
4. **`SP` (`step 0.1`)**: Valor deseado (Setpoint) al que el lazo intentará mantener el proceso en modo `Auto`.
5. **Selector `MANUAL / AUTO`**:
   - **`Auto`**: El controlador calcula automáticamente la apertura de la válvula.
   - **`Manual`**: El operador fija directamente la apertura deseada en `CV Manual`.
6. **`CV Manual`** *(visible solo en modo `Manual`, rango `0` a `100`, `step 0.5`)*: Porcentaje fijo de apertura deseado para la válvula.
7. **`SP Manual`** *(visible solo en modo `Manual`)*: Campo informativo heredado; **no modifica el comportamiento del SoftPLC ni se guarda** al pulsar Guardar.
8. **`⚙️ Parámetros PID`**:
   - **`Kp`** (`min 0`, `step 0.01`): Ganancia proporcional (respuesta inmediata ante el error).
   - **`Ki`** (`min 0`, `step 0.001`): Ganancia integral (corrige el error sostenido en el tiempo).
   - **`Kd`** (`min 0`, `step 0.001`): Se guarda en base de datos por compatibilidad, pero **el bloque de control interno opera como controlador PI** (el término derivativo no interviene en la ecuación).

#### Cómo operar paso a paso y efectos reales

1. Haga clic en `Auto`/`Manual` del bloque `PIC-01` o `LIC-01` (o en el botón lateral).
2. Ajuste `SP`, cambie entre `Auto` / `Manual` (y si eligió `Manual`, ingrese `CV Manual` entre `0` y `100`) y, de ser necesario, ajuste `Kp` / `Ki`.
3. Pulse **`💾 Guardar`** *(o `✕` / clic fuera para cancelar sin aplicar)*.
4. **Efectos inmediatos en hardware y PLC**:
   - Actualiza los parámetros en memoria del SoftPLC y los guarda en la tabla `configuracion_actual` (sobreviven a reinicios).
   - Fuerza de inmediato la escritura hacia las salidas analógicas 4–20 mA del módulo DAQ M-7026: **`LCV-01` en AO CH0 (reg `32`)** y **`PCV-01` en AO CH1 (reg `33`)**.
   - **Jerarquía de prioridades**: Si los lazos están **Deshabilitados** (`Deshab. Lazos` o sobrepresión), el sistema **ignora `Auto` y `Manual`** y fuerza `LCV-01 = 100 %` / `PCV-01 = 0 %`. En operación normal, pasar de `Manual` a `Auto` realiza transferencia suave sin saltos bruscos en la válvula.

---

## Capítulo 3 — Pantalla `Monitor Variables`

Permite agregar tarjetas personalizadas sobre la imagen P&ID para mostrar variables adicionales de Modbus RTU, canales DAQ (mA) o registros HART que no tienen una caja fija en el diagrama original.

### 3.1 Panel Izquierdo — Creación y Lista de Tarjetas

1. **`Fuente / Variable`**: Lista desplegable agrupada en tres orígenes:
   - `📡 Modbus RTU`: Variables configuradas en `Configuración Modbus`.
   - `🔌 DAQ`: Canales analógicos AI del M-7026 (valor en mA).
   - `📶 HART`: Corriente (`_mA`) y variables primarias (`_PV1` a `_PV4`) de cada slot HART habilitado.
   - Al elegir una variable, debajo se muestra su fuente y su valor en vivo actual.
2. **`Etiqueta (descripción)`**: Texto corto que aparecerá en el encabezado de la tarjeta (ej. `Caudal Gas`, `Presión Cabezal`). Puede presionar `Enter` para agregarla rápidamente.
3. **`Color de tarjeta`**: Paleta de 6 colores (`Azul`, `Cyan`, `Verde`, `Ámbar`, `Rojo`, `Púrpura`).
4. **Botón `＋ Agregar al P&ID`**: Coloca la nueva tarjeta sobre el lienzo P&ID y la guarda en base de datos.
5. **Lista rápida `Variables Disponibles`**: Muestra todas las variables disponibles con su valor actualizado cada **2 segundos**. Hacer clic sobre cualquier fila rellena automáticamente los campos `Fuente / Variable` y `Etiqueta` para ahorrar tiempo.
6. **Lista `En el P&ID`**: Enumera todas las tarjetas ya colocadas, con su color, valor en vivo, botón individual `✕` para eliminar una tarjeta y botón **`🗑 Limpiar`** (pide confirmación) para borrar todas las tarjetas personalizadas.
7. **Panel `👁️ Tags de Proceso (P&ID)`**: Permite **ocultar o mostrar** de forma editable cualquiera de los 15 tags predeterminados del diagrama (`LIT-01`, `FIT-03`, `PIT-01`, `TIT-02`, `Laminar A`, `Wedge`, `TIT-01`, `WC`, `VIT-01`, `A %GAS-01`, `Coriolis`, `PIC-01` y `LIC-01`), con botones rápidos **`Todos`** y **`Ninguno`**. Los cambios se guardan automáticamente (`pid_tags_visibility.json`) y se sincronizan en tiempo real con **`Inicio / Proceso`**.

### 3.2 Panel Derecho — Editor Visual de Posiciones sobre P&ID

- Muestra la misma imagen P&ID con los tags fijos y sus **tarjetas personalizadas**.
- **Cómo posicionar**: Haga clic sostenido sobre cualquier tarjeta personalizada y arrástrela hasta el punto deseado del diagrama; al soltarla se guarda automáticamente en la base de datos (`canvas_layout`, con un retardo de 600 ms).
- **Notas prácticas importantes**:
  - Existe **un solo diseño global** compartido para el P&ID; las tarjetas tienen tamaño fijo (no se redimensionan).
  - En este editor se muestra el valor en vivo (`0` si hay falla), mientras que el borde rojo con el badge **`ERR`** y formato **`0.0000`** se visualiza en la pantalla de operación **`Inicio / Proceso`**.

---

## Capítulo 4 — Pantalla `Hist. Alarmas`

Muestra el registro automático de cada vez que una variable entra o sale de un nivel de alarma (`HH`, `H`, `L`, `LL`, `OK`).

### 4.1 Notificaciones y Botones Superiores

- **Banner rojo parpadeante (`🚨 X nueva(s) alarma(s) registrada(s)`)**: Aparece automáticamente durante 5 segundos cuando ocurre una nueva transición en tiempo real compatible con los filtros activos.
- **`🔄 Actualizar`**: Vuelve a consultar la base de datos con los filtros aplicados y regresa a la página 1. (Además, la tabla se refresca automáticamente cada **10 segundos** y por WebSocket en tiempo real).
- **`📥 Descargar Excel`**: Genera y descarga un archivo `.xlsx` (`Historico_Alarmas_YYYYMMDD_HHMMSS.xlsx`) con los filtros activos (hasta **15,000** registros en orden cronológico, con colores por severidad y autofiltro).
- **`🗑️ Limpiar Alarmas`**: Solicita confirmación para borrar todo el histórico. *(Advertencia operativa: en la versión actual del sistema, el servidor bloquea el borrado por seguridad (`405`) para preservar la trazabilidad de auditoría, por lo que el botón mostrará un aviso de error al intentar borrar).*
- *Nota*: No existe botón de reconocimiento ("Acknowledge / ACK") individual ni masivo; el sistema funciona como registrador cronológico automático cada **~5 segundos** aplicando la banda muerta (`DB`) al retornar a normal (`✅ Normal`).

### 4.2 Filtros de Búsqueda, Tarjetas Resumen y Tabla

1. **Filtros**:
   - **`Desde` / `Hasta`**: Selector de fecha y hora (por defecto últimas 24 horas).
   - **`Instrumento`**: `Todos` o cualquiera de los 14 tags principales (`FI-03`, `GAS-01`, `LI-01`, `NIV-AUX`, `PDI-01`..`PDI-04`, `PI-01`, `PI-02`, `TI-01`, `TI-02`, `VI-01`, `WC`).
   - **`Nivel de Alarma`**: `Todos`, `🔴 HH (Alto-Alto)`, `🟠 H (Alto)`, `🟡 L (Bajo)`, `🟣 LL (Bajo-Bajo)` o `✅ OK (Retorno Normal)`.
   - **Botones de período rápido**: `Última hora`, `6 horas`, `24 horas`, `7 días` y `30 días` (aplican el rango y recargan de inmediato). Al editar fechas o combos manualmente, presione **`🔄 Actualizar`** para aplicar.
2. **Tarjetas de conteo**: Muestran la cantidad de eventos en la consulta actual clasificados por `Alto-Alto (HH)`, `Alto (H)`, `Bajo (L)`, `Bajo-Bajo (LL)` y `Retorno (OK)`.
3. **Tabla paginada** (`8` registros por página, con controles `◀` y `▶`): Muestra `#`, `Fecha / Hora`, `Instrumento`, `Descripción`, `Unidad`, `Valor` (3 decimales), `Nivel` y `SP Activo` (límite que disparó la alarma).

---

## Capítulo 5 — Módulo `🧪 Prueba` (Ejecución, Seguimiento y Reportes)

### 5.1 Pantalla `Prueba` → `Inicio Prueba`

Es la pantalla desde donde se cargan los datos del pozo, se inicia la prueba oficial, se detiene al concluir o se aborta si ocurre un inconveniente.

#### Qué muestra en pantalla

- **Indicador de estado**: Si hay una prueba corriendo, aparece el badge rojo **`Prueba Activa`** junto al título (y **`🔴 Prueba en Proceso`** en la barra superior).
- **Panel `Datos Inicio de Prueba`**: `Duración: X Horas`, `(32c) Código de Reporte` (generado automáticamente al iniciar con el correlativo, año, pozo, método, RPM y fecha), `Fecha de Inicio`, `Hora`, `(4c) Num. Reporte` (correlativo `0001`–`0500`) y `Tiempo Transc.` (`HH:MM:SS`).
- **Panel `Datos Generales de la Prueba`**: Muestra los últimos datos cargados en el PLC (`Lugar de la Prueba`, `Código del Pozo`, `Método de Producción`, `RPM Bomba / Diámetro Disco`, `Inyección Diluente`, `Temperatura de Yacimiento`, `API de Formación`, `API de la Mezcla`, `API de Diluente` y `Caudal de Diluente`).

#### Cómo cargar datos paso a paso (`📝 Cargar Datos`)

Antes de iniciar una prueba, presione **`📝 Cargar Datos`** para abrir la ventana **`📝 Cargar Datos de Inicio de Prueba`**:

1. **`(16c) Lugar de la Prueba`** (máx. 16 caracteres): Nombre de la macolla, estación o campo.
2. **`(6c) Número de Pozo`** (máx. 6 caracteres): Identificador del pozo.
3. **`(6c) Método de Producción`**: Seleccione `BM`, `BES`, `GAS LIFT`, `SURGENTE`, `BCP` u `OTRO`.
4. **`(4c) RPM / Diámetro Disco`** (máx. 4 caracteres): Velocidad o parámetro mecánico del levantamiento.
5. **`(4c) Inyección de Diluente`**: Seleccione **`NO`** o **`SI`**.
   - Si elige **`NO`**: el caudal de diluente se fija automáticamente en `0.0` y el campo queda deshabilitado.
   - Si elige **`SI`**: aparecen dos botones rápidos:
     - **`MANUAL`**: Habilita el campo para que usted escriba el caudal manual (`BBL/D`).
     - **`INSTRUMENTO`**: Lee automáticamente el caudal del medidor físico (Coriolis / `FIT-05`), deshabilitando la edición manual. *(Este cambio entre Manual e Instrumento se guarda al instante en el PLC).*
6. **`Duración Prueba (Horas)`**: Tiempo objetivo entero (`0` = sin límite automático; cualquier valor `> 0` detendrá automáticamente la prueba al cumplirse las horas programadas).
7. **`Temperatura de Yacimiento` (`°C`)**, **`API de Formación`**, **`API de Mezcla`**, **`API de Diluente`** (`@60°F, 1Atm`) y **`Caudal de Diluente` (`BBL/D`)**.
8. Pulse **`💾 Guardar en PLC`**.
   - **Efecto**: Envía los valores al SoftPLC y los guarda en base de datos (`prueba_configuracion`) para que no se pierdan ante un reinicio.

#### Botones de Control de la Prueba y sus Efectos Reales

*(Nota: No existen botones de Pausar ni Reanudar en una prueba).*

1. **`▶ Iniciar Prueba`** *(visible cuando NO hay prueba activa)*:
   - **Efecto en SoftPLC**: Activa `Prueba en Progreso`, captura fecha/hora exacta de inicio, compone el `Código de Reporte` y comienza a contar el tiempo y a **integrar cada segundo los totalizadores de volumen** (líquido, crudo, crudo neto, diluente, agua, gas atrapado y gas total, tanto en condiciones de línea como estándar) y sus caudales promedio estimados.
   - **Efecto en BD y Reportes**: Crea automáticamente una fila nueva en **`historico_pruebas`** con estado **`En progreso`** y etiqueta todas las lecturas guardadas cada ~5 segundos en `lecturas_proceso` con ese ID de prueba.
2. **`⏹ Detener`** *(visible cuando hay prueba activa)*:
   - **Efecto en SoftPLC**: Ejecuta la parada validada, **incrementa en +1 el `Num. Reporte`** (prepara el correlativo de la siguiente prueba, ciclo 1..500) y **pone en `0.0` todos los totalizadores de volumen y contadores de tiempo** una vez finalizada la secuencia (~1 s).
   - **Efecto en BD y Reportes**: Marca la prueba en `historico_pruebas` con fecha de fin y estado **`Completada`**, lista para descargar en `Reportes`.
3. **`✕ Abortar`** *(visible cuando hay prueba activa)*:
   - **Efecto en SoftPLC**: Detiene de inmediato la prueba y reinicia totalizadores y tiempos a `0.0`, pero **NO incrementa el `Num. Reporte`** (no consume correlativo oficial).
   - **Efecto en BD y Reportes**: Cierra la prueba en `historico_pruebas` con fecha de fin y estado **`Abortada`**.

---

### 5.2 Pantalla `Prueba` → `Data Cruda`

Es una pizarra de tendencias rápidas en tiempo real (100 % en memoria del navegador) ideal para observar la estabilidad del separador durante el arranque o estabilización de un pozo.

- **Controles superiores**:
  - **`Ventana`**: Selecciona cuántos puntos recientes se ven en la gráfica (`1 min` = 60 s, `2 min` = 120 s por defecto, `5 min` = 300 s).
  - **`🗑 Limpiar`**: Borra la curva acumulada y reinicia los valores Mín/Máx de la sesión.
  - **`⏸ Pausar` / `▶ Reanudar`**: Congela el dibujo de la curva y el cálculo de Mín/Máx sin detener los valores en vivo de las tarjetas inferiores.
- **Píldoras de selección (7 series)**: Active o desactive en el gráfico `FI-03 (Flujo Gas)`, `PI-01 (Presión Gas)`, `TI-01 (Temp. Mezcla)`, `LIT-01 (Nivel)`, `TI-02 (Temp. Gas)`, `GVF-01 (Corte Gas)` y `VI-01 (Viscosidad)`. *(Las primeras 4 vienen activas por defecto).*
- **Tarjetas de valores y tabla `📋 Últimos Valores Registrados`**: Muestra el valor actual con barra porcentual de referencia y los valores `Mín (sesión)` y `Máx (sesión)` observados desde que abrió la pantalla o presionó `Limpiar`.
- **Importante**: Esta pantalla **no graba ni altera la base de datos**. Si cambia a otra pantalla del menú, el historial temporal de este gráfico se reinicia.

---

### 5.3 Pantalla `Prueba` → `Prueba Progreso`

Presenta en tiempo real el balance acumulado y las tendencias exclusivas de la prueba en curso (actualización en vivo por WebSocket).

1. **Cabecera de resumen (9 datos)**: `Reporte`, `Fecha Inicio`, `Hora Inicio`, `Método`, `Pozo`, `Tiempo Trans.` (`HH:MM:SS`), `RPM Bomba`, `API` y `Iny. Diluente`.
2. **`Monitor de Tendencias` + `Valores Actuales`**:
   - Gráfico superior con 5 botones de series (`Corte Agua`, `GVF`, `T.Gas`, `Presión`, `Viscosidad`), botón de pausa (`⏸`/`▶`) y botón **`✕`** (que limpia los 3 gráficos de esta pantalla).
   - Tabla derecha `Valores Actuales` (8 filas): `Corte de Agua (%)`, `GVF (%)`, `Temp. Gas (ºC)`, `Temp. Mezcla (ºC)`, `Presión en Línea (PSI)`, `Viscosidad (cP)`, `RGP` y `RGP NETO`.
3. **Paneles `Cond. de Línea` y `Cond. Estándar (14.7 PSIA / 15.56°C)`**:
   - Cada panel incluye botón de pausa independiente (`⏸`/`▶`), gráfico de tendencia (50 puntos) y tabla de **14 indicadores** (7 volúmenes acumulados + 7 tasas estimadas diarias):
     - Volúmenes: `Vol. Líquido (BBLS)`, `Vol. Crudo (BBLS)`, `Vol. Crudo Neto (BBLS)`, `Vol. Diluente (BBLS)`, `Vol. Agua (BBLS)`, `Vol. Gas Arrastrado (CF)`, `Vol. Gas Total (MCF)`.
     - Tasas Estimadas: `Tasa Est. Líquido (BPD)`, `Tasa Est. Crudo (BPD)`, `Tasa Est. Crudo Neto (BPD)`, `Tasa Est. Diluente (BPD)`, `Tasa Est. Agua (BPD)`, `Tasa Est. Gas Arrastrado (CFD)`, `Tasa Est. Gas Total (MCFD)`.
   - *Efecto en el sistema*: Pantalla de solo monitoreo; los volúmenes se acumulan cada 1 segundo únicamente mientras `Prueba Activa` está encendida y regresan a `0.000` al completar o abortar la prueba.

---

### 5.4 Pantalla `Prueba` → `Reportes`

Permite descargar los históricos de proceso y resultados de pruebas en formato **Excel (`.xlsx`)**.

#### Modo 1: `📅 Por Rango de Fecha y Hora`

1. Seleccione `Fecha Inicio` (`Día` y `Hora`, por defecto `00:00` de hoy) y `Fecha Final` (`Día` y `Hora`, por defecto `23:59` de hoy).
2. Pulse **`📊 Descargar Reporte (Excel / CSV)`**.
   - *(Nota: aunque la etiqueta del botón menciona Excel/CSV, el sistema genera siempre un libro Excel `.xlsx`)*.

#### Modo 2: `🧪 Por Histórico de Pruebas de Pozo`

1. Use el buscador (`Buscar por código, pozo, lugar, método o estado...`), los filtros rápidos de **`Duración de Prueba:`** (`Todas`, `1 h`, `3 h`, `12 h`, `24 h`, `Otras`) o **`🔄 Actualizar Lista`**.
2. La tabla muestra (5 registros por página con botones `Anterior` / `Siguiente`): `ID`, `Código Pozo`, `Lugar / Pozo`, `Método / RPM`, `Duración (H)`, `Inicio`, `Fin`, `Estado` (`Completada` verde, `Abortada` rojo, `En progreso` ámbar) y el botón **`📥 Descargar`**.

#### Contenido del archivo `.xlsx` descargado

- **Hoja 1 (`Lecturas Históricas`)**: Encabezado del reporte, sección `DATOS DE LA PRUEBA DE POZO` (o `RANGO DE FECHAS SELECCIONADO`), tabla de `INFORMACIÓN DE INSTRUMENTOS (TAGS)` y tabla cronológica `HISTÓRICO DE LECTURAS (DATOS DE PROCESO)` sin límite de 15,000 filas (soporta pruebas continuas de 24 h, 48 h, 72 h+). Las columnas incluidas dependen exactamente de lo marcado en **`Configuracion` → `Config de Reporte`**.
- **Hoja 2 (`Condiciones y Valores`)** *(incluida si está activa en `Config de Reporte`)*: Tres bloques paralelos con `VALORES ACTUALES`, `CONDICIONES DE LÍNEA` y `CONDICIONES ESTÁNDAR`.

---

## Capítulo 6 — Módulo `⚙️ Configuracion`

### 6.1 Pantalla `Configuracion` → `Propiedades`

Define las constantes físicas de los fluidos, el polinomio de compresibilidad del gas `Z` y los umbrales de Reynolds para conmutación de medidores de líquido.

#### Bloques y Campos

1. **`Referencias de Densidad Estándar`**:
   - `Densidad Ref Diluente (g/cm3 @ 60ºF, 14.7 PSIA)` *(al guardarse, recalcula automáticamente `API Diluente` y gravedad específica)*.
   - `Densidad Ref Crudo (g/cm3 @ 60ºF, 14.7 PSIA)` *(al guardarse, recalcula automáticamente `API Crudo` y gravedad específica)*.
   - `Grav Esp Gas (SG)` *(alimenta correlaciones de Standing `Rs` / `Bo`)*.
   - `Presión Atm (PSIA)` *(acotada entre `0` y `16` PSIA en el motor; convierte presiones manométricas `PSIG` a absolutas `PSIA` en gas, crudo y Wedge)*.
2. **`Propiedades del Gas Estándar`**:
   - `Constante de Gas (Kj/Kg/oK)`
   - `Presión Crítica de Gas (PSIA)`
   - `Relación calores específicos del gas (k)` *(exponente isentrópico para el factor de expansión `Y1` de Wedge Gas)*.
3. **`Factor de Compresibilidad del Gas Z`**:
   - Coeficientes polinomiales editables: `A`, `B`, `C`, `D`, `E`.
   - `Z` *(solo lectura, calculado en vivo a partir de presión reducida `pr`)*.
   - `Densidad del Gas (Kg/m3)` *(nota: el motor de Wedge Gas sobrescribe esta variable en cada ciclo con la densidad calculada a P y T de línea)*.
4. **`Número de Reynolds para Condición de Medida`**:
   - `Laminar` y `Wedge`: Umbrales de número de Reynolds que regulan el cambio automático entre medidor **Laminar** y **Wedge** cuando el método de líquido está en `AUTOMÁTICO`.

#### Cómo operar

- Presione **`Editar Propiedades`** para habilitar la edición (mientras edita se pausa el refresco cada 2 s).
- Ajuste los valores y pulse **`Guardar Todo`** *(o **`Cancelar`** para descartar)*. Todos los cambios se aplican en caliente a los cálculos de caudal y se guardan en base de datos.
- Pulse **`PVT`** para abrir la subpantalla **PVT y Balance de Masa**.

---

#### 6.1.1 Subpantalla `PVT` y Modal `🧪 DATOS PVT` *(accesible desde botón `PVT` en `Propiedades`)*

Controla el factor volumétrico de formación **`BO`**, la razón gas-petróleo en solución **`RSO`** (usados para llevar los caudales de crudo a condiciones estándar) y muestra el **`Balance de Masa`**.

1. **Botón `Modo de Operación PVT`**:
   - **`⚡ MODO: CALCULADA`** (verde): El sistema calcula automáticamente `RSO` y `BO` en vivo mediante la correlación de Standing a partir de la temperatura de yacimiento, API, presión de gas y SG de gas. Los campos permanecen en solo lectura.
   - **`📝 MODO: INGRESADA`** (naranja): El sistema usa los valores fijos de `RSO` y `BO` ingresados por el operador para corregir `Q_Crudo_sc`, `Q_Liquido_sc`, `WC_sc` y gas disuelto `Qgsol`. Además habilita la edición de la tabla `Balance de Masa` y muestra el botón **`📋 Cargar Datos PVT`**. *(Este cambio de modo se guarda inmediatamente en la BD al pulsarlo).*
2. **Bloque `🧪 Cálculos de PVT`**: `Temp. Yacimiento` *(internamente vinculada en °C al motor)*, `RSO (PCN/BN)` y `BO (BY/BN)`.
3. **Bloque `⚖️ Balance de Masa`**: Tabla comparativa de 8 parámetros (`API Formación @60ºF`, `API Mezcla @60ºF`, `API Diluente @60ºF`, `Q Diluente`, `Q Neto`, `Q Neto + Diluente`, `Q Agua`, `Q Total`) mostrando columnas `Reales`, `Teórico` y `Error %`.
4. **Ventana emergente `🧪 DATOS PVT`** *(al pulsar **`📋 Cargar Datos PVT`** en modo Ingresada)*:
   - Permite capturar rápidamente únicamente **`RSO`** (`step 0.01`) y **`BO`** (`step 0.001`).
   - Pulse **`Guardar PVT`** para aplicar ambos valores de inmediato en el motor y la BD *(o `Cancelar` para cerrar)*.
5. **Botones generales**: **`💾 Guardar Datos en BD`** guarda toda la configuración PVT/Balance; **`⬅️`** regresa a `Propiedades`.

---

### 6.2 Pantalla `Configuracion` → `Rangos y Alarmas`

Administra los límites visuales y de registro histórico de alarmas de cada instrumento, los parámetros de nivel auxiliar, las protecciones de paro por sobrepresión y el **Modo Manual** de simulación/sustitución.

#### Controles y Columnas

- **Botón `Ocultar Mín/Máx, DB y RAW` / `Mostrar Mín/Máx, DB y RAW`**: Simplifica la tabla mostrando solo las columnas principales o muestra todas (16 columnas en total). La preferencia queda guardada en el navegador.
- **Columnas por instrumento**:
  - `Instrumento`, `Descripción`, `Unidad` (solo lectura) y `Valor Actual` (en vivo con punto verde/amarillo/rojo).
  - `Mínimo`, `Máximo` *(escala referencial de ingeniería)*.
  - `SP HH` (Alto-Alto), `SP H` (Alto), `SP L` (Bajo), `SP LL` (Bajo-Bajo): Umbrales de alarma. Si deja una casilla vacía (`null`), ese nivel específico no se evalúa.
  - `DB` (Deadband / Banda muerta, defecto `2.0`): Histéresis que debe cruzar la variable para salir de alarma y registrar `✅ Normal` en el histórico (evita rebotes repetitivos).
  - `RAW H` y `RAW L`: Usados en **`NIV-AUX`** para escalar el DP (`inH₂O`) de `0 %` (`RAW L`) a `100 %` (`RAW H`).
  - `Modo`: **`🟢 Auto`** (toma el dato real de campo) o **`🔴 Manual`** (inyecta valor fijo). *Excepción: el caudal Coriolis (`Coriolis_Vol_flow_Ra*`) tiene el botón bloqueado porque su modo Manual/Instrumento se controla en `Inicio Prueba` o `Seleccion Instrumentos`.*
  - `Valor Manual` y botón **`Guardar`** (guardado **individual por fila**).

> ⚠️ **ADVERTENCIA CRÍTICA DE SEGURIDAD (`PI-01` y `PI-02`)**:
> El valor **`SP HH`** configurado en **`PI-01`** (Presión Gas) y **`PI-02`** (Presión Crudo) actúa directamente como **disparo de protección por sobrepresión** en el SoftPLC. Si la presión medida iguala o supera cualquiera de esos dos `SP HH`, el sistema **deshabilita automáticamente los lazos PID** (`LCV-01 → 100 %` y `PCV-01 → 0 %`).

#### Cómo activar o desactivar el `Modo Manual` paso a paso

1. En la fila del instrumento deseado, haga clic en el botón **`🟢 Auto`**.
2. Aparece la ventana de confirmación **`⚠️ Activar Modo Manual`**: advierte que el valor manual tendrá **máxima prioridad** sobre HART, Modbus RTU o DAQ. Pulse **`Sí, activar Manual`**.
3. Escriba el número deseado en la columna **`Valor Manual`**.
4. **Obligatorio**: Pulse **`Guardar`** en esa misma fila.
   - **Efecto**: El valor manual entra en vigor inmediatamente en `Inicio / Proceso`, cálculos e históricos, y oculta el badge `ERR` si el instrumento físico estaba desconectado.
   - Para volver a señal de campo, pulse **`🔴 Manual`** (cambia a `🟢 Auto`) y presione **`Guardar`** en esa fila.

---

### 6.3 Pantalla `Configuracion` → `Seleccion Instrumentos`

Permite elegir qué transmisores y estrategia de control/medición utiliza el SoftPLC. **No tiene botón Guardar global**: cada clic aplica y guarda el cambio en BD inmediatamente.

1. **Control PID Gas (`PIC-01`)**:
   - `PRESIÓN`: `PIC-01` controla la presión de gas (`r_P_Gas`) con acción inversa.
   - `NIVEL`: `PIC-01` pasa a controlar el nivel del separador con acción directa.
2. **Selector de Nivel**:
   - `LIT-01`: Usa el transmisor de nivel principal (`r_LIT_001`) para el separador, `LIC-01` y P&ID.
   - `LIT-01-Aux`: Usa el transmisor auxiliar (`r_nivel_aux`) y cambia la etiqueta en el P&ID a `LIT-01-Aux`.
3. **`💨 Instrumento Medidor de Gas`**:
   - `VORTEX`: Toma el caudal directo del medidor Vortex.
   - `GAS (DP/MV)`: Habilita el cálculo por placa/cuña de gas y despliega subopción **`GAS DP`** vs **`GAS MV`**.
4. **`💧 Flujo de Diluente`**:
   - `MANUAL`: Usa el valor ingresado en `Inicio Prueba` (cuando Inyección = `SI`).
   - `INSTRUMENTO`: Usa la lectura en vivo del medidor de flujo de diluente (ej. Coriolis).
5. **`🎛️ Selector cuña de gas`**:
   - `AUTOMÁTICO`: El SoftPLC conmuta automáticamente las válvulas entre cuña baja y alta según el transmisor de presión diferencial (`<= 5.0` baja / `>= 248.0` alta).
   - `MANUAL`: Despliega botones **`BAJA`** y **`ALTA`** para forzar una cuña específica.
   - *Efecto importante*: Al producirse el cambio entre cuña baja y cuña alta, el PLC carga automáticamente la geometría correspondiente (`D = 40.89 mm, h = 8.2 mm` para baja; `D = 52.5 mm, h = 34.13 mm` para alta) con `k = 1.1`.
6. **Método de Medición de Líquido**:
   - `⚡ AUTOMÁTICO`: Selecciona Laminar o Wedge automáticamente según el número de Reynolds y relación delta/viscosidad.
   - `🔧 MANUAL` → despliega **`🌀 LAMINAR`** (con subopción **`⚡ AUTOMÁTICO`** vs **`🔽 BAJA`** para forzar el transmisor DP de baja `r_PDT_03`) o **`🔷 WEDGE`**.

---

### 6.4 Pantalla `Configuracion` → `Selección de Fórmulas`

Permite alternar las ecuaciones matemáticas internas del SoftPLC. Cada clic aplica y guarda de inmediato:

1. **Viscosidad del Crudo**:
   - `Fórmula 1 (Medida)`: Usa la viscosidad medida en línea (`VIT-01`) multiplicada por la densidad de mezcla.
   - `Fórmula 2 (Calculada)`: Usa la viscosidad calculada por correlación térmica.
2. **Viscosidad Externa (del agua)**:
   - `Fórmula 3 (Polinómica)`: Polinomio de 4º grado en temperatura (`°F`).
   - `Fórmula 4 (Exponencial)`: Modelo potencial exponencial en función de temperatura (`°C`) y densidad del agua.
3. **Reynolds y Factor C**:
   - `Fórmulas 5 y 6 (Auto)`: La conmutación automática Laminar ↔ Wedge exige tanto el umbral de Reynolds como la relación delta/viscosidad.
   - `Fórmulas 7 y 8 (Manual)`: La conmutación automática decide únicamente comparando el número de Reynolds Laminar contra su límite.

---

### 6.5 Pantalla `Configuracion` → `Datos Calibración`

Contiene los parámetros geométricos y coeficientes polinomiales de calibración de los tres medidores diferenciales. Los cuadros oscuros son de **solo lectura** (calculados en vivo cada 2 s por el PLC).

1. **Panel `Wedge Gas`**:
   - Editables: `D (mm)`, `h (mm)`, `Factor de Calibración`.
   - Solo lectura: `DP (inH₂O)`, `β (Beta)`, `Ao (mm²)`, `Y1`.
2. **Panel `Calibración Wedge Crudo`**:
   - Editables comunes: `Diámetro Tubo (mm)`, `Relación H/D`.
   - Selector de **`Método de Cálculo`**:
     - **`Polinomio Qliq (A..D)`**: editables `Factor A`, `Factor B`, `Factor C`, `Factor D`; calcula `Q Polinomio (BPD) = max(0, A·ΔP³ + B·ΔP² + C·ΔP + D)` (con `ΔP` en `inH₂O`) y luego aplica `(1 - GVF/100)` para obtener **`Tasa Líquido (BPD)`**.
     - **`Factor K Manual`**: editable **`Factor de Calibración K`** directo del usuario aplicado en la ecuación física de la cuña (conserva guardados los factores `A..D`).
   - Solo lectura: `Q Polinomio (BPD)` (en modo polinomio), `Delta P (inH₂O)`, `Reynolds`, `Tasa Líquido (BPD)`.
3. **Panel `Calibración Laminar`**:
   - Editables: `Diámetro Tubo (m)`, `Largo de Tubo (m)`, `Número de Tubos`, `Factor A`, `Factor B`, `Factor C`.
   - Solo lectura: `DP Baja (inH₂O)`, `DP Alta (inH₂O)`, `Reynolds`, `Tasa Mezcla (BPD)`.
- **Botón `💾 Guardar Todo`**: Escribe todos los parámetros y el método de Wedge Crudo en memoria `V` y persiste en disco (`retained_vars.json`). *(No existen botones de tarar/cero ni restaurar defecto).*

---

### 6.6 Pantalla `Configuracion` → `Config AI/AO/DI/DO` (Módulo DAQ M-7026)

Configura el enlace serial **Modbus RTU** con el módulo de entradas/salidas analógicas **ICP DAS M-7026** (4–20 mA), el escalamiento de sus 6 canales de entrada (AI) y el mapeo de las 2 salidas analógicas (AO) hacia las válvulas de control.

#### Botones y Conexión RTU

- **Botones superiores**:
  - `🔄 Forzar Reconexión`: Guarda la configuración de conexión y fuerza reconexión en 1.5 s.
  - `🔌 Probar Puerto COM`: Abre el puerto serial y verifica si el Slave ID responde con su latencia en ms (sin interrumpir al resto de módulos).
  - `↻ Leer Estado`: Refresca los valores en vivo (además refresca cada **1 s**).
  - `💾 Guardar Conexión`: Guarda `Puerto` (ej. `COM3`), `Baudrate` (ej. `9600`) y `Slave ID` (ej. `1`) en BD y reinicia el puerto para reconectar al instante.
  - `⚡ Reiniciar DAQ (M-7026)`: Pide confirmación y reinicia el socket serial del DAQ en el siguiente ciclo.
- **Tarjeta de estado**: Muestra si el puerto COM está abierto, si el Slave ID responde, tiempo desde la última lectura (marca `Stale` en amarillo si supera **15 segundos** sin lectura exitosa), errores recientes o badge `⚡ SIM` si la simulación está activa.

#### Tablas de Canales

1. **`📥 Canales de Entrada Analógica (AI) — Lectura en Vivo`** (6 canales por defecto):
   - Muestra `Variable V (fija)`, `Descripción`, `Address Canal Modbus` (`CH:00..05`), `Raw`, barra **`Valor [mA]`** (verde entre 5–95 %, rojo en extremos o `OPEN WIRE`), `Estado` (`OK` / `SIN SEÑAL` / `DESHABILITADO` + botón **`Habilitar` / `Deshabilitar`**), `Escala` (`1000`), `mA min` (`4`), `mA max` (`20`), `EU min`, `EU max`, `Variable vinculada` y botón **`✏️` (`✓` / `✕`)**.
   - **Efecto al habilitar/guardar un canal AI (`✓`)**: Actualiza el escalamiento en el PLC y, si el canal está mapeado a una variable de proceso, **deshabilita automáticamente la contraparte en HART o Modbus RTU** (y apaga Modo Manual) para evitar lecturas duplicadas o en conflicto.
2. **`📤 Canales de Salida Analógica (AO) — Control de Válvulas`**:
   - Muestra **`LCV-01 Válvula Nivel [AO CH0]`** (`addr 32`) y **`PCV-01 Válvula Presión [AO CH1]`** (`addr 33`), su `Scale Min/Max` (`4000–20000`), `Raw (mA)`, estado de transmisión (`✅ Enviado` o `⚠️ Sin resp. Modbus`) y `Apertura %`. Al editar con `✏️` y guardar `✓`, resincroniza inmediatamente la escritura `FC06` hacia las válvulas.
3. **`🔌 Salidas Digitales (DO)`**: Muestra `DO:00` a `DO:02` como `Sin asignar` (no están en uso actualmente).

---

### 6.7 Pantalla `Configuracion` → `Config HART` (Gateway ICP DAS HRT-711)

Administra la comunicación por **Modbus TCP/IP (Ethernet)** con el gateway **ICP DAS HRT-711**, diagnostica el estado de los transmisores HART en tiempo real y define qué variable del sistema alimenta cada PV.

#### Conexión y Diagnóstico en Vivo

- **Parámetros editables**: `Modo de Comunicación` (`Modbus TCP/IP`), `Dirección IP` (ej. `192.168.255.1`) y `Puerto TCP` (ej. `502`). Pulse **`💾 Guardar Conexión Gateway`** para aplicar de inmediato.
- **Botón `↻ Leer Estado`**: Fuerza lectura inmediata de diagnóstico.
- **Botón `⚡ Reiniciar Gateway (Reboot)`**: Pide confirmación (advierte corte de ~15 segundos) y reinicia el equipo HRT-711 por HTTP de forma remota; transcurridos 15 s recarga el estado.
- **Tarjeta de estado**:
  - Muestra estado general (`✅ Gateway HART Conectado`, `🟡 Sin Datos (Stale)` si pasa **5 s** sin leer, o `🔴 Gateway HART Desconectado`).
  - Muestra **telemetría en vivo** vía WebSocket (ciclo rápido de **~250 ms**): hora de última lectura, **latencia en milisegundos (`ms`)**, modo de lectura (**`Bloque`** o `Ind.`) y código de función activo (`FC4` / `FC3`).

#### Tabla `📥 Instrumentos HART (Mapeo por Slot)` (15 Slots)

Cada fila (1 a 15) tiene un **`Tag / Rol`** fijo, un **`HART Device`** (`HART Device 0` a `14`, correspondiente al registro Modbus `1300 + índice × 10`), su estado y sus cuatro variables **`PV1` a `PV4`** con **10 decimales** (y temperatura en **`°C`** en `PV4`):

- **Estados posibles**:
  - 🟢 **`CONECTADO`**: El transmisor responde y su lazo de corriente es válido.
  - 🔴 **`ERROR`**: El gateway está desconectado, hay fallo de respuesta Modbus, o el lazo está abierto/desconectado (`pv_current < 1 mA` y PVs en cero). **Efecto automático**: En pantalla muestra **`0.0000000000`** en rojo en PV1–PV4, en `Inicio / Proceso` muestra `0.00` + badge `ERR`, y en la memoria/reportes del sistema **guarda `0.0`** para no contaminar datos con lecturas congeladas.
  - ⚪ **`DESC.`**: El slot está deshabilitado.
- **Roles predeterminados** *(visibles en la leyenda inferior)*: `Laminar A` (`r_PDT_01 ← PV2`), `Wedge Líquido` (`r_PDT_02, r_P_Oil, r_T_Oil_C/F`), `Wedge Gas` (`r_Transmisor_Gas, r_P_Gas, r_T_Gas`), `Laminar B` (`r_PDT_03 ← PV2`), `Nivel (LIT)` (`r_LIT_001 ← PV1`), `Corte de Agua (WC)` (`r_WC ← PV1`), `Nivel Auxiliar` (`dp_nivel_aux ← PV1` → escalado a `r_nivel_aux`), y `Sin asignar`.

#### Cómo editar un slot HART paso a paso (`✏️`)

1. Haga clic en el botón azul **`✏️`** de la fila correspondiente (la edición se abre en la misma fila).
2. Ajuste `Descripción`, seleccione el **`HART Device (0..14)`** físico configurado en el gateway y marque/desmarque **`Habilitado`**.
3. Opcionalmente, bajo `PV1..PV4`, puede escribir o elegir una **variable destino personalizada** (si las deja vacías, usará la asignación automática de su `Rol`; si asigna al menos una `pvN_var`, solo se inyectarán las variables que usted elija).
4. Pulse **`✓`** para guardar *(o `✕` para cancelar)*.
   - **Detección automática de conflictos**: Si una variable elegida ya estaba asignada a otro slot HART, Modbus RTU, DAQ 4–20 mA o Modo Manual, el sistema le mostrará un aviso de confirmación. Al confirmar, **libera o deshabilita automáticamente la fuente anterior** para que solo exista un dueño por variable.

---

### 6.8 Pantalla `Configuracion` → `Configuración Modbus`

Administra dispositivos externos conectados por **Modbus RTU (puertos COM seriales)** —por ejemplo caudalímetros Coriolis u otros transmisores Modbus— sus comandos de lectura y el mapeo hacia variables de proceso.

#### Administración de Dispositivos

- **Indicadores superiores**: Resumen de dispositivos conectados/activos, cantidad configurada y última actualización (refresco en UI cada **3 s**, lectura en backend cada **1 s**).
- **Botón `➕ Nuevo Dispositivo`**: Crea una tarjeta acordeón nueva donde debe configurar:
  - `Nombre` (ej. `Coriolis`), `Puerto COM` (ej. `COM4`), `Baudrate` (`1200` a `115200`), `Paridad` (`Ninguna N`, `Par E`, `Impar O`) y `Stop Bits` (`1` o `2`).
- **Botones del dispositivo**:
  - `🔌 Probar`: Prueba conectividad del puerto COM seleccionado.
  - `💾` / `💾 Guardar Dispositivo`: Guarda el dispositivo en la base de datos (`modbus_rtu_devices`) — **obligatorio antes de agregar comandos**.
  - `🗑`: Elimina el dispositivo y todos sus comandos (pide confirmación).

#### Administración de Comandos y Variables (`📋 Comandos Modbus`)

1. Dentro de un dispositivo guardado, pulse **`➕ Agregar Comando`** (o **`✏️`** en uno existente).
2. Configure los parámetros del comando:
   - `Nombre del Comando` e `Internal Address (var BD)`.
   - `Enable` (`Habilitado (Continuous)` / `Deshabilitado`) y `Poll Interval`.
   - `Node Address (Slave ID)` (`1..247`), `Modbus Function` (`FC 1` a `FC 4` para lectura), `MB Address in Device` (registro inicial) y `Reg Count` (`1..125`).
   - **`Swap Code — Formato de bytes`**: Elija cómo ordena los bytes el instrumento (`ABCD Big-Endian`, `CDAB Word Swap`, `DCBA Little-Endian` o `BADC Byte Swap`). Con `# Variables a obtener` (`1..64`), el sistema calcula `regs/var` (1 registro = entero 16-bit, 2 registros = float IEEE-754).
3. **Subtabla `📊 Variables producidas por este comando`**:
   - Use el selector de alcance (`🗺 Solo instrumentos del mapa` o `🌐 Todas las variables de V`) y el filtro de búsqueda.
   - Por cada variable: elija **`🆕 Nueva`** (variable personalizada disponible en `Monitor Variables`) o **`🔗 Proceso`** (vincula a una variable oficial del SoftPLC; muestra quién es la fuente actual y advierte si la reemplazará).
4. Pulse **`💾 Guardar Comando`**:
   - **Efecto de exclusión mutua**: Al vincular variables **`🔗 Proceso`**, deshabilita automáticamente los canales conflictivos en HART y DAQ y apaga Modo Manual en alarmas.
- **Botón `🔌` en fila de comando**: Ejecuta una lectura inmediata bajo demanda.
- **Comportamiento ante errores**: Si un comando previamente conectado falla, tolera hasta 2 fallos puntuales; al **3er fallo consecutivo** (o si cae el puerto COM o falla un test manual), marca estado **`ERR`**, pone todas sus variables a **`0.0000`** en rojo y las resetea a **`0.0`** en memoria del PLC, `Inicio / Proceso` (badge `ERR`) y reportes.

---

### 6.9 Pantalla `Configuracion` → `Config de Reporte`

Define exactamente qué columnas y metadatos aparecerán en los archivos Excel descargados en **`Prueba` → `Reportes`**.

1. **Tres pestañas de selección**:
   - **`Variables de Proceso`**: Los 23 tags estándar (`FI-03`, `PI-01`, `PI-02`, `TI-01`, `TI-02`, `LI-01`, `NIV-AUX`, `PDI-01..04`, `GAS-01`, `VI-01`, `WC`, Coriolis y caudales calculados `Q_*`).
   - **`Variables Internas`**: Cientos de atributos internos `V.*` del SoftPLC, filtrables por tipo (`Todas`, `Reales`, `Enteros`, `Booleanas`) y checkbox `Solo seleccionadas`.
   - **`Datos de la Prueba`**: Los 16 metadatos de cabecera (`ID de Prueba`, `Código de Pozo`, `Lugar`, `Pozo`, `Método`, `RPM`, `Inyección Diluente`, `API`, etc.).
2. **Controles de ayuda**: Buscador rápido por pestaña, botones **`Marcar visibles`** / **`Quitar visibles`**, panel lateral **`Resumen del reporte`** (con chips para quitar variables con `×`) y casilla **`Incluir hoja "Condiciones y Valores"`**.
3. **Botones**:
   - **`↺ Restablecer`**: Descarta cambios sin guardar y recarga lo guardado en disco.
   - **`💾 Guardar configuración`**: Requiere al menos 1 variable seleccionada y guarda en `report_config.json`.
   - **Efecto importante**: Las nuevas variables internas `V.*` seleccionadas comienzan a grabarse cada ~5 segundos en la base de datos **a partir del momento en que usted pulsa Guardar**; las pruebas ya finalizadas anteriormente no contendrán columnas internas nuevas.

---

## Capítulo 7 — Guías Rápidas de Operación (Paso a Paso)

### 7.1 Verificación Inicial de Turno (Checklist Diario)

1. Confirme en la barra superior que el **LED está en verde** (WebSocket + BD OK).
2. En **`Inicio / Proceso`**, revise que **ningún instrumento muestre etiqueta roja `ERR` ni valor `0.00` anormal** y verifique que **`PIC-01`** y **`LIC-01`** estén en el modo deseado (`Auto` / `Manual`) y que los lazos **NO** muestren el banner `⚠️ LAZOS DESHABILITADOS` (salvo parada intencional).
3. Revise **`Hist. Alarmas`** (última hora) para confirmar si hubo eventos recientes `HH` / `LL`.
4. Verifique en **`Configuracion` → `Config HART`** que el gateway esté **`✅ Gateway HART Conectado`** y los slots habilitados aparezcan en **`CONECTADO`**.

### 7.2 Cómo Ejecutar una Prueba de Pozo Completa

1. **Preparación**: Confirme en `Configuracion` → `Propiedades` (y `PVT` si aplica) que densidades de referencia, `Presión Atm` y modo PVT (`CALCULADA` o `INGRESADA`) sean los correctos; y en `Seleccion Instrumentos` que el medidor de gas, selector de nivel, diluente y método líquido estén bien configurados.
2. **Carga de datos**: Entre a **`Prueba` → `Inicio Prueba`**, pulse **`📝 Cargar Datos`**, complete Lugar, Número de Pozo, Método, RPM, Inyección de Diluente (`SI`/`NO` + `MANUAL`/`INSTRUMENTO`), Duración (en horas), Temperatura de Yacimiento y APIs, y presione **`💾 Guardar en PLC`**.
3. **Inicio**: Pulse **`▶ Iniciar Prueba`**. Confirme que aparece el badge rojo **`🔴 Prueba en Proceso`** en la barra superior y que el `Tiempo Transc.` empieza a correr.
4. **Monitoreo**: Supervise en **`Prueba` → `Prueba Progreso`** los volúmenes acumulados y tasas estimadas, y en **`Inicio / Proceso`** las variables P&ID.
5. **Finalización**:
   - Si fijó duración (`> 0` h), se detendrá automáticamente al cumplirse el tiempo; o pulse **`⏹ Detener`** para finalizarla y validar el correlativo (`Completada`), o **`✕ Abortar`** si debe anularla sin consumir número de reporte (`Abortada`).
6. **Descarga**: Vaya a **`Prueba` → `Reportes`**, seleccione **`🧪 Por Histórico de Pruebas de Pozo`**, ubique la prueba por su ID o código y pulse **`📥 Descargar`**.

### 7.3 Qué Hacer ante Error de Comunicación (`ERR`), Alarma o Lazos Deshabilitados

1. **Si un instrumento muestra `ERR` y `0.00` en `Inicio / Proceso`**:
   - Si proviene de **HART**: vaya a `Config HART`, verifique si el gateway está desconectado o si ese `HART Device` específico está en `ERROR` (cableado/lazo < 1 mA o índice incorrecto) y revise los parámetros del gateway o el lazo físico.
   - Si proviene de **Modbus RTU**: vaya a `Configuración Modbus`, verifique qué comando está en rojo `ERR` y use `🔌 Probar` o revise el puerto COM / Node Address.
   - **Contingencia operativa**: Si necesita continuar operando temporalmente con un valor de respaldo conocido, vaya a `Rangos y Alarmas`, active **`🔴 Manual`** en ese tag, ingrese el valor y pulse **`Guardar`** (recuerde devolverlo a **`🟢 Auto`** apenas repare el transmisor).
2. **Si aparecen `⚠️ LAZOS DESHABILITADOS` (`LCV-01 = 100 %`, `PCV-01 = 0 %`)**:
   - Revise primero **`PIT-01` (`PI-01`)** y **`Wedge P_Oil` (`PI-02`)** contra sus `SP HH` en `Rangos y Alarmas`: si la presión superó `SP HH`, los lazos se bloquearon automáticamente por seguridad y no podrán habilitarse hasta que la presión baje de ese límite.
   - Una vez normalizada la presión y verificadas las condiciones seguras en campo, pulse **`🟡 Habilit. Lazos`** en la parte inferior del menú lateral.

### 7.4 Regla de Prioridad de Señales (¿De dónde toma el dato cada tag?)

Para evitar conflictos entre tarjetas electrónicas, el sistema aplica siempre esta jerarquía estricta de mayor a menor prioridad:

1. **Modo Manual (`Rangos y Alarmas`)** → **Máxima prioridad**: mientras esté en `🔴 Manual`, ignora HART, Modbus RTU y DAQ y suprime errores `ERR`.
2. **Última fuente asignada/habilitada (`HART`, `Modbus RTU` o `DAQ 4–20 mA`)**: al habilitar un canal o guardar un mapeo de variable de proceso en una de estas tres pantallas, el sistema **deshabilita automáticamente la misma variable en las otras dos fuentes** para garantizar una única fuente de verdad por instrumento.
