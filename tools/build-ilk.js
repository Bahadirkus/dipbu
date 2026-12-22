#!/usr/bin/env node
/* İlk ekran listesi: data/products.js'ten yalnızca ana sayfanın ilk ekranlarına yetecek ürünler → data/ilk.js
   Kullanım: node tools/build-ilk.js [data/products.js] [data/ilk.js]   (her yayında çalışır; depoya girmez)
   Ana sayfa bununla hemen çizilir, tam liste arkadan iner (index.html). Ürün satırları products.js'ten OLDUĞU GİBİ alınır:
   fiyat, beden ve tarih birebir aynıdır. Dosya kurulamazsa yazılmaz ve site eskisi gibi tam listeyle açılır.
   Seçim: her cinsiyette mağazalar dönüşümlü, mağaza içinde Dipbu puanı yüksek olan önce (uygulamadaki sıranın aynı ölçütü). */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const GIR = process.argv[2] || path.join(ROOT, "data/products.js"), CIK = process.argv[3] || path.join(ROOT, "data/ilk.js"), KAC = 240;
fs.rmSync(CIK, { force: true });
const metin = fs.readFileSync(GIR, "utf8"), w = {};
new Function("window", fs.readFileSync(path.join(ROOT, "data/campaigns.js"), "utf8"))(w);
new Function("window", metin)(w);
const D = w.DEALS || [], EV = new Set((w.PRODUCTS || []).filter(p => p.g === "ev").map(p => p.k)), KAT = new Set((w.PRODUCTS || []).map(p => p.k));
const L = metin.split("\n"), bas = L.indexOf("window.DEALS = ["), son = L.indexOf("];", bas);
if (bas < 0 || son - bas - 1 !== D.length) { console.log("ilk ekran listesi: products.js satırları ürün sayısıyla uyuşmuyor, atlandı"); process.exit(0); }
/* Uygulamanın listeden çıkardığı ürün burada da sayılmaz ve sıra aynıdır (assets/app.js findsRaw ile aynı ölçüt): kategori kısa
   yollarının sırası ana sayfada ve kategori sayfasında bir olsun. Ayrışırsa yayın testi ("kategori satırı") kalır. */
const an = v => new Date(v + ":00+03:00").getTime(), GOR = w.PRODUCT_SEEN || {}, SON = Math.max(0, ...Object.values(GOR).map(an).filter(t => t > 0));
const uygun = D.map((x, i) => {
  const eff = x.bp > 0 && x.bp < x.now ? x.bp : x.now, olc = x.onc > eff ? x.onc : x.r30 > eff ? x.r30 : 0, yeter = olc - eff >= 5 && (olc - eff) / olc >= 0.01;
  const ref = yeter ? olc : x.old, ger = yeter && ((x.r30 > 0 && x.tk >= 1 && eff < x.r30) || (x.onc > eff && x.dd >= 0 && x.dd <= 30));
  return { x, i, eff, pct: ref > eff ? Math.round((1 - eff / ref) * 100) : 0, img: (w.IMG_OK || {})[x.s] ? x.img : "", ok: ger || (x.old > eff && !(x.r30 > 0 && x.tk >= 7 && eff >= x.r30)) };
}).filter(({ x, ok }) => ok && w.BRANDS[x.s] && KAT.has(x.p) && !EV.has(x.p) && x.u && !(GOR[x.s] && SON - an(GOR[x.s]) > 14 * 3600e3))
  .sort((a, b) => (b.x.pz || 0) - (a.x.pz || 0) || b.pct - a.pct || a.eff - b.eff);
const sec = new Set(), kat = {};
["all", "kadin", "erkek", "cocuk"].forEach(k => {
  const l = uygun.filter(({ x }) => k === "all" || (x.g || []).includes(k)), by = {}, say = {}, img = {};
  l.forEach(({ x, i, img: g }) => { say[x.p] = (say[x.p] || 0) + 1; if (!img[x.p] && g) img[x.p] = g; if (g) (by[x.s] = by[x.s] || []).push(i); });
  const q = Object.values(by);   // liste zaten puan sırasında
  let n = 0; for (let i = 0; n < KAC && q.some(v => i < v.length); i++) q.forEach(v => { if (i < v.length && n < KAC) { sec.add(v[i]); n++; } });
  kat[k] = { keys: Object.keys(say).sort((a, b) => say[b] - say[a]), img };   // kategori kısa yollarının sırası tam listeden
});
const satir = L.slice(bas + 1, son).filter((s, i) => sec.has(i));
fs.writeFileSync(CIK, ["/* tools/build-ilk.js yazar */"].concat(L.slice(L.findIndex(s => s.startsWith("window.")), bas + 1), satir, L.slice(son), ["window.DIPBU_ILK = " + JSON.stringify({ kat }) + ";", ""]).join("\n"));
console.log("ilk ekran listesi: " + sec.size + " / " + D.length + " ürün, gzip " + Math.round(require("zlib").gzipSync(fs.readFileSync(CIK)).length / 1024) + " KB");
