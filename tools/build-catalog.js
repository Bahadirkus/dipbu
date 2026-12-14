#!/usr/bin/env node
/* Dipbu katalog üretici
   Mağazaların stoktaki BÜTÜN ürünlerini (indirimli olsun olmasın) kategori kategori dosyalara yazar:
       node tools/build-catalog.js <ham-klasör>
   Çıktı: data/katalog/<mağaza>-<kategori>.js  +  data/katalog/index.js (hangi mağazada hangi kategoride kaç ürün var)
   Site bu dosyaları yalnızca gerektiğinde (mağaza sayfası, kategori sayfası, sepete ek ürün) yükler.
   Dipbu sekmesi bu dosyaları kullanmaz: orada yalnızca ölçümle doğrulanmış dip fiyatlar vardır. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), RAW = process.argv[2];
if (!RAW || !fs.existsSync(RAW)) { console.error("Kullanım: node tools/build-catalog.js <ham-klasör>"); process.exit(1); }
global.window = {};
require(path.join(ROOT, "data", "campaigns.js"));
const W = global.window, BRANDS = W.BRANDS, IMG_OK = W.IMG_OK || {};
const DIR = path.join(ROOT, "data", "katalog");
const ist = iso => new Date(new Date(iso).getTime() + 3 * 3600e3).toISOString().slice(0, 16);

const DEF_G = { flormar: ["kadin"], kip: ["erkek"] };
function genderOf(gr, name, store) {
  const t = (String(gr || "") + " ").toLocaleLowerCase("tr"), n = String(name || "").toLocaleLowerCase("tr");
  const kid = /(çocuk|cocuk|bebek|kız\b|kiz\b|genç|junior|kids|infant|toddler|boys|girls)/;
  if (kid.test(t)) return ["cocuk"];
  if (/unisex/.test(t)) return kid.test(n) ? ["cocuk"] : ["kadin", "erkek"];
  if (/(kadın|kadin|women|bayan)/.test(t)) return ["kadin"];
  if (/(erkek|men\b|bay\b)/.test(t)) return ["erkek"];
  if (kid.test(n)) return ["cocuk"];
  if (/unisex/.test(n)) return ["kadin", "erkek"];
  return DEF_G[store] || null;
}
const GK = { kadin: "k", erkek: "e", cocuk: "c" };
const ortakBas = (list) => { if (list.length < 2) return ""; let b = list[0]; list.forEach(u => { while (b && !u.startsWith(b)) b = b.slice(0, -1); }); return b.slice(0, b.lastIndexOf("/") + 1); };

fs.mkdirSync(DIR, { recursive: true });
const index = {}, zaman = {};
let toplam = 0, dosya = 0, bayt = 0;

fs.readdirSync(RAW).filter(f => f.endsWith(".katalog.json")).forEach(f => {
  const d = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")), s = d.store;
  if (!BRANDS[s]) { console.error("Bilinmeyen mağaza: " + s); return; }
  const kat = {};
  d.rows.forEach(r => {
    if (!(r.now > 0) || !r.u || !r.n || !r.p) return;
    // Katalogda cinsiyeti anlaşılmayan ürün de kalır (ör. saat): hiçbir şey uydurulmaz, cinsiyet alanı boş geçilir
    const g = genderOf((r.gr || "") + " " + (r.seg || ""), r.n, s) || [];
    (kat[r.p] = kat[r.p] || []).push({
      n: String(r.n).replace(/\s+/g, " ").trim(), now: r.now, old: r.old > r.now ? r.old : 0,
      u: r.u, img: IMG_OK[s] && r.img ? r.img : "", g: g.map(x => GK[x]).join(""),
      sz: (r.sz || []).slice(0, 24), aff: r.aff || "", br: r.br && r.br.length < 30 ? r.br : ""
    });
  });
  zaman[s] = ist(d.at);
  Object.entries(kat).forEach(([p, rows]) => {
    // Sıra ürün adresine göre sabittir: fiyatlar değiştiğinde dosyanın yalnızca değişen satırları değişir (depo şişmesin).
    // Kullanıcıya gösterilen sıralamayı site kendisi yapar.
    rows.sort((a, b) => a.u < b.u ? -1 : a.u > b.u ? 1 : 0);
    // Yer kazanmak için ortak adres başları bir kez yazılır
    const ub = ortakBas(rows.map(x => x.u)), ib = ortakBas(rows.filter(x => x.img).map(x => x.img));
    const ab = ortakBas(rows.filter(x => x.aff).map(x => x.aff));
    const dizi = rows.map(x => [x.n, x.now, x.old || 0, x.u.slice(ub.length), x.img ? x.img.slice(ib.length) : "", x.g, x.sz, x.br, x.aff ? x.aff.slice(ab.length) : ""]);
    const out = "/* Dipbu katalog: " + s + " · " + p + " · " + rows.length + " ürün · tools/build-catalog.js yazar, elle düzenlenmez.\n" +
      "   Satır: [ad, fiyat, eski fiyat (0 = indirim yok), ürün adresi, görsel, cinsiyet (k/e/c), bedenler, marka, ortaklık bağlantısı] */\n" +
      "(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(s + "|" + p) + "] = {" +
      "ub:" + JSON.stringify(ub) + ",ib:" + JSON.stringify(ib) + ",ab:" + JSON.stringify(ab) + ",at:" + JSON.stringify(zaman[s]) + ",r:[\n" +
      dizi.map(x => JSON.stringify(x)).join(",\n") + "\n]};\n";   // satır başına bir ürün: fiyat değişince dosyanın yalnızca o satırı değişir
    const fn = path.join(DIR, s + "-" + p + ".js");
    fs.writeFileSync(fn, out);
    (index[s] = index[s] || {})[p] = rows.length;
    toplam += rows.length; dosya++; bayt += out.length;
  });
});

// Eski mağaza/kategori dosyaları (artık feed'de yoksa) index'te kalmasın
const mevcut = {};
try { global.window.KATINDEX = undefined; require(path.join(DIR, "index.js")); mevcut.eski = global.window.KATINDEX; } catch (e) {}
const eski = (mevcut.eski || {}).m || {};
Object.keys(eski).forEach(s => { if (!index[s] && fs.existsSync(path.join(DIR, s + "-" + Object.keys(eski[s])[0] + ".js"))) { index[s] = eski[s]; zaman[s] = (mevcut.eski.at || {})[s] || ""; } });

fs.writeFileSync(path.join(DIR, "index.js"),
  "/* Dipbu katalog dizini: hangi mağazada hangi kategoride kaç ürün var (dosyalar istendiğinde yüklenir) */\n" +
  "window.KATINDEX = " + JSON.stringify({ m: index, at: zaman }) + ";\n");
console.log("katalog: " + dosya + " dosya, " + toplam.toLocaleString("tr-TR") + " ürün, " + Math.round(bayt / 1024) + " KB");
