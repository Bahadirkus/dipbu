#!/usr/bin/env node
/* Dipbu otomatik ürün yenileme (GitHub Actions'ta çalışır)
   tools/scrape/stores.json içindeki her mağazanın herkese açık ürün listesini tools/collect.js ile okur,
   sonra tools/build-products.js ile data/products.js dosyasını yazar. Okunamayan mağazanın eski ürünlerine dokunulmaz
   (uygulama eski tarihli ürünleri kendiliğinden gizler). Özet tools/scrape/last-run.json dosyasına yazılır.
   Doğrulayıcı (tools/validate.js) hata verirse hiçbir şey yayınlanmaz. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..", "..");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MIN_ROWS = 10;   // bundan az ürün dönerse liste adresi değişmiş sayılır ve mağaza atlanır (mağaza başına üst sınır: toplayıcıda 900, doğrulayıcıda 950)
const realFetch = globalThis.fetch;
// collect.js tarayıcı için yazıldı; burada aynı kod, mağaza adresine göre çözülen fetch ile çalışır
global.window = {}; global.document = { querySelectorAll: () => [] }; global.location = { origin: "" };
global.fetch = (u, o) => realFetch(new URL(u, global.location.origin), { headers: { "User-Agent": UA, Accept: ((o && o.headers && o.headers.Accept) || "application/json"), "Accept-Language": "tr-TR,tr;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(30000) });
require(path.join(ROOT, "tools", "collect.js"));

(async () => {
  const stores = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8"));
  // Tarayıcı gerektiren mağazalar: aynı işte önce tools/scrape/dom.js çalışır ve satırları dom-rows.json'a yazar.
  // Dosya bu çalışmaya ait değilse (eski kalmışsa) kullanılmaz: eski fiyat gösterilmesindense mağaza atlanır.
  let DOM = { stores: {} };
  try {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, "dom-rows.json"), "utf8"));
    const yas = (Date.now() - (d.time || 0)) / 3600000;
    if (yas <= 2) DOM = d; else console.log("dom-rows.json " + yas.toFixed(1) + " saat eski; tarayıcı mağazaları atlanıyor");
  } catch (e) {}
  const raw = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-raw-")), report = { at: new Date().toISOString(), stores: [] };
  for (const cfg of stores) {
    global.location.origin = cfg.origin;
    if (cfg.type === "dom") { const d = DOM.stores[cfg.store] || {}; cfg.rows = d.rows || []; cfg.domDbg = d.dbg || ["dom-rows.json yok"]; }
    let r;
    try { r = JSON.parse(await global.window.__dipbuCollect(cfg)); } catch (e) { r = { error: String(e) }; }
    const ok = !r.error && r.n >= MIN_ROWS && r.rows.filter(x => x.d && !x.err).length >= MIN_ROWS;
    report.stores.push({ store: cfg.store, ok, rows: r.n || 0, eligible: r.total || 0, noDetail: r.noDetail || 0, secs: r.secs, error: r.error, dbg: r.dbg });
    console.log((ok ? "OK   " : "ATLA ") + cfg.store + ": " + (r.error || (r.n + " ürün, " + (r.noDetail || 0) + " detaysız, " + r.secs + " sn")));
    if (ok) fs.writeFileSync(path.join(raw, cfg.store + ".json"), JSON.stringify(r));
  }
  report.okStores = report.stores.filter(s => s.ok).length;
  if (!report.okStores) { console.error("Hiçbir mağaza okunamadı; dosyalar değiştirilmedi."); fs.writeFileSync(path.join(__dirname, "last-run.json"), JSON.stringify(report, null, 1)); process.exit(1); }
  console.log(execFileSync("node", [path.join(ROOT, "tools", "build-products.js"), raw], { encoding: "utf8" }));
  fs.writeFileSync(path.join(__dirname, "last-run.json"), JSON.stringify(report, null, 1));
})();
