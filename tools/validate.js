#!/usr/bin/env node
/* Dipbu veri doğrulayıcı
   Kullanım:  node tools/validate.js            (bugünün tarihiyle)
              node tools/validate.js 2026-12-20 (belirli bir günle)
   Hata varsa çıkış kodu 1 olur ve yayınlanmamalıdır. Uyarılar yayını engellemez. */
"use strict";
const path = require("path");
const fs = require("fs");

const today = process.argv[2] || new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // İstanbul günü
global.window = {};
const file = path.join(__dirname, "..", "data", "campaigns.js");
try { new Function(fs.readFileSync(file, "utf8")); } catch (e) { console.error("SÖZDİZİMİ HATASI: " + e.message); process.exit(1); }
require(file);
const W = global.window;

const errors = [], warns = [];
const err = m => errors.push(m), warn = m => warns.push(m);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = d => typeof d === "string" && DATE.test(d) && !isNaN(Date.parse(d));

// --- temel yapılar
["SITE", "BRANDS", "CAMPAIGNS", "PRODUCTS", "PERK_GROUPS"].forEach(k => { if (!W[k]) err("Eksik: window." + k); });
if (!isDate(W.DATA_UPDATED)) err("DATA_UPDATED geçerli bir tarih değil: " + W.DATA_UPDATED);
if (errors.length) return finish();

const B = W.BRANDS;
const PRODS = new Set(W.PRODUCTS.map(p => p.k).concat("genel"));
const KAPSAM = new Set(require("./kampanya/coz.js").KAPSAM);   // kampanyada "Seçili ürünler" gibi kategori olmayan kapsam
const EVK = new Set(W.PRODUCTS.filter(p => p.g === "ev").map(p => p.k));   // ev ürününde cinsiyet yok
const PERKS = new Set(W.PERK_GROUPS.flatMap(g => g.items.map(i => i.k)));
const KINDS = new Set(["giyim", "ayakkabi", "icgiyim", "tesettur", "taki", "spor", "kozmetik", "ev", "coklu"]);
const TYPES = new Set(["indirim", "kupon", "kart", "taksit", "sezon"]);
const GENS = new Set(["kadin", "erkek", "cocuk"]);
const CHANNELS = new Set(["online", "magaza", "her_ikisi", "uygulama", "belirsiz"]);
const urlOk = u => typeof u === "string" && /^https:\/\//i.test(u);

// --- mağazalar
Object.entries(B).forEach(([k, b]) => {
  if (!b.name) err(`Mağaza ${k}: name yok`);
  if (!KINDS.has(b.kind)) err(`Mağaza ${k}: geçersiz kind "${b.kind}"`);
  if (!urlOk(b.url)) err(`Mağaza ${k}: url https ile başlamalı`);
  if (b.src && !urlOk(b.src)) err(`Mağaza ${k}: src https ile başlamalı`);
  if (!isDate(b.checked)) err(`Mağaza ${k}: checked tarihi yok/geçersiz`);
  else if ((Date.parse(today) - Date.parse(b.checked)) / 864e5 > 7) warn(`Mağaza ${k}: verisi ${b.checked} tarihinden beri kontrol edilmedi`);
  if (b.sale) {
    const ss = typeof b.sale === "string" ? [b.sale] : Object.values(b.sale);
    ss.forEach(u => { if (!urlOk(u)) err(`Mağaza ${k}: sale adresi geçersiz`); });
  }
});

