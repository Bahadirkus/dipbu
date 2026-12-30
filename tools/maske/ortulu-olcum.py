"""Örtülü fotoğraf ölçümü (manken-olcum.yml, is=ortulu): giydirme kapalı türlerdeki (tools/giydir-yok.js) fotoğrafların hepsinde YOLOS ne görüyor.
   Hiçbir şey kaydedilmez. Günlüğe: SAYFA (numaralı küçük fotoğraflar, gözle etiketlemek için) ve BUL (fotoğraf başına sınıf, güven, kutu)."""
import base64, io, json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
from uret import cek
from ayir import Ayirici
from temiz import izler, karar, kutular

js = """const fs=require('fs'),p=require('path'),D=process.argv[1],o=[];for(const f of fs.readdirSync(D).sort()){if(!/^stradivarius-[a-z]+(-\\d+)?\\.js$/.test(f))continue;const w={};new Function('window',fs.readFileSync(p.join(D,f),'utf8'))(w);
for(const k in w.KATALOG||{}){const d=w.KATALOG[k];for(const r of d.r){const u=/^https?:/i.test(r[4])?r[4]:d.ib+r[4];if(/^HTTPS:/.test(u))o.push({u:new URL(u).toString(),k:k.split('|')[1],n:r[0]})}}}console.log(JSON.stringify(o))"""
L = json.loads(subprocess.run(["node", "-e", js, sys.argv[1]], check=True, capture_output=True, text=True).stdout)
PI, PN = (int(v) for v in os.environ.get("PARCA", "0/1").split("/"))
g = set(); L = [x for x in L if not (x["u"] in g or g.add(x["u"]))]
print("fotoğraf", len(L), flush=True); A = Ayirici(); K, GX, GY, SU, SA = [], 150, 200, 12, 7
def sayfa(l, no):
    s = Image.new("RGB", (GX * SU, GY * SA), "white"); c = ImageDraw.Draw(s)
    for i, (sira, im) in enumerate(l):
        t = im.copy(); t.thumbnail((GX - 4, GY - 4)); x, y = i % SU * GX, i // SU * GY; s.paste(t, (x, y)); c.rectangle((x, y, x + 30, y + 13), fill="yellow"); c.text((x + 2, y + 1), str(sira), fill="black")
    b = io.BytesIO(); s.save(b, "JPEG", quality=72); m = base64.b64encode(b.getvalue()).decode()
    for i in range(0, len(m), 4000): print("SAYFA", no, m[i:i + 4000])
no = art = 0
for i, x in enumerate(L):
    if i % PN != PI: continue
    t = time.time(); im = cek(x["u"])
    if isinstance(im, str):
        print("ALINAMADI", i, im); art += 1
        if art >= 15: sys.exit("mağaza fotoğraf vermiyor, durdu")
        continue
    art = 0
    yuvarla = lambda l: [[d[0], round(d[1], 3)] + [round(v, 3) for v in d[2:]] for d in l]; N, Z = kutular(A, im), izler(A, im)
    print("BUL", json.dumps([i, x["k"], x["n"], yuvarla(N), yuvarla(Z), karar(x["k"], x["n"], N, Z)], ensure_ascii=False), flush=True)
    if os.environ.get("SAYFA"): K.append((i, im))
    if len(K) == SU * SA: sayfa(K, no); K = []; no += 1
    time.sleep(max(0, .5 - (time.time() - t)))
if K: sayfa(K, no)
