"""Ürün maskesi: mağaza fotoğrafında yalnız satılan ürünün bulunduğu yer (24 Aralık 2026, api/maske.js).
   1) YOLOS (fashionpedia, MIT) fotoğraftaki giysileri kutular; ürünün türüne uyan kutu seçilir.
      Atkıda ve YOLOS'un bulamadığı üründe Grounding DINO tiny (Apache 2.0) kullanılır: adıyla ("a scarf") arar, daha yavaş ama daha isabetli.
   2) SlimSAM (Apache 2.0) kutunun içindeki ürünü piksel piksel ayırır.
   Fotoğrafta başka giysi yoksa (ürün tek başına çekilmiş) maske gerekmez: ''. Ürün güvenle ayrılamazsa kutu kullanılır; o da yoksa ''."""
import base64, os, re
import numpy as np, torch
from PIL import Image, ImageFilter
from transformers import AutoProcessor, GroundingDinoForObjectDetection, SamModel, YolosForObjectDetection
# Sürümler sabit: dosya değişirse maske de değişir
YOLOS, YOLOS_S = "valentinafevu/yolos-fashionpedia", "0cfdb77c01cfbf0838b940ecff9c572f84c9d4f4"
SAM, GD, GD_S = "nielsr/slimsam-77-uniform", "IDEA-Research/grounding-dino-tiny", "a2bb814dd30d776dcf7e30523b00659f4f141c71"
AD = {"gomlek": "shirt", "tisort": "t-shirt", "bluz": "blouse", "triko": "sweater", "sweat": "sweatshirt", "pantolon": "pants", "elbise": "dress", "tesettur": "dress", "takim": "suit",
      "ceket": "jacket", "mont": "coat", "ayakkabi": "shoe", "bot": "boot", "aksesuar": "scarf"}
MU, SD = np.array([.485, .456, .406], np.float32), np.array([.229, .224, .225], np.float32)
UST, DIS, ALT, ETEK, ELBISE, AYAK, ATKI = [0, 1, 2, 3], [4, 9, 3, 5, 12], [6, 7], [8], [10, 11], [23], [25]
# Ürünün türü (katalog kategorisi) → fashionpedia sınıfları, önce asıl olanlar
SINIF = {"gomlek": UST + [4], "tisort": UST, "bluz": UST + [4], "triko": [2, 3, 1, 0, 5], "sweat": [1, 2, 0, 4, 3], "pantolon": ALT, "elbise": ELBISE, "tesettur": ELBISE + [9],
         "takim": [4, 6, 9, 5], "ceket": DIS + [0], "mont": [9, 4, 5, 12], "ayakkabi": AYAK, "bot": AYAK, "atki": ATKI}
BASKA = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 23}   # ürünü giyen birinin olduğunu gösteren öteki giysiler
IZGARA = 96


UST_KAT = ("gomlek", "tisort", "bluz", "triko", "sweat")


def kucuk(ad): return " " + ad.replace("İ", "i").replace("I", "ı").lower() + " "


def yelekmi(kat, ad=""): return kat in ("ceket", "mont", "triko", "sweat") and bool(re.search(r"yele[kğ]|gilet", kucuk(ad)))


def sinif(kat, ad=""):
    a = kucuk(ad)
    if " etek" in a or " eteğ" in a: return ETEK if "takım" not in a else None
    if kat == "aksesuar": return ATKI if ("atkı" in a or " şal" in a) else None
    if yelekmi(kat, ad): return [5, 1, 4, 9, 0, 3]
    return SINIF.get(kat)


def dis_ust(kat, ad=""):
    """Üst giyimde ürünün kendisi olabilecek sınıflar. Önü açık giyilen türde (hırka, fermuarlı sweatshirt, ceket gömlek) ceket sınıfı da; düz kazak ve
    tişörtte ceket sınıfı üstündeki başka üründür."""
    acik = {"triko": r"hırka|kardigan|cardigan|fermuar|ceket|düğmeli", "sweat": r"fermuar|zip|hırka|ceket|kapüşonlu üst", "gomlek": r"ceket|overshirt|oduncu|shacket", "bluz": r"ceket|kimono|hırka"}.get(kat)
    return {"gomlek": {0, 1, 2}, "bluz": {0, 1, 2}, "tisort": {1, 2}, "triko": {1, 2, 3}, "sweat": {1, 2, 3}}.get(kat, set()) | ({0, 3, 4, 9} if acik and re.search(acik, kucuk(ad)) else set())


