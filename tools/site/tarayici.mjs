/* Deneme adresini gerçek tarayıcıda dener. "once": eski veriyle açılış, service worker kurulur. "sonra": aynı tarayıcı profili yeni veriyi alır,
   internetsiz açılır, uygulama gibi başka kökenden dosyalar okunur. PW: playwright'ın kurulu olduğu klasör. */
import { createRequire } from "node:module"; import http from "node:http";
const { chromium } = createRequire(process.env.PW + "/x.js")("playwright"), [, , KIP, SITE, PROFIL] = process.argv;
let kotu = 0; const bak = (ad, ok, not) => { console.log((ok ? "OK     " : "KALDI  ") + ad + (not !== undefined ? "  " + not : "")); if (!ok) kotu++; };
const c = await chromium.launchPersistentContext(PROFIL, { viewport: { width: 390, height: 844 } }), p = await c.newPage(), hata = [];
p.on("pageerror", e => hata.push(String(e))); p.on("response", r => { if (r.url().startsWith(SITE) && r.status() >= 400) hata.push(r.status() + " " + r.url()); });
const veri = () => p.evaluate(async () => (await (await fetch("/data/yenileme.json?t=" + Date.now(), { cache: "no-store" })).json()).at);
await p.goto(SITE + "/", { waitUntil: "load" }); await p.waitForFunction(() => window.DEALS && document.querySelectorAll("#app a").length > 10, null, { timeout: 60000 });
if (SITE.startsWith("http:")) await p.evaluate(() => navigator.serviceWorker.register("/sw.js").then(() => 1));   // site yalnız https adreste kendisi kurar (açılıştan 6 sn sonra)
await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
if (KIP === "once") {
  await p.waitForFunction(async () => (await caches.keys()).length && (await (await caches.open((await caches.keys())[0])).keys()).length >= 13, null, { timeout: 60000 });
  bak("service worker kuruldu", true, await p.evaluate(async () => (await caches.keys()).join())); bak("eski veri göründü", /^2026-01-01/.test(await veri()), await veri());
} else {
  bak("aynı tarayıcı yeni veriyi aldı", !/^2026-01-01/.test(await veri()), await veri());
  const urun = await p.evaluate(async () => (await (await fetch("/data/products.js?v=" + Date.now(), { cache: "no-store" })).text()).includes("/* eski ")); bak("ürün listesi yeni", !urun);
  for (const y of ["/ara", "/kategoriler", "/magazalar", "/marka/koton", "/indirim/adidas", "/profil", "/sepet", "/gizlilik", "/ai", "/indir/"]) {
    await p.goto(SITE + y, { waitUntil: "load" }); await p.waitForTimeout(700); const n = await p.evaluate(() => document.body.innerText.trim().length), t = await p.title(); bak("sayfa " + y, n > 200 && !/bulunamadı/.test(t), t); }
  const r = await p.goto(SITE + "/olmayan-sayfa"); bak("olmayan sayfa 404", r.status() === 404);
  hata.splice(hata.findIndex(x => x.includes("/olmayan-sayfa")), 1);
  await p.goto(SITE + "/", { waitUntil: "load" }); await p.waitForTimeout(3000); await c.setOffline(true);
  await p.goto(SITE + "/", { waitUntil: "load" }); await p.waitForTimeout(3000); bak("internetsiz açılıyor", await p.evaluate(() => document.querySelectorAll("#app a").length > 10)); await c.setOffline(false);
  const s = http.createServer((q, a) => { a.setHeader("content-type", "text/html"); a.end("<title>x</title>"); }).listen(8123); await p.goto("http://localhost:8123/");
  const u = await p.evaluate(async k => { const o = {}; for (const y of ["data/yenileme.json", "data/campaigns.js", "data/katalog/index.js", "data/gunun-kombini.js", "assets/sepet-surucu.js"]) try { o[y] = (await fetch(k + "/" + y)).status; } catch (e) { o[y] = String(e); }
    o.betik = await new Promise(b => { const e = document.createElement("script"); e.src = k + "/data/products.js"; e.onload = () => b(200); e.onerror = () => b("yüklenmedi"); document.head.append(e); }); return o; }, SITE);
  for (const k in u) bak("uygulama gibi başka kökenden: " + k, u[k] === 200, u[k]); s.close();
}
bak("sayfada hata yok", !hata.length, hata.slice(0, 5).join(" | ") || undefined); await c.close(); process.exit(kotu ? 1 : 0);
