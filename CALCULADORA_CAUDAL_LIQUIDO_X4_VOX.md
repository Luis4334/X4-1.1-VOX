# Especificación Matemática y Lógica para Calculadora Excel — Caudal de Líquido Medido (X4-VOX / MFM Orinoco)

> **Propósito de este documento:** Este archivo está diseñado para suministrarse directamente a una IA (como Gemini) o a un ingeniero de procesos para construir un **Excel Calculador 100% idéntico al motor PLC de X4-VOX (`fase3_densidad.py`, `fase3_caudal.py` y `fase4_main.py`)**.
> Incluye el flujo lógico completo, todos los tags de entrada, constantes, ecuaciones algebraicas exactas, **fórmulas listas para copiar en Excel** (con celdas sugeridas) y dos escenarios de validación numérica (Rama Wedge y Rama Laminar).

---

## 1. Arquitectura Lógica del Cálculo (De Principio a Fin)

El motor de cálculo se ejecuta cíclicamente cada **1 segundo** en 5 bloques secuenciales:

1. **Bloque 1 — Adquisición y Selección de Entradas (`fase2_entradas.py` + `fase4_main.py`):**
   - Recibe las lecturas de campo (vía HART, DAQ 4–20 mA, Modbus RTU o valor forzado en **Modo Manual**).
   - Selecciona cuál transmisor diferencial alimenta la rama Laminar (`PDI-01` Alta vs `PDI-03` Baja) y asigna `PDI-02` a la rama Wedge.
2. **Bloque 2 — Termodinámica, Densidades y Viscosidad a Condiciones de Línea (`fase3_densidad.py` + `f04d`):**
   - Calcula el factor de compresibilidad del gas ($Z$), densidad del gas a $P, T$ ($\rho_{\text{gas,TP}}$), factor de encogimiento/expansión térmica y compresible del crudo ($C_{\text{oil}}$), densidad del crudo ($\rho_{\text{oil,PT}}$), factor y densidad del agua ($C_{W,\text{TP}}, \rho_{W,\text{TP}}$), **densidad de la mezcla multifásica ($\rho_{m,\text{PT}}$)**, **viscosidad dinámica ($\mu_{\text{oil}}$)** y **Factor Volumétrico de Formación ($B_o$)**.
3. **Bloque 3A — Cálculo de Caudal por Medidor Laminar (`f04b_caudal_laminar`):**
   - Aplica la ecuación de **Hagen-Poiseuille** modificada por el polinomio cuadrático $k_{cd}(x)$.
4. **Bloque 3B — Cálculo de Caudal por Medidor Cuña / Wedge (`f04c_caudal_wedge`):**
   - Aplica la ecuación diferencial de **Bernoulli** para segmento circular con coeficiente de descarga $C_{d,\beta}$.
5. **Bloque 4 — Selector Final Laminar / Wedge y Desglose en Crudo, Agua y Neto (`f04e`, `f04f`, `p05_main`):**
   - Según el modo elegido (Manual Wedge, Manual Laminar o Automático por Número de Reynolds y relación $\Delta P/\mu$), publica el caudal final en línea (`r_Q_Liquido`) y a condiciones estándar (`r_Qb_Liquido_sc`).

---

## 2. Tabla Maestra de Entradas para la Hoja de Excel (Celdas Sugeridas)

Para construir el Excel Calculador, ubica las siguientes **entradas editables** en la columna `B` (filas `4` a `37`):

### 2.1. Lecturas de Instrumentos de Campo (Vivo o Manual)
| Celda Excel | Tag UI | Variable PLC (`V`) | Descripción | Unidad | Valor Ejemplo (Wedge) | Valor Ejemplo (Laminar) |
| :---: | :---: | :--- | :--- | :---: | :---: | :---: |
| **`B4`** | `PDI-01` | `r_PDT_01` | Presión Diferencial Laminar Alta | $\text{inH}_2\text{O}$ | `12.0` | `80.0` |
| **`B5`** | `PDI-03` | `r_PDT_03` | Presión Diferencial Laminar Baja | $\text{inH}_2\text{O}$ | `0.3` | `0.4` |
| **`B6`** | `PDI-02` | `r_PDT_02` | Presión Diferencial Medidor Cuña (Wedge Líquido) | $\text{inH}_2\text{O}$ | `35.0` | `5.0` |
| **`B7`** | `PI-01` | `r_P_Gas` | Presión de Operación (Separador / Línea) | $\text{PSIG}$ | `120.0` | `120.0` |
| **`B8`** | `TI-01` | `r_T_Oil_C` | Temperatura del Crudo / Líquido en Línea | $^\circ\text{C}$ | `35.0` | `35.0` |
| **`B9`** | `TI-02` | `r_T_Gas` | Temperatura del Gas | $^\circ\text{C}$ | `32.0` | `32.0` |
| **`B10`** | `VI-01` | `r_v_oil_medida` | Viscosidad Cinemática Medida del Crudo | $\text{cSt}$ | `85.0` | `120.0` |
| **`B11`** | `WC` | `r_WC` | Corte de Agua (*Water Cut*, $0\text{–}100\%$) | $\%$ | `30.0` | `30.0` |
| **`B12`** | `GAS-01` | `r_GVoidF` | Fracción de Vacío de Gas (*Gas Void Fraction*, $0\text{–}100\%$) | $\%$ | `5.0` | `5.0` |

### 2.2. Propiedades de los Fluidos y Laboratorio (PVT y Balance)
| Celda Excel | Variable PLC (`V`) | Descripción | Unidad | Valor por Defecto |
| :---: | :--- | :--- | :---: | :---: |
| **`B15`** | `r_API_2` | Gravedad API de la mezcla de crudo en línea | $^\circ\text{API}$ | `22.0` |
| **`B16`** | `r_API_formacion_BM` | Gravedad API del crudo de formación (sin diluente) | $^\circ\text{API}$ | `9.3` |
| **`B17`** | `r_API_1` | Gravedad API del diluente inyectado | $^\circ\text{API}$ | `45.0` |
| **`B18`** | `r_caudal_dil_BM` | Caudal de diluente inyectado (0 si no hay inyección) | $\text{BPD std}$ | `10.0` |
| **`B19`** | `r_T_Yac_C` | Temperatura de Yacimiento | $^\circ\text{C}$ | `60.0` |
| **`B20`** | `r_PA` | Presión Atmosférica Local | $\text{PSIA}$ | `14.7` |
| **`B21`** | `r_yg` | Gravedad específica del gas ($\text{aire}=1$) | adim. | `0.70` |
| **`B22`** | `r_Pc_Gas` | Presión pseudocrítica del gas | $\text{PSIA}$ | `667.8` |
| **`B23`** | `r_R_gas` | Constante de gas | $\text{J/(mol}\cdot\text{K)}$ | `8.314` |
| **`B24`** | `r_d_W_ref` | Densidad del agua pura a $60\,^\circ\text{F}$ | $\text{g/cm}^3$ | `0.9990121` |
| **`B25`** | `b_PB_PVT` | Modo PVT: `0` = Standing automático, `1` = Laboratorio fijo | $0 \text{ o } 1$ | `0` |
| **`B26`** | `r_Bo2` | $B_o$ de Laboratorio (usado solo si `B25 = 1`) | $\text{bbl/STB}$ | `1.05` |
| **`B27`** | `r_Rso_PT2` | $R_{so}$ de Laboratorio (usado solo si `B25 = 1`) | $\text{PCN/BN}$ | `120.0` |

