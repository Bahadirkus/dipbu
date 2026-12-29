# Dipbu · Fiyatın dibi bu

Giyim, ayakkabı, iç giyim, spor, takı ve kozmetik mağazalarının güncel kampanyalarını tek ekranda toplayan mobil öncelikli web uygulaması.
Canlı: https://dipbu.app/

## Marka
- Ad: **Dipbu** · slogan: *Fiyatın dibi bu.*
- Renk: `#d6143f` (kırmızı), `#141417` (koyu)
- `assets/logo.svg` (yazı logo, Outfit yazı tipinden vektör; i'nin noktası aşağı ok = fiyatın dibi), `assets/logo-white.svg` (koyu zemin), `assets/favicon.svg` (uygulama simgesi: kırmızı kare, beyaz d + ok)
- PNG: `icon-192/512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`
- `assets/og-image.png` (1200×630): WhatsApp / Instagram / X'te link önizlemesi

## Adres yapısı ve SEO
- Her sayfanın gerçek adresi var: `/kuponlar`, `/kategoriler`, `/marka/<mağaza>`, `/urun/<kategori>`, `/dipbu`, `/takvim`. `#` yalnızca iOS/Android uygulamasının içinde kullanılır.
- `node tools/build-pages.js`: `index.html`'i şablon alıp her adres için ayrı HTML (başlık, açıklama, canonical, JavaScript'siz okunabilen özet) ve `sitemap.xml` üretir. Veri değişince yeniden çalıştırılır.
- Arama motoruna açık: ana sayfa, kategoriler, mağazalar, kuponlar, Dipbu'da buldum, takvim, her mağaza ve her ürün kategorisi. Kapalı (noindex): tek tek kampanyalar, favoriler, sana özel, arama, profil.
- Eski `/#/...` bağlantıları açılınca gerçek adrese taşınır.

## Otomatik güncelleme
- Kurallar: `UPDATE.md`. Doğrulama: `node tools/validate.js` (hata varsa yayınlanmaz).
- Sıklık: `SITE.updateEveryDays` (1–7) ve zamanlanmış görevin takvimi birlikte değiştirilir.

