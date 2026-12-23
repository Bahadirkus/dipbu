/* Adı yalnız türünü ya da model kodunu söyleyen ürün (Jeanslab "MONT", "TRİKO", "2001 D-MACRO"): kartta hangi mont olduğu anlaşılmıyor.
   Ad, mağazanın kendi bilgisiyle ve kendi yazım düzeniyle tamamlanır: renk (ürün sayfasındaki renk alanı, tools/feed/beden-oku.js) +
   kimin için (kategori yolu) + tür: "SİYAH ERKEK MONT". Bilinmeyen parça yazılmaz. Marka kartta ayrı durduğu için ada eklenmez.
   Yalnız stores.json "kisaAd" mağazasında; çok sözcüklü adlara dokunulmaz. Test: tools/feed/sinif-test.js */
"use strict";
const { kucuk } = require("./sinif.js");
const buyuk = t => String(t).toLocaleUpperCase("tr-TR");
const kisa = n => String(n || "").replace(/_/g, " ").trim().split(/\s+/).length <= 2;
const YABANCI = { "jeans trousers": "JEAN PANTOLON", "shoulder bag": "OMUZ ÇANTASI", "desert boot": "BOT", "eşof": "EŞOFMAN", borsa: "ÇANTA", zaino: "SIRT ÇANTASI" };   // Jeanslab'in yabancı dilde kalmış tür adları (borsa: çanta, zaino: sırt çantası)
// Sayfanın renk alanı ada ancak renk sözcüğü gibi görünüyorsa girer ("Koyu Mavi"); "Renksiz", kod ya da uzun metin girmez
const renkAd = r => { const t = String(r || "").trim(); return /^[\p{L}]+([ \-/][\p{L}]+){0,2}$/u.test(t) && t.length <= 24 && !/renksiz|diğer|standart|karışık|yok/.test(kucuk(t)) ? buyuk(t) : ""; };
const kimAd = gr => { const t = kucuk(gr); return /(çocuk|bebek|kız(?![a-zçğıöşü]))/.test(t) ? (/kız/.test(t) ? "KIZ ÇOCUK" : /erkek/.test(t) ? "ERKEK ÇOCUK" : /bebek/.test(t) ? "BEBEK" : "ÇOCUK") : /unisex/.test(t) || (/kadın/.test(t) && /erkek/.test(t)) ? "UNISEX" : /kadın/.test(t) ? "KADIN" : /erkek/.test(t) ? "ERKEK" : ""; };
/* n: mağazanın adı · renk: sayfadan · gr: kimin için yazısı · son: kategori yolunun son adımı · catOf: addan kategori (tools/collect.js) */
function tamAd(n, { renk, gr, son }, catOf) {
  if (!kisa(n)) return n;
  let ad = String(n).replace(/_/g, " ").trim(), tur = buyuk(YABANCI[kucuk(ad)] || ad); const ilk = kucuk(ad.split(/\s+/)[0]);
  if (!catOf(tur) && !/^(top|polo)$/.test(kucuk(ad))) {   // ad türünü söylemiyor (model kodu): tür mağazanın yolundan, model adı sonda kalır
    const y = catOf(son) ? buyuk(son) : ""; if (!y) return n;
    tur = y + " " + (YABANCI[ilk] ? buyuk(ad).split(/\s+/).slice(1).join(" ") : ad);
  }
  const var_ = kucuk(tur), r = renkAd(renk), k = kimAd(gr);
  return [r && !var_.includes(kucuk(r)) ? r : "", k && !/(kadın|erkek|çocuk|unisex)/.test(var_) ? k : "", tur].filter(Boolean).join(" ");
}
module.exports = { kisa, tamAd, renkAd };