### 2.3. Coeficientes Polinomio Standing-Katz (Factor $Z$ del Gas)
> **Nota técnica:** En el sistema X4-VOX, estos 5 coeficientes (`V.r_A_ds` a `V.r_E_ds`) **son constantes fijas** almacenadas en la tabla `propiedades_config` (no se recalculan con otra ecuación; corresponden a las constantes empíricas $A_1..A_5$ de la correlación de Dranchuk-Purvis-Robinson / Standing-Katz).

| Celda Excel | Variable PLC (`V`) | Valor Fijo en Código |
| :---: | :--- | :---: |
| **`B28`** | `r_A_ds` | `0.3265` |
| **`B29`** | `r_B_ds` | `-1.07` |
| **`B30`** | `r_C_ds` | `-0.5339` |
| **`B31`** | `r_D_ds` | `0.01569` |
| **`B32`** | `r_E_ds` | `-0.05165` |

### 2.4. Parámetros de Calibración Geométrica (Laminar y Wedge)
| Celda Excel | Variable PLC (`V`) | Medidor | Descripción | Unidad | Valor por Defecto |
| :---: | :--- | :---: | :--- | :---: | :---: |
| **`B33`** | `r_d_L` | Laminar | Diámetro interno de cada tubo laminar | $\text{m}$ | `0.012` |
| **`B34`** | `r_L` | Laminar | Longitud de los tubos laminares | $\text{m}$ | `1.5` |
| **`B35`** | `r_N_Tubos` | Laminar | Cantidad de tubos del paquete laminar | tubos | `120` |
| **`B36`** | `r_AK_L` | Laminar | Coeficiente cuadrático $A_{K,L}$ | adim. | `1.0` |
| **`B37`** | `r_BK_L` | Laminar | Coeficiente lineal $B_{K,L}$ | adim. | `0.5` |
| **`B38`** | `r_CK_L` | Laminar | Término independiente $C_{K,L}$ | adim. | `0.2` |
| **`B39`** | `r_D_Wedge` | Wedge | Diámetro interno del medidor Wedge | $\text{mm}$ | `52.5` |
| **`B40`** | `r_m` | Wedge | Relación de apertura de la cuña ($z / D_{\text{Wedge}}$) | adim. | `0.30` |
| **`B41`** | `r_K_wedge` | Wedge | Factor de calibración del medidor Wedge | adim. | `1.15` |
| **`B42`** | `r_AK_W` | Wedge | Offset de caudal cero del Wedge | $\text{BPD}$ | `0.0` |

### 2.5. Selectores de Configuración
| Celda Excel | Variable PLC (`V`) | Descripción | Valores posibles | Valor por Defecto |
| :---: | :--- | :--- | :--- | :---: |
| **`B43`** | `b_SEL_T_baja` | Selección automática de transmisor Laminar Alta/Baja | `1` = Sí (usa `PDI-01` si $\ge 0.5$), `0` = Usa siempre `PDI-03` | `1` |
| **`B44`** | `Modo_Medidor` | Selección del medidor primario de líquido | `"WEDGE"`, `"LAMINAR"`, `"AUTO"` | `"WEDGE"` |
| **`B45`** | `r_RE_W_M` | Umbral mínimo de Reynolds para Wedge en modo `AUTO` | adim. | `0.0` |
| **`B46`** | `r_RE_L_M` | Umbral máximo de Reynolds para Laminar en modo `AUTO` | adim. | `2000.0` |

---

## 3. Ecuaciones Paso a Paso y Fórmulas Exactas para Excel

> **Nota para Excel:** Todas las fórmulas a continuación están escritas en inglés estándar de Excel (`IF`, `SQRT`, `EXP`, `ACOS`, `SIN`, `PI()`) y en español de Excel (`SI`, `RAIZ`, `EXP`, `ACOS`, `SENO`, `PI()`). Usan como referencia las celdas `B4:B46` definidas arriba.

---

### ETAPA 1 — Selección de Presión Diferencial Activa (`fase4_main.py`)

1. **Presión diferencial Laminar efectiva (`r_DP_L`, Celda `B50`):**
   $$\Delta P_L = \begin{cases} \text{PDI-01} & \text{si } b_{\text{SEL\_T\_baja}} = 1 \text{ y } \text{PDI-01} \ge 0.5 \\ \text{PDI-03} & \text{en otro caso} \end{cases}$$
   - **Excel (ES):** `=SI(Y(B43=1; B4>=0.5); B4; B5)`
   - **Excel (EN):** `=IF(AND(B43=1, B4>=0.5), B4, B5)`

2. **Presión diferencial Wedge efectiva (`r_DP_W`, Celda `B51`):**
   $$\Delta P_W = \text{PDI-02}$$
   - **Excel:** `=B6`

---

### ETAPA 2 — Propiedades Termodinámicas, Densidades y Viscosidad (`fase3_densidad.py` y `f04d`)

3. **Presión reducida y Factor de Compresibilidad del Gas (`r_Z_Gas_P`, Celda `B52`):**
   $$P_r = \frac{P_{\text{Gas}} + P_A}{P_{c,\text{Gas}}}, \qquad Z = A_{ds} P_r^4 + B_{ds} P_r^3 + C_{ds} P_r^2 + D_{ds} P_r + E_{ds}$$
   - **Excel:** `=B28*((B7+B20)/B22)^4 + B29*((B7+B20)/B22)^3 + B30*((B7+B20)/B22)^2 + B31*((B7+B20)/B22) + B32`

4. **Densidad del Gas a $P, T$ (`r_d_Gas_TP`, en $\text{g/cm}^3$, Celda `B53`):**
   $$\rho_{\text{gas,TP}} = \frac{(P_{\text{Gas}} + P_A) \times 6.897}{Z \cdot R_{\text{gas}} \cdot (T_{\text{Gas}} + 273.2)}$$
   - **Excel:** `=((B7+B20)*6.897)/(B52*B23*(B9+273.2))`

5. **Gravedad Específica y Densidad del Crudo a $60\,^\circ\text{F}$ (`r_S_Oil_ref` en `B54`, `r_d_Oil_ref` en `B55`):**
   $$S_{\text{oil,ref}} = \frac{141.5}{131.5 + \text{API}_2}, \qquad \rho_{\text{oil,ref}} = 0.9990121 \cdot S_{\text{oil,ref}}$$
   - **Excel `B54` (`r_S_Oil_ref`):** `=141.5/(131.5+B15)`
   - **Excel `B55` (`r_d_Oil_ref`):** `=B54*0.9990121`

6. **Temperaturas en $^\circ\text{F}$ (`r_T_Oil_F` en `B56`, `r_T_Yac_F` en `B57`):**
   $$T_{\text{oil,F}} = \frac{9}{5}\,T_{\text{oil,C}} + 32, \qquad T_{\text{Yac,F}} = \frac{9}{5}\,T_{\text{Yac,C}} + 32$$
   - **Excel `B56` (`r_T_Oil_F`):** `=B8*9/5+32`
   - **Excel `B57` (`r_T_Yac_F`):** `=B19*9/5+32`

