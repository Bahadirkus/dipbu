# Sunucu kodunu ayırma

Sonuç: bugünkü depo geçmişiyle gizli olur, içinde yalnız `gizli.txt`'dekiler (sunucu, testleri, ölçümler) kalır. Site ve ürün işleri geçmişsiz yeni bir açık depoda yaşar.

## Hazırlık (canlıyı değiştirmez)
1. Bu kod ana dala girer; bir ürün güncellemesi ve bir API yayını temiz geçer.
2. Kullanıcı: yeni boş açık depo, yeni depoda yetkili anahtar (Actions yaz, Contents oku, Secrets yaz), bugünkü depoya `TASIMA_ANAHTARI` olarak kaydı.
3. `anahtar-tasi.yml` (is=anahtar): altı gizli değişken yeni depoya geçer.

## Geçiş (13:00 ile 23:00 arasında, paylaşım saatleri dışında; güncelleme ve yayın yokken, ana dala başka birleştirme olmadan)
1. `node tools/ayir/ayir.mjs acik <klasör>`; yeni deponun `main`'ine gönderilir. Kişisel bilgi ya da sunucuya bağ bulursa durur.
2. Veri dalları tek tek kopyalanır: katalog, beden-sayfa, fiyat-gecmisi, urun-gorsel, urun-maske, kategori-gorsel, sosyal, magaza-deneme, android-cikti (varsa moda).
3. Yeni depoda `yayin.yml` yeşil biter; dipbu.app denetlenir (tools/site).
4. `node tools/ayir/ayir.mjs gizli <klasör> <hesap/depo>` çıktısı bugünkü depoya pull request olur; testleri yeşilse birleşir, API yayınlanır. Hemen ardından `anahtar-tasi.yml` (is=sunucu). Eski depodaki zamanlanmış işler bu birleşmeyle kalkar.
5. Denenir: /saglik, yönetim sayfası (işler, mağaza listesi, videolar), elle `feed.yml`, saatlik yoklama, sonraki 00:24 ya da 12:24 güncellemesi.
6. Hepsi temizse kullanıcı bugünkü depoyu gizli yapar. Sonra: anahtardan "Secrets" yetkisi kaldırılır, `TASIMA_ANAHTARI` ve `anahtar-tasi.yml` silinir, Mac'in kod adresi yeni depo olur.

## Günlük video ve paylaşım ("Dipbu pazarlama." projesi) kesilmesin
- Instagram ve TikTok paylaşımı KAPALI (`tools/sosyal/ayar.js` acik, `api/guncelleme.js` SOSYAL_ACIK: ikisi de false); 17:07 ve 19:07'de yalnız video üretilir. Kullanıcı "başlat" demeden açılmaz. Durum dosyalarda durduğu için aynen taşınır; `BUFFER_KEY`'in taşınması paylaşımı başlatmaz (gönderim adımı acik=true ister). Geçişten hemen önce ve sonra iki değere bakılır.
- Geçiş 17:07 ve 19:07'deki işlerle çakışmaz: ya 16:30'dan önce biter ya da 19:45'ten sonra başlar. Süren `sosyal.yml` varken başlanmaz.
- `sosyal` dalı en son paylaşımdan sonra kopyalanır (`durum.json` paylaşılanları tutar; eskisi kopyalanırsa aynı gönderi yinelenebilir). `BUFFER_KEY` taşınır.
- Eski depodaki `sosyal.yml` kalkmadan yenisindeki zamanlama çalışmamalı: aynı video iki kez üretilmesin; paylaşım açıldıysa aynı kombin iki kez paylaşılmasın.
- Yönetim sayfasındaki videolar yeni deponun dosyalarından gelir; geçişten önceki günün videosu orada görünmez.
- Geçişten önce o projeye yeni adres, saat ve yapacakları koordinatör üzerinden yazılır. Açık pull request'leri geçişten önce birleşir ya da yeni depoda yeniden açılır.
- Geçişten sonra ilk 17:07 ve 19:07'de yalnız videonun üretildiğine ve "Buffer'da zamanla" adımının atlandığına bakılır.

## Geri dönüş
Depo gizlenmeden önce: 4. adımın pull request'i geri alınır, Worker'a eski GitHub anahtarı yazılır (kullanıcıda ya da yenisi üretilir), yeni depoda Actions kapatılır. Veri kaybı olmaz; üye kayıtları iki depoda da değildir.

## Ayrıldıktan sonra
- `tools/ortak/sayfa-oku.mjs` değişirse `api/sayfa-oku.js` de değişir; `tools/ortak-testi.mjs` API yayınından önce karşılaştırır.
- Yönetim sayfasındaki "Sunucu yayını" satırı gizli depoyu okuyamaz (anahtar yalnız açık depoda yetkili), boş görünür.
