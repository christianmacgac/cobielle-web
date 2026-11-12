"""Quita líneas sueltas de la cuadrícula del PDF que quedaron en algunas fotos."""
import sys, glob, os
import numpy as np
from PIL import Image, ImageChops
def lineas(a, eje):
    g = a.mean(axis=2); n = g.shape[eje ^ 1] if False else None
    oscuro = (g < 170)
    frac = oscuro.mean(axis=1 - eje)          # por fila (eje 0) o columna (eje 1)
    L = len(frac); banda = max(3, int(L * 0.08)); cambios = False
    for idx in list(range(banda)) + list(range(L - banda, L)):
        if frac[idx] > 0.85:
            # que sea una línea delgada (no la pieza)
            lo = idx; hi = idx
            while lo > 0 and frac[lo - 1] > 0.6: lo -= 1
            while hi < L - 1 and frac[hi + 1] > 0.6: hi += 1
            if hi - lo <= 6:
                if eje == 0: a[max(0, lo - 1):hi + 2] = 255
                else: a[:, max(0, lo - 1):hi + 2] = 255
                cambios = True
    return cambios
def cuadrar(im, size):
    w, h = im.size; s = max(w, h); pad = int(s * 0.06)
    c = Image.new("RGB", (s + 2 * pad, s + 2 * pad), (255, 255, 255)); c.paste(im, ((s + 2 * pad - w) // 2, (s + 2 * pad - h) // 2))
    return c.resize((size, size), Image.LANCZOS)
n = 0
for f in sorted(glob.glob("assets/productos/*.webp")):
    im0 = Image.open(f).convert("RGB")
    bb0 = ImageChops.difference(im0, Image.new("RGB", im0.size, (255, 255, 255))).convert("L").point(lambda p: 255 if p > 18 else 0).getbbox()
    if not bb0: continue
    a = np.array(im0.crop(bb0))
    c1 = lineas(a, 0); c2 = lineas(a, 1)
    if not (c1 or c2): continue
    im = Image.fromarray(a)
    diff = ImageChops.difference(im, Image.new("RGB", im.size, (255, 255, 255))).convert("L").point(lambda p: 255 if p > 18 else 0)
    bb = diff.getbbox()
    if not bb: continue
    t = im.crop(bb)
    cuadrar(t, 480).save(f, "WEBP", quality=78, method=4)
    cuadrar(t, 240).save(os.path.join("assets/productos/min", os.path.basename(f)), "WEBP", quality=72, method=4)
    n += 1; print("corregida", os.path.basename(f))
print("total corregidas:", n)
