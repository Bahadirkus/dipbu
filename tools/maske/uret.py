"""Ürün maskeleri: kendiliğinden, ürün güncellemesinden sonra (.github/workflows/maske.yml). Ücretli bir servis kullanılmaz.
     python3 tools/maske/uret.py plan <katalog> <depo>                    kaç makine gerektiğini yazar (JSON dizi)
     python3 tools/maske/uret.py oku <katalog> <depo> <çıktı.json>        eksik fotoğraflar (PARCA=i/n, BUTCE_SN=saniye)
     python3 tools/maske/uret.py birlestir <katalog> <depo> <çıktı.json…>  sonuçları depoya yazar, katalogdan çıkanı siler
   Depo ("urun-maske" dalı, sitede data/maske/): <adın ilk iki hanesi>.json = { ad: maske } · "" = maske gerekmez (yalnız ürün çekilmiş) ya da
   ürün güvenle bulunamadı. Alınamayan fotoğraf yazılmaz, sonraki güncellemede yeniden denenir. Aynı mağazaya istekler arasında en az 0,5 sn."""
import io, json, os, queue, re, subprocess, sys, threading, time, urllib.request
from collections import Counter
from urllib.parse import urlsplit
UA = {"user-agent": "DipbuBot/1.0 (+https://dipbu.app)", "accept": "image/webp,image/*,*/*;q=0.8", "accept-language": "tr-TR,tr;q=0.9,en;q=0.8"}
KOK = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, KOK); from temiz import SURUM
BASLA = time.time(); BUTCE = float(os.environ.get("BUTCE_SN", "0") or 0); BEKLE = .5
# Kesme yöntemi değişince: bu türlerin eski yöntemle çıkmış maskeleri de yeniden okunur (yenisi gelene kadar eskisi durur). Okunanların adı depodaki
# yontem.json'da: { s: yöntem, a: ad başları }. Yöntem artırılırsa hepsi baştan okunur. 2: önü açık hırka, sweatshirt, gömlek; yelek; kürk yaka
YONTEM, YENIDEN = 2, {"ceket", "mont", "triko", "sweat", "gomlek", "bluz"}


def liste(kat): return [json.loads(s) for s in subprocess.run(["node", os.path.join(KOK, "liste.js"), kat], check=True, capture_output=True, text=True).stdout.splitlines() if s]


def depo_oku(d):
    o = {}
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if re.fullmatch(r"[0-9a-f]{2}\.json", f): o.update(json.load(open(os.path.join(d, f), encoding="utf8")))
    return o


def yontem_oku(d):
    f = os.path.join(d, "yontem.json"); o = json.load(open(f)) if os.path.isfile(f) else {}
    return set(o["a"].split()) if o.get("s") == YONTEM else set()


# temiz.json: tek fotoğraflı mağazada ürünün önü açık mı (temiz.py). { s: sürüm, a: { ad: 1 açık · 0 örtülü ya da emin olunamadı } }; feed.yml okur (tools/giydir-yok.js)
def temiz_oku(d):
    f = os.path.join(d, "temiz.json"); o = json.load(open(f)) if os.path.isfile(f) else {}
    return o["a"] if o.get("s") == SURUM else {}


def bakilacak(l, temiz): return {x["a"] for x in l if x.get("t") and x["a"] not in temiz}


def eksikler(l, var, yeni): return [x for x in l if x["a"] not in var or (x["k"] in YENIDEN and x["a"][:10] not in yeni)]


def buyuk(u):   # api/manken.js buyukKaynak ile aynı: Worker'ın alacağı fotoğraf
    p = urlsplit(u)
    if p.hostname.endswith(".mncdn.com"): return re.sub(r"(//[^/]+)/mnresize/\d+/(?:\d+|-)/", r"\1/mnresize/1000/-/", u)
    if p.hostname == "cdn.shopify.com": return u + ("&" if p.query else "?") + "width=1000" if "width=" not in p.query else re.sub(r"width=\d+", "width=1000", u)
    if p.hostname == "images.puma.com": return re.sub(r"/w/\d+/h/\d+/", "/w/1000/h/1000/", u)
    return u


def cek(u):
    from PIL import Image
    for y in dict.fromkeys([buyuk(u), u]):
        try:
            p = urlsplit(u); r = urllib.request.Request(y, headers=dict(UA, referer=f"{p.scheme}://{p.hostname}/"))
            with urllib.request.urlopen(r, timeout=15) as c: b = c.read(12_000_000)
            im = Image.open(io.BytesIO(b))
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA"); z = Image.new("RGBA", im.size, "white"); z.alpha_composite(im); im = z
            im = im.convert("RGB"); im.thumbnail((1000, 1000)); return im
        except Exception as e: son = e
    return str(son)[:80]


