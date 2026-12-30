"""Ürünün önü açık mı (30 Aralık 2026): ürün başına tek fotoğraf veren mağazada (stores.json "giydirYok") üstün ya da elbisenin önünü ceket, hırka, atkı
kapatıyorsa Mankende gör yanlış çizer. Bu türlerde düğme yalnız ürünün bütünüyle göründüğü fotoğrafta açılır; emin olunmayan kapalı kalır.
     engel(ayirici, fotoğraf, tür, ad) → "" açık · yoksa nedeni
   Eşikler Stradivarius'un 1.236 fotoğrafına gözle bakılarak seçildi (ölçüm: manken-olcum.yml is=ortulu; örnekler: temiz-test.json, sınama: temiz-test.py)."""
import re
SURUM = 1   # kural değişince artırılır: bütün fotoğraflara yeniden bakılır
UST, DIS, ATKI, ALT, ELBISE, KOL = {0, 1, 2, 3}, (3, 4, 5, 9, 12), 25, 6, {10, 11}, 31
ACIK = r"hırka|kardigan|ceket|fermuar|gömlek|düğmeli|yele[kğ]|overshirt|kimono|sweatshirt"   # önü açılan üst: ceket sınıfının zayıf izi ürünün kendisidir
ASKILI = r"askılı|kolsuz|halter|straplez|bandeau|korse"
GOR = {"elbise", "bluz", "tisort", "gomlek", "triko", "sweat"}


def kucuk(ad): return " " + ad.replace("İ", "i").replace("I", "ı").lower() + " "
def alan(b): return max(0, b[2] - b[0]) * max(0, b[3] - b[1])
def kes(a, b): return max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
def ortak(a, b): k = kes(a, b); return k / max(1e-6, alan(a) + alan(b) - k)


def karar(tur, ad, N, Z):
    """N: Ayirici.nesneler kutuları, Z: dış giyimin ve atkının zayıf izleri; ikisi de [sınıf, güven, x1, y1, x2, y2] (0-1)"""
    a = kucuk(ad); etek = " etek" in a or " eteğ" in a
    if tur not in GOR: return "tür"
    S = ({8, 7} if "şort" in a else {8}) if etek else ELBISE if tur == "elbise" else UST
    U = [d for d in N if d[0] in S]
    if not U: return "ürün yok"
    u = max(U, key=lambda d: d[1]); b = u[2:6]
    if u[1] < (.6 if etek else .45): return "zayıf"
    dis = [d for d in Z if d[0] in DIS and kes(d[2:6], b) > 0]
    if etek:
        if any(d[1] >= .05 and d[5] > b[1] + .3 * (b[3] - b[1]) for d in dis): return "uzun dış giyim"
        return "başka alt" if any(d[0] in ELBISE | {ALT} and d[1] > .8 for d in N) else ""
    esik = .1 if tur != "elbise" and re.search(ACIK, a) else .05
    if any(d[1] >= esik and not (ortak(d[2:6], b) > .8 and d[1] < u[1]) for d in dis): return "dış giyim"   # ürünle aynı kutudaki zayıf iz ürünün kendisi
    if any(d[0] == ATKI and d[1] >= .3 and kes(d[2:6], b) > 0 for d in Z): return "atkı"
    kol = [d for d in N if d[0] == KOL and d[1] > .4]
    if any(kes(d[2:6], b) / max(1e-6, alan(d[2:6])) < .7 for d in kol): return "kol dışarıda"
    if kol and re.search(ASKILI, a): return "askılı ama kol var"
    if any(d is not u and d[0] in S and d[1] > .4 and ortak(d[2:6], b) < .6 for d in N): return "ikinci ürün"
    if tur != "elbise" and any(d[0] in ELBISE and d[1] > .8 for d in N): return "elbise"
    return ""


def izler(A, im, boy=640):
    import numpy as np, torch
    from PIL import Image
    from ayir import MU, SD
    w, h = im.size; s = boy / max(w, h); k = im.resize((max(16, round(w * s)), max(16, round(h * s))), Image.BICUBIC)
    with torch.no_grad(): o = A.det(pixel_values=torch.from_numpy(((np.asarray(k, np.float32) / 255 - MU) / SD).transpose(2, 0, 1))[None])
    P = o.logits.softmax(-1)[0]; r = []
    for c in DIS + (ATKI,):
        for i in (P[:, c] > .04).nonzero()[:, 0].tolist():
            cx, cy, bw, bh = o.pred_boxes[0][i].tolist(); r.append([c, float(P[i, c]), cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2])
    return r


def kutular(A, im): W, H = im.size; return [[c, p, b[0] / W, b[1] / H, b[2] / W, b[3] / H] for c, p, b in A.nesneler(im)]
def engel(A, im, tur, ad): return karar(tur, ad, kutular(A, im), izler(A, im))
