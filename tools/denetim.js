#!/usr/bin/env node
/* Dipbu veri denetimi: katalogdaki bütün satırları tarayıp tutarsızlıkları sayar ve örnekler.
     node tools/denetim.js [katalog-klasörü]        (varsayılan: data/katalog)
     node tools/denetim.js [klasör] --hafta         (haftalık, .github/workflows/denetim.yml: özet yazar, sınır aşılırsa hata koduyla biter)
   Hiçbir dosyayı değiştirmez; yalnızca rapor yazar. Kontroller:
     beden    giyim/ayakkabıda beden listesi boş ya da "STD"
     kopya    aynı mağazada aynı ad + renk + fiyat, farklı adres (bedenler ayrı ürün olmuş olabilir)
     adres    aynı ürün adresi iki kategoride
     model    model kimliği (md) tutarlılığı: renk tekrarı, sayaç, renk dosyasında eksik üye, kategori bölünmesi
     fiyat    fiyat 0, eski fiyat <= fiyat, %90 üstü indirim
     görsel   görsel yok / https değil
     kategori ad ile kategori çelişiyor (collect.js'in sınıflandırıcısıyla yeniden hesaplanır)
     cinsiyet giyimde cinsiyet boş
     ad       adda kod, HTML kalıntısı, tamamı büyük harf */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const DIR = path.resolve(process.argv.slice(2).find(a => !a.startsWith("--")) || path.join(ROOT, "data", "katalog"));
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".js"))) vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx, { filename: f });
const W = ctx.window, I = W.KATINDEX || {}, K = W.KATALOG || {}, R = W.KATRENK || {};
global.window = {}; global.document = { querySelectorAll: () => [] }; global.location = { origin: "" };
require(path.join(ROOT, "tools", "collect.js"));
const catOf = global.window.__dipbuCat;

const GIYIM = new Set(["mont", "ceket", "elbise", "triko", "sweat", "gomlek", "bluz", "tisort", "pantolon", "spor", "takim", "altust", "pijama", "icgiyim", "ayakkabi", "bot"]);
const rows = [];   // {s, p, n, now, old, u, img, g, sz, br, aff, rk, md, rs}
for (const [key, o] of Object.entries(K)) {
  const [s, p] = key.split("|");
  for (const a of o.r) rows.push({ s, p, n: a[0], now: a[1], old: a[2], u: o.ub + a[3], img: a[4] ? o.ib + a[4] : "", g: a[5], sz: a[6] || [], br: a[7], aff: a[8] ? o.ab + a[8] : "", rk: a[9] || "", md: a[10] || "", rs: a[11] || 0 });
}
const say = {}, ornek = {};
const bul = (k, r, not) => { say[k] = (say[k] || 0) + 1; (ornek[k] = ornek[k] || []).length < 6 && ornek[k].push(r.s + "/" + r.p + " · " + String(r.n).slice(0, 60) + (not ? " · " + not : "") + " · " + r.u.replace(/^https:\/\/[^/]+/, "").slice(0, 70)); };
const magSay = {}; rows.forEach(r => { const m = magSay[r.s] = magSay[r.s] || { n: 0, std: 0, bir: 0, cok: 0, bos: 0, toplamBeden: 0 }; m.n++;
  if (GIYIM.has(r.p) && !["corap"].includes(r.p)) { if (!r.sz.length) m.bos++; else if (r.sz.length === 1 && /^std$/i.test(r.sz[0])) m.std++; else if (r.sz.length === 1) m.bir++; else m.cok++; m.toplamBeden += r.sz.length; } });

// 1) beden
rows.forEach(r => { if (!GIYIM.has(r.p)) return; if (!r.sz.length) bul("beden-bos", r); else if (r.sz.length === 1 && /^std$/i.test(r.sz[0])) bul("beden-std-giyim", r); });
// 2) kopya: aynı mağaza + ad + renk + fiyat + eski fiyat, farklı adres
{ const m = new Map(); rows.forEach(r => { const k = [r.s, r.n.toLocaleLowerCase("tr"), r.rk.toLocaleLowerCase("tr"), r.now, r.old].join("|"); (m.get(k) || m.set(k, []).get(k)).push(r); });
  for (const l of m.values()) { const us = new Set(l.map(x => x.u.split("#")[0])); if (us.size > 1) bul("kopya", l[0], us.size + " adres, bedenler: " + l.map(x => x.sz.join("/")).join(" | ")); } }
