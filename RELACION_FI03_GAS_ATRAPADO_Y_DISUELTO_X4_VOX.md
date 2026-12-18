# Aclaración Técnica del Código Fuente de X4-VOX: `FI-03` (`Q_GAS`), Gas Atrapado (`r_Q_gat`) y Gas Disuelto (`r_Qgsol`)

> **Propósito de este documento:** Este archivo responde con el **código fuente exacto de X4-VOX (`app.py` y `python_migration/fase3_caudal.py`)** a tres preguntas fundamentales para la reingeniería de datos en Excel:
> 1. ¿Qué valor guardan exactamente las columnas **`FI-03`** y **`Q_GAS`** en la base de datos histórica y en el Excel exportado?
> 2. ¿Cómo y dónde calcula el equipo el **Gas Atrapado (`r_Q_gat` / `r_Q_gat_sc`)** y el **Gas Disuelto en solución (`r_Qgsol`)**?
> 3. ¿Influye el Gas Atrapado en el Gas Disuelto, o en el despeje de **`Gas DP` (`V.r_DP_gas`)**?

---

## 1. ¿Qué Guardan Exactamente `FI-03` y `Q_GAS` en la Serie de Tiempo del Excel?

En el archivo **`app.py`** del sistema X4-VOX (en la construcción de `process_data` dentro de `websocket_updater()` y en la función `_persist_lecturas()`), la escritura de cada fila de la tabla `lecturas_proceso` (y que luego se exporta a la hoja **Lecturas Históricas** del Excel, junto con las variables adicionales marcadas en `Config de Reporte` / `report_config.json`) utiliza el siguiente mapeo literal:

```python
# app.py — Construcción de process_data en websocket_updater():
"r_Q_gas_STD":      round(V.r_Q_gas_STD, 3),                        # Caudal de gas libre estándar
"r_Q_gas":          round(V.r_Q_gas, 3),                            # Caudal de gas libre en línea (Cuña / Vortex)
"r_Transmisor_Gas": round(getattr(V, "r_Transmisor_Gas", 0.0), 2),  # DP Wedge Gas (inH2O)
"Q_Gas":            round(V.r_Q_gas_STD, 3),                        # Q.Gas (mapeado a r_Q_gas_STD)

# app.py — Mapeo en _persist_lecturas(data) que guarda en la BD SQLite3:
mapping = {
    "FI-03":   "r_Q_gas_STD",
    "PI-01":   "r_P_Gas",
    "TI-01":   "r_T_Oil_C",
    "LI-01":   "r_LIT_001",
    "PDI-01":  "PDI_01",
    "PDI-03":  "PDI_03",
    "PDI-02":  "r_PDT_02",
    "TI-02":   "r_T_Gas",
    "GAS-01":  "r_GVoidF",
    "VI-01":   "r_v_oil_medida",
    "WC":      "r_WC",
    "NIV-AUX": "r_nivel_aux",
    "PDI-04":  "r_Transmisor_Gas",
    "PI-02":   "r_P_Oil",
    "Q_LIQ":   "Q_Liq",
    "Q_CRUDO": "Q_Crudo",
    "Q_NETO":  "Q_Neto",
    "Q_DIL":   "Q_Dil",
    "Q_AGUA":  "Q_Agua",
    "Q_GAS":   "Q_Gas"
}
```

### Conclusión Directa para la IA:
1. En la serie de tiempo del Excel, **tanto `FI-03` como `Q_GAS` contienen exactamente `V.r_Q_gas_STD` (el Caudal de Gas Libre Estándar medido exclusivamente por la Cuña de Gas o Vortex)**.
2. **`FI-03` y `Q_GAS` NO tienen sumado el gas atrapado (`r_Q_gat_sc`) ni el gas disuelto (`r_Qgsol`).**
3. Por lo tanto, para despejar **`Gas DP` (`V.r_DP_gas` / `PDI-04`)** a partir de la serie `FI-03` (o `Q_GAS`):
   $$V.\text{r\_Q\_gas}(t) = \frac{\text{FI-03}(t)}{V.\text{r\_Ee\_PT}(t)}$$
   **No hay que restar gas atrapado ni gas disuelto a `FI-03`**, porque `FI-03` ya es el gas libre puro de la Cuña de Gas.

---

## 2. ¿Dónde y Cómo Calcula el Código el Gas Atrapado (`r_Q_gat`) y el Gas Disuelto (`r_Qgsol`)?

El cálculo está en **`python_migration/fase3_caudal.py`** en dos subrutinas paralelas:
- **`f04b_caudal_laminar()`** (líneas 79–115, cuando el medidor de líquido activo es Laminar).
- **`f04c_caudal_wedge()`** (líneas 171–213, cuando el medidor de líquido activo es Cuña/Wedge).
- Y luego los selectores **`f04e_selector_linea()`** (líneas 281–290) y **`f04f_selector_sc()`** (líneas 309–323) eligen la rama activa según `V.b_Wedge`.

