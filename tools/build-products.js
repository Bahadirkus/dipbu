#!/usr/bin/env node
/* Dipbu ürün dosyası üretici
   tools/collect.js çıktılarından (mağaza başına bir JSON) data/products.js dosyasını yazar.
       node tools/build-products.js <ham-klasör>
   Ham klasörde dosyası olan mağazanın ürünleri baştan yazılır; dosyası olmayan mağazanın mevcut ürünleri aynen kalır.
   Kurallar: ürün sayfası okunamadıysa, stokta beden görülmediyse, cinsiyeti ya da kategorisi anlaşılamadıysa ürün ALINMAZ. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), RAW = process.argv[2];
if (!RAW || !fs.existsSync(RAW)) { console.error("Kullanım: node tools/build-products.js <ham-klasör>"); process.exit(1); }
global.window = {};
require(path.join(ROOT, "data", "campaigns.js"));
require(path.join(ROOT, "data", "products.js"));
const W = global.window, BRANDS = W.BRANDS;
const ist = iso => new Date(new Date(iso).getTime() + 3 * 3600e3).toISOString().slice(0, 16);   // İstanbul saati

// Mağazanın varsayılan cinsiyeti (ürün verisinde yazmıyorsa); boşsa ve veride de yoksa ürün alınmaz
const DEF_G = { flormar: ["kadin"], kip: ["erkek"], penti: ["kadin"], suwen: ["kadin"], damattween: ["erkek"], dsdamat: ["erkek"], tudors: ["erkek"], altinyildiz: ["erkek"] };
function genderOf(gr, name, store) {
  const t = (String(gr || "") + " ").toLocaleLowerCase("tr"), n = String(name || "").toLocaleLowerCase("tr");
  const kid = /(çocuk|cocuk|bebek|kız\b|kiz\b|genç|junior|kids|infant|toddler|boys|girls)/;
  if (kid.test(t)) return ["cocuk"];
  if (/unisex/.test(t)) return kid.test(n) ? ["cocuk"] : ["kadin", "erkek"];
  if (/(kadın|kadin|women|bayan)/.test(t)) return ["kadin"];
  if (/(erkek|men\b|bay\b)/.test(t)) return ["erkek"];
  if (kid.test(n)) return ["cocuk"];
  if (/unisex/.test(n)) return ["kadin", "erkek"];
  if (/kadın/.test(n)) return ["kadin"];
  if (/erkek/.test(n)) return ["erkek"];
  return DEF_G[store] || null;
}
const ONE = /^(std|standart|standard|tek ebat|tek beden|one size|onesize|os|u|tek|-|n\/a|na)$/i;
function normSize(v) {
  let s = String(v || "").trim().replace(/\s+/g, " ");
  if (!s || ONE.test(s)) return "";
  s = s.replace(/,/g, ".");
  const u = s.toLocaleUpperCase("tr");
  if (/^(XXS|XS|S|M|L|XL|XXL|XXXL|[2-6]XL|S\/M|M\/L|L\/XL)$/.test(u)) return u === "2XL" ? "XXL" : u === "XXXL" ? "3XL" : u;
  if (/^\d+(\s*-\s*\d+)?\s*Y$/i.test(s)) return s.replace(/\s*Y$/i, " Yaş").replace(/\s*-\s*/, "-");   // 2-3Y
  if (/^\d+(\s*-\s*\d+)?\s*M$/i.test(s) && /-/.test(s)) return s.replace(/\s*M$/i, " Ay").replace(/\s*-\s*/, "-");   // 9-12M
  if (/ya[sş]/i.test(s)) return s.replace(/\s*ya[sş]/i, " Yaş");
  if (/\bay\b/i.test(s)) return s.replace(/\s*ay\b/i, " Ay");
  return s.length > 12 ? "" : s;
}
const BUCKETS = [["0-2", 0, 2.99], ["3-6", 3, 6.99], ["7-10", 7, 10.99], ["11-14", 11, 14.99]];
function agesOf(sizes, shoe) {   // etiketinde "Yaş" ya da "Ay" yazan bedenler; çocuk giyimde "5/6" biçimi de yaş demektir (ayakkabıda değil)
  const out = new Set();
  sizes.forEach(s => {
    let m = s.match(/^(\d+(?:\.\d+)?)(?:\s*[-\/]\s*(\d+(?:\.\d+)?))?\s*(Yaş|Ay)$/);
    if (!m && !shoe) { const k = s.match(/^(\d{1,2})\/(\d{1,2})$/); if (k && +k[1] < +k[2] && +k[2] <= 16) m = [s, k[1], k[2], "Yaş"]; }
    if (!m) return;
    let a = +m[1], b = m[2] ? +m[2] : a; if (m[3] === "Ay") { a /= 12; b /= 12; }
    BUCKETS.forEach(([k, lo, hi]) => { if (a <= hi && b >= lo) out.add(k); });
  });
  return BUCKETS.map(x => x[0]).filter(k => out.has(k));
}
// Liste sayfasından okunan küçük görsel eki uygun değilse (ör. afiş boyutu) mağazaya özel ek
const THUMB = { converse: "_size640x800", pierre: "_size378_quality70", gap: "_size576x832_cropCenter", mudo: "_size500x750_cropCenter", uspolo: "_size408x612_cropCenter", intersport: "_size740x740_cropCenter", superstep: "_size384x384_cropCenter", flormar: "" };
const num = v => Math.round(+v * 100) / 100;

