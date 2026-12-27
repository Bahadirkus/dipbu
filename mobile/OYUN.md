# Prova (sürüm 282)

Kullanıcının gördüğü ad "Prova"dır, hiçbir ekranda "oyun" yazmaz. Kodda ve dosya adlarında `oyun` kalır.

Oyun ayrı bir projede ("Dipbu Game") yapılır, uygulamaya hazır klasör olarak girer. Kod: `assets/app.js` "Prova" bölümü.
Deneme: `node tools/oyun-testi.mjs` (yer tutucu oyun: `tools/oyun-deneme/index.html`).

## Pakete koymak
1. Oyunun klasörü olduğu gibi `mobile/oyun/` olur (girişi `mobile/oyun/index.html`).
2. `cd mobile && npm run ios`: build-www.js onu `www/assets/oyun/` altına kopyalar, "oyun pakete girdi: … MB" yazar ve düğme görünür.
   Klasör yoksa "oyun yok" yazar, düğme de çıkmaz. Sitede hiçbir zaman çıkmaz.

## Oyunun uyacağı kurallar
- Göreli yollar, ASCII ve uzantılı dosya adları. İnternete istek yok. `history`, `location` değişmez. Kayıt anahtarı `ir-oyun-` ile başlar, başka `ir-` anahtarı okunmaz.
- Dikey ekran. Sağ üstte (güvenli alanın altında) 56x56 px boş kalır: kapatma düğmesi uygulamanındır.
- Paketteki fiyat gösterilmez. Yalnız `urunler` cevabındaki `yazi` gösterilir; `yok` gelen ürün gizlenir, `bilinmiyor` gelende fiyat yazılmaz.
- Avatar, bedenler ve yüz noktaları saklanmaz, dışarı gönderilmez.

## Mesajlar (`postMessage`, hepsinde `dipbu: 1`)
Oyundan uygulamaya:
- `{tip:"hazir"}` yüklenince. 30 saniyede gelmezse "Prova açılamadı" çıkar.
- `{tip:"kapat"}`
- `{tip:"urun", u, s, p}` ürün sayfasını açar; geri gelince oyun kaldığı yerden sürer.
- `{tip:"urunler", l:[{u, s, p}]}` en çok 60. `u` ürün adresi, `s` mağaza, `p` kategori: `data/products.js` alanları.

Uygulamadan oyuna:
- `{tip:"basla", avatar, cins, beden, mp, guvenli}`
  - `avatar`: `null` (oyunun kendi mankeni) ya da `{resim:"data:image/jpeg;base64,…", cins:"kadin"|"erkek"}`. Boydan, önden, düz açık gri zemin.
  - `beden`: yalnız kayıtlıysa, `{giyim:["M","38"], ayakkabi:["39"]}`. Üst / alt ayrımı kayıtta yoktur.
  - `mp`: yüz tanıma dosyalarının yeri (`../mp/`: `vision_bundle.mjs`, `wasm/`, `face_landmarker.task`).
  - `guvenli`: `{ust, alt}` piksel.
- `{tip:"urunler", l:[{u, durum:"var"|"yok"|"bilinmiyor", fiyat, yazi, sepette}]}`
- `{tip:"dur"}`, `{tip:"devam"}`: ses ve çizim durur, sürer.