7. **Coeficiente de Expansión Térmica del Crudo (`r_coef_Oil`, Celda `B58`):**
   $$\alpha_{\text{oil}} = 341.0957 \cdot (\rho_{\text{oil,ref}} \times 1000)^{-2}$$
   - **Excel:** `=341.0957*((B55*1000)^(-2))`

8. **Factor de Compresibilidad Isotérmica del Crudo (`r_ZL_Oil_T`, Celda `B59`):**
   $$Z_L = 10^{-5} \cdot (2.7182817)^{\left(-1.9947 + 0.00013427\,T_{\text{oil,F}} + 0.79549\,S_{\text{oil,ref}}^{-2} + 0.0023306\,T_{\text{oil,F}}\,S_{\text{oil,ref}}^{-2}\right)}$$
   - **Excel:** `=(10^-5)*(2.7182817^(-1.9947 + 0.00013427*B56 + 0.79549*(B54^-2) + 0.0023306*B56*(B54^-2)))`

9. **Factor de Corrección Volumétrica del Crudo a $P, T$ (`r_Coil`, Celda `B60`):**
   $$C_{\text{oil}} = \frac{(2.718282)^{\left[-\alpha_{\text{oil}}(T_{\text{oil,F}} - 60)\big(1 + 0.8\,\alpha_{\text{oil}}(T_{\text{oil,F}} - 60)\big)\right]}}{1 - Z_L \cdot (P_{\text{Gas}} + P_A)}$$
   - **Excel:** `=(2.718282^(-B58*(B56-60)*(1 + 0.8*B58*(B56-60)))) / (1 - B59*(B7+B20))`

10. **Densidad del Crudo a $P, T$ de Línea (`r_d_Oil_PT`, en $\text{g/cm}^3$, Celda `B61`):**
    $$\rho_{\text{oil,PT}} = S_{\text{oil,ref}} \cdot C_{\text{oil}} \cdot 0.9990121$$
    - **Excel:** `=B54*B60*0.9990121`

11. **Factor de Corrección Volumétrica y Densidad del Agua a $P, T$ (`r_CW_TP` en `B62`, `r_d_W_TP` en `B63`):**
    Con $\Delta T = T_{\text{oil,F}} - 60$:
    $$C_{W,\text{TP}} = \left(1 - 8.7517\times 10^{-5}\Delta T - 1.7927\times 10^{-6}\Delta T^2 + 7.959\times 10^{-9}\Delta T^3 - 5.8549\times 10^{-11}\Delta T^4 + 3.492\times 10^{-13}\Delta T^5\right)(1 + 3.059\times 10^{-6}\,P_{\text{Gas}})$$
    $$\rho_{W,\text{TP}} = C_{W,\text{TP}} \cdot \rho_{W,\text{ref}}$$
    - **Excel `B62` (`r_CW_TP`):** `=(1 - 0.000087517*(B56-60) - 0.0000017927*(B56-60)^2 + 0.000000007959*(B56-60)^3 - 0.000000000058549*(B56-60)^4 + 0.0000000000003492*(B56-60)^5)*(1 + 0.000003059*B7)`
    - **Excel `B63` (`r_d_W_TP`):** `=B62*B24`

12. **Densidad de la Mezcla Multifásica a $P, T$ (`r_d_m_PT`, en $\text{g/cm}^3$, Celda `B64`):**
    $$\rho_{m,\text{PT}} = \frac{100 - \text{WC}}{100}\,\rho_{\text{oil,PT}} + \frac{\text{WC}}{100}\,\rho_{W,\text{TP}} + \frac{\text{GVF}}{100}\,\frac{\rho_{\text{gas,TP}}}{1000}$$
    - **Excel:** `=((100-B11)/100)*B61 + (B11/100)*B63 + (B12/100)*(B53/1000)`

13. **Viscosidad Dinámica del Aceite en Línea (`r_miu_Oil`, en $\text{cP}$, Celda `B65`):**
    $$\mu_{\text{oil}} = \nu_{\text{medida}} \cdot \rho_{m,\text{PT}}$$
    - **Excel:** `=B10*B64`

14. **Solubilidad del Gas $R_{so}$ y Factor Volumétrico de Formación $B_o$ (`f04d_condiciones_estandar`, Celdas `B66` a `B70`):**
    - Exponente de Standing (`r_Yg_T`, Celda `B66`):
      $$Y_{g,T} = 0.00091\,T_{\text{Yac,F}} - 0.0125\,\text{API}_2$$
      - **Excel `B66`:** `=0.00091*B57 - 0.0125*B15`
    - $R_{so}$ por Standing (`r_Rso_PT1`, Celda `B67`):
      $$R_{so,1} = \gamma_g \left(\frac{P_{\text{Gas}} + P_A}{18 \cdot 10^{Y_{g,T}}}\right)^{1.204}$$
      - **Excel `B67`:** `=B21*(((B7+B20)/(18*(10^B66)))^1.204)`
    - $R_{so}$ activo (`r_Rso_PT`, Celda `B68`):
      - **Excel (ES):** `=SI(B25=1; B27; B67)`
      - **Excel (EN):** `=IF(B25=1, B27, B67)`
    - Parámetro $F_{\text{PT}}$ y $B_o$ por Standing (`r_F_PT` en `B69`, `r_Bo` activo en `B70`):
      $$F_{\text{PT}} = R_{so}\sqrt{\frac{\gamma_g}{S_{\text{oil,ref}}}} + 1.25\,T_{\text{Yac,F}}, \qquad B_{o,1} = 0.972 + 0.000147 \cdot F_{\text{PT}}^{1.175}$$
      - **Excel `B69` (`r_F_PT`):** `=B68*RAIZ(B21/B54) + 1.25*B57` *(o `SQRT` en inglés)*
      - **Excel `B70` (`r_Bo`):** `=SI(B25=1; B26; 0.972 + 0.000147*(B69^1.175))` *(o `IF` en inglés)*

---

### ETAPA 3A — Rama Medidor Laminar (`f04b_caudal_laminar`, Celdas `B73` a `B81`)

15. **Parámetro adimensional $x$ (`r_x`, Celda `B73`):**
    $$x = \frac{\Delta P_L}{\rho_{\text{oil,PT}} \cdot 1000 \cdot \nu_{\text{medida}}^2} \times 10^7$$
    - **Excel:** `=(B50 / (B61 * 1000 * (B10^2))) * (10^7)`

16. **Coeficiente cuadrático de corrección Laminar (`r_k_cd`, Celda `B74`):**
    $$k_{cd} = A_{K,L}\,x^2 + B_{K,L}\,x + C_{K,L}$$
    - **Excel:** `=B36*(B73^2) + B37*B73 + B38`

17. **Caudal Volumétrico de Mezcla Laminar (`r_Q_Mezcla_L`, en $\text{m}^3/\text{s}$, Celda `B75`):**
    $$Q_{\text{Mezcla},L} = \frac{3.1415925 \cdot k_{cd}}{128} \cdot \frac{d_L^4 \cdot N_{\text{Tubos}} \cdot 1000}{\mu_{\text{oil}} \cdot L} \cdot (\Delta P_L \cdot 248.84)$$
    - **Excel:** `=(3.1415925*B74/128)*((B33^4)*B35*1000)/(B65*B34)*(B50*248.84)`