// Yalnızca toplayıcının okuduğu mağazalar listede kalır: otomatik doğrulanamayan mağazanın ürünü tutulmaz
const AUTO = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, "scrape", "stores.json"), "utf8")).map(c => c.store));
const keep = {}; (W.DEALS || []).filter(x => AUTO.has(x.s)).forEach(x => (keep[x.s] = keep[x.s] || []).push(x));
const SEEN = {}; Object.entries(W.PRODUCT_SEEN || {}).forEach(([k, v]) => { if (AUTO.has(k)) SEEN[k] = v; });
const sentence = v => { const x = String(v).replace(/\s+/g, " ").trim().toLocaleLowerCase("tr"); return x.charAt(0).toLocaleUpperCase("tr") + x.slice(1); };
const COLLECT = Object.assign({}, W.PRODUCT_COLLECT || {});
const stats = [], ats = [];
fs.readdirSync(RAW).filter(f => f.endsWith(".json")).forEach(f => {
  const d = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")), s = d.store;
  if (!BRANDS[s]) { console.error("Bilinmeyen mağaza: " + s); return; }
  const seen = ist(d.at).slice(0, 10), out = [], drop = { detay: 0, stok: 0, cinsiyet: 0, oran: 0, tekrar: 0 }, urls = new Set();
  d.rows.forEach(r => {
    if (!r.d || r.err) { drop.detay++; return; }
    const now = num(r.now), old = num(r.old);
    if (!(now > 0 && old > now) || Math.round((1 - now / old) * 100) < 30) { drop.oran++; return; }
    let sz;
    if (r.sza && r.sza.length) {
      const inS = [...new Set((r.sz || []).map(normSize).filter(Boolean))];
      const all = r.sza.map(normSize).filter(Boolean);
      if (all.length && !inS.length) { drop.stok++; return; }      // bedenli ürün ve stokta beden yok
      if (!all.length && !(r.sz || []).length) { drop.stok++; return; } // tek ebat ve stokta değil
      if (!all.length && !r.sza.every(v => ONE.test(String(v).trim()))) { drop.beden = (drop.beden || 0) + 1; return; } // beden etiketi okunamadı: ürün alınmaz
      if (inS.length) sz = inS;
    }
    // seg: ürünün okunduğu mağaza bölümü (KADIN / ERKEK / ÇOCUK); cinsiyet verisi yoksa bölümden anlaşılır
    const g = genderOf((r.gr || "") + " " + (r.seg || ""), r.n, s); if (!g) { drop.cinsiyet++; return; }
    const u = /^https?:/.test(r.u) ? r.u : d.origin + r.u; if (urls.has(u)) { drop.tekrar++; return; } urls.add(u);
    let img = r.img || "";
    const th = THUMB[s] !== undefined ? THUMB[s] : d.thumb;
    if (img && d.type === "akinon" && th && !/_size\d+x\d+/.test(img)) img = img.replace(/\.(jpe?g|png|webp)$/i, th + ".$1");
    if (img && d.type === "shopify") img += (img.includes("?") ? "&" : "?") + "width=600";
    const e = { s, b: (r.br && r.br.length < 30 && r.br.toLocaleLowerCase("tr") !== BRANDS[s].name.toLocaleLowerCase("tr") ? r.br : "") || BRANDS[s].name, n: String(r.n).replace(/\s+/g, " ").trim(), now, old, p: r.p, g, seen, u };
    if (/^https:\/\//.test(img)) e.img = img;
    // v: beden → mağazadaki varyant numarası (yalnızca bağlantıyla sepete eklemeye izin veren mağazalarda)
    if (r.vid && d.type === "shopify") { const v = {}; Object.entries(r.vid).forEach(([k, id]) => { const n = k === "" ? "" : normSize(k); if ((n || k === "") && /^\d+$/.test(String(id)) && (k === "" || (sz || []).includes(n))) v[n] = String(id); }); if (Object.keys(v).length) e.v = v; }
    const bp = num(r.bp);
    if (bp > 0 && bp < now && r.bl) { e.bp = bp; e.bl = sentence(r.bl); }   // mağazanın kendi hesapladığı sepet fiyatı ve teklifin mağazadaki adı
    if (sz) { e.sz = sz; if (g.includes("cocuk")) { const a = agesOf(sz, r.p === "ayakkabi" || r.p === "bot"); if (a.length) e.age = a; } }
    out.push(e);
  });
  keep[s] = out; ats.push(d.at); COLLECT[s] = { type: d.type, list: d.lists }; SEEN[s] = ist(d.at);
  stats.push(s + ": " + out.length + " ürün (" + out.filter(x => x.sz).length + " bedenli; atılan: " + Object.entries(drop).filter(x => x[1]).map(x => x[0] + " " + x[1]).join(", ") + ")");
});

const all = Object.keys(BRANDS).filter(k => keep[k] && keep[k].length).flatMap(k => keep[k]);
const seenAt = ats.length ? ist(ats.sort()[0]) : (W.PRODUCTS_SEEN_AT || "");
const upd = all.map(x => x.seen).sort().pop();
const j = v => JSON.stringify(v);
const line = x => "  { s:" + j(x.s) + ", b:" + j(x.b) + ", n:" + j(x.n) + ", now:" + x.now + ", old:" + x.old + ", p:" + j(x.p) + ", g:" + j(x.g) + ", seen:" + j(x.seen) + ", u:" + j(x.u) +
  (x.bp ? ", bp:" + x.bp + ", bl:" + j(x.bl) : "") + (x.img ? ", img:" + j(x.img) : "") + (x.sz ? ", sz:" + j(x.sz) : "") + (x.v ? ", v:" + j(x.v) : "") + (x.age ? ", age:" + j(x.age) : "") + (x.aff ? ", aff:" + j(x.aff) : "") + " }";
const txt = `/* Dipbu — "Dipbu'da buldum" ürün listesi (en yüksek indirimli ürünler)
   Bu dosya tools/build-products.js tarafından yazılır; elle düzenlenmez.
   - Yalnızca mağazanın kendi sitesinde GÖRÜLEN ürün, fiyat, bağlantı ve stoktaki bedenler yazılır; uydurma yok.
   - old > now, indirim en az %30. Aynı modelin renkleri tek satır.
   - seen: mağazada görüldüğü gün. Uygulama eski tarihli ürünleri kendiliğinden gizler.
   Alanlar: s mağaza anahtarı (BRANDS), b ürünün markası, n ad, now/old TL, u ürün sayfası, p kategori (PRODUCTS), g cinsiyet,
            bp mağazanın ürün sayfasında kendi hesapladığı sepet fiyatı, bl o teklifin mağazadaki adı (yalnızca mağaza tutarı verdiyse),
            img ürün fotoğrafının mağaza sunucusundaki adresi (kopyalanmaz), sz mağazada STOKTA görülen bedenler (yoksa beden okunamadı ya da tek ebat),
            age çocuk ürününde stoktaki bedenlerin yaş aralıkları (yalnızca etiketinde yaş yazan bedenlerden). */
window.PRODUCTS_UPDATED = ${j(upd)};
window.PRODUCTS_SEEN_AT = ${j(seenAt)};   // stok ve fiyatın okunduğu an (İstanbul saati)
// Mağaza başına son okuma anı: uygulama 14 saatten eski okunmuş mağazanın ürünlerini göstermez
window.PRODUCT_SEEN = ${j(SEEN)};

// Toplayıcıyla (tools/collect.js) okunan mağazalar
window.PRODUCT_COLLECT = {
${Object.entries(COLLECT).filter(([k]) => AUTO.has(k)).map(([k, v]) => "  " + k + ": " + j(v)).join(",\n")}
};

// Toplayıcı dışı kaynak kullanılmaz (doğrulanamayan ürün listeye girmez)
window.PRODUCT_SOURCES = {

};

window.DEALS = [
${all.map(line).join(",\n")}
];
`;
fs.writeFileSync(path.join(ROOT, "data", "products.js"), txt);
const per = {}; all.forEach(x => { per[x.p] = (per[x.p] || 0) + 1; });
console.log(stats.join("\n")); console.log("TOPLAM " + all.length + " ürün, " + all.filter(x => x.sz).length + " bedenli, " + all.filter(x => x.bp).length + " sepet fiyatlı, " + all.filter(x => x.img).length + " görselli, " + new Set(all.map(x => x.s)).size + " mağaza · " + Math.round(txt.length / 1024) + " KB");
console.log("kategori: " + Object.entries(per).sort((a, b) => b[1] - a[1]).map(x => x[0] + " " + x[1]).join(", "));
const gg = {}; all.forEach(x => x.g.forEach(g => { gg[g] = (gg[g] || 0) + 1; })); console.log("cinsiyet: " + JSON.stringify(gg) + " · yaş bilgili: " + all.filter(x => x.age).length);
