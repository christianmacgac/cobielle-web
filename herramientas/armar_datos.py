"""Arma datos/productos.json a partir del catálogo PDF y del recorte de fotos.
Uso (desde la carpeta del proyecto):
  python3 herramientas/extraer_fotos.py catalogo/catalogo.pdf .
  python3 herramientas/armar_datos.py catalogo/catalogo.pdf
No inventa nada: código, categoría y medidas salen del PDF; el precio sale de la
tabla de precios por categoría (js/manifest.js)."""
import pymupdf, re, sys, json, statistics, collections, os
from PIL import Image

PDF = sys.argv[1] if len(sys.argv) > 1 else "catalogo/catalogo.pdf"
CODE = re.compile(r'^([A-Z]-?)(\d+)([A-Za-z]?)$')
PREFIJO = {"A": "brazaletes", "B": "separadores", "C": "colgantes", "Y-": "mini", "J": "letras",
           "F": "spacers", "G": "eslabones", "K": "aretes", "R": "anillos", "N": "collares",
           "D": "cadenas", "E": "clips"}
PRECIO = {"brazaletes": 999, "separadores": 399, "colgantes": 399, "mini": 399, "letras": 399,
          "spacers": 399, "eslabones": 399, "aretes": 499, "anillos": 599, "collares": 699,
          "cadenas": 499, "clips": 499}
UNO = {"brazaletes": "Brazalete", "separadores": "Charm separador", "colgantes": "Charm colgante",
       "mini": "Mini charm", "letras": "Charm letra", "spacers": "Spacer", "eslabones": "Eslabón charm",
       "aretes": "Aretes", "anillos": "Anillo", "collares": "Collar", "cadenas": "Cadena de seguridad",
       "clips": "Clip de seguridad"}

def limpiar_medidas(t):
    t = re.sub(r'US?\$\s?[\d.,]+', ' ', t)          # fuera precios de proveedor
    t = re.sub(r'\s+', '', t)
    t = t.replace("CM", "cm").replace("cn", "cm")
    if not re.search(r'\d', t): return ""
    return t[:40]

def tono(path):
    """Tono aproximado de la pieza (plata / oro / rosa) a partir de su foto."""
    try:
        im = Image.open(path).convert("HSV").resize((60, 60))
    except Exception:
        return ""
    oro = rosa = metal = 0
    for h, s, v in im.getdata():
        if v < 60 or v > 248 and s < 20: continue
        metal += 1
        if s > 55:
            hd = h * 360 / 255
            if 28 <= hd <= 55: oro += 1
            elif hd < 22 or hd > 330: rosa += 1
    if metal < 50: return ""
    if oro / metal > .22: return "oro"
    if rosa / metal > .18: return "rosa"
    if (oro + rosa) / metal < .08: return "plata"
    return ""

# Etiquetas de medidas que en el PDF vienen como imagen (leídas a mano una vez)
ETIQUETAS = {"0c18ac032b": "16-17-18-19-20-21cm", "9f3de2c0e8": "16-17-18-19-20-21cm",
             "1b30b19794": "28cm", "a3283f7ea3": "14-15-16-17-18-19-20-21cm",
             "c1db65591d": "14-15-16-17-18-19-20-21cm", "aa0d62b967": "16cm-17.5cm-19cm",
             "b02035f16b": "16cm-18cm-20cm", "d1f2e13843": "16cm-18cm-20cm",
             "ef2992076e": "40cm-45cm-50cm-60cm", "f25f8dce78": "23cm"}
doc = pymupdf.open(PDF)
piezas = []; vistos = collections.Counter()
for pno, page in enumerate(doc):
    words = page.get_text("words")
    codes = [w for w in words if CODE.match(w[4])]
    if not codes: continue
    xs = sorted(set(round((c[0] + c[2]) / 2) for c in codes))
    gaps = [b - a for a, b in zip(xs, xs[1:]) if b - a > 20]
    pitch = statistics.median(gaps) if gaps else 73
    tiras = []
    for info in page.get_image_info(hashes=True):
        x0, y0, x1, y1 = info["bbox"]
        h = info["digest"].hex()[:10]
        if h in ETIQUETAS: tiras.append(((x0 + x1) / 2, y0, ETIQUETAS[h]))
    for c in codes:
        code = c[4]; m = CODE.match(code)
        cat = PREFIJO.get(m.group(1))
        if not cat: continue
        vistos[code] += 1
        uid = code if vistos[code] == 1 else f"{code}-{vistos[code]}"
        cx = (c[0] + c[2]) / 2
        trozos = [w for w in words if not CODE.match(w[4]) and abs((w[0] + w[2]) / 2 - cx) < pitch / 2 - 1
                  and c[1] + 2 < w[1] < c[3] + 16]
        trozos.sort(key=lambda w: (round(w[1]), w[0]))
        med = limpiar_medidas(" ".join(w[4] for w in trozos))
        if not med:
            for tx, ty, et in tiras:
                if abs(tx - cx) < pitch / 2 and c[1] < ty < c[3] + 16: med = et; break
        foto = os.path.exists(f"assets/productos/{uid}.webp")
        p = {"id": uid, "codigo": code, "nombre": f"{UNO[cat]} {code}", "categoria": cat,
             "precio": PRECIO[cat], "medidas": med, "foto": foto,
             "tono": tono(f"assets/productos/min/{uid}.webp") if foto else "", "pagina": pno + 1}
        if vistos[code] > 1: p["nota"] = "Código repetido en el catálogo: revisar"
        piezas.append(p)

os.makedirs("datos", exist_ok=True)
out = {"tienda": "COBIELLE", "fuente": "Catalogo Zai.pdf", "total": len(piezas), "piezas": piezas}
txt = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
open("datos/productos.json", "w", encoding="utf-8").write(txt)
open("datos/productos-respaldo.js", "w", encoding="utf-8").write("window.__PRODUCTOS__=" + txt + ";\n")
c = collections.Counter(p["categoria"] for p in piezas)
print(len(piezas), "piezas", dict(c))
print("sin foto:", [p["id"] for p in piezas if not p["foto"]])
print("tonos:", collections.Counter(p["tono"] for p in piezas))