18. **Caudal de Líquido Laminar en $\text{m}^3/\text{s}$ (`r_Q_Liquido_L`, Celda `B76`):**
    $$Q_{\text{Liquido},L} = \left(1 - \frac{\text{GVF}}{100}\right) Q_{\text{Mezcla},L}$$
    - **Excel:** `=(1 - B12/100)*B75`

19. **Caudal de Líquido Laminar en Línea en BPD (`r_Qb_Liquido_L`, Celda `B77`):**
    $$Q_{b,\text{Liquido},L} = Q_{\text{Liquido},L} \times 3600 \times 151$$
    - **Excel:** `=B76*3600*151`

20. **Caudal de Crudo y Agua Laminar en Línea (`r_Q_Crudo_L` en `B78`, `r_Q_W_L` en `B79`):**
    $$Q_{\text{Crudo},L} = \left(1 - \frac{\text{WC}}{100}\right) Q_{b,\text{Liquido},L}, \qquad Q_{W,L} = \left(\frac{\text{WC}}{100}\right) Q_{b,\text{Liquido},L}$$
    - **Excel `B78` (`r_Q_Crudo_L`):** `=(1 - B11/100)*B77`
    - **Excel `B79` (`r_Q_W_L`):** `=(B11/100)*B77`

21. **Caudal de Crudo, Agua y Líquido Total Laminar a Condiciones Estándar (`r_Q_Crudo_sc_L` en `B80`, `r_Q_W_sc_L` en `B81`, `r_Qb_Liquido_sc_L` en `B82`):**
    $$Q_{\text{Crudo,sc},L} = \frac{C_{\text{oil}}}{B_o}\,Q_{\text{Crudo},L}, \qquad Q_{W,\text{sc},L} = C_{W,\text{TP}}\,Q_{W,L}, \qquad Q_{b,\text{Liquido,sc},L} = Q_{\text{Crudo,sc},L} + Q_{W,\text{sc},L}$$
    - **Excel `B80` (`r_Q_Crudo_sc_L`):** `=B60*(1/B70)*B78`
    - **Excel `B81` (`r_Q_W_sc_L`):** `=B79*B62`
    - **Excel `B82` (`r_Qb_Liquido_sc_L`):** `=B80+B81`

22. **Número de Reynolds Laminar (`r_RE_L`, Celda `B83`):**
    $$\text{Re}_L = \frac{\rho_{m,\text{PT}} \cdot 1000 \cdot Q_{\text{Mezcla},L}}{3.1415925 \cdot (d_L / 4) \cdot (\mu_{\text{oil}} / 1000) \cdot N_{\text{Tubos}}}$$
    - **Excel:** `=(B64*1000*B75)/(3.1415925*(B33/4)*(B65/1000*B35))`

---

### ETAPA 3B — Rama Medidor Cuña / Wedge (`f04c_caudal_wedge`, Celdas `B86` a `B99`)

23. **Altura de restricción de la cuña (`r_z`, en $\text{mm}$, Celda `B86`):**
    $$z = m \cdot D_{\text{Wedge}}$$
    - **Excel:** `=B40*B39`

24. **Ángulo central del segmento de cuña (`r_fi`, en radianes, Celda `B87`):**
    $$\varphi = 2\arccos\!\left(1 - \frac{2z}{D_{\text{Wedge}}}\right)$$
    - **Excel:** `=2*ACOS(1 - 2*B86/B39)`

25. **Área total del tubo circular (`r_A_cd`, en $\text{mm}^2$, Celda `B88`):**
    $$A_{cd} = \frac{3.141593 \cdot D_{\text{Wedge}}^2}{4}$$
    - **Excel:** `=3.141593*(B39^2)/4`

26. **Área abierta de paso bajo la cuña (`r_Ao_cd`, en $\text{mm}^2$, Celda `B89`):**
    $$A_{o,cd} = A_{cd} - \frac{D_{\text{Wedge}}^2}{8}\left[2(3.141593) - \varphi + 2\left(1 - \frac{2z}{D_{\text{Wedge}}}\right)\sin\!\left(\frac{\varphi}{2}\right)\right]$$
    - **Excel (ES):** `=B88 - ((B39^2)/8)*(2*3.141593 - B87 + 2*(1 - 2*B86/B39)*SENO(B87/2))`
    - **Excel (EN):** `=B88 - ((B39^2)/8)*(2*3.141593 - B87 + 2*(1 - 2*B86/B39)*SIN(B87/2))`

27. **Relación de diámetros equivalentes $\beta_{cd}$ (`r_Beta_cd`, Celda `B90`):**
    $$\beta_{cd} = \sqrt{\frac{\varphi}{2(3.141593)} - \frac{1}{3.141593}\left(1 - \frac{2z}{D_{\text{Wedge}}}\right)\sqrt{\frac{z}{D_{\text{Wedge}}} - \left(\frac{z}{D_{\text{Wedge}}}\right)^2}}$$
    - **Excel (ES):** `=RAIZ(B87/(2*3.141593) - (1/3.141593)*(1 - 2*B86/B39)*RAIZ((B86/B39) - (B86/B39)^2))`
    - **Excel (EN):** `=SQRT(B87/(2*3.141593) - (1/3.141593)*(1 - 2*B86/B39)*SQRT((B86/B39) - (B86/B39)^2))`

28. **Coeficiente de Descarga del Wedge (`r_Cd_Beta`, Celda `B91`):**
    $$C_{d,\beta} = 0.5433 + 0.2453\left(1 - \beta_{cd}^2\right)$$
    - **Excel:** `=0.5433 + 0.2453*(1 - B90^2)`

29. **Caudal Volumétrico de Mezcla Wedge (`r_Q_Mezcla_W`, en $\text{m}^3/\text{s}$, Celda `B92`):**
    $$Q_{\text{Mezcla},W} = K_{\text{wedge}} \cdot C_{d,\beta} \cdot \frac{A_{o,cd}}{1\,000\,000} \cdot \sqrt{\frac{2 \cdot \Delta P_W \cdot 248.84}{\rho_{m,\text{PT}} \cdot 1000}} + \frac{A_{K,W}}{543\,600}$$
    - **Excel (ES):** `=B41*B91*(B89/1000000)*RAIZ((2*B51*248.84)/(B64*1000)) + B42/543600`
    - **Excel (EN):** `=B41*B91*(B89/1000000)*SQRT((2*B51*248.84)/(B64*1000)) + B42/543600`

30. **Caudal de Líquido Wedge en $\text{m}^3/\text{s}$ (`r_Q_Liquido_W`, Celda `B93`):**
    $$Q_{\text{Liquido},W} = \left(1 - \frac{\text{GVF}}{100}\right) Q_{\text{Mezcla},W}$$
    - **Excel:** `=(1 - B12/100)*B92`

31. **Caudal de Líquido Wedge en Línea en BPD (`r_Qb_Liquido_W`, Celda `B94`):**
    $$Q_{b,\text{Liquido},W} = Q_{\text{Liquido},W} \times 3600 \times 151$$
    - **Excel:** `=B93*3600*151`

