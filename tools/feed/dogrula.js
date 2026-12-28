/* Toplu fiyat değişimi doğrulaması (22 Aralık 2026): bir okumada mağazanın ürünlerinin en az %15'inin (ve en az 50 ürünün) fiyatı değiştiyse
   ya da ürünlerinin en az üçte biri birden kaybolduysa, değişen ürünlerden 8 tanesi mağazanın kendi sayfasından okunup feed'le karşılaştırılır.
     uyuyor     : değişim gerçek, yayınlanır · uyusmuyor: çoğunun fiyatı tutmuyor ya da tükenmiş; mağaza bu okumada gösterilmez (run.js), fiyat
                  geçmişi ve fiyat alarmı yazılmaz · belirsiz: sayfası okunamayan mağaza; yayınlanır, yönetim sayfası uyarır.
   Yalnızca robots.txt'si izin veren mağazalar (tools/ortak/sayfa-oku.mjs MAGAZA), mağazaya 1,1 saniyede bir istek, kendimizi tanıtarak; engel görülünce durulur. */
"use strict";
const path = require("path"), { pathToFileURL } = require("url");
// TOPLU_EN_AZ yalnız testte verilir
const PAY = 0.15, EN_AZ = +(process.env.TOPLU_EN_AZ || 50), KAYIP = 1 / 3, ORNEK = 8, UA = "DipbuBot/1.0 (+https://dipbu.app)";
// Bir önceki ölçüme göre değişim. PH: adres → [[gün, fiyat], ...], SH: adres → son görüldüğü gün
function degisim(PH, SH, prices, gun) {
  let art = 0, az = 0, ort = 0, kayip = 0, onceki = 0; const aday = [];
  for (const u of Object.keys(prices)) { const a = PH[u], s = a && a[a.length - 1]; if (!s || !(prices[u] > 0)) continue; ort++; if (prices[u] > s[1]) art++; else if (prices[u] < s[1]) az++; else continue; aday.push(u); }
  for (const u of Object.keys(SH)) if (SH[u] >= gun - 1) { onceki++; if (!prices[u]) kayip++; }
  const toplu = art + az >= EN_AZ && art + az >= ort * PAY, bosaldi = kayip >= EN_AZ && kayip >= onceki * KAYIP; if (!toplu && !bosaldi) return null;
  const l = (toplu ? aday : Object.keys(prices)).filter(u => !u.includes("#")).sort(), ad = Math.max(1, l.length / ORNEK), ornek = [];
  for (let i = 0; i < ORNEK && Math.floor(i * ad) < l.length; i++) { const u = l[Math.floor(i * ad)]; ornek.push([u, prices[u]]); }
  return { art, az, ort, kayip, onceki, ornek };
}
const ayni = (a, b) => Math.abs(a - b) <= Math.max(1, b * 0.01);
async function dogrula(store, d, cek = fetch, bekle = ms => new Promise(r => setTimeout(r, ms)), yeniHost = "") {   // yeniHost: henüz eklenmemiş mağaza (magaza-dene.js)
  const { MAGAZA, robotIzin, sayfaOku, sepetFiyati } = await import(pathToFileURL(path.join(__dirname, "..", "ortak", "sayfa-oku.mjs")).href), host = MAGAZA[store] || yeniHost, s = { okunan: 0, tutan: 0, fark: [] };
  if (!host) return Object.assign(s, { sonuc: "belirsiz", neden: "sayfası okunmuyor" });
  const al = u => cek(u, { headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "tr-TR,tr" }, signal: AbortSignal.timeout(15000) });
  try {
    const r = await al("https://" + host + "/robots.txt"), rb = r.status === 200 ? await r.text() : ""; if ((r.status !== 200 && r.status !== 404) || /<html/i.test(rb)) return Object.assign(s, { sonuc: "belirsiz", neden: "robots.txt okunamadı" });
    for (const [u, p] of d.ornek) {
      const x = new URL(u); if (x.hostname !== host || !robotIzin(rb, x.pathname + x.search)) continue; await bekle(1100);
      let q; try { q = await al(u); } catch (e) { continue; } if ([401, 403, 429, 503].includes(q.status)) { s.neden = "engel " + q.status; break; }
      if (q.status === 404 || q.status === 410) { s.okunan++; s.fark.push(u + " kalkmış"); continue; } if (q.status !== 200) continue;
      const h = await q.text(), v = sayfaOku(h), sf = v && sepetFiyati(store, h, v.now);   // feed ya sepette geçerli tutarı ya etiketi verir (sepette.js)
      if (!v || (q.url && new URL(q.url).pathname !== x.pathname)) continue; s.okunan++;
      if (v.stok && (sf || [v.now]).some(q => ayni(p, q))) s.tutan++; else s.fark.push(u + " feed " + p + ", site " + v.now + (v.stok ? "" : " (tükenmiş)"));
    }
  } catch (e) { s.neden = "ağ hatası"; }
  s.sonuc = s.okunan < 4 ? "belirsiz" : s.fark.length > s.okunan / 2 ? "uyusmuyor" : "uyuyor"; return s;
}
module.exports = { degisim, dogrula };
