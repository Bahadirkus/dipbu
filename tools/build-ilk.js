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
const uygun = D.map((x, i) => [x, i]).filter(([x]) => w.BRANDS[x.s] && KAT.has(x.p) && !EV.has(x.p) && x.img && x.u);
const sec = new Set(), kat = {};
["all", "kadin", "erkek", "cocuk"].forEach(k => {
  const l = uygun.filter(([x]) => k === "all" || (x.g || []).includes(k)), by = {}, say = {}, img = {};
  l.forEach(e => { (by[e[0].s] = by[e[0].s] || []).push(e); const p = e[0].p; say[p] = (say[p] || 0) + 1; if (!img[p]) img[p] = e[0].img; });
  const q = Object.values(by); q.forEach(v => v.sort((a, b) => (b[0].pz || 0) - (a[0].pz || 0)));
  let n = 0; for (let i = 0; n < KAC && q.some(v => v[i]); i++) q.forEach(v => { if (v[i] && n < KAC) { sec.add(v[i][1]); n++; } });
  kat[k] = { keys: Object.keys(say).sort((a, b) => say[b] - say[a]), img };   // kategori kısa yollarının sırası tam listeden
});
const satir = L.slice(bas + 1, son).filter((s, i) => sec.has(i));
fs.writeFileSync(CIK, ["/* tools/build-ilk.js yazar */"].concat(L.slice(L.findIndex(s => s.startsWith("window.")), bas + 1), satir, L.slice(son), ["window.DIPBU_ILK = " + JSON.stringify({ kat }) + ";", ""]).join("\n"));
console.log("ilk ekran listesi: " + sec.size + " / " + D.length + " ürün, gzip " + Math.round(require("zlib").gzipSync(fs.readFileSync(CIK)).length / 1024) + " KB");
