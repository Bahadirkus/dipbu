#!/usr/bin/env node
/* Dipbu ürün dosyası üretici
   tools/collect.js çıktılarından (mağaza başına bir JSON) data/products.js dosyasını yazar.
       node tools/build-products.js <ham-klasör>
   Ham klasörde dosyası olan mağazanın ürünleri baştan yazılır; dosyası olmayan mağazanın mevcut ürünleri aynen kalır.
   Kurallar: ürün sayfası okunamadıysa, stokta beden görülmediyse, cinsiyeti ya da kategorisi anlaşılamadıysa ürün ALINMAZ. */
"use strict";
const fs = require("fs"), path = require("path"), RENK = require("./renk.js");
const ROOT = path.join(__dirname, ".."), RAW = process.argv[2];
if (!RAW || !fs.existsSync(RAW)) { console.error("Kullanım: node tools/build-products.js <ham-klasör>"); process.exit(1); }
global.window = {};
require(path.join(ROOT, "data", "campaigns.js"));
require(path.join(ROOT, "data", "products.js"));
const W = global.window, BRANDS = W.BRANDS, IMG_OK = W.IMG_OK || {};
// Dipbu Home (ev ürünleri): kadın/erkek ayrımı yoktur; cinsiyeti yazılmayan ev ürünü de alınır (g boş)
const EVK = new Set((W.PRODUCTS || []).filter(p => p.g === "ev").map(p => p.k));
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

/* ---- Detay bilgisi (data/detay/<mağaza>.js): yalnızca mağazanın ürün verisinde olan fotoğraf, açıklama, kumaş, üretim yeri ve stok adedi ---- */
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "-", hellip: "…",
  ccedil: "ç", Ccedil: "Ç", ouml: "ö", Ouml: "Ö", uuml: "ü", Uuml: "Ü", deg: "°", reg: "", trade: "", eacute: "é" };
const unEnt = t => t.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] !== undefined ? ENT[n] : " ");
// HTML'den düz metin parçaları (paragraf ve madde başına bir parça)
const segs = h => unEnt(String(h || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|li|div|h\d|ul|ol|tr)>|<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, " ")).split("\n").map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean);
const DESC_MAX = 320;
// Açıklama: mağazanın metninden kısa bir alıntı (tamamı mağazanın sayfasındadır). Ürün adını yineleyen ilk satır atlanır.
/* Mağaza açıklamasının başındaki kendi başlığı ("Ürün Açıklaması", "Product Description") atılır:
   sayfada zaten "Ürün açıklaması" başlığı var, iki kez yazılması baştan savma görünüyor.
   Büyük harfte I → i olduğu için ı ve i birlikte aranır. */
