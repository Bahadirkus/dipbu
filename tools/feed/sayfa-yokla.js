#!/usr/bin/env node
/* Ölçüm 2a ek yoklama (tek seferlik): hata ayrıntısı ve Next.js mağazalarında beden verisinin yeri. */
"use strict";
const UA = "DipbuBot/1.0 (+https://dipbu.app)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getir(u) {
  const t0 = Date.now();
  try { const r = await fetch(u, { headers: { "User-Agent": UA, "Accept": "text/html,*/*", "Accept-Language": "tr-TR,tr;q=0.9" }, signal: AbortSignal.timeout(30000) });
    const b = await r.text(); return { st: r.status, b, ms: Date.now() - t0, h: [...r.headers.entries()].filter(([k]) => /server|cf-|x-cache|via|content-type|location/.test(k)).map(x => x.join("=")).join(" ") };
  } catch (e) { return { st: 0, err: String(e.message || e) + (e.cause ? " · " + (e.cause.code || "") + " " + String(e.cause.message || e.cause).slice(0, 120) : ""), b: "", ms: Date.now() - t0 }; }
}
function yol(o, hedef, p = "", out = [], d = 0) {
  if (!o || typeof o !== "object" || d > 12 || out.length > 12) return out;
  for (const k of Object.keys(o)) { const q = p + "." + k; if (hedef.test(k)) out.push(q); yol(o[k], hedef, q, out, d + 1); }
  return out;
}
const al = (o, p) => p.split(".").filter(Boolean).reduce((a, k) => a && a[k], o);
(async () => {
  for (const u of ["https://www.ayakkabidunyasi.com.tr/robots.txt", "https://www.ayakkabidunyasi.com.tr/", "https://www.fitmoda.com/robots.txt", "https://www.fitmoda.com/urun/puma-essentials-padded-vest-yelek-siyah-26505", "https://www.sporthink.com.tr/robots.txt"]) {
    const r = await getir(u); await sleep(1500);
    console.log("YOKLA " + u + " → " + (r.st || "HATA " + r.err) + " · " + r.ms + "ms · " + (r.h || "") + " · gövde: " + r.b.replace(/\s+/g, " ").slice(0, 300));
  }
  for (const u of ["https://www.hotic.com.tr/siyah-kadin-siyah-tokali-topuklu-bot-01boh295350a100-p-2280", "https://www.jeanslab.com/bej-kadin-terlik-p-381915", "https://www.columbia.com.tr/gri-ramble-erkek-terlik-p-55664"]) {
    const r = await getir(u); await sleep(1500);
    const m = r.b.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    console.log("\nNEXT " + u + " → " + r.st + " · __NEXT_DATA__ " + (m ? m[1].length + " karakter" : "yok"));
    if (!m) continue;
    let d; try { d = JSON.parse(m[1]); } catch (e) { console.log("çözülemedi"); continue; }
    const yollar = yol(d, /^(variants|in_stock|stock|options|attribute_key)$/);
    console.log("yollar: " + yollar.join(" · "));
    const v = yollar.find(p => /variants$/.test(p));
    if (v) console.log("variants: " + JSON.stringify(al(d, v)).slice(0, 2500));
    const pr = yollar.find(p => /\.product\.?/.test(p)) || "";
    const ust = v ? v.replace(/\.variants$/, "") : "";
    if (ust) { const o = al(d, ust); console.log("üst anahtarlar (" + ust + "): " + Object.keys(o || {}).join(",")); if (o && o.product) console.log("product: in_stock=" + o.product.in_stock + " stock=" + o.product.stock + " anahtarlar " + Object.keys(o.product).slice(0, 40).join(",")); }
  }
})();