def kollar(N, p=.7): return [n for n in N if n[0] == 31 and n[1] > p]


def icinde(k, b):   # kolun kutusunun ne kadarı b'nin içinde
    return max(0, min(k[2], b[2]) - max(k[0], b[0])) * max(0, min(k[3], b[3]) - max(k[1], b[1])) / max(1, (k[2] - k[0]) * (k[3] - k[1]))


class Ayirici:
    def __init__(self):
        yol = os.environ.get("MASKE_MODEL", "")
        self.det = YolosForObjectDetection.from_pretrained(yol + "/yolos" if yol else YOLOS, **({} if yol else {"revision": YOLOS_S}), weights_only=True).eval()
        self.sam = SamModel.from_pretrained(yol + "/slimt" if yol else SAM).eval()
        r = {} if yol else {"revision": GD_S}; self.gdp = AutoProcessor.from_pretrained(yol + "/gd" if yol else GD, **r)
        self.gd = GroundingDinoForObjectDetection.from_pretrained(yol + "/gd" if yol else GD, **r).eval().float()

    def adla(self, im, ad):
        """Adıyla arar: [(kutu, güven)], en güvenlisi önce"""
        q = self.gdp(images=im, text=f"a {ad}.", return_tensors="pt", size={"shortest_edge": 480, "longest_edge": 640})
        with torch.no_grad(): o = self.gd(**q)
        r = self.gdp.post_process_grounded_object_detection(o, q.input_ids, threshold=.35, text_threshold=.25, target_sizes=[(im.size[1], im.size[0])])[0]
        return sorted(((b, p) for p, b in zip(r["scores"].tolist(), r["boxes"].tolist())), key=lambda z: -z[1])

    def nesneler(self, im, boy=640):
        w, h = im.size; s = boy / max(w, h); k = im.resize((max(16, round(w * s)), max(16, round(h * s))), Image.BICUBIC)
        x = torch.from_numpy(((np.asarray(k, np.float32) / 255 - MU) / SD).transpose(2, 0, 1))[None]
        with torch.no_grad(): o = self.det(pixel_values=x)
        p, c = o.logits.softmax(-1)[0, :, :-1].max(-1); r = []
        for i in range(len(p)):
            if p[i] > .25 and (c[i] < 27 or c[i] == 31):
                cx, cy, bw, bh = o.pred_boxes[0][i].tolist()
                r.append((int(c[i]), float(p[i]), [max(0, (cx - bw / 2) * w), max(0, (cy - bh / 2) * h), min(w, (cx + bw / 2) * w), min(h, (cy + bh / 2) * h)]))
        return sorted(r, key=lambda z: -z[1])

    def gomme(self, im):
        w, h = im.size; s = 1024 / max(w, h); k = im.resize((round(w * s), round(h * s)), Image.BILINEAR); a = np.zeros((1024, 1024, 3), np.float32)
        a[:k.size[1], :k.size[0]] = (np.asarray(k, np.float32) / 255 - MU) / SD
        with torch.no_grad(): return self.sam.get_image_embeddings(torch.from_numpy(a.transpose(2, 0, 1)[None])), s

    def kes(self, im, E, kutu):
        e, s = E; w, h = im.size
        with torch.no_grad(): o = self.sam(image_embeddings=e, input_boxes=torch.tensor([[[v * s for v in kutu]]], dtype=torch.float32), multimask_output=True)
        x0, y0, x1, y1 = [int(round(v)) for v in kutu]; H_ = []
        for j in range(o.pred_masks.shape[2]):
            q = float(o.iou_scores[0, 0, j]); m = Image.fromarray(o.pred_masks[0, 0, j].numpy().astype(np.float32)).resize((1024, 1024), Image.BILINEAR).crop((0, 0, round(w * s), round(h * s))).resize((w, h), Image.BILINEAR)
            m = np.asarray(m) > 0; ic = m[y0:y1, x0:x1]; d = float(ic.mean()) if ic.size else 0; dis = 1 - ic.sum() / max(1, m.sum())
            H_.append((q + .25 * min(d, .6), q, d, dis, m))
        en = max(H_, key=lambda z: z[0]); _, q, d, dis, m = en
        # İki renkli üründe model yalnız bir rengi seçebiliyor: kutudan taşmayan öteki güvenli maskeler de eklenir (kişinin tamamını seçen maske taşar)
        for _, q2, _, dis2, m2 in H_:
            if d < .45 and q2 >= .8 and dis2 < .1 and m2 is not en[4]: m = m | m2
        k = np.zeros_like(m); pw, ph = int((x1 - x0) * .04) + 2, int((y1 - y0) * .04) + 2; yy, xx = slice(max(0, y0 - ph), y1 + ph), slice(max(0, x0 - pw), x1 + pw); k[yy, xx] = m[yy, xx]
        # Fermuar, düğme ve ipin bıraktığı ince boşluk kapanır (beyaz çizgi olarak çizilmesin)
        n = max(3, int(min(x1 - x0, y1 - y0) * .035) | 1); g = Image.fromarray((k * 255).astype(np.uint8)); f = max(1, max(g.size) // 400)
        n = max(3, (n // f) | 1); u = g.resize((g.size[0] // f, g.size[1] // f), Image.NEAREST).filter(ImageFilter.MaxFilter(n)).filter(ImageFilter.MinFilter(n)).resize(g.size, Image.BILINEAR)
        k = k | (np.asarray(u) > 127); d = float(k[y0:y1, x0:x1].mean()) if y1 > y0 and x1 > x0 else 0
        return k, q, d, dis

    def kollu(self, N, sec, kat, ad):
        """26 Aralık 2026: önü açık hırkada, fermuarlı sweatshirtte ve gömlekte model en emin olduğu kutuyu, yani İÇTEKİ atleti seçiyordu: ürün silinip atlet
        kalıyordu. Kollar en güvenle bulunan parça: seçilen kutu kolları içermiyorsa ürün, kolları içeren kutudur. Yarasa kolda da kol kesilmez."""
        K = kollar(N)
        if not sec or not K or kat not in UST_KAT or yelekmi(kat, ad): return sec
        tut = lambda b: sum(icinde(k[2], b) > .75 for k in K)
        if tut(sec[0][2]): return sec
        l = [n for n in N if n[0] in dis_ust(kat, ad) and tut(n[2]) and n[2][3] - n[2][1] < 1.7 * (max(k[2][3] for k in K) - min(k[2][1] for k in K))]
        return [max(l, key=lambda n: (tut(n[2]), n[1]))] if l else sec

    def sec(self, N, S, kat, alan):
        l = [n for n in N if n[0] in S]
        if not l: return []
        ayri = lambda a, b: max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1])) / max(1, min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))) < .6
        if kat in ("ayakkabi", "bot"):
            r = []
            for n in l:
                if n[1] > .4 and (n[2][2] - n[2][0]) * (n[2][3] - n[2][1]) > .012 * alan and all(ayri(n[2], q[2]) for q in r): r.append(n)
            return r[:2]
        if kat == "takim":
            u = next((n for n in l if n[0] != 6), None); a = next((n for n in l if n[0] == 6), None); return [u, a] if u and a else []
        if S[0] == 5: l = [n for n in l if n[0] != 1] or l   # yelek: "tişört" kutusu çoğunlukla içindekidir, yalnız başka aday yoksa
        return [max(l, key=lambda n: n[1] * (1.3 if n[0] == S[0] else 1))]

    def maske(self, im, kat, ad=""):
        """(durum, dizge): durum 'yok' (gerekmez/bulunamadı) · 'kutu' · 'tam'"""
        S = sinif(kat, ad)
        if not S: return "yok", ""
        W, H = im.size
        if kat != "aksesuar":
            N = self.nesneler(im); sec = self.kollu(N, self.sec(N, S, kat, W * H), kat, ad)
            # Başka giysi: ürünün kutusuyla aynı yerde duran kutu, ürünün kendisinin yanlış adıdır
            if not any(n[0] in BASKA and n[0] not in S and n[1] > .5 and all(ortusme(n[2], q[2]) < .6 for q in sec) for n in N) and kat != "takim": return "yok", ""   # yalnız ürün: fotoğraf zaten temiz
        else: sec = []
        if kat == "takim" and not sec: return "yok", ""   # iki parçası birden bulunmadan kesilmez (yarısı kaybolur)
        # Kısa tayt kişiden ayrı kesilince görsel modelinin güvenlik süzgecine takılıyor (8 denemenin 6'sı): fotoğrafı bütün gider
        if kat == "pantolon" and "tayt" in ad.lower() and sec and sec[0][0] == 7: return "yok", ""
        E = self.gomme(im)
        if kat in ("ayakkabi", "bot"): sec = []   # yakından çekilmiş ayakkabıda YOLOS tokayı ya da topuğu "ayakkabı" sanabiliyor: adıyla aranır
        if sec:
            M, iyi = self.birles(im, E, [n[2] for n in sec], kat)
            M = doldur(M); kutu = sec[0][2]; acik = False
            if yelekmi(kat, ad): M = self.yelek(im, E, N, kutu, M)
            elif kat in ("mont", "ceket") or kat in UST_KAT: M = self.kol_ekle(im, E, N, kutu, M)
            if kat in ("mont", "ceket") or (kat in UST_KAT and sec[0][0] in (0, 3, 4, 9) and any(n[0] in (0, 1, 2) and n[1] > .4 and icinde(n[2], kutu) > .9 and (n[2][2] - n[2][0]) < .55 * (kutu[2] - kutu[0]) for n in N)):
                M2 = self.icsiz(im, E, N, kutu, M); acik = M2 is not M; M = M2
            if kat in ("mont", "ceket"): M = self.yaka(M, N, kutu, ad)
            if iyi: return "tam", kodla(self.bacak(M if acik else self.omuz(M, N, kutu, kat, S), N, kutu, kat, S, sec[0][0], H))
        if kat == "aksesuar": N = []
        G = self.adla(im, "skirt" if S == ETEK else "shorts" if kat == "pantolon" and "şort" in ad.lower() else AD[kat])
        # Üstünde ceket ya da mont olan kazakta ada göre arama dıştaki ceketi seçebiliyor: yanlış ürün çizilmesin
        if kat in ("triko", "sweat", "gomlek", "bluz", "tisort"): G = [g for g in G if all(ortusme(g[0], n[2]) < .5 for n in N if n[0] in (4, 9) and n[1] > .5 and n[0] not in S)]
        # Ayakkabıda tek parça, en büyük görünen: iki küçük parçadan daha iyi okunur
        if kat in ("ayakkabi", "bot"): G = sorted(G, key=lambda g: -(g[0][2] - g[0][0]) * (g[0][3] - g[0][1]) * (g[1] > .4))
        k = [b_ for b_, p in G[:4] if (b_[2] - b_[0]) * (b_[3] - b_[1]) > .012 * W * H][:1]
        if k:
            M2, iyi = self.birles(im, E, k, kat); M2 = self.bacak(self.omuz(M2, N, k[0], kat, S), N, k[0], kat, S, 7 if "şort" in ad.lower() else -1, H)
            if iyi: return "tam", kodla(M2)
            return "kutu", kodla(M2)
        return ("kutu", kodla(M)) if sec else ("bulunamadı", "")

    def omuz(self, M, N, kutu, kat, S):
        """Üst giyim ve elbisede omuz ve yaka çevresi olduğu gibi kalır: ince askı maskede kayboluyor, kolsuz ürüne kol ya da yanlış yaka
        çiziliyordu. Orada başka giysi (ceket, mont, atkı) varsa kalmaz."""
        if kat not in ("gomlek", "tisort", "bluz", "triko", "sweat", "elbise", "tesettur") or S == ETEK: return M
        if any(n[0] in (4, 5, 9, 12, 25) and n[1] > .35 and ortusme(n[2], kutu) < .6 and min(n[2][2], kutu[2]) > max(n[2][0], kutu[0]) and min(n[2][3], kutu[3]) > max(n[2][1], kutu[1]) for n in N): return M
        x0, y0, x1, y1 = kutu; g, h = x1 - x0, y1 - y0; b = min(h, 1.3 * g); K = M.copy()   # b: elbisede de yalnız gövdenin üstü
        # Kollar da görünsün (yarıda kesilince kısa kola uzun kol çiziliyordu), ama alt giyimin başladığı yere kadar
        alt = min([y0 + .8 * b] + [n[2][1] - .02 * h for n in N if n[0] in (6, 7, 8) and n[1] > .4 and n[2][1] > y0 + .3 * h])
        K[max(0, int(y0 - .16 * b)):max(0, int(alt)), max(0, int(x0 - .1 * g)):int(x1 + .1 * g)] = True
        return K

    def bacak(self, M, N, kutu, kat, S, c, H):
        """Etek, şort ve elbisenin altındaki bacak kısaca görünür kalır: boyu bacağın neresinde bittiğinden anlaşılır. Çizme ve ayakkabı kalmaz."""
        if not (S == ETEK or kat in ("elbise", "tesettur") or (kat == "pantolon" and c == 7)): return M
        x0, _, x1, y1 = kutu; alt = min([y1 + .12 * H] + [n[2][1] - .01 * H for n in N if n[0] in (6, 7, 8, 21, 23) and n[2] != kutu and n[1] > .3 and n[2][3] > y1 + .02 * H and n[2][1] > kutu[1] + .3 * (y1 - kutu[1])])
        K = M.copy(); K[int(y1 - .02 * H):max(0, int(alt)), max(0, int(x0)):int(x1)] = True
        return K

    def icsiz(self, im, E, N, kutu, M):
        """Önü açık mont ve cekette içteki gömlek/kazak çıkarılır (satılan ürün değil)"""
        A = lambda b: (b[2] - b[0]) * (b[3] - b[1])
        for n in N:
            if n[0] in (0, 1, 2) and n[1] > .4 and A(n[2]) < .6 * A(kutu) and ortusme(n[2], kutu) > .0:
                m, q, d, dis = self.kes(im, E, n[2]); K = M & ~m
                if q >= .86 and dis <= .25 and K.sum() > .5 * M.sum(): return K
        return M

    def kol_ekle(self, im, E, N, kutu, M):
        """Ürünün kutusundaki kol maskede eksikse eklenir (beyaz tüylü montta gövde ve kollar kayboluyordu)"""
        for k in kollar(N):
            if icinde(k[2], kutu) < .75: continue
            m, q, d, dis = self.kes(im, E, k[2])
            if q >= .8 and dis <= .3 and d > .25: M = M | m
        return M

    def yelek(self, im, E, N, kutu, M):
        """Yelekte içteki giysinin kolları ve alttaki etek ya da pantolon çıkarılır"""
        K = M.copy(); H = M.shape[0]
        for k in kollar(N):
            m, q, d, dis = self.kes(im, E, k[2])
            if q >= .8 and dis <= .3 and (m & M).sum() < .2 * M.sum(): K &= ~m   # büyük parça kol değil, yeleğin yarısıdır
        alt = [n[2][1] for n in N if n[0] in (6, 7, 8) and n[1] > .8 and n[2][1] > kutu[1] + .35 * (min(kutu[3], n[2][3]) - kutu[1])]
        if alt and K[int(min(alt) + .04 * H):].sum() > .25 * K.sum(): K[int(min(alt) + .04 * H):] = False   # az taşan, yeleğin kendi eteğidir
        return K if K.sum() > .3 * M.sum() else M

    def yaka(self, M, N, kutu, ad):
        """Yakası başka renkte ya da kürklü mont ve cekette yakanın çevresi kalır: kürk yaka maskede kayboluyordu"""
        if not re.search(r"(kürk|peluş|shearling)\w* .*(yaka|kapüşon)|(kontrast|kadife|polar) yaka|kapüşon", kucuk(ad)) or any(n[0] == 25 and n[1] > .35 for n in N): return M
        x0, y0, x1, y1 = kutu; g = x1 - x0; b = min(y1 - y0, 1.3 * g); K = M.copy()
        K[max(0, int(y0 - .14 * b)):int(y0 + .2 * b), int(x0 + .2 * g):int(x1 - .2 * g)] = True
        return K

    def birles(self, im, E, kutular, kat):
        W, H = im.size; M = np.zeros((H, W), bool); iyi = True
        for x0, y0, x1, y1 in kutular:
            m, q, d, dis = self.kes(im, E, (x0, y0, x1, y1)); oy, ox = slice(int(y0 + (y1 - y0) * .3), int(y0 + (y1 - y0) * .7) + 1), slice(int(x0 + (x1 - x0) * .3), int(x0 + (x1 - x0) * .7) + 1)
            yari = lambda a, b: float(m[max(0, int(y0)):int(y1), max(0, int(x0 + a * (x1 - x0))):int(x0 + b * (x1 - x0))].mean() or 0); sol, sag = yari(0, .5), yari(.5, 1)
            tek = kat in UST_KAT + ("ceket", "mont") and min(sol, sag) < .3 * max(sol, sag)   # ürünün yalnız yarısı seçilmiş (önü açık ekose gömlek): kutu kullanılır
            if tek or q < .86 or d < (.2 if kat == "aksesuar" else .3) or dis > .25 or (kat != "aksesuar" and m[oy, ox].mean() < .35):
                iyi = False; m = np.zeros((H, W), bool); m[max(0, int(y0)):int(y1) + 1, max(0, int(x0)):int(x1) + 1] = True
            M |= m
        return M, iyi