32. **Caudal de Crudo y Agua Wedge en Línea (`r_Q_Crudo_W` en `B95`, `r_Q_W_W` en `B96`):**
    $$Q_{\text{Crudo},W} = \left(1 - \frac{\text{WC}}{100}\right) Q_{b,\text{Liquido},W}, \qquad Q_{W,W} = \left(\frac{\text{WC}}{100}\right) Q_{b,\text{Liquido},W}$$
    - **Excel `B95` (`r_Q_Crudo_W`):** `=(1 - B11/100)*B94`
    - **Excel `B96` (`r_Q_W_W`):** `=(B11/100)*B94`

33. **Caudal de Crudo, Agua y Líquido Total Wedge a Condiciones Estándar (`r_Q_Crudo_sc_W` en `B97`, `r_Q_W_sc_W` en `B98`, `r_Qb_Liquido_sc_W` en `B99`):**
    $$Q_{\text{Crudo,sc},W} = \frac{C_{\text{oil}}}{B_o}\,Q_{\text{Crudo},W}, \qquad Q_{W,\text{sc},W} = C_{W,\text{TP}}\,Q_{W,W}, \qquad Q_{b,\text{Liquido,sc},W} = Q_{\text{Crudo,sc},W} + Q_{W,\text{sc},W}$$
    - **Excel `B97` (`r_Q_Crudo_sc_W`):** `=B60*(1/B70)*B95`
    - **Excel `B98` (`r_Q_W_sc_W`):** `=B96*B62`
    - **Excel `B99` (`r_Qb_Liquido_sc_W`):** `=B97+B98`

34. **Número de Reynolds Wedge (`r_RE_W`, Celda `B100`):**
    $$\text{Re}_W = \frac{\rho_{m,\text{PT}} \cdot 1000 \cdot Q_{\text{Mezcla},W}}{\frac{3.1415925}{4} \cdot \left(\frac{\mu_{\text{oil}}}{1000}\right) \cdot \left(\frac{D_{\text{Wedge}}}{1000}\right)}$$
    - **Excel:** `=(B64*1000*B92)/((3.1415925/4)*(B65/1000)*(B39/1000))`

---

### ETAPA 4 — Selector Final de Proceso y Balance de Crudo Neto (`f04e`, `f04f`, `p05_main`, Celdas `B103` a `B110`)

35. **Bandera de Medidor Activo (`b_Wedge`, Celda `B103`: `1` = Wedge, `0` = Laminar):**
    En modo `"AUTO"`, el PLC evalúa $\frac{\sqrt{\Delta P_W}}{\mu_{\text{oil}}} > 0.03$ y $\text{Re}_W > \text{Re}_{W,\text{min}}$.
    - **Excel (ES):** `=SI(B44="WEDGE"; 1; SI(B44="LAMINAR"; 0; SI(Y((RAIZ(B51)/B65)>0.03; B100>B45); 1; 0)))`
    - **Excel (EN):** `=IF(B44="WEDGE", 1, IF(B44="LAMINAR", 0, IF(AND((SQRT(B51)/B65)>0.03, B100>B45), 1, 0)))`

36. **SALIDAS FINALES DE CAUDAL MEDIDO EN PROCESO:**

| Celda Excel | Variable PLC (`V`) | Magnitud Final de Proceso | Unidad | Fórmula Excel (ES) | Fórmula Excel (EN) |
| :---: | :--- | :--- | :---: | :--- | :--- |
| **`B104`** | **`r_Q_Liquido`** | **Caudal de Líquido Medido en Línea** | **BPD** | `=SI(B103=1; B94; B77)` | `=IF(B103=1, B94, B77)` |
| **`B105`** | **`r_Q_Crudo`** | **Caudal de Crudo Medido en Línea** | **BPD** | `=SI(B103=1; B95; B78)` | `=IF(B103=1, B95, B78)` |
| **`B106`** | **`r_Q_W`** | **Caudal de Agua Medido en Línea** | **BPD** | `=SI(B103=1; B96; B79)` | `=IF(B103=1, B96, B79)` |
| **`B107`** | **`r_Qb_Liquido_sc`** | **Caudal de Líquido Medido Estándar** | **BPD std** | `=SI(B103=1; B99; B82)` | `=IF(B103=1, B99, B82)` |
| **`B108`** | **`r_Q_Crudo_sc`** | **Caudal de Crudo Total Estándar (con diluente)** | **BPD std** | `=SI(B103=1; B97; B80)` | `=IF(B103=1, B97, B80)` |
| **`B109`** | **`r_Q_W_sc`** | **Caudal de Agua Medido Estándar** | **BPD std** | `=SI(B103=1; B98; B81)` | `=IF(B103=1, B98, B81)` |
| **`B110`** | **`r_caudal_nETO_Dil`** | **Caudal de Crudo Neto de Formación (sin diluente)** | **BPD std** | `=B108 - B18` | `=B108 - B18` |

---

### ETAPA 5 — Caudal de Gas por Medidor Cuña / Wedge de Gas y Gas Total del Pozo (`f05e_wedge_gas` + `f04a` + `f04b/f04c`, Celdas `B113` a `B139`)

> **Dónde está en el código:**
> - **Cuña de Gas (Wedge Gas):** `python_migration/fase4_main.py` (`f05e_wedge_gas`, líneas 220–282). Se activa cuando `V.b_Sw_Wedge_Gas = True` (`1`); cuando es `False` (`0`), toma el medidor Vortex (`V.r_Q_gas = V.r_Transmisor_Gas / 1000.0`).
> - **Gas Libre a Condiciones Estándar:** `python_migration/fase3_caudal.py` (`f04a_caudal_gas`, línea 49).
> - **Gas Atrapado en el Líquido, Gas en Solución y Gas Total:** `python_migration/fase3_caudal.py` (`f04b` líneas 100–115 para rama Laminar, `f04c` líneas 197–213 para rama Wedge, y selectores `f04e`/`f04f`).

#### 5.1. Entradas Específicas de la Cuña de Gas — CELDAS EDITABLES (`B113` a `B117`)
| Celda Excel | Tipo de Celda | Tag UI / Origen | Variable PLC (`V`) | Descripción | Unidad | Valor por Defecto / Ejemplo |
| :---: | :---: | :---: | :--- | :--- | :---: | :---: |
| **`B113`** | **EDITABLE** | `PDI-04` / `FI-03` | `V.r_DP_gas` (`V.r_Transmisor_Gas`) | Presión diferencial medida en la Cuña de Gas | $\text{inH}_2\text{O}$ | `45.0` |
| **`B114`** | **EDITABLE** | Calibración Wedge Gas | `V.r_D_wedge_gas` | Diámetro interno de la Cuña de Gas (Rango Alto: `52.5`, Rango Bajo: `40.89`) | $\text{mm}$ | `52.5` |
| **`B115`** | **EDITABLE** | Calibración Wedge Gas | `V.r_h_wedge_gas` | Altura de abertura de la Cuña de Gas ($h$, Rango Alto: `34.13`, Rango Bajo: `8.2`) | $\text{mm}$ | `34.13` |
| **`B116`** | **EDITABLE** | Calibración Wedge Gas | `V.r_k_mp` | Exponente isentrópico del gas ($k = C_p/C_v$) | adim. | `1.10` |
| **`B117`** | **EDITABLE** | Selección Instrumentos | `V.b_Sw_Wedge_Gas` | `1` = Usa Cuña de Gas (`f05e`), `0` = Usa Vortex (`B113 / 1000`) | $0 \text{ o } 1$ | `1` |