## Ekranlar
- **Karşılama** (2 adım, ikisinde de "Geç"): kimin için + kart/operatör/üyelik seçimi
- **Keşfet**: takip ettiğin ürünler, kategori kutuları, yeni eklenenler, bitmek üzere olanlar, sezon indirimleri, en yüksek indirimler
- **Kategoriler**: "Ürünler | Mağazalar" seçici. Ürünler: 6 grup, 21 kategori; kutudaki sayı = doğrudan + tüm ürünlerinde indirim yapan mağazalar. Mağazalar (63): türe göre süzme (Giyim, Ayakkabı, Spor, İç giyim, Tesettür, Takı, Kozmetik, Çok markalı)
- **Kategori sayfası** (`/urun/<kategori>`, v167): cinsiyet sekmelerinin altında ana sayfadaki kategori satırı (aynı kategoriler ve sıra, "Sırayla keşfet" yok, küçük yuvarlaklar), seçili kategori kırmızı halkalı ve açılışta görünür; başka kategoriye dokununca sayfa yerinde değişir (geçmişe kayıt eklenmez). Büyük başlık yok (ekran okuyucu başlığı var). Kategori bir cinsiyetin satırında yoksa o cinsiyet sekmesi Dipbu sayfasını o cinsiyetle açar.
- **Cinsiyet adreste** (v167): liste ekranlarında (ana sayfa, Dipbu, kategori, mağaza, marka; ev hariç) cinsiyet adresten okunur, adreste yoksa "Hepsi". Uygulamanın kurduğu bağlantılar cinsiyeti her zaman taşır (`k=all` dahil). Cinsiyetsiz adrese uygulama içinden (alt menü, Kategoriler sayfası) ya da ana sayfa açılışında gelinirse telefonda hatırlanan cinsiyet adrese yazılır; dışarıdan açılan cinsiyetsiz bağlantı herkeste "Hepsi" açar. Geri/ileri tuşunda ekran adresi izler.
- **Alt tür çipleri** (kategori sayfası, v166; `tools/alt-tur.js`, `tools/build-suzgec.js`): "Hepsi" + en çok 8 tür (Sırt çantası, Şort, Saat…). Tür yalnızca ürünün kendi adında kelime sınırıyla geçiyorsa verilir, bir ürün en çok bir türe girer; kategoride en az 20 ürünü (aynı modelin renkleri bir kez) olan tür çip olur, 2 tür çıkmayan kategoride satır yoktur. Liste her yayında (günlük ürün yenilemesi dahil) bütün katalogdan yeniden seçilir. Seçim adreste `?t=`; cinsiyet ve diğer süzgeçlerle birlikte sayılır; ürünü kalmayan ya da artık olmayan tür seçimi bırakılır.
- **Kuponlar**: kodlu kuponlar (Kopyala / Kopyala ve mağazaya git) + yeni üyeye ve uygulamaya özel indirimler
- **Günün en akıllı alışverişi** (`window.TACTICS`): yalnızca kaynakta birlikte geçerli olduğu açıkça yazan kampanyalar birleştirilir; örnek hesap otomatik, kullanıcının cinsiyetine göre en iyi 3 (mağaza başına bir), içindeki kampanya bitince otomatik gizlenir
- **Sana özel** (Bonus, World, Axess, Maximum, Paraf, Bankkart, QNB, Masterpass, Turkcell, Türk Telekom, Vodafone, Hopi, Zubizu, öğrenci, öğretmen)
- **Favoriler**: Kampanyalar · Mağazalar · Ürünler (takip)
- **Dipbu AI** (`/ai`): istek önce kendi kurallarımızla anlaşılır, anında ve ücretsiz: etkinliğe göre kombin (şablon + yazılan parçalar: “siyah deri ceketle günlük kombin”), kombinde değişiklik (“ceketi kahverengi yap”, “ayakkabıyı sneaker yap”, “jean yerine kumaş pantolon”, “çantayı çıkar”, “mont ekle”, daha şık/rahat/ucuz/renkli), hediye fikirleri ve ürün araması. Dil modeline (`api/worker.js` /asistan) yalnızca kuralların anlamadığı istek gider (bir model mesajı ≈ bir manken görseli kadar tutar). Ürünleri her durumda uygulama Dipbu katalogundan seçer. Resmi ve şık kombinde stil sorulur (erkek: takım elbise / ceket + pantolon / ceketsiz; kadın: elbise / pantolon / etek / takım; "fark etmez" etkinliğe göre ağırlıklı). Mevsim kuralı kesindir: kışın kısa kollu gömlek ve bluz, şort, sandalet, keten gelmez (ürün adında ya da mağaza adresinde yazıyorsa); resmi ve şık kombinde kısa kollu gömlek ve spor markası giysisi gelmez; "yaz düğünü" kışın da yazlık kurulur.
- **Günün kombini** (ana sayfa ve Dipbu AI açılışı): her gün kadın ve erkek için birer kombin, "Kimin için" seçimine göre (Hepsi: ikisi). Kombin yayın sırasında `tools/gunun-kombini.js` ile uygulamanın kendi kurallarıyla, bütün katalogla kurulur ve `data/gunun-kombini.js`'e 7 gün için yazılır (depoya girmez); ana sayfa katalog indirmez. Herkes aynı gün aynı kombini görür; önceki yayındaki kombinin ürünleri hâlâ satıştaysa korunur (`GK_ESKI`; kombin kuralı değişince `GK_KURAL` artırılır). "Kombini aç" kombini kendi sayfasında açar (`/gunun-kombini/kadin`; Dipbu AI'daki kombine dokunmaz): ürünler, toplam, kaydet, paylaş; "Dipbu AI'da değiştir" açık bir kombin varsa önce sorar. **Manken görselini sistem üretir**: Worker'ın zamanlanmış işi (yarım saatte bir, `api/manken.js gkMankenUret`) bugünün ve yarının kombinlerinin görselini yoksa üretir (dosyadaki `mnk` ürünleriyle; kişinin hakkından düşmez, günde en çok 8).
- **Web sitesi ve uygulama**: yapay zekâ özellikleri (Mankende gör, fotoğrafla arama) yalnızca uygulamada; sitede bu düğmeler ve siteye gelince (günde bir kez, çerez sorusundan sonra) "Uygulamayı indir" penceresi açılır (bilgisayarda `dipbu.app/indir` karekodu). API web kökeninden yeni görsel ve fotoğraf çözümlemesi kabul etmez (önbellekteki görsel açılır). Mağaza adresleri tek yerde: `data/uygulama.js` (boşken pencere "çok yakında" der; `dipbu.app/indir` aynı dosyayı okur).
- **Mankende gör** (Dipbu AI kombin panosu, günün kombini; haftada 3 ücretsiz, bkz. Gelir modeli): kombinin seçili ürünleri (giysi, dış giyim, ayakkabı, çanta; takı ve aksesuar yok) Dipbu'nun sabit yapay zeka mankenine giydirilir (`api/manken.js`, Workers AI FLUX.2 klein 4B, görsel başına ≈ $0.0014). Manken bir kez üretilmiş, gerçek bir kişi olmayan kadın ve erkek modeldir; model ürün fotoğrafındaki gerçek mankeni kopyalamaz, her kombin baştan ayağa aynı stüdyoda görünür. Ürünler üç panoya dağılır (üst katman + içindeki, alt, ayakkabı + çanta); 6 parçaya kadar. Kullanıcının fotoğrafı kullanılmaz; yalnızca kadın ve erkek kombininde. Aynı ürünler bir kez üretilir, sonra herkese aynı görsel gelir; ortak günlük sınır yoktur, kişiyi kendi hakkı durdurur. `MANKEN_GUNLUK` (5000) yalnızca ücretsiz üretimi tutan, kullanıcının görmediği acil durum frenidir; Plus ve jeton takılmaz, yarısı dolunca yönetimde uyarı çıkar. Cloudflare'in çıktı filtresi zararsız görseli işaretlerse yeni tohumla yeniden denenir; mağaza fotoğrafı Worker'a verilmezse tarayıcı başlıkları ve görsel vekiliyle alınır. Hatalar Workers Logs'ta (`olay: manken`). Görselin temsili olduğu sayfada yazar.
- **İndirim takvimi**: 30 gün; başlayan indirimler, favori mağazaların bitişleri, günlük bitiş özetleri
- **Kampanya detayı**: geri sayım, kupon kopyalama, telefon takvimine hatırlatma, paylaş, mağazaya git
- **Hakkımızda · Gizlilik · Kullanım koşulları**