### 2.1. Código Fuente Literal — Rama Medidor Laminar (`f04b_caudal_laminar`, líneas 79–115)
```python
# Rung 4: caudal líquido en m³/s (descuenta la fracción de gas libre GVF de la mezcla)
V.r_Q_Liquido_L = (1.0 - V.r_GVoidF / 100.0) * V.r_Q_Mezcla_L

# Rung 5: bbl/día líquido en línea laminar
V.r_Qb_Liquido_L = V.r_Q_Liquido_L * 3600.0 * 151.0

# Rung 7: caudal crudo en línea laminar (bbl/día)
V.r_Q_Crudo_L = (1.0 - V.r_WC / 100.0) * V.r_Q_Liquido_L * 3600.0 * 151.0

# Rung 8: caudal crudo a condiciones estándar (bbl std/día)
if V.r_Bo != 0.0:
    V.r_Q_Crudo_sc_L = V.r_Coil * (1.0 / V.r_Bo) * V.r_Q_Crudo_L

# Rung 15: GAS ATRAPADO en línea laminar (PCND = ft³/día a P,T)
V.r_Q_gat_L = (V.r_GVoidF / 100.0 * V.r_Q_Mezcla_L * 35.31467 * 3600.0 * 24.0)

# Rung 17: GAS ATRAPADO a condiciones estándar laminar (PCND std)
V.r_Q_gat_sc_L = V.r_Ee_PT_Oil * V.r_Q_gat_L

# Rung 18: Caudal de gas total en línea laminar (MMPCD)
V.r_Q_gas_T_L = V.r_Q_gas + (V.r_Q_gat_sc_L / 1000.0)

# Rung 19: GAS DISUELTO (en solución) laminar (PCND std)
V.r_Qgsol_L = V.r_Rso_PT * V.r_Q_Crudo_sc_L

# Rung 20: Caudal de gas total a condiciones estándar laminar (MMPCD std)
V.r_Q_gas_T_sc_L = V.r_Q_gas_STD + ((V.r_Q_gat_sc_L + V.r_Qgsol_L) / 1000.0)
```

### 2.2. Código Fuente Literal — Rama Medidor Cuña / Wedge de Líquido (`f04c_caudal_wedge`, líneas 171–213)
```python
# Rung 8-9: caudal líquido en m³/s y en BPD (descuenta el GVF de la mezcla)
V.r_Q_Liquido_W  = (1.0 - V.r_GVoidF / 100.0) * V.r_Q_Mezcla_W
V.r_Qb_Liquido_W = V.r_Q_Liquido_W * 3600.0 * 151.0

# Rung 11: caudal crudo en línea wedge (bbl/día)
V.r_Q_Crudo_W = (1.0 - V.r_WC / 100.0) * V.r_Q_Liquido_W * 3600.0 * 151.0

# Rung 12: caudal crudo a condiciones estándar wedge (bbl std/día)
if V.r_Bo != 0.0:
    V.r_Q_Crudo_sc_W = V.r_Coil * (1.0 / V.r_Bo) * V.r_Q_Crudo_W

# Rung 20: GAS ATRAPADO en línea wedge (PCND = ft³/día a P,T)
if V.r_Q_Mezcla_W != 0.0:
    V.r_Q_gat_W = (V.r_GVoidF / 100.0 * V.r_Q_Mezcla_W * 35.31467 * 3600.0 * 24.0)

# Rung 22: GAS ATRAPADO a condiciones estándar wedge (PCND std)
V.r_Q_gat_sc_W = V.r_Ee_PT * V.r_Q_gat_W

# Rung 23: Caudal de gas total en línea wedge (MMPCD)
V.r_Q_gas_T_W = V.r_Q_gas + (V.r_Q_gat_sc_W / 1000.0)

# Rung 24: GAS DISUELTO (en solución) wedge (PCND std)
V.r_Qgsol_W = V.r_Rso_PT * V.r_Q_Crudo_sc_W

# Rung 25: Caudal de gas total a condiciones estándar wedge (MMPCD std)
V.r_Q_gas_T_sc_W = V.r_Q_gas_STD + ((V.r_Q_gat_sc_W + V.r_Qgsol_W) / 1000.0)
```

> **Nota útil de conversión:** Como $Q_{\text{Liquido}}\;(\text{m}^3/\text{s}) = \left(1 - \frac{\text{GVF}}{100}\right) Q_{\text{Mezcla}}$ y $Q_{b,\text{Liquido}}\;(\text{BPD}) = Q_{\text{Liquido}} \times 543\,600$, puedes calcular **`r_Q_gat` directamente a partir del Caudal de Líquido en Línea `Q_LIQ` (`r_Q_Liquido` en BPD) y de `GAS-01` (`GVF` en %)** sin siquiera necesitar $Q_{\text{Mezcla}}$:
> $$Q_{\text{Mezcla}}\;(\text{m}^3/\text{s}) = \frac{Q_{b,\text{Liquido}}\;(\text{BPD})}{543\,600 \times \left(1 - \frac{\text{GVF}}{100}\right)}$$
> $$\boxed{\texttt{r\_Q\_gat}\;(\text{PCND}) = \left(\frac{\text{GVF}}{100 - \text{GVF}}\right) \times Q_{b,\text{Liquido}}\;(\text{BPD}) \times \frac{35.31467 \times 86\,400}{543\,600} = 5.613158 \times \left(\frac{\text{GVF}}{100 - \text{GVF}}\right) \times Q_{b,\text{Liquido}}\;(\text{BPD})}$$