def ortusme(a, b):
    k = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1])); return k / max(1, (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - k)


def doldur(M, en=.03):
    """Ürünün içinde kalan küçük delikler (cep kapağı, düğme, fermuar) kapanır; büyük boşluk (önü açık ceket, bele konan kol) kalır"""
    H, W = M.shape; s = 200 / max(H, W); w, h = max(2, round(W * s)), max(2, round(H * s))
    g = np.pad(np.asarray(Image.fromarray((M * 255).astype(np.uint8)).resize((w, h), Image.BOX)) > 127, 1); gor = g.copy(); top = g.sum(); K = np.zeros_like(g)
    for y, x in zip(*np.where(~g)):
        if gor[y, x]: continue
        gor[y, x] = True; l = [(y, x)]; i = 0
        while i < len(l):
            a, b = l[i]; i += 1
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < h + 2 and 0 <= d < w + 2 and not gor[c, d]: gor[c, d] = True; l.append((c, d))
        if len(l) < en * top and (0, 0) not in l:
            for a, b in l: K[a, b] = True
    return M | (np.asarray(Image.fromarray((K[1:-1, 1:-1] * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)) > 100)


def kodla(M):
    H, W = M.shape; ys, xs = np.where(M.any(1))[0], np.where(M.any(0))[0]
    if not len(ys): return ""
    x0, x1, y0, y1 = int(np.floor(xs[0] / W * 1000)), int(np.ceil((xs[-1] + 1) / W * 1000)), int(np.floor(ys[0] / H * 1000)), int(np.ceil((ys[-1] + 1) / H * 1000))
    if x1 - x0 < 20 or y1 - y0 < 20: return ""
    pw, ph = (x1 - x0) * W / 1000, (y1 - y0) * H / 1000; g = IZGARA / max(pw, ph); gen, yuk = max(1, round(pw * g)), max(1, round(ph * g))
    k = Image.fromarray((M * 255).astype(np.uint8)).resize((gen, yuk), Image.BOX, box=(x0 * W / 1000, y0 * H / 1000, min(W, x1 * W / 1000), min(H, y1 * H / 1000)))
    d = (np.asarray(k) > 127).ravel(); o, dur, say = bytearray(), False, 0
    for v in d:
        if bool(v) != dur:
            while say >= 255: o.append(255); say -= 255
            o.append(say); dur, say = bool(v), 0
        say += 1
    while say >= 255: o.append(255); say -= 255
    o.append(say)
    return f"{W},{H},{x0},{y0},{x1},{y1},{gen},{yuk}," + base64.b64encode(bytes(o)).decode()
