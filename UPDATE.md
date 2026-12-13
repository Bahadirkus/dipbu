# Dipbu · kampanya güncelleme talimatı

Bu dosya otomatik (zamanlanmış) güncellemenin ve elle güncellemenin kuralıdır. Sadece `data/campaigns.js` değişir; uygulama koduna (`assets/`) dokunulmaz.

## Sıklık
- Sıklık `data/campaigns.js` içindeki `SITE.updateEveryDays` ile zamanlanmış görevin takvimi **aynı** tutulur (1 = her gün, 2 = iki günde bir, 3 = üç günde bir).
- Sitedeki "veriler eski olabilir" uyarısı `updateEveryDays + 1` günü geçince çıkar.

## Adımlar
1. Depoyu güncelle: `git pull --rebase origin main`. Çalışma klasörü: depo kökü (Bahadirkus/dipbu). Site https://dipbu.app adresinde yayında.
2. `node tools/validate.js` çalıştır, uyarıları not et.
3. **Bitenleri sil:** `end` tarihi bugünden önce olan kampanyaları sil. `type:"sezon"` olup `start` tarihi 14 günden eski ve `end` değeri `null` olanları da sil (sezon indirimi takvimde sonsuza kadar kalmasın).
4. **Mağazaları tek tek güncelle** (`BRANDS[k].src` sayfası, sırayla, aynı siteye art arda çok hızlı istek atmadan):
   - Sayfadaki **şu an geçerli** kampanyaları oku: başlık, oran/tutar, kod (yalnızca sayfada açıkça yazıyorsa), bitiş tarihi, kanal (online/mağaza/uygulama), cinsiyet, ürün grubu, kart/üyelik şartı.
   - Yeni kampanyayı ekle, değişeni güncelle.
   - Sayfa güncelse (sayfanın kendi "son kontrol" tarihi en fazla 2 gün önce) ve bizdeki bir kampanya sayfada artık yoksa onu sil.
   - Sayfa açılamadıysa ya da eski bir kopya geldiyse o mağazaya **dokunma**, `checked` tarihini değiştirme; raporda belirt.
   - Başarılı okunan mağazada `checked` = bugün.
5. **Kart ödülleri (`CARD_DEALS`)**: bitenleri sil. Ayın 1–3'ünde bankaların o ayki giyim/kozmetik sektör kampanyalarını kontrol edip ekle (kaynak adresiyle).
6. **Günün en akıllı alışverişi (`TACTICS`)**: adım başlıkları kampanya başlıklarıyla **birebir** aynı olmalı. Başlığı değişen kampanyanın adım başlığını da güncelle. Kampanyası biten taktiği sil. Yeni taktik yalnızca kaynakta birlikte geçerli olduğu açıkça yazıyorsa ("ek indirim", "tüm indirimlere ek") eklenir.
7. `window.DATA_UPDATED` = bugün (İstanbul saatiyle).
8. `node tools/validate.js` → **hata olmamalı**. Hata varsa düzelt; düzeltilemiyorsa yayınlama.
9. `node --check assets/app.js` (kod değişmediyse zaten geçer).
10. `index.html` içindeki `?v=N` (style.css) ve `var V = "N"` değerlerini 1 artır (tarayıcı önbelleği için; ikisi aynı sayı olsun).
11. Commit: yazar `Bahadır Kuş <99639247+Bahadirkus@users.noreply.github.com>`, mesaj `Veri YYYY-MM-DD: +X yeni, -Y biten, Z mağaza okunamadı`. Gönder: `git -c push.negotiate=true push origin main`.

## Veri kuralları (değişmez)
- **Uydurma yok.** Oran, tutar, kod ve tarih yalnızca kaynakta yazıyorsa girilir. Kod sayfada gizliyse ("Kodu göster") kod alanı boş bırakılır.
- Başlık kısa ve kendi cümlemizle yazılır; kaynağın metni kopyalanmaz.
- `prod`: belirli ürün grubu yoksa `["genel"]`. `gen`: belli değilse üç cinsiyet. `channel`: belli değilse `"belirsiz"`.
- Birlikte kullanılamayan kampanyalar asla birleştirilmez.
- Sitede kaynak adı gösterilmez; `src` alanları yalnızca güncelleme içindir.

## Rapor
Her çalışmanın sonunda kısa özet: eklenen / silinen / güncellenen kampanya sayısı, okunamayan mağazalar, doğrulama sonucu, yayınlanan commit.

## Ürünler: "Dipbu'da buldum" (data/products.js)
Kampanyalardan sonra, aynı oturumda yapılır. Amaç: üst segment mağazaların kendi indirim sayfalarından günün en yüksek indirimli ürünlerini seçmek.

