/* Tradedoubler okuyucusu (tradedoubler.js, sakli.js getirTd): satır çevirisi, renk adresi, fiyat denetimi, kopya ve sürüm kuralı. Ağ yok. */
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
require("./sahte-feed.js"); const TD = require("./tradedoubler.js"), S = require("./sakli.js"), cfg = { store: "pullbear", ag: "td", feed: 44712 }, URL_ = "https://feed.x.com/pull-and-bear.xml";
const oku = async r => { let t = ""; const d = new TextDecoder(); for await (const b of r.body) t += d.decode(b, { stream: true }); return t; };
const istek = []; { const L = console.log; console.log = (...a) => { if (/^TD İSTEĞİ/.test(a[0])) istek.push(a[0].slice(10)); else L(...a); }; }
(async () => {
  assert.equal(TD.urunAdres("https://www.pullandbear.com/tr/kısa-polo-l03540525?pelement=748862768&cS=711"), "https://www.pullandbear.com/tr/k%C4%B1sa-polo-l03540525?cS=711");
  assert.equal(TD.urunAdres("javascript:alert(1)"), ""); assert.equal(TD.satir({ name: "x" }), "");
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "td-")); process.env.FEED_YAZ = D; process.env.TD_SURUM = String(Date.UTC(2026, 11, 28, 23));
  const al = async () => { istek.length = 0; const x = await S.getirTd(cfg, URL_, false, {}); const t = await oku(x.r), k = S.yazar(URL_, { etag: (x.r.headers.get("etag") || "").slice(0, 24), lm: x.r.headers.get("last-modified") }, !x.yeni, x.yeni); await k.ekle(Buffer.from(t)); await k.bitir(); return { t, yeni: x.yeni, n: istek.length, h: x.r.headers }; };
  const a = await al(), I = a.t.split("</item>").filter(x => x.trim());
  assert.equal(I.length, 4, "fiyatı tutarsız ve TL olmayan satır alınmaz");
  assert.ok(/<g:price>1590\.00 TRY<\/g:price><g:sale_price>850\.00 TRY/.test(I[0]) && /<g:price>1290\.00 TRY<\/g:price><g:sale_price>1290\.00 TRY/.test(I[1]), "eski fiyat ve satış fiyatı");
  assert.ok(/<g:link>https:\/\/pdt\.tradedoubler\.com\/click\?a\(3513599\)p\(328076\)product\([^<]*\)<\/g:link>/.test(I[0]), "ortaklık bağlantısı değişmez");
  assert.ok(/\/2\.jpg<.*\/10\.jpg</.test(I[0]), "ek fotoğraflar sırayla"); assert.ok(/-M\.jpg\?ts=1&amp;w=750<\/g:image_link>/.test(I[0]), "küçük boy fotoğraf"); assert.ok(/Pull&amp;Bear/.test(I[0]) && /Kadın &gt; Giyim &gt; Tişört/.test(I[0]));
  assert.ok(a.yeni && a.n === 2 && a.h.get("last-modified") === "Mon, 28 Dec 2026 23:00:00 GMT");
  const b = await al(); assert.ok(!b.yeni && b.n === 1 && b.t === a.t, "aynı sürüm yeniden indirilmez, kopyası okunur");
  process.env.TD_SURUM = String(Date.UTC(2026, 11, 29, 23)); process.env.FEED_OKU = D; const c = await al(); assert.ok(c.yeni && c.n === 2, "sayfa okumasından sonraki kurulumda yeni sürüm indirilir"); assert.ok(!(await al()).yeni, "ve kopyası yazılır");
  process.env.TD_KAPALI = "1"; assert.ok(!(await al()).yeni, "o çalışmada ağ yoksa son kopya"); delete process.env.FEED_OKU;
  await assert.rejects(al(), e => !/token|deneme/i.test(e.message), "hata metni anahtarı taşımaz"); delete process.env.TD_KAPALI;
  const B = require("./bayat.js").bayatlar, H = n => new Date(Date.now() - n * 3600e3).toUTCString(), o = (st, n, ag) => ({ cfg: { store: st, ag }, r: { items: 5 }, tz: { lm: H(n) } });
  assert.deepEqual(B([o("a", 34), o("b", 2), o("c", 2), o("pullbear", 34, "td")], Date.now()).gizle, ["pullbear"], "bir günlük dosyası gelmeyen mağaza gizlenir, öbürleri 36 saat"); assert.deepEqual(B([o("b", 2), o("pullbear", 25, "td")], Date.now()).gizle, []);
  { const w = {}; new Function("window", fs.readFileSync(path.join(__dirname, "../../data/campaigns.js"), "utf8"))(w); const h = Object.values(w.BRANDS).flatMap(b => [b.url, b.aff, b.sale]).filter(Boolean).map(u => new URL(u).hostname.replace(/^www\./, ""));
    assert.ok(h.some(d => "pdt.tradedoubler.com".endsWith("." + d)), "eski uygulamalar da ürün bağlantısını açar"); assert.ok(w.BRANDS.pullbear.yeni && w.BRANDS.pullbear.aff && !w.BRANDS.stradivarius); }
  cfg.feed = 1; await assert.rejects(al(), /bağlı değil/);
  console.log("Tradedoubler okuyucusu: hepsi geçti");
})().catch(e => { console.error("KALDI: " + (e.stack || e)); process.exit(1); });