#### 5.2. Ecuaciones Paso a Paso de la Cuña de Gas con sus Tags (`V.r_...`) — CELDAS DE FÓRMULA (NO TOCAR: `B118` a `B139`)

37. **Presión absoluta aguas abajo (`V.r_P2_Gas` en `B118`), aguas arriba (`V.r_P1_Gas` en `B119`) y $\Delta P$ en kPa (`V.r_DP_gas_PK` en `B120`):**
    $$\texttt{V.r\_P2\_Gas}\;(\text{Pa}) = (\texttt{V.r\_P\_Gas} + \texttt{V.r\_PA}) \times 6894.75$$
    $$\texttt{V.r\_P1\_Gas}\;(\text{Pa}) = \texttt{V.r\_P2\_Gas} + 248.84 \times \texttt{V.r\_DP\_gas}, \qquad \texttt{V.r\_DP\_gas\_PK}\;(\text{kPa}) = 0.24884 \times \texttt{V.r\_DP\_gas}$$
    - **Excel `B118` (`V.r_P2_Gas`):** `=(B7+B20)*6894.75`
    - **Excel `B119` (`V.r_P1_Gas`):** `=B118 + 248.84*B113`
    - **Excel `B120` (`V.r_DP_gas_PK`):** `=B113*0.24884`

38. **Parámetro geométrico (`V.r_A1` en `B121`) y ángulo central del segmento circular (`V.r_fi_gas` en `B122`):**
    $$\texttt{V.r\_A1} = 1.0 - \frac{2.0 \times \texttt{V.r\_h\_wedge\_gas}}{\texttt{V.r\_D\_wedge\_gas}}, \qquad \texttt{V.r\_fi\_gas} = 2.0 \times \arccos(\texttt{V.r\_A1})$$
    - **Excel `B121` (`V.r_A1`):** `=1 - (2*B115/B114)`
    - **Excel `B122` (`V.r_fi_gas`):** `=2*ACOS(B121)`

39. **Relación $\beta$ (`V.r_Beta_mp` en `B123`) y Coeficiente de Descarga de la Cuña de Gas (`V.r_C_B` en `B124`):**
    $$\texttt{V.r\_Beta\_mp} = \sqrt{\max\!\left(0,\; \frac{\texttt{V.r\_fi\_gas}}{2.0 \times \texttt{V.r\_pi}} - \frac{2.0}{\texttt{V.r\_pi}}\,\texttt{V.r\_A1}\sqrt{\frac{\texttt{V.r\_h\_wedge\_gas}}{\texttt{V.r\_D\_wedge\_gas}} - \frac{\texttt{V.r\_h\_wedge\_gas}}{(\texttt{V.r\_D\_wedge\_gas})^2}}\right)}$$
    $$\texttt{V.r\_C\_B} = 0.5433 + 0.2453 \times \left(1.0 - (\texttt{V.r\_Beta\_mp})^2\right)$$
    - **Excel `B123` (`V.r_Beta_mp`, ES):** `=RAIZ(MAX(0; B122/(2*PI()) - (2/PI())*B121*RAIZ((B115/B114) - (B115/(B114^2)))))`
    - **Excel `B123` (`V.r_Beta_mp`, EN):** `=SQRT(MAX(0, B122/(2*PI()) - (2/PI())*B121*SQRT((B115/B114) - (B115/(B114^2)))))`
    - **Excel `B124` (`V.r_C_B`):** `=0.5433 + 0.2453*(1 - B123^2)`

40. **Área total del tubo (`V.r_A_mp` en `B125`) y Área abierta de la cuña (`V.r_Ao_mp` en `B126`, en $\text{mm}^2$):**
    $$\texttt{V.r\_A\_mp} = \frac{\texttt{V.r\_pi} \times (\texttt{V.r\_D\_wedge\_gas})^2}{4.0}$$
    $$\texttt{V.r\_Ao\_mp} = \texttt{V.r\_A\_mp} - \frac{(\texttt{V.r\_D\_wedge\_gas})^2 \times \left(2.0\times\texttt{V.r\_pi} - \texttt{V.r\_fi\_gas} + 2.0\times\texttt{V.r\_A1}\sin\frac{\texttt{V.r\_fi\_gas}}{2.0}\right)}{8.0}$$
    - **Excel `B125` (`V.r_A_mp`):** `=PI()*(B114^2)/4`
    - **Excel `B126` (`V.r_Ao_mp`, ES):** `=B125 - ((B114^2)/8)*(2*PI() - B122 + 2*B121*SENO(B122/2))`
    - **Excel `B126` (`V.r_Ao_mp`, EN):** `=B125 - ((B114^2)/8)*(2*PI() - B122 + 2*B121*SIN(B122/2))`

41. **Relación de presiones (`V.r_P3_Gas` en `B127`) y Factor de Expansión Compresible del Gas (`V.r_Y1a` en `B128`, `V.r_Y1b` en `B129`, `V.r_Y1` en `B130`):**
    $$\texttt{V.r\_P3\_Gas} = \frac{\texttt{V.r\_P2\_Gas}}{\texttt{V.r\_P1\_Gas}}$$
    $$\texttt{V.r\_Y1a} = \left(1.0 - (\texttt{V.r\_Beta\_mp})^4\right)\left(\frac{\texttt{V.r\_k\_mp}}{\texttt{V.r\_k\_mp} - 1.0}\right) (\texttt{V.r\_P3\_Gas})^{2.0/\texttt{V.r\_k\_mp}}\left(1.0 - (\texttt{V.r\_P3\_Gas})^{(\texttt{V.r\_k\_mp}-1.0)/\texttt{V.r\_k\_mp}}\right)$$
    $$\texttt{V.r\_Y1b} = \left(1.0 - (\texttt{V.r\_Beta\_mp})^4\,(\texttt{V.r\_P3\_Gas})^{2.0/\texttt{V.r\_k\_mp}}\right)\left(1.0 - \texttt{V.r\_P3\_Gas}\right), \qquad \texttt{V.r\_Y1} = \sqrt{\frac{\texttt{V.r\_Y1a}}{\texttt{V.r\_Y1b}}}$$
    - **Excel `B127` (`V.r_P3_Gas`):** `=B118/B119`
    - **Excel `B128` (`V.r_Y1a`):** `=(1 - B123^4)*(B116/(B116-1))*(B127^(2/B116))*(1 - B127^((B116-1)/B116))`
    - **Excel `B129` (`V.r_Y1b`):** `=(1 - (B123^4)*(B127^(2/B116)))*(1 - B127)`
    - **Excel `B130` (`V.r_Y1`):** `=(B128/B129)^0.5`