1. `data/products.js` içindeki `PRODUCT_SOURCES` adreslerini tek tek oku (WebFetch). İstenecek alanlar: ürün adı, ürünün markası, şimdiki fiyat, eski fiyat, ürün sayfasının tam adresi.
2. **Sayfa bugün ya da dün alınmış olmalı.** WebFetch sonucu "stored copy" notunda daha eski bir tarih gösteriyorsa o mağazayı atla. Okunamayan ya da eski kalan mağazanın önceki ürünlerine dokunma (`seen` tarihi eskiyince uygulama onları kendiliğinden gizler).
3. Başarıyla okunan mağazanın eski ürünlerini sil, yerine bugün gördüklerini yaz. Seçim kuralları:
   - Yalnızca sayfada GÖRÜLEN ürün; fiyat, ad ya da adres uydurulmaz, tahmin edilmez. Ürün adresi yoksa ürün alınmaz.
   - `old > now` ve indirim en az %30. "Sepette" fiyatı varsa `now` olarak liste fiyatı değil sepette fiyatı yazılabilir, ama emin değilsen ürünü alma.
   - Tükendi / yakında yazan ürün alınmaz.
   - Mağaza başına en fazla 8 ürün (iki kaynak sayfası olan mağazada en fazla 10). Aynı modelin renk seçenekleri tek satır.
   - Önce indirimi yüksek ve bilinen modeller; çeşitlilik için aynı kategoriden üst üste çok ürün seçme.
4. Alanlar: `s` mağaza anahtarı, `b` ürünün markası (çok markalı mağazada Nike, Columbia gibi), `n` ad (mağaza adını ve gereksiz tekrarları at), `now`/`old` TL sayı, `u` ürün adresi, `p` kategori anahtarı (campaigns.js PRODUCTS), `g` cinsiyet dizisi (unisex ise kadin ve erkek), `seen` bugünün tarihi.
5. `PRODUCTS_UPDATED` değerini bugüne çek. `node tools/validate.js` ürünleri de denetler; hata varsa products.js değişikliğini geri al, kampanya güncellemesini yine de gönder.
6. Yeni mağaza eklemek: indirim sayfası ürün, iki fiyat ve ürün adresi veriyorsa `PRODUCT_SOURCES`'a ekle (mağaza BRANDS içinde olmalı).
6b. **Görsel (`img`)**: Seçtiğin her ürünün kendi sayfasını WebFetch ile aç; fiyatı orada da doğrula (uyuşmuyorsa ürün sayfasındaki fiyatı yaz, indirim %30'un altına düşüyorsa ürünü alma) ve sayfadaki ana ürün fotoğrafının adresini (og:image ya da ana görsel) `img` alanına yaz. Adres bulunamazsa `img` yazma; uygulama mağaza logosunu gösterir. Görsel dosyası depoya kopyalanmaz, adres uydurulmaz, çok büyük (2000 pikselden geniş) görsel adresi yazılmaz. Dün yazılmış ve ürünü hâlâ listede olan `img` aynen korunabilir.
7. Commit mesajına ekle: `, ürün: N (M mağaza)`.

## Birleşik öneriler (TACTICS): kesin kural
- Birleşim yalnızca, birlikte kullanılabildiği **mağazanın ya da kart/operatörün kendi sayfasında açıkça yazıyorsa** eklenir ("tüm indirimlere ek" gibi). Kupon sitesi, haber ya da tahmin kanıt değildir.
- Her taktikte `proof:{ url, text, checked }` zorunludur. Her gece `url` yeniden okunur; ifade hâlâ sayfadaysa `checked` bugüne çekilir, yoksa taktik silinir. 7 günden eski kanıtlı taktik uygulamada kendiliğinden gizlenir.
- "Varan" oranlar birbiriyle çarpılmaz, toplam oran gösterilmez (`calc.pct` en fazla bir oran içerir).
- Mağazanın kendi sayfası bir kampanyamızla çelişiyorsa (oran, alt limit, tarih) kampanyayı sayfadaki haline getir; sayfada yoksa ve başka doğrulama da yoksa sil.

## Sayfa dosyaları (her veri değişikliğinden sonra, zorunlu)
Sitede her sayfanın kendi adresi ve kendi HTML dosyası vardır (dipbu.app/kuponlar, dipbu.app/marka/boyner, dipbu.app/urun/mont). Adreslerde `#` kullanılmaz.
- Veri dosyaları güncellenip `node tools/validate.js` hatasız geçtikten sonra **`node tools/build-pages.js`** çalıştır. Bu komut kökteki sayfa dosyalarını, `marka/`, `urun/`, `kampanya/`, `taktik/` klasörlerini, `404.html` ve `sitemap.xml` dosyasını baştan yazar; biten kampanyaların sayfaları kendiliğinden silinir.
- `index.html` içindeki `?v=` ve `var V` sayılarını **önce** artır, sonra build-pages çalıştır (sayfalar index.html'den kopyalanır).
- Üretilen dosyalar elle düzenlenmez; hepsi commit'e eklenir (`git add -A`).
- Uygulama içinde bağlantılar `#/...` biçiminde yazılmaya devam eder; site bunları kendisi gerçek adrese çevirir. Yeni bir ekran eklenirse `tools/build-pages.js` içine de sayfası eklenmelidir.
