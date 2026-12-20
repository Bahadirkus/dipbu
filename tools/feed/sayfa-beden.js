/* Ürün sayfasından beden ve beden başına stok okuma. Yalnızca mağazanın yapılandırılmış verisi kullanılır:
   - JSON-LD (schema.org Product / ProductGroup: her bedenin kendi teklifi ve stok durumu),
   - Akinon mağazalarının ürün adresindeki JSON görünümü (?format=json: variants[].options[], her seçeneğin stok durumu).
   Görünen metinden, düğme yazılarından tahmin yapılmaz: yapı bedeni ve stoğu açıkça vermiyorsa sonuç boştur. */
"use strict";
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const unEnt = t => String(t).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] !== undefined ? ENT[n.toLowerCase()] : m);
const temiz = v => unEnt(String(v == null ? "" : v)).replace(/\s+/g, " ").trim();
const stoktaMi = a => /instock|in_stock|limitedavailability|onlineonly|presale|backorder/i.test(String(a || "")) && !/outofstock|soldout|discontinued/i.test(String(a || ""));

function jsonLd(html) {
  const out = [];
  for (const m of String(html).matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let t = m[1].trim().replace(/^<!--|-->$/g, "");
    try { out.push(JSON.parse(t)); } catch (e) { try { out.push(JSON.parse(t.replace(/[\u0000-\u001f]+/g, " "))); } catch (e2) {} }
  }
  const duz = [], gez = o => { if (!o) return; if (Array.isArray(o)) return o.forEach(gez); if (typeof o === "object") { duz.push(o); if (o["@graph"]) gez(o["@graph"]); } };
  gez(out); return duz;
}
const tip = o => [].concat(o["@type"] || []).map(String);
// JSON-LD'den bedenler: ProductGroup.hasVariant[] ya da Product.offers[] (her teklif bir beden ve kendi stok durumu)
function ldBeden(nesneler) {
  const urun = nesneler.filter(o => tip(o).some(t => /^(Product|ProductGroup)$/.test(t)));
  const ozet = urun.length ? urun.map(o => tip(o).join("/") + (o.hasVariant ? " varyant " + [].concat(o.hasVariant).length : "") + (o.offers ? " teklif " + [].concat(o.offers.offers || o.offers).length : "") + (o.size ? " size=" + temiz(o.size).slice(0, 10) : "")).join(", ") : (nesneler.length ? "ürün yok (" + [...new Set(nesneler.map(o => tip(o).join("/")))].slice(0, 4).join(",") + ")" : "yok");
  let sz = [], stok = [];
  for (const o of urun) {
    const vs = [].concat(o.hasVariant || []);
    for (const v of vs) {
      const s = temiz(v.size && (v.size.name || v.size)); if (!s) continue;
      const of = [].concat(v.offers || []); if (!of.length) continue;
      sz.push(s); if (of.some(x => stoktaMi(x.availability))) stok.push(s);
    }
    if (!vs.length) {
      const of = [].concat((o.offers && (o.offers.offers || o.offers)) || []);
      const bedenli = of.filter(x => x && (x.size || (x.itemOffered && x.itemOffered.size)));
      for (const x of bedenli) { const s = temiz(x.size || x.itemOffered.size); if (!s) continue; sz.push(s); if (stoktaMi(x.availability)) stok.push(s); }
    }
  }
  sz = [...new Set(sz)]; stok = [...new Set(stok)];
  return { ozet, bedenli: sz.length > 0, sz, stok };
}
// Gömülü JSON ipuçları (yalnızca ölçüm raporu için)
function gomulu(html) {
  const h = String(html), ip = [];
  [["__NEXT_DATA__", /__NEXT_DATA__/], ["__INITIAL_STATE__", /__INITIAL_STATE__|__PRELOADED_STATE__|__NUXT__/], ["variants", /"variants"\s*:/], ["attribute_key", /"attribute_key"\s*:/],
   ["in_stock", /"in_stock"\s*:/], ["stock", /"stock(?:Quantity|_quantity|Count)?"\s*:/i], ["sizes", /"sizes?"\s*:\s*[\[{"]/i], ["beden", /"beden"\s*:/i],
   ["product_attribute", /product_attribute_\d+/], ["data-variant", /data-(?:variant|size|beden)[-a-z]*=/i]].forEach(([ad, re]) => { if (re.test(h)) ip.push(ad); });
  return ip.join(",");
}
// Akinon ürün JSON'u (?format=json): beden niteliği (beden/numara/size/ebat) ve stoktaki seçenekler (tools/collect.js ile aynı kural)
function akinonOku(body) {
  let d; try { d = JSON.parse(body); } catch (e) { return null; }
  if (!d || typeof d !== "object") return null;
  const v = (d.variants || []).find(x => /beden|numara|size|boy$|ebat/i.test(x.attribute_key || ""));
  const urunStok = d.in_stock !== false;
  if (!v || !v.options || !v.options.length) return { sz: [], stok: [], urunStok, nitelik: (d.variants || []).map(x => x.attribute_key).join(",") };
  const inS = o => o.product ? (o.product.in_stock !== false && !(typeof o.product.stock === "number" && o.product.stock <= 0)) : (o.in_stock !== undefined ? !!o.in_stock : o.is_selectable !== false);
  const sz = v.options.map(o => temiz(o.label)).filter(Boolean);
  const stok = urunStok ? v.options.filter(o => o.is_selectable !== false && inS(o)).map(o => temiz(o.label)).filter(Boolean) : [];
  return { sz, stok, urunStok, nitelik: v.attribute_key };
}
/* Next.js ürün sayfası (Hotiç, Jeanslab, Columbia): <script id="__NEXT_DATA__"> içindeki props.pageProps.product.
   variants[]: her biri bir beden (specs[].specName "size", specValueName beden adı), quantity o bedenin stok adedi,
   barcode o bedenin barkodu. Stokta = quantity > 0. Ürün sepete eklenemiyorsa (addToBasketDisabled) hiçbir beden stokta sayılmaz.
   Döner: { sz: bütün bedenler, stok: stoktaki bedenler, barkod: [...], renk } ya da ürün verisi yoksa null. */
function nextOku(html) {
  const m = String(html).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) return null;
  let d; try { d = JSON.parse(m[1]); } catch (e) { return null; }
  const p = d && d.props && d.props.pageProps && d.props.pageProps.product;
  if (!p || !Array.isArray(p.variants)) return null;
  const BED = /^(size|beden|numara|ebat)$/i, sz = [], stok = [], barkod = [];
  for (const v of p.variants) {
    const sp = [].concat(v.specs || []).find(s => BED.test(String(s.specName || ""))) || (BED.test(String(v.specName || "")) ? v : null);
    if (v.barcode) barkod.push(String(v.barcode));
    if (!sp) continue;
    const ad = temiz(sp.specValueName); if (!ad) continue;
    if (!sz.includes(ad)) sz.push(ad);
    if (!p.addToBasketDisabled && typeof v.quantity === "number" && v.quantity > 0 && !stok.includes(ad)) stok.push(ad);
  }
  return { sz, stok, barkod, renk: temiz(p.color && (p.color.name || p.color.value || p.color)), ad: temiz(p.productName) };
}
function htmlOku(html) {
  const ld = ldBeden(jsonLd(html));
  const r = { ld: { ozet: ld.ozet, bedenli: ld.bedenli }, gomulu: gomulu(html), kaynak: "", sz: [], stok: [] };
  const nx = nextOku(html);
  if (nx && nx.sz.length) { r.kaynak = "__NEXT_DATA__"; r.sz = nx.sz; r.stok = nx.stok; r.barkod = nx.barkod; }
  else if (ld.bedenli) { r.kaynak = "json-ld"; r.sz = ld.sz; r.stok = ld.stok; }
  return r;
}
// Ölçüm raporu için anahtar sözcüklerin çevresinden kısa kesitler
function kesit(html) {
  const h = String(html).replace(/\s+/g, " "), out = [];
  for (const re of [/beden/gi, /numara/gi, /"size/gi, /variant/gi, /stok/gi, /ld\+json/gi]) {
    let m, k = 0; while ((m = re.exec(h)) && k < 2) { out.push("…" + h.slice(Math.max(0, m.index - 90), m.index + 160) + "…"); k++; re.lastIndex = m.index + 400; }
  }
  return out.join(" ‖ ");
}
module.exports = { htmlOku, akinonOku, nextOku, jsonLd, ldBeden, kesit, stoktaMi };