42. **Caudal de Gas Libre en Línea por Cuña (`V.r_Q_gas_1` en `B131`, `V.r_Q_gas` en `B132`, en MMPCD):**
    $$\texttt{V.r\_Q\_gas\_1} = \frac{4.47214\times 10^{-5} \times \texttt{V.r\_Y1} \times \texttt{V.r\_Ao\_mp}}{\sqrt{1.0 - (\texttt{V.r\_Beta\_mp})^4}} \times \sqrt{\frac{\texttt{V.r\_DP\_gas\_PK}}{|\texttt{V.r\_d\_Gas\_TP}|}}$$
    $$\boxed{\texttt{V.r\_Q\_gas}\;(\text{MMPCD en línea}) = 3.05119\times 10^3 \times \texttt{V.r\_C\_B} \times \texttt{V.r\_Q\_gas\_1}}$$
    - **Excel `B131` (`V.r_Q_gas_1`, ES):** `=(0.0000447214*B130*B126 / RAIZ(1 - B123^4)) * RAIZ(B120 / ABS(B53))`
    - **Excel `B131` (`V.r_Q_gas_1`, EN):** `=(0.0000447214*B130*B126 / SQRT(1 - B123^4)) * SQRT(B120 / ABS(B53))`
    - **Excel `B132` (`V.r_Q_gas`, ES):** `=SI(B117=1; 3051.19*B124*B131; B113/1000)`
    - **Excel `B132` (`V.r_Q_gas`, EN):** `=IF(B117=1, 3051.19*B124*B131, B113/1000)`

43. **Factores de Expansión del Gas (`V.r_Ee_PT` en `B133`, `V.r_Ee_PT_Oil` en `B134`) y Caudal de Gas Libre a Condiciones Estándar (`V.r_Q_gas_STD` en `B135`):**
    $$\texttt{V.r\_Ee\_PT} = \frac{19.6523 \times (\texttt{V.r\_P\_Gas} + \texttt{V.r\_PA})}{(\texttt{V.r\_T\_Gas} + 273.0) \times |\texttt{V.r\_Z\_Gas\_P}|}, \qquad \texttt{V.r\_Ee\_PT\_Oil} = \frac{19.6523 \times (\texttt{V.r\_P\_Gas} + \texttt{V.r\_PA})}{(\texttt{V.r\_T\_Oil\_C} + 273.0) \times |\texttt{V.r\_Z\_Gas\_P}|}$$
    $$\boxed{\texttt{V.r\_Q\_gas\_STD}\;(\text{MMPCD std}) = \texttt{V.r\_Q\_gas} \times \texttt{V.r\_Ee\_PT}}$$
    - **Excel `B133` (`V.r_Ee_PT`):** `=19.6523*(B7+B20)/((B9+273)*ABS(B52))`
    - **Excel `B134` (`V.r_Ee_PT_Oil`):** `=19.6523*(B7+B20)/((B8+273)*ABS(B52))`
    - **Excel `B135` (`V.r_Q_gas_STD`):** `=B132*B133`

44. **Gas Atrapado en el Líquido (`V.r_Q_gat` en `B136`, `V.r_Q_gat_sc` en `B137`), Gas Disuelto en el Crudo (`V.r_Qgsol` en `B138`) y Caudal de Gas Total del Pozo (`V.r_Q_gas_T` en `B139`, `V.r_Q_gas_T_sc` en `B140`):**
    $$\texttt{V.r\_Q\_gat} = \left(\frac{\texttt{V.r\_GVoidF}}{100.0}\right) \times Q_{\text{Mezcla}} \times 35.31467 \times 3600.0 \times 24.0$$
    $$\texttt{V.r\_Q\_gat\_sc} = \begin{cases} \texttt{V.r\_Ee\_PT} \times \texttt{V.r\_Q\_gat} & \text{si rama activa = Wedge} \\ \texttt{V.r\_Ee\_PT\_Oil} \times \texttt{V.r\_Q\_gat} & \text{si rama activa = Laminar} \end{cases}$$
    $$\texttt{V.r\_Qgsol} = \texttt{V.r\_Rso\_PT} \times \texttt{V.r\_Q\_Crudo\_sc}$$
    $$\boxed{\texttt{V.r\_Q\_gas\_T}\;(\text{MMPCD línea}) = \texttt{V.r\_Q\_gas} + \frac{\texttt{V.r\_Q\_gat\_sc}}{1000.0}}$$
    $$\boxed{\texttt{V.r\_Q\_gas\_T\_sc}\;(\text{MMPCD std}) = \texttt{V.r\_Q\_gas\_STD} + \frac{\texttt{V.r\_Q\_gat\_sc} + \texttt{V.r\_Qgsol}}{1000.0}}$$
    - **Excel `B136` (`V.r_Q_gat`, ES):** `=(B12/100)*SI(B103=1; B92; B75)*35.31467*3600*24`
    - **Excel `B136` (`V.r_Q_gat`, EN):** `=(B12/100)*IF(B103=1, B92, B75)*35.31467*3600*24`
    - **Excel `B137` (`V.r_Q_gat_sc`, ES):** `=SI(B103=1; B133; B134)*B136`
    - **Excel `B137` (`V.r_Q_gat_sc`, EN):** `=IF(B103=1, B133, B134)*B136`
    - **Excel `B138` (`V.r_Qgsol`):** `=B68*B108`
    - **Excel `B139` (`V.r_Q_gas_T`):** `=B132 + (B137/1000)`
    - **Excel `B140` (`V.r_Q_gas_T_sc`):** `=B135 + ((B137 + B138)/1000)`

---

## 4. Casos de Prueba Numéricos para Verificar que el Excel Calcula Exactamente Igual al PLC

Una vez creado el Excel, ingresa estos dos juegos de datos y comprueba que cada celda intermedia y final coincida con la tabla:

