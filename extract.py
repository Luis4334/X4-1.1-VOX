import re
import os

tables_sql = []

files = [
    ('db_setup.sql', 'sql'), 
    ('app.py', 'py'), 
    ('add_daq_config_table.sql', 'sql'), 
    ('add_daq_connection_config.sql', 'sql'), 
    ('add_instrument_selection_config.sql', 'sql')
]

for fname, ftype in files:
    with open(fname, 'r', encoding='utf-8') as f:
        content = f.read()
        
        if ftype == 'sql':
            matches = re.finditer(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?\`?([a-zA-Z0-9_]+)\`?\s*\((.*?)\)(?:\s*ENGINE=[a-zA-Z0-9_= ]+.*?)?;', content, re.IGNORECASE | re.DOTALL)
            for m in matches:
                name = m.group(1)
                if not any(f'CREATE TABLE IF NOT EXISTS {name}' in t for t in tables_sql):
                    tables_sql.append(f'CREATE TABLE IF NOT EXISTS {name} (\n{m.group(2)}\n);')
        else:
            matches = re.finditer(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?\`?([a-zA-Z0-9_]+)\`?\s*\((.*?)\)[\"\']', content, re.IGNORECASE | re.DOTALL)
            for m in matches:
                name = m.group(1)
                if not any(f'CREATE TABLE IF NOT EXISTS {name}' in t for t in tables_sql):
                    tables_sql.append(f'CREATE TABLE IF NOT EXISTS {name} (\n{m.group(2)}\n);')

with open('esquema_tablas_vacias.sql', 'w', encoding='utf-8') as f:
    f.write('-- Archivo con las tablas encontradas en el codigo fuente (completamente vacias)\\n\\n')
    f.write('\n\n'.join(tables_sql))
print(f'Done, {len(tables_sql)} tables written.')
