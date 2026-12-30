#!/usr/bin/env node
/* Son okunan feed dosyalarının kopyası. Sayfa okumasından ("Sepette", beden-oku.js HIZLI=1) sonra ürün listesi yeniden kurulurken feed'e yeni istek
   atılmaz (feed başına günde 15 sınırı); aynı dosyalar kopyadan okunur. Kopya GitHub Actions önbelleğinde durur, depoya ve siteye girmez.
     Dosyası o an okunamayan mağaza (ağ hatası, HTTP 5xx) da son kopyasından okunur; ürünleri kaybolmaz. Kopya 36 saatten eskiyse bayat.js gizler.
     FEED_YAZ=<klasör>  her feed okunurken kopyası yazılır · FEED_OKU=<klasör>  feed'ler ağdan değil kopyadan okunur
     node tools/feed/sakli.js <klasör>   kopya, sitedeki son okumanın (last-run.json) kopyası mı: çıkış kodu 0 / 1
   Eski kopya eski fiyat demektir: tek bir mağazanın kimliği (ETag) bile tutmuyorsa kopya kullanılmaz. */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), { Readable } = require("stream"), { once } = require("events");
const ad = url => path.basename(new URL(url).pathname, ".xml").replace(/[^a-z0-9-]/gi, "");
const kimlik = t => (t && (t.etag || t.lm)) || "", oku = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };
/* kopyadan: bu mağaza ağdan okunamadı, son kopyası kullanılır. bilgi.okundu: kopyanın feed'den okunduğu an (listede "son okuma" budur, şimdi değil) */
async function getir(url, agdan, kopyadan, bilgi) {
  const D = process.env.FEED_OKU || (kopyadan && process.env.FEED_YAZ); if (!D) return agdan();
  const f = path.join(D, ad(url)), t = oku(f + ".json"); if (!t) throw new Error("kopyası yok");
  if (bilgi) bilgi.okundu = t.okundu || "";
  return { ok: true, status: 200, headers: new Headers({ "last-modified": t.lm, etag: t.etag, age: t.age }), body: Readable.toWeb(fs.createReadStream(f + ".gz").pipe(zlib.createGunzip())) };
}
/* Önceki kopyanın yerine ancak okuma eksiksiz bitince geçilir: yarım kalan okuma son sağlam kopyayı bozmaz */
function yazar(url, tazelik, kopyadan, zorla) {   // zorla: "sakli" çalışmasında yeni indirilen dosya
  const D = zorla ? process.env.FEED_OKU || process.env.FEED_YAZ : process.env.FEED_YAZ; if (!D || (process.env.FEED_OKU && !zorla) || kopyadan) return { ekle: async () => {}, bitir: async () => {} };
  fs.mkdirSync(D, { recursive: true }); const f = path.join(D, ad(url)), okundu = new Date().toISOString();
  const z = zlib.createGzip({ level: 4 }), o = fs.createWriteStream(f + ".yeni"); z.pipe(o);
  return { ekle: async b => { if (!z.write(b)) await once(z, "drain"); }, bitir: async () => { z.end(); await once(o, "finish"); fs.renameSync(f + ".yeni", f + ".gz"); fs.writeFileSync(f + ".json", JSON.stringify(Object.assign({ okundu }, tazelik))); } };
}
function uyumlu(D, son, stores) {
  const slug = Object.fromEntries(stores.map(s => [s.store, s.slug])), L = ((son || {}).stores || []).filter(s => !s.error && s.items > 0);
  return L.length > 0 && L.every(s => { const k = kimlik(oku(path.join(D, (slug[s.store] || s.store) + ".json"))); return k && k === kimlik(s); });
}
/* Tradedoubler mağazası (tradedoubler.js): elimizdeki kopya feed'in şu anki sürümüyse o okunur, değilse yenisi indirilir. "sakli" çalışmasında indirilen yeni
   dosyanın kopyası da yazılır (GITHUB_OUTPUT kopya_yeni=1 → feed.yml kopyayı saklar); feed'e o an sorulamazsa eldeki kopya kullanılır. */
async function getirTd(cfg, url, kopyadan, bilgi) {
  const D = process.env.FEED_OKU || process.env.FEED_YAZ, eski = b => getir(url, () => { throw new Error("kopyası yok"); }, true, b), OKU = !!process.env.FEED_OKU; if (kopyadan) return { r: await eski(bilgi), yeni: false };
  const meta = D ? oku(path.join(D, ad(url)) + ".json") : null;
  try { const x = await require("./tradedoubler.js").getir(cfg, meta && { meta, oku: () => eski() }); if (x.yeni && OKU && process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "kopya_yeni=1\n"); return x; }
  catch (e) { if (OKU && meta) { console.log("     " + cfg.store + ": " + e.message + ", son kopya kullanılıyor"); return { r: await eski(bilgi), yeni: false }; } throw e; }
}
module.exports = { getir, getirTd, yazar, uyumlu };
if (require.main === module) {
  const ok = uyumlu(process.argv[2], oku(path.join(__dirname, "last-run.json")), oku(path.join(__dirname, "stores.json")) || []);
  console.log(ok ? "kopya son okumayla aynı" : "kopya yok ya da son okumanın değil"); process.exit(ok ? 0 : 1);
}
