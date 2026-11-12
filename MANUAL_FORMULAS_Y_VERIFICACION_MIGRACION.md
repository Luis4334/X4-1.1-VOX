# Manual Maestro de Ingeniería, Fórmulas Matemáticas y Guía de Verificación de Migración — MFM Orinoco (X4-1.1-VOX)

Este documento constituye la referencia científica, matemática y operacional completa del sistema **Medidor Multifásico Orinoco (X4-1.1-VOX)** tras su migración de **ISaGRAF (IEC 61131-3)** a **Python SoftPLC + HMI Web (Flask / Vue 3)**.

Incluye:
1. **Arquitectura y Flujo de Datos Completo** desde el instrumento físico hasta las pantallas del SCADA/HMI.
2. **Catálogo Exhaustivo de las 52 Ecuaciones y Correlaciones Científicas** con su nombre científico/norma internacional, ecuación matemática, tags de origen, constantes involucradas, tag de salida y pantalla donde se visualiza.
3. **Explicación Detallada de Todas las Interfaces de Ingeniería** (*Datos de Calibración*, *Propiedades*, *PVT y Balance de Masa*, *Selección de Fórmulas*, *Selección de Instrumentos*, *Rangos y Alarmas*, *Inicio de Prueba* y *Prueba en Progreso*).
4. **Dónde y Cómo Escoger cada Método de Medición y Producción**.
5. **Protocolo de Verificación y 5 Escenarios Numéricos Paso a Paso** para comprobar que todas las ecuaciones y la migración funcionan al 100%.

---

## 1. Arquitectura de Ejecución y Flujo de Datos (De Origen a Resultado Final)

El motor de cálculo del SoftPLC se ejecuta cíclicamente cada `SCAN_TIME_MS` (por defecto `100 ms`) en [main.py](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/main.py) siguiendo el orden determinista de fases heredado de ISaGRAF:

```mermaid
flowchart TD
    subgraph IN["1. Capa de Adquisición y Arbitraje de Fuentes"]
        M["Modo Manual (Rangos y Alarmas)<br/>V.instrument_overrides — Prioridad 1"]
        MB["Modbus RTU Externo (Coriolis / Esclavos)<br/>V.modbus_values — Prioridad 2"]
        HT["Gateway HART (Fieldgate FXA42)<br/>V.hart_values — Prioridad 3"]
        DQ["DAQ Analógico 4-20 mA (ICP DAS M-7026)<br/>r_Local_2/4_I_ChXData — Prioridad 4"]
    end

    subgraph F2["2. Fase 2: Escalamiento y Acondicionamiento (fase2_entradas.py)"]
        SCL["Bloques FB_SCL (4-20 mA → Unidades de Ingeniería)<br/>+ Limitadores FB_HLL + Filtros FB_FILT_C"]
        TAGS["Variables Primarias de Proceso:<br/>r_LIT_001, r_PDT_01, r_PDT_02, r_PDT_03,<br/>r_P_Gas, r_T_Gas, r_P_Oil, r_T_Oil_C, r_WC, r_GVoidF, r_v_oil_medida"]
    end

    subgraph F3A["3. Fase 3a: Termodinámica, Densidades y Viscosidades (fase3_densidad.py)"]
        DG["f03a_densidad_gas:<br/>Polinomio Standing-Katz (Z), Expansión (Ee), ρ_gas"]
        DO["f03b_densidad_crudo:<br/>ASTM D1250 / API MPMS 11.1 (C_tl, C_pl, Coil)<br/>+ Viscosidad Walther-ASTM D341 (ν_calc, μ_oil)"]
        DW["f03c_densidad_agua:<br/>Polinomio Térmico-Compresible Agua (CW_TP, ρ_agua, ρ_liq)"]
        DM["f03d_densidad_mezcla:<br/>Densidad Trifásica (ρ_m) + Modelo Inversión de Fase PTOI (μ_mezcla)"]
        DD["f03e_densidad_diluente:<br/>ASTM D1250 Diluente/Nafta (C_Dil_T)"]
    end

    subgraph F3B["4. Fase 3b: Caudales Multifásicos, PVT y Volúmenes (fase3_caudal.py)"]
        PVT["f04d_condiciones_estandar:<br/>Correlación de Standing (R_so, B_o) vs. Laboratorio"]
        QG["f04a_caudal_gas + f05e_wedge_gas:<br/>Vortex o Ecuación ISO 5167 Cuña Compresible (Q_gas_STD)"]
        QL["f04b_caudal_laminar:<br/>Ecuación de Hagen-Poiseuille Modificada (Q_Liquido_L, RE_L)"]
        QW["f04c_caudal_wedge:<br/>Ecuación de Bernoulli / ISO 5167 Cuña (Q_Liquido_W, RE_W)"]
        SEL["p04_caudal:<br/>Selector Automático/Manual Laminar vs. Wedge"]
        VOL["f04g / f04h / f04i / f04j:<br/>Integración Volumétrica, Descuento de Diluente (Q_Neto), GOR y Proyección"]
    end

    subgraph F4_9["5. Fases 4, 5, 6, 8 y 9: Balance API, Pruebas, Lazos PID e IPR"]
        BM["fase4_main.py:<br/>Balance de Masa por Dilución API (Q_Neto_Teorico, API_Mezcla_Teorico, % Error)"]
        PR["fase5_prueba.py:<br/>Máquina de Estados de Prueba de Pozo y Captura de Reportes"]
        PID["fase6_pid.py + fase8_salidas.py:<br/>Controladores PI/PID (FB_PIDE) → PCV-01 y LCV-01 (4-20 mA)"]
        IPR["fase9_mejora.py:<br/> Curvas IPR (Darcy, Vogel, Weller), P_b Standing, Viscosidad Beal/Chew-Connally"]
    end

    IN --> SCL --> TAGS --> F3A --> F3B --> F4_9
```

### 1.1 Jerarquía de Prioridad de Origen de Datos (Sin Conflictos)
Cada instrumento del sistema tiene asignado un `tag` (ej. `PDI-01`, `PI-01`, `TI-01`, `WC`, etc.) y su valor en tiempo real se resuelve en [`global_vars.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/global_vars.py) y [`fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py) respetando estrictamente esta prioridad:

1. **Prioridad 1 — Modo Manual (`Rangos y Alarmas`):** Si el operador activa el botón `🔴 Manual` en la pantalla **Rangos y Alarmas**, el valor ingresado en `Valor Manual` (`V.instrument_overrides[tag]`) se fija inmediatamente y bloquea cualquier sobreescritura desde HART, Modbus o DAQ.
2. **Prioridad 2 — Modbus RTU Externo (`Configuración Modbus`):** Si el instrumento está en `🟢 Auto` y existe una variable activa mapeada a ese rol en **Configuración Modbus** (`V.modbus_owns(tag)`), el sistema utiliza el valor leído por Modbus RTU (`V.modbus_values[tag]`).
3. **Prioridad 3 — Comunicación HART (`Config HART`):** Si el instrumento está en `🟢 Auto`, no está tomado por Modbus RTU, y su canal HART está habilitado (`V.hart_owns(tag)`), [`comunicacion_hart.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/comunicacion_hart.py) inyecta el valor primario `PV1` del transmisor inteligente y [`fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py) salta el escalamiento DAQ de ese canal para evitar parpadeos (`37 → 0 → 37`).
4. **Prioridad 4 — DAQ Analógico 4–20 mA (`Config AI/AO/DI/DO`):** Si ninguna de las tres fuentes anteriores reclama el tag (`V.source_is_free(tag)`), se lee el registro crudo del módulo **ICP DAS M-7026** y se escala linealmente con `FB_SCL`.

---

## 2. Tabla Maestra de Instrumentos y Tags de Origen (Fase 2)

Implementado en [`fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py) y [`function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py):

| Tag HMI / Rol | Descripción del Instrumento | Canal DAQ Origen (`V`) | Bloque Escalamiento | Variable Interna SoftPLC (`V`) | Unidad | Interfaces donde se Muestra |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`LI-01`** | Transmisor de Nivel Separador | `r_Local_2_I_Ch0Data` | `SCL_LIT` | `r_LIT_001` | `%` | Proceso (`LIT-01`), Rangos y Alarmas, Data Cruda, Monitor Variables |
| **`NIV-AUX`** | Nivel Auxiliar Separador | HART / Modbus / Manual | Directo | `r_nivel_aux` | `%` | Proceso (`LIT-01-Aux` si activo), Rangos y Alarmas |
| **`PDI-01`** | DP Medidor Laminar Rango Alto | `r_Local_2_I_Ch1Data` | `SCL_FT_01` | `r_PDT_01` (`PDI_01`) | $\text{inH}_2\text{O}$ | Proceso (`Laminar A`), Datos Calibración (`DP Alta`), Rangos y Alarmas |
| **`PDI-03`** | DP Medidor Laminar Rango Bajo | `r_Local_2_I_Ch3Data` | `SCL_FT_04` | `r_PDT_03` (`PDI_03`) | $\text{inH}_2\text{O}$ | Datos Calibración (`DP Baja`), Rangos y Alarmas |
| **`PDI-02`** | DP Medidor Wedge Líquido | `r_Local_4_I_Ch0Data` | `SCL_FT_02` | `r_PDT_02` | $\text{inH}_2\text{O}$ | Proceso (`Wedge`), Datos Calibración (`Delta P`), Rangos y Alarmas |
| **`FI-03`** / **`PDI-04`** | Caudal Gas Vortex / DP Wedge Gas | `r_Local_2_I_Ch2Data` o `r_Local_4_I_Ch3Data` | `SCL_VORTEX_Q_01` | `r_Transmisor_Gas` $\to$ `r_Q_gas` / `r_DP_gas` | $\text{PCND}$ o $\text{inH}_2\text{O}$ | Proceso (`FIT-03`), Datos Calibración (`DP`), Rangos y Alarmas |
| **`PI-01`** | Presión de Línea de Gas | `r_Local_4_I_Ch4Data` | `SCL_PT` | `r_P_Gas` | $\text{psig}$ | Proceso (`PIT-01`), Prueba Progreso, Data Cruda, Rangos y Alarmas |
| **`PI-02`** | Presión de Línea de Crudo | `r_Local_4_I_Ch1Data` | `SCL_DP_01` | `r_P_Oil` | $\text{psig}$ | Proceso (secundario en `Wedge`), Rangos y Alarmas |
| **`TI-01`** | Temperatura de Mezcla / Crudo | `r_Local_4_I_Ch2Data` | `SCL_TIT` | `r_T_Oil_C` | $^\circ\text{C}$ | Proceso (`TIT-01`), Prueba Progreso, Data Cruda, Rangos y Alarmas |
| **`TI-02`** | Temperatura de Gas | `r_Local_4_I_Ch5Data` | `SCL_VORTEX_T_01` | `r_T_Gas` | $^\circ\text{C}$ | Proceso (`TIT-02`), Prueba Progreso, Data Cruda, Rangos y Alarmas |
| **`WC`** | Analizador de Corte de Agua | `r_Local_4_I_Ch7Data` | `SCL_WC` | `r_WC` | `%` | Proceso (`WC`), Prueba Progreso, Rangos y Alarmas |
| **`VI-01`** | Viscosímetro en Línea | HART / Modbus / Manual | Directo | `r_v_oil_medida` | $\text{cP}$ / $\text{cSt}$ | Proceso (`VIT-01`), Prueba Progreso, Data Cruda, Rangos y Alarmas |
| **`GAS-01`** | Fracción Vacía de Gas (GVF) | HART / Modbus / Manual | Directo | `r_GVoidF` | `%` | Proceso (`A %GAS-01`), Prueba Progreso, Data Cruda, Rangos y Alarmas |
| **`Coriolis_Vol_flow_Rate`** | Caudal Volumétrico Diluente (Coriolis) | Modbus RTU / Manual | Directo | `r_caudal_dil_BM` | $\text{BBL/D}$ | Proceso (`Caudal`), Inicio Prueba, PVT/Balance, Rangos y Alarmas |

