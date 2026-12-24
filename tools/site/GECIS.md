# dipbu.app: GitHub Pages'ten Cloudflare'e geçiş

Depo, testler ve ürün güncellemesi GitHub'da kalır. Yalnız sitenin sunulduğu yer değişir. Adresler ve uygulamanın okuduğu dosyalar aynıdır.

## Denemede ölçülenler (22 Aralık 2026, dipbu-site.dipbu-app.workers.dev)
- 2.556 dosya bayt bayt aynı, 73 adres kuralı canlıyla aynı. Tek fark: ana sayfa 10 dakikadan sonra yeniden iner (~7 KB).
- Yükleme sürerken 2.148 istekte kesinti 0.
- Yeni sürüm bütün isteklere ~60 sn'de ulaşıyor. Tek seferde yüklenince 45 kez yeni işaretle eski dosya geldi; aşamalı yüklemede (yukle.mjs) iki turda 0.
  Bedeli: ürün yenileme yayını ~3,5 dakika uzar.

## Hazırlık (canlıyı etkilemez)
1. Bu dal birleşir: her yayın aynı paketi hem GitHub Pages'e hem dipbu-site Worker'ına yükler. dipbu.app hâlâ GitHub'dan gelir.
2. Deneme adresinde en az bir gerçek ürün yenilemesinin göründüğü doğrulanır.
3. Cloudflare panelinde dipbu.app alan adında:
   - SSL/TLS > Overview: **Full**. (Flexible olursa GitHub'a geri dönüşte sonsuz yönlendirme olur.)
   - SSL/TLS > Edge Certificates: dipbu.app sertifikası **Active** görünmeli. Görünmüyorsa geçiş yapılmaz.
   - Edge Certificates > Always Use HTTPS: açık.
   - Email Address Obfuscation, Rocket Loader ve Bot Fight Mode: **kapalı**. (Açık kalırsa sayfaya betik ekler ya da uygulamanın istekleri engellenebilir.)
     Email Address Obfuscation bulunamazsa: sayfalardaki adresler `<!--email_off-->` ile korunur, ayar açık olsa da değişmez.
     Yeni bir sayfaya e-posta yazılırsa o da böyle sarılır.
4. Workers & Pages > dipbu-site > Settings > Domains & Routes > Add > Route: alan adı `dipbu.app`, yol `dipbu.app/*`.
   DNS kaydı gri bulutken bu yolun etkisi yoktur.

## Geçiş (tek adım)
DNS > Records: `dipbu.app` adlı dört A kaydında (185.199.108-111.153) bulut **turuncu** yapılır. www, MX ve TXT kayıtlarına dokunulmaz.
Kayıtların ömrü 5 dakikadır; bu sürede kimi ziyaretçi GitHub'dan, kimi Cloudflare'den aynı dosyaları alır, kesinti olmaz.

Hemen ardından:
- `node tools/site/karsilastir.mjs <paket klasörü> https://dipbu.app` (tarayici.mjs ve tutarlilik.mjs de aynı adresle) ve `server: cloudflare` başlığı.
  Bayt bayt aynılık, Cloudflare'in sayfalara (e-posta gizleme, betik) dokunmadığını da gösterir
- API'nin dipbu.app'ten okudukları: günün kombini, Hatemoğlu ürün fotoğrafı (data/gorsel), yayin-bak (deneme adresinde denenemedi: iki Worker aynı workers.dev alanında birbirini okuyamaz)
- telefonda uygulama: açılış, kategori, ürün

## API adresi: dipbu.app/api (24 Aralık 2026)
Turkcell Güvenli İnternet "Aile Profili" workers.dev adresini engelliyor; site ve uygulama API'ye artık sitenin adresinden ulaşır. Site Worker'ı `/api/*`
isteklerini dosya aramadan dipbu-api'ye aktarır (`[[services]]`); panelde kayıt gerekmez. Ayrı bir alt alan (api.dipbu.app) seçilmedi: filtreler alan adına
göre sınıflar, yeni bir ad yeniden sınıflanırdı; ayrıca panelde kayıt isterdi. Eski adres açık kalır: eski paketler, Apple ve Google mağaza bildirimleri, GitHub işleri.
**Bu yüzden aşağıdaki gri bulutla dönüş artık kullanılmaz:** GitHub Pages /api'yi veremez; giriş, jeton ve AI durur. Geri dönüş dipbu-site Worker'ının önceki sürümüdür.

## Geri dönüş (tek adım)
**Yalnız /api taşınmadan önceki düzen için geçerliydi (yukarıya bak).** Aynı dört kayıtta bulut **gri** yapılır. Beş dakika içinde herkes yine GitHub Pages'ten alır; orası her yayında güncel tutulduğu için veri kaybı ya da eski fiyat olmaz.
Yalnız Worker bozulduysa: Worker'ın Deployments sayfasından önceki sürüme dönülür.

## Sonra (en az 2 hafta sorunsuz çalışınca)
www yönlendirmesi Cloudflare'e alınır, GitHub Pages yayını kapatılır. O zamana kadar www GitHub üzerinden dipbu.app'e yönlenir; bu yüzden Pages ve CNAME dosyası silinmez.