| Celda | Variable | Descripción | Resultado Esperado — Caso 1 (`WEDGE`) | Resultado Esperado — Caso 2 (`LAMINAR`) |
| :---: | :--- | :--- | :---: | :---: |
| `B50` | `r_DP_L` | $\Delta P$ Laminar activa ($\text{inH}_2\text{O}$) | `12.0000` | `80.0000` |
| `B51` | `r_DP_W` | $\Delta P$ Wedge activa ($\text{inH}_2\text{O}$) | `35.0000` | `5.0000` |
| `B52` | `r_Z_Gas_P` | Factor de compresibilidad $Z$ del gas | `-0.07855` | `-0.07855` |
| `B54` | `r_S_Oil_ref` | Gravedad específica crudo ref. ($60\,^\circ\text{F}$) | `0.92182` | `0.92182` |
| `B55` | `r_d_Oil_ref` | Densidad crudo ref. ($\text{g/cm}^3$) | `0.92091` | `0.92091` |
| `B56` | `r_T_Oil_F` | Temperatura del crudo ($^\circ\text{F}$) | `95.0000` | `95.0000` |
| `B57` | `r_T_Yac_F` | Temperatura de yacimiento ($^\circ\text{F}$) | `140.0000` | `140.0000` |
| `B58` | `r_coef_Oil` | Coeficiente térmico $\alpha_{\text{oil}}$ | `0.0004022` | `0.0004022` |
| `B59` | `r_ZL_Oil_T` | Factor de compresibilidad $Z_L$ | `4.1292E-06` | `4.1292E-06` |
| `B60` | `r_Coil` | Factor volumétrico del crudo $C_{\text{oil}}$ | `0.98639` | `0.98639` |
| `B61` | `r_d_Oil_PT` | Densidad del crudo en línea ($\text{g/cm}^3$) | `0.90838` | `0.90838` |
| `B62` | `r_CW_TP` | Factor volumétrico del agua $C_{W,\text{TP}}$ | `0.99546` | `0.99546` |
| `B63` | `r_d_W_TP` | Densidad del agua en línea ($\text{g/cm}^3$) | `0.99448` | `0.99448` |
| `B64` | `r_d_m_PT` | Densidad de la mezcla multifásica ($\text{g/cm}^3$) | `0.93421` | `0.93421` |
| `B65` | `r_miu_Oil` | Viscosidad dinámica en línea ($\text{cP}$) | `79.4078` | `112.1052` |
| `B68` | `r_Rso_PT` | Solubilidad del gas $R_{so}$ (Standing) | `9.2995` | `9.2995` |
| `B70` | `r_Bo` | Factor volumétrico $B_o$ (Standing) | `1.04425` | `1.04425` |
| `B73` | `r_x` | Parámetro adimensional Laminar $x$ | `18.2889` | `61.1481` |
| `B74` | `r_k_cd` | Coeficiente Laminar $k_{cd}$ | `343.829` | `3769.86` |
| `B77` | `r_Qb_Liquido_L` | Caudal Líquido rama Laminar ($\text{BPD}$) | — | `8394.6` |
| `B86` | `r_z` | Altura de cuña Wedge $z$ ($\text{mm}$) | `15.7500` | `15.7500` |
| `B87` | `r_fi` | Ángulo $\varphi$ de la cuña ($\text{rad}$) | `2.31856` | `2.31856` |
| `B88` | `r_A_cd` | Área total tubo Wedge ($\text{mm}^2$) | `2164.75` | `2164.75` |
| `B89` | `r_Ao_cd` | Área abierta paso Wedge ($\text{mm}^2$) | `452.92` | `452.92` |
| `B90` | `r_Beta_cd` | Relación $\beta_{cd}$ del Wedge | `0.45901` | `0.45901` |
| `B91` | `r_Cd_Beta` | Coeficiente de descarga $C_{d,\beta}$ | `0.73692` | `0.73692` |
| **`B104`** | **`r_Q_Liquido`** | **Caudal de Líquido Medido en Línea ($\text{BPD}$)** | **`855.90 BPD`** | **`8394.60 BPD`** |
| **`B105`** | **`r_Q_Crudo`** | **Caudal de Crudo Medido en Línea ($\text{BPD}$)** | **`599.13 BPD`** | **`5876.22 BPD`** |
| **`B106`** | **`r_Q_W`** | **Caudal de Agua Medido en Línea ($\text{BPD}$)** | **`256.77 BPD`** | **`2518.38 BPD`** |
| **`B107`** | **`r_Qb_Liquido_sc`** | **Caudal de Líquido Medido Estándar ($\text{BPD std}$)** | **`821.54 BPD std`** | **`8057.69 BPD std`** |
| **`B108`** | **`r_Q_Crudo_sc`** | **Caudal de Crudo Medido Estándar ($\text{BPD std}$)** | **`565.93 BPD std`** | **`5550.61 BPD std`** |
| **`B109`** | **`r_Q_W_sc`** | **Caudal de Agua Medido Estándar ($\text{BPD std}$)** | **`255.61 BPD std`** | **`2507.08 BPD std`** |
| **`B110`** | **`r_caudal_nETO_Dil`** | **Caudal de Crudo Neto sin Diluente ($\text{BPD std}$)** | **`555.93 BPD std`** | **`5540.61 BPD std`** |
| `B118` | `r_P2_Gas` | Presión absoluta aguas abajo Cuña Gas ($\text{Pa}$) | `928722.83` | `928722.83` |
| `B119` | `r_P1_Gas` | Presión absoluta aguas arriba Cuña Gas ($\text{Pa}$) | `939920.63` | `939920.63` |
| `B121` | `r_A1` | Parámetro geométrico Cuña Gas $A_1$ | `-0.30019` | `-0.30019` |
| `B122` | `r_fi_gas` | Ángulo $\varphi_{\text{gas}}$ Cuña Gas ($\text{rad}$) | `3.75126` | `3.75126` |
| `B123` | `r_Beta_mp` | Relación $\beta_{\text{mp}}$ Cuña Gas | `0.86552` | `0.86552` |
| `B124` | `r_C_B` | Coeficiente de descarga Cuña Gas $C_B$ | `0.60484` | `0.60484` |
| `B126` | `r_Ao_mp` | Área abierta paso Cuña Gas ($\text{mm}^2$) | `1485.08` | `1485.08` |
| `B130` | `r_Y1` | Factor de expansión adiabática $Y_1$ | `0.98542` | `0.98542` |
| **`B132`** | **`r_Q_gas`** | **Caudal de Gas Libre Medido por Cuña en Línea ($\text{MMPCD}$)** | **`1.4257 MMPCD`** | **`1.4257 MMPCD`** |
| **`B135`** | **`r_Q_gas_STD`** | **Caudal de Gas Libre Medido a Condiciones Estándar ($\text{MMPCD std}$)** | **`157.53 MMPCD std`** | **`157.53 MMPCD std`** |

---

## 5. Prompt Listo para Copiar y Pegar en Gemini

Si deseas que Gemini te genere directamente el archivo `.xlsx` o un script que lo construya incluyendo **Líquido (Laminar y Wedge) + Gas (Cuña de Gas / Wedge Gas)**, copia y pega este prompt adjuntándole este archivo `.md`:

> **Prompt para Gemini:**
> *"Actúa como un Ingeniero de Procesos Petroleros experto en Excel avanzado. Basándote estrictamente en el documento técnico adjunto (`CALCULADORA_CAUDAL_LIQUIDO_X4_VOX.md`), construye un archivo de Excel llamado `Calculadora_Caudal_Liquido_y_Gas_X4_VOX.xlsx` que respete exactamente las posiciones de celdas (`B4:B140`), los nombres de los tags/variables del PLC (`V.r_...`), las constantes numéricas (`3.1415925`, `3.141593`, `248.84`, `3600*151`, `0.9990121`, `6894.75`, `4.47214e-5`, `3051.19`, `19.6523`) y las fórmulas de las Etapas 1, 2, 3A (Líquido Laminar), 3B (Líquido Wedge), 4 (Selector Final de Líquido) y 5 (Caudal de Gas por Cuña / Wedge Gas `f05e_wedge_gas` + `f04a_caudal_gas`).*
> *Identifica claramente con color amarillo las celdas editables de Entrada (`B4:B46` y `B113:B117`), con color gris bloqueado las celdas de Fórmulas Intermedias que NO se deben tocar (`B50:B100` y `B118:B131`), y con color verde las Salidas Finales de Líquido y Gas (`B103:B110` y `B132:B140`). Verifica que con los datos del Caso 1 el resultado de Líquido en `B104` sea `855.90 BPD`, en `B107` sea `821.54 BPD std`, y el resultado de Cuña de Gas en `B132` (`V.r_Q_gas`) sea `1.4257 MMPCD`."*
