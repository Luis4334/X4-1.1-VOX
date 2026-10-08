import sys
sys.path.insert(0, 'c:/xampp/htdocs/X4-1.1-VOXAVANZADO2582026/X4-1.1-VOX3062026 - copia/X4-1.1-VOX-main/python_migration')

from global_vars import V
from fase3_densidad import p03_densidad
from fase3_caudal import p04_caudal

# 1. Inputs del Snapshot JSON (actualizado con imagenes)
V.r_PDT_02 = 20.13        # PDI-02 Wedge inH2O (Imagen 1)
V.r_P_Oil = 131.36        # PI-01 PSIG
V.r_T_Oil_C = 38.86       # TI-01 °C
V.r_WC = 0.53             # A WC-01 %
V.r_v_oil_medida = 162.82 # M VI-01 CP
V.r_GVoidF = 8.51         # A %GAS-01 %

# Calibracion PVT y Referencias (Imagenes 2, 3 y 4)
V.r_T_Yac_F = 273.92
V.r_API_1 = 15.2          # API Mezcla
V.r_API_formacion_BM = 9.4
V.r_API_dil_BM = 30.0
V.r_caudal_dil_BM = 538.3125 # (Imagen 3)

# Forzar densidades de referencia (Imagen 4)
V.r_S_Oil_ref = 0.96      # Densidad Ref. De Crudo
V.r_S_Dil_ref = 0.88      # Densidad Ref. Diluente
V.r_SG_Gas = 0.78         # Gravedad Especifica Gas
V.r_API_2 = 15.2 # Asumo que es el mismo si no se provee API_2 para PVT crudo
V.r_D_Wedge = 77.927
V.r_m = 0.3 # relacion_HD
V.r_K_wedge = 0.8

V.r_T_Yac_C = (273.92 - 32) * 5.0 / 9.0

# Initializations missing in single-pass
V.r_S_Oil_ref = 141.5 / (131.5 + V.r_API_1)
V.r_d_W_ref = 0.9990121 # Densidad del agua a condiciones estandar
V.r_t1 = 37.77 # Constantes Walther ASTM tipicas
V.r_t2 = 98.89
V.r_v1 = 1000.0
V.r_v2 = 10.0
# Let's set T_Yac_F and T_Yac_C explicitly
V.r_T_Yac_F = 273.92
V.r_T_Yac_C = (273.92 - 32) * 5.0 / 9.0

# 2. Configuración para que corran los bloques
V.b_BIT_PROTECTION = True
V.i_systim_r1_ss = 1
V.i_systim_r1_ss_ant = 0
V.b_P03_ejec_prog = True
V.b_P03_ejec_prog_ant = False
V.b_P04_ejec_prog = True
V.b_P04_ejec_prog_ant = False

# Mapeo de P_Oil a P_Gas si aplica, pero f03a usa r_P_Gas. Asumiré r_P_Gas = r_P_Oil para la prueba
V.r_P_Gas = 131.36
V.r_PA = 14.7 # Default Atmospheric Pressure

V.r_DP_W = V.r_PDT_02 # Simular fase4_main.py
V.b_Wedge = True
V.b_Laminar = False
V.b_condicion_wedge = True
V.b_Prueba_en_Progreso = True
V.ad_TIEMPO_prueba[7] = 1 # 1 segundo

# 3. Ejecutar densidad (dos veces para estabilizar r_d_m_PT)
p03_densidad()
p03_densidad()
print(f"DEBUG: r_miu_Oil despues de p03_densidad = {V.r_miu_Oil}")

# 4. Ejecutar caudal
p04_caudal()

# 5. Imprimir resultados y variables intermedias
print("=== RESULTADOS FASE 3 ===")
print(f"r_Qb_Liquido_Estimado = {V.r_Qb_Liquido_Estimado:.2f}")
print(f"r_Q_Liquido = {V.r_Q_Liquido:.2f}")
print(f"r_Q_Crudo = {V.r_Q_Crudo:.2f}")
print(f"r_Q_W_sc_Estimado = {V.r_Q_W_sc_Estimado:.2f}")

print("\n=== VALORES DIRECTOS DEL WEDGE (Bypass Limitadores) ===")
print(f"r_Qb_Liquido_W (BBLD) = {V.r_Qb_Liquido_W:.2f}")
print(f"r_Q_Crudo_W (BBLD) = {V.r_Q_Crudo_W:.2f}")
print(f"r_Q_W_W (Agua BBLD) = {V.r_Q_W_W:.2f}")
print(f"r_Q_W_sc_W (Agua estandar) = {V.r_Q_W_sc_W:.2f}")
print(f"r_Qb_Liquido_sc_W = {V.r_Qb_Liquido_sc_W:.2f}")
print(f"r_Q_Crudo_sc_W = {V.r_Q_Crudo_sc_W:.2f}")

print("\n=== INTERMEDIOS ===")
print(f"r_d_m_PT (Densidad Operativa) = {V.r_d_m_PT:.4f}")
print(f"r_d_Oil_PT (Densidad Crudo PT) = {V.r_d_Oil_PT:.4f}")
print(f"r_miu_Oil (Viscosidad Dinámica) = {V.r_miu_Oil:.4f}")
print(f"r_RE_W (Reynolds Wedge) = {V.r_RE_W:.4f}")
print(f"r_Cd_Beta (Coef Descarga) = {V.r_Cd_Beta:.4f}")
print(f"r_Beta_cd = {V.r_Beta_cd:.4f}")
print(f"r_Q_Mezcla_W (m3/s) = {V.r_Q_Mezcla_W:.6f}")
print(f"r_Ao_cd (Area) = {V.r_Ao_cd:.4f}")
print(f"r_Ee_PT_Oil (Factor Compresibilidad / Expansion) = {V.r_Ee_PT_Oil:.4f}")
print(f"r_z (Altura cuña m*D) = {V.r_z:.4f}")
print(f"r_D_Wedge = {V.r_D_Wedge:.4f} (El código espera mm y lo pasa a pulgadas? V.r_D_Wedge1 = V.r_D_Wedge / 25.4)")
