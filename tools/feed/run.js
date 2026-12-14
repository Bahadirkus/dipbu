#!/usr/bin/env node
/* Dipbu ürün yenileme: ReklamStore ürün feed'leri (GitHub Actions'ta çalışır)
   Ürün, fiyat, stok, görsel ve bağlantı yalnızca mağazanın ReklamStore üzerinden yayıncılara verdiği XML feed'den okunur.
   Mağaza sitesi kazınmaz. Her ürünün bağlantısı Dipbu'nun ortaklık (affiliate) bağlantısıdır.
     FEED_BASE=https://feed.reklamaction.com/<aff_id>/<anahtar>/  node tools/feed/run.js
   FEED_BASE kişiye özeldir: depoya yazılmaz, GitHub'da "FEED_BASE" adlı gizli değişken (secret) olarak durur.
   Kurallar (ReklamStore panelinden): feed'ler günde iki kez (00:00, 12:00) yenilenir; feed başına günde en fazla 15 istek.
   Bu betik her çalışmada her feed'i bir kez ister. Feed'i okunamayan mağazanın eski ürünlerine dokunulmaz. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..", "..");
const BASE = String(process.env.FEED_BASE || "").trim().replace(/\/?$/, "/");
const MIN_ROWS = 1, CAP_STORE = 900, CAP_CAT = 150;
global.window = {}; global.document = { querySelectorAll: () => [] }; global.location = { origin: "" };
require(path.join(ROOT, "tools", "collect.js"));
const catOf = global.window.__dipbuCat;

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const unEnt = t => { for (let i = 0; i < 3 && /&[#a-z0-9]+;/i.test(t); i++) t = t.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] !== undefined ? ENT[n.toLowerCase()] : m); return t; };
const val = v => unEnt(String(v).replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")).replace(/\s+/g, " ").trim();
const all = (b, t) => { const re = new RegExp("<(?:g:)?" + t + ">([\\s\\S]*?)</(?:g:)?" + t + ">", "g"), out = []; let m; while ((m = re.exec(b))) out.push(val(m[1])); return out; };
const one = (b, t) => all(b, t)[0] || "";
const price = v => { const m = String(v).replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)/); return m ? Math.round(parseFloat(m[1].replace(",", ".")) * 100) / 100 : 0; };
const https = u => /^https:\/\/[^\s<>"]+$/.test(u) ? u : "";

// Feed'deki bağlantı: https://ad.reklm.com/aff_c?offer_id=..&aff_id=..&url=<ürün adresi>. Ürün adresi url parametresinden çıkarılır.
// Bazı feed'lerde url parametresi sonda kesik ("transaction_id=%7Btransaction_i"): dönüşümün sayılması için düzeltilir.
function links(link) {
  const i = link.indexOf("&url=");
  if (!/^https:\/\/[^/]*reklm\.com\/aff_c\?/.test(link) || i < 0) return { u: https(link.split(/[?#]/)[0]), aff: "" };
  let dest = link.slice(i + 5); try { dest = decodeURIComponent(dest); } catch (e) { dest = dest.replace(/%7B/gi, "{").replace(/%7D/gi, "}"); }
  dest = dest.replace(/^http:\/\//, "https://");
  dest = dest.replace(/([?&])size=[^&]*&?/, "$1").replace(/[?&]$/, "");   // bedene özel bağlantı değil, ürün sayfası
  if (/[?&]transaction_id=/.test(dest) && !/[?&]transaction_id=\{transaction_id\}(&|$)/.test(dest)) dest = dest.replace(/([?&]transaction_id=)[^&]*$/, "$1{transaction_id}");
  const u = https(dest.split(/[?#]/)[0]);
  return { u, aff: u ? https(link.slice(0, i) + "&url=" + encodeURIComponent(dest).replace(/%7B/g, "{").replace(/%7D/g, "}")) : "" };
}
const G = { female: "kadın", male: "erkek", unisex: "unisex", kadin: "kadın", erkek: "erkek" };

// Bir feed'i parça parça okur (Koton gibi büyük feed'ler belleğe tek seferde alınmaz); her <item> için fn çağrılır
async function eachItem(url, fn) {
  const r = await fetch(url, { headers: { "User-Agent": "Dipbu feed okuyucu (dipbu.app)" }, signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const dec = new TextDecoder(); let buf = "", n = 0;
  const rd = r.body.getReader();
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let e; while ((e = buf.indexOf("</item>")) >= 0) { const s = buf.lastIndexOf("<item>", e); if (s >= 0) { fn(buf.slice(s + 6, e)); n++; } buf = buf.slice(e + 7); }
  }
  return n;
}

async function readStore(cfg) {
  const groups = new Map();
  const items = await eachItem(BASE + cfg.slug + ".xml", b => {
    const { u, aff } = links(one(b, "link")); if (!u) return;
    const key = one(b, "item_group_id") || u;
    let g = groups.get(key); if (!g) groups.set(key, g = { u, aff, v: [], b });
    g.v.push({ old: price(one(b, "price")), now: price(one(b, "sale_price")) || price(one(b, "price")), size: one(b, "size"), stock: /^in[ _]stock$/i.test(one(b, "availability")) });
  });
  const rows = [];
  for (const g of groups.values()) {
    const b = g.b, inS = g.v.filter(x => x.stock && x.old > 0); if (!inS.length) continue;
    // Bedenlerin fiyatı farklıysa en çok görülen fiyat alınır; yalnızca o fiyattaki stoktaki bedenler yazılır
    const cnt = {}; inS.forEach(x => { const k = x.now + "|" + x.old; cnt[k] = (cnt[k] || 0) + 1; });
    const [now, old] = Object.entries(cnt).sort((a, z) => z[1] - a[1])[0][0].split("|").map(Number);
    const brand = one(b, "brand"), pt = one(b, "product_type").split(/\s*>\s*/).filter(Boolean);
    let n = one(b, "title"); if (brand && n.toLocaleLowerCase("tr").startsWith(brand.toLocaleLowerCase("tr") + " ")) n = n.slice(brand.length + 1);
    n = n.replace(/\s+[A-Z0-9-]*\d[A-Z0-9-]{5,}$/, "");   // sondaki stok kodu ("... Şort 010908900")
    const p = catOf(n + " " + (pt[pt.length - 1] || "")); if (!p || !n) continue;
    const gen = one(b, "gender").toLowerCase(), age = one(b, "age_group").toLowerCase();
    // Mağazanın kategori yolu cinsiyeti söylüyorsa o alınır; söylemiyorsa feed'in gender alanı
    let gr = pt.join(" "); if (!/(kadın|kadin|erkek|çocuk|cocuk|kız|bebek|unisex|women|\bmen\b)/i.test(gr.toLocaleLowerCase("tr"))) gr += " " + (G[gen] || "");
    if (/(kids|infant|toddler|newborn)/.test(age)) gr += " çocuk";
    const sizeOf = x => x.size || "STD";
    let ds = one(b, "description"); if (/^.{0,120}Ürünü\s+\S+\.com['’]da\.?$/i.test(ds)) ds = "";
    const img = https(one(b, "image_link"));
    rows.push({ d: true, n, now, old, p, gr, u: g.u, aff: g.aff, br: brand, ds, img, ims: [img].concat(all(b, "additional_image_link").map(https)).filter(Boolean),
      sza: [...new Set(g.v.map(sizeOf))], sz: [...new Set(inS.filter(x => x.now === now && x.old === old).map(sizeOf))] });
  }
  // İndirimi en yüksek ürünler önce; kategori başına ve mağaza başına üst sınır
  const pct = r => r.old > r.now ? 1 - r.now / r.old : 0, perCat = {}, out = [];
  rows.filter(r => pct(r) >= 0.3).sort((a, z) => pct(z) - pct(a)).forEach(r => { if (out.length < CAP_STORE && (perCat[r.p] = (perCat[r.p] || 0) + 1) <= CAP_CAT) out.push(r); });
  return { items, groups: groups.size, rows: out };
}

