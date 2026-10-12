"""Descarga las fuentes de Google Fonts a static/fonts para uso 100% offline."""
import os, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, "static", "fonts")
os.makedirs(FONTS, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36"}
URL = ("https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800"
       "&family=Roboto+Mono:wght@400;500&display=swap")

css = urllib.request.urlopen(urllib.request.Request(URL, headers=UA)).read().decode("utf-8")
n = 0
def repl(m):
    global n
    n += 1
    name = f"font{n}.woff2"
    data = urllib.request.urlopen(urllib.request.Request(m.group(1), headers=UA)).read()
    open(os.path.join(FONTS, name), "wb").write(data)
    return f"url(/static/fonts/{name})"

css = re.sub(r"url\((https://[^)]+)\)", repl, css)
open(os.path.join(ROOT, "static", "css", "fonts.css"), "w", encoding="utf-8").write(css)
print("fuentes descargadas:", n)
