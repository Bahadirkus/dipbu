"""Ürünün önü açık mı kuralının sınaması (temiz.py): gerçek fotoğraflarda modelin gördüğü kutular, gözle bakılmış cevapla. Model ve ağ gerekmez.
   temiz-test.json satırı: [tür, ad, kutular, zayıf izler, 1 açık · 0 örtülü]"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from temiz import karar
L = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "temiz-test.json"), encoding="utf8")); kaldi = 0
for tur, ad, N, Z, acik in L:
    e = karar(tur, ad, N, Z)
    if (not e) != bool(acik): kaldi += 1; print("KALDI", tur, ad, "beklenen", "açık" if acik else "örtülü", "·", e or "açık")
UST, KISI = [1, .95, .3, .2, .7, .5], [6, .9, .3, .5, .7, .95]
for ad, tamam in {"düz tişört açılır": karar("tisort", "Basic T-Shirt", [UST, KISI], []) == "",
                  "üstünde ceket varsa kapalı": karar("tisort", "Basic T-Shirt", [UST], [[4, .2, .2, .2, .8, .6]]) == "dış giyim",
                  "bilinmeyen tür kapalı": karar("altust", "Takım", [UST], []) == "tür",
                  "ürün görülmezse kapalı": karar("elbise", "Midi Elbise", [UST], []) == "ürün yok"}.items():
    if not tamam: kaldi += 1; print("KALDI", ad)
print("SONUÇ:", f"{kaldi} test KALDI" if kaldi else f"hepsi geçti ({len(L)} fotoğraf)"); sys.exit(1 if kaldi else 0)
