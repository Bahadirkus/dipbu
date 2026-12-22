/* Yalnız sepette geçerli fiyat (22 Aralık 2026 ölçümü: M&S, Hatemoğlu ve Sportive'in feed'i sepet tutarını düz fiyat gibi veriyor; tutar doğru,
   sepette geçerli olduğu yazmıyor). uygula: aday ürünler gecelik sayfa okumasına yazılır (beden-oku.js). tur "kurus": kuruşu hesaplanmış bir tutara
   benzeyenler (M&S'te 45 adayın 42'si sepet tutarı, düz kuruşlu 65 ürünün hiçbiri değil) · "indirimli": bütün indirimliler (Hatemoğlu 40'ta 39).
   Okuma 38 saatten yeni ve bizdeki fiyat okumadan beri aynıysa:
     sayfada aynı sepet tutarı varsa satıra et (etiket fiyatı) yazılır · sepet tutarı yoksa ve sayfadaki fiyat bizdekinden yüksekse feed geride
     kalmıştır, sayfadaki fiyat geçerlidir (sayfa bizde olmayan bir bedeni gösteriyorsa değil: o bedenin fiyatı farklı olabilir) · sayfanın
     gösterdiği beden tükenmişse o beden düşer, başka bedeni kalmayan ürün listeden çıkar. Başka durumda dokunulmaz, tahmin yok. */
"use strict";
const SINIR_DK = 38 * 60, DUZ = new Set([0, 50, 90, 95, 99]), ayni = (a, b) => Math.abs(a - b) < 0.01, sade = b => String(b).replace(/[\s+]+/g, "").toLowerCase();
const aday = (tur, r) => tur === "indirimli" ? r.old > r.now : !DUZ.has(Math.round(r.now * 100) % 100);
function uygula(tur, rows, prices, durum, simdiDk) {
  const SP = (durum && durum.sp) || {}, z = { aday: [], gorulen: 0, duzelen: 0, tukenen: 0 };
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (!(r.now > 0) || !aday(tur, r) || String(r.u).includes("#")) continue;
    z.aday.push([r.u, r.old > r.now ? 1 : 0, "", r.now]); const e = SP[r.u];
    if (!e || simdiDk - e[0] > SINIR_DK || !ayni(e[3], r.now)) continue;
    const bd = e[4] || "", bizde = !bd || (r.sz || []).some(b => sade(b) === sade(bd));
    if (e[5] === 0 && bd && bizde) {
      z.tukenen++; r.sz = r.sz.filter(b => sade(b) !== sade(bd));
      if (!r.sz.length) { rows.splice(i, 1); delete prices[r.u]; continue; }
    }
    if (!(e[2] > r.now)) continue;
    if (ayni(e[1], r.now)) { r.et = e[2]; z.gorulen++; }
    else if (!e[1] && e[5] && bizde && e[2] > r.now + 1) { r.now = e[2]; if (r.old < r.now) r.old = r.now; if (prices[r.u]) prices[r.u] = r.now; z.duzelen++; }
  }
  return z;
}
module.exports = { uygula, aday };
