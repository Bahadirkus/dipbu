/* Feed dönemi: ReklamStore dosyaları günde iki kez, TR 00:00 ve 12:00'de başlayıp mağaza adı sırasıyla üretir.
   ÖLÇÜM (15-22 Aralık 2026, 16 dönem): ilk dosya 00:05/12:05, son dosya (tac) en geç 00:22/12:23; dönem dışında hiç üretim yok.
   Bu yüzden sıradaki SON mağazanın dosyası yeniyse bütün dosyalar yenidir. api/guncelleme.js'teki donem ile AYNI olmalı. */
"use strict";
const fs = require("fs"), path = require("path"), SAAT = 3600e3;
// t anında geçerli dönemin başlangıcı (TR 00:00 ya da 12:00 = UTC 21:00 / 09:00)
const donem = t => Math.floor((t - 9 * SAAT) / (12 * SAAT)) * 12 * SAAT + 9 * SAAT;
const taze = (lm, d) => { const t = Date.parse(lm || ""); return !isNaN(t) && t >= d; };
// Tradedoubler mağazaları ("ag") bu sıraya girmez: dosyaları başka saatte, başka yerde üretilir
// Üretim sırasındaki son iki açık mağaza (sonuncu önce). İkincisi yedek: tek bir mağazanın dosyası bazen o dönem hiç üretilmiyor
const nobetciler = (stores = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8"))) =>
  stores.filter(s => !s.kapali && !s.ag).sort((a, b) => a.slug < b.slug ? 1 : -1).slice(0, 2);
/* Okumanın özeti (data/yenileme.json; yönetim sayfası ve Worker okur). donem: bütün dosyaları yeni okunan son dönem;
   okuma erken ya da eksikse bir önceki değer kalır. eski: dosyası 36 saatten uzun süredir üretilmeyen mağazalar;
   gizli: bu yüzden ürünleri gösterilmeyenler, sayfa: fiyatı ürün sayfasından okunanlar (bayat.js); toplu: fiyatları topluca değişenler ve doğrulama sonucu (dogrula.js).
   say: mağazanın gösterilen ürün sayısı; azalan: bir okumada en az üçte biri (ve en az 100'ü) kaybolan mağazalar { mağaza: [önceki, şimdiki, başladığı an, okunmamis?] }.
   Üçte ikisi dönünce ya da 3 gün sonra (yeni sayı normaldir) kalkar. okunmamis: kayıp, ürün sayfası okunamadığı için gizlenenlerden (22 Aralık 2026: Jeanslab 4.247'den 927'ye indi). */
function ozet(rapor, onceki, stores) {
  const at = Date.parse(rapor.at), d = donem(at), lm = {}; for (const s of rapor.stores) if (!s.error && s.items > 0) lm[s.store] = s.lm;
  const tam = nobetciler(stores).some(s => taze(lm[s.store], d)), eski = {};
  for (const k of Object.keys(lm)) { const t = Date.parse(lm[k] || ""); if (at - t > 36 * SAAT) eski[k] = new Date(t).toISOString(); }
  const say = Object.assign({}, onceki && onceki.say), azalan = {};
  for (const s of rapor.stores) {
    if (s.error || typeof s.kat !== "number" || s.gizli) continue;   // okunamayan ya da başka nedenle gizlenen mağazanın kendi uyarısı var
    const e = ((onceki && onceki.azalan) || {})[s.store], once = e && at - Date.parse(e[2]) < 72 * SAAT ? e[0] : say[s.store] || 0, n = ((s.beden || {}).neden) || {};
    say[s.store] = s.kat;
    if (once - s.kat >= 100 && once - s.kat >= once / 3) { azalan[s.store] = [once, s.kat, e && once === e[0] ? e[2] : rapor.at]; if ((n["okuma-eski"] || 0) + (n["henuz-okunmadi"] || 0) >= (once - s.kat) / 2) azalan[s.store].push("okunmamis"); }
  }
  const sec = a => rapor.stores.filter(s => s[a]).map(s => s.store);
  return { donem: tam ? new Date(d).toISOString() : (onceki && onceki.donem) || "", at: rapor.at, eski, gizli: sec("gizli"), sayfa: sec("sayfaFiyat"),
    say, azalan, toplu: Object.fromEntries(rapor.stores.filter(s => s.dogrulama).map(s => [s.store, s.dogrulama])) };
}
module.exports = { donem, taze, nobetciler, ozet, SAAT };
