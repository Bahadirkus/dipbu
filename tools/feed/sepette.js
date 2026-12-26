/* Yalnız sepette geçerli fiyat (22 Aralık 2026 ölçümü: M&S, Hatemoğlu ve Sportive'in feed'i sepet tutarını düz fiyat gibi veriyor; tutar doğru,
   sepette geçerli olduğu yazmıyor). uygula: aday ürünler gecelik sayfa okumasına yazılır (beden-oku.js). tur "kurus": kuruşu hesaplanmış bir tutara
   benzeyenler (M&S'te 45 adayın 42'si sepet tutarı, düz kuruşlu 65 ürünün hiçbiri değil) · "hepsi": bütün ürünler (Hatemoğlu'nda indirimsiz ürün de sepette %10 iniyor, feed etiketi veriyor;
   Kütahya) · "sira": bütün ürünler ama bir gecede yetişmez (Saat&Saat, 12.500 ürün); sepette ucuz olduğu görülenler her gece önce okunur
   · "gece": bütün ürünler, yalnız gece okumasında (Sportive, M&S; 25 Aralık 2026: düz kuruşlu 1.872 ürünün sayfası hiç okunmuyordu, bir Nike tenis serisinin 33 ürününden 7'si mağazada 200-300 TL pahalıydı; M&S'te 8.069 ürün aynı durumdaydı).
   Okuma 38 saatten yeni ve bizdeki fiyat okumadan beri aynıysa:
     sayfada aynı sepet tutarı varsa satıra et (etiket fiyatı) yazılır · sepet tutarı yoksa ve sayfadaki fiyat bizdekinden yüksekse feed geride
     kalmıştır, sayfadaki fiyat geçerlidir; sepet tutarı bizdekinden yüksekse de feed geridedir, sepet tutarı ve etiket yazılır (sayfa bizde olmayan bir bedeni gösteriyorsa değil: o bedenin fiyatı farklı olabilir) · sayfanın
     gösterdiği beden tükenmişse o beden düşer, başka bedeni kalmayan ürün listeden çıkar; beden göstermeden "stokta yok" diyorsa ürün çıkar. Mağazadaki adresi bu ürünü açmıyorsa (silinmiş, kategoriye ya da başka ürüne yönleniyor) ürün
     çıkar, adresi düzelince geri gelir. Başka durumda dokunulmaz, tahmin yok.
     feed etiket fiyatını veriyor, sayfada daha düşük sepet tutarı var ve etiket bizdekiyle aynıysa sepet tutarı r.sk'ye yazılır. Fiyat geçmişine
     ve ölçüme etiket girer (geçmişte sepet tutarı ölçülmedi, düşüş sayılmaz); satıra ölçümden sonra bitir() ile geçer. */
"use strict";
const SINIR_DK = 38 * 60, DUZ = new Set([0, 50, 90, 95, 99]), ayni = (a, b) => Math.abs(a - b) < 0.01, sade = b => String(b).replace(/[\s+]+/g, "").toLowerCase();
// Kütahya'nın sayfası kuruşu yazmaz (feed 799,20; sayfa 799)
const etiketAyni = (sayfa, biz) => Number.isInteger(sayfa) ? Math.abs(sayfa - biz) < 1 : ayni(sayfa, biz);
const aday = (tur, r) => tur === "hepsi" || tur === "sira" || tur === "gece" ? true : !DUZ.has(Math.round(r.now * 100) % 100);
function uygula(tur, rows, prices, durum, simdiDk) {
  const SP = (durum && durum.sp) || {}, z = { aday: [], gorulen: 0, sepetUcuz: 0, duzelen: 0, tukenen: 0, acilmayan: 0 };
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (!(r.now > 0) || !aday(tur, r) || String(r.u).includes("#")) continue;
    z.aday.push([r.u, r.old > r.now ? 1 : 0, "", r.now]); const e = SP[r.u];
    if (e && e[2] === 0 && simdiDk - e[0] <= SINIR_DK) { z.acilmayan++; rows.splice(i, 1); delete prices[r.u]; continue; }   // mağazadaki adresi silinmiş ya da başka sayfa açıyor (beden-oku.js)
    if (!e || simdiDk - e[0] > SINIR_DK || !ayni(e[3], r.now)) continue;
    const bd = e[4] || "", bizde = !bd || (r.sz || []).some(b => sade(b) === sade(bd));
    if (e[5] === 0 && !bd) { z.tukenen++; rows.splice(i, 1); delete prices[r.u]; continue; }   // sayfa ürünün kendisi için "stokta yok" diyor (23 Aralık 2026: Sportive'de son bedeni biten 5 ürün feed'de duruyordu)
    if (e[5] === 0 && bd && bizde) {
      z.tukenen++; r.sz = r.sz.filter(b => sade(b) !== sade(bd));
      if (!r.sz.length) { rows.splice(i, 1); delete prices[r.u]; continue; }
    }
    if (e[1] > 0 && e[1] < r.now && etiketAyni(e[2], r.now)) { if (!bd || bizde) { r.sk = e[1]; z.sepetUcuz++; } continue; }
    if (!(e[2] > r.now)) continue;
    if (ayni(e[1], r.now)) { r.et = e[2]; z.gorulen++; }
    else if (e[1] > r.now + 1) { if (e[5] && bizde) { r.now = e[1]; r.et = e[2]; if (r.old < r.et) r.old = r.et; if (prices[r.u]) prices[r.u] = r.now; z.duzelen++; } }   // feed geride, sepet tutarı da bizdekinden yüksek (25 Aralık 2026: Sportive DR1346-451, bizde 1.143,92, sepette 1.519,20)
    else if (!e[1] && e[5] && bizde && e[2] > r.now + 1) { r.now = e[2]; if (r.old < r.now) r.old = r.now; if (prices[r.u]) prices[r.u] = r.now; z.duzelen++; }
  }
  return z;
}
/* Ölçümden sonra: ödenen tutar satıra yazılır, etiket et'te kalır. Düşüşü etiketten ölçülmemişse kıyas alanları silinir: sepet indirimi
   "Dipbu onaylı düşüş" gibi görünmez, mağazanın kendi indirimi olarak kalır. olculen: run.js'in onay kuralı. */
function bitir(rows, olculen) {
  for (const r of rows) {
    if (!(r.sk > 0)) continue;
    if (!olculen(r)) { delete r.r30; delete r.dd; delete r.onc; delete r.dz; }
    r.et = r.now; r.now = r.sk; if (!(r.old > r.et)) r.old = r.et; delete r.dip; delete r.sk;
  }
}
module.exports = { uygula, bitir, aday };