---

## 3. ¿El Gas Atrapado (`r_Q_gat`) Influye en el Gas Disuelto (`r_Qgsol`)?

Analizando las ecuaciones anteriores del código:

1. **Matemáticamente, `r_Q_gat` NO entra en la ecuación de `r_Qgsol`:**
   - **Gas Atrapado (`r_Q_gat`):** es el gas libre arrastrado como burbujas dentro de la corriente líquida, determinado por la fracción de vacío **`GAS-01` (`V.r_GVoidF`)**:
     $$\texttt{r\_Q\_gat} = \frac{\texttt{V.r\_GVoidF}}{100.0} \times Q_{\text{Mezcla}} \times 35.31467 \times 86\,400$$
   - **Gas Disuelto (`r_Qgsol`):** es el gas en solución molecular dentro del crudo que se libera al pasar de las condiciones del separador a condiciones estándar, determinado por la relación de solubilidad **$R_{so}$ (`V.r_Rso_PT`)** y el **Caudal de Crudo Estándar (`V.r_Q_Crudo_sc`)**:
     $$\texttt{r\_Qgsol} = \texttt{V.r\_Rso\_PT} \times \texttt{V.r\_Q\_Crudo\_sc}$$

2. **¿Cuál es su única relación física indirecta?**
   - Ambos parten del caudal total de mezcla $Q_{\text{Mezcla}}$ que atraviesa el medidor de líquido, el cual se reparte complementariamente según `GVF`:
     - El porcentaje **`GVF %`** de $Q_{\text{Mezcla}}$ es **Gas Atrapado (`r_Q_gat`)**.
     - El porcentaje **`(100 - GVF) %`** de $Q_{\text{Mezcla}}$ es **Líquido (`r_Q_Liquido`)**, del cual la fracción `(1 - WC/100)` es **Crudo (`r_Q_Crudo`)** $\rightarrow$ **`r_Q_Crudo_sc`**, que multiplicado por $R_{so}$ produce el **Gas Disuelto (`r_Qgsol`)**.
   - Por lo tanto: **si en tu hoja de Excel ya tienes fijos el Caudal de Líquido / Crudo (`Q_LIQ`, `Q_CRUDO`) y el `GVF` (`GAS-01`), tanto el Gas Atrapado como el Gas Disuelto quedan 100% determinados y ninguno altera al otro.**

3. **¿Dónde se suman los 3 gases en el sistema?**
   - Se suman únicamente en la variable de **Gas Total del Pozo (`V.r_Q_gas_T_sc`)**, que durante una prueba de pozo (`f04g_volumen`, líneas 401–438 de `fase3_caudal.py`) se integra en el tiempo para reportar el volumen acumulado de gas total (`Vol_Gas_Total_sc`) y la tasa estimada de gas total de la prueba (`Est_Q_Gas` / `r_Q_gas_sc_Estimado`):
     $$\underbrace{\texttt{V.r\_Q\_gas\_T\_sc}}_{\text{Gas Total del Pozo (MMPCD std)}} = \underbrace{\texttt{V.r\_Q\_gas\_STD}}_{\text{FI-03 / Q\_GAS (Cuña de Gas)}} + \frac{\overbrace{\texttt{V.r\_Q\_gat\_sc}}^{\text{Gas Atrapado Estándar}} + \overbrace{\texttt{V.r\_Qgsol}}^{\text{Gas Disuelto en Crudo}}}{1000.0}$$

---

## 4. Resumen Operativo para Suministrar a la IA (Gemini / ChatGPT)

- **Si la columna de gas en el Excel es `FI-03` o `Q_GAS` (de la tabla `lecturas_proceso`):**
  - Corresponde directamente a **`V.r_Q_gas_STD` (Gas Libre Estándar de la Cuña de Gas)**.
  - Para obtener `V.r_Q_gas` en línea y de ahí despejar `Gas DP` (`V.r_DP_gas`), **basta dividir `FI-03` entre `V.r_Ee_PT`**. No se debe restar ni `r_Q_gat_sc` ni `r_Qgsol`.
- **Si además la hoja requiere mostrar o verificar las columnas de Gas Atrapado (`r_Q_gat_sc`), Gas Disuelto (`r_Qgsol`) y Gas Total (`r_Q_gas_T_sc`):**
  - Se calculan directamente con las ecuaciones de la **Sección 2** de este documento a partir de `Q_LIQ`, `Q_CRUDO`, `WC`, `GAS-01` (`GVF`) y `r_Rso_PT`, sin interferir en absoluto con el `Gas DP` de la Cuña de Gas.
