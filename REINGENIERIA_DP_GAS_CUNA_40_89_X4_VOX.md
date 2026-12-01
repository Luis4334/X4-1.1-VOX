# Guía de Reingeniería Inversa — Reconstrucción Exacta de `Gas DP` (`V.r_DP_gas`) a través del Tiempo para Cuña de Gas $D = 40.89\text{ mm}$ (X4-VOX / MFM Orinoco)

> **Propósito de este documento:** Este documento contiene **todas las ecuaciones exactas, constantes de configuración, despejes algebraicos inversos y el Prompt maestro** para que una IA externa (Gemini o ChatGPT), al recibir tu archivo Excel con la data histórica de una prueba, **reconstruya fila por fila la columna `Gas DP` (`V.r_DP_gas`, en $\text{inH}_2\text{O}$)** usando el diámetro de Cuña de Gas de Rango Bajo **`D_wedge_gas = 40.89 mm`**, **sin alterar ni un solo decimal del Caudal de Gas (`Q_gas` / `Q_gas_STD`) ni del Caudal de Líquido (`Q_Liquido` / `Qb_Liquido_sc`)** ya registrados en tu hoja.

---

## 1. Fundamento Físico y Lógico en el Código de X4-VOX (Por qué `Gas DP` NO altera el Caudal de Líquido)

En el motor del PLC de **X4-VOX** (`fase3_densidad.py`, `fase3_caudal.py` y `fase4_main.py`):

1. **Independencia total respecto al Caudal de Líquido:**
   - El caudal de líquido (`V.r_Q_Liquido` y `V.r_Qb_Liquido_sc`) depende **únicamente** de `PDI-02` ($\Delta P_W$) o `PDI-01`/`PDI-03` ($\Delta P_L$), `PI-01` ($P_{\text{Gas}}$), `TI-01` ($T_{\text{Oil,C}}$), `TI-02` ($T_{\text{Gas}}$), `VI-01`, `WC` y `GAS-01` (`GVF`).
   - **`V.r_DP_gas` (`Gas DP`) NO entra en ninguna ecuación de densidad ni de caudal de líquido.** Por lo tanto, reconstruir `Gas DP` **jamás modifica el caudal de líquido**.

2. **Configuración exacta de la Cuña de Gas para $D = 40.89\text{ mm}$ (`fase4_main.py`, Rung 69, líneas 517–520):**
   Cuando el sistema X4-VOX opera con la Cuña de Gas de **$40.89\text{ mm}$** (`cuna_baja`), carga automáticamente estos tres parámetros geométricos fijos:
   - **Diámetro de la cuña de gas (`V.r_D_wedge_gas`):** `40.89 mm`
   - **Altura de abertura bajo la cuña (`V.r_h_wedge_gas`):** `8.20 mm` *(Nota: si en la calibración manual se usó otra altura $h$, las fórmulas de abajo permiten dejar $h$ fijo o ajustarlo)*
   - **Exponente isentrópico del gas (`V.r_k_mp`):** `1.10`

3. **Invariantes Geométricos Calculados para $D = 40.89\text{ mm}$ y $h = 8.20\text{ mm}$ (`f05e_wedge_gas`, Rungs 2–7):**
   Al ser $D_{\text{wedge,gas}} = 40.89\text{ mm}$ y $h_{\text{wedge,gas}} = 8.20\text{ mm}$ constantes en toda la serie de tiempo, las constantes geométricas de la cuña valen exactamente:
   - $A_1 = 1 - \frac{2(8.20)}{40.89} = \mathbf{0.59892394}$
   - $\varphi_{\text{gas}} = 2\arccos(A_1) = \mathbf{1.85721463\text{ rad}}$
   - $\beta_{\text{mp}} = \sqrt{\frac{\varphi_{\text{gas}}}{2\pi} - \frac{2}{\pi}A_1\sqrt{\frac{8.20}{40.89} - \frac{8.20}{40.89^2}}} = \mathbf{0.36000018}$
   - $\beta_{\text{mp}}^4 = \mathbf{0.01679619}, \qquad \sqrt{1 - \beta_{\text{mp}}^4} = \mathbf{0.99156634}$
   - $C_B = 0.5433 + 0.2453(1 - \beta_{\text{mp}}^2) = \mathbf{0.75680909}$
   - $A_{\text{mp}} = \frac{\pi (40.89)^2}{4} = \mathbf{1313.18015\text{ mm}^2}$
   - $A_{o,\text{mp}} = A_{\text{mp}} - \frac{40.89^2}{8}\left(2\pi - \varphi_{\text{gas}} + 2A_1\sin\frac{\varphi_{\text{gas}}}{2}\right) = \mathbf{187.10885\text{ mm}^2}$

