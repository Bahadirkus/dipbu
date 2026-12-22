#!/usr/bin/env node
/* data/kampanya.json (oku.js) → data/campaigns.js içindeki window.CAMPAIGNS. Her ürün güncellemesinde, okuma başarısız olsa da çalışır:
   biten, 36 saattir mağazada doğrulanamayan ya da biçimi bozuk kampanya kendiliğinden çıkar. Dosyanın geri kalanına dokunmaz. */
"use strict";
const fs = require("fs"), path = require("path"), K = require("./coz.js"), SAAT = 36;
const BAS = "/* KAMPANYA-BAŞ (tools/kampanya/yaz.js yazar, elle değiştirilmez) */", SON = "/* KAMPANYA-SON */";
const GUN = /^20\d\d-\d\d-\d\d$/, dolu = x => Array.isArray(x) && x.length > 0;
function gecerli(D, w, simdi) {
  const bugun = K.istanbul(simdi), PR = new Set((w.PRODUCTS || []).map(p => p.k).concat(K.KAPSAM)), PE = new Set((w.PERK_GROUPS || []).flatMap(g => g.items.map(i => i.k))), g = new Set(), l = [];
  for (const { t, l: k } of Object.values((D && D.k) || {})) {
    const an = Date.parse(t); if (!(simdi - an < SAAT * 36e5) || !Array.isArray(k)) continue;
    for (const c of k) {
      const ad = c.brand + "|" + c.title; if (!w.BRANDS[c.brand] || g.has(ad) || typeof c.title !== "string" || c.title.length < 8 || !c.badge || !(c.pct >= 0 && c.pct <= 90) || !/^(indirim|kart|taksit)$/.test(c.type)) continue;
      if (!GUN.test(c.end) || (c.start && (!GUN.test(c.start) || c.start > bugun || c.start > c.end)) || (c.son ? !(Date.parse(c.son) > simdi) : c.end < bugun)) continue;
      if (!dolu(c.gen) || !dolu(c.prod) || !c.prod.every(p => PR.has(p)) || !(c.perk || []).every(p => PE.has(p))) continue;
      g.add(ad); l.push(Object.assign({}, c, { checked: K.istanbul(an), gor: t }));
    }
  }
  return l.sort((a, b) => a.brand < b.brand ? -1 : a.brand > b.brand ? 1 : b.pct - a.pct || (a.title < b.title ? -1 : 1));
}
function yerlestir(js, l) {
  const i = js.indexOf(BAS), j = js.indexOf(SON); if (i < 0 || j < i) throw new Error("campaigns.js içinde KAMPANYA-BAŞ/SON işareti yok");
  let y = js.slice(0, i) + BAS + "\nwindow.CAMPAIGNS = [\n" + l.map(c => "  " + JSON.stringify(c)).join(",\n") + (l.length ? "\n" : "") + "];\n" + js.slice(j);
  const son = l.map(c => c.checked).sort().pop(); if (son) y = y.replace(/window\.DATA_UPDATED = "[^"]*"/, 'window.DATA_UPDATED = "' + son + '"');
  return y;
}
module.exports = { gecerli, yerlestir };
if (require.main === module) {
  const kok = path.join(__dirname, "..", "..", "data"), F = path.join(kok, "campaigns.js"), js = fs.readFileSync(F, "utf8"), w = {}; new Function("window", js)(w);
  let D = {}; try { D = JSON.parse(fs.readFileSync(path.join(kok, "kampanya.json"), "utf8")); } catch (e) { console.log("kampanya.json okunamadı: kampanya gösterilmez"); }
  const l = gecerli(D, w, Date.now()), y = yerlestir(js, l); new Function("window", y)({}); fs.writeFileSync(F, y); console.log(l.length + " kampanya yazıldı");
}