def oku(kat, depo, cikti):
    from ayir import Ayirici; from temiz import engel
    i, n = (int(x) for x in os.environ.get("PARCA", "0/1").split("/")); var, yeni = depo_oku(depo), yontem_oku(depo)
    # Hiç maskesi olmayan yeni ürünler önce
    L = liste(kat); maske = {x["a"] for x in eksikler(L, var, yeni)}; bak = bakilacak(L, temiz_oku(depo))
    l = sorted((x for x in L if x["a"] in maske | bak and int(x["a"][:8], 16) % n == i), key=lambda x: (x["a"] in var, x["a"] not in bak, x["a"]))
    print(f"eksik {len(l)} fotoğraf (parça {i}/{n})", flush=True); A = Ayirici(); S, T, say, onu, hata, Q = {}, {}, Counter(), Counter(), Counter(), queue.Queue(16)
    host = {}
    for x in l: host.setdefault(urlsplit(x["u"]).hostname, []).append(x)
    bitti = lambda: BUTCE and time.time() - BASLA > BUTCE
    def indir(L):   # mağaza başına bir iş parçacığı; art arda 15 hata: o mağaza bu turda bırakılır
        art = 0
        for x in L:
            if bitti() or art >= 15: break
            t = time.time(); im = cek(x["u"]); art = art + 1 if isinstance(im, str) else 0; Q.put((x, im)); time.sleep(max(0, BEKLE - (time.time() - t)))
        Q.put(None)
    for L in host.values(): threading.Thread(target=indir, args=(L,), daemon=True).start()
    acik = len(host)
    while acik:
        y = Q.get()
        if y is None: acik -= 1; continue
        x, im = y
        if isinstance(im, str): hata[urlsplit(x["u"]).hostname + " " + im] += 1; continue
        try:
            if x["a"] in maske: d, S[x["a"]] = A.maske(im, x["k"], x["n"]); say[d] += 1
            if x["a"] in bak: e = engel(A, im, x["k"], x["n"]); T[x["a"]] = 0 if e else 1; onu[e or "açık"] += 1
        except Exception as e: hata["model " + str(e)[:60]] += 1; continue
        if S and len(S) % 500 == 0: print(len(S), dict(say), f"{(time.time() - BASLA) / len(S):.2f} sn/fotoğraf", flush=True)
    json.dump({"m": S, "t": T}, open(cikti, "w")); print("bitti", len(S), dict(say), "önü", dict(onu), "alınamayan", dict(hata.most_common(12)))


def birlestir(kat, depo, dosyalar):
    var, yeni = depo_oku(depo), yontem_oku(depo); S, T = {}, temiz_oku(depo)
    for f in dosyalar: o = json.load(open(f)); S.update(o["m"]); T.update(o["t"])
    var.update(S)
    L = liste(kat); gecerli = {x["a"] for x in L}
    if len(gecerli) < 1000: sys.exit("katalog okunamadı, depo değiştirilmedi")
    o = {}
    for a in sorted(var): 
        if a in gecerli: o.setdefault(a[:2], {})[a] = var[a]
    os.makedirs(depo, exist_ok=True)
    for i in range(256):
        with open(os.path.join(depo, f"{i:02x}.json"), "w") as f: json.dump(o.get(f"{i:02x}", {}), f, separators=(",", ":"))
    yeni |= {a[:10] for a in S}; yeni = sorted({x["a"][:10] for x in L if x["k"] in YENIDEN} & yeni)
    json.dump({"s": YONTEM, "a": " ".join(yeni)}, open(os.path.join(depo, "yontem.json"), "w"))
    t = {x["a"]: T[x["a"]] for x in L if x.get("t") and x["a"] in T}; json.dump({"s": SURUM, "a": t}, open(os.path.join(depo, "temiz.json"), "w"), separators=(",", ":"))
    n = sum(len(v) for v in o.values()); print(f"önü açık {sum(t.values())}/{len(t)}"); print(f"depo {n}/{len(gecerli)} fotoğraf, maskeli {sum(1 for v in o.values() for s in v.values() if s)}")


def set_maskele(dosya):   # Mankende gör ölçümü (manken-olcum.yml, maskesiz: "uret"): katalogda henüz olmayan mağazanın test setine canlıdakiyle aynı yöntemle maske yazılır
    from ayir import Ayirici
    A, S = Ayirici(), json.load(open(dosya))
    for x in S:
        for u in x["urunler"]:
            im = cek(u["img"])
            if isinstance(im, str): print(u["ad"], im); continue
            d, u["maske"] = A.maske(im, u["k"], u["ad"]); print(x["id"], u["ad"], d, len(u["maske"]), flush=True)
    json.dump(S, open(dosya, "w"), ensure_ascii=False)


if __name__ == "__main__":
    if sys.argv[1] == "set": set_maskele(sys.argv[2]); sys.exit()
    m, kat, depo, *k = sys.argv[1:]
    if m == "plan": L = liste(kat); e = len({x["a"] for x in eksikler(L, depo_oku(depo), yontem_oku(depo))} | bakilacak(L, temiz_oku(depo))); n = 0 if not e else 6 if e > 5000 else 1; print(json.dumps([f"{i}/{n}" for i in range(n)]))
    elif m == "oku": oku(kat, depo, k[0])
    elif m == "birlestir": birlestir(kat, depo, k)