(async () => {
  if (!/^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/$/.test(BASE)) { console.error("FEED_BASE tanımlı değil ya da biçimi yanlış (GitHub → Settings → Secrets → FEED_BASE)."); process.exit(1); }
  const stores = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8"));
  const raw = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-feed-")), report = { at: new Date().toISOString(), stores: [] };
  for (const cfg of stores) {
    const t0 = Date.now(); let r;
    try { r = await readStore(cfg); } catch (e) { r = { error: String(e.message || e) }; }
    const ok = !r.error && r.rows.length >= MIN_ROWS;
    report.stores.push({ store: cfg.store, ok, items: r.items || 0, products: r.groups || 0, rows: (r.rows || []).length, secs: Math.round((Date.now() - t0) / 1000), error: r.error });
    console.log((ok ? "OK   " : "ATLA ") + cfg.store + ": " + (r.error || (r.items + " satır, " + r.groups + " ürün, %30+ indirimli " + r.rows.length)));
    if (ok) fs.writeFileSync(path.join(raw, cfg.store + ".json"), JSON.stringify({ store: cfg.store, type: "feed", origin: new URL(r.rows[0].u).origin, at: report.at, lists: [cfg.slug], thumb: "", n: r.rows.length, rows: r.rows }));
  }
  report.okStores = report.stores.filter(s => s.ok).length;
  fs.writeFileSync(path.join(__dirname, "last-run.json"), JSON.stringify(report, null, 1));
  if (!report.okStores) { console.error("Hiçbir feed okunamadı; dosyalar değiştirilmedi."); process.exit(1); }
  console.log(execFileSync("node", [path.join(ROOT, "tools", "build-products.js"), raw], { encoding: "utf8" }));
})();
