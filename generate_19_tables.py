import re

with open('esquema_tablas_vacias.sql', 'r', encoding='utf-8') as f:
    content = f.read()

# Remove the duplicate pvt_balance_config. The regex will find all CREATE TABLEs.
# We will just split by CREATE TABLE and reconstruct.
tables = []
matches = re.finditer(r'CREATE TABLE IF NOT EXISTS (.*?);', content, re.IGNORECASE | re.DOTALL)
seen = set()

for m in matches:
    full_match = m.group(0)
    table_name_match = re.search(r'CREATE TABLE IF NOT EXISTS\s+([a-zA-Z0-9_]+)', full_match, re.IGNORECASE)
    if table_name_match:
        tname = table_name_match.group(1).lower()
        if tname not in seen:
            seen.add(tname)
            tables.append(full_match)

# Add the 3 inferred tables
tables.append("""CREATE TABLE IF NOT EXISTS daq_ao_config (
    channel_addr INT PRIMARY KEY,
    v_name VARCHAR(64) NOT NULL,
    description VARCHAR(120),
    scale_min FLOAT DEFAULT 4000.0,
    scale_max FLOAT DEFAULT 20000.0,
    enabled BOOLEAN DEFAULT TRUE,
    modbus_addr INT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);""")

tables.append("""CREATE TABLE IF NOT EXISTS historico_alarmas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    instrumento VARCHAR(20),
    descripcion VARCHAR(120),
    unidad VARCHAR(20),
    valor FLOAT,
    nivel VARCHAR(20),
    sp_activo FLOAT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);""")

tables.append("""CREATE TABLE IF NOT EXISTS propiedades_config (
    parametro VARCHAR(64) PRIMARY KEY,
    valor FLOAT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);""")

with open('19_tablas_vacias.sql', 'w', encoding='utf-8') as f:
    f.write("-- ============================================================\n")
    f.write("-- Archivo consolidado con las 19 tablas vacias del proyecto.\n")
    f.write("-- Listo para importar en phpMyAdmin (sin INSERTs de datos).\n")
    f.write("-- ============================================================\n\n")
    f.write("\n\n".join(tables))

print(f"Written {len(tables)} tables to 19_tablas_vacias.sql")