## Gelir modeli: haklar, Dipbu Plus, davet kodu, ölçüm (`api/hak.js`)
Uygulama ücretsizdir; para yalnızca yapay zekâ maliyeti çıkaran iki özellikten alınır. Ürünler, favori, fiyat düşüş bildirimi, sepet ve kendi kurallarımızla kurulan kombin ücretsiz ve sınırsızdır.
- **Ücretsiz haklar** yalnızca üyeye: Mankende gör haftada 3 (yönetim, Ayarlar, "Pazartesi hediyesi"; yeni sayı gelecek Pazartesi başlar, uygulama yazıları `durum.hafta`dan okur), fotoğraf özellikleri (görselden ürün + fotoğraftan kombin, ikisi de `/kombin`) ortak haftada 3; her Pazartesi 00:00 (TR) yenilenir, devretmez. Arayüzde ücretsize "hak", satın alınana "jeton" denir. Üye olmayan ürünlere ve favorilere bakar; uygulamada Mankende gör ya da fotoğrafa basınca "Üye ol" ekranı açılır (Plus'ı ya da jetonu olan cihaz doğrudan kullanır). Girişsiz cihaz hakkı `GIRISSIZ_HAFTA` (wrangler.toml, şu an 0). Daha önce üretilmiş manken görseli hak harcamaz; hak üretimden önce ayrılır, görsel çıkmazsa geri verilir.
- **Giriş**: iPhone'da Apple uygulamanın kendisinde (DipbuGiris). Google (her yerde) ve Apple (site, Android) tarayıcı penceresinde (iPhone uygulamasında sistemin giriş penceresi, `DipbuGiris.pencere`; sunucu `app.dipbu://giris`e yönlendirince kendisi kapanır): uygulama rastgele bir istek üretir, sağlayıcı kimlik belgesini `POST /uye/donus/<sağlayıcı>`'ya gönderir (form_post), uygulama `GET /uye/donus/sonuc?istek=` ile belgeyi bir kez alıp `/uye/giris` ile girer. Apple'da Services ID (`app.dipbu.web`) App ID ile aynı ekipte olduğundan aynı Apple hesabı her yerde aynı Dipbu hesabına düşer. Ayarlar: `SITE.uye.google` (web istemci kimliği) ve `SITE.uye.apple` (`data/campaigns.js`), sunucuda `GOOGLE_AUD`, `APPLE_AUD`. Mağaza inceleme hesabı `INCELEME_EPOSTA` (test@dipbu.app) her girişte 30 gün Plus alır.
- **Telefondan siteye girene** üstte kapatılabilir "Uygulamada devam et" bandı (oturum boyunca kapalı kalır); bilgisayarda günde bir kez indirme penceresi.
- **Dipbu Plus** (`plus_aylik`, `plus_yillik`; kendiliğinden yenilenen abonelik): ayda 100 Mankende gör, 100 fotoğraf, özel alarm. **Jeton** (`jeton_20`, `jeton_40`, `jeton_60`): 1 jeton = 1 Mankende gör, süresi dolmaz. Ücretli haklar manken günlük toplam sınırına (`MANKEN_GUNLUK`) takılmaz.
- **Ödeme ekranı anahtarı**: yönetim sayfasından (`/yonetim.html`) açılıp kapanır; lansmanda kapalı. Kapalıyken limit ekranında yalnızca "Pazartesi yenilenir" yazar.
- **Fiyatlar** (yönetim, Fiyatlar sekmesi; `api/hak.js` `fiyatYaz`): çekilen tutarı mağaza belirler, uygulama yalnızca mağazadan gelen fiyatı yazar. Yönetimde girilen fiyat, mağazada değiştirildiği onaylanana kadar bekler. Üstü çizili fiyat elle yazılmaz: indirimden önceki 10 günde uygulanan en düşük fiyat; indirim en çok 30 gün. Mağazadaki fiyat farklıysa indirim gösterilmez.
- **Satın alma**: iOS StoreKit 2 (`mobile/ios/App/App/CapacitorView.swift` DipbuSatin eklentisi), Android Google Play Billing (`mobile/android/app/src/main/java/app/dipbu/DipbuSatinPlugin.java`). Sunucu her işlemi mağazadan doğrular (App Store Server API, Google Play Developer API); aynı işlem iki kez sayılmaz. Girişsiz alınan hak cihaza yazılır, giriş yapınca hesaba geçer. Gizli anahtarlar `wrangler secret put` ile: `APPLE_IAP_KEY` (.p8), `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER`, `GOOGLE_PLAY_SA` (servis hesabı JSON). Mağaza bildirim adresleri: `/hak/bildirim/apple`, `/hak/bildirim/google`.
- **Abonelik tek hesapta**: bir abonelik mağazadaki asıl kimliğiyle (`satin.asil`; Google'da paket değişince `linkedPurchaseToken`) tek Dipbu hesabına bağlıdır. Başka hesapla giren üye "Plus'a geç" ya da "Satın alımları geri yükle" ile onu taşır (önce sorulur), eski hesapta kapanır, o dönemde harcanan jeton da geçer. Yenileme kendiliğinden taşımaz. Jeton paketi taşınmaz (`api/hak.js` satinUygula, _plusTasi).
- **Davet kodu**: `dipbu.app/k/KOD` kodu cihazda saklar (tıklama kimliksiz sayılır); yeni hesap (7 gün içinde, bir kez) 20 Mankende gör alır. Kod yönetim sayfasından eklenir; rapor: tıklama, kayıt, 7. gün dönen, Plus ödemeleri, ilk 6 ayın %20 payı.
- **Mağaza inceleme kodu** (App Store / Google Play inceleme ekibi için): Profil'deki kod alanına (girişsiz Android'de "Kodun var mı?") yazılınca o cihaza ya da hesaba 30 gün Dipbu Plus açılır. Kodun yalnızca tuzlu özeti Worker'ın gizli değişkeninde (`INCELEME_KOD_OZETI`, `api/ozet.js`); kod sahibinde ve mağaza inceleme notunda. En çok 200 farklı cihaz/hesap; kullanım özetinde `inceleme`. Kodu değiştirmek: `UPDATE.md` "Gizli özetler".
- **Özel alarm** (Plus): marka + beden + kimin için; uygulama `a_<mağaza>_<beden>_<k|e>` FCM konusuna abone olur, `tools/feed/bildir.js` dip fiyata inen ürünleri konu başına tek bildirimle gönderir.
- **Ölçüm**: kayıt, gün gün geliş (7. gün dönüş), Mankende gör, önbellekten manken, fotoğraf, limite takılma, mağazaya gitme, ödeme ekranı, satın alma ve iade; mağaza başına kimliksiz günlük tıklama toplamı (`magaza_tik`); günlük/haftalık özet `/yonetim.html` (parolanın tuzlu özeti Worker'ın gizli değişkeninde: `YONETIM_PAROLA_OZETI`, `api/yonetim.js`; boşsa kapalı). Sitede yalnızca istatistik izniyle; 400 günden eskisi silinir.
- **Yönetim** (`/yonetim.html`): Özet (dikkat listesi, 30 gün, adımlar, mağazalar), Üyeler (ayrıntı, destek jetonu, hediye Plus, haftalık geri dönüş), Gelir, Fiyatlar, Kodlar (durdur / aç), Test (`assets/denetim.js`: yayındaki siteyi gizli çerçevede açıp onay, son 24 saat, fiyat, stok, beden, kategori ve dosyaları denetler; değiştirmez), Sistem (ürünler: katalog dizini, `/saglik`, GitHub Actions), Ayarlar (ödeme ekranı, kur, değişiklik kaydı); Bildirim sekmesi `/yonetim-bildirim.html`. Ortak stil `assets/yonetim.css` (değişince iki sayfada `?v=` artar). `/yonetim-ozet.html` Gelir sekmesine yönlendirir.
- **Gelir ve maliyet** (Gelir sekmesi, `GET /hak/yonetim/genel`, `POST /hak/yonetim/genelayar`): dönem toplamları (gelir, tahmini net, jeton, Mankende gör / Kendinde gör / avatar görselleri, yapay zekâ gideri, net fark) ve üye tablosu (CSV). Tüketim `tuketim` tablosunda gün + üye + tür toplamıdır; sayaç ilk açılışta başlar (`ayar.tuketim_bas`), önceki görseller olay kaydından tahmini maliyetle eklenir. Maliyet Workers AI liste fiyatıdır (`api/maliyet.js`; fiyat değişirse orası). Satın almanın test (sandbox) mi canlı mı olduğu `satin_ek`'te; test, iade ve ücretsiz dönem gelire girmez. Kur, mağaza payı ve KDV elle girilir. Google tutarı liste fiyatıdır (`URUN`), fiyat değişirse orası da güncellenir. Test: `node tools/yonetim-ozet-testi.mjs` (API yayınından önce de çalışır).
- **Saklama**: 400 günden eski ölçüm olayları ve gün kayıtları Worker'ın zamanlanmış işiyle günde bir kez silinir. Hesap silme adımları ve neyin kaldığı: `hesap-silme.html` (Play Console "hesap silme" adresi).
- Sunucu denemesi: `node` ile Miniflare (gerçek Worker kodu, sahte yapay zekâ ve mağaza API'leri) 85 senaryo; tarayıcı denemesi yayın testinde (5h).

## Bildirimler (`api/bildirim.js`, sınırlar tek yerde: `api/bildirim-ayar.js`)
- **Fiyat alarmları**: favori ürün ve özel alarm FCM konusuna (`u_<ürün>`, `a_…`), favori kombin cihaza gider. Kombin: güncel toplam kaydedildiği andaki toplamın en az %5 VE en az 100 TL altında, bütün parçalar stokta; aynı kombin günde en çok 1, aynı düşüş tekrarlanmaz (yeniden belirgin düşerse ya da fiyat geri çıkıp yine düşerse yeniden).
- **Akış**: `feed.yml` → `tools/feed/bildir.js` izlenen ürünlerin son fiyatını Worker'a bırakır (`/bildirim/besleme`, Firebase anahtarından türetilen imza). Gönderen Worker'dır; gönderim anında bu son veriden doğrular (14 saatten eskiyse ya da ürün listede yoksa göndermez). Saat kısıtlaması yok, bildirim hazır olunca gider; aynı düşüş bir gün içinde ikinci kez bildirilmez. Worker'a ulaşılamazsa eski yol (doğrudan FCM konusu) çalışır.
- **Kampanya**: ayrı izin, varsayılan kapalı, onay metniyle açılır. Haftalık özet Cuma 20:00 (o gün sınırdaysa Cumartesi, Pazar): izinli üyenin favori marka ve kategorilerinde bu hafta düşüp ölçtüğümüz en düşük fiyatta olan ürün sayısı; 3'ten azsa gönderilmez. "Dip" ölçütü sitedekiyle aynı (en az 14 gün ölçüm). Elle gönderim: `/yonetim-bildirim.html`. Kişi başı sayı sınırı yok (`KAMPANYA_GUN`, `KAMPANYA_HAFTA` 0); aynı yazı aynı hedefe bir gün içinde ikinci kez ancak ek onayla gider.
- **Güvenlik anahtarı**: `/yonetim-bildirim.html` "Kime gider". Varsayılan yalnızca test hesabı (`INCELEME_EPOSTA`); kombin, kampanya ve özet "Herkese aç" denene kadar başkasına gitmez.
- **Silinen uygulama**: her gece 04:00'te kayıtlı cihaz adresleri Firebase'e `validate_only` ile sorulur (telefona bir şey gitmez); artık tanınmayan silinir, hata alınan kalır. Silinen uygulamayı Firebase geç fark ederse kayıt ilk gerçek gönderimde silinir.
- **Liste**: Profil > Bildirimler (`/bildirimler`), uygulama ve site, son 30 gün. Okunmamış varsa profil düğmesinde tek nokta.
- **Gizli değişken**: Worker'daki `FCM_SERVICE_ACCOUNT`'u `api.yml` GitHub'daki aynı adlı değişkenden aktarır. Denetim: `/saglik` → `bildirim.acik`.
- **Android**: Firebase eklentisi ancak `google-services.json` varsa derlemeye girer (depoda durmaz; GitHub'daki `GOOGLE_SERVICES_ANDROID` gizli değerinden yazılır); yoksa Android'de anlık bildirim yoktur (liste çalışır).
- **Test**: `node tools/bildirim-testi.mjs` (gerçek Worker kodu ve gerçek `bildir.js`, sahte Firebase; `miniflare@4` gerekir), uygulama tarafı `tools/yayin-testi.js` sonunda.

## Sosyal medya paylaşımı (`.github/workflows/sosyal.yml`, `tools/sosyal/`)
- Her gün günün kombini, erkek 18:30 ve kadın 20:30, Instagram Reels ve TikTok'ta paylaşılır. Kurallar: `tools/sosyal/ayar.js`; video kalıbı ve müzik: `tools/sosyal/kalip/` (müzik CC BY: sanatçı adı ve lisans açıklamaya kendiliğinden yazılır; açılış ve kapanış konuşması sabit kayıttır, `kalip/ses`). Ürünler mağaza fotoğraflarından açık kaynak modellerle kesilir (`kalip/modeller.json`), telefon ekranları yayındaki siteden çekilir; ücretli hizmet kullanılmaz.
- Videolar paylaşılmadan önce yönetim sayfasında, Kombinler sekmesinde izlenir ve o gün için durdurulabilir (`api/kombin-video.js`).
- **Önceden hazırlama**: günün kombini belli olup manken görseli denetimden geçince Worker (`api/guncelleme.js` `hazirTik`) videoyu hemen ürettirir (`is=hazirla`), yönetim sayfasında izlenir. Kombin ya da fiyat değişirse yeniden üretilir. Bu iş hiçbir şey paylaşmaz.
- **Akış**: Worker (`api/guncelleme.js` `sosyalTik`) paylaşımdan yaklaşık 85 dakika önce işi başlatır → video o an yayındaki kombin ve fiyatla üretilir (`uret.js`) → Buffer'da saatine zamanlanır (`yayinla.js`) → kayıt `sosyal` dalına yazılır, `dipbu.app/k/<no>` sayfası yayınlanır. Paylaşımdan yarım saat kala bir kez daha bakılır: kombin ya da fiyat değiştiyse zamanlanan video geri çekilip yenilenir. En çok 3 deneme; saat geçip paylaşım yapılamadıysa test hesabının telefonuna bir bildirim gider.
- **Paylaşılmaz**: ürün satıştan kalktıysa, katalogdaki fiyat kombindekiyle uyuşmazsa, fiyat 14 saatten eskiyse, manken görseli hazır değilse ya da kombinle tam uyuşmuyorsa (`api/denetim.js`), toplam üst sınırı aşarsa, kombin mevsime uymuyorsa. Yerine başka gönderi konmaz.
- **Açma**: gizli değişken `BUFFER_KEY` (Buffer → Settings → API), `tools/sosyal/ayar.js` `acik: true` ve `api/guncelleme.js` `SOSYAL_ACIK = true`. Kapalıyken aynı saatlerde yalnız üretir, göndermez. Durdurmak için ikisi `false` yapılır; zamanlanmış gönderi Buffer'dan silinir.
- Instagram ve TikTok'un yapay zekâ etiketi her paylaşımda Buffer üzerinden açılır (`isAiGenerated`), çünkü açılıştaki manken yapay zekâyla üretilir.
- Elle: Actions → Sosyal medya → `uret` (dener), `denetle` (Buffer hesaplarını denetler), `paylas` (saati gelen kombini zamanlar). Test: `node tools/sosyal/test.js`.
- Her paylaşımın değişmeyen sayfası var: `dipbu.app/k/<no>` (kayıt `sosyal` dalında `sayfa/<no>.json`; her yayında `tools/sosyal/sayfa.js` yazar, fiyatları `tools/gunun-kombini.js` tazeler). `dipbu.app/k` son paylaşılanlardır; `dipbu.app/indir` Instagram ve TikTok içinden açılınca oraya gider. Uygulama yüklüyse sayfadaki "Uygulamada aç" `app.dipbu://k/<no>` ile uygulamayı açar.

## Yayın testleri (`.github/workflows/testler.yml`)
- Her yayından önce ve her pull request'te çalışır. `tools/yayin-testi.js` 8 parçaya bölünür, parçalar ayrı makinelerde aynı anda döner; hepsi geçmeden yayın başlamaz.
- Yeni test `bolum(yaklaşık saniye, async () => { ... })` içine yazılır; parçalara dağıtım kendiliğindendir. Elle: `KAT=data/katalog node tools/yayin-testi.js` (hepsi) ya da başına `PARCA=2/8` (tek parça).

## Android derlemesi (`.github/workflows/android.yml`)
- Elle ya da `mobile/android`, `capacitor.config.json`, `package.json` değişince çalışır: web paketi + `cap sync android` → imzasız AAB ve hizalanmış imzasız APK, `android-cikti` dalına yazılır (her derlemede baştan) ile birlikte `apksigner.jar`, `izinler.txt` (son APK'nın izinleri; AD_ID denetimi) ve `bilgi.txt`.
- İmza depo dışında: yükleme anahtarı (`mobile/android/imza/dipbu-yukleme.jks`, parolalar `mobile/android/keystore.properties`) sahibinin bilgisayarında; ikisi de `.gitignore`'da. AAB `jarsigner`, APK `java -jar apksigner.jar sign` ile imzalanır. Android Studio'da `bundleRelease` bu dosyalar varsa kendiliğinden imzalar. Play Uygulama İmzalama açık: kullanıcıya giden paketi Google'ın anahtarı imzalar.
- Android iOS ile aynı: satın alma (`DipbuSatinPlugin`, Play Billing 8), Google ve Apple ile giriş (tarayıcı penceresi, yukarıdaki Giriş akışı; dönüşte `app.dipbu://giris` uygulamayı öne getirir), bildirimler (Firebase; `GOOGLE_SERVICES_ANDROID` gizli değeri varsa derleme bildirim eklentisini katar). Reklam kimliği izni manifestte birleştirmeden çıkarılır.
- Mağaza sepeti: `MagazaEkrani.java`, iOS'taki `StoreCartViewController`ın karşılığıdır; ileti kodu, süre ya da metin birinde değişirse ötekinde de değişir. Sürücüdeki `window.webkit.messageHandlers.dipbu.postMessage(` yazımı aynen kalmalıdır (Android onu kendi köprüsüne çevirir).
- versionCode yazılmazsa sitenin sürüm numarasıdır.
- Deneme: `.github/workflows/android-deneme.yml` Android'e dokunan her PR'da uygulamayı emülatörde açıp dener (`tools/android-deneme.mjs`); elle başlatılıp mağaza adı yazılırsa sepet akışını da dener, sipariş vermez.


## Çevrimdışı ve mağaza (store) hazırlığı
- `sw.js`: önce ağ, ağ yoksa son kaydedilen kopya. Güncel veri her zaman ağdan gelir; internet kesilince son görülen kampanyalar açılır.
- `manifest.webmanifest`: kısayollar (Kuponlar, Sana özel, Takvim), kategori, kimlik. Google Play için TWA (Bubblewrap/PWABuilder) ile paketlenebilir.
- Arama Türkçe karakter duyarsızdır (ayakkabi = ayakkabı).

## İndirimli ürünler bağlantısı (`BRANDS.sale`)
- Mağaza sayfasındaki "İndirimli ürünleri gör" düğmesi mağazanın kendi indirim/outlet sayfasını açar (31 mağazada var; olmayanlarda "Mağazanın sitesine git"). Ürün verisi çekilmez.

## Kart ödülleri (`window.CARD_DEALS`)
- Mağazaya değil sektöre verilen banka kampanyaları (ör. "giyimde 5.000 TL'ye 500 TL Jest Lira"). Kartı seçen kullanıcıya Sana özel'de o kartın en üstünde gösterilir; `end` tarihinden sonra kendiliğinden kaybolur. Her ay başı yenilenmeli.

## Kullanıcıyı geri getiren özellikler
- **Ürün takibi**: kategori sayfasında "Takip et" → Keşfet'te en üstte, yeni kampanya sayısıyla
- **Son ziyaretten beri yeni**: veriye yeni giren kampanyalar 3 gün "Yeni" etiketi alır (ilk açılışta hiçbir şey yeni sayılmaz)
- **Hatırlatma**: Google Takvim bağlantısı veya .ics dosyası (iPhone'da data: bağlantısı). Sunucu gerektirmez.

## Ayarlar (`data/campaigns.js` → `window.SITE`)
- `email`: doldurulunca Hakkımızda'da İletişim ve kampanya detayında "Hata bildir" görünür
- `ga4`: Google Analytics 4 kimliği (G-XXXX). Doldurulunca çerez onay çubuğu çıkar; GA yalnızca izinle yüklenir.
  Ölçülen olaylar: `outbound_click` (mağazaya git), `save_campaign`, `favorite_store`, `watch_product`, `reminder_add`, `search`, `share`, `copy_code`
- `logos`: mağaza logoları mağazanın kendi site simgesinden (Google simge hizmeti) yüklenir; alınamaz ya da 32 pikselden küçükse renkli harf kutusu kalır. `false` yapılırsa tamamen kapanır. Marka satırına `logo:"alanadi.com"` yazılarak simge alan adı değiştirilebilir.
- Marka satırına `aff:"https://..."` eklenirse "Mağazaya git" satış ortaklığı linkini açar (`rel="sponsored"`).

## Veri kuralları
- Bitiş tarihi ya da koşulu çelişkili kayıt eklenmez. Bitiş tarihi açıklanmayanlar "Bitiş tarihi açıklanmamış" diye gösterilir (Turkcell, Pandora).
- Her mağazada `checked` tarihi; 4 günden eskiyse mağaza sayfasında uyarı çıkar.
- Sezon indirimleri `start` ile girilir; başladıktan sonra "İndirim başladı" görünür.
- Kampanya anahtarı = marka + başlık özeti. Başlık değişirse kampanya "Yeni" sayılır.

## Mağaza kampanyaları
Elle eklenmez: günde iki kez mağazaların kendi sayfasından okunur (`tools/kampanya/`, kurallar `UPDATE.md`).

## Dosyalar
`index.html` · `assets/app.js` · `assets/style.css` · `data/campaigns.js` · `manifest.webmanifest` · `assets/icon-*.png`
