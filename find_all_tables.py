import os
import re

tables = set()
# Words that might appear after FROM, INTO, UPDATE but aren't tables
stopwords = {'the', 'a', 'an', 'this', 'that', 'where', 'set', 'table', 'import'}

for root, dirs, files in os.walk('.'):
    for f in files:
        if f.endswith('.py') or f.endswith('.php') or f.endswith('.js') or f.endswith('.sql'):
            with open(os.path.join(root, f), 'r', encoding='utf-8', errors='ignore') as file:
                text = file.read()
                # Find occurrences of FROM, INTO, UPDATE followed by a table name
                matches = re.finditer(r'\b(?:FROM|INTO|UPDATE|JOIN)\s+\`?([a-zA-Z0-9_]+)\`?\b', text, re.IGNORECASE)
                for m in matches:
                    t = m.group(1).lower()
                    if t not in stopwords:
                        tables.add(t)

print("Tables found:")
for t in sorted(tables):
    print(t)