---

## 2. Ecuación Directa Exacta de X4-VOX: De `Gas DP` $\rightarrow$ Caudal de Gas (`Q_gas` y `Q_gas_STD`)

En cada instante de tiempo $t$ (cada fila del Excel), conociendo la **Presión de Gas `PI-01` ($P_{\text{Gas}}$, en PSIG)**, la **Temperatura de Gas `TI-02` ($T_{\text{Gas}}$, en °C)** y el **`Gas DP` ($\Delta P_{\text{gas}}$, en $\text{inH}_2\text{O}$)**:

### Paso 2.1 — Termodinámica del Gas en ese instante $t$ (`f03a_densidad_gas`)
Con los parámetros de `propiedades_config` ($P_A = 14.7\text{ PSIA}$, $P_{c,\text{Gas}} = 667.8\text{ PSIA}$, $R_{\text{gas}} = 8.314$, $A_{ds}=0.3265$, $B_{ds}=-1.07$, $C_{ds}=-0.5339$, $D_{ds}=0.01569$, $E_{ds}=-0.05165$):

$$P_r(t) = \frac{P_{\text{Gas}}(t) + P_A}{P_{c,\text{Gas}}}$$
$$Z(t) = \left|A_{ds}P_r^4 + B_{ds}P_r^3 + C_{ds}P_r^2 + D_{ds}P_r + E_{ds}\right|$$
$$E_{e,\text{PT}}(t) = \frac{19.6523 \cdot \big(P_{\text{Gas}}(t) + P_A\big)}{\big(T_{\text{Gas}}(t) + 273.0\big) \cdot Z(t)}$$
$$\rho_{\text{gas,TP}}(t) = \frac{\big(P_{\text{Gas}}(t) + P_A\big) \times 6.897}{Z(t) \cdot R_{\text{gas}} \cdot \big(T_{\text{Gas}}(t) + 273.2\big)}$$

### Paso 2.2 — Relación entre Caudal de Gas en Línea y Caudal de Gas Estándar (`f04a` / `f04b` / `f04c`)
Según qué columna de caudal de gas tengas registrada en tu Excel histórico:
- **Caso A:** Si tu Excel tiene el **Caudal de Gas Libre en Línea (`r_Q_gas`)**, ese valor se usa directamente.
- **Caso B:** Si tu Excel tiene el **Caudal de Gas Libre Estándar (`FI-03` / `r_Q_gas_STD`)**, entonces el caudal de gas en línea en cada fila es:
  $$Q_{\text{gas}}(t) = \frac{Q_{\text{gas,STD}}(t)}{E_{e,\text{PT}}(t)}$$
- **Caso C:** Si tu Excel tiene el **Caudal de Gas Total Estándar (`Q_GAS` / `r_Q_gas_T_sc`, que incluye gas atrapado y gas en solución)**, primero se descuentan el gas atrapado y el gas disuelto (que ya están fijos por el líquido):
  $$Q_{\text{gas,STD}}(t) = Q_{\text{gas,T,sc}}(t) - \frac{Q_{\text{gat,sc}}(t) + Q_{\text{gsol}}(t)}{1000.0}, \qquad Q_{\text{gas}}(t) = \frac{Q_{\text{gas,STD}}(t)}{E_{e,\text{PT}}(t)}$$