---

## 3. Catálogo Exhaustivo de Fórmulas y Ecuaciones con su Nombre Científico

A continuación se documentan **todas** las ecuaciones del sistema, agrupadas por módulo funcional, indicando su fundamento científico, variables exactas de entrada/salida y dónde se visualizan.

---

### 3.1 Fase 2: Acondicionamiento de Señales, Escalamiento y Filtrado ([`function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py) y [`fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py))

#### Ecuación 1 — Conversión Analógica-Digital del DAQ a Corriente de Lazo ($4\text{–}20\text{ mA}$)
- **Nombre Científico:** Función de Transferencia Lineal ADC de Registro Entero a Miliamperios (`p02_lectura_ai`, [`fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py#L84-L98)).
- **Fórmula:**
  $$I_{\text{mA}} = \frac{\text{Raw}_{\text{Modbus}}}{\text{Escala}}$$
  *(Con detección de lazo abierto/rotura de cable si $\text{Raw}_{\text{Modbus}} \in \{32767, 65535\} \implies I_{\text{mA}} = 0.0$).*
- **Tags de Origen:** Registros Modbus `30001..30008` del ICP DAS M-7026, factor `escala` (por defecto `1000.0`).
- **Tags de Salida:** `r_Local_2_I_Ch0Data` .. `r_Local_4_I_Ch7Data`.
- **Interfaz HMI:** **Configuración → Config AI/AO/DI/DO** (columnas *Raw (×escala)* y *Valor V (mA)*).

#### Ecuación 2 — Escalamiento Lineal de Dos Puntos (`FB_SCL`)
- **Nombre Científico:** Interpolación Lineal Afín de Rango de Instrumentación Estándar ISA (`FB_SCL.execute`, [`function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py#L140-L176)).
- **Fórmula:**
  $$\text{EU} = \left(\frac{\text{InEUMax} - \text{InEUMin}}{\text{InRawMax} - \text{InRawMin}}\right) \cdot \left(I_{\text{mA}} - \text{InRawMin}\right) + \text{InEUMin}$$
- **Tags de Origen:**
  - $I_{\text{mA}}$: Corriente del canal (`r_Local_X_I_ChYData`).
  - $\text{InRawMin}, \text{InRawMax}$: Límites eléctricos (por defecto `4000.0` y `20000.0` en unidades crudas o `RAW_L` / `RAW_H`).
  - $\text{InEUMin}, \text{InEUMax}$: Rango de ingeniería (`minimo`, `maximo` configurados en **Rangos y Alarmas**).
- **Tags de Salida:** `r_LIT_001`, `r_PDT_01`, `r_PDT_02`, `r_PDT_03`, `r_Transmisor_Gas`, `r_P_Oil`, `r_T_Oil_C`, `r_P_Gas`, `r_T_Gas`, `r_WC`.
- **Interfaz HMI:** Se configura en **Configuración → Rangos y Alarmas** (columnas *Mínimo*, *Máximo*, *RAW L*, *RAW H*) y se visualiza en **Inicio / Proceso**.

#### Ecuación 3 — Saturación o Limitador de Rango (`FB_HLL`)
- **Nombre Científico:** Operador de Acotamiento (Clamping / Hard Limiter) (`FB_HLL.execute`, [`function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py#L179-L214)).
- **Fórmula:**
  $$\text{Out} = \min\left(\text{HighLimit}, \; \max\left(\text{LowLimit}, \; \text{In}\right)\right)$$
- **Propósito:** Garantiza que picos eléctricos por debajo de $4\text{ mA}$ o sobre $20\text{ mA}$ no introduzcan valores negativos (como presiones o cortes de agua negativos) en las ecuaciones logarítmicas y de raíz cuadrada de la Fase 3.

#### Ecuación 4 — Conversiones Termométricas Celsius ↔ Fahrenheit
- **Nombre Científico:** Transformación Termométrica Lineal Internacional ([`fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py#L314-L320)).
- **Fórmulas:**
  $$r\_T\_oil\_F = 1.8 \cdot r\_T\_Oil\_C + 32.0$$
  $$r\_T\_W\_C = r\_T\_Oil\_C, \qquad r\_T\_W\_F = r\_T\_oil\_F$$
  $$r\_T\_Yac\_F = 1.8 \cdot r\_T\_Yac\_C + 32.0$$
- **Tags de Origen:** `r_T_Oil_C` (`TI-01`), `r_T_Yac_C` (Temperatura de Yacimiento en **Inicio de Prueba**).
- **Tags de Salida:** `r_T_oil_F`, `r_T_W_C`, `r_T_W_F`, `r_T_Yac_F`.
- **Interfaz HMI:** **Inicio / Proceso** (debajo de `TIT-02` muestra `°F`), **Inicio de Prueba** y **PVT**.

#### Ecuación 5 — Conmutación Automática/Manual entre Transmisor DP Laminar de Alta (`PDI-01`) y de Baja (`PDI-03`)
- **Nombre Científico:** Lógica de Selección de Rango Dual (Split-Range DP Selection) ([`fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py#L325-L343)).
- **Fórmula:**
  $$r\_DP\_L = \begin{cases} r\_PDT\_03, & \text{si } b\_SEL\_T\_baja = \text{True} \;\; \text{ó} \;\; (r\_PDT\_03 < r\_Max\_min\_Transbaja \;\land\; r\_PDT\_01 < r\_Max\_min\_Transbaja) \\ r\_PDT\_01, & \text{en caso contrario} \end{cases}$$
- **Tags de Origen:** `r_PDT_01` (DP Alta), `r_PDT_03` (DP Baja), umbral `r_Max_min_Transbaja` (`150.0 inH2O`), selector `b_SEL_T_baja`.
- **Tag de Salida:** `r_DP_L` (Presión diferencial efectiva que alimenta la ecuación de Hagen-Poiseuille del medidor Laminar).
- **Interfaz HMI:** Se selecciona en **Configuración → Selección Instrumentos → Método de Medición de Líquido → Manual → Laminar → Transmisor Laminar (Automático / Baja)**.

#### Ecuación 6 — Filtro Digital Pasa-Bajas de Primer Orden (`FB_FILT_C`)
- **Nombre Científico:** Filtro Exponencial Recursivo IIR (Suavizado de 1er Orden / Media Móvil Exponencial) (`FB_FILT_C.execute`, [`function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py#L287-L321)).
- **Fórmula:**
  $$y[k] = \frac{(N_s - 1) \cdot y[k-1] + x[k]}{N_s}$$
  donde $N_s$ (`i_Samples_to_filter`) es la constante de amortiguamiento en muestras.

---

### 3.2 Fase 3a: Termodinámica de Fluidos, Densidades y Viscosidades ([`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py))

#### Ecuación 7 — Factor de Compresibilidad del Gas Natural ($Z$)
- **Nombre Científico:** Aproximación Polinomial de Cuarto Orden de la Carta de **Standing y Katz (1942)** en función de la Presión Pseudorreducida (`f03a_densidad_gas`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L38-L55)).
- **Fórmulas:**
  1. **Presión Pseudorreducida ($P_{pr}$):**
     $$P_{pr} = \frac{r\_P\_Gas + r\_PA}{r\_Pc\_Gas}$$
  2. **Polinomio de Compresibilidad $Z$:**
     $$r\_Z\_Gas\_P = r\_A\_ds \cdot P_{pr}^4 + r\_B\_ds \cdot P_{pr}^3 + r\_C\_ds \cdot P_{pr}^2 + r\_D\_ds \cdot P_{pr} + r\_E\_ds$$
- **Tags de Origen y Constantes:**
  - `r_P_Gas` (`PI-01`, $\text{psig}$), `r_PA` (Presión atmosférica, por defecto `14.7 psia`), `r_Pc_Gas` (Presión pseudocrítica del gas, por defecto `668.0 psia`).
  - Coeficientes polinomiales (editables en **Propiedades**): `r_A_ds` (`-0.0103`), `r_B_ds` (`0.0689`), `r_C_ds` (`-0.1609`), `r_D_ds` (`0.0156`), `r_E_ds` (`0.9968`).
- **Tag de Salida:** `r_Z_Gas_P` (mostrado como `Z`).
- **Interfaz HMI:** **Configuración → Propiedades** (Sección *Factor de Compresibilidad del Gas Z*).

#### Ecuación 8 — Factor de Expansión Volumétrica del Gas ($E_e$)
- **Nombre Científico:** Ley de Gases Reales No Ideales (Ecuación de Estado AGA Report No. 3 / API MPMS 14.3) (`f03a_densidad_gas`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L56-L61)).
- **Fórmula:**
  $$r\_Ee\_PT = \frac{19.6523 \cdot (r\_P\_Gas + r\_PA)}{(r\_T\_Gas + 273.0) \cdot r\_Z\_Gas\_P}$$
  *(Nota: la constante $\frac{T_{\text{std}}}{P_{\text{std}}} = \frac{288.889\text{ K}}{14.7\text{ psia}} = 19.6523\text{ K/psia}$ convierte volúmenes de condiciones de línea $(P, T)$ a condiciones estándar de $60^\circ\text{F}$ y $14.7\text{ psia}$).*
- **Tags de Origen:** `r_P_Gas`, `r_PA`, `r_T_Gas` (`TI-02`), `r_Z_Gas_P`.
- **Tag de Salida:** `r_Ee_PT`.

#### Ecuación 9 — Densidad Real del Gas a Condiciones de Línea ($\rho_{\text{gas}}$)
- **Nombre Científico:** Ecuación de Estado de Gases Reales en Unidades Métricas (`f03a_densidad_gas`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L62-L67)).
- **Fórmulas:**
  $$r\_d\_Gas\_TP = \frac{(r\_P\_Gas + r\_PA) \cdot 6.897}{r\_Z\_Gas\_P \cdot r\_R\_gas \cdot (r\_T\_Gas + 273.2)}$$
  $$r\_d\_Gas\_W = 1.223 \cdot r\_Ee\_PT \cdot r\_SG\_Gas$$
  *(Donde $6.897$ convierte $\text{psi} \to \text{kPa}$ y $r\_R\_gas = 0.415\text{ kJ/(kg}\cdot\text{K)}$ es la constante específica del gas).*
- **Tags de Salida:** `r_d_Gas_TP` ($\text{kg/m}^3$), `r_d_Gas_W`.
- **Interfaz HMI:** **Configuración → Propiedades** (Campo *Densidad del Gas (Kg/m3)*).

#### Ecuación 10 — Gravedad Específica y Densidad Estándar del Crudo ($60^\circ\text{F}$)
- **Nombre Científico:** Definición de Gravedad API del **American Petroleum Institute (API MPMS Cap. 11.1 / ASTM D1250)** ([`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py#L317-L320) y [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L81-L82)).
- **Fórmulas:**
  $$r\_S\_Oil\_ref = \frac{141.5}{131.5 + r\_API\_2}$$
  $$r\_d\_Oil\_ref = r\_S\_Oil\_ref \cdot 0.9990121$$
  *(Donde $0.9990121\text{ g/cm}^3$ es la densidad del agua pura a $60^\circ\text{F}$ según la escala ITS-90 / API MPMS 11.1).*
- **Tag de Origen:** `r_API_2` (Gravedad API de la Mezcla @ $60^\circ\text{F}$, configurada en **Inicio de Prueba**).
- **Tags de Salida:** `r_S_Oil_ref`, `r_d_Oil_ref` ($\text{g/cm}^3$).
- **Interfaz HMI:** **Configuración → Propiedades** (Campo *Densidad Ref Crudo*).

#### Ecuación 11 — Factor de Corrección Volumétrica del Crudo por Temperatura y Presión ($C_{tl} \cdot C_{pl}$)
- **Nombre Científico:** Correlación Termo-Compresible **API MPMS Capítulo 11.1 / ASTM D1250 (Tablas 24A/54A y 11.1.7.2)** para Crudos (`f03b_densidad_crudo`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L84-L115)).
- **Fórmulas Paso a Paso:**
  1. **Coeficiente de Expansión Térmica a $60^\circ\text{F}$ ($\alpha_{60}$, Tabla Crudos $K_0 = 341.0957$):**
     $$r\_coef\_Oil = 341.0957 \cdot \left(r\_d\_Oil\_ref \cdot 1000\right)^{-2}$$
  2. **Factor de Compresibilidad Isotérmica del Líquido ($F / Z_L$, API MPMS 11.1.7.2):**
     $$r\_ZL\_Oil\_T = 10^{-5} \cdot \exp\left(-1.9947 + 0.00013427 \cdot r\_T\_oil\_F + \frac{0.79549}{r\_S\_Oil\_ref^2} + \frac{0.0023306 \cdot r\_T\_oil\_F}{r\_S\_Oil\_ref^2}\right)$$
  3. **Factor Combinado de Corrección Volumétrica ($C_{tl} \cdot C_{pl}$):**
     $$r\_Coil = \frac{\exp\left[-r\_coef\_Oil \cdot (r\_T\_oil\_F - 60) \cdot \left(1 + 0.8 \cdot r\_coef\_Oil \cdot (r\_T\_oil\_F - 60)\right)\right]}{1 - r\_ZL\_Oil\_T \cdot (r\_P\_Gas + r\_PA)}$$
  4. **Gravedad Específica y Densidad del Crudo a Condiciones de Línea $(P, T)$:**
     $$r\_S\_Oil\_PT = r\_S\_Oil\_ref \cdot r\_Coil$$
     $$r\_d\_Oil\_PT = r\_S\_Oil\_PT \cdot 0.9990121$$
- **Tags de Origen:** `r_d_Oil_ref`, `r_S_Oil_ref`, `r_T_oil_F`, `r_P_Gas`, `r_PA`.
- **Tags de Salida:** `r_coef_Oil`, `r_ZL_Oil_T`, `r_Coil`, `r_S_Oil_PT`, `r_d_Oil_PT` ($\text{g/cm}^3$).

#### Ecuación 12 — Viscosidad Cinemática y Dinámica del Crudo (Correlación de Walther-ASTM D341)
- **Nombre Científico:** Ecuación Doble-Logarítmica de **Walther (1931) / Norma ASTM D341** para la relación Viscosidad-Temperatura de Hidrocarburos Líquidos (`f03b_densidad_crudo`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L121-L147)).
- **Fórmulas:**
  Dados dos puntos de laboratorio de referencia $(r\_t1, r\_v1)$ y $(r\_t2, r\_v2)$ (por defecto $t_1 = 30^\circ\text{C}, \nu_1 = 805\text{ cSt}$ y $t_2 = 55^\circ\text{C}, \nu_2 = 175\text{ cSt}$):
  $$W_1 = \log_{10}\left(\log_{10}(r\_v1 + 0.7)\right), \qquad W_2 = \log_{10}\left(\log_{10}(r\_v2 + 0.7)\right)$$
  $$B_v = \frac{W_2 - W_1}{\log_{10}(r\_t1 + 273.2) - \log_{10}(r\_t2 + 273.2)}$$
  $$A_v = W_1 + B_v \cdot \log_{10}(r\_t1 + 273.2)$$
  $$r\_v\_oil\_calc = 10^{\left(10^{\,A_v - B_v \cdot \log_{10}(r\_T\_W\_C + 273.2)}\right)} - 0.7$$
- **Conmutación de Viscosidad Dinámica del Crudo (`b_IHM_PB_miu` en Selección de Fórmulas):**
  $$r\_miu\_Oil = \begin{cases} r\_v\_oil\_medida \cdot r\_d\_m\_PT, & \text{si } b\_IHM\_PB\_miu = 0 \;\; (\textbf{Fórmula 1: Medida por VIT-01}) \\ r\_v\_oil\_calc \cdot r\_d\_m\_PT, & \text{si } b\_IHM\_PB\_miu = 1 \;\; (\textbf{Fórmula 2: Calculada por ASTM D341}) \end{cases}$$
- **Interfaz HMI:** Se conmuta en **Configuración → Selección de Fórmulas** (*Viscosidad del Crudo: Fórmula 1 Medida vs. Fórmula 2 Calculada*).

#### Ecuación 13 — Densidad del Agua de Formación a Condiciones de Línea ($P, T$)
- **Nombre Científico:** Polinomio Térmico de 5° Orden con Corrección Piezométrica Lineal para Salmueras/Agua de Formación (`f03c_densidad_agua`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L155-L185)).
- **Fórmulas:**
  Sea $\Delta T = r\_T\_W\_F - 60.0$:
  $$C_{W,T} = 1 - 8.7517\times 10^{-5}\Delta T - 1.7927\times 10^{-6}\Delta T^2 + 7.959\times 10^{-9}\Delta T^3 - 5.8549\times 10^{-11}\Delta T^4 + 3.492\times 10^{-13}\Delta T^5$$
  $$r\_CW\_TP = C_{W,T} \cdot \left(1 + 3.059\times 10^{-6} \cdot r\_P\_Gas\right)$$
  $$r\_d\_W\_TP = r\_CW\_TP \cdot r\_d\_W\_ref$$
  $$r\_d\_Lg\_TP = \left(\frac{r\_WC}{100}\right) r\_d\_W\_TP + \left(1 - \frac{r\_WC}{100}\right) r\_d\_Oil\_PT$$
- **Tags de Salida:** `r_CW_TP`, `r_d_W_TP` ($\text{g/cm}^3$), `r_d_Lg_TP` (densidad de la fase líquida crudo+agua).

#### Ecuación 14 — Densidad Trifásica de la Mezcla y Viscosidad de Emulsión (Modelo de Inversión de Fase PTOI)
- **Nombre Científico:** Regla de Mezcla Volumétrica Trifásica y **Modelo Exponencial de Richardson (1933) / Brinkman con Punto de Inversión de Fase (PTOI)** (`f03d_densidad_mezcla`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L193-L246)).
- **Fórmulas:**
  1. **Densidad de la Mezcla Multifásica ($\text{g/cm}^3$):**
     $$r\_d\_m\_PT = \left(\frac{100 - r\_WC}{100}\right) r\_d\_Oil\_PT + \left(\frac{r\_WC}{100}\right) r\_d\_W\_TP + \left(\frac{r\_GVoidF}{100}\right) \frac{r\_d\_Gas\_TP}{1000}$$
  2. **Viscosidad del Agua Libre (`b_externa` en Selección de Fórmulas):**
     - **Fórmula 3 (`b_externa = 0`, Polinómica):**
       $$r\_miu\_W = 2.4055 - 0.03097 \cdot T_F + 1.9888\times 10^{-4} T_F^2 - 6.3227\times 10^{-7} T_F^3 + 7.9806\times 10^{-10} T_F^4$$
     - **Fórmula 4 (`b_externa = 1`, Exponencial / Ley de Potencia):**
       $$r\_miu\_W = 0.0168 \cdot (r\_d\_W\_TP \cdot 1000) \cdot (r\_T\_W\_C)^{-0.88}$$
  3. **Viscosidad de la Emulsión Crudo-Agua según el Punto de Inversión (`r_PTOI_ds = 37%`):**
     - Si $r\_WC \le r\_PTOI\_ds$ (*Emulsión Agua en Crudo, W/O*):
       $$r\_miu\_Mezcla = r\_miu\_Oil \cdot r\_k1 \cdot \exp(r\_k2 \cdot r\_WC)$$
     - Si $r\_WC > r\_PTOI\_ds$ (*Emulsión Crudo en Agua, O/W, tras inversión de fase*):
       $$r\_k3 = r\_k1 \cdot \frac{r\_miu\_Oil}{r\_miu\_W} \cdot \exp(r\_k2 \cdot r\_PTOI\_ds)$$
       $$r\_miu\_Mezcla = r\_miu\_W \cdot r\_k3 \cdot \exp\left(r\_k4 \cdot (r\_PTOI\_ds - r\_WC)\right)$$
- **Interfaz HMI:** `b_externa` se conmuta en **Configuración → Selección de Fórmulas** (*Viscosidad Externa: Fórmula 3 Polinómica vs. Fórmula 4 Exponencial*).

#### Ecuación 15 — Densidad y Corrección Térmica del Diluente/Nafta (`f03e_densidad_diluente`)
- **Nombre Científico:** **API MPMS Capítulo 11.1 / ASTM D1250** para Productos Refinados y Naftas (`f03e_densidad_diluente`, [`fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py#L254-L279)).
- **Fórmulas:**
  $$r\_S\_D\_ref = \frac{141.5}{r\_API\_1 + 131.5}, \qquad r\_d\_D\_ref = r\_S\_D\_ref \cdot r\_d\_W\_ref$$
  $$r\_coef\_Dil = \frac{192.4571 + 0.2438 \cdot (r\_d\_D\_ref \cdot 1000)}{(r\_d\_D\_ref \cdot 1000)^2}$$
  $$r\_C\_Dil\_T = \exp\left[-r\_coef\_Dil \cdot (r\_T\_oil\_F - 60) \cdot \left(1 + 0.8 \cdot r\_coef\_Dil \cdot (r\_T\_oil\_F - 60)\right)\right]$$
- **Tag de Origen:** `r_API_1` (API del Diluente configurado en **Inicio de Prueba**).
- **Interfaz HMI:** **Configuración → Propiedades** (Campo *Densidad Ref Diluente*).

---

### 3.3 Fase 3b: Correlaciones PVT, Medidores de Caudal (Laminar, Wedge, Gas) y Acumulación ([`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py) y [`fase4_main.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase4_main.py))

#### Ecuación 16 — Correlaciones PVT de Standing (1947) para $R_{so}$ y $B_o$ (`f04d_condiciones_estandar`)
- **Nombre Científico:** Correlaciones Empíricas de **M.B. Standing (1947)** para la Relación Gas Disuelto-Petróleo ($R_{so}$) y el Factor Volumétrico de Formación del Petróleo ($B_o$) (`f04d_condiciones_estandar`, [`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py#L304-L355)).
- **Fórmulas:**
  1. **Exponente de Temperatura y Gravedad API ($Y_{g,T}$):**
     $$r\_Yg\_T = 0.00091 \cdot r\_T\_Yac\_F - 0.0125 \cdot r\_API\_2$$
  2. ** Solubilidad del Gas de Standing ($R_{so}$, en $\text{PCN/BN}$):**
     $$r\_Rso\_PT1 = r\_SG\_Gas \cdot \left[\frac{r\_P\_Gas + r\_PA}{18.0 \cdot 10^{\,r\_Yg\_T}}\right]^{1.204}$$
  3. **Factor de Correlación de Standing ($F_{PT}$):**
     $$r\_F\_PT = r\_Rso\_PT \cdot \sqrt{\frac{r\_SG\_Gas}{r\_S\_Oil\_ref}} + 1.25 \cdot r\_T\_Yac\_F$$
  4. **Factor Volumétrico del Petróleo de Standing ($B_o$, en $\text{BY/BN}$):**
     $$r\_Bo1 = 0.972 + 0.000147 \cdot \left(r\_F\_PT\right)^{1.175}$$
  5. **Conmutación PVT Calculada vs. Ingresada (`b_PB_PVT`):**
     $$(r\_Rso\_PT, \; r\_Bo) = \begin{cases} (r\_Rso\_PT1, \; r\_Bo1), & \text{si } b\_PB\_PVT = \text{False} \;\; (\textbf{Modo: CALCULADA}) \\ (r\_Rso\_PT2, \; r\_Bo2), & \text{si } b\_PB\_PVT = \text{True} \;\; (\textbf{Modo: INGRESADA / Laboratorio}) \end{cases}$$
- **Interfaz HMI:** **Configuración → Propiedades → Botón PVT** (Pantalla **Cálculos de PVT**).

#### Ecuación 17 — Caudal Multifásico por Elemento Laminar (Ecuación de Hagen-Poiseuille Modificada)
- **Nombre Científico:** Ley de **Hagen-Poiseuille (1840)** para Flujo Viscoso Laminar en Haz Tubular Capilar con Polinomio Empírico de Calibración (`f04b_caudal_laminar`, [`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py#L44-L163)).
- **Fórmulas Paso a Paso:**
  1. **Parámetro Adimensional Hidro-Viscoso ($x$):**
     $$r\_x = \frac{r\_DP\_L}{r\_d\_Oil\_PT \cdot 1000 \cdot (r\_v\_oil\_medida)^2} \times 10^7$$
  2. **Factor de Calibración Cuadrático del Elemento Laminar ($K_{cd}$):**
     $$r\_k\_cd = r\_AK\_L \cdot r\_x^2 + r\_BK\_L \cdot r\_x + r\_CK\_L$$
     *(Si el selector manual de fórmulas `b_SEL_LAMINAR == True`, entonces $r\_k\_cd = r\_CK\_L$ constante).*
  3. **Caudal Volumétrico Total de Mezcla en el Haz Tubular ($\text{m}^3/\text{s}$):**
     $$r\_Q\_Mezcla\_L = \frac{\pi \cdot r\_k\_cd}{128} \cdot \frac{r\_d\_L^4 \cdot r\_N\_Tubos \cdot 1000}{r\_miu\_Oil \cdot r\_L} \cdot \left(r\_DP\_L \cdot 248.84\right)$$
     *(Donde $248.84\text{ Pa/inH}_2\text{O}$ convierte pulgadas de agua a Pascales).*
  4. **Caudales de Líquido, Crudo, Agua y Gas en Barriles por Día ($\text{BBL/D}$):**
     - Factor de conversión métrico a petrolero: $3600 \times 151 = 543\,600\text{ (BBL/D)}/(\text{m}^3/\text{s})$.
     - **Caudal Líquido a Condiciones de Línea ($\text{BBL/D}$):**
       $$r\_Q\_Liquido\_L = \left(1 - \frac{r\_GVoidF}{100}\right) r\_Q\_Mezcla\_L, \qquad r\_Qb\_Liquido\_L = r\_Q\_Liquido\_L \cdot 543600$$
     - **Caudal de Crudo en Línea y a Condiciones Estándar ($\text{BBL/D}$):**
       $$r\_Q\_Crudo\_L = \left(1 - \frac{r\_WC}{100}\right) r\_Qb\_Liquido\_L, \qquad r\_Q\_Crudo\_sc\_L = \frac{r\_Coil}{r\_Bo} \cdot r\_Q\_Crudo\_L$$
     - **Caudal de Agua en Línea y a Condiciones Estándar ($\text{BBL/D}$):**
       $$r\_Q\_W\_L = \left(\frac{r\_WC}{100}\right) r\_Qb\_Liquido\_L, \qquad r\_Q\_W\_sc\_L = r\_Q\_W\_L \cdot r\_CW\_TP$$
     - **Caudal Líquido Estándar Total ($\text{BBL/D}$):**
       $$r\_Qb\_Liquido\_sc\_L = r\_Q\_Crudo\_sc\_L + r\_Q\_W\_sc\_L$$
     - **Gas Atrapado, Gas en Solución y Gas Total ($\text{PCND}$ / $\text{MPCND}$):**
       $$r\_Q\_gat\_L = \frac{r\_GVoidF}{100} \cdot r\_Q\_Mezcla\_L \cdot 3\,051\,187.2, \qquad r\_Q\_gat\_sc\_L = r\_Q\_gat\_L \cdot r\_Ee\_PT$$
       $$r\_Qgsol\_L = r\_Rso\_PT \cdot r\_Q\_Crudo\_sc\_L$$
       $$r\_Q\_gas\_T\_sc\_L = \frac{r\_Qgsol\_L + r\_Q\_gat\_sc\_L + r\_Q\_gas\_STD}{1000.0}$$
  5. **Número de Reynolds en el Haz Laminar ($Re_L$):**
     - **Fórmula 5 (`b_SEL_LAMINAR = 0`, Automática):**
       $$r\_RE\_L = \frac{4 \cdot r\_Q\_Liquido\_L}{\pi \cdot r\_N\_Tubos \cdot r\_d\_L \cdot r\_v\_oil\_medida} \times 10^6$$
     - **Fórmula 7 (`b_SEL_LAMINAR = 1`, Manual):**
       $$r\_RE\_L = \frac{4 \cdot r\_Q\_Mezcla\_L \cdot r\_d\_Oil\_PT}{\pi \cdot r\_N\_Tubos \cdot r\_d\_L \cdot r\_miu\_Oil} \times 10^9$$
- **Interfaz HMI:** Parámetros y resultados en **Configuración → Datos Calibración** (Panel *Calibración Laminar*) y tabla inferior de **Inicio / Proceso**.

#### Ecuación 18 — Caudal Multifásico por Medidor Tipo Cuña (Wedge Meter Líquido)
- **Nombre Científico:** Ecuación de **Bernoulli / Norma ISO 5167-6 (Wedge Meters)** para Elemento Primario de Restricción Segmentada Circular (`f04c_caudal_wedge`, [`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py#L171-L296)).
- **Fórmulas Paso a Paso:**
  1. **Geometría del Segmento Circular Abierto bajo la Cuña:**
     - Altura de abertura: $r\_z = r\_m \cdot r\_D\_Wedge$ (donde $r\_m = H/D$).
     - Ángulo central subtendido (radianes):
       $$r\_fi = 2 \cdot \arccos\left(1 - \frac{2 \cdot r\_z}{r\_D\_Wedge}\right)$$
     - Área transversal de la tubería ($\text{mm}^2$):
       $$r\_A\_cd = \frac{\pi}{4} \cdot r\_D\_Wedge^2$$
     - Área abierta de paso de la cuña ($\text{mm}^2$):
       $$r\_Ao\_cd = \frac{r\_fi}{360} \cdot r\_A\_cd - \left(\frac{r\_D\_Wedge}{2} - r\_z\right)\sqrt{r\_D\_Wedge^2 - 4\left(\frac{r\_D\_Wedge}{2} - r\_z\right)^2}$$
     - Relación de diámetro equivalente ($\beta$):
       $$r\_Beta\_cd = \sqrt{\frac{r\_Ao\_cd}{r\_A\_cd}}$$
  2. **Coeficiente de Descarga Empírico de la Cuña ($C_d(\beta)$):**
     $$r\_C\_Beta = 0.5433 + 0.2453 \cdot \left(1 - r\_Beta\_cd^2\right)$$
  3. **Caudal Volumétrico de Mezcla en el Wedge ($\text{m}^3/\text{s}$):**
     $$r\_Q\_Mezcla\_W = r\_K\_wedge \cdot r\_C\_Beta \cdot \frac{r\_Ao\_cd}{10^6} \cdot \sqrt{\frac{2 \cdot r\_DP\_W \cdot 248.84}{r\_d\_m\_PT \cdot 1000}} + \frac{r\_AK\_W}{543600}$$
  4. **Desglose de Fases ($\text{BBL/D}$):** Idéntico al laminar:
     $$r\_Q\_Liquido\_W = \left(1 - \frac{r\_GVoidF}{100}\right) r\_Q\_Mezcla\_W, \qquad r\_Qb\_Liquido\_W = r\_Q\_Liquido\_W \cdot 543600$$
     $$r\_Q\_Crudo\_W = \left(1 - \frac{r\_WC}{100}\right) r\_Qb\_Liquido\_W, \qquad r\_Q\_Crudo\_sc\_W = \frac{r\_Coil}{r\_Bo} \cdot r\_Q\_Crudo\_W$$
     $$r\_Q\_W\_W = \left(\frac{r\_WC}{100}\right) r\_Qb\_Liquido\_W, \qquad r\_Q\_W\_sc\_W = r\_Q\_W\_W \cdot r\_CW\_TP$$
  5. **Número de Reynolds en el Medidor Wedge ($Re_W$):**
     $$r\_RE\_W = \frac{4 \cdot r\_Q\_Mezcla\_W \cdot (r\_d\_m\_PT \cdot 1000)}{\pi \cdot \left(\frac{r\_D\_Wedge}{1000}\right) \cdot \left(\frac{r\_miu\_Mezcla}{1000}\right)}$$
- **Interfaz HMI:** **Configuración → Datos Calibración** (Panel *Calibración Wedge Crudo*) y **Inicio / Proceso**.

#### Ecuación 19 — Caudal de Gas por Medidor Cuña Compresible (`f05e_wedge_gas`) vs. Vortex (`f04a_caudal_gas`)
- **Nombre Científico:** Ecuación de Flujo Compresible **ISO 5167** con Factor de Expansión Adiabático $Y_1$ (`f05e_wedge_gas`, [`fase4_main.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase4_main.py#L148-L195) y `f04a_caudal_gas`, [`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py#L31-L36)).
- **Fórmulas:**
  1. **Si `b_Sw_Wedge_Gas == False` (Modo VORTEX):**
     $$r\_Q\_gas\_STD = r\_Q\_gas \cdot r\_Ee\_PT$$
  2. **Si `b_Sw_Wedge_Gas == True` y `b_Sw_Wedge_Gas_2 == False` (Modo WEDGE GAS DP):**
     - Factor de expansión adiabático $Y_1$:
       $$r\_Y1 = 1.0 - \left(0.351 + 0.256 \cdot r\_Beta\_mp^4 + 0.93 \cdot r\_Beta\_mp^8\right) \cdot \left[1.0 - \left(\frac{P_2}{P_1}\right)^{1 / r\_k\_mp}\right]$$
       donde $P_1 = r\_P\_Gas + r\_PA$, $\Delta P_{\text{psi}} = \frac{r\_DP\_gas}{27.68067}$, $P_2 = P_1 - \Delta P_{\text{psi}}$, y $r\_k\_mp = C_p / C_v = 1.27$.
     - Caudal volumétrico de gas en línea ($\text{PCFD}$):
       $$r\_Q\_gas = \frac{r\_Ao\_mp}{\sqrt{1 - r\_Beta\_mp^4}} \cdot r\_Y1 \cdot r\_k\_mp \cdot \sqrt{2 \cdot \frac{r\_DP\_gas \cdot 248.84}{r\_d\_Gas\_TP}} \cdot 3\,051\,187.2$$
     - Conversión a condiciones estándar:
       $$r\_Q\_gas\_STD = r\_Q\_gas \cdot r\_Ee\_PT$$
- **Interfaz HMI:** Se selecciona en **Configuración → Selección Instrumentos** (*Instrumento Medidor de Gas: VORTEX vs. GAS DP/MV*), se calibra en **Datos Calibración** (*Panel Wedge Gas*) y se muestra en **Inicio / Proceso** (`FIT-03` y columna `Q GAS (MCFD)`).

#### Ecuación 20 — Lógica de Decisión Automática/Manual entre Laminar y Wedge (`p04_caudal`)
- **Nombre Científico:** Criterio de Transición de Régimen de Flujo por Número de Reynolds Crítico (`p04_caudal`, [`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py#L540-L601)).
- **Reglas de Selección:**
  1. **Modo Automático (`b_sw_AM_Laminar_Wedge_x == True`):**
     - Si `b_SEL_LAMINAR == False` (Fórmulas 5 y 6 Automáticas):
       - **Activa LAMINAR (`b_Laminar = True, i_Tipo_medidor = 1`)** si $r\_RE\_L \le r\_RE\_L\_M$ (por defecto `2000`) **ó** si ($r\_RE\_L > r\_RE\_L\_M$ y $r\_RE\_W < r\_RE\_W\_M$).
       - **Activa WEDGE (`b_Wedge = True, i_Tipo_medidor = 2`)** si $r\_RE\_L > r\_RE\_L\_M$ **y** $r\_RE\_W \ge r\_RE\_W\_M$ (por defecto `500`).
  2. **Modo Manual (`b_sw_AM_Laminar_Wedge_x == False`):**
     - Si `b_sw_AM_Laminar_Wedge_y == False` $\implies$ Fuerza **LAMINAR** (`b_Laminar = True, i_Tipo_medidor = 1`).
     - Si `b_sw_AM_Laminar_Wedge_y == True` $\implies$ Fuerza **WEDGE** (`b_Wedge = True, i_Tipo_medidor = 2`).
- **Interfaz HMI:** Se configura en **Configuración → Selección Instrumentos → Método de Medición de Líquido** y los umbrales $r\_RE\_L\_M, r\_RE\_W\_M$ se editan en **Configuración → Propiedades** (*Número de Reynolds para Condición de Medida*). El método activo se muestra arriba a la izquierda en **Inicio / Proceso** (`Método Activo: 🌀 LAMINAR` o `🔷 WEDGE`).

#### Ecuación 21 — Integración Temporal de Volúmenes, Descuento de Diluente y Proyecciones (`f04g`, `f04h`, `f04i`, `f04j`)
- **Nombre Científico:** Integración Numérica Discreta de Euler (Suma de Riemann por Ciclo de Scan) y Proyección Lineal de Producción ([`fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py#L422-L533)).
- **Fórmulas:**
  1. **Caudal de Crudo Neto Instantáneo (Descontando el Diluente Inyectado):**
     $$Q\_Neto = r\_Q\_Crudo - r\_caudal\_dil\_BM$$
  2. **Integración de Volúmenes Acumulados durante la Prueba ($\text{BBL}$ o $\text{MCF}$):**
     Para cada variable de caudal $Q_k(t)$ expresada en unidades por día ($86\,400\text{ s/día}$) y paso de integración $\Delta t = r\_Delta\_T\_s$:
     $$V_k(t + \Delta t) = V_k(t) + \frac{Q_k(t)}{86\,400} \cdot \Delta t$$
     Calculando en línea y a condiciones estándar (`_sc`):
     - `r_Vol_Liquido`, `r_Vol_Liquido_sc`
     - `r_Vol_Crudo`, `r_Vol_Crudo_sc`
     - `r_Vol_Agua`, `r_Vol_Agua_sc`
     - `r_Vol_Diluente` ($= \int \frac{r\_caudal\_dil\_BM}{86400} dt$), `r_Vol_Diluente_sc`
     - `r_Vol_Crudo_Neto` ($= r\_Vol\_Crudo - r\_Vol\_Diluente$)
     - `r_Vol_Crudo_Neto_sc` ($= r\_Vol\_Crudo\_sc - r\_Vol\_Diluente\_sc$)
  3. **Caudales Estimados Promedio durante la Prueba (`Est_Q_*`, en $\text{BBL/D}$):**
     Sea $t_{\text{prueba}}$ el tiempo transcurrido en segundos (`r_TIEMPO_prueba_seg`):
     $$\text{Est\_Q\_Liq} = \frac{r\_Vol\_Liquido}{t_{\text{prueba}}} \cdot 86\,400, \qquad \text{Est\_Q\_Crudo} = \frac{r\_Vol\_Crudo}{t_{\text{prueba}}} \cdot 86\,400$$
     $$\text{Est\_Q\_Neto} = r\_Est\_Q\_Crudo - r\_Est\_Q\_Diluente$$
  4. **Relación Gas-Petróleo Total (`r_GOR_Total`) y Neta (`r_GOR_Neto`, en $\text{PCN/BN}$):**
     $$r\_GOR\_Total = \frac{r\_Vol\_Gas\_Total\_sc \cdot 1000}{r\_Vol\_Crudo\_sc}, \qquad r\_GOR\_Neto = \frac{r\_Vol\_Gas\_Total\_sc \cdot 1000}{r\_Vol\_Crudo\_Neto\_sc}$$
- **Interfaz HMI:** Tabla inferior de **Inicio / Proceso** (filas `ESTIMADOS` y `MEDIDOS`) y tablas *Cond. de Línea* y *Cond. Estándar* en **Prueba → Prueba Progreso**.

---

### 3.4 Fase 4: Balance de Masa por Dilución de Grados API y Semáforo de Error ([`fase4_main.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase4_main.py))

Implementado en `p05_main` Rungs 25–37 ([`fase4_main.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase4_main.py#L384-L530)):

#### Ecuación 22 — Balance de Masa de Crudo Pesado Diluido con Nafta
- **Nombre Científico:** Ley de Conservación de Masa en Mezclas Binarias de Hidrocarburos expresada en Gravedad API (**Ecuación de Dilución de Crudos Extrapesados de la Faja Petrolífera del Orinoco**).
- **Fórmulas:**
  Sean:
  - $API_{\text{form}} = r\_API\_formacion\_BM$ (Gravedad API del crudo virgen de formación @ $60^\circ\text{F}$).
  - $API_{\text{dil}} = r\_API\_1$ (Gravedad API de la nafta/diluente @ $60^\circ\text{F}$).
  - $API_{\text{mez}} = r\_API\_2$ (Gravedad API de la mezcla diluida medida en cabezal/laboratorio @ $60^\circ\text{F}$).
  - $Q_{\text{dil}} = r\_caudal\_dil\_BM$ (Caudal de diluente inyectado, $\text{BBL/D}$).
  - $Q_{\text{neto,med}} = r\_Est\_Q\_Crudo\_Neto$ (Caudal neto medido por el MFM).

  1. **Caudal Neto Teórico por Balance de Grados API ($\text{BBL/D}$):**
     $$r\_CAUDAL\_NETO\_TEORICO = Q_{\text{dil}} \cdot \frac{\left(\frac{141.5}{API_{\text{dil}} + 131.5}\right) - \left(\frac{141.5}{API_{\text{mez}} + 131.5}\right)}{\left(\frac{141.5}{API_{\text{mez}} + 131.5}\right) - \left(\frac{141.5}{API_{\text{form}} + 131.5}\right)}$$
  2. **Caudal Total Teórico de Líquido ($\text{BBL/D}$):**
     $$r\_CAUDAL\_TOTAL\_TEORICO = \frac{Q_{\text{dil}} + r\_CAUDAL\_NETO\_TEORICO}{1 - \frac{r\_WC}{100}}$$
  3. **Gravedad API Teórica de la Mezcla ($\text{°API}$):**
     $$SG_{\text{mez,teo}} = \frac{Q_{\text{dil}} \left(\frac{141.5}{API_{\text{dil}} + 131.5}\right) + Q_{\text{neto,med}} \left(\frac{141.5}{API_{\text{form}} + 131.5}\right)}{Q_{\text{dil}} + Q_{\text{neto,med}}}$$
     $$r\_API\_MEZCLA\_TEORICO = \frac{141.5}{SG_{\text{mez,teo}}} - 131.5$$
  4. **Porcentajes de Desviación / Error Relativo ($\text{\% Error}$):**
     $$\text{Error } \% = \frac{\text{Valor Real} - \text{Valor Teórico}}{\text{Valor Teórico}} \times 100\%$$
  5. **Semáforo de Diagnóstico de Calidad de Medición (`i_status_error_*`):**
     - $|\text{Error}| \le 5\% \implies \text{Status } = 1$ (**OK / Verde**)
     - $5\% < |\text{Error}| \le 10\% \implies \text{Status } = 2$ (**Advertencia / Amarillo**)
     - $|\text{Error}| > 10\% \implies \text{Status } = 3$ (**Alarma de Desbalance / Rojo**)
- **Interfaz HMI:** **Configuración → Propiedades → Botón PVT** (Sección *Balance de Masa*).

---

### 3.5 Fase 6 y Fase 8: Lazos de Control PI/PID y Salidas Analógicas ([`fase6_pid.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase6_pid.py), [`function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py), [`fase8_salidas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase8_salidas.py))

#### Ecuación 23 — Algoritmo de Control Proporcional-Integral Mejorado con Anti-Windup (`FB_PIDE`)
- **Nombre Científico:** Controlador PI Discreto en Paralelo con Seguimiento de Modo Manual (Bumpless Transfer) y Anti-Windup por Saturación (`FB_PIDE.execute`, [`function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py#L217-L284)).
- **Fórmulas:**
  1. **Error de Control Normalizado (% del Span de PV):**
     $$e_{\%} = \begin{cases} \frac{PV - SP}{PV_{\max} - PV_{\min}} \times 100, & \text{Acción Directa (Nivel LIC-01 / LCV-01)} \\ \frac{SP - PV}{PV_{\max} - PV_{\min}} \times 100, & \text{Acción Inversa (Presión PIC-01 / PCV-01)} \end{cases}$$
  2. **Ley de Control Proporcional + Integral con paso $\Delta t$:**
     $$P(t) = K_p \cdot e_{\%}(t)$$
     $$I(t) = I(t - \Delta t) + \frac{K_p \cdot K_i}{60.0} \cdot e_{\%}(t) \cdot \Delta t$$
     $$CV(t) = \text{clamp}_{[0, 100]}\left(P(t) + I(t)\right)$$
  3. **Modos de Operación del Lazo:**
     - **Modo Override (`lazos_habilitados == False`):** Fuerza las válvulas a su posición segura (`LEVEL_PID_CV_OVERRIDE = 100%` abierta para descarga de líquido, `PRESS_PID_CV_OVERRIDE = 0%` para gas).
     - **Modo Manual (`modo == 'Manual'`):** $CV = CV_{\text{manual}}$ y el integrador sigue a la salida ($I = CV_{\text{manual}}$) para lograr transferencia sin saltos (*bumpless transfer*) al pasar a Automático.
- **Lazos Implementados ([`fase6_pid.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase6_pid.py)):**
  - **`LIC-01` / Válvula `LCV-01`:** Controla el nivel del separador (`r_LIT_001` o `r_nivel_aux` según `b_PID_POSIC_SW`). Salida analógica AO0 (`r_Local_2_O_Ch0Data`).
  - **`PIC-01` / Válvula `PCV-01`:** Controla la presión de gas (`r_P_Gas`) o el nivel (`r_LIT_001`) según el selector `b_Control_PID_Gas`. Salida analógica AO1 (`r_Local_2_O_Ch1Data`).
- **Interfaz HMI:** Botones `PIC-01` y `LIC-01` en **Inicio / Proceso** y botón `Habilit./Deshab. Lazos` en la barra lateral.

---

### 3.6 Fase 9: Ingeniería de Yacimientos y Productividad IPR ([`fase9_mejora.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase9_mejora.py))

Implementado en [`fase9_mejora.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase9_mejora.py#L1-L178):

#### Ecuación 24 — Presión de Burbuja de Standing ($P_b$)
- **Nombre Científico:** Correlación de **Standing (1947)** para Presión de Saturación / Punto de Burbujeo (`f10c_presion_burbuja`, [`fase9_mejora.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase9_mejora.py#L51-L65)).
- **Fórmula:**
  $$r\_Pb\_Standing = 18.2 \cdot \left[\left(\frac{r\_Rso\_PT}{r\_SG\_Gas}\right)^{0.83} \cdot 10^{\,(0.00091 \cdot r\_T\_Yac\_F - 0.0125 \cdot r\_API\_formacion\_BM)} - 1.4\right]$$

#### Ecuación 25 — Viscosidad del Crudo Muerto de Beal (1946) y Crudo Vivo de Chew-Connally (1959)
- **Nombre Científico:** Correlación de **Beal (1946)** para Petróleo Muerto ($\mu_{od}$) y Correlación de **Chew y Connally (1959)** para Petróleo Saturado con Gas en Solución ($\mu_{ob}$) (`f10d_viscosidad_yac`, [`fase9_mejora.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase9_mejora.py#L73-L99)).
- **Fórmulas:**
  1. **Beal (Crudo Muerto a $T_{\text{yac}}$):**
     $$a = 10^{\,(0.43 + 8.33 / API_{\text{form}})}, \qquad r\_miu\_od = \left(0.32 + \frac{1.8 \times 10^7}{API_{\text{form}}^{4.53}}\right) \cdot \left(\frac{360}{T_{\text{yac,F}} + 200}\right)^a$$
  2. **Chew-Connally (Crudo Saturado con $R_{so}$):**
     $$e = 3.74\times 10^{-3} R_{so}, \quad d = 1.1\times 10^{-3} R_{so}, \quad c = 8.62\times 10^{-5} R_{so}$$
     $$b = \frac{0.68}{10^c} + \frac{0.25}{10^d} + \frac{0.062}{10^e}, \qquad A_{\mu} = 10^{\,R_{so}(2.2\times 10^{-7} R_{so} - 7.4\times 10^{-4})}$$
     $$r\_miu\_ob = A_{\mu} \cdot \left(r\_miu\_od\right)^b$$

#### Ecuación 26 — Curvas de Comportamiento de Afluencia IPR (Darcy, Vogel y Weller)
- **Nombre Científico:** Ley Radial Estacionaria de **Darcy (1856)**, Ecuación Bifásica de **Vogel (1968)** para Yacimientos Saturados Empujados por Gas en Solución (`f10a`, `f10b`, `f10e`, [`fase9_mejora.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase9_mejora.py#L25-L135)).
- **Fórmulas:**
  1. **Ecuación Radial de Darcy:**
     $$r\_Q\_Darcy = \frac{0.00708 \cdot k_o \cdot h \cdot (P_r - P_{wf})}{\mu_o \cdot B_o \cdot \left[\ln(r_e / r_w) - 0.75 + S\right]}$$
  2. **Ecuación de Vogel ($P_r \le P_b$, Flujo Bifásico en Yacimiento):**
     $$Q_{\max,\text{Vogel}} = \frac{Q_{\text{prueba}}}{1 - 0.2\left(\frac{P_{wf,\text{prueba}}}{P_r}\right) - 0.8\left(\frac{P_{wf,\text{prueba}}}{P_r}\right)^2}$$
     $$r\_Q\_Vogel = Q_{\max,\text{Vogel}} \cdot \left[1 - 0.2\left(\frac{P_{wf}}{P_r}\right) - 0.8\left(\frac{P_{wf}}{P_r}\right)^2\right]$$

---

## 4. Guía Completa de las Interfaces de Ingeniería y Configuración

### 4.1 Pantalla: **Datos de Calibración** (`Configuración → Datos Calibración`)
Aquí se introducen las constantes geométricas y de laboratorio de los tres medidores primarios. Se divide en 3 paneles:
1. **Panel 1 — Wedge Gas:**
   - `D (mm)` (`r_D_wedge_gas`): Diámetro interno de la tubería de gas.
   - `h (mm)` (`r_h_wedge_gas`): Altura de abertura de la cuña de gas.
   - *Resultados calculados en vivo (solo lectura):* `Factor de Calibración (r_k_mp)`, `DP (r_DP_gas)`, `β (r_Beta_mp)`, `Ao (r_Ao_cd)`, `Y1 (r_Y1)`.
2. **Panel 2 — Calibración Wedge Crudo:**
   - `Diámetro Tubo (mm)` (`r_D_Wedge`): Diámetro interno del medidor Wedge de líquido (ej. `77.92 mm`).
   - `Relación H/D` (`r_m`): Relación adimensional entre la abertura de la cuña y el diámetro (ej. `0.5`).
   - `Calibración K` (`r_K_wedge`): Factor multiplicador de ajuste de banco de flujo (ej. `1.0`).
   - *Resultados calculados en vivo (solo lectura):* `Delta P (r_PDT_02)`, `Reynolds (r_RE_W)`, `Tasa Mezcla BPD (r_Qb_Liquido_W)`.
3. **Panel 3 — Calibración Laminar:**
   - `Diámetro Tubo (m)` (`r_d_L`): Diámetro interno de cada tubo capilar del elemento laminar (ej. `0.008 m`).
   - `Largo de Tubo (m)` (`r_L`): Longitud del haz tubular laminar (ej. `0.9 m`).
   - `Número de Tubos` (`r_N_Tubos`): Cantidad total de tubos en paralelo dentro del medidor (ej. `109`).
   - `Factor A` (`r_AK_L`), `Factor B` (`r_BK_L`), `Factor C` (`r_CK_L`): Coeficientes del polinomio cuadrático $K_{cd} = A x^2 + B x + C$.
   - *Resultados calculados en vivo (solo lectura):* `DP Baja (r_PDT_03)`, `DP Alta (r_PDT_01)`, `Reynolds (r_RE_L)`, `Tasa Mezcla BPD (r_Qb_Liquido_L)`.

---

### 4.2 Pantalla: **Propiedades** (`Configuración → Propiedades`)
Configura las constantes termodinámicas base y los umbrales de transición de Reynolds:
1. **Referencias de Densidad Estándar:**
   - `Densidad Ref Diluente` (`r_d_D_ref`), `Densidad Ref Crudo` (`r_d_Oil_ref`), `Grav Esp Gas` (`r_SG_Gas`, por defecto `0.665`), `Presión Atm` (`r_PA`, por defecto `14.7 PSIA`).
2. **Propiedades del Gas Estándar:**
   - `Constante de Gas` (`r_R_gas = 0.415 kJ/kg·K`), `Presión Crítica de Gas` (`r_Pc_Gas = 668.0 PSIA`), `Relación calores específicos (k)` (`r_k_mp = 1.27`).
3. **Factor de Compresibilidad del Gas Z:**
   - Coeficientes `A, B, C, D, E` del polinomio de Standing-Katz y visualización en vivo del factor `Z` calculado (`r_Z_Gas_P`) y de la `Densidad del Gas (Kg/m3)` (`r_d_Gas_TP`).
4. **Número de Reynolds para Condición de Medida:**
   - `Laminar` (`r_RE_L_M`, por defecto `2000`): Reynolds máximo hasta el cual el flujo se considera laminar puro.
   - `Wedge` (`r_RE_W_M`, por defecto `500`): Reynolds mínimo a partir del cual el medidor Wedge opera en régimen turbulento desarrollado.

---

### 4.3 Pantalla: **PVT y Balance de Masa** (`Configuración → Propiedades → Botón PVT`)
Tiene dos funciones críticas para la fiscalización de crudo pesado en la Faja del Orinoco:
1. **Cálculos de PVT y Selector de Modo (`b_PB_PVT`):**
   - **⚡ MODO: CALCULADA (`pvtMode = 0`, `b_PB_PVT = False`):** El PLC calcula automáticamente en cada ciclo `RSO (PCN/BN)` y `BO (BY/BN)` usando las **Correlaciones de Standing** en función de la presión de gas `r_P_Gas`, la gravedad API `r_API_2` y la temperatura de yacimiento `r_T_Yac_C`.
   - **📝 MODO: INGRESADA (`pvtMode = 1`, `b_PB_PVT = True`):** Habilita el botón **📋 Cargar Datos PVT** para introducir valores fijos de laboratorio (`rso` $\to$ `r_Rso_PT2` y `bo` $\to$ `r_Bo2`), los cuales se aplican directamente a la conversión de barriles en línea a barriles estándar (`r_Q_Crudo_sc = r_Coil / r_Bo * r_Q_Crudo`).
2. **Tabla de Balance de Masa:**
   - Compara columna a columna los valores **Reales (Medidos)** contra los **Teóricos (Balance API de Dilución)** y muestra el **Error %** en vivo para:
     - `API Formación @60ºF`, `API Mezcla @60ºF` (`r_API_2` vs. `r_API_MEZCLA_TEORICO`), `API Diluente @60ºF`, `Q Diluente BBDL`, `Q Neto BBDL` (`Q_Neto` vs. `r_CAUDAL_NETO_TEORICO`), `Q Neto + Diluente BBDL`, `Q Agua BBDL` y `Q Total BBDL`.

---

### 4.4 Pantalla: **Selección de Fórmulas** (`Configuración → Selección de Fórmulas`)
Permite conmutar entre los modelos matemáticos alternativos del código original ISaGRAF:
1. **Viscosidad del Crudo (`b_IHM_PB_miu`):**
   - **Fórmula 1 (Medida, `0`):** Usa la viscosidad leída del viscosímetro en línea `VIT-01` (`r_v_oil_medida`).
   - **Fórmula 2 (Calculada, `1`):** Usa la viscosidad calculada por la correlación doble-logarítmica de **Walther-ASTM D341** (`r_v_oil_calc`) en función de la temperatura.
2. **Viscosidad Externa del Agua (`b_externa`):**
   - **Fórmula 3 (Polinómica, `0`):** Polinomio de 4° orden en grados Fahrenheit.
   - **Fórmula 4 (Exponencial, `1`):** Ley de potencia en grados Celsius ($0.0168 \cdot \rho_W \cdot T_C^{-0.88}$).
3. **Reynolds y Factor C (`b_SEL_LAMINAR`):**
   - **Fórmulas 5 y 6 (Auto, `0`):** Calcula $K_{cd} = A x^2 + B x + C$ completo y usa Reynolds basado en caudal líquido.
   - **Fórmulas 7 y 8 (Manual, `1`):** Fija $K_{cd} = C$ (`r_CK_L`) y evalúa la transición exclusivamente comparando `r_RE_L` contra `r_RE_L_M`.

---

### 4.5 Dónde y Cómo Escoger el Método (Guía de Selección)

Existen **dos conceptos de "Método"** en el proyecto; aquí te indico exactamente dónde se escoge cada uno:

#### A. Método de Medición de Líquido y Gas (`Configuración → Selección Instrumentos`)
En esta pantalla configuras qué instrumentos y qué ecuaciones de flujo están activas en el cálculo del PLC:
1. **Método de Medición de Líquido (El selector principal del MFM):**
   - **⚡ AUTOMÁTICO (`b_sw_AM_Laminar_Wedge_x = True`):** El PLC decide automáticamente entre **Laminar** y **Wedge** evaluando el Número de Reynolds en tiempo real.
   - **🔧 MANUAL (`b_sw_AM_Laminar_Wedge_x = False`):** Abre el submenú para forzar manualmente:
     - **🌀 LAMINAR (`b_sw_AM_Laminar_Wedge_y = False`):** Usa únicamente la ecuación de Hagen-Poiseuille del medidor Laminar. Además permite elegir el **Transmisor Laminar**: **⚡ AUTOMÁTICO** (conmuta entre DP Alta `PDI-01` y DP Baja `PDI-03` a $150\text{ inH}_2\text{O}$) o **🔽 BAJA** (fuerza `PDI-03`).
     - **🔷 WEDGE (`b_sw_AM_Laminar_Wedge_y = True`):** Usa únicamente la ecuación de Bernoulli/ISO 5167 del medidor tipo Cuña (`PDI-02`).
   - *¿Dónde verifico cuál quedó activo?* En la esquina superior izquierda del diagrama P&ID en **Inicio / Proceso**, el indicador muestra en vivo `Método Activo: 🌀 LAMINAR` o `🔷 WEDGE`.
2. **Instrumento Medidor de Gas:**
   - **VORTEX (`b_Sw_Wedge_Gas = False`):** Toma la señal de caudal volumétrico del Vortex (`FI-03`).
   - **GAS (DP/MV) (`b_Sw_Wedge_Gas = True`):** Calcula el caudal de gas mediante la ecuación compresible de la cuña de gas (`f05e_wedge_gas`) usando la presión diferencial (`GAS DP`) o multivariable (`GAS MV`).
3. **Flujo de Diluente:**
   - **MANUAL (`b_SW_DIL_MEDIDO_CALC = False`):** Usa el caudal de diluente introducido manualmente por el operador en **Inicio de Prueba → Cargar Datos → Caudal de Diluente**.
   - **INSTRUMENTO (`b_SW_DIL_MEDIDO_CALC = True`):** Toma el caudal de diluente medido en vivo por el medidor Coriolis (`Coriolis_Vol_flow_Rate`).
4. **Control PID Gas (`b_Control_PID_Gas`) y Selector de Nivel (`b_PID_POSIC_SW`):**
   - Permite elegir si la válvula `PCV-01` controla **PRESIÓN** (`PIT-01`) o **NIVEL**, y si el nivel del separador se lee de **LIT-01** o **LIT-01-Aux**.

#### B. Método de Producción del Pozo (`Prueba → Inicio Prueba → Botón 📝 Cargar Datos`)
- En el formulario modal **Cargar Datos de Inicio de Prueba**, el campo desplegable **(6c) Método de Producción** (`i_posicion_combo_box_1` $\to$ `as_Codigo_pozo_06`) permite escoger el sistema de levantamiento artificial del pozo:
  - `BM` (Bombeo Mecánico)
  - `BES` (Bombeo Electrosumergible)
  - `GAS LIFT` (Levantamiento Artificial por Gas)
  - `SURGENTE` (Flujo Natural)
  - `BCP` (Bombeo de Cavidad Progresiva)
  - `OTRO`
- También allí se selecciona **(4c) Inyección de Diluente** (`CABEZAL`, `FONDO`, `NO POSEE`), los tres grados API (`API de Formación`, `API de Mezcla`, `API de Diluente`), la `Temperatura de Yacimiento` y la `Duración Prueba (Horas)`.

---

## 5. Guía Práctica de Escenarios de Prueba para Comprobar la Migración

Para comprobar matemáticamente cada bloque de ecuaciones sin necesidad de tener presión real en campo, puedes usar el **Modo Manual** de **Configuración → Rangos y Alarmas** (Prioridad 1). A continuación tienes **5 escenarios de prueba con resultados numéricos exactos** para validar tu sistema de extremo a extremo.

---

### 🧪 Escenario 1: Verificación de Termodinámica del Gas ($Z$, $E_e$, $\rho_{\text{gas}}$) y Caudal Vortex
**Objetivo:** Comprobar las Ecuaciones 7, 8, 9 y 19 (`f03a_densidad_gas` y `f04a_caudal_gas`).

1. **Preparación:**
   - Ve a **Configuración → Selección Instrumentos** y selecciona **Instrumento Medidor de Gas = VORTEX**.
   - Ve a **Configuración → Propiedades** y verifica los valores por defecto:
     - `Grav Esp Gas` = `0.665`, `Presión Atm` = `14.7`, `Constante de Gas` = `0.415`, `Presión Crítica de Gas` = `668.0`.
     - Coeficientes $Z$: `A = -0.0103`, `B = 0.0689`, `C = -0.1609`, `D = 0.0156`, `E = 0.9968`.
2. **Inyección de Valores de Prueba (en `Configuración → Rangos y Alarmas`):**
   - Pon **`PI-01`** (Presión Gas) en `🔴 Manual` = **`200.0`** $\text{psig}$ y pulsa **Guardar**.
   - Pon **`TI-02`** (Temp. Gas) en `🔴 Manual` = **`35.0`** $^\circ\text{C}$ y pulsa **Guardar**.
   - Pon **`FI-03`** / **`PDI-04`** en `🔴 Manual` = **`100.0`** y pulsa **Guardar**.
3. **Cálculo Teórico Paso a Paso:**
   - $P_{\text{abs}} = 200.0 + 14.7 = 214.7\text{ psia}$
   - $P_{pr} = \frac{214.7}{668.0} = 0.321407$
   - $Z = -0.0103(0.321407)^4 + 0.0689(0.321407)^3 - 0.1609(0.321407)^2 + 0.0156(0.321407) + 0.9968 = \mathbf{0.98737}$
   - $E_e = \frac{19.6523 \times 214.7}{(35.0 + 273.0) \times 0.98737} = \mathbf{13.8755}$
   - $\rho_{\text{gas}} = \frac{214.7 \times 6.897}{0.98737 \times 0.415 \times (35.0 + 273.2)} = \mathbf{11.737\text{ kg/m}^3}$
4. **Resultado Esperado en Pantalla:**
   - En **Configuración → Propiedades**:
     - `Z` debe mostrar **`0.987`**
     - `Densidad del Gas (Kg/m3)` debe mostrar **`11.737`**

---

### 🧪 Escenario 2: Verificación de Caudal por Medidor Laminar (Hagen-Poiseuille) vs. Medidor Wedge (ISO 5167)
**Objetivo:** Comprobar las Ecuaciones 11, 12, 17, 18 y 20 (`f03b`, `f04b`, `f04c`).

1. **Preparación de Calibración (`Configuración → Datos Calibración`):**
   - **Panel Calibración Laminar:**
     - `Diámetro Tubo (m)` = `0.008`, `Largo de Tubo (m)` = `0.9`, `Número de Tubos` = `109`
     - `Factor A` = `0.0`, `Factor B` = `0.0`, `Factor C` = `0.625` (así $K_{cd} = 0.625$ exacto).
   - **Panel Calibración Wedge Crudo:**
     - `Diámetro Tubo (mm)` = `77.92`, `Relación H/D` = `0.5`, `Calibración K` = `1.0`.
   - Pulsa **💾 Guardar Todo**.
   - En **Configuración → Selección de Fórmulas**, selecciona **Fórmula 1 (Medida)** para Viscosidad del Crudo.
   - En **Prueba → Inicio Prueba → Cargar Datos**, ingresa `API de Mezcla` = **`16.0`**, `Caudal de Diluente` = **`50.0`** y guarda.
2. **Inyección de Valores en `Rangos y Alarmas` (Modo `🔴 Manual`):**
   - **`TI-01`** (Temp. Mezcla) = **`40.0`** $^\circ\text{C}$ ($104^\circ\text{F}$)
   - **`WC`** (Corte de Agua) = **`20.0`** $\%$
   - **`GAS-01`** (GVF) = **`0.0`** $\%$
   - **`VI-01`** (Viscosidad Medida) = **`150.0`** $\text{cP}$
   - **`PDI-01`** (DP Laminar Alta) = **`250.0`** $\text{inH}_2\text{O}$
   - **`PDI-02`** (DP Wedge) = **`100.0`** $\text{inH}_2\text{O}$
3. **Prueba A — Forzar Medidor LAMINAR:**
   - Ve a **Configuración → Selección Instrumentos → Método de Medición de Líquido → 🔧 MANUAL → 🌀 LAMINAR**.
   - Ve a **Datos Calibración** (Panel *Calibración Laminar*) y a **Inicio / Proceso**:
     - Con $DP_L = 250\text{ inH}_2\text{O}$, verás el cálculo en vivo de `Reynolds (r_RE_L)` y `Tasa Mezcla (BPD)` (`r_Qb_Liquido_L`).
     - En la tabla inferior de **Inicio / Proceso** (fila `MEDIDOS`):
       - `Q CRUDO (BBLD)` será exactamente el **$80\%$** de `Q LIQ (BBLD)` (porque $WC = 20\%$).
       - `Q AGUA (BBLD)` será exactamente el **$20\%$** de `Q LIQ (BBLD)`.
       - `Q NETO (BBLD)` será exactamente `Q CRUDO (BBLD) - 50.0` (descontando los $50\text{ BBL/D}$ de diluente).
4. **Prueba B — Forzar Medidor WEDGE:**
   - Cambia en **Selección Instrumentos** a **🔧 MANUAL → 🔷 WEDGE**.
   - En **Inicio / Proceso**, verifica que el badge superior izquierdo cambie a **`Método Activo: 🔷 WEDGE`** y que la fila `MEDIDOS` ahora refleje instantáneamente la `Tasa Mezcla (BPD)` calculada en el panel **Calibración Wedge Crudo**.

---

### 🧪 Escenario 3: Verificación de Correlaciones PVT de Standing (Modo Calculada vs. Ingresada)
**Objetivo:** Comprobar la Ecuación 16 (`f04d_condiciones_estandar`) y su efecto en los barriles estándar (`_sc`).

1. **Preparación:**
   - En **Prueba → Inicio Prueba → Cargar Datos**, configura:
     - `Temperatura de Yacimiento` = **`60.0`** $^\circ\text{C}$ ($140^\circ\text{F}$)
     - `API de Mezcla` = **`16.0`** $^\circ\text{API}$ ($S_{o,\text{ref}} = \frac{141.5}{131.5 + 16} = 0.95932$)
   - En **Rangos y Alarmas**, mantén **`PI-01`** = **`200.0`** $\text{psig}$ ($P_{\text{abs}} = 214.7\text{ psia}$).
2. **Prueba en Modo CALCULADA (`b_PB_PVT = 0`):**
   - Ve a **Configuración → Propiedades → Botón PVT**.
   - Asegúrate de que el botón inferior esté en **`⚡ MODO: CALCULADA`**.
   - **Cálculo Teórico de Standing:**
     - $Y_{g,T} = 0.00091(140) - 0.0125(16.0) = 0.1274 - 0.2000 = -0.0726$
     - $10^{Y_{g,T}} = 10^{-0.0726} = 0.84606$
     - $R_{so} = 0.665 \times \left(\frac{214.7}{18.0 \times 0.84606}\right)^{1.204} = 0.665 \times (14.098)^{1.204} = \mathbf{16.09\text{ PCN/BN}}$
     - $F_{PT} = 16.09 \sqrt{\frac{0.665}{0.95932}} + 1.25(140) = 13.39 + 175.0 = 188.39$
     - $B_o = 0.972 + 0.000147 \times (188.39)^{1.175} = \mathbf{1.041\text{ BY/BN}}$
   - Verifica que en la pantalla **PVT** los indicadores muestren `RSO ≈ 16.09` y `BO ≈ 1.041`.
3. **Prueba en Modo INGRESADA (`b_PB_PVT = 1`):**
   - Haz clic en el botón **`⚡ MODO: CALCULADA`** para cambiarlo a **`📝 MODO: INGRESADA`**.
   - Haz clic en **`📋 Cargar Datos PVT`**, ingresa `RSO = 35.0` y `BO = 1.120`, y guarda.
   - Verifica en **Prueba → Prueba Progreso** (tabla *Cond. Estándar*) que la tasa estándar de crudo disminuye proporcionalmente al nuevo $B_o = 1.120$.

---

### 🧪 Escenario 4: Verificación del Balance de Masa por Dilución API y Porcentaje de Error
**Objetivo:** Comprobar la Ecuación 22 (`fase4_main.py`, Rungs 25–37).

1. **Configuración de Grados API en `Inicio de Prueba → Cargar Datos`:**
   - `API de Formación` (`r_API_formacion_BM`) = **`8.5`** $^\circ\text{API}$ ($\implies SG_{\text{form}} = \frac{141.5}{140.0} = 1.010714$)
   - `API de Diluente` (`r_API_1`) = **`48.0`** $^\circ\text{API}$ ($\implies SG_{\text{dil}} = \frac{141.5}{179.5} = 0.788301$)
   - `API de Mezcla` (`r_API_2`) = **`16.0`** $^\circ\text{API}$ ($\implies SG_{\text{mez}} = \frac{141.5}{147.5} = 0.959322$)
   - `Caudal de Diluente` (`r_caudal_dil_BM`) = **`100.0`** $\text{BBL/D}$
   - Guarda los datos.
2. **Cálculo Teórico Exacto del Caudal Neto por Balance de Masa:**
   $$r\_CAUDAL\_NETO\_TEORICO = 100.0 \times \frac{0.788301 - 0.959322}{0.959322 - 1.010714} = 100.0 \times \frac{-0.171021}{-0.051392} = \mathbf{332.78\text{ BBL/D}}$$
3. **Verificación en Pantalla (`Configuración → Propiedades → PVT → Balance de Masa`):**
   - Pon el modo PVT en `⚡ MODO: CALCULADA` para ver las columnas en vivo del PLC:
     - En la fila **`Q Neto BBDL`**, la columna **Teórico** mostrará **`332.78`**.
     - Si ajustas el DP del medidor para que `Q_Neto` (columna **Reales**) sea cercano a `332.78`, la columna **`Error %`** marcará **`0.00%`**.

---

### 🧪 Escenario 5: Ciclo Completo de Prueba de Pozo, Integración Volumétrica y Lazos PID
**Objetivo:** Comprobar la acumulación volumétrica (`f04g`–`f04j`), la máquina de estados de `fase5_prueba.py` y los controladores PID (`fase6_pid.py`).

1. **Ejecución de una Prueba de Pozo:**
   - Ve a **Prueba → Inicio Prueba**, abre **📝 Cargar Datos**, configura `Duración Prueba (Horas) = 1`, `Número de Pozo = PZ-001`, `Método de Producción = BCP`, y guarda.
   - Pulsa **▶ Iniciar Prueba**.
   - Verifica que en la cabecera superior aparezca el indicador rojo parpadeante **`🔴 Prueba en Proceso`**.
   - Ve a **Prueba → Prueba Progreso**:
     - Observa cómo los acumuladores `Vol. Líquido (BBLS)`, `Vol. Crudo (BBLS)`, `Vol. Crudo Neto (BBLS)`, `Vol. Diluente (BBLS)` y `Vol. Agua (BBLS)` se incrementan cada segundo siguiendo $V(t) = \int \frac{Q}{86400} dt$.
     - Observa en **Inicio / Proceso** que la fila **`ESTIMADOS`** (amarilla) converge hacia la fila **`MEDIDOS`** (azul).
   - Pulsa **⏹ Detener** en **Inicio Prueba** y ve a **Prueba → Reportes → Por Histórico de Pruebas de Pozo** para descargar el Excel generado.
2. **Verificación de los Lazos PID (`PIC-01` y `LIC-01`):**
   - En **Inicio / Proceso**, haz clic en el botón **`LIC-01`** sobre la válvula `LCV-01`.
   - En **Modo Manual**, fija `CV Manual = 45.0%` y guarda: verifica que `LCV-01` muestre `45.0%` y que en **Config AI/AO/DI/DO** el canal `AO0` envíe $4 + 0.45 \times 16 = \mathbf{11.20\text{ mA}}$ (`11200` raw).
   - Cambia `LIC-01` a **Modo Auto** con `SP = 50.0%`:
     - Si en **Rangos y Alarmas** pones `LI-01 = 60.0%` ($PV > SP$), al ser de acción directa para descarga, verás cómo `CV` aumenta gradualmente hacia `100%` para vaciar el separador.
     - Si pones `LI-01 = 40.0%` ($PV < SP$), verás cómo `CV` disminuye hacia `0%` para retener líquido.

---

## 6. Resumen de Archivos del Código Fuente (Mapa de Referencia Rápida)

| Archivo | Rol en la Arquitectura | Fórmulas / Bloques Contenidos |
| :--- | :--- | :--- |
| [`python_migration/global_vars.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/global_vars.py) | Espacio de memoria global `V` y arbitraje de fuentes | Jerarquía `Manual > Modbus RTU > HART > DAQ` |
| [`python_migration/function_blocks.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/function_blocks.py) | Bloques IEC 61131-3 | `FB_SCL`, `FB_HLL`, `FB_PIDE`, `FB_FILT_C`, `TON`, `R_TRIG`, `F_TRIG` |
| [`python_migration/fase2_entradas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase2_entradas.py) | Adquisición y escalamiento de entradas | Ecuaciones 1 a 6 (`p01_alarmas`, `p02_lectura_ai`) |
| [`python_migration/fase3_densidad.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_densidad.py) | Propiedades termodinámicas, densidades y viscosidades | Ecuaciones 7 a 15 (`f03a` a `f03e`) |
| [`python_migration/fase3_caudal.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase3_caudal.py) | Caudales Laminar/Wedge/Gas, PVT Standing y Volúmenes | Ecuaciones 16 a 21 (`f04a` a `f04j`, `p04_caudal`) |
| [`python_migration/fase4_main.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase4_main.py) | Cuña de Gas, Balance de Masa API y alarmas globales | Ecuaciones 19 y 22 (`f05e_wedge_gas`, `p05_main`) |
| [`python_migration/fase5_prueba.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase5_prueba.py) | Máquina de estados de Prueba de Pozo | Inicio, Parada, Aborto y captura de datos (`p06_prueba`) |
| [`python_migration/fase6_pid.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase6_pid.py) | Controladores PID de Nivel y Presión | Ecuación 23 (`p07_pid`) |
| [`python_migration/fase8_salidas.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase8_salidas.py) | Salidas Analógicas 4–20 mA (AO0/AO1) y Digitales | Escalamiento inverso `% CV → 4000..20000 raw` (`p09_salidas`) |
| [`python_migration/fase9_mejora.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/python_migration/fase9_mejora.py) | Productividad de Yacimiento e IPR | Ecuaciones 24 a 26 (Darcy, Vogel, Weller, Beal, Chew-Connally) |
| [`app.py`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/app.py) y [`static/js/app.js`](file:///c:/xampp/htdocs/X4-1.1-VOXAVANZADO23102026/X4-1.1-VOX3062026%20-%20copia/X4-1.1-VOX-main/static/js/app.js) | Backend REST/WebSocket y HMI Web en Vue 3 | Todas las pantallas de usuario, gráficos y reportes Excel |

