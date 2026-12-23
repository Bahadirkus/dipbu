#!/usr/bin/env node
/* Mağazanın sepette yaptığı tutar indirimi (ör. Koton "2.500'e 500 TL | 3.500'e 1000 TL"): günlük ürün güncellemesinde kendiliğinden okunur.
   Ürün feed'i bunu yazmaz; bu yüzden mağazanın sepeti Dipbu'dakinden düşük çıkıyordu. Akinon mağazaları teklifi ürünün JSON
   görünümünde verir (?format=json: product.basket_offers[].label). Mağaza başına farklı fiyatlarda 12 ürün okunur; aynı teklif en az
   yarısındaysa data/products.js sonuna window.SEPET_TEKLIF olarak yazılır. Teklif her üründe geçmeyebilir (22 Aralık: Koton'da 6'da 4),
   bu yüzden sepet sayfası bunu tutardan düşmez, "seçili ürünlerde" diye yazar. Yalnızca "şu tutara şu kadar TL" okunur; kod, yüzde ve çoklu alım yazan parçalar atlanır.
   Okunan teklifler TEKLIF_FILE'a da yazılır: mağaza kampanyaları (tools/kampanya/oku.js) aynı ürünleri ikinci kez istemesin.
   Nezaket kuralları beden-oku.js ile aynı: dürüst User-Agent, robots.txt, istekler arası en az 1 sn. Okunamazsa hiçbir şey yazılmaz.
     node tools/feed/sepet-teklif.js [data/products.js] */
"use strict";
const fs = require("fs"), path = require("path"), robots = require("./robots.js");
const UA = "DipbuBot/1.0 (+https://dipbu.app)", MAGAZALAR = ["koton", "gap", "ms", "sportive", "madamecoco"], ORNEK = 12, ENAZ = 6;
const sayi = v => +String(v).replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
// "2.500'e 500 TL | 3.500'e 1000 TL + KTN20 KODU İLE EK %20 İndirim" → [[2500,500],[3500,1000]]; başka biçim: []
function basamak(etiket) {
  const l = [];
  for (const p of String(etiket || "").split(/[|+;]/)) {
    const m = p.trim().match(/^(\d[\d.]*)\s*(?:TL)?\s*['’]?\s*(?:e|a|ye|ya|ve üzeri(?:ne)?|üzeri(?:ne)?)\s+(\d[\d.]*)\s*TL(?:\s+[iİ]ndirim)?$/i); if (!m) continue;
    const a = sayi(m[1]), b = sayi(m[2]); if (a > 0 && b > 0 && b < a) l.push([a, b]);
  }
  return l.sort((x, y) => x[0] - y[0]);
}
// Ürün JSON'larından mağazanın yaygın teklifi: bugün geçerli ve ürünlerin en az yarısında (en az 4) aynı olan; yoksa null
function ortak(urunler, simdi) {
  if (urunler.length < ENAZ) return null;
  const oku = d => { for (const o of ((d && d.product) || {}).basket_offers || []) {
    const t = basamak(o.label), bas = Date.parse(o.start_datetime || o.start || o.start_date || ""), son = Date.parse(o.end_datetime || o.end || o.end_date || "");
    if (t.length && son > simdi && !(bas > simdi)) return { t, son: new Date(son).toISOString() };      // bitişi yazmayan teklif alınmaz
  } return null; };
  const l = urunler.map(oku).filter(Boolean);
  return l.find(a => l.filter(b => JSON.stringify(b) === JSON.stringify(a)).length >= Math.max(4, urunler.length / 2)) || null;
}
module.exports = { basamak, ortak };
if (require.main === module) (async () => {
  const F = process.argv[2] || path.join(__dirname, "..", "..", "data", "products.js"), ham = fs.readFileSync(F, "utf8").replace(/\n\/\/ Mağazanın sepet indirimi[^\n]*\nwindow\.SEPET_TEKLIF = [^\n]*\n/g, "\n");
  const w = {}; new Function("window", ham)(w);
  const uyku = ms => new Promise(r => setTimeout(r, ms));
  const getir = async u => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json,text/plain" }, signal: AbortSignal.timeout(20000) }); return { st: r.status, b: await r.text(), son: r.url }; } catch (e) { return { st: 0, b: "" }; } };
  const cikan = {}, ornek = {};
  await Promise.all(MAGAZALAR.map(async s => {
    const l = (w.DEALS || []).filter(x => x.s === s).sort((a, b) => a.now - b.now); if (l.length < ORNEK) return;
    const rb = await getir(new URL(l[0].u).origin + "/robots.txt"); if (rb.st !== 200 && rb.st !== 404) { console.log(s + ": robots.txt okunamadı (" + rb.st + "), atlandı"); return; }
    const kural = robots.coz(rb.st === 200 ? rb.b : ""), ara = Math.max(1000, kural.gecikme() * 1000), d = [], fiyat = [];
    for (let i = 0; i < ORNEK; i++) {
      const x = l[Math.round(i * (l.length - 1) / (ORNEK - 1))], u = x.u.split("#")[0] + "?format=json", y = new URL(u);
      if (!kural.izin(UA, y.pathname + y.search)) { console.log(s + ": robots.txt izin vermiyor, atlandı"); return; }
      await uyku(ara); let r = await getir(u);
      // Bedenin adresi değişmişse mağaza yönlendirir ve ?format=json düşer (22 Aralık: GAP'ta 12 üründe 8); yeni adres bir kez daha JSON istenir
      if (r.st === 200 && r.son && !/[?&]format=json/.test(r.son)) { const z = new URL(r.son); z.searchParams.set("format", "json"); if (z.origin !== y.origin && z.hostname.replace(/^www\./, "") !== y.hostname.replace(/^www\./, "") || !kural.izin(UA, z.pathname + z.search)) continue; await uyku(ara); r = await getir(z.href); }
      if (r.st === 404 || r.st === 410) continue;
      if (r.st !== 200) { console.log(s + ": ürün okunamadı (" + r.st + "), atlandı"); return; }
      try { const j = JSON.parse(r.b); if (j && j.product) { d.push(j); fiyat.push(x.now); } } catch (e) { /* ürün sayfası JSON vermedi: bu ürün sayılmaz */ }
    }
    if (d.length < ENAZ) { console.log(s + ": yalnızca " + d.length + " ürün okunabildi, atlandı"); return; }
    ornek[s] = d.map((o, i) => ({ now: fiyat[i], l: o.product.basket_offers || [] }));
    if (process.env.AYRINTI) d.forEach(o => console.log(s + " · " + JSON.stringify(((o.product || {}).basket_offers || []).map(b => { const c = Object.assign({}, b); delete c.listing_kwargs; return c; })).slice(0, 600)));
    const o = ortak(d, Date.now()); console.log(s + ": " + (o ? JSON.stringify(o) : "yaygın tutar indirimi yok")); if (o) cikan[s] = o;
  }));
  if (process.env.TEKLIF_FILE) fs.writeFileSync(process.env.TEKLIF_FILE, JSON.stringify(ornek));
  fs.writeFileSync(F, ham.replace(/\n*$/, "\n") + (Object.keys(cikan).length ? "// Mağazanın sepet indirimi (tools/feed/sepet-teklif.js): t [en az tutar, indirim TL], son bitiş anı\nwindow.SEPET_TEKLIF = " + JSON.stringify(cikan) + ";\n" : ""));
})();