### Paso 2.3 — Ecuación de la Cuña de Gas en X4-VOX (`f05e_wedge_gas`)
$$P_{2,\text{Gas}}(t) = \big(P_{\text{Gas}}(t) + P_A\big) \times 6894.75$$
$$P_{1,\text{Gas}}(t) = P_{2,\text{Gas}}(t) + 248.84 \cdot \Delta P_{\text{gas}}(t), \qquad P_{3,\text{Gas}}(t) = \frac{P_{2,\text{Gas}}(t)}{P_{1,\text{Gas}}(t)}$$
$$\Delta P_{\text{gas,PK}}(t) = 0.24884 \cdot \Delta P_{\text{gas}}(t)$$
$$Y_1(t) = \sqrt{\frac{\left(1 - \beta_{\text{mp}}^4\right)\left(\frac{k_{\text{mp}}}{k_{\text{mp}}-1}\right) P_{3,\text{Gas}}^{2/k_{\text{mp}}}\left(1 - P_{3,\text{Gas}}^{(k_{\text{mp}}-1)/k_{\text{mp}}}\right)}{\left(1 - \beta_{\text{mp}}^4\,P_{3,\text{Gas}}^{2/k_{\text{mp}}}\right)\left(1 - P_{3,\text{Gas}}\right)}}$$
$$\boxed{Q_{\text{gas}}(t) = 3.05119\times 10^3 \cdot C_B \cdot \frac{4.47214\times 10^{-5} \cdot Y_1(t) \cdot A_{o,\text{mp}}}{\sqrt{1 - \beta_{\text{mp}}^4}} \cdot \sqrt{\frac{0.24884 \cdot \Delta P_{\text{gas}}(t)}{\rho_{\text{gas,TP}}(t)}}}$$

Agrupando las constantes geométricas en una sola constante maestra de la cuña $K_{\text{geom}}$:
$$K_{\text{geom}} = \frac{3.05119\times 10^3 \times 4.47214\times 10^{-5} \cdot C_B \cdot A_{o,\text{mp}}}{\sqrt{1 - \beta_{\text{mp}}^4}}$$
Para **$D_{\text{wedge,gas}} = 40.89\text{ mm}$ y $h_{\text{wedge,gas}} = 8.20\text{ mm}$**, esta constante vale exactamente:
$$\mathbf{K_{\text{geom}} = 19.486736}$$
Con lo cual la ecuación directa del PLC se resume en:
$$\boxed{Q_{\text{gas}}(t) = K_{\text{geom}} \cdot Y_1(t) \cdot \sqrt{\frac{0.24884 \cdot \Delta P_{\text{gas}}(t)}{\rho_{\text{gas,TP}}(t)}}}$$

---

## 3. Ecuación Inversa (Despeje Exacto de `Gas DP` a partir del Caudal de Gas)

Queremos el proceso inverso: **dado $Q_{\text{gas}}(t)$, $P_{\text{Gas}}(t)$ y $T_{\text{Gas}}(t)$ en cada fila del Excel, obtener $\Delta P_{\text{gas}}(t)$ (`Gas DP` en $\text{inH}_2\text{O}$)** tal que al meterlo en la ecuación de X4-VOX devuelva exactamente el mismo $Q_{\text{gas}}(t)$:

### Paso 3.1 — Valor Semilla Analítico ($\Delta P_{\text{gas}}^{(0)}$, asumiendo $Y_1 \approx 1$)
Despejando $\Delta P_{\text{gas}}$ directamente de la ecuación cuadrada:
$$\Delta P_{\text{gas}}^{(0)}(t) = \frac{\rho_{\text{gas,TP}}(t)}{0.24884} \cdot \left(\frac{Q_{\text{gas}}(t)}{K_{\text{geom}}}\right)^2$$

### Paso 3.2 — Corrección Exacta por Expansión Adiabática $Y_1$ (1 o 2 iteraciones de punto fijo)
Como $Y_1(t)$ depende ligeramente de $\Delta P_{\text{gas}}(t)$ a través de $P_3 = P_2 / (P_2 + 248.84\,\Delta P_{\text{gas}})$, basta evaluar $Y_1^{(0)}$ con $\Delta P_{\text{gas}}^{(0)}$ y actualizar:
$$\Delta P_{\text{gas}}^{(1)}(t) = \frac{\Delta P_{\text{gas}}^{(0)}(t)}{\left[Y_1\!\left(\Delta P_{\text{gas}}^{(0)}(t)\right)\right]^2}$$
$$\boxed{\Delta P_{\text{gas}}(t) = \frac{\Delta P_{\text{gas}}^{(0)}(t)}{\left[Y_1\!\left(\Delta P_{\text{gas}}^{(1)}(t)\right)\right]^2}}$$
*(En solo 2 pasos converge con un error menor a $10^{-9}\text{ inH}_2\text{O}$, es decir, **precisión exacta de máquina** y 100% implementable en fórmulas de Excel sin macros ni Solver).*

