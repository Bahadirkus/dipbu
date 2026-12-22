#!/usr/bin/env node
/* Mağaza geneli sepet indirimi (ör. Koton "2.500'e 500 TL | 3.500'e 1000 TL"): günlük ürün güncellemesinde kendiliğinden okunur.
   Ürün feed'i bunu yazmaz; bu yüzden mağazanın sepeti Dipbu'dakinden düşük çıkıyordu. Akinon mağazaları teklifi ürünün JSON
   görünümünde verir (?format=json: product.basket_offers[].label). Mağaza başına farklı fiyatlarda 6 ürün okunur; teklif ALTISINDA da
   birebir aynıysa mağaza geneli sayılır ve data/products.js sonuna window.SEPET_TEKLIF olarak yazılır. Sepet sayfası bunu tutardan
   düşmez, mağazanın indirimi diye yazar. Yalnızca "şu tutara şu kadar TL" okunur; kod, yüzde ve çoklu alım yazan parçalar atlanır.
   Nezaket kuralları beden-oku.js ile aynı: dürüst User-Agent, robots.txt, istekler arası en az 1 sn. Okunamazsa hiçbir şey yazılmaz.
     node tools/feed/sepet-teklif.js [data/products.js] */
"use strict";
const fs = require("fs"), path = require("path"), robots = require("./robots.js");
const UA = "DipbuBot/1.0 (+https://dipbu.app)", MAGAZALAR = ["koton", "gap", "ms", "sportive", "madamecoco"], ORNEK = 6;
const sayi = v => +String(v).replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
// "2.500'e 500 TL | 3.500'e 1000 TL + KTN20 KODU İLE EK %20 İndirim" → [[2500,500],[3500,1000]]; başka biçim: []
function basamak(etiket) {
  const l = [];
  for (const p of String(etiket || "").split(/[|+;]/)) {
    const m = p.trim().match(/^(\d[\d.]*)\s*(?:TL)?\s*['’]?\s*(?:e|a|ye|ya|ve üzeri(?:ne)?|üzeri(?:ne)?)\s+(\d[\d.]*)\s*TL(?:\s+indirim)?$/i); if (!m) continue;
    const a = sayi(m[1]), b = sayi(m[2]); if (a > 0 && b > 0 && b < a) l.push([a, b]);
  }
  return l.sort((x, y) => x[0] - y[0]);
}
// Ürün JSON'larından mağaza geneli teklif: bugün geçerli ve hepsinde aynı olan; yoksa null
function ortak(urunler, simdi) {
  if (urunler.length < ORNEK) return null;
  const oku = d => { for (const o of ((d && d.product) || {}).basket_offers || []) {
    const t = basamak(o.label), bas = Date.parse(o.start_datetime || o.start || o.start_date || ""), son = Date.parse(o.end_datetime || o.end || o.end_date || "");
    if (t.length && son > simdi && !(bas > simdi)) return { t, son: new Date(son).toISOString() };      // bitişi yazmayan teklif alınmaz
  } return null; };
  const l = urunler.map(oku), k = JSON.stringify(l[0]);
  return l[0] && l.every(x => JSON.stringify(x) === k) ? l[0] : null;
}
module.exports = { basamak, ortak };
if (require.main === module) (async () => {
  const F = process.argv[2] || path.join(__dirname, "..", "..", "data", "products.js"), ham = fs.readFileSync(F, "utf8").replace(/\n\/\/ Mağaza geneli sepet indirimi[^\n]*\nwindow\.SEPET_TEKLIF = [^\n]*\n/g, "\n");
  const w = {}; new Function("window", ham)(w);
  const uyku = ms => new Promise(r => setTimeout(r, ms));
  const getir = async u => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json,text/plain" }, signal: AbortSignal.timeout(20000) }); return { st: r.status, b: await r.text() }; } catch (e) { return { st: 0, b: "" }; } };
  const cikan = {};
  await Promise.all(MAGAZALAR.map(async s => {
    const l = (w.DEALS || []).filter(x => x.s === s).sort((a, b) => a.now - b.now); if (l.length < ORNEK) return;
    const rb = await getir(new URL(l[0].u).origin + "/robots.txt"); if (rb.st !== 200 && rb.st !== 404) { console.log(s + ": robots.txt okunamadı (" + rb.st + "), atlandı"); return; }
    const kural = robots.coz(rb.st === 200 ? rb.b : ""), ara = Math.max(1000, kural.gecikme() * 1000), d = [];
    for (let i = 0; i < ORNEK; i++) {
      const x = l[Math.round(i * (l.length - 1) / (ORNEK - 1))], u = x.u.split("#")[0] + "?format=json", y = new URL(u);
      if (!kural.izin(UA, y.pathname + y.search)) { console.log(s + ": robots.txt izin vermiyor, atlandı"); return; }
      await uyku(ara); const r = await getir(u); if (r.st !== 200) { console.log(s + ": ürün okunamadı (" + r.st + "), atlandı"); return; }
      try { d.push(JSON.parse(r.b)); } catch (e) { console.log(s + ": yanıt JSON değil, atlandı"); return; }
    }
    if (process.env.AYRINTI) d.forEach(o => console.log(s + " · " + JSON.stringify(((o.product || {}).basket_offers || []).map(b => { const c = Object.assign({}, b); delete c.listing_kwargs; return c; })).slice(0, 600)));
    const o = ortak(d, Date.now()); console.log(s + ": " + (o ? JSON.stringify(o) : "mağaza geneli tutar indirimi yok")); if (o) cikan[s] = o;
  }));
  fs.writeFileSync(F, ham.replace(/\n*$/, "\n") + (Object.keys(cikan).length ? "// Mağaza geneli sepet indirimi (tools/feed/sepet-teklif.js): t [en az tutar, indirim TL], son bitiş anı\nwindow.SEPET_TEKLIF = " + JSON.stringify(cikan) + ";\n" : ""));
})();
