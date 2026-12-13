// Mağazaların herkese açık ürün listelerine GitHub sunucularından erişilebiliyor mu? Sonuç tools/scrape/probe.json'a yazılır.
const fs = require("fs"), path = require("path");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const URLS = [
  "https://www.mudo.com.tr/outlet-tum-urunler?format=json&page_size=24",
  "https://www.converse.com.tr/sezon-indirimi/?format=json&page_size=24",
  "https://tr.uspoloassn.com/kasim-festivali/?format=json&page_size=24",
  "https://www.pierrecardin.com.tr/c/yeni-yil-kampanyasi/?format=json&page_size=24",
  "https://www.intersport.com.tr/indirimli-urunler/?format=json&page_size=24",
  "https://www.superstep.com.tr/yil-sonu-indirimi/?format=json&page_size=24",
  "https://gap.com.tr/midseason/?format=json&page_size=24",
  "https://www.kip.com.tr/collections/indirim/products.json?limit=5",
  "https://www.flormar.com.tr/firsat-urunleri/?format=json&page_size=24"
];
(async () => {
  const out = [];
  for (const u of URLS) {
    const t = Date.now();
    try {
      const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "tr-TR,tr;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(25000) });
      const b = await r.text(); let n = null;
      try { const j = JSON.parse(b); n = (j.products || []).length; } catch (e) {}
      out.push({ u, status: r.status, type: r.headers.get("content-type"), len: b.length, products: n, ms: Date.now() - t, head: n === null ? b.slice(0, 140).replace(/\s+/g, " ") : undefined });
    } catch (e) { out.push({ u, error: String(e && e.cause ? e.cause.code || e.cause : e), ms: Date.now() - t }); }
  }
  fs.writeFileSync(path.join(__dirname, "probe.json"), JSON.stringify(out, null, 1));
  console.log(out.map(x => (x.status || x.error) + " " + (x.products === null ? "-" : x.products) + " " + x.u).join("\n"));
})();