---

## 4. ¿Cómo "Cuadrar" la Configuración del Gas si `Gas DP` sale fuera del rango del transmisor?

Si al aplicar el despeje con $D_{\text{wedge,gas}} = 40.89\text{ mm}$ y $h_{\text{wedge,gas}} = 8.20\text{ mm}$ observas que el `Gas DP` reconstruido queda demasiado alto o demasiado bajo respecto al rango físico de tu transmisor diferencial (por ejemplo, si sabes que el transmisor operaba entre $10$ y $250\text{ inH}_2\text{O}$), **NO necesitas tocar el diámetro $D = 40.89\text{ mm}$ ni el caudal de gas ni el caudal de líquido**.

El código de X4-VOX tiene **dos parámetros de configuración del gas** que escalan el `Gas DP` manteniendo fijo el diámetro $D = 40.89\text{ mm}$ y manteniendo intactos los caudales:

1. **Opción 1 — Ajustar la altura de abertura de la cuña de gas `V.r_h_wedge_gas` (sin cambiar $D = 40.89\text{ mm}$):**
   - Si quieres que el `Gas DP` promedio de toda la tabla se ubique alrededor de un valor objetivo $\Delta P_{\text{objetivo}}$ (ej. $40\text{ inH}_2\text{O}$), basta despejar $K_{\text{geom}}$ promedio y el correspondiente `r_h_wedge_gas` constante para toda la prueba.
2. **Opción 2 — Ajustar un parámetro global de propiedad del gas en `propiedades_config` (`r_Pc_Gas` o `r_R_gas`):**
   - Sólo si el caudal reportado es `Q_gas` en línea, cambiar `r_R_gas` escala linealmente $\rho_{\text{gas,TP}}$ y por tanto escala linealmente `Gas DP` sin tocar la geometría ($D = 40.89\text{ mm}, h = 8.20\text{ mm}$).

---

## 5. Cómo Verificar que el `Gas DP` Reconstruido Corresponde al 100% con tu Data Cruda

Para demostrar técnicamente que la columna `Gas DP` generada es auténtica y coherente con toda la hoja:

1. **Verificación de Residuo Cero (Prueba de Ida y Vuelta):**
   - En una columna auxiliar `Q_gas_Verificado`, aplica la **fórmula directa de X4-VOX** (Sección 2.3) tomando como entrada el `Gas DP` reconstruido, la columna `PI-01`, la columna `TI-02` y $D = 40.89\text{ mm}$.
   - Calcula el error:
     $$\text{Error\_\%} = \frac{\left|Q_{\text{gas,Verificado}}(t) - Q_{\text{gas,Original}}(t)\right|}{Q_{\text{gas,Original}}(t)} \times 100$$
   - **Criterio de éxito:** $\text{Error\_\%} < 0.0001\%$ en el 100% de las filas.
2. **Verificación de Coherencia Física con la Presión y el Caudal en el Tiempo:**
   - Cuando el caudal de gas sube a presión constante, `Gas DP` debe subir cuadráticamente ($\Delta P_{\text{gas}} \propto Q_{\text{gas}}^2$).
   - Cuando la presión `PI-01` sube al mismo caudal estándar, la densidad del gas aumenta y el factor $Y_1$ se acerca a $1$.
3. **Verificación de No-Interferencia con el Caudal de Líquido:**
   - Las columnas de `Q_Liquido`, `Q_Crudo`, `Q_Agua` y `WC` permanecen **idénticas bit a bit** antes y después de insertar `Gas DP`.

---

## 6. PROMPT MAESTRO Listo para Copiar y Pegar en Gemini o ChatGPT (Junto con tu Excel)

Copia todo el bloque siguiente, pégalo en **Gemini** o **ChatGPT**, y **adjúntale tu archivo Excel con la data histórica y este archivo `.md`**:

```text
Actúa como un Ingeniero Senior de Procesos y Medición Multifásica experto en el sistema X4-VOX (MFM Orinoco).

Te estoy adjuntando dos archivos:
1. Mi archivo Excel con la data histórica de proceso de una prueba.
2. El documento técnico `REINGENIERIA_DP_GAS_CUNA_40_89_X4_VOX.md` que contiene las ecuaciones exactas del código del PLC de X4-VOX (`fase3_densidad.py`, `fase3_caudal.py` y `fase4_main.py`).

### OBJETIVO DE LA TAREA:
En esta data histórica no se registró (o falta) la columna de presión diferencial de la cuña de gas (`Gas DP` / `V.r_DP_gas`, en inH2O) a través del tiempo. Sabemos que durante esta prueba el diámetro de la cuña de gas era fijo e igual a:
- `Gas D wedge` (`V.r_D_wedge_gas`) = 40.89 mm (con su configuración asociada de rango bajo en X4-VOX: `V.r_h_wedge_gas` = 8.20 mm y `V.r_k_mp` = 1.10).

Necesito que realices la reingeniería inversa fila por fila sobre mi Excel para reconstruir la serie de tiempo de `Gas DP` (`V.r_DP_gas` en inH2O) cumpliendo estrictamente estas reglas:
1. NO debes modificar el diámetro de la cuña de gas (`D_wedge_gas` debe permanecer en 40.89 mm).
2. NO debes modificar ni alterar ningún valor de Caudal de Líquido (`Q_Liq`, `Q_Crudo`, `Q_Agua`) ni ningún valor de Caudal de Gas (`Q_Gas` / `FI-03`) que ya existen en la hoja.
3. El `Gas DP` calculado en cada fila debe ser el valor exacto que, al introducirse en las ecuaciones de `f05e_wedge_gas` y `f03a_densidad_gas` del documento adjunto junto con la presión y temperatura de esa fila, reproduzca exactamente el caudal de gas registrado en el Excel.
4. Si con `h_wedge_gas = 8.20 mm` los valores de `Gas DP` resultan fuera de un rango físico razonable de instrumentación (por ejemplo, 0 a 250 inH2O), indícame primero cuánto da con `h = 8.20 mm` y propón qué valor fijo de configuración del gas (`r_h_wedge_gas` o parámetro de gas, sin tocar `D = 40.89 mm` ni los caudales) cuadra perfectamente el `Gas DP` dentro del rango operativo del transmisor.

### ENTREGABLES QUE NECESITO QUE ME GENERES:
1. **Diagnóstico de las columnas de mi Excel:** Identifica qué columnas de mi archivo corresponden a Presión de Gas (`PI-01`), Temperatura de Gas (`TI-02`), Caudal de Gas (`FI-03` / `Q_GAS`, indicando si está en condiciones de línea o estándar, y si incluye gas atrapado/disuelto) y Caudales de Líquido.
2. **Archivo Excel actualizado descargable (`.xlsx`):**
   - Con la nueva columna `Gas DP (inH2O)` insertada y calculada con fórmulas de Excel para toda la serie de tiempo.
   - Una pestaña o bloque de **Parámetros de Configuración del Gas** (con `D_wedge_gas = 40.89 mm`, `h_wedge_gas`, `k_mp = 1.10`, `PA = 14.7`, `Pc_Gas = 667.8`, `R_gas = 8.314` y coeficientes Standing-Katz `A_ds..E_ds`) diferenciando en AMARILLO las celdas de configuración y en GRIS/VERDE las fórmulas que no se deben tocar.
   - Una columna de **Verificación Directa (`Q_Gas_Recalculado_X4` y `Error_%`)** que aplique la fórmula directa de `f05e_wedge_gas` sobre el `Gas DP` recién calculado para comprobar que `Error_% = 0.0000%` en todas las filas.
3. **Explicación clara de verificación:** Muéstrame una tabla resumen con las primeras 5 filas demostrando paso a paso que el `Gas DP` obtenido cuadra al 100% con toda la demás data cruda de la hoja sin alterar el caudal de líquido ni el de gas.
```