// 3) adres iki kategoride
{ const m = new Map(); rows.forEach(r => { const k = r.s + "|" + r.u; (m.get(k) || m.set(k, []).get(k)).push(r.p); }); for (const [k, ps] of m) if (ps.length > 1) bul("adres-cift", { s: k.split("|")[0], p: ps.join("+"), n: "", u: k.split("|").slice(1).join("|") }); }
// 4) model
{ const m = new Map(); rows.forEach(r => { if (r.md) { const k = r.s + "|" + r.md; (m.get(k) || m.set(k, []).get(k)).push(r); } });
  for (const [k, l] of m) {
    const [s, md] = k.split("|");
    const rk = l.map(x => x.rk.toLocaleLowerCase("tr"));
    if (new Set(rk).size !== rk.length) bul("model-renk-tekrar", l[0], rk.join(", "));
    if (rk.some(x => !x)) bul("model-renk-bos", l[0]);
    if (l.some(x => x.rs !== l.length)) bul("model-sayac", l[0], "sayaç " + l[0].rs + ", satır " + l.length);
    if (new Set(l.map(x => x.p)).size > 1) bul("model-kategori-bolunmus", l[0], l.map(x => x.p + ":" + x.rk).join(", "));
    const N = (I.rn || {})[s] || 0; let h = 0; for (let i = 0; i < md.length; i++) h = (Math.imul(h, 31) + md.charCodeAt(i)) >>> 0;
    const parca = N ? R[s + "|" + (h % N)] : null, renk = parca && parca.m[md];
    if (!renk) bul("model-renk-dosyasi-yok", l[0]); else if (renk.length < l.length) bul("model-renk-dosyasi-eksik", l[0], renk.length + " / " + l.length);
    if (renk) { const r0 = new Set(renk.map(x => parca.ub + x[3])); l.forEach(x => { if (!r0.has(x.u)) bul("model-renk-dosyasi-adres", x); }); }
  } }
