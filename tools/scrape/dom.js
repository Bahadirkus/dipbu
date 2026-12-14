/* Tarayıcı gerektiren mağazalar (Vakko, Swarovski gibi): ürün listesi sunucudan boş HTML olarak gelir,
   fiyatlar sayfa açılınca tarayıcıda oluşur. Bu betik mağazanın KENDİ liste sayfasını gerçek bir
   tarayıcıda açar, "daha fazla" düğmesine basıp kaydırarak ürünleri yükler ve kartlardan
   ad / eski fiyat / yeni fiyat / görsel / bağlantı okur. Hiçbir şey tahmin edilmez; okunamayan ürün alınmaz.
   Çıktı: tools/scrape/dom-rows.json  (run.js bunu okur, eski kalırsa kullanmaz) */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const SJ = path.join(__dirname, "stores.json");
const OUT = path.join(__dirname, "dom-rows.json");
const STORES = JSON.parse(fs.readFileSync(SJ, "utf8")).filter(s => s.type === "dom");
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Sayfadaki kartlardan ham satırları okur (tarayıcı içinde çalışır)
function readCards(cfg) {
  const money = s => {
    const m = String(s || "").replace(/ /g, " ").match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/);
    return m ? +(m[1].replace(/\./g, "") + (m[2] ? "." + m[2] : "")) : 0;
  };
  const txt = (c, s) => { const e = s && c.querySelector(s); return e ? String(e.innerText || "").replace(/\s+/g, " ").trim() : ""; };
  const out = [];
  for (const c of document.querySelectorAll(cfg.card)) {
    const a = c.querySelector(cfg.link), i = c.querySelector("img");
    if (!a || !i) continue;
    let u = a.getAttribute("href") || "";
    try { u = new URL(u, location.origin).pathname + (new URL(u, location.origin).search || ""); } catch (e) {}
    const img = i.getAttribute("src") || i.getAttribute("data-src") || String(i.getAttribute("srcset") || "").split(" ")[0] || "";
    const n = txt(c, cfg.name) || String(i.getAttribute("alt") || "").trim();
    const old = money(txt(c, cfg.old)), now = money(txt(c, cfg.now));
    if (!u || !n || !img || !(now > 0 && old > now)) continue;
    out.push({ n, now, old, u, img, g: cfg.gender || (cfg.genderFrom === "url" ? u : "") });
  }
  return out;
}

async function one(br, cfg) {
  const ctx = await br.newContext({ locale: "tr-TR", viewport: { width: 1360, height: 1800 }, timezoneId: "Europe/Istanbul" });
  const page = await ctx.newPage();
  const rows = [], seen = new Set(), dbg = [];
  for (const L0 of [].concat(cfg.list)) {
    const L = typeof L0 === "string" ? { u: L0 } : L0;              // liste: adres, varsa o listenin cinsiyeti
    const lcfg = Object.assign({}, cfg, { gender: L.gender || cfg.gender || "" });
    try {
      await page.goto(cfg.origin + L.u, { waitUntil: "domcontentloaded", timeout: 90000 });
      if (cfg.cookie) { try { await page.click(cfg.cookie, { timeout: 6000 }); } catch (e) {} }
      // Bazı mağazalar ürünleri ancak sayfa kaydırılınca çizer: beklemeden önce biraz kaydır
      for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 1500); await sleep(1200); }
      await page.waitForSelector(cfg.card, { timeout: 60000 });
      let n = 0, sabit = 0;
      for (let k = 0; k < (cfg.rounds || 40); k++) {
        const c = await page.locator(cfg.card).count();
        if (c >= (cfg.max || 600)) break;
        if (c === n) { if (++sabit >= 5) break; } else { sabit = 0; n = c; }
        await page.mouse.wheel(0, 6000);
        await sleep(900);
        // "Daha fazla ürün gör" düğmesi varsa görünür olunca tıkla
        if (cfg.more) {
          try { const b = page.locator(cfg.more).first(); if (await b.count()) { await b.scrollIntoViewIfNeeded({ timeout: 3000 }); await b.click({ timeout: 4000 }); await sleep(2200); continue; } } catch (e) {}
        }
        await sleep(900);
      }
      const got = await page.evaluate(readCards, lcfg);
      for (const r of got) { if (seen.has(r.u)) continue; seen.add(r.u); rows.push(r); }
      dbg.push(L.u + ": " + got.length + " kart okundu");
    } catch (e) {
      let ek = "";
      try {
        ek = await page.evaluate(() => " | " + location.pathname + " · " + document.title.slice(0, 40) +
          " · metin " + (document.body ? document.body.innerText.length : 0) +
          " · kart benzeri " + document.querySelectorAll("[class*=product-tile],[class*=product-item]").length);
      } catch (e2) {}
      dbg.push(L.u + ": " + String(e.message || e).split("\n")[0].slice(0, 110) + ek);
    }
  }
  await ctx.close();
  return { rows, dbg };
}

(async () => {
  const br = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, args: ["--no-sandbox"] });
  const res = { time: Date.now(), stores: {} };
  for (const cfg of STORES) {
    const t0 = Date.now();
    let r = { rows: [], dbg: ["başlatılamadı"] };
    try { r = await one(br, cfg); } catch (e) { r.dbg = [String(e.message || e).slice(0, 140)]; }
    res.stores[cfg.store] = { rows: r.rows, dbg: r.dbg, secs: Math.round((Date.now() - t0) / 1000) };
    console.log(cfg.store, r.rows.length, "satır", r.dbg.join(" | "));
  }
  await br.close();
  fs.writeFileSync(OUT, JSON.stringify(res));
  console.log("yazıldı:", OUT, Object.keys(res.stores).join(","));
})().catch(e => { console.error("dom.js:", e); process.exit(1); });
