/* Cloudflare'deki site, yayın paketiyle ve canlı siteyle aynı mı? Kullanım: node tools/site/karsilastir.mjs <paket klasörü> <deneme adresi> [canlı adres]
   1) paketteki her dosya adresinden bayt bayt aynı iner  2) adres kuralları (kısa adres, yönlendirme, 404, 405, sorgu) canlıyla aynı
   3) uygulamanın ve tarayıcının baktığı başlıklar aynı. Bir fark bile varsa çıkış kodu 1. */
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto";
const [, , KOK, DENEME, CANLI] = process.argv; let kotu = 0, iyi = 0;
const bak = (ad, ok, not) => { if (ok) iyi++; else { kotu++; if (kotu < 60) console.log("KALDI  " + ad + (not ? "  " + not : "")); } };
const ozet = b => createHash("sha256").update(b).digest("hex");
const cek = async (u, o) => { for (let i = 0; ; i++) try { const r = await fetch(u, { redirect: "manual", ...o }); if (r.status >= 500 && i < 3) throw 0; return r; } catch (e) { if (i > 3) throw e; await new Promise(r => setTimeout(r, 1000 * (i + 1))); } };
const dosyalar = []; (function gez(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith(".") || e.name === "_headers") continue; const p = path.join(d, e.name); e.isDirectory() ? gez(p) : dosyalar.push(p); } })(KOK);
const yolu = p => "/" + path.relative(KOK, p).split(path.sep).map(encodeURIComponent).join("/");
const sira = [...dosyalar]; let bayt = 0;
await Promise.all(Array.from({ length: 24 }, async () => { for (let p; (p = sira.pop());) {
  const r = await cek(DENEME + yolu(p)), b = Buffer.from(await r.arrayBuffer()), a = fs.readFileSync(p); bayt += a.length;
  bak(yolu(p), r.status === 200 && ozet(a) === ozet(b), "durum " + r.status + ", " + a.length + "/" + b.length + " bayt");
  bak(yolu(p) + " başlık", r.headers.get("access-control-allow-origin") === "*" && r.headers.get("cache-control") === "max-age=600", r.headers.get("cache-control"));
} }));
console.log(dosyalar.length + " dosya, " + (bayt / 1e6).toFixed(1) + " MB karşılaştırıldı");
if (CANLI) {
  const html = dosyalar.filter(p => p.endsWith(".html")).map(p => yolu(p).replace(/\.html$/, ""));
  const ornek = html.filter((_, i) => i % Math.ceil(html.length / 40) === 0);
  const adres = ["/", "/index.html", "/index", "/404", "/ara?x=1", "/ara/", "/Ara", "/%61ra", "/indir", "/indir/", "/indir?a=1", "/indir/index", "/indirim/adidas", "/indirim/adidas/", "/indirim/", "/data/", "/urun.html", "/git?u=x", "/yok-boyle", "/yok/boyle.js", "/data/katalog/yok.js?v=1", "/.well-known/assetlinks.json", "/data/yenileme.json?t=1", "/data/products.js?v=1", "/assets/app.js?v=1", "/assets/style.css", "/sw.js", "/manifest.webmanifest", "/sitemap.xml", "/robots.txt", "/assets/logo.svg", "/assets/icon-192.png", "/assets/fonts/outfit-latin.woff2", "/assets/kat/k/mont.webp", ...ornek];
  const tip = r => (r.headers.get("content-type") || "").toLowerCase().replace(/\s/g, "").replace(/^(application|text)\/(x-)?javascript/, "js").replace(/^(application|text)\/xml/, "xml").replace(/;charset=utf-8/, "");
  await Promise.all(adres.map(async y => { const [a, b] = await Promise.all([cek(CANLI + y), cek(DENEME + y)]);
    bak("durum " + y, a.status === b.status, a.status + " / " + b.status); if (a.status !== 301) bak("tür " + y, tip(a) === tip(b), tip(a) + " / " + tip(b));
    const yon = (r, k) => (r.headers.get("location") || "").replace(k, ""); bak("yönlendirme " + y, yon(a, CANLI) === yon(b, DENEME), yon(a, CANLI) + " / " + yon(b, DENEME));
    for (const k of ["cache-control", "access-control-allow-origin"]) bak(k + " " + y, a.headers.get(k) === b.headers.get(k), a.headers.get(k) + " / " + b.headers.get(k)); }));
  const p = await cek(DENEME + "/", { method: "POST" }), h = await cek(DENEME + "/ara", { method: "HEAD" }); bak("POST 405", p.status === 405); bak("HEAD 200", h.status === 200);
  console.log(adres.length + " adres kuralı canlıyla karşılaştırıldı");
}
// Bilinen fark: ana sayfa ve kısa adresler (worker.js) etiketsiz gider; 10 dakika sonra yeniden inerler (~7 KB)
for (const y of ["/index.html", "/data/products.js", "/data/yenileme.json"]) {
  const r = await cek(DENEME + y), e = r.headers.get("etag"); await r.arrayBuffer(); const k = e && await cek(DENEME + y, { headers: { "if-none-match": e } });
  bak("değişmeyen dosya yeniden inmez " + y, k && k.status === 304, "etag " + e + ", " + (k && k.status));
}
console.log(kotu ? kotu + " FARK, " + iyi + " aynı" : "HEPSİ AYNI: " + iyi + " karşılaştırma"); process.exit(kotu ? 1 : 0);
