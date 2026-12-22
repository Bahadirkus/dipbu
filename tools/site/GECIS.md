# dipbu.app: GitHub Pages'ten Cloudflare'e geçiş

Depo, testler ve ürün güncellemesi GitHub'da kalır. Yalnız sitenin sunulduğu yer değişir. Adresler ve uygulamanın okuduğu dosyalar aynıdır.

## Hazırlık (canlıyı etkilemez)
1. Bu dal birleşir: her yayın aynı paketi hem GitHub Pages'e hem dipbu-site Worker'ına yükler. dipbu.app hâlâ GitHub'dan gelir.
2. Deneme adresinde en az bir gerçek ürün yenilemesinin göründüğü doğrulanır.
3. Cloudflare panelinde dipbu.app alan adında:
   - SSL/TLS > Overview: **Full**. (Flexible olursa GitHub'a geri dönüşte sonsuz yönlendirme olur.)
   - SSL/TLS > Edge Certificates: dipbu.app sertifikası **Active** görünmeli. Görünmüyorsa geçiş yapılmaz.
   - Edge Certificates > Always Use HTTPS: açık.
   - Email Address Obfuscation, Rocket Loader ve Bot Fight Mode: **kapalı**. (Açık kalırsa sayfaya betik ekler ya da uygulamanın istekleri engellenebilir.)
4. Workers & Pages > dipbu-site > Settings > Domains & Routes > Add > Route: alan adı `dipbu.app`, yol `dipbu.app/*`.
   DNS kaydı gri bulutken bu yolun etkisi yoktur.

## Geçiş (tek adım)
DNS > Records: `dipbu.app` adlı dört A kaydında (185.199.108-111.153) bulut **turuncu** yapılır. www, MX ve TXT kayıtlarına dokunulmaz.
Kayıtların ömrü 5 dakikadır; bu sürede kimi ziyaretçi GitHub'dan, kimi Cloudflare'den aynı dosyaları alır, kesinti olmaz.

Hemen ardından:
- `node tools/site/karsilastir.mjs <paket klasörü> https://dipbu.app` ve `server: cloudflare` başlığı
- API'nin dipbu.app'ten okudukları: günün kombini, Hatemoğlu ürün fotoğrafı (data/gorsel), yayin-bak
- telefonda uygulama: açılış, kategori, ürün

## Geri dönüş (tek adım)
Aynı dört kayıtta bulut **gri** yapılır. Beş dakika içinde herkes yine GitHub Pages'ten alır; orası her yayında güncel tutulduğu için veri kaybı ya da eski fiyat olmaz.
Yalnız Worker bozulduysa: Worker'ın Deployments sayfasından önceki sürüme dönülür.

## Sonra (en az 2 hafta sorunsuz çalışınca)
www yönlendirmesi Cloudflare'e alınır, GitHub Pages yayını kapatılır. O zamana kadar www GitHub üzerinden dipbu.app'e yönlenir; bu yüzden Pages ve CNAME dosyası silinmez.