const BASLIK = /^\s*([üu]r[üu]n\s*)?a[çc][ıi]klamas[ıi](?![a-zçğıöşü])\s*[:•\-–]?\s*$|^\s*product\s*description\s*[:•\-–]?\s*$/i;
function descOf(h, name) {
  const nn = String(name).toLocaleLowerCase("tr").trim();
  const parts = segs(h).filter(x => !BASLIK.test(x))
    .map(x => x.replace(/^\s*([üu]r[üu]n\s*)?a[çc][ıi]klamas[ıi](?![a-zçğıöşü])\s*[:•\-–]?\s*/i, ""))
    .filter((x, i) => { const l = x.toLocaleLowerCase("tr"); return x.length > 3 && !(i === 0 && l.length > 5 && (l === nn || nn.includes(l) || l.includes(nn)) && l.length < nn.length + 12); });
  let t = parts.join(" ");
  if (t.length < 40 || /https?:|www\./i.test(t)) return "";
  if (t.length > DESC_MAX) {
    const cut = t.slice(0, DESC_MAX), i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "));
    t = i > 120 ? cut.slice(0, i + 1) : cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
  }
  return t;
}
// Kumaş / materyal: alan HTML ise yalnızca yüzde içeren maddeler alınır (bakım ve kalıp notları değil)
function fabOf(h) {
  const html = /<[a-z]/i.test(String(h)), parts = segs(h);
  let t = (html ? parts.filter(x => /%\s?\d/.test(x)) : parts).join(" ");
  t = t.replace(/(\d)(?=[A-ZÇĞİÖŞÜ][a-zçğıöşü])/g, "$1 · ").replace(/\s+/g, " ").trim();
  // Üretim sistemi notu gibi görünen (gramaj, işlem kodu) ya da %0 içeren değerler gösterilmez
  if (t.length < 3 || t.length > 220 || /https?:|www\./i.test(t) || /^(na|n\/a|-|yok|diğer|diger|0)$/i.test(t) || /g\/m²|\(FUN\/|finishing|piece dyed|parça boyalı/i.test(t) || /(^|[^\d.,])(%\s?0|0\s?%)(?![\d.,])/.test(t) || /\d,\s?%\s?\d/.test(t)) return "";
  return t;
}
const CC = { TR: "Türkiye", CN: "Çin", VN: "Vietnam", BD: "Bangladeş", IN: "Hindistan", ID: "Endonezya", KH: "Kamboçya", PK: "Pakistan", EG: "Mısır", IT: "İtalya", PT: "Portekiz", MA: "Fas", TN: "Tunus", LK: "Sri Lanka", MM: "Myanmar", TH: "Tayland", PH: "Filipinler", ES: "İspanya", BG: "Bulgaristan", RO: "Romanya", UZ: "Özbekistan", JO: "Ürdün", GT: "Guatemala", MX: "Meksika", BR: "Brezilya", TW: "Tayvan", KR: "Güney Kore", JP: "Japonya", DE: "Almanya", FR: "Fransa", GB: "Birleşik Krallık", US: "ABD", MY: "Malezya", NL: "Hollanda", AL: "Arnavutluk", GE: "Gürcistan", SV: "El Salvador", HN: "Honduras", NI: "Nikaragua", PE: "Peru", ET: "Etiyopya", MD: "Moldova", RS: "Sırbistan", MK: "Kuzey Makedonya", UA: "Ukrayna", PL: "Polonya", LA: "Laos" };
// Ülke adları mağazada farklı yazımlarla gelir (BÜYÜK HARF, İngilizce, Türkçe karaktersiz). Yalnızca bilinen adlar, doğru yazımıyla gösterilir; bilinmeyen gösterilmez.
const foldTR = t => String(t).replace(/[çÇ]/g, "C").replace(/[ğĞ]/g, "G").replace(/[ıİiI]/g, "I").replace(/[öÖ]/g, "O").replace(/[şŞ]/g, "S").replace(/[üÜ]/g, "U").toUpperCase().replace(/[^A-Z]+/g, " ").trim();
const CN = {};
Object.values(CC).forEach(n => { CN[foldTR(n)] = n; });
Object.entries({ TURKEY: "Türkiye", CHINA: "Çin", INDIA: "Hindistan", INDONESIA: "Endonezya", CAMBODIA: "Kamboçya", EGYPT: "Mısır", ITALY: "İtalya", PORTUGAL: "Portekiz", MOROCCO: "Fas", TUNISIA: "Tunus", THAILAND: "Tayland", PHILIPPINES: "Filipinler", SPAIN: "İspanya", BULGARIA: "Bulgaristan", ROMANIA: "Romanya", UZBEKISTAN: "Özbekistan", JORDAN: "Ürdün", MEXICO: "Meksika", BRAZIL: "Brezilya", TAIWAN: "Tayvan", "SOUTH KOREA": "Güney Kore", KOREA: "Güney Kore", JAPAN: "Japonya", GERMANY: "Almanya", FRANCE: "Fransa", "UNITED KINGDOM": "Birleşik Krallık", INGILTERE: "Birleşik Krallık", ENGLAND: "Birleşik Krallık", USA: "ABD", "UNITED STATES": "ABD", "AMERIKA BIRLESIK DEVLETLERI": "ABD", "BIRLESIK DEVLETLER": "ABD", MALAYSIA: "Malezya", NETHERLANDS: "Hollanda", ALBANIA: "Arnavutluk", GEORGIA: "Gürcistan", BURMA: "Myanmar", BANGLADESH: "Bangladeş", "VIET NAM": "Vietnam", ETHIOPIA: "Etiyopya", POLAND: "Polonya", UKRAINE: "Ukrayna", SERBIA: "Sırbistan" }).forEach(([k, v]) => { CN[k] = v; });
function madeOf(v) {
  const t = String(v || "").replace(/\s+/g, " ").trim();
  if (/^[A-Za-z]{2}$/.test(t)) return CC[t.toUpperCase()] || "";
  return CN[foldTR(t)] || "";
}
const thumbed = (img, type, th) => {
  if (!img) return "";
  if (type === "akinon" && th && !/_size\d+x\d+/.test(img)) img = img.replace(/\.(jpe?g|png|webp)$/i, th + ".$1");
  if (type === "shopify" && !/[?&]width=/.test(img)) img += (img.includes("?") ? "&" : "?") + "width=600";
  return /^https:\/\//.test(img) && !/[<>"\s]/.test(img) ? img : "";
};
const DETAIL = {};   // mağaza → { ürün adresi → detay }

// Yalnızca toplayıcının okuduğu mağazalar listede kalır: otomatik doğrulanamayan mağazanın ürünü tutulmaz
// tools/feed/stores.json: ReklamStore feed'inden okunan mağazalar (tools/feed/run.js)
const AUTO = new Set([].concat(...["scrape", "feed"].map(d => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, d, "stores.json"), "utf8")); } catch (e) { return []; } })).filter(c => !c.kapali).map(c => c.store));   // kapalı mağazanın eski ürünleri de tutulmaz
const keep = {}; (W.DEALS || []).filter(x => AUTO.has(x.s)).forEach(x => (keep[x.s] = keep[x.s] || []).push(x));
const SEEN = {}; Object.entries(W.PRODUCT_SEEN || {}).forEach(([k, v]) => { if (AUTO.has(k)) SEEN[k] = v; });
const sentence = v => { const x = String(v).replace(/\s+/g, " ").trim().toLocaleLowerCase("tr"); return x.charAt(0).toLocaleUpperCase("tr") + x.slice(1); };
const COLLECT = Object.assign({}, W.PRODUCT_COLLECT || {});
const stats = [], ats = [], MDSAY = {};   // MDSAY: mağaza → model → katalogdaki renk sayısı (kartta "4 renk")
/* Listeye ürün vermeyen mağazanın (koton, saatsaat gibi) feed'i de okunmuştur: "son kontrol" tarihi onlar için de
   güncellenir, yoksa mağaza sayfasında saatler önceki bir saat yazıyor. Katalog dosyası her okunan mağaza için yazılır. */