// --- kampanyalar
const keys = new Map(); let live = 0, codes = 0;
W.CAMPAIGNS.forEach((c, i) => {
  const id = `Kampanya #${i + 1} (${c.brand} · ${String(c.title).slice(0, 40)})`;
  if (!B[c.brand]) return err(`${id}: mağaza tanımlı değil`);
  if (!c.title || c.title.length < 8) err(`${id}: başlık çok kısa`);
  if (!c.badge) err(`${id}: badge yok`);
  if (!TYPES.has(c.type)) err(`${id}: geçersiz type "${c.type}"`);
  if (typeof c.pct !== "number" || c.pct < 0 || c.pct > 95) err(`${id}: pct 0–95 arası sayı olmalı`);
  if (!Array.isArray(c.gen) || !c.gen.length || c.gen.some(g => !GENS.has(g))) err(`${id}: gen geçersiz`);
  if (!Array.isArray(c.prod) || !c.prod.length || c.prod.some(p => !PRODS.has(p) && !KAPSAM.has(p))) err(`${id}: prod geçersiz (${c.prod})`);
  if (c.channel && !CHANNELS.has(c.channel)) err(`${id}: geçersiz channel "${c.channel}"`);
  (c.perk || []).forEach(p => { if (!PERKS.has(p)) err(`${id}: tanımsız perk "${p}"`); });
  if (c.start != null && !isDate(c.start)) err(`${id}: start tarihi geçersiz`);
  if (c.end != null && !isDate(c.end)) err(`${id}: end tarihi geçersiz`);
  if (c.start && c.end && c.end < c.start) err(`${id}: bitiş başlangıçtan önce`);
  if (c.type === "kupon" && c.code && !/^[A-Z0-9ÇĞİÖŞÜ_-]{3,30}$/i.test(c.code)) err(`${id}: kupon kodu biçimi şüpheli "${c.code}"`);
  if (c.end && c.end < today) warn(`${id}: bitmiş (${c.end}); ${daysAgo(c.end) > 7 ? "SİLİNMELİ" : "silinebilir"}`);
  if (!c.end && !c.start) warn(`${id}: ne başlangıç ne bitiş tarihi var`);
  const k = c.brand + "|" + c.title;
  if (keys.has(k)) err(`${id}: aynı mağazada aynı başlık iki kez var`);
  keys.set(k, c);
  if ((!c.end || c.end >= today) && (!c.start || c.start <= today)) live++;
  if (c.code) codes++;
});
function daysAgo(d) { return Math.round((Date.parse(today) - Date.parse(d)) / 864e5); }

// --- taktikler (günün en akıllı alışverişi)
(W.TACTICS || []).forEach(t => {
  if (!t.proof || !urlOk(t.proof.url) || !t.proof.text || !isDate(t.proof.checked)) err(`Taktik ${t.id}: proof yok (mağazanın/kartın kendi sayfası, oradaki ifade ve kontrol tarihi şart)`);
  else if ((Date.parse(today) - Date.parse(t.proof.checked)) / 864e5 > 7) warn(`Taktik ${t.id}: kanıt 7 günden eski, uygulamada gizlenir; yeniden doğrula`);
  if (t.calc && Array.isArray(t.calc.pct) && t.calc.pct.length > 1) err(`Taktik ${t.id}: birden çok oran çarpılamaz ("varan" oranlarla toplam hesaplanmaz)`);
  if (!B[t.brand]) err(`Taktik ${t.id}: mağaza tanımlı değil`);
  (t.steps || []).forEach(s => {
    const c = keys.get(s.b + "|" + s.t);
    if (!c) err(`Taktik ${t.id}: adım kampanyası bulunamadı → "${s.t}" (başlık birebir aynı olmalı)`);
    else if (c.end && c.end < today) warn(`Taktik ${t.id}: içindeki kampanya bitmiş; taktik sitede kendiliğinden gizlenir`);
  });
  if (!t.calc || typeof t.calc.base !== "number" || !Array.isArray(t.calc.pct)) err(`Taktik ${t.id}: calc eksik`);
  (t.perk || []).forEach(p => { if (!PERKS.has(p)) err(`Taktik ${t.id}: tanımsız perk "${p}"`); });
});

// --- kart ödülleri
(W.CARD_DEALS || []).forEach((d, i) => {
  const id = `Kart ödülü #${i + 1} (${d.perk})`;
  if (!PERKS.has(d.perk)) err(`${id}: tanımsız perk`);
  ["title", "rule", "where", "join", "note"].forEach(f => { if (!d[f]) err(`${id}: ${f} yok`); });
  if (!isDate(d.start) || !isDate(d.end)) err(`${id}: start/end tarihi geçersiz`);
  if (!urlOk(d.src)) err(`${id}: src yok`);
  if (d.end < today) warn(`${id}: bitmiş (${d.end}); silinebilir`);
});

