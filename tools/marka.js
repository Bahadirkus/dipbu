/* Marka adı tek biçim. Feed'ler aynı markayı farklı yazıyor ("PUMA" / "Puma", "HOTİÇ" / "Hotiç", "adidas" / "Adidas");
   süzgeçte ve beden profilinde aynı marka iki satır görünüyordu. Feed verisi üretilirken (build-catalog ve
   build-products) her marka tek ada çevrilir; süzgeç dizini (build-suzgec) bu veriden kurulduğu için ayrıca çevirmez.
   Anahtar: büyük-küçük harf ve Türkçe i/İ/ı/I farkı yok sayılır, boşluklar tekleşir. Yalnızca yazımı aynı olan adlar
   birleşir: "Seiko" ile "Seiko 5" ayrı kalır.
   Görünen ad: anahtar bir mağazanın adıysa mağazanın Dipbu'daki adı (BRANDS[s].name, mağaza sayfasıyla aynı); değilse
   tamamı büyük harf olmayan yazımlardan en çok ürünü olan (hepsi büyük harfse en çok ürünü olan), eşitlikte alfabetik ilk. */
"use strict";
const fs = require("fs"), path = require("path");
const temiz = b => String(b == null ? "" : b).trim().replace(/\s+/g, " ");
const anahtar = b => temiz(b).replace(/[İIı]/g, "i").toLowerCase();
const buyukMu = s => s === s.toLocaleUpperCase("tr-TR") && s !== s.toLocaleLowerCase("tr-TR");

// sayac: Map(yazım → ürün sayısı). Döner: { ad(b) → tek biçim, gruplar: anahtar → Map(yazım → sayı) (birden çok yazımlılar) }
function markaAdi(sayac, BRANDS) {
  const grup = new Map();
  for (const [ham, n] of sayac) { const a = temiz(ham); if (!a) continue; const k = anahtar(a); if (!grup.has(k)) grup.set(k, new Map()); const g = grup.get(k); g.set(a, (g.get(a) || 0) + (n || 0)); }
  const magaza = new Map(Object.values(BRANDS || {}).filter(b => b && b.name).map(b => [anahtar(b.name), b.name]));
  const secim = new Map();
  for (const [k, g] of grup) {
    let ad = magaza.get(k);
    if (!ad) {
      const l = [...g.entries()], kucuk = l.filter(([a]) => !buyukMu(a)), aday = kucuk.length ? kucuk : l;
      aday.sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "tr")); ad = aday[0][0];
    }
    secim.set(k, ad);
  }
  const ad = b => { const t = temiz(b); return t ? secim.get(anahtar(t)) || magaza.get(anahtar(t)) || t : t; };
  return { ad, secim, gruplar: new Map([...grup].filter(([, g]) => g.size > 1)) };
}
// Feed ham klasöründeki markalar: yazım → ürün sayısı. Mağazanın katalog dosyası varsa o (bütün ürünler), yoksa liste dosyası.
function hamSayac(RAW) {
  const say = new Map(), dosyalar = fs.readdirSync(RAW).filter(f => f.endsWith(".json"));
  const katalogVar = new Set(dosyalar.filter(f => f.endsWith(".katalog.json")).map(f => f.slice(0, -13)));
  for (const f of dosyalar) {
    if (!f.endsWith(".katalog.json") && katalogVar.has(f.slice(0, -5))) continue;
    let o; try { o = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")); } catch (e) { continue; }
    for (const r of (o && o.rows) || []) { const b = temiz(r && r.br); if (b && b.length < 30) say.set(b, (say.get(b) || 0) + 1); }
  }
  return say;
}
module.exports = { anahtar, markaAdi, hamSayac };
