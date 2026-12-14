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
    out.push({ n, now, old, u, img, g: cfg.genderFrom === "url" ? u : (cfg.gender || "") });
  }
  return out;
}

async function one(br, cfg) {
  const ctx = await br.newContext({ locale: "tr-TR", viewport: { width: 1360, height: 1800 }, timezoneId: "Europe/Istanbul" });
  const page = await ctx.newPage();
  const rows = [], seen = new Set(), dbg = [];
  for (const L of [].concat(cfg.list)) {
    try {
      await page.goto(cfg.origin + L, { waitUntil: "domcontentloaded", timeout: 60000 });
      if (cfg.cookie) { try { await page.click(cfg.cookie, { timeout: 6000 }); } catch (e) {} }
      await page.waitForSelector(cfg.card, { timeout: 45000 });
      let n = 0, sabit = 0;
      for (let k = 0; k < (cfg.rounds || 40); k++) {
        const c = await page.locator(cfg.card).count();
        if (c >= (cfg.max || 600)) break;
        if (c === n) { if (++sabit >= 3) break; } else { sabit = 0; n = c; }
        if (cfg.more) { try { await page.click(cfg.more, { timeout: 2500 }); await sleep(1800); continue; } catch (e) {} }
        await page.mouse.wheel(0, 4200);
        await sleep(1500);
      }
      const got = await page.evaluate(readCards, cfg);
      for (const r of got) { if (seen.has(r.u)) continue; seen.add(r.u); rows.push(r); }
      dbg.push(L + ": " + got.length + " kart okundu");
    } catch (e) {
      dbg.push(L + ": " + String(e.message || e).slice(0, 120));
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
