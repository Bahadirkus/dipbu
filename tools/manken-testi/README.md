# Mankende gör kalite turu (B3): test seti, bugünkü talimat ve öneriler

Bu oturumda Worker'a ve test hesabına erişim yoktu; görselleri Bahadır üretip değerlendirdi.

## Önce sonuçları (v161, 20 Aralık, 6 görsel, deneme kodsuz, karışık mod)

| # | Sonuç |
|---|---|
| 1 | Temiz |
| 2 | Ayakkabı küçük fark: ürün alçak dolgu topuklu loafer; düz tabanlı ve deliksiz çizildi |
| 3 | Parçalar doğru; mankenin saçı açık, yüzü farklı, kazak örgüsü değişmiş |
| 4 | Temiz |
| 5 | Temiz (lacivert chino koyu çizildi, doğru) |
| 6 | Temiz |

"Bilinen hatalar" görsel modelinin hatası değil, yuvaya ürün seçiminin hatası: #6'da "Beyaz Dagi Active Mont"un fotoğrafı gri mermer desenli ince kapüşonlu mont (model fotoğrafı doğru çizdi; ürün "beyaz şişme mont" yuvasına seçilmemeliydi). #2'de "Dolgu Topuklu Ayakkabı"nın fotoğrafı neredeyse düz bir loafer. #5 doğru.

## Kararlar (20 Aralık)

1. Talimata renk/tür sıfatı eklenmez (eski öneri 1): ad ile fotoğraf uyuşmadığında model sıfatı çizer, görsel yanıltıcı olur. Doğru olan fotoğraftır.
2. Pano dizilimi ve fotoğraf seçimi değişmez (eski öneri 2 ve 3): iki ürünlü panolar ve mankenli fotoğraflar doğru çizildi.
3. Talimata yalnızca saç satırı eklendi (v162, istem sürümü 7): "The hairstyle stays exactly as in image 0, including how the hair is tied or pulled back; the hair is not let down or restyled."
4. Çocuk mankeni bu sürümde yok; ayrı adım.
5. Yuvaya ürün seçimi v162'de sıkılaştı (tür, renk, nitelik doğrulanmadan aday seçilmez): kod tarafı, `assets/app.js` kombinBul.


## v163: manken kimliği (20 Aralık)

