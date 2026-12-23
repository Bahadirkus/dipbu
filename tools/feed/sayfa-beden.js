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
  return { sz, stok, barkod, fiyat: nextFiyat(p), varMi: !p.addToBasketDisabled && p.variants.some(v => v.quantity > 0), renk: temiz(p.color && (p.color.name || p.color.value || p.color)), ad: temiz(p.productName) };
}
/* Aynı veriden fiyat (Columbia): price.newPrice / oldPrice. Sayfa tek ürün için geçerli bir sepet fiyatı yazıyorsa ("Sepette 1.599,92 TL",
   "1 Üründe Sepette 1.799,91 TL"; tarihi geçerli ve sitede gösterilen metin) o alınır: feed'in fiyatı da budur (22 Aralık 2026, 7 ürün).
   "2 Ürün ve Üzerinde …" ve "Üyelerine Ek %5" koşulludur, alınmaz. Döner: [fiyat, liste fiyatı] ya da null. */
function nextFiyat(p, simdi = Date.now()) {
  const f = p && p.price; if (!f || !(f.newPrice > 0) || (f.currencyCode && f.currencyCode !== "TRY")) return null;
  let now = f.newPrice; const gez = x => Array.isArray(x) ? x : x && typeof x === "object" ? [].concat(...Object.values(x).map(gez)) : [];
  for (const x of gez((p.sectionGroupedTexts || {}).ProductDetail)) {
    const m = x && x.showOnWeb && /^(?:1 Üründe )?Sepette (\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?) TL$/.exec(temiz(x.text)); if (!m) continue;
    const a = Date.parse(x.startDate + "+03:00"), b = Date.parse(x.endDate + "+03:00"), v = +m[1].replace(/\./g, "").replace(",", ".");
    if (a <= simdi && simdi <= b && v > 0 && v < now) now = v;
  }
  return [now, Math.max(f.oldPrice || 0, f.newPrice)];
}
// Kaldırılan ürünün adresi mağazanın kategori listesine yönlenir: sayfada liste var, ürün yok
function kategoriSayfasi(h) { const m = String(h).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); try { const p = JSON.parse(m[1]).props.pageProps; return !!p.productList && !p.product; } catch (e) { return false; } }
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
module.exports = { htmlOku, kategoriSayfasi, akinonOku, nextOku, nextFiyat, jsonLd, ldBeden, kesit, stoktaMi };
