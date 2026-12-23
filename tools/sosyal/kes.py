"""Mankeni stüdyo zemininden ayırır: python3 kes.py <isnet.onnx> <girdi.jpg> <çıktı.png>
Model: isnet-general-use (rembg sürümleri, Apache 2.0). Çıktı saydam zeminli PNG'dir ve girdinin iki katı boydadır.
Kesim güvenilir değilse 3 koduyla biter ve dosya yazmaz; gönderi o gün kombinsiz seçilir (bozuk görsel paylaşılmaz)."""
import sys
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter
from scipy import ndimage as nd

model, girdi, cikti = sys.argv[1:4]
s = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
im = Image.open(girdi).convert("RGB")
c = np.asarray(im).astype("f4")
h, w = c.shape[:2]


def maske(resim):
    x = np.asarray(resim.resize((1024, 1024), Image.LANCZOS)).astype("f4")
    x = x / x.max() - .5
    y = s.run(None, {s.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
    y = (y - y.min()) / (y.max() - y.min())
    return np.asarray(Image.fromarray((y * 255).astype("u1")).resize(resim.size, Image.LANCZOS)).astype("f4") / 255


a = np.clip((maske(im) - .12) / .76, 0, 1)
# Tek gövde kalır; içindeki yarı saydam yerler doldurulur
m = a > .28
l, n = nd.label(m)
if not n:
    sys.exit(3)
alan = nd.sum(m, l, range(1, n + 1))
m = l == 1 + int(np.argmax(alan))
a[nd.binary_erosion(m, iterations=2)] = 1
a[~nd.binary_dilation(m, iterations=2)] = 0

# Denetim: ayakta, baştan ayağa, kadraja sığan tek kişi beklenir. Kaybolan büyük parça, yarım gövde ya da kopan ayak kesimi geçersiz kılar
satir, sutun = np.where(m.any(1))[0], np.where(m.any(0))[0]
ust, alt, sol, sag = satir[0] / h, satir[-1] / h, sutun[0] / w, sutun[-1] / w
oran, kayip = m.mean(), 1 - alan.max() / alan.sum()
belirsiz = ((a > .1) & (a < .9)).sum() / m.sum()
print(f"kesim: üst {ust:.2f} alt {alt:.2f} sol {sol:.2f} sağ {sag:.2f} alan {oran:.2f} kayıp {kayip:.3f} belirsiz {belirsiz:.3f}")
if not (.005 < ust < .16 and .88 < alt < .995 and sol > .03 and sag < .97 and .12 < oran < .45 and kayip < .02 and belirsiz < .06):
    sys.exit(3)

# Kenar piksellerine karışmış stüdyo grisi çıkarılır
t = np.linspace(0, 1, w)[None, :, None]
zemin = c[:, :20].mean(1)[:, None] * (1 - t) + c[:, -20:].mean(1)[:, None] * t
k = np.clip(a, .35, 1)[..., None]
f = np.clip((c - zemin * (1 - k)) / k, 0, 255)
Image.fromarray(np.dstack([f, a * 255]).astype("u1"), "RGBA").resize((w * 2, h * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 60, 2)).save(cikti)
