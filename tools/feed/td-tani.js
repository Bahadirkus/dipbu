#!/usr/bin/env node
/* Tradedoubler tanı aracı (elle, feed-tani.yml "td"): onaylı programların ürün feed'leri, alan adları ve fiyat/beden/stok sayımı.
   Hiçbir şey kaydetmez. Anahtar ve onu taşıyan adres günlüğe yazılmaz.
     TRADEDOUBLER_TOKEN=... node tools/feed/td-tani.js 44712 256829        (feed numaraları) */
"use strict";
const T = String(process.env.TRADEDOUBLER_TOKEN || "").trim(), API = "https://api.tradedoubler.com/1.0/";
if (!/^[0-9a-f]{40}$/i.test(T)) { console.error(T ? "TRADEDOUBLER_TOKEN biçimi yanlış (40 haneli olmalı; gelen " + T.length + " hane)" : "TRADEDOUBLER_TOKEN yok"); process.exit(1); }
const yaz = s => console.log(String(s).split(T).join("***")), bekle = ms => new Promise(r => setTimeout(r, ms));
async function al(yol) {
  const r = await fetch(API + yol + "?token=" + T, { headers: { "User-Agent": "Dipbu feed diagnostic" }, signal: AbortSignal.timeout(240000) }), t = await r.text();
  if (!r.ok) throw new Error("HTTP " + r.status + " " + t.slice(0, 300));
  yaz("   (" + yol.split("?")[0] + ": " + Math.round(t.length / 1024) + " KB · last-modified " + (r.headers.get("last-modified") || "-") + ")" + (t.length < 900 ? " " + r.status + " " + t : "")); return JSON.parse(t);
}
const F = x => Object.fromEntries((x.fields || []).map(a => [a.name.replace(/^g:/, ""), a.value]));
function say(P) {
  const S = new Map(), ek = (k, v) => { const m = S.get(k) || S.set(k, new Map()).get(k); v = String(v); m.set(v, (m.get(v) || 0) + 1); }, orn = [], alan = new Map(), G = new Map(); let ind = 0;
  for (const x of P) {
    const f = F(x), o = (x.offers || [])[0] || {}, h = (o.priceHistory || [])[0] || {}, p = +((h.price || {}).value), sp = parseFloat(f.SalePrice) || 0, pp = parseFloat(f.PreviousPrice) || 0;
    for (const k of Object.keys(f)) alan.set(k, (alan.get(k) || 0) + 1);
    ek("teklif sayısı", (x.offers || []).length); ek("stok", o.availability); ek("para", (h.price || {}).currency); ek("beden", f.size || x.size || "(boş)"); ek("renk var", !!f.color); ek("cins", f.gender); ek("marka", x.brand); ek("etiket1", f.custom_label_1); ek("etiket2", f.custom_label_2);
    (x.categories || []).forEach(c => ek("kategori", c.name)); ek("google", f.google_product_category); ek("foto sunucu", String((x.productImage || {}).url).split("/")[2]);
    ek("kaynak adres", o.sourceProductUrl ? String(o.sourceProductUrl).split("/").slice(0, 4).join("/") : "(yok)"); ek("numaradaki sezon", String(o.sourceProductId).split("-")[1]);
    ek("fiyat düzeni", (sp ? "SalePrice" : "") + (pp ? "+PreviousPrice" : "") + (sp ? (Math.abs(p - sp) < .01 ? " price=Sale" : Math.abs(p - pp) < .01 ? " price=Previous" : " price=başka") : pp ? " yalnız önceki" : "düz"));
    if (sp || pp) { ind++; if (orn.length < 12 && ind % 40 === 1) orn.push(x.name + " · " + f.size + " · price " + p + " sale " + sp + " önceki " + pp + " %" + f.discount_percentage + " · " + o.sourceProductUrl); }
    const k = f.MOCACO || f.mpn, g = G.get(k) || G.set(k, { b: new Set(), n: 0, f: new Set() }).get(k); g.n++; g.b.add(f.size); g.f.add(p);
  }
  yaz("satır " + P.length + " · indirimli satır " + ind + " · ürün+renk " + G.size + " · bedeni yinelenen " + [...G.values()].filter(g => g.b.size < g.n).length + " · bedenleri farklı fiyatlı " + [...G.values()].filter(g => g.f.size > 1).length);
  yaz("alanlar: " + [...alan].sort((a, b) => b[1] - a[1]).map(a => a[0] + "(" + a[1] + ")").join(" "));
  for (const [k, m] of S) yaz("· " + k + " [" + m.size + "]: " + [...m].sort((a, b) => b[1] - a[1]).slice(0, 90).map(a => a[0] + " (" + a[1] + ")").join(" | "));
  orn.forEach(o => yaz("  indirim: " + o));
}
/* DOKUM=1: hattın okuyacağı satırlar (açıklamasız, tek fotoğraflı) sıkıştırılıp günlüğe yazılır, kategori ve ad kuralları elde denenir; fotoğraf sunucusu bize açık mı, dosya ne kadar */
async function dokum(id, P) {
  // HAM: satırların bütün alanları (açıklama yalnız her 50. satırda); yeni mağazanın beden, renk ve kategori alanları elde incelenir
  { const h = require("zlib").brotliCompressSync(Buffer.from(JSON.stringify(P.map((y, i) => ({ ...y, description: i % 50 ? undefined : y.description, offers: (y.offers || []).map(o => ({ u: o.sourceProductUrl, i: o.sourceProductId, p: o.priceHistory, s: o.availability, l: /^https:\/\/[a-z]+\.tradedoubler\.com\/click\?/.test(o.productUrl) })) })))), { params: { [require("zlib").constants.BROTLI_PARAM_QUALITY]: 9, [require("zlib").constants.BROTLI_PARAM_LGWIN]: 24 } }).toString("base64"); for (let i = 0; i < h.length; i += 8000) console.log("HAM" + id + " " + h.slice(i, i + 8000)); }
  const { satir } = require("./tradedoubler.js"), x = P.map(satir).join("").replace(/<g:description>[^<]*<\/g:description>/g, "").replace(/(<g:additional_image_link>[^<]*<\/g:additional_image_link>)+/g, "").replace(/click\?[^<]*/g, "click?x");
  const b = require("zlib").brotliCompressSync(Buffer.from(x)).toString("base64"); for (let i = 0; i < b.length; i += 8000) console.log("DOKUM" + id + " " + b.slice(i, i + 8000));
  const sec = [/static/, /^(?!.*static)/].flatMap(re => P.filter(y => re.test((y.productImage || {}).url)).filter((y, i) => i % 400 === 5).slice(0, 3)), fs = require("fs"), { execFileSync } = require("child_process"); let k = 0;
  for (const y of sec) for (const ek of /static/.test(y.productImage.url) ? ["", "&w=750"] : [""]) { try { const r = await fetch(y.productImage.url + ek, { headers: { "User-Agent": "DipbuBot/1.0 (+https://dipbu.app)" }, signal: AbortSignal.timeout(20000) }), v = Buffer.from(await r.arrayBuffer()); yaz("foto " + r.status + " " + r.headers.get("content-type") + " " + v.length + " " + y.productImage.url + ek);
    if (r.ok) { fs.writeFileSync("/tmp/f", v); let bil = ""; try { bil = execFileSync("identify", ["/tmp/f"], { encoding: "utf8" }).slice(0, 80); execFileSync("convert", ["/tmp/f[0]", "-resize", "260x", "-quality", "60", "/tmp/f.jpg"]); console.log("FOTO" + (k++) + " " + fs.readFileSync("/tmp/f.jpg").toString("base64")); } catch (e) { bil = "ölçülemedi"; } yaz("   " + bil); } } catch (e) { yaz("foto " + e.message); } }
}
(async () => {
  let hata = 0;
  try { const j = await al("productFeeds.json"); for (const f of j.feeds || []) if ((f.programs || []).length && f.active) yaz("FEED " + f.feedId + " " + f.name + " · " + f.numberOfProducts + " · " + new Date(f.lastModifiedTime).toISOString() + " · " + (f.programs || []).map(p => p.programId + " " + p.name).join(", ").slice(0, 80)); } catch (e) { yaz("feed listesi: " + e.message); }
  for (const ham of process.argv.slice(2).filter(x => /^\d+t?$/.test(x))) {
    const id = ham.replace("t", ""), TEK = ham !== id;   // "44712t": yalnız 3 örnek teklif, tam dosya indirilmez (sürüm başına 3 indirme hakkı harcanmasın)
    yaz("\n=== feed " + id + " ===");
    try {
      const u = await al("products.json;fid=" + id + ";page=1;pageSize=3;limit=3;sourceproducturl=true"); for (const x of u.products || []) yaz("teklif: " + JSON.stringify((x.offers || [])[0]).slice(0, 1200));
      if (TEK) continue;
      let P = null;
      for (let i = 0; i < 4 && !P; i++) { try { P = (await al("productsUnlimited.json;fid=" + id + ";sourceproducturl=true")).products; } catch (e) { yaz("tam dosya " + (i + 1) + ". deneme: " + e.message); if (/HTTP (403|429|400)/.test(e.message)) break; await bekle(20000); } }
      if (!P) { P = []; for (let s = 1; s <= 30; s++) { const x = await al("products.json;fid=" + id + ";page=" + s + ";pageSize=1000;limit=" + (s + 1) * 1000 + ";sourceproducturl=true").catch(e => { yaz("sayfa " + s + ": " + e.message); return {}; }), l = x.products || []; P.push(...l); if (l.length < 1000) break; } yaz("sayfa sayfa okunan: " + P.length + ", ayrı satır " + new Set(P.map(x => x.offers[0].sourceProductId)).size); }
      if (P.length) { try { yaz("son güncelleme: " + JSON.stringify(await al("productsUnlimited/lastUpdated.json;fid=" + id)).slice(0, 300)); } catch (e) { yaz("son güncelleme: " + e.message); } say(P); if (process.env.DOKUM) await dokum(id, P); }
    } catch (e) { hata = 1; yaz("HATA: " + e.message); }
  }
  process.exitCode = hata;
})();