**Kök neden.** Ürün fotoğrafında modelin başı tam (saç, gözler) ve büyükse model sabit mankenin yüzünü ve saçını o modelinkiyle değiştiriyor. Bu, üst ya da dış giyim panoda tek başına olduğunda oluyor (#1 GAP kazak, #5 GAP gömlek, Fred Perry gömlek). #4'te (Hatemoğlu kazak) fotoğrafta baş zaten kesik; #3 ve #6'da üst giyim montla aynı panoda, yüz küçük.

**Düzeltme (istem sürümü 8).** Tek ürünlü üst/dış/ceket panosunda dik fotoğrafın (boy ≥ 1,25 × en) üstten %20'si kırpılır. Ölçüm (12 mağaza, 40 üst giyim fotoğrafı): mankenli fotoğraflarda baş %0–5'te başlıyor, gözler %10–16'da; düz serilmiş fotoğraflarda giysi en erken %21,8'de başlıyor. Kare fotoğraflar (Puma, Sporthink) kırpılmaz. İstemde yeni satır: yüz, baş ve saç yalnızca görsel 0'dan. Girdi sayısı, pano (504×504) ve çıktı (768×1024) aynı; görsel başı maliyet aynı.

**Kabul denemesi.** Aynı ürünlerle ikinci istek önbellekten gelir (ücretsiz, aynı görsel). İkinci bağımsız görsel için iki hesap kullan: test@dipbu.app aksesuarı da gönderir (#1'de atkı, #5'te kemer), başka hesap göndermez; anahtarlar farklı olduğu için ikisi de yeni üretilir. #1 ve #5'te iki görselde de yüz ve saç #3 ve #4'teki mankenle aynı olmalı; #2, #3, #4, #6'da gerileme olmamalı.

| # | v163 panoları | Önce (v162, istem 7) | Sonra (v163, istem 8; üretilince açılır) |
|---|---|---|---|
| 1 | ust:triko | alt:pantolon | ayak:bot | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/c14a6dffb7a58e3ab8ea4ffccc713b51.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/1ad84752251b4d60bc572e1e1f6b0d44.jpg) | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/0cb51b931d6c6b5e188ce62dd0ea9344.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/2c84a04073fe931b0420501f79f4377c.jpg) |
| 2 | tek:elbise | ayak:ayakkabi | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/651dacb755f0765b31b3d4ba0e778a5a.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/651dacb755f0765b31b3d4ba0e778a5a.jpg) | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/ebee258e6da3641ceb6cadd6f7aebb71.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/ebee258e6da3641ceb6cadd6f7aebb71.jpg) |
| 3 | dis:mont+ust:triko | alt:pantolon | ayak:bot | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/525b3564cf2f44b8bedf96be68679775.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/3e9b058dae5422e2a16a6171a5da08b0.jpg) | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/c0d430297793fe2127e5f3e5a6e7600b.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/6b44ac9172587e13f73ae73267f4ec27.jpg) |
| 4 | ust:triko | alt:pantolon | ayak:bot | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/feedde8625561b896accd3c24c5ab772.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/a66c9abb6cf433789e523f994d18dd8a.jpg) | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/a1632c8f3472b70893266720c080d778.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/f1454cdfd6fbab74314ed9a06a5ea95d.jpg) |
| 5 | ust:gomlek | alt:pantolon | ayak:ayakkabi | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/9a369cbd43ace9103b29d343cb9f8136.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/833bf1f84233e5ab93fad2a7d3b19c00.jpg) | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/1e96a3bdf518ae5d597732357452b521.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/32116cad7e92c4b4aab597418e1215f6.jpg) |
| 6 | dis:mont+ust:triko | alt:pantolon | ayak:bot | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/ebc839e921312add5dd92d6aaffc0b00.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/5cbaa36476a8502764ae9fbb5dafceee.jpg) | [aksesuarsız](https://dipbu-api.dipbu-app.workers.dev/manken/aa6b101c38c531adb59d8b8875c76edd.jpg) · [aksesuarlı](https://dipbu-api.dipbu-app.workers.dev/manken/8abdd3a745986a034de50edb6ca69137.jpg) |

"Önce" bağlantılarından yalnızca v162'de üretilmiş olan açılır (deneme kodlu hesapla üretildiyse aksesuarlı olan).

**Aksesuar değerlendirmesi (v163).** Aksesuarlar yalnızca test@dipbu.app hesabında çizilir (atkı, kemer, şapka, saat, kolye, küpe; bu sırayla en çok 2). Yayından sonra bu hesaptan bir kez çıkış yapıp yeniden giriş yap: hesap girişte işaretlenir. Deneme kodu artık aksesuar açmaz. Herkese açılacak türler `api/wrangler.toml` `MANKEN_AKSESUAR`'a yazılır.

## Nasıl üretilir (en çok 40 görsel)

**Önce (v161, yayından önce): 6 görsel — yapıldı, sonuçlar yukarıda**

1. Görseli üreteceğin hesapla giriş yap (sitede Mankende gör üyelik ister). Profil → "Kuponun var mı?" alanına deneme kodunu yaz → "Deneme kodu: sınırsız jeton açıldı." Jeton düşmez. Kod yoksa her görsel 1 jeton.
2. Aşağıdaki tablodan #1'in bağlantısını aç. Panodaki ürünlerin tablodakilerle aynı olduğuna bak. Satıştan kalkan ürünün yerine benzeri gelir; öyleyse not et. 20 Aralık'ta yerel denemede 6 yetişkin bağlantının hepsi v161'de ve v162'de aynı ürünleri açtı.
3. Panoya dokunmadan (Karıştır, Değiştir yok) "Mankende gör"e bas, görseli kaydet: `161-01.jpg`.
4. #2–#6 için aynısı: `161-02` … `161-06`.
5. Çocuk kombinleri (#7–#12): Mankende gör düğmesi çocuk kombininde hiç çıkmıyor (v161 ve v162). Sunucu da yalnızca kadın ve erkek kabul ediyor. Bu kombinler görsel üretmez; segment hatası olarak sayılır (öneri 4).

**Sonra (v162, yayından sonra): 6 görsel (+6 isteğe bağlı)**

6. Aynı hesap ve aynı bağlantılarla Mankende gör → `162-01` … `162-06`. İstem sürümü 7 olduğu için önbellekten eski görsel gelmez.
7. Deneme kodlu hesapta v162 aksesuarları da gönderir (atkı, kemer; en çok 2). Bu görseller B2 değerlendirmesi de olur. Giysi karşılaştırmasında yalnız giysi parçalarına bak.
8. İsteğe bağlı: aksesuarsız "sonra" görseli için deneme kodu olmayan bir hesapla aynı 6 bağlantı → `162a-01` … `162a-06`. Bu görseller jeton harcar.

Toplam 12–18 görsel; 40 sınırının altında. (v162'ye kadar geçerli; v163'te aksesuar deneme kodu yerine test@dipbu.app hesabına bağlı, yukarıda.)

## Değerlendirme listesi (her görsel için)

- Her parça var ve tam bir kez (çift çanta yok)
- Renk doğru
- Tür doğru (topuklu/düz, şişme/ince, uzun/kısa)
- Boydan ve 3:4 kadraj
- Manken segmente uygun (çocuk kombininde çocuk)
- Listede olmayan parça yok
- Yazı/logo bozulması yok

Hataları türe (renk, tür, eksik/fazla parça, kadraj, segment, yazı) ve segmente göre say; her hatada hangi panoda olduğunu ve ürün fotoğrafının ne gösterdiğini (mankenli mi, yalnız ürün mü) not et.

## Sabit test seti (ürünler `set.json`'da)

| # | Segment | Tür | Parçalar (mağaza) | v161 pano dizilimi | Bağlantı |
|---|---|---|---|---|---|
| 1 | Kadın | günlük | kazak (gap); mavi jean (gap); siyah çizme (hotic); atkı (ms) | ust / alt / ayak | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBLYWTEsW4gZ3VubHVrIiwiYyI6ImthZGluIiwiY2MiOiIiLCJvIjoiZ3VubHVrIiwiayI6ImtpcyIsInMiOltbInRyaWtvIiwia2F6YWsiLCIiLCJodHRwczovL2dhcC5jb20udHIva3Jvc2UtYm90bmVjay1raXNhLWthemFrLTc3OTYxNC1rcmVtLyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJwYW50b2xvbiIsIm1hdmkgamVhbiIsIm1hdmkiLCJodHRwczovL2dhcC5jb20udHIvcHJvZHVjdC8zNjM3MDQvIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbImJvdCIsInNpeWFoIMOnaXptZSIsInNpeWFoIiwiaHR0cHM6Ly93d3cuaG90aWMuY29tLnRyL3NpeWFoLWthZGluLWRlcmktc2l5YWgtZGlraXMtZGV0YXlsaS15dW11c2FrLWRva3VsdS1rb3Zib3ktY2l6bWUtMDFib2gzMzY0ODBhMTAwLXAtMzgxMTYiLCIiLCJraXMiLDAsImd1bmx1ayJdLFsiYWtzZXN1YXIiLCJhdGvEsSIsIiIsImh0dHBzOi8vd3d3Lm1hcmtzYW5kc3BlbmNlci5jb20udHIva2FkaW4tZ3JpLWluY2UtY2l6Z2lsaS1wdXNrdWxsdS1hdGtpLTEwMDAwMDAxNzU4OTQ5LyIsIiIsImtpcyIsMCwiZ3VubHVrIl1dfQ) |
| 2 | Kadın | şık | midi elbise (ms); topuklu ayakkabı ⚠ (hotic) | tek / ayak | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBLYWTEsW4gc2lrIiwiYyI6ImthZGluIiwiY2MiOiIiLCJvIjoic2lrIiwiayI6InNpayIsInMiOltbImVsYmlzZSIsIm1pZGkgZWxiaXNlIiwiIiwiaHR0cHM6Ly93d3cubWFya3NhbmRzcGVuY2VyLmNvbS50ci9rYWRpbi1tYXZpLWNpY2VrLWRlc2VubGktdXp1bi1rb2xsdS1taWRpLWVsYmlzZS0xMDAwMDAwMDE2MjIyMC8iLCIiLCJraXMiLDAsInNpayJdLFsiYXlha2thYmkiLCJ0b3B1a2x1IGF5YWtrYWLEsSIsInNpeWFoIiwiaHR0cHM6Ly93d3cuaG90aWMuY29tLnRyL3NpeWFoLWthZGluLWRlcmktc2l5YWgtcHVza3VsbHUtZG9sZ3UtdG9wdWtsdS1heWFra2FiaS0wMWF5aDMwOTc1MGExMDAtcC0xODU3MSIsIiIsImtpcyIsMCwic2lrIl1dfQ) |
| 3 | Kadın | mevsimlik dış giyimli | kazak (gap); mavi jean (gap); siyah çizme (hotic); atkı (jeanslab); mont (jeanslab) | dis+ust / alt / ayak | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBLYWTEsW4gbWV2c2ltbGlrIiwiYyI6ImthZGluIiwiY2MiOiIiLCJvIjoiZ3VubHVrIiwiayI6ImtpcyIsInMiOltbInRyaWtvIiwia2F6YWsiLCIiLCJodHRwczovL2dhcC5jb20udHIva3Jvc2UtYm90bmVjay1raXNhLWthemFrLTc3OTYxNC1rcmVtLyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJwYW50b2xvbiIsIm1hdmkgamVhbiIsIm1hdmkiLCJodHRwczovL2dhcC5jb20udHIvcHJvZHVjdC8zNjM3MDQvIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbImJvdCIsInNpeWFoIMOnaXptZSIsInNpeWFoIiwiaHR0cHM6Ly93d3cuaG90aWMuY29tLnRyL3NpeWFoLWthZGluLWRlcmktc2l5YWgtZGlraXMtZGV0YXlsaS15dW11c2FrLWRva3VsdS1rb3Zib3ktY2l6bWUtMDFib2gzMzY0ODBhMTAwLXAtMzgxMTYiLCIiLCJraXMiLDAsImd1bmx1ayJdLFsiYWtzZXN1YXIiLCJhdGvEsSIsIiIsImh0dHBzOi8vd3d3LmplYW5zbGFiLmNvbS9iZXlhei1sb2dvbHUtdGFzbGkta2FkaW4tYXRraS1wLTM4ODU3MyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJtb250IiwibW9udCIsIiIsImh0dHBzOi8vd3d3LmplYW5zbGFiLmNvbS9tb250LXAtMzcwMDQ2IiwiIiwia2lzIiwwLCJndW5sdWsiXV19) |
| 4 | Erkek | günlük | kazak (hatemoglu); mavi jean (jeanslab); kahverengi bot (ayakkabidunyasi); atkı (hatemoglu) | ust / alt / ayak | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBFcmtlayBndW5sdWsiLCJjIjoiZXJrZWsiLCJjYyI6IiIsIm8iOiJndW5sdWsiLCJrIjoia2lzIiwicyI6W1sidHJpa28iLCJrYXphayIsIiIsImh0dHBzOi8vd3d3LmhhdGVtb2dsdS5jb20va2FodmVyZW5naS1yZWd1bGFyLWZpdC1kdXotYmFsaWtjaS15YWthLWtsYXNpay15dW4tdHJpa28ta2F6YWstcC0zNDIzMTAyMmEwMTAtMzUxIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbInBhbnRvbG9uIiwibWF2aSBqZWFuIiwibWF2aSIsImh0dHBzOi8vd3d3LmplYW5zbGFiLmNvbS8yMDIzLWQtZmluaXRpdmUta295dS1tYXZpLWVya2VrLXJlZ3VsYXItamVhbi1wYW50b2xvbi1wLTM3NzE3NSIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJib3QiLCJrYWh2ZXJlbmdpIGJvdCIsImthaHZlIiwiaHR0cHM6Ly93d3cuYXlha2thYmlkdW55YXNpLmNvbS50ci9wcm92b3Eta2FodmUtZGVyaS1lcmtlay1ib3QtNTEyOTQwMDAzMTA0MyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJha3Nlc3VhciIsImF0a8SxIiwiIiwiaHR0cHM6Ly93d3cuaGF0ZW1vZ2x1LmNvbS9ncmkta2dyaS1kZXNlbmxpLWF0a2ktcC0xMjExMjAyM2EwMDEtZ2tnciIsIiIsImtpcyIsMCwiZ3VubHVrIl1dfQ) |
| 5 | Erkek | şık | açık mavi gömlek (gap); bej chino pantolon ⚠ (sporthink); kahverengi loafer (jeanslab); kahverengi deri kemer (hotic) | ust / alt / ayak | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBFcmtlayBzaWsiLCJjIjoiZXJrZWsiLCJjYyI6IiIsIm8iOiJzaWsiLCJrIjoic2lrIiwicyI6W1siZ29tbGVrIiwiYcOnxLFrIG1hdmkgZ8O2bWxlayIsIm1hdmkiLCJodHRwczovL2dhcC5jb20udHIvcmVsYXhlZC1zdHJhaWdodC1oZW0tZmxhbm5lbC1nb21sZWstOTEwMjEzLWFjaWstbWF2aS8iLCIiLCJraXMiLDAsInNpayJdLFsicGFudG9sb24iLCJiZWogY2hpbm8gcGFudG9sb24iLCJiZWoiLCJodHRwczovL3d3dy5zcG9ydGhpbmsuY29tLnRyL2xldmlzLWxvb3NlLWZpdC1lcmtlay1zaXlhaC1wYW50b2xvbi0zNTU0OC0wMDAzIiwiIiwia2lzIiwwLCJzaWsiXSxbImF5YWtrYWJpIiwia2FodmVyZW5naSBsb2FmZXIiLCJrYWh2ZSIsImh0dHBzOi8vd3d3LmplYW5zbGFiLmNvbS9rYWh2ZXJlbmdpLWVya2VrLWRlcmktbG9hZmVyLWFsc3Rvbi1wZW5ueS1wLTM3NTA5OCIsIiIsImtpcyIsMCwic2lrIl0sWyJha3Nlc3VhciIsImthaHZlcmVuZ2kgZGVyaSBrZW1lciIsImthaHZlIiwiaHR0cHM6Ly93d3cuaG90aWMuY29tLnRyL3RhYmEtZXJrZWstZGVyaS10YWJhLWtlbWVyLTA2a2VoMjY5NDIwYTM3MC1wLTg5MTUiLCIiLCJraXMiLDAsInNpayJdXX0) |
| 6 | Erkek | mevsimlik dış giyimli | kazak (hatemoglu); mavi jean (jeanslab); kahverengi bot (ayakkabidunyasi); atkı (hatemoglu); mont ⚠ (dagi) | dis+ust / alt / ayak | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBFcmtlayBtZXZzaW1saWsiLCJjIjoiZXJrZWsiLCJjYyI6IiIsIm8iOiJndW5sdWsiLCJrIjoia2lzIiwicyI6W1sidHJpa28iLCJrYXphayIsIiIsImh0dHBzOi8vd3d3LmhhdGVtb2dsdS5jb20va2FodmVyZW5naS1yZWd1bGFyLWZpdC1kdXotYmFsaWtjaS15YWthLWtsYXNpay15dW4tdHJpa28ta2F6YWstcC0zNDIzMTAyMmEwMTAtMzUxIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbInBhbnRvbG9uIiwibWF2aSBqZWFuIiwibWF2aSIsImh0dHBzOi8vd3d3LmplYW5zbGFiLmNvbS8yMDIzLWQtZmluaXRpdmUta295dS1tYXZpLWVya2VrLXJlZ3VsYXItamVhbi1wYW50b2xvbi1wLTM3NzE3NSIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJib3QiLCJrYWh2ZXJlbmdpIGJvdCIsImthaHZlIiwiaHR0cHM6Ly93d3cuYXlha2thYmlkdW55YXNpLmNvbS50ci9wcm92b3Eta2FodmUtZGVyaS1lcmtlay1ib3QtNTEyOTQwMDAzMTA0MyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJha3Nlc3VhciIsImF0a8SxIiwiIiwiaHR0cHM6Ly93d3cuaGF0ZW1vZ2x1LmNvbS9ncmkta2dyaS1kZXNlbmxpLWF0a2ktcC0xMjExMjAyM2EwMDEtZ2tnciIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJtb250IiwibW9udCIsIiIsImh0dHBzOi8vd3d3LmRhZ2kuY29tLnRyL3Byb2R1Y3RzL2JleWF6LWRhZ2ktYWN0aXZlLW1vbnQtMjJzbTc4MDAxYmRfYnkiLCIiLCJraXMiLDAsImd1bmx1ayJdXX0) |
| 7 | Kız çocuk | günlük | sweatshirt (dagi); jean (gap); bot (puma) | yok (çocuk) | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBLxLF6IMOnb2N1ayBndW5sdWsiLCJjIjoiY29jdWsiLCJjYyI6ImtpeiIsIm8iOiJndW5sdWsiLCJrIjoia2lzIiwicyI6W1sic3dlYXQiLCJzd2VhdHNoaXJ0IiwiIiwiaHR0cHM6Ly93d3cuZGFnaS5jb20udHIvcHJvZHVjdHMvZWtydS1iYXNraWxpLXN3ZWF0LTIxd2cxMTAxNGdiX2VrIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbInBhbnRvbG9uIiwiamVhbiIsIm1hdmkiLCJodHRwczovL2dhcC5jb20udHIvYXlpLWNlcC1kZW5pbS1zYWxvcGV0LTg5NzczMi1tYXZpLyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJib3QiLCJib3QiLCIiLCJodHRwczovL3RyLnB1bWEuY29tL211bHRpZmxleC0yLWNvY3VrLWJvdHUtNDAyODQ3LTAxLmh0bWwiLCIiLCJraXMiLDAsImd1bmx1ayJdXX0) |
| 8 | Kız çocuk | şık | elbise (dagi); babet (ms) | yok (çocuk) | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBLxLF6IMOnb2N1ayBzaWsiLCJjIjoiY29jdWsiLCJjYyI6ImtpeiIsIm8iOiJzaWsiLCJrIjoic2lrIiwicyI6W1siZWxiaXNlIiwiZWxiaXNlIiwiIiwiaHR0cHM6Ly93d3cuZGFnaS5jb20udHIvcHJvZHVjdHMvbGFjaXZlcnQtcG9sby15YWthLWJhc2tpLWRldGF5bGkta29sZWotZWxiaXNlc2ktMjN3Zzg2MDMwdGFfMzM3IiwiIiwia2lzIiwwLCJzaWsiXSxbImF5YWtrYWJpIiwiYmFiZXQiLCIiLCJodHRwczovL3d3dy5tYXJrc2FuZHNwZW5jZXIuY29tLnRyL3Byb2R1Y3QvNzk0Mjc5LyIsIiIsImtpcyIsMCwic2lrIl1dfQ) |
| 9 | Kız çocuk | mevsimlik dış giyimli | sweatshirt (dagi); jean (gap); bot (puma); mont (ms) | yok (çocuk) | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBLxLF6IMOnb2N1ayBtZXZzaW1saWsiLCJjIjoiY29jdWsiLCJjYyI6ImtpeiIsIm8iOiJndW5sdWsiLCJrIjoia2lzIiwicyI6W1sic3dlYXQiLCJzd2VhdHNoaXJ0IiwiIiwiaHR0cHM6Ly93d3cuZGFnaS5jb20udHIvcHJvZHVjdHMvZWtydS1iYXNraWxpLXN3ZWF0LTIxd2cxMTAxNGdiX2VrIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbInBhbnRvbG9uIiwiamVhbiIsIm1hdmkiLCJodHRwczovL2dhcC5jb20udHIvYXlpLWNlcC1kZW5pbS1zYWxvcGV0LTg5NzczMi1tYXZpLyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJib3QiLCJib3QiLCIiLCJodHRwczovL3RyLnB1bWEuY29tL211bHRpZmxleC0yLWNvY3VrLWJvdHUtNDAyODQ3LTAxLmh0bWwiLCIiLCJraXMiLDAsImd1bmx1ayJdLFsibW9udCIsIm1vbnQiLCIiLCJodHRwczovL3d3dy5tYXJrc2FuZHNwZW5jZXIuY29tLnRyL3Byb2R1Y3QvNzc4MzczLyIsIiIsImtpcyIsMCwiZ3VubHVrIl1dfQ) |
| 10 | Erkek çocuk | günlük | sweatshirt (dagi); jean (gap); bot (sporthink) | yok (çocuk) | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBFcmtlayDDp29jdWsgZ3VubHVrIiwiYyI6ImNvY3VrIiwiY2MiOiJlcmtlayIsIm8iOiJndW5sdWsiLCJrIjoia2lzIiwicyI6W1sic3dlYXQiLCJzd2VhdHNoaXJ0IiwiIiwiaHR0cHM6Ly93d3cuZGFnaS5jb20udHIvcHJvZHVjdHMvZWtydS1iYXNraWxpLXN3ZWF0LTIxd2cxMTAxNGdiX2VrIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbInBhbnRvbG9uIiwiamVhbiIsIm1hdmkiLCJodHRwczovL2dhcC5jb20udHIvYXlpLWNlcC1kZW5pbS1zYWxvcGV0LTg5NzczMi1tYXZpLyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJib3QiLCJib3QiLCIiLCJodHRwczovL3d3dy5zcG9ydGhpbmsuY29tLnRyL3B1bWEtZXZvbHZlLTIwLWJvb3QtcHVyZXRleC1wcy1jb2N1ay1tYXZpLWJvdC0zMTM4MTEwMiIsIiIsImtpcyIsMCwiZ3VubHVrIl1dfQ) |
| 11 | Erkek çocuk | şık | gömlek (gap); chino pantolon (ms); sneaker (ms) | yok (çocuk) | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBFcmtlayDDp29jdWsgc2lrIiwiYyI6ImNvY3VrIiwiY2MiOiJlcmtlayIsIm8iOiJzaWsiLCJrIjoic2lrIiwicyI6W1siZ29tbGVrIiwiZ8O2bWxlayIsIiIsImh0dHBzOi8vZ2FwLmNvbS50ci9raWRzLXRleHR1cmVkLXZhY2F5LWdvbWxlay04ODQxOTEtbGFjaXZlcnQvIiwiIiwia2lzIiwwLCJzaWsiXSxbInBhbnRvbG9uIiwiY2hpbm8gcGFudG9sb24iLCIiLCJodHRwczovL3d3dy5tYXJrc2FuZHNwZW5jZXIuY29tLnRyL2Vya2VrLWNvY3VrLWxhY2l2ZXJ0LXBhbXVrbHUtY2hpbm8tcGFudG9sb24tNi0xNi15YXMtNTY0NjQ3MjgxNi8iLCIiLCJraXMiLDAsInNpayJdLFsiYXlha2thYmkiLCJzbmVha2VyIiwiIiwiaHR0cHM6Ly93d3cubWFya3NhbmRzcGVuY2VyLmNvbS50ci9rYWh2ZXJlbmdpLWNocmlzdG1hc3B1ZGRwcmFtLTEwMDAwMDAxNDQ4MDUwLyIsIiIsImtpcyIsMCwic2lrIl1dfQ) |
| 12 | Erkek çocuk | mevsimlik dış giyimli | sweatshirt (dagi); jean (gap); bot (sporthink); mont (ms) | yok (çocuk) | [aç](https://dipbu.app/ai?kombin=eyJ0IjoiTWFua2VuIHRlc3RpOiBFcmtlayDDp29jdWsgbWV2c2ltbGlrIiwiYyI6ImNvY3VrIiwiY2MiOiJlcmtlayIsIm8iOiJndW5sdWsiLCJrIjoia2lzIiwicyI6W1sic3dlYXQiLCJzd2VhdHNoaXJ0IiwiIiwiaHR0cHM6Ly93d3cuZGFnaS5jb20udHIvcHJvZHVjdHMvZWtydS1iYXNraWxpLXN3ZWF0LTIxd2cxMTAxNGdiX2VrIiwiIiwia2lzIiwwLCJndW5sdWsiXSxbInBhbnRvbG9uIiwiamVhbiIsIm1hdmkiLCJodHRwczovL2dhcC5jb20udHIvYXlpLWNlcC1kZW5pbS1zYWxvcGV0LTg5NzczMi1tYXZpLyIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJib3QiLCJib3QiLCIiLCJodHRwczovL3d3dy5zcG9ydGhpbmsuY29tLnRyL3B1bWEtZXZvbHZlLTIwLWJvb3QtcHVyZXRleC1wcy1jb2N1ay1tYXZpLWJvdC0zMTM4MTEwMiIsIiIsImtpcyIsMCwiZ3VubHVrIl0sWyJtb250IiwibW9udCIsIiIsImh0dHBzOi8vd3d3Lm1hcmtzYW5kc3BlbmNlci5jb20udHIvcHJvZHVjdC83NzgzNzMvIiwiIiwia2lzIiwwLCJndW5sdWsiXV19) |

⚠ bilinen hata: #2 dolgu topuklu ayakkabı düz çizildi, #5 lacivert (koyu mavi) chino açık mavi çizildi, #6 Beyaz Dagi Active Mont gri desenli ince mont çizildi.

Renk ve tür doğruluğu ürünün kendi fotoğrafına göre değerlendirilir, panodaki parça etiketine göre değil: #5'te etiket "bej chino pantolon", sabitlenen ürün koyu renkli "Chino Loose Fit Erkek Lacivert Pantolon".

## Bugünkü talimat (v161, istem sürümü 6)

Model: Workers AI FLUX.2 [klein] 4B. Girdi: görsel 0 = sabit manken (378×504), görsel 1–3 = ürün panoları (504×504; bir panoda 1 ya da 2 ürün yan yana). Çıktı 768×1024. Talimat İngilizce; ürün adları Türkçe parantez içinde gider.

### #1 Kadın · gunluk

```
Fashion catalog photo edit. Image 0 shows the woman who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, relaxed standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. Remove all of the person's original clothing and dress the person only in these products: image 1 shows the knit sweater (Krem Kroşe Botneck Kısa Kazak); image 2 shows the trousers (Açık Mavi Low Rise UltraSoft '90s Loose Jean Pantolon); image 3 shows the boots (Kadın Deri Siyah Dikiş Detaylı Yumuşak Dokulu Kovboy Çizme). Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length, fit and cut. Ignore any person, mannequin or background in the product images. The person is fully and modestly clothed. Do not add anything that is not in the product images: no sunglasses, glasses, hat, jewellery, necklace, watch, belt, scarf, tie, extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.
```

### #2 Kadın · sik

```
Fashion catalog photo edit. Image 0 shows the woman who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, relaxed standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. Remove all of the person's original clothing and dress the person only in these products: image 1 shows the dress (Çiçek Desenli Uzun Kollu Midi Elbise); image 2 shows the shoes (Kadın Deri Siyah Püsküllü Dolgu Topuklu Ayakkabı). Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length, fit and cut. Ignore any person, mannequin or background in the product images. The person is fully and modestly clothed. Do not add anything that is not in the product images: no sunglasses, glasses, hat, jewellery, necklace, watch, belt, scarf, tie, extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.
```

### #3 Kadın · mevsimlik

```
Fashion catalog photo edit. Image 0 shows the woman who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, relaxed standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. Remove all of the person's original clothing and dress the person only in these products: image 1 shows the coat (MONT) on the left and the knit sweater (Krem Kroşe Botneck Kısa Kazak) on the right; image 2 shows the trousers (Açık Mavi Low Rise UltraSoft '90s Loose Jean Pantolon); image 3 shows the boots (Kadın Deri Siyah Dikiş Detaylı Yumuşak Dokulu Kovboy Çizme). Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length, fit and cut. Ignore any person, mannequin or background in the product images. The jacket or coat is worn over the top. The person is fully and modestly clothed. Do not add anything that is not in the product images: no sunglasses, glasses, hat, jewellery, necklace, watch, belt, scarf, tie, extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.
```

### #4 Erkek · gunluk

```
Fashion catalog photo edit. Image 0 shows the man who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, relaxed standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. Remove all of the person's original clothing and dress the person only in these products: image 1 shows the knit sweater (Tüylenme Yapmayan Yünlü Balıkçı Yaka Comfort Fit Tütün Kazak); image 2 shows the trousers (2023 D-FINITIVE KOYU MAVİ ERKEK REGULAR JEAN PANTOLON); image 3 shows the boots (Kahve Deri Erkek Bot). Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length, fit and cut. Ignore any person, mannequin or background in the product images. The person is fully and modestly clothed. Do not add anything that is not in the product images: no sunglasses, glasses, hat, jewellery, necklace, watch, belt, scarf, tie, extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.
```

### #5 Erkek · sik

```
Fashion catalog photo edit. Image 0 shows the man who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, relaxed standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. Remove all of the person's original clothing and dress the person only in these products: image 1 shows the shirt (Açık Mavi Relaxed Straight-Hem Flannel Gömlek); image 2 shows the trousers (Chino Loose Fit Erkek Lacivert Pantolon); image 3 shows the shoes (KAHVERENGİ ERKEK DERİ LOAFER ALSTON PENNY). Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length, fit and cut. Ignore any person, mannequin or background in the product images. The person is fully and modestly clothed. Do not add anything that is not in the product images: no sunglasses, glasses, hat, jewellery, necklace, watch, belt, scarf, tie, extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.
```

### #6 Erkek · mevsimlik

```
Fashion catalog photo edit. Image 0 shows the man who is the model. Keep exactly this same person from image 0: same face, hair, skin tone, body, relaxed standing pose facing the camera, full-body framing from the top of the head to the feet, and the same plain light grey studio background and soft lighting. Remove all of the person's original clothing and dress the person only in these products: image 1 shows the coat (Beyaz Dagi Active Mont) on the left and the knit sweater (Tüylenme Yapmayan Yünlü Balıkçı Yaka Comfort Fit Tütün Kazak) on the right; image 2 shows the trousers (2023 D-FINITIVE KOYU MAVİ ERKEK REGULAR JEAN PANTOLON); image 3 shows the boots (Kahve Deri Erkek Bot). Copy every product faithfully from its reference image: same colour, pattern, print, logo, fabric texture, length, fit and cut. Ignore any person, mannequin or background in the product images. The jacket or coat is worn over the top. The person is fully and modestly clothed. Do not add anything that is not in the product images: no sunglasses, glasses, hat, jewellery, necklace, watch, belt, scarf, tie, extra layer or visible undershirt. Photorealistic, sharp focus, no text, no watermark.
```

## Kök neden adayları (görselle doğrulanacak)

1. **Renk ve tür sözcükleri Türkçe kalıyor.** Talimatta ürün yalnızca Türkçe adıyla geçiyor: "coat (Beyaz Dagi Active Mont)", "trousers (Chino Loose Fit Erkek Lacivert Pantolon)", "shoes (Kadın Deri Siyah Püsküllü Dolgu Topuklu Ayakkabı)". Model "beyaz/lacivert/dolgu topuk" sözcüklerini İngilizce talimat kadar güçlü okumayabiliyor; renk ve tür yalnızca küçük referans görselden çıkarılıyor.
2. **Panoda küçük kalan ürün.** İki ürünlü panoda her ürün 248×496'ya sığdırılıyor: #6'da mont kazakla aynı panoda. Topuk ve şişme dokusu gibi ayrıntı küçük görselde kayboluyor.
3. **Ürün fotoğrafının seçimi.** Mağazanın ilk fotoğrafı gidiyor (Dagi'de `_1.webp`). İlk fotoğraf mankenli ya da arkadan çekilmişse model mankenin öteki giysisinden renk alabiliyor; talimat "ignore any person" dese de.
4. **Segment.** Çocuk mankeni yok; çocuk kombinleri hiç gösterilemiyor.

## İlk öneriler (19–20 Aralık; kararlar yukarıda, 1–3 uygulanmadı)

1. **İngilizce renk ve tür:** ürün satırına katalogdaki renk alanından (`rk`) ve türden (`urunTS`) İngilizce sıfat ekle: "the **white puffer** coat (Beyaz Dagi Active Mont)", "the **navy chino** trousers (…)", "the **black wedge-heel** shoes (…)"; ayakkabıda "keep the same heel type and height". Veri zaten katalogda; talimat uzunluğu ücretlendirilmez.
2. **Ayrıntılı ürüne tek pano:** pano sayısı aynı kalacak şekilde dış giyimi (mont) üstle değil tek başına, üstü altla aynı panoya koy (ust+alt yan yana, mont tek). Referans görsel sayısı değişmez.
3. **Fotoğraf seçimi:** mağaza detay dosyasındaki fotoğraflardan yalnız ürünün göründüğünü (beyaz zemin) önce seç; testte "mankenli/yalnız ürün" notu bu kararı verir.
4. **Çocuk mankeni:** kız ve erkek çocuk için sabit manken (yetişkinle aynı yol: `GET /manken/taban/<cins>/<1-8>.jpg` adayları bir kez üretilir, sen birini seçersin; tek seferlik ≈ 16 × $0.0011 ≈ $0.02: manken adayında girdi görseli yok, yalnızca çıktı). Görsel başına maliyet aynı. Aday seçimi senin bakmanı gerektirdiği için bu oturumda yapılmadı.
5. **Aksesuar:** v162'de aksesuar deneme kodlu cihazda çiziliyor; güvenilir çizilen türleri `api/wrangler.toml` `MANKEN_AKSESUAR`'a öncelik sırasıyla yaz (ör. `sapka,kemer`), en çok sayıyı `MANKEN_AKS_EN_COK`'a.

## Günün kombini görselinin denetimi (23 Aralık 2026)
Set adı `denetim` ile başlarsa `olcum.mjs` canlıdaki yolu izler: ürün fotoğrafı tarifi → üretim → görselin tarifi → kıyas (`api/denetim.js`). `tohum: var` üretmeden `gorsel/<id>.jpg` dosyalarını denetler
(elle konmuş `fark` alanıyla karşılaştırılır; görseller ölçümden sonra depodan silinir).
- Neden uymuyordu: kaban fotoğrafı pantolonla yarım panoda küçük kalıyor, istemde boy, yaka ve düğme yazmıyordu. 22 kombinin 20'si denetimden geçmiyordu.
- Kaban kendi panosunda + fotoğraftan okunan biçim istemde: yayına girecek haftanın 14 kombininden 10'u ilk görselde geçti.
- Denetimin kaçırdığı: geçen 24 görselin 5'inde küçük fark vardı (3'ü aynı montun saks mavisi soluk, bir yaka biçimi, bir renk tonu). Yani yanlış "uyuyor" oranı yaklaşık 5'te 1.
  Saks/kobalt sonradan isteme "royal blue" diye yazıldı; etkisi ayrıca ölçülmedi.

## Mağaza mağaza deneme ve marka amblemi (25 Aralık 2026)
- `is: magaza`: her mağazadan 6 fotoğraf, Cloudflare'in ağından. `is: gunluk`: canlıdaki hataların sayımı. İkisi de model çağırmaz.
- Slazenger, Worker'dan gelen her isteği 406 ile reddediyor (0/6), GitHub'dan geleni kabul ediyor (20/20). Bahadır'ın onayıyla (26 Aralık) fotoğrafları depodan okunur (`DEPO_MAGAZA`; sitede `DEPO_SUNUCU`). Mağaza orada da art arda 10 kez reddederse araç durur.
- Filtre (3030) büyük marka amblemini geçirmiyor: 19 markalı üründen 8'i üç denemede de takıldı. İkinci denemeden sonra amblemsiz istenince 8'in 8'i, ayrıca yeni 23 ürünün 23'ü çıktı. Üç parçası da markalı kombin yine takılabiliyor (4'te 1). Set: `set-filtre.json`.

## 26 Aralık 2026: model mi, girdi mi (4B ve 9B yan yana)

- `set-model.json` (36 ürün/kombin, aynı girdi ve tohum): 4B'de 6, 9B'de 6 yanlış. 9B'nin üçü ve 4B'nin biri bizim kesimimizden: önü açık hırka, sweatshirt ve
  gömlekte YOLOS'un en emin olduğu kutu içteki atletti; yarasa kol, kürk yaka ve yelekte ürün eksik ya da fazla kesiliyordu. Düzeltmeden sonra 4B 5, 9B 4.
- `set-girdi.json` (m1-m10: "e" eski, "y" yeni maske, 4B): 5 yanlış → 0 (birinde fermuar çizilmedi).
- `set-renk.json` (Koton, yalnız yakası ve kol bandı yeşil sweatshirt): kesim doğru, hata modelden. 4B 12 denemede 5 yanlış, 9B 12 denemede 0.
  İşe yaramadı: düz ürün fotoğrafı (8'de 5 yanlış), renk yerlerini yazan iki istem cümlesi (8'de 1 ve 2, ama başka üründe yeni hata). İsteme eklenmedi.
- Görsel başına: 4B ≈ $0,0013, 9B ≈ $0,0165 (12 kat). Süre: 4B 1,7-4 sn, 9B 2,2-4,6 sn.
