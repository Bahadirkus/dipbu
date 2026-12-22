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

## Ürünler ("Dipbu'da buldum", data/products.js)
**Bu dosyayı gece güncellemesi DEĞİŞTİRMEZ.** Ürünler ve stoktaki bedenler GitHub'daki otomatik işle yenilenir:
- `.github/workflows/products.yml` günde 4 kez (İstanbul 01:17, 07:17, 13:17, 19:17) `node tools/scrape/run.js` çalıştırır. Bu komut `tools/scrape/stores.json` içindeki her mağazanın herkese açık ürün listesini `tools/collect.js` ile okur (ad, iki fiyat, ürün adresi, fotoğraf adresi, **stokta olan bedenler**), `tools/build-products.js` ile `data/products.js` dosyasını yazar, doğrular, sayfa dosyalarını yeniler ve yayınlar.
- Okunamayan ya da 10'dan az ürün dönen mağaza atlanır, eski ürünlerine dokunulmaz; uygulama `seen` tarihi eski olan ürünleri kendiliğinden gizler. Her çalışmanın özeti `tools/scrape/last-run.json` dosyasındadır: bir mağaza art arda atlanıyorsa indirim sayfasının adresi değişmiştir, `stores.json` içindeki `list` güncellenir.
- Kurallar: en az %30 indirim; ürün sayfası okunamayan, stokta bedeni kalmayan, cinsiyeti ya da kategorisi anlaşılamayan ürün alınmaz; fiyat, ad, adres, beden asla tahmin edilmez; yaş aralığı yalnızca etiketinde yaş yazan (ya da çocuk giyimde 5/6 biçimindeki) bedenlerden çıkarılır.
- Yeni mağaza eklemek: mağaza BRANDS içinde olmalı; `stores.json`'a satır eklenir (`type`: akinon ya da shopify). Liste fiyatında indirim göstermeyen (indirimi sepette uygulayan) mağazalar alınamaz.
- Ürün detayı ve sepet: karta dokununca `/dipbu?p=<kimlik>` açılır (kimlik ürünün mağazadaki adresinden türetilir, ayrı dosya üretilmez). Detayda yalnızca veride olan bilgi gösterilir: fotoğraf, ad, fiyatlar, stoktaki bedenler, son okuma anı. Sepet (`/sepet`) yalnızca cihazda tutulur; ödeme mağazanın sitesinde yapılır, Dipbu para almaz.
- Detay dosyaları: `data/detay/<mağaza>.js` (fotoğraflar, mağaza açıklamasından en çok 320 karakterlik alıntı, kumaş/materyal, üretim yeri, beden başına stok adedi). `tools/build-products.js` yazar, otomatik yenileme `data/products.js` ile birlikte yayınlar; elle düzenlenmez, gece güncellemesi dokunmaz. Açıklama ve kumaşın mağaza verisindeki alan adları `tools/scrape/stores.json` içinde mağaza başına yazılıdır (`desc`, `fab`, `made`); alan yoksa bilgi gösterilmez. Dosyanın `at` değeri `PRODUCT_SEEN` ile aynı değilse uygulama o dosyayı kullanmaz.
- Düzen ürün odaklıdır: ana ekran (`/`) Dipbu listesidir; tüm mağazaların ürünleri "Önerilen" sırada gelir (her mağazanın en yüksek indirimlileri sırayla, mağaza içinde kategoriler dönüşümlü; tek mağaza başı doldurmaz). Sıralama seçenekleri: önerilen, en yüksek indirim, en ucuz, en pahalı. Kategori (`/urun/x`) ve mağaza (`/marka/x`) sayfaları aynı listeyi kendi ürünleriyle gösterir. Alt menü: Kategoriler, Mağazalar, Dipbu (ortada), Favoriler, Sepet; profil üst çubuktaki simgededir. Karşılama ekranı açılışta gösterilmez.
- Listede sepete ekleme yoktur; kartta yalnızca favori (kalp) vardır, sepete ekleme ürün detayından yapılır. Favori ürünler cihazda `ir-like` anahtarında tutulur.
- Sırayla keşfet (`/kaydir`): ürünler önerilen sırada tek tek gelir; sağa kaydırma favori, sola geç, aşağı sepet (bedenli üründe beden sorulur), dokunma ürün detayı. Bakılan ürünler `ir-swiped` anahtarında tutulur ve yeniden gösterilmez.
- Kampanyalar arka plandadır: tüm mağazaların kampanya ve kuponları tek sayfadadır (`/kampanyalar`, mağazaya göre gruplu; giriş Profil'de tek satır ve sayfa altındaki bağlantı). Kategori ve mağaza sayfalarının altında kapalı bilgi kutusu vardır.
- Sepette yalnızca ürünler gösterilir; kupon ve kampanya kutusu yoktur (kampanyalar `/kampanyalar` sayfasındadır).
- Teslimat adresi (`/adres`, Profil'den): ad, soyad, telefon, e-posta, il, ilçe, mahalle, adres, posta kodu. Yalnızca cihazda `ir-addr` anahtarında saklanır; sunucuya, istatistiklere ya da adres çubuğuna yazılmaz, kimlik ve kart bilgisi istenmez. Sitede mağazaya geçiş penceresinde "Adresi kopyala" olarak kullanılır; ödeme sayfasına otomatik doldurma uygulamada yapılacaktır.
- `PRODUCT_SOURCES` içindeki eski mağazaların ürünlerinde beden bilgisi yoktur ve yenilenmezler; tarihleri eskiyince gizlenirler.

## Beden kuralı (20 Aralık 2026, `tools/feed/beden.js`)
- **Feed önce.** 20 Aralık 2026 tanısı: Ayakkabı Dünyası, Jeanslab, Hotiç, Columbia ve Fitmoda feed'lerinde `size` alanı hiçbir satırda dolu değil; her satır bir ürün/renk, beden başka alanda (id, link, gtin, ad) ya da ayrı satırlarda yok.
- **Sayfadan okuma** (`tools/feed/beden-oku.js`, `.github/workflows/beden.yml`, günde bir kez 03:10): yalnızca feed'de bedeni olmayan ürünler; mağaza başına yöntem `stores.json` → `"sayfa"` (`next`: ürün sayfasının `__NEXT_DATA__` verisi, `props.pageProps.product.variants[]`, beden + `quantity`; `akinon`: `?format=json`). User-Agent `DipbuBot/1.0 (+https://dipbu.app)`, robots.txt'ye uyulur (okunamazsa o mağazaya istek atılmaz), mağaza başına istekler arası en az 1 sn, her ürün günde en çok bir kez, indirimliler önce. Stokta olmayan beden yazılmaz. Sonuç `beden-sayfa` dalında (`beden.json`: adres → [okunduğu an (dk), stoktaki, bütün bedenler]); okuma bitince ürün yenileme başlatılır.
- Okunamayan mağazalar `stores.json` → `"sayfaYok"` (nedeniyle): Ayakkabı Dünyası (GitHub'dan bağlantı kabul etmiyor), Fitmoda ve Sporthink (Cloudflare doğrulaması).
- **Birleştirme** (`tools/feed/run.js`): feed'deki bedenler eskisi gibi her güncellemede yenilenir; feed'de gerçek bedeni olmayan üründe sayfa okuması 38 saatten yeniyse onun stoktaki bedenleri yazılır (iki feed güncellemesi arası en çok 10 saat: sitede görünen okuma hiçbir an 48 saatten eski olmaz). Sayfası okunacak ürün listesi katalog dalına `beden-aday.json` olarak yazılır.
- **Yer tutucu** beden sayılmaz: STD, STANDART, ONESIZE, Tek Beden, OS, TU… GAP'in `0` ve `00` bedenleri gerçektir (sayfada 00, 0, 2, 4… ayrı ayrı stoğuyla). **Bedensiz ürün türü** (şapka, bere, saç bandı, havlu, şal, ayakkabı çekeceği, pantolon zinciri, spor malzemesi…) bedenli kategoriye düşmüş olsa da adından tanınır ve kuralın dışında kalır.
- **Gizleme anahtarı** `tools/feed/beden-ayar.json` → `"gizle"`. Açıkken bedenli kategorilerde (giyim, ayakkabı, bot, iç giyim, pijama, spor) doğrulanmış gerçek bedeni olmayan ürün listeye, kataloga, aramaya, Dipbu AI'ya ve günün kombinine hiç girmez (veri yayından önce kurulur; fiyat geçmişi ölçülmeye devam eder). Kapalıyken yalnızca sayılır: her güncellemede `tools/feed/last-run.json` → `stores[].beden` (mağaza ve kategori bazında gizlenecek sayısı ve nedeni). Anahtar, bir kategoride gizlenecek ürün %20'yi aşıyorsa sahibine tablo gösterilmeden açılmaz.
- **21 Aralık:** gizleme yalnızca Hotiç, JeansLab, Columbia'da açık (`beden-ayar.json` → `"gizle": ["hotic","jeanslab","columbia"]`); Ayakkabı Dünyası ve Fitmoda gizlenmez, "bedeni mağazada seçersin" notuyla görünür ve beden seçilen hiçbir yerde (süzgeç, bedenli arama, Dipbu AI kombini) çıkmaz. Mağazanın feed'de doğruladığı tek beden (GAP "ONESIZE") "Tek beden" gösterilir. Koton'un tek beden ürünlerinde feed'in beden alanı boş; Koton sayfaları okunmaz, bu ürünler "bedeni mağazada seçersin" notuyla kalır; bir mağazanın tek bedenine güvenilmiyorsa `stores.json` → `"tekBedenDogrulanmaz": true` (JeansLab: mont, elbise, pantolon, ceket sayfasında yalnızca "TekEbat") — o ürünler gizlenmez, bedeni bilinmeyen gibi davranır. Okuyucu "günde bir"i İstanbul takvim günüyle sayar; okunamayan ürün de o gün yeniden istenmez.
- **Ada yazılmış beden** (22 Aralık 2026): bazı feed'lerde (Slazenger) her beden satırının adı "… - renk - beden" ile biter; `stores.json` → `"adBeden": true` olan mağazada bu ek, satırın kendi renk ve beden alanıyla aynıysa addan çıkarılır. FLO bedeni adın ortasına yazıyor ("… L Beden …", "… 42 Numara …"); aynı koşulla çıkarılır. `"tipOnce": true` (FLO): kategori önce mağazanın ürün tipi yolunun son adımından belirlenir.
- Testler: `node tools/feed/beden-test.js` (ağ yok; feed hattında ve beden iş akışında yayından önce çalışır).

## Aynı ürün birden çok mağazada (22 Aralık 2026, `tools/feed/ayni.js`)
- Aynı ürün iki mağazadaysa **yalnız ucuz olanı** listelenir; pahalısı bütün listelerden, sayımlardan ve aramadan çıkar.
- Eşleşme yalnız barkodla (feed `gtin`) ya da marka + üreticinin model koduyla (`stores.json` → `kodAlan`). Ada bakılmaz.
- Pahalı ürünün stoktaki tek bir bedeni bile ucuzda yoksa ürün listede kalır. Bedeni bilinmeyen ucuz ürün, bedeni bilineni gizlemez.
- Kayıt tutulmaz, her ürün güncellemesinde baştan hesaplanır: ucuz olan tükenince pahalı olan kendiliğinden geri gelir.
- Gizlenen ürün `data/katalog/gizli.js`'e yazılır; favoride, sepette, kombinde ya da bağlantıda duruyorsa oradan okunur.
- Sayılar: `last-run.json` → `ayni`. Test: `node tools/feed/ayni-test.js`.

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

## Gizli özetler: yönetim parolası, mağaza inceleme kodu, deneme kodu (21 Aralık 2026, `api/ozet.js`)
- **Eski parola ve iki eski kod bir daha kullanılmaz**, hiçbir yerde. Eski özetleri (tek SHA-256: `YONETIM_OZETI`, `INCELEME_OZETI`, `TEST_OZETI`) herkese açık deponun git geçmişinde duruyor; üçü de bulunmuş kabul edilir. Sunucu bu değişkenleri artık okumaz.
- Parola, kod ve özetleri depoya, commit mesajına, yayın kaydına ya da sohbete yazılmaz. Özetler yalnızca Cloudflare'deki `dipbu-api` Worker'ının gizli değişkenlerindedir (tuzlu PBKDF2, 600.000 tur):
  - `YONETIM_PAROLA_OZETI`: yönetim parolası. Yoksa bütün yönetim uçları 403.
  - `INCELEME_KOD_OZETI`: App Store / Google Play inceleme kodu. Yoksa kod çalışmaz.
  - `TEST_KOD_OZETI`: sınırsız jeton veren deneme kodu. Yoksa kod çalışmaz.
- İki kod en az 16, en çok 24 karakterdir (A-Z, rakam, - ve _). Daha önce kodla açılmış haklar hesap kaydındadır; kod değişince ya da silinince bozulmaz.
- Değiştirmek: `tools/yonetim-parola.html` dosyasını bilgisayarda aç, "Ne için"i seç, özeti oluştur; Cloudflare > Workers & Pages > `dipbu-api` > Settings > Variables and Secrets'ta sayfada yazan adla **Secret** türünde yaz, Deploy. Yayın gerekmez, eskisi o anda geçersiz olur. İnceleme kodu değişince App Store Connect ve Play Console'daki inceleme notu da güncellenir.
- Denetim: `/saglik` → `yonetim.acik`, `kod.inceleme`, `kod.deneme`.

## Uygulamada otomatik sepet (v46, yalnızca iOS/Android uygulaması)

- Sitede (tarayıcıda) başka mağazanın sepetine yazılamaz; bu yol yalnızca uygulamada vardır. `assets/app.js` içinde `AUTO_STORES` listesindeki mağazalar için sepette "… sepetini hazırla" düğmesi çıkar.
- Düğme, uygulamadaki `StoreCart` eklentisini (`mobile/ios/App/App/CapacitorView.swift`) açar: mağazanın kendi sitesi uygulama içinde yüklenir, `INJ_CART` o sayfada çalışıp ürünleri mağazanın sepetine ekler, ardından `/orders/checkout/` açılır ve `INJ_FILL` kayıtlı adresi boş alanlara yazar.
- Kurallar: onay kutusu işaretlenmez, form gönderilmez, ödeme yapılmaz. Beden ya da stok mağazada bulunamazsa ürün eklenmez ve nedeni kullanıcıya gösterilir. "Eklendi" yalnızca ürün mağazanın sepetinde gerçekten görünüyorsa denir.
- `AUTO_STORES` listesine yalnızca gerçek mağazada sepete ekleme ve geri çıkarma denenmiş mağaza eklenir (14.12.2026: pierre, uspolo, mudo, gap, converse, intersport, superstep). İki tür Akinon sitesi var: eski tür `/baskets/basket/`, yeni tür `/api/client/baskets/basket/?options={"contentType":"application/json"}`; betik ikisini de tanır.
- Adres yalnızca mağazanın kendi alan adındaki sayfaya yazılır; Dipbu sunucusuna, istatistiğe ya da adres satırına gitmez.
- v47: uygulamada "sepetini hazırla"ya basan kişi üyelik bilgilerini (ad, soyad, telefon, e-posta, il, ilçe, mahalle, adres) girmeden devam edemez; bilgiler yalnızca cihazda durur (şifre ve sunucu hesabı yok). Mağaza sayfasında çerez penceresinde "tümünü reddet / yalnızca zorunlu" seçilir (`INJ_PREP`); gömülü içeriklerin çerez erişim isteği sorulmadan reddedilir. Onay kutuları yine kullanıcıdadır.
- v49: uygulamada `INJ_CHECKOUT` mağazanın ödeme adımlarını mağazanın kendi adresleri üzerinden ilerletir (üyeliksiz giriş: e-posta ve telefon; adres oluşturma ve seçme; kargo için mağaza sayfasının da varsayılan aldığı ilk seçenek). Her adım mağazanın yanıtıyla doğrulanır; il/ilçe/mahalle mağazanın listesinde birebir bulunamazsa ya da bir adım reddedilirse durur ve kullanıcı sayfada kendisi devam eder. Bunun için "Üye ol" formunda zorunlu izin kutusu vardır (`addr.izin`). Ödeme seçilmez, kart yazılmaz, sipariş verilmez. Gerçek mağazada uçtan uca doğrulanmadı; Xcode konsolunda `DIPBU-CHECKOUT` satırı adım kaydını gösterir.
- v50: ödeme sayfasında `INJ_UI` sürücüsü sayfanın kendi düğmelerine basarak ilerler: üyeliksiz giriş formu (e-posta, telefon, zorunlu bilgilendirme onayı), "Adres Ekle" düğmesi, adres formu (il/ilçe/mahalle sırayla), kaydetme, adres seçimi, kargo seçimi; ödeme ekranında durur. Basılabilecek düğmeler ve işaretlenebilecek kutular beyaz liste ile sınırlıdır; sipariş veren/ödeyen hiçbir şeye ve pazarlama izinlerine dokunulmaz. Bir alan mağazanın listesinde bulunamazsa form yarım bırakılır, kullanıcıya haber verilir. `INJ_CHECKOUT` (mağaza adresleri üzerinden hızlı yol) önce denenir, sürücü kalanını tamamlar.
- v51: Dipbu'daki adres artık gelişigüzel yazılamıyor (ad/soyad en az 2 harf ve yalnızca harf, ilçe ve mahalle tam, adres en az 15 karakter + numara + sokak adı); mağazaya her yönlendirmede mağazanın sepeti önce boşaltılır, boşaltılamazsa ekleme yapılmaz (birkaç kez girince adet artmıyor); mağaza ekranı açılırken Dipbu logosu hafif yanıp sönerek bekletir.
- v52: sepette mağaza başına kargo bilgisi. `KARGO` tablosu her mağazanın kendi teslimat/SSS sayfasından elle okundu (14.12.2026, kaynak sepette yazılı): ücret, ücretsiz kargo eşiği, ya da süreli duyuru. Eşiğin altındaysa "N TL daha eklersen ücretsiz" ve kargo dahil tutar, üstündeyse "kargo ücretsiz", eşiği olmayan mağazada yalnızca ücret gösterilir. Mağaza sayfasında yazmayan alan boş bırakılır; tahmin yazılmaz. Mağaza kuralını değiştirirse tablo elle güncellenmeli.
- v53: sepet özeti üç satır: Ara toplam (normal), Kargo, Ödenecek toplam (kalın). Kargo ücreti bilinmiyorsa toplam "X TL + kargo" yazılır, uydurulmaz. Ücretsiz kargoya kalan tutar vurgulu bir şerit olarak gösterilir ve dokununca o mağazanın Dipbu'daki ürün sayfasına gider; sepette mağaza adı da aynı sayfaya bağlıdır.
- v54: sepetteki mağaza adı ve ücretsiz kargo şeridi uygulama içinde Dipbu'nun kendi mağaza sayfasını açar (`#/marka/<key>`; daha önce `pageUrl` yüzünden tarayıcıda dipbu.app açılıyordu). Uygulamada sepette mağazanın sitesine giden hiçbir bağlantı kalmadı: bağlantıyla sepet kuran mağaza (KİP) da mağaza ekranında, uygulama içinde açılıyor; orada sepete ekleme mağazanın kendi bağlantısıyla olduğu için sonuç raporu yazılmıyor.
- v55: ürün sayısı sınırları yükseltildi (Akinon mağaza başına 480→900, kategori başına 24→44; Shopify 300→600 ve 30→50; doğrulayıcı sınırı 950). İndirim takvimi yeniden bağlandı: Kampanyalar sayfasındaki "Takvim" sekmesinden açılıyor, geri düğmesi kampanyalara dönüyor.
- Yeni mağaza türü `html` (tools/collect.js → `htmlList`): ürün JSON'u olmayan, ürünlerini sayfanın kendi HTML'inde yayınlayan mağazalar için. Kart bloğundan bağlantı ve iki fiyat (`reLink`, `reOld`, `reNew`), ad/görsel/cinsiyet ise sayfadaki schema.org ItemList verisinden okunur; biri eksikse ürün alınmaz. Bu mağazalarda beden ve stok bilgisi yoktur, uygulama içi otomatik sepet çalışmaz (o yol yalnızca Akinon mağazaları için).
- Calvin Klein eklendi (tr.calvinklein.com, "Seçili Ürünlerde Sezon Sonu İndirimi"). `data/campaigns.js` içindeki BRANDS listesine de eklendi — kampanya işini yapan gece görevi bu markayı silmemeli.
- Vakko (outlet) ve Swarovski (outlet) eklendi. Bu iki mağaza ürün listesini sunucuda boş gönderir; `tools/scrape/dom.js` onları Playwright ile gerçek tarayıcıda açıp okur ve `tools/scrape/dom-rows.json` dosyasına yazar (depoya girmez). `run.js` bu dosyayı yalnızca 2 saatten yeniyse kullanır: eski fiyat gösterilmesindense mağaza atlanır. BRANDS listesindeki `vakko` ve `swarovski` da silinmemeli.
