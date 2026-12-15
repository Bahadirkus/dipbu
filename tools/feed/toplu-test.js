#!/usr/bin/env node
// Toplu yeniden fiyatlama: mağaza ürünlerinin yarısından fazlasını aynı gün aynı oranda indirdiyse onay verilmez
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "run.js"), "utf8");
const { topluGunler, topluMu } = new Function(src.slice(src.indexOf("function topluGunler"), src.indexOf("function hYaz")) + "\nreturn {topluGunler,topluMu};")();
const magaza = (n, dusenSayisi, oranOf) => { const P = {}, S = {}; for (let i = 0; i < n; i++) { const eski = 1000 + i; P["u" + i] = i < dusenSayisi ? [[10, eski], [15, Math.round(eski * (1 - oranOf(i)) * 100) / 100]] : [[10, eski]]; S["u" + i] = 15; } return [P, S]; };
const T = [
  ["100 üründen 80'i aynı gün %40 düştü → toplu", () => { const [P, S] = magaza(100, 80, () => 0.4); const TG = topluGunler(P, S); return topluMu(TG, 15, 40); }, true],
  ["100 üründen 10'u farklı oranlarda düştü → toplu değil", () => { const [P, S] = magaza(100, 10, i => 0.05 + i * 0.03); const TG = topluGunler(P, S); return Object.keys(TG).length > 0; }, false],
  ["1000 üründen 60'ı %40 düştü (yarısından az) → toplu değil", () => { const [P, S] = magaza(1000, 60, () => 0.4); return topluMu(topluGunler(P, S), 15, 40); }, false],
  ["40 ürünlük mağazada hepsi %30 düştü (50'den az) → toplu değil", () => { const [P, S] = magaza(40, 40, () => 0.3); return topluMu(topluGunler(P, S), 15, 30); }, false],
  ["yuvarlama: %40 ve %41 karışık → yine toplu", () => { const [P, S] = magaza(200, 180, i => i % 2 ? 0.4 : 0.408); const TG = topluGunler(P, S); return topluMu(TG, 15, 40) && topluMu(TG, 15, 41); }, true],
  ["toplu günden sonra tek başına düşen ürün toplu sayılmaz", () => { const [P, S] = magaza(100, 80, () => 0.4); P.u0.push([20, 550]); S.u0 = 20; const TG = topluGunler(P, S); return topluMu(TG, 20, Math.round((1 - 550 / 600) * 100)); }, false],
  ["başka gündeki aynı oran toplu sayılmaz", () => { const [P, S] = magaza(100, 80, () => 0.4); return topluMu(topluGunler(P, S), 14, 40); }, false]
];
let kalan = 0; T.forEach(([ad, f, bekle]) => { const ok = f() === bekle; if (!ok) kalan++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad); });
console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + T.length + ")"); process.exit(kalan ? 1 : 0);