// 5) fiyat
rows.forEach(r => { if (!(r.now > 0)) bul("fiyat-sifir", r); if (r.old && r.old <= r.now) bul("eski-fiyat-dusuk", r, r.old + " <= " + r.now); if (r.old && r.now / r.old < 0.1) bul("indirim-90-ustu", r, r.old + " -> " + r.now); if (r.now > 0 && r.now < 10) bul("fiyat-10tl-alti", r, r.now); });
// 6) görsel
rows.forEach(r => { if (!r.img) bul("gorsel-yok", r); else if (!/^https:\/\//i.test(r.img)) bul("gorsel-https-degil", r, r.img.slice(0, 40)); });
// 7) kategori: addan yeniden hesapla (adın kendisi bir şey söylüyorsa ve farklıysa)
rows.forEach(r => { const c = catOf(r.n); if (c && c !== r.p && !(c === "bot" && r.p === "ayakkabi") && !(c === "ayakkabi" && r.p === "bot")) bul("kategori-celiski:" + r.p + "->" + c, r); });
// 8) cinsiyet
rows.forEach(r => { if (GIYIM.has(r.p) && !r.g) bul("cinsiyet-bos", r); });
// 9) ad
rows.forEach(r => { if (/&[a-z#0-9]+;|<\/?[a-z]/i.test(r.n)) bul("ad-html", r); if (/\b[A-Z0-9]{8,}\b/.test(r.n) && /\d/.test(r.n.match(/\b[A-Z0-9]{8,}\b/)[0])) bul("ad-kod", r); if (r.n.length > 12 && r.n === r.n.toLocaleUpperCase("tr")) bul("ad-buyuk-harf", r); if (r.n.length < 4) bul("ad-kisa", r); });
// 10) bağlantı
rows.forEach(r => { if (!r.aff) bul("affiliate-yok", r); else if (!/transaction_id/.test(r.aff) && !/^https:\/\/[a-z]+\.tradedoubler\.com\//.test(r.aff)) bul("affiliate-transaction-yok", r); });
// 11) beden adı biçimi (ham, karışık)
rows.forEach(r => r.sz.forEach(z => { if (/^\s|\s$|,|;|\//.test(z) && !/^\d+\/\d+$/.test(z)) bul("beden-bicim", r, JSON.stringify(z)); }));

console.log("Katalog: " + rows.length.toLocaleString("tr-TR") + " satır, " + Object.keys(K).length + " dosya parçası, " + Object.keys(R).length + " renk parçası");
console.log("\nMağaza başına giyim/ayakkabı beden durumu (satır · boş · yalnız STD · tek beden · çok beden · ort. beden):");
Object.entries(magSay).sort().forEach(([s, m]) => { const g = m.bos + m.std + m.bir + m.cok; if (g) console.log("  " + s.padEnd(16) + String(m.n).padStart(6) + " · boş " + m.bos + " · STD " + m.std + " · tek " + m.bir + " (%" + Math.round(m.bir / g * 100) + ") · çok " + m.cok + " · ort " + (m.toplamBeden / g).toFixed(1)); });
console.log("\nBulgular:");
Object.entries(say).sort((a, b) => b[1] - a[1]).forEach(([k, n]) => { console.log("  " + k + ": " + n); (ornek[k] || []).forEach(x => console.log("      " + x)); });

/* Haftalık denetim: kategori kuralları gerçek ürünlerde bozulmuş mu? Sınırlar 22 Aralık 2026 ölçümünün yaklaşık üç katıdır (gerçek değerler
   parantezde). Aşan satır varsa iş kırmızı biter ve GitHub depo sahibine e-posta gönderir; aşmıyorsa kimseye bir şey düşmez. */
if (process.argv.includes("--hafta")) {
  let D = { s: {} }; try { D = JSON.parse(fs.readFileSync(path.join(DIR, "denetim-kategori.json"), "utf8")); } catch (e) {}
  const S = Object.entries(D.s), n = rows.length, cel = S.reduce((t, [, x]) => t + x.celiski, 0), out = [], yaz = (ad, v, sinir) => out.push([ad, v, sinir, v > sinir]);
  yaz("Kategori sayımının yaşı, gün (feed yenilemesi yazar)", Math.round((Date.now() - (Date.parse(D.at) || 0)) / 864e5), 4);
  yaz("Mağazanın bölümüyle çelişen kategori (yaklaşık 70)", cel, 250);
  S.forEach(([s, x]) => { if (x.celiski > Math.max(60, x.n * 0.02)) yaz(s + ": mağazanın bölümüyle çelişen kategori", x.celiski, Math.round(Math.max(60, x.n * 0.02))); });
  yaz("Giyimde kimin için olduğu bilinmeyen (43)", say["cinsiyet-bos"] || 0, 400);
  yaz("Fiyatı sıfır", say["fiyat-sifir"] || 0, 0); yaz("Eski fiyatı fiyatından düşük", say["eski-fiyat-dusuk"] || 0, 0);
  yaz("Görseli olmayan", say["gorsel-yok"] || 0, 0); yaz("Mağaza bağlantısı olmayan", say["affiliate-yok"] || 0, 0);
  yaz("Aynı adres iki kategoride", say["adres-cift"] || 0, 50);
  yaz("Yalnız tür adı olan ürün (\"MONT\")", rows.filter(r => !/^ev/.test(r.p) && catOf(r.n) && !/\s/.test(r.n.trim())).length, 1500);
  const md = ["### Haftalık ürün denetimi", "", n.toLocaleString("tr-TR") + " ürün", "", "| ölçü | sayı | sınır | |", "|---|---|---|---|"].concat(out.map(x => "| " + x[0] + " | " + x[1] + " | " + x[2] + " | " + (x[3] ? "**AŞTI**" : "tamam") + " |"));
  md.push("", "Çelişen örnekler:", ""); S.forEach(([s, x]) => (x.ornek || []).slice(0, 4).forEach(o => md.push("- " + s + ": " + o[2] + " (mağazada " + o[1] + ", bizde " + o[0] + ")")));
  md.push("", "Türü tanınmadığı için listeye girmeyen (mağaza bölümü, ürün sayısı):", ""); S.forEach(([s, x]) => { const l = Object.entries(x.yok || {}).filter(e => e[1] >= 5).slice(0, 8); if (l.length) md.push("- " + s + ": " + l.map(e => (e[0] || "bölüm yok") + " " + e[1]).join(", ")); });
  console.log("\n" + md.join("\n")); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join("\n") + "\n");
  if (!n) { console.error("Katalog boş"); process.exitCode = 1; }
  if (out.some(x => x[3])) { console.error("Sınırı aşan: " + out.filter(x => x[3]).map(x => x[0] + " " + x[1]).join("; ")); process.exitCode = 1; }
}