// --- ayar
const every = W.SITE.updateEveryDays;
if (every != null && !(Number.isInteger(every) && every >= 1 && every <= 7)) err("SITE.updateEveryDays 1–7 arası tam sayı olmalı");

console.log(`Bugün: ${today} · ${Object.keys(B).length} mağaza · ${W.CAMPAIGNS.length} kampanya (${live} aktif) · ${codes} kod · ${(W.TACTICS || []).length} taktik`);
// --- Dipbu'da buldum: ürünler (data/products.js)
(function products() {
  const pf = path.join(__dirname, "..", "data", "products.js");
  if (!fs.existsSync(pf)) { warn("data/products.js yok: ürün sekmesi boş kalır"); return; }
  try { new Function(fs.readFileSync(pf, "utf8")); } catch (e) { err("products.js SÖZDİZİMİ HATASI: " + e.message); return; }
  require(pf);
  const D = W.DEALS, S = W.PRODUCT_SOURCES || {};
  if (!Array.isArray(D)) { err("window.DEALS dizi değil"); return; }
  if (!isDate(W.PRODUCTS_UPDATED)) err("PRODUCTS_UPDATED geçerli bir tarih değil");
  Object.entries(S).forEach(([k, l]) => { if (!B[k]) err(`PRODUCT_SOURCES: bilinmeyen mağaza "${k}"`); (l || []).forEach(u => { if (!urlOk(u)) err(`PRODUCT_SOURCES ${k}: adres https olmalı`); }); });
  const seenU = new Set(), per = {};
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  const base = h => h.split(".").slice(-3).join(".");
  D.forEach((x, i) => {
    const id = `Ürün #${i + 1} (${x.s} · ${String(x.n).slice(0, 40)})`;
    if (!B[x.s]) { err(`${id}: bilinmeyen mağaza`); return; }
    if (!x.b || !x.n) err(`${id}: marka (b) ya da ad (n) yok`);
    // Dipbu onaylı ürün: düşüşü kendi ölçümümüzde gördük; mağaza eski fiyat yazmasa da, indirim %30'un altında da olsa geçerlidir
    const yeterli = ref => ref > x.now && ref - x.now >= 5 && (ref - x.now) / ref >= 0.01;   // en az 5 TL ve %1
    const olculen = yeterli(x.r30) || (x.dd >= 0 && x.dd <= 30 && yeterli(x.onc));
    if (!(x.now > 0)) err(`${id}: fiyat geçersiz (now > 0 olmalı)`);
    else if (!olculen && !(x.old > x.now)) err(`${id}: fiyatlar geçersiz (old > now > 0 olmalı)`);
    else if (!olculen && Math.round((1 - x.now / x.old) * 100) < 30) err(`${id}: indirim %30'un altında (ölçülmüş düşüş de yok)`);
    else if (x.now / x.old < 0.1) warn(`${id}: indirim %90'ın üstünde, fiyatı kontrol et`);
    if (!urlOk(x.u)) err(`${id}: ürün adresi https olmalı`);
    else {
      const ok = [B[x.s].url].concat(S[x.s] || []).some(u => base(host(u)) === base(host(x.u)) || host(x.u).endsWith(host(u)));
      if (!ok) err(`${id}: ürün adresi mağazanın alan adında değil (${host(x.u)})`);
      if (seenU.has(x.u)) err(`${id}: aynı ürün adresi iki kez`);
      seenU.add(x.u);
    }
    if (x.img !== undefined && !urlOk(x.img)) err(`${id}: img https ile başlamalı`);
    if (!PRODS.has(x.p) || x.p === "genel") err(`${id}: geçersiz kategori "${x.p}"`);
    if (!Array.isArray(x.g) || (!x.g.length && !EVK.has(x.p)) || x.g.some(g => !GENS.has(g))) err(`${id}: geçersiz cinsiyet`);
    if (x.bp !== undefined && !(x.bp > 0 && x.bp < x.now && typeof x.bl === "string" && x.bl.trim().length > 0)) err(`${id}: sepet fiyatı (bp) etiket fiyatından düşük olmalı ve teklif adı (bl) yazmalı`);
    if (x.et !== undefined && !(x.et > x.now)) err(`${id}: etiket fiyatı (et) sepette geçerli fiyattan yüksek olmalı`);
    if (W.PRODUCT_COLLECT && !W.PRODUCT_COLLECT[x.s]) err(`${id}: mağaza otomatik doğrulanan mağazalar arasında değil`);
    if (x.sz !== undefined && (!Array.isArray(x.sz) || !x.sz.length || x.sz.some(v => typeof v !== "string" || !v || v.length > 12))) err(`${id}: sz (stoktaki bedenler) geçersiz`);
    if (x.q !== undefined && !(Number.isInteger(x.q) && x.q >= 1 && x.q <= 5)) err(`${id}: q (kalan adet) 1-5 arası tam sayı olmalı`);
    if (x.age !== undefined && (!Array.isArray(x.age) || x.age.some(v => !["0-2", "3-6", "7-10", "11-14"].includes(v)) || !x.g.includes("cocuk") || !x.sz)) err(`${id}: age yalnızca bedeni olan çocuk ürününde ve bilinen aralıklarla olur`);
    if (!isDate(x.seen)) err(`${id}: seen tarihi geçersiz`);
    else if (x.seen > today) err(`${id}: seen tarihi gelecekte`);
    per[x.s] = (per[x.s] || 0) + 1;
  });
  // Mağaza başına sınır ürün yenilemeyle (tools/feed/run.js) aynı sabitten: tools/sinirlar.js
  const EN_COK = require("./sinirlar.js").MAGAZA_URUN_EN_COK;
  Object.entries(per).forEach(([k, n]) => { if (n > EN_COK) err(`Ürünler: ${k} için ${n} ürün var (en fazla ${EN_COK})`); });
  if (W.PRODUCTS_SEEN_AT !== undefined && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(W.PRODUCTS_SEEN_AT)) err("PRODUCTS_SEEN_AT biçimi YYYY-MM-DDTHH:MM olmalı");
  const every = (W.SITE && W.SITE.updateEveryDays) || 1;
  const fresh = D.filter(x => isDate(x.seen) && (Date.parse(today) - Date.parse(x.seen)) / 864e5 <= every + 1).length;
  if (D.length && !fresh) warn("Ürünlerin hepsi eski tarihli: uygulamada Dipbu sekmesi boş görünür");
  // Detay dosyaları (data/detay/<mağaza>.js): her kayıt listedeki bir ürüne ait olmalı; stok adedi yalnızca stoktaki bedenler için
  const ddir = path.join(__dirname, "..", "data", "detay");
  if (fs.existsSync(ddir)) {
    const byU = {}; D.forEach(x => { byU[x.u] = x; });
    fs.readdirSync(ddir).filter(f => f.endsWith(".js")).forEach(f => {
      const s = f.slice(0, -3); delete W.PDETAIL;
      try { delete require.cache[require.resolve(path.join(ddir, f))]; require(path.join(ddir, f)); } catch (e) { return err(`detay/${f}: okunamadı (${e.message})`); }
      const P = (W.PDETAIL || {})[s];
      if (!P || typeof P.items !== "object") return err(`detay/${f}: biçim geçersiz`);
      if (!(W.PRODUCT_COLLECT || {})[s]) return warn(`detay/${f}: mağaza artık okunmuyor`);
      if (P.base && !/^https:\/\/[^/]+\/.*\/$/.test(P.base) && !/^https:\/\/[^/]+\/$/.test(P.base)) err(`detay/${f}: base geçersiz`);
      let orphan = 0;
      Object.entries(P.items).forEach(([u, d]) => {
        const x = byU[u], id = `detay/${f} ${u.slice(-40)}`;
        if (!x || x.s !== s) { orphan++; return; }
        if (d.im !== undefined && (!Array.isArray(d.im) || d.im.length < 2 || d.im.length > 6 || d.im.some(v => typeof v !== "string" || !v || /^https?:/.test(v) !== !P.base || /[<>"\s]/.test(v)))) err(`${id}: im geçersiz`);
        if (d.d !== undefined && (typeof d.d !== "string" || d.d.length < 40 || d.d.length > 330 || /<[a-z]/i.test(d.d))) err(`${id}: açıklama geçersiz`);
        if (d.f !== undefined && (typeof d.f !== "string" || d.f.length < 3 || d.f.length > 220 || /<[a-z]/i.test(d.f))) err(`${id}: kumaş geçersiz`);
        if (d.o !== undefined && (typeof d.o !== "string" || d.o.length < 3 || d.o.length > 30)) err(`${id}: üretim yeri geçersiz`);
        if (d.st !== undefined) {
          const ks = Object.keys(d.st);
          if (!ks.length || ks.some(k => !(Number.isInteger(d.st[k]) && d.st[k] > 0) || (k === "" ? !!x.sz : !(x.sz || []).includes(k)))) err(`${id}: stok adedi stokta olmayan bir bedene ait ya da geçersiz`);
          if (x.q !== undefined && ks.reduce((t, k) => t + d.st[k], 0) !== x.q) err(`${id}: q ile stok adetleri tutmuyor`);
        } else if (x.q !== undefined) err(`${id}: q var ama stok adedi yok`);
      });
      if (orphan) err(`detay/${f}: listede olmayan ${orphan} ürün kaydı var`);
      D.filter(x => x.s === s && x.q !== undefined && !P.items[x.u]).forEach(x => err(`${x.u.slice(-40)}: q var ama detay kaydı yok`));
    });
  }
  console.log(`${D.length} ürün (${fresh} güncel) · ${Object.keys(per).length} mağaza`);
})();

/* Ortaklık numarası: mağaza bağlantısı (campaigns.js AFF_OFFERS), feed listesi (stores.json) ve ürün bağlantıları aynı kampanyayı kullanır; ayrılırsa satışın komisyonu yazılmayabilir.
   Konyalı Saat'te 61796 yazılmıştı, ağ 61790'ı doğruladı (30 Aralık 2026). Ağ feed'de numarayı değiştirirse günlük yayın durmaz, uyarı yazılır. */
{
  const A = W.AFF_OFFERS || {}, S = require("./feed/stores.json"), no = u => (/[?&]offer_id=(\d+)/.exec(u || "") || /[?&()]p[(=](\d+)/.exec(u || "") || [])[1];
  S.forEach(x => { if (A[x.store] !== x.offer) err(`${x.store}: ortaklık numarası campaigns.js'te ${A[x.store]}, stores.json'da ${x.offer}`); });
  Object.keys(A).forEach(k => { if (B[k] && +no(B[k].aff) !== A[k]) err(`${k}: mağaza bağlantısında ortaklık numarası ${A[k]} değil`); });
  if (Object.values(A).concat(S.map(x => x.offer)).includes(61796)) err("61796 Konyalı Saat'in eski ortaklık numarası, 61790 kullanılır");
  const fark = {}; (W.DEALS || []).forEach(x => { const n = +no(x.aff); if (n !== A[x.s]) fark[x.s] = (fark[x.s] || 0) + 1; });
  Object.keys(fark).forEach(k => warn(`${k}: ${fark[k]} ürünün bağlantısındaki ortaklık numarası mağazanınkinden (${A[k]}) farklı`));
}
finish();

function finish() {
  warns.forEach(w => console.log("UYARI  " + w));
  errors.forEach(e => console.log("HATA   " + e));
  console.log(errors.length ? `SONUÇ: ${errors.length} hata — YAYINLAMA` : `SONUÇ: hata yok (${warns.length} uyarı)`);
  process.exit(errors.length ? 1 : 0);
}
