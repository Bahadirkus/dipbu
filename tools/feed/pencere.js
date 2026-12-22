/* Feed dönemi: ReklamStore dosyaları günde iki kez, TR 00:00 ve 12:00'de başlayıp mağaza adı sırasıyla üretir.
   ÖLÇÜM (15-22 Aralık 2026, 16 dönem): ilk dosya 00:05/12:05, son dosya (tac) en geç 00:22/12:23; dönem dışında hiç üretim yok.
   Bu yüzden sıradaki SON mağazanın dosyası yeniyse bütün dosyalar yenidir. api/guncelleme.js'teki donem ile AYNI olmalı. */
"use strict";
const fs = require("fs"), path = require("path"), SAAT = 3600e3;
// t anında geçerli dönemin başlangıcı (TR 00:00 ya da 12:00 = UTC 21:00 / 09:00)
const donem = t => Math.floor((t - 9 * SAAT) / (12 * SAAT)) * 12 * SAAT + 9 * SAAT;
const taze = (lm, d) => { const t = Date.parse(lm || ""); return !isNaN(t) && t >= d; };
// Üretim sırasındaki son iki açık mağaza (sonuncu önce). İkincisi yedek: tek bir mağazanın dosyası bazen o dönem hiç üretilmiyor
const nobetciler = (stores = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8"))) =>
  stores.filter(s => !s.kapali).sort((a, b) => a.slug < b.slug ? 1 : -1).slice(0, 2);
/* Okumanın özeti (data/yenileme.json; yönetim sayfası ve Worker okur). donem: bütün dosyaları yeni okunan son dönem;
   okuma erken ya da eksikse bir önceki değer kalır. eski: dosyası 36 saatten uzun süredir üretilmeyen mağazalar;
   gizli: bu yüzden ürünleri gösterilmeyenler, sayfa: fiyatı ürün sayfasından okunanlar (bayat.js); toplu: fiyatları topluca değişenler ve doğrulama sonucu (dogrula.js). */
function ozet(rapor, onceki, stores) {
  const at = Date.parse(rapor.at), d = donem(at), lm = {}; for (const s of rapor.stores) if (!s.error && s.items > 0) lm[s.store] = s.lm;
  const tam = nobetciler(stores).some(s => taze(lm[s.store], d)), eski = {};
  for (const k of Object.keys(lm)) { const t = Date.parse(lm[k] || ""); if (at - t > 36 * SAAT) eski[k] = new Date(t).toISOString(); }
  const sec = a => rapor.stores.filter(s => s[a]).map(s => s.store);
  return { donem: tam ? new Date(d).toISOString() : (onceki && onceki.donem) || "", at: rapor.at, eski, gizli: sec("gizli"), sayfa: sec("sayfaFiyat"),
    toplu: Object.fromEntries(rapor.stores.filter(s => s.dogrulama).map(s => [s.store, s.dogrulama])) };
}
module.exports = { donem, taze, nobetciler, ozet, SAAT };