fs.readdirSync(RAW).filter(f => f.endsWith(".katalog.json")).forEach(f => {
  try { const d = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")); if (d.store && d.at && AUTO.has(d.store)) SEEN[d.store] = ist(d.at);
    (d.rows || []).forEach(r => { if (r.md) { const m = MDSAY[d.store] = MDSAY[d.store] || {}; m[r.md] = (m[r.md] || 0) + 1; } }); } catch (e) {}
});
fs.readdirSync(RAW).filter(f => f.endsWith(".json") && !f.endsWith(".katalog.json")).forEach(f => {
  const d = JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8")), s = d.store;
  if (!BRANDS[s]) { console.error("Bilinmeyen mağaza: " + s); return; }
  const seen = ist(d.at).slice(0, 10), out = [], drop = { detay: 0, stok: 0, cinsiyet: 0, oran: 0, tekrar: 0 }, urls = new Set();
  d.rows.forEach(r => {
    if (!r.d || r.err) { drop.detay++; return; }
    const now = num(r.now), old = num(r.old);
    /* Dipbu onaylı ürün (düşüşü kendi ölçümümüzde gördüğümüz) oranına bakılmadan alınır — 1 TL'lik düşüş de gerçektir.
       Ölçümümüz olmayan üründe eskisi gibi mağazanın yazdığı en az %30 indirim aranır. */
    const yeterli = ref => ref > now && ref - now >= 5 && (ref - now) / ref >= 0.01;   // en az 5 TL ve %1
    const olculen = yeterli(num(r.r30)) || (r.dd >= 0 && r.dd <= 30 && yeterli(num(r.onc)));
    if (!(now > 0) || (!olculen && (!(old > now) || Math.round((1 - now / old) * 100) < 30))) { drop.oran++; return; }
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
    const g = genderOf((r.gr || "") + " " + (r.seg || ""), r.n, s) || (EVK.has(r.p) ? [] : null); if (!g) { drop.cinsiyet++; return; }
    const u = /^https?:/.test(r.u) ? r.u : d.origin + r.u; if (urls.has(u)) { drop.tekrar++; return; } urls.add(u);
    const th = THUMB[s] !== undefined ? THUMB[s] : d.thumb;
    const img = thumbed(r.img || "", d.type, th);
    const e = { s, b: (r.br && r.br.length < 30 && r.br.toLocaleLowerCase("tr") !== BRANDS[s].name.toLocaleLowerCase("tr") ? r.br : "") || BRANDS[s].name, n: String(r.n).replace(/\s+/g, " ").trim(), now, old, p: r.p, g, seen, u };
    if (img && IMG_OK[s]) e.img = img;   // görsel izni olmayan mağazanın fotoğraf adresi yazılmaz (data/campaigns.js · IMG_OK)
    // aff: ürünün ortaklık (affiliate) bağlantısı; yalnızca feed'den gelir
    if (/^https:\/\/[^\s<>"]+$/.test(r.aff || "")) e.aff = r.aff;
    // v: beden → mağazadaki varyant numarası (yalnızca bağlantıyla sepete eklemeye izin veren mağazalarda)
    if (r.vid && d.type === "shopify") { const v = {}; Object.entries(r.vid).forEach(([k, id]) => { const n = k === "" ? "" : normSize(k); if ((n || k === "") && /^\d+$/.test(String(id)) && (k === "" || (sz || []).includes(n))) v[n] = String(id); }); if (Object.keys(v).length) e.v = v; }
    const bp = num(r.bp);
    if (bp > 0 && bp < now && r.bl) { e.bp = bp; e.bl = sentence(r.bl); }   // mağazanın kendi hesapladığı sepet fiyatı ve teklifin mağazadaki adı
    if (sz) { e.sz = sz; if (g.includes("cocuk")) { const a = agesOf(sz, r.p === "ayakkabi" || r.p === "bot"); if (a.length) e.age = a; } }
    // Dipbu'nun kendi fiyat ölçümleri (tools/feed/run.js · fiyat geçmişi):
    // r30 son 30 günün en düşüğü · dip gördüğümüz en düşük · tk kaç gündür ölçülüyor · sbt fiyat kaç gündür sabit · zam son 30 günde zam · pz Dipbu puanı
    const r30 = num(r.r30), dip = num(r.dip);
    if (r30 > 0) e.r30 = r30;
    if (dip > 0) e.dip = dip;
    if (+r.tk >= 0) e.tk = Math.round(+r.tk);
    if (+r.sbt > 0) e.sbt = Math.round(+r.sbt);
    if (r.zam) e.zam = 1;
    if (+r.pz > 0) e.pz = Math.round(+r.pz);
    { const rk = RENK.renkBul(r.rk, r.n); if (rk) e.rk = rk; }
    if (r.md) { e.md = String(r.md); const n = (MDSAY[s] || {})[r.md] || 0; if (n > 1) e.rs = n; }   // aynı modelin renkleri (tools/feed/model.js): diğer renkler ürün sayfasında seçilir   // renk maskesi: feed'in renk alanı, yoksa ürün adındaki renk (tools/renk.js)
    if (+r.dd >= 0 && num(r.onc) > now) { e.dd = Math.round(+r.dd); e.onc = num(r.onc); if (+r.dz > 0) e.dz = Math.round(+r.dz); }   // dz: düşüşün görüldüğü an (1970'ten beri dakika)   // dd: fiyat kaç gün önce düştü · onc: düşmeden önceki fiyat
    // Detay: fotoğraflar (ilk sıra listedeki fotoğraf), açıklama alıntısı, kumaş, üretim yeri, beden başına stok adedi
    const det = {};
    const ims = [...new Set([img].concat((r.ims || []).map(x => thumbed(x, d.type, th))).filter(Boolean))].slice(0, 6);
    if (ims.length > 1 && IMG_OK[s]) det.im = ims;
    const ds = r.ds ? descOf(r.ds, e.n) : "", fb = r.fb ? fabOf(r.fb) : "", og = r.og ? madeOf(r.og) : "";
    if (ds) det.d = ds; if (fb) det.f = fb; if (og) det.o = og;
    if (r.stk) {
      const st = {};
      Object.entries(r.stk).forEach(([k, n]) => { const key = k === "" ? "" : normSize(k); n = Math.floor(+n); if (!(n > 0)) return; if (key === "" ? !sz : (sz || []).includes(key)) st[key] = (st[key] || 0) + n; });
      const keys = Object.keys(st);
      if (keys.length) {
        det.st = st;
        // q: stoktaki her bedenin adedi biliniyorsa ve toplam 5 ya da daha azsa kartta "son N adet" gösterilir
        const tot = keys.reduce((t, k) => t + st[k], 0);
        if ((sz ? sz.every(v => st[v] > 0) : st[""] > 0) && tot <= 5) e.q = tot;
      }
    }
    if (Object.keys(det).length) (DETAIL[s] = DETAIL[s] || {})[u] = det;
    out.push(e);
  });
  DETAIL[s] = DETAIL[s] || {};
  keep[s] = out; ats.push(d.at); COLLECT[s] = { type: d.type, list: d.lists }; SEEN[s] = ist(d.at);
  stats.push(s + ": " + out.length + " ürün (" + out.filter(x => x.sz).length + " bedenli; atılan: " + Object.entries(drop).filter(x => x[1]).map(x => x[0] + " " + x[1]).join(", ") + ")");
});

const all = Object.keys(BRANDS).filter(k => keep[k] && keep[k].length).flatMap(k => keep[k]);
const seenAt = ats.length ? ist(ats.sort()[0]) : (W.PRODUCTS_SEEN_AT || "");
const upd = all.map(x => x.seen).sort().pop();
const j = v => JSON.stringify(v);
// Ortaklık bağlantıları mağaza başına tek kalıptan üretilir (dosya küçük kalsın): aff = kalıp başı + encode(ürün adresi + kalıp sonu)
const affEnc = d => encodeURIComponent(d).replace(/%7B/g, "{").replace(/%7D/g, "}");
const AFF_TPL = {};
Object.keys(BRANDS).forEach(k => {
  const xs = all.filter(x => x.s === k && x.aff); if (!xs.length) return;
  const parts = xs.map(x => { const i = x.aff.indexOf("&url="); if (i < 0) return null; let d; try { d = decodeURIComponent(x.aff.slice(i + 5)); } catch (e) { return null; } return d.startsWith(x.u) ? [x.aff.slice(0, i + 5), d.slice(x.u.length)] : null; });
  const cnt = {}; parts.forEach(p => { if (p) { const t = j(p); cnt[t] = (cnt[t] || 0) + 1; } });
  const best = Object.entries(cnt).sort((a, z) => z[1] - a[1])[0]; if (best) AFF_TPL[k] = JSON.parse(best[0]);
});
// Ürün fotoğrafı adreslerinin mağazaya göre ortak başı bir kez yazılır
const IMG_BASE = {};
Object.keys(BRANDS).forEach(k => {
  const us = all.filter(x => x.s === k && x.img && IMG_OK[k]).map(x => x.img); if (us.length < 2) return;
  let b = us[0]; us.forEach(u => { while (b && !u.startsWith(b)) b = b.slice(0, -1); });
  b = b.slice(0, b.lastIndexOf("/") + 1); if (/^https:\/\/[^/]+\/.+/.test(b)) IMG_BASE[k] = b;
});
const imgOf = x => IMG_BASE[x.s] && x.img.startsWith(IMG_BASE[x.s]) ? x.img.slice(IMG_BASE[x.s].length) : x.img;
const affOf = x => AFF_TPL[x.s] && x.aff === AFF_TPL[x.s][0] + affEnc(x.u + AFF_TPL[x.s][1]) ? "" : x.aff;
const line = x => "  { s:" + j(x.s) + ", b:" + j(x.b) + ", n:" + j(x.n) + ", now:" + x.now + ", old:" + x.old + ", p:" + j(x.p) + ", g:" + j(x.g) + ", seen:" + j(x.seen) + ", u:" + j(x.u) +
  (x.bp ? ", bp:" + x.bp + ", bl:" + j(x.bl) : "") + (x.img && IMG_OK[x.s] ? ", img:" + j(imgOf(x)) : "") + (x.sz ? ", sz:" + j(x.sz) : "") + (x.v ? ", v:" + j(x.v) : "") + (x.md ? ", md:" + j(x.md) : "") + (x.rs ? ", rs:" + x.rs : "") + (x.q ? ", q:" + x.q : "") + (x.age ? ", age:" + j(x.age) : "") + (affOf(x) ? ", aff:" + j(x.aff) : "") +
  (x.r30 ? ", r30:" + x.r30 : "") + (x.dip ? ", dip:" + x.dip : "") + (x.tk >= 0 ? ", tk:" + x.tk : "") + (x.sbt >= 7 ? ", sbt:" + x.sbt : "") + (x.zam ? ", zam:1" : "") + (x.pz ? ", pz:" + x.pz : "") + (x.rk ? ", rk:" + x.rk : "") + (x.dd >= 0 ? ", dd:" + x.dd + ", onc:" + x.onc + (x.dz ? ", dz:" + x.dz : "") : "") + " }";
const txt = `/* Dipbu — "Dipbu'da buldum" ürün listesi (en yüksek indirimli ürünler)
   Bu dosya tools/build-products.js tarafından yazılır; elle düzenlenmez.
   - Yalnızca mağazanın kendi sitesinde GÖRÜLEN ürün, fiyat, bağlantı ve stoktaki bedenler yazılır; uydurma yok.
   - old > now, indirim en az %30. Aynı modelin renkleri tek satır.
   - seen: mağazada görüldüğü gün. Uygulama eski tarihli ürünleri kendiliğinden gizler.
   Alanlar: s mağaza anahtarı (BRANDS), b ürünün markası, n ad, now/old TL, u ürün sayfası, p kategori (PRODUCTS), g cinsiyet,
            bp mağazanın ürün sayfasında kendi hesapladığı sepet fiyatı, bl o teklifin mağazadaki adı (yalnızca mağaza tutarı verdiyse),
            img ürün fotoğrafının mağaza sunucusundaki adresi (kopyalanmaz), sz mağazada STOKTA görülen bedenler (yoksa beden okunamadı ya da tek ebat),
            q stoktaki toplam adet (yalnızca mağaza her bedenin adedini verdiyse ve toplam 5 ya da azsa),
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

// Ortaklık bağlantısı kalıpları (mağaza → [başı, ürün adresinden sonra gelen kısım]); aff yazmayan ürünün bağlantısı buradan kurulur
window.AFF_TPL = ${j(AFF_TPL)};
window.IMG_BASE = ${j(IMG_BASE)};
// Renk süzgecinin renkleri: [anahtar, ad, renk kodu]; ürünlerdeki rk alanı bu sıraya göre bit maskesidir
window.RENKLER = ${j(RENK.PALET)};
window.DEALS.forEach(x => { if (x.img && !/^https:/.test(x.img)) x.img = (window.IMG_BASE[x.s] || "") + x.img; });
window.DEALS.forEach(x => { const t = window.AFF_TPL[x.s]; if (t && !x.aff) x.aff = t[0] + encodeURIComponent(x.u + t[1]).replace(/%7B/g, "{").replace(/%7D/g, "}"); });
`;
fs.writeFileSync(path.join(ROOT, "data", "products.js"), txt);
// Detay dosyaları: yalnızca bu çalışmada okunan mağazalar yeniden yazılır. Fotoğraf adreslerinin ortak başı bir kez yazılır.
const DDIR = path.join(ROOT, "data", "detay"); fs.mkdirSync(DDIR, { recursive: true });
let dKB = 0;
Object.entries(DETAIL).forEach(([s, items]) => {
  const urls = Object.values(items).flatMap(x => x.im || []);
  let base = urls[0] || "";
  urls.forEach(x => { while (base && !x.startsWith(base)) base = base.slice(0, -1); });
  base = base.slice(0, base.lastIndexOf("/") + 1); if (!/^https:\/\/[^/]+\//.test(base)) base = "";
  const rows = Object.entries(items).map(([u, x]) => { const o = Object.assign({}, x); if (o.im) o.im = o.im.map(v => v.slice(base.length)); return "  " + j(u) + ": " + j(o); });
  const out = "/* Dipbu ürün detayları (" + s + "): tools/build-products.js yazar; elle düzenlenmez.\n   im fotoğraflar (base + ad), d mağazanın açıklamasından kısa alıntı, f kumaş/materyal, o üretim yeri, st beden → mağazada görülen stok adedi. */\n" +
    "(window.PDETAIL = window.PDETAIL || {})[" + j(s) + "] = { at: " + j(SEEN[s] || "") + ", base: " + j(base) + ", items: {\n" + rows.join(",\n") + "\n} };\n";
  fs.writeFileSync(path.join(DDIR, s + ".js"), out); dKB += out.length / 1024;
  console.log("detay " + s + ": " + rows.length + " ürün, " + Object.values(items).filter(x => x.im).length + " çok fotoğraflı, " + Object.values(items).filter(x => x.d).length + " açıklamalı, " + Object.values(items).filter(x => x.f).length + " kumaşlı, " + Object.values(items).filter(x => x.st).length + " stok adetli · " + Math.round(out.length / 1024) + " KB");
});
const per = {}; all.forEach(x => { per[x.p] = (per[x.p] || 0) + 1; });
console.log(stats.join("\n")); console.log("TOPLAM " + all.length + " ürün, " + all.filter(x => x.sz).length + " bedenli, " + all.filter(x => x.bp).length + " sepet fiyatlı, " + all.filter(x => x.img && IMG_OK[x.s]).length + " görselli, " + new Set(all.map(x => x.s)).size + " mağaza · " + Math.round(txt.length / 1024) + " KB");
console.log("kategori: " + Object.entries(per).sort((a, b) => b[1] - a[1]).map(x => x[0] + " " + x[1]).join(", "));
const gg = {}; all.forEach(x => x.g.forEach(g => { gg[g] = (gg[g] || 0) + 1; })); console.log("cinsiyet: " + JSON.stringify(gg) + " · yaş bilgili: " + all.filter(x => x.age).length);
