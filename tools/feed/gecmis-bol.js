#!/usr/bin/env node
/* Fiyat geçmişi "fiyat-gecmisi" dalında mağaza başına bir dosyada durur (GitHub dosya başına 100 MB'tan büyüğünü kabul etmez; tek dosya 8 günde
   30 MB oldu). Hat (run.js) yine tek dosyayla çalışır.
     node tools/feed/gecmis-bol.js bol <history.json> <klasör>         mağaza dosyalarını yazar, geri birleştirip aynı olduğunu denetler
     node tools/feed/gecmis-bol.js birlestir <klasör> <history.json>   eski tek dosyalı düzeni (history.json) de okur
   Eksik ya da bozuk dosyada çıkış kodu 1: eksik geçmişle sürülmez. */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const oku = f => JSON.parse(fs.readFileSync(f, "utf8")), ALAN = ["seen", "p", "dz", "ayr"];
function bol(H, D) {
  const S = [...new Set(ALAN.flatMap(a => Object.keys(H[a] || {})))].sort(), genel = { magazalar: S, alanlar: ALAN.filter(a => H[a]) };
  for (const k of Object.keys(H)) if (!ALAN.includes(k)) genel[k] = H[k];
  fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  for (const s of S) { const o = {}; ALAN.forEach(a => { if (H[a] && H[a][s] !== undefined) o[a] = H[a][s]; }); fs.writeFileSync(path.join(D, "m-" + s + ".json"), JSON.stringify(o)); }
  fs.writeFileSync(path.join(D, "genel.json"), JSON.stringify(genel));
}
function birlestir(D) {
  if (!fs.existsSync(path.join(D, "genel.json"))) return oku(path.join(D, "history.json"));
  const { magazalar, alanlar, ...H } = oku(path.join(D, "genel.json")); alanlar.forEach(a => { H[a] = {}; });
  for (const s of magazalar) { const o = oku(path.join(D, "m-" + s + ".json")); for (const a of Object.keys(o)) H[a][s] = o[a]; }
  return H;
}
module.exports = { bol, birlestir };
if (require.main === module) {
  const [is, a, b] = process.argv.slice(2);
  if (is === "bol") { const H = oku(a); bol(H, b); assert.deepStrictEqual(birlestir(b), H); console.log("geçmiş " + (fs.readdirSync(b).length - 1) + " mağaza dosyasına bölündü"); }
  else { const H = birlestir(a); if (H.v !== 1 || !H.p) throw new Error("geçmiş biçimi tanınmadı"); fs.writeFileSync(b, JSON.stringify(H)); console.log("geçmiş birleşti: " + Object.keys(H.p).length + " mağaza"); }
}
