import pymupdf, re, sys, json, io, collections, statistics
from PIL import Image, ImageChops
pdf, out = sys.argv[1], sys.argv[2]
LIMIT = int(sys.argv[3]) if len(sys.argv)>3 else 999
SOLO = set(open(sys.argv[4]).read().split()) if len(sys.argv)>4 else None
import os
os.makedirs(out+"/assets/productos/min", exist_ok=True)
CODE = re.compile(r'^([A-Z]-?)(\d+)([A-Za-z]?)$')
SIZE = re.compile(r'(\d+(\.\d+)?\s*(cm|CM|cn)|\d+-\d+|\d+c$|size|#)')
doc = pymupdf.open(pdf)
items=[]; seen=collections.Counter(); problems=[]
def delines(im):
    import numpy as np
    a=np.array(im); h,w=a.shape[:2]; g=a.mean(axis=2)
    for r in list(range(min(10,h)))+list(range(max(0,h-10),h)):
        if (g[r]<190).mean()>0.6: a[r]=255
    for c in list(range(min(10,w)))+list(range(max(0,w-10),w)):
        if (g[:,c]<190).mean()>0.6: a[:,c]=255
    return Image.fromarray(a)
def trim(im):
    im=delines(im)
    bg = Image.new("RGB", im.size, (255,255,255))
    diff = ImageChops.difference(im, bg).convert("L").point(lambda p: 255 if p>18 else 0)
    bb = diff.getbbox()
    return im.crop(bb) if bb else None
def square(im, size):
    w,h = im.size; s=max(w,h); pad=int(s*0.06)
    c = Image.new("RGB",(s+2*pad,s+2*pad),(255,255,255)); c.paste(im,((s+2*pad-w)//2,(s+2*pad-h)//2))
    return c.resize((size,size), Image.LANCZOS) if c.size[0]>size else c.resize((size,size), Image.LANCZOS)
for pno,page in enumerate(doc):
    if pno+1>LIMIT: break
    words = page.get_text("words")
    codes = [w for w in words if CODE.match(w[4])]
    if not codes: continue
    imgs=[]
    for info in page.get_image_info():
        x0,y0,x1,y1 = info["bbox"]; w,h = x1-x0, y1-y0
        if w<12 or h<12: continue
        if w>page.rect.width*0.6 and h>80: continue  # encabezados
        imgs.append((x0,y0,x1,y1))
    # pitch
    xs = sorted(set(round((c[0]+c[2])/2) for c in codes))
    gaps=[b-a for a,b in zip(xs,xs[1:]) if b-a>20]
    pitch = statistics.median(gaps) if gaps else 73
    ys = sorted(set(round(c[1]) for c in codes))
    rgaps=[b-a for a,b in zip(ys,ys[1:]) if b-a>20]
    rpitch = statistics.median(rgaps) if rgaps else 100
    for c in codes:
        m=CODE.match(c[4]); code=c[4]
        cx=(c[0]+c[2])/2
        below=[r for r in ys if r>c[1]+20 and r-c[1]<rpitch*1.6]
        ybot = min(below) if below else c[1]+rpitch
        cell=(cx-pitch/2, c[1], cx+pitch/2, ybot)
        # medidas: palabras en la celda que no son código
        txt=[w[4] for w in words if cell[0]<= (w[0]+w[2])/2 <=cell[2] and cell[1]-2<=w[1]<=cell[1]+25 and not CODE.match(w[4])]
        meas=" ".join(t for t in txt if not t.startswith(("US$","$")))
        sel=[r for r in imgs if min(r[2],cell[2])-max(r[0],cell[0])>pitch*0.35 and cell[1]<=(r[1]+r[3])/2<=cell[3]]
        seen[code]+=1
        uid = code if seen[code]==1 else f"{code}-{seen[code]}"
        rec={"codigo":code,"id":uid,"pagina":pno+1,"medidas":meas.strip()}
        if seen[code]>1: problems.append((uid,"código repetido en el catálogo",pno+1))
        if SOLO is not None and uid not in SOLO:
            items.append(rec); continue
        if not sel:
            rec["foto"]=False; problems.append((uid,"sin foto",pno+1)); items.append(rec); continue
        bx=(max(min(r[0] for r in sel),cell[0])+0.6, max(min(r[1] for r in sel),cell[1])+0.6,
            min(max(r[2] for r in sel),cell[2])-0.6, min(max(r[3] for r in sel),cell[3])-0.6)
        pix=page.get_pixmap(clip=pymupdf.Rect(bx), dpi=330, alpha=False)
        im=Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        t=trim(im)
        if t is None or t.size[0]<25 or t.size[1]<25:
            rec["foto"]=False; problems.append((uid,"foto vacía",pno+1)); items.append(rec); continue
        square(t,480).save(f"{out}/assets/productos/{uid}.webp","WEBP",quality=78,method=6)
        square(t,240).save(f"{out}/assets/productos/min/{uid}.webp","WEBP",quality=72,method=6)
        rec["foto"]=True; items.append(rec)
if SOLO is None: json.dump({"items":items,"problemas":problems}, open(f"{out}/../extract_raw.json","w"), ensure_ascii=False, indent=0)
print(len(items), "piezas;", sum(1 for i in items if i.get("foto")), "con foto;", len(problems), "problemas")
print(problems[:40])
