/* Eski fiyat gösterilmez (22 Aralık 2026, Bahadır'ın kırmızı çizgisi: yanlış fiyat ve tükenmiş ürün olmaz).
   Mağazanın feed dosyası 36 saatten eskiyse (art arda üç üretimi kaçırmış) fiyatı doğrulanmış sayılmaz: ürünleri bütün listelerden,
   katalogdan ve aramadan çıkar; dosya yenilenince ilk okumada kendiliğinden döner. Fiyatı ürün sayfasından okunan mağaza
   (stores.json "sayfaFiyat", beden.js) gizlenmez; sayfasından fiyat daha hiç okunmadıysa
   ilk günlük okumaya kadar bekler (dosya en çok 9 günlükse). Favori ve geçmiş silinmez.
   Mağazaların yarısından fazlası birden eskiyse sorun mağazada değil feed sunucusundadır: site boşaltılmaz, onun yerine "Fiyatlar
   güncellenmedi" bildirimi gider (api/yayin-bak.js). */
"use strict";
/* Dosyası günde bir kez yenilenen ağ (stores.json "ag", Tradedoubler): 30 saat. Her okumada dosya en çok 24 saatlik olur; bir günün dosyası gelmediyse
   (ya da anahtar geçersizse) sonraki okumada mağaza gizlenir. */
const SINIR = 36 * 3600e3, SINIR_AG = 30 * 3600e3, sinir = o => (o.cfg && o.cfg.ag ? SINIR_AG : SINIR), ILK = 9 * 24 * 3600e3;
function bayatlar(okunan, simdi) {
  const bak = okunan.filter(o => !o.r.error && o.r.items > 0 && !isNaN(Date.parse((o.tz || {}).lm || "")));
  const eski = bak.filter(o => simdi - Date.parse(o.tz.lm) > sinir(o)), gizle = eski.filter(o => !o.r.sayfaFiyat && !(o.r.ilkOkuma && simdi - Date.parse(o.tz.lm) < ILK));
  return eski.length * 2 > bak.length ? { gizle: [], toplu: eski.map(o => o.cfg.store) } : { gizle: gizle.map(o => o.cfg.store), toplu: null };
}
module.exports = { bayatlar, SINIR, SINIR_AG };
