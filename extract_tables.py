import os
import re

def extract_tables():
    out = []
    # Find all SQL files
    files_to_check = []
    for root, dirs, files in os.walk('.'):
        for f in files:
            if f.endswith('.sql') or f.endswith('.py'):
                files_to_check.append(os.path.join(root, f))
    
    for f in files_to_check:
        try:
            with open(f, 'r', encoding='utf-8', errors='ignore') as file:
                content = file.read()
                # Find CREATE TABLE statements
                # This matches CREATE TABLE [IF NOT EXISTS] table_name ( ... )
                matches = re.finditer(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?\`?([a-zA-Z0-9_]+)\`?\s*\((.*?)\)(?:\s*ENGINE=[a-zA-Z0-9_]+.*?)?;', content, re.IGNORECASE | re.DOTALL)
                for m in matches:
                    table_name = m.group(1)
                    table_body = m.group(2)
                    sql = f"CREATE TABLE IF NOT EXISTS {table_name} ({table_body});"
                    out.append(sql)
                
                # Special cases where the query doesn't end with semicolon in python
                if f.endswith('.py'):
                    matches_py = re.finditer(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?\`?([a-zA-Z0-9_]+)\`?\s*\((.*?)\)[\"\']', content, re.IGNORECASE | re.DOTALL)
                    for m in matches_py:
                        table_name = m.group(1)
                        table_body = m.group(2)
                        # Avoid duplicates
                        if not any(table_name in x for x in out):
                            sql = f"CREATE TABLE IF NOT EXISTS {table_name} ({table_body});"
                            out.append(sql)
        except Exception as e:
            print(f"Error reading {f}: {e}")
            
    with open('all_tables_empty.sql', 'w', encoding='utf-8') as out_file:
        out_file.write("-- Archivo autogenerado con las tablas vacías\n")
        out_file.write("\n\n".join(out))
    
    print(f"Found {len(out)} tables.")

extract_tables()
