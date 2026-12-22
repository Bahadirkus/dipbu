/* Aynı ürün birden çok mağazadaysa yalnız ucuz olanı listelenir (22 Aralık 2026, Bahadır'ın kararı).
   Eşleşme KESİN olmalı, ada bakılmaz:
     - barkod (feed'in gtin alanı): barkod ürün + renk + beden başına tektir; bir barkodu ortak olan iki satır aynı ürünün aynı rengidir.
     - marka + üreticinin model kodu (stores.json "kodAlan"): barkod vermeyen mağaza için (Ayakkabı Dünyası; Taç ve Linens'in ortak
       stok kodu). Kod o mağazada tek ürünü göstermiyorsa (rengi içermeyen kod) kullanılmaz.
   Beden kaybolmaz: pahalı ürün ancak stoktaki HER bedeni daha ucuz eşlerinde de varsa gizlenir; tek bedeni bile yalnız
   ondaysa listede kalır. Bedeni bilinmeyen ucuz ürün bedeni bilinen ürünü gizleyemez. Bedensiz pahalı ürün (çanta, top)
   eşi daha ucuzsa gizlenir; bedeni bilinmeyen pahalı ayakkabı ve giysi, ucuz eşlerinde en az 3 beden varsa gizlenir (ucuzda
   bir iki beden kaldıysa diğer bedenler pahalı mağazada olabilir, o yüzden kalır).
   Kayıt tutulmaz: her ürün güncellemesinde o anki fiyat ve stokla baştan hesaplanır. Ucuz olan tükenir ya da pahalanırsa
   gizlenen ürün o güncellemede kendiliğinden geri gelir. */
"use strict";
const { yerTutucu, BEDENLI, bedensizTur } = require("./beden.js");
const EN_AZ_BEDEN = 3, bedenliMi = r => BEDENLI.has(r.p) && !bedensizTur(r.n);
const kod = v => String(v == null ? "" : v).toUpperCase().replace(/[^A-Z0-9]/g, "");
const markaK = v => String(v || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]/g, "");
// Geçerli barkod (EAN-8, UPC-12, EAN-13, GTIN-14; sağlama hanesi tutmalı) → 14 hane; değilse ""
function barkod(v) {
  const g = String(v || "").trim(); if (!/^(\d{8}|\d{12,14})$/.test(g) || /^0+$/.test(g)) return "";
  const d = g.padStart(14, "0"); let t = 0; for (let i = 0; i < 13; i++) t += +d[i] * (i % 2 ? 1 : 3);
  return (10 - t % 10) % 10 === +d[13] ? d : "";
}
/* Model kodu: cfg.kodAlan = [alan, kalıp] (kalıbın ilk grubu koddur); cfg.kodAile: markanın yerine geçen ortak ad (Taç ve Linens
   aynı stok kodunu kullanır). oku(alan) → feed satırındaki değer. */
function modelKodu(cfg, marka, oku) {
  if (!cfg.kodAlan) return "";
  const m = String(oku(cfg.kodAlan[0]) || "").match(new RegExp(cfg.kodAlan[1])), k = m ? kod(m[1]) : "", b = cfg.kodAile || markaK(marka);
  return b && k.length >= 6 && /\d/.test(k) ? b + ":" + k : "";
}
const bedenK = v => String(v).toUpperCase().replace(/,/g, ".").replace(/\s+/g, "").replace(/[-/]/g, "/").replace(/^(\d)XL$/, (m, n) => +n > 1 ? "X".repeat(+n) + "L" : m);
const gercek = r => (r.sz || []).filter(v => !yerTutucu(v));

/* rows: bütün mağazaların listelenebilir satırları. Kullanılan alanlar: s (mağaza), u, now, sz, br,
   bk: ürünün bütün barkodları (tükenen bedenlerinki de: ürünün aynı olduğunu gösterir),
   bs: [[beden, barkod]] yalnız listelenen fiyattaki stoktaki bedenler, kd: model kodu.
   sira: mağaza sırası (eşit fiyatta son ölçüt). Döner: gizlenen satır → yerine gösterilen en ucuz eşi (Map). */
function pahaliBul(rows, sira) {
  const no = {}; (sira || []).forEach((s, i) => { no[s] = i; });
  // Aynı mağazada birden çok ürünü gösteren kod güvenilmez
  const kodSay = new Map(); rows.forEach(r => { if (r.kd) { const k = r.s + "|" + r.kd; kodSay.set(k, (kodSay.get(k) || 0) + 1); } });
  const kodu = new Map(); rows.forEach(r => { if (r.kd && kodSay.get(r.s + "|" + r.kd) === 1) kodu.set(r, r.kd); });
  // Kodu olmayan mağazanın ürünü kodu barkod eşinden alır (FLO → Sporthink'teki aynı barkodun kodu)
  const bkKod = new Map(); kodu.forEach((k, r) => (r.bk || []).forEach(g => { if (!bkKod.has(g)) bkKod.set(g, k); else if (bkKod.get(g) !== k) bkKod.set(g, ""); }));
  rows.forEach(r => { if (r.kd || kodu.has(r)) return; const g = (r.bk || []).find(x => bkKod.get(x)); if (g) kodu.set(r, bkKod.get(g)); });
  const kimlik = r => { const k = (r.bk || []).slice(); if (kodu.has(r)) k.push("k" + kodu.get(r)); return k; };
  // Yalnız kimliği başka mağazada da geçen ürünlere bakılır
  const magz = new Map(); rows.forEach(r => kimlik(r).forEach(k => { const o = magz.get(k); if (!o) magz.set(k, r.s); else if (o !== r.s) magz.set(k, "*"); }));
  const aday = rows.filter(r => r.now > 0 && kimlik(r).some(k => magz.get(k) === "*"));
  const kendi = r => markaK(r.br) === markaK(r.s) ? 0 : 1;
  // Ucuz önce; fiyat eşitse bedeni çok olan, sonra markanın kendi mağazası, sonra mağaza sırası (sonuç her okumada aynı olsun)
  aday.sort((a, b) => a.now - b.now || gercek(b).length - gercek(a).length || kendi(a) - kendi(b) || (no[a.s] || 0) - (no[b.s] || 0) || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0));
  const gosterilen = new Map(), out = new Map(); out.kalan = 0;   // kalan: daha ucuz eşi olduğu hâlde bedeni için listede kalan
  for (const r of aday) {
    const K = kimlik(r), es = []; K.forEach(k => (gosterilen.get(k) || []).forEach(o => { if (o.s !== r.s && !es.includes(o)) es.push(o); }));
    const bd = gercek(r); let gizle = false;
    if (es.length) {
      if (!bd.length) { const n = new Set([].concat(...es.map(o => gercek(o).map(bedenK)))).size; gizle = !n || n >= EN_AZ_BEDEN || !bedenliMi(r); }
      else {
        const bilinen = es.filter(o => gercek(o).length), bar = new Set([].concat(...bilinen.map(o => (o.bs || []).map(x => x[1])))), ad = new Set([].concat(...bilinen.map(o => gercek(o).map(bedenK))));
        gizle = bd.every(v => ad.has(bedenK(v)) || (r.bs || []).some(x => x[0] === v && bar.has(x[1])));
      }
    }
    if (gizle) { out.set(r, es.reduce((a, o) => o.now < a.now ? o : a)); continue; }
    if (es.length) out.kalan++;
    K.forEach(k => { const l = gosterilen.get(k); if (l) l.push(r); else gosterilen.set(k, [r]); });
  }
  return out;
}
module.exports = { barkod, modelKodu, pahaliBul, bedenK };
