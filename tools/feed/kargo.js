#!/usr/bin/env node
/* Sepette yazan kargo ücreti ve ücretsiz kargo sınırı mağazanın kendi sayfasında hâlâ yazıyor mu (24 Aralık 2026). Günlük ürün güncellemesinde
   kendiliğinden çalışır, elle adım yok. Hangi mağazanın hangi sayfası: assets/app.js KARGO tablosu (src). Mağaza ücreti değiştirdiyse yeni değer
   okunur. Sonuç data/products.js sonuna window.KARGO_OKU = { mağaza: { fee, free, ust, at } } olarak yazılır; okunamayan mağazanın önceki
   kaydı kalır. Uygulama 14 günden eski kaydı kesin tutar gibi yazmaz ("Kargo ödeme sayfasında").
   Nezaket: dürüst User-Agent, robots.txt, mağaza başına tek sayfa; engel ya da doğrulama sayfasında bırakılır.
     node tools/feed/kargo.js [data/products.js]     AYRINTI=1: sayfadaki kargo cümleleri de yazılır */
"use strict";
const fs = require("fs"), path = require("path"), robots = require("./robots.js"), { execFileSync } = require("child_process");
const KOK = path.join(__dirname, "..", ".."), UA = "DipbuBot/1.0 (+https://dipbu.app)", ISARET = "window.KARGO_OKU = ";
const duz = h => String(h || "").replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;|\u00a0/g, " ").replace(/&amp;/g, "&").replace(/&(#39|apos|rsquo);/g, "'").replace(/&#x([0-9a-f]+);/gi, (m, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (m, x) => String.fromCodePoint(+x)).replace(/&uuml;/g, "ü").replace(/&Uuml;/g, "Ü").replace(/&ouml;/g, "ö").replace(/&Ouml;/g, "Ö").replace(/&ccedil;/g, "ç").replace(/&Ccedil;/g, "Ç")
  .replace(/₺\s*(\d[\d.,]*)/g, "$1 TL").toLocaleLowerCase("tr").replace(/\s+/g, " ");
function tablo() { const a = fs.readFileSync(path.join(KOK, "assets", "app.js"), "utf8"), m = /const KARGO = (\{[\s\S]*?\n  \});/.exec(a); return new Function("return " + m[1])(); }
module.exports = { duz, tablo };
if (require.main === module) (async () => {
  const T = tablo(), getir = async u => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,text/plain", "Accept-Language": "tr" }, signal: AbortSignal.timeout(25000) }); return { st: r.status, b: await r.text() }; } catch (e) { return { st: 0, b: "" }; } };
  await Promise.all(Object.keys(T).map(async s => {
    const u = new URL("https://" + (/^(www|tr)\./.test(T[s].src) ? "" : "www.") + T[s].src), rb = await getir(u.origin + "/robots.txt");
    if (rb.st !== 200 && rb.st !== 404) { console.log(s + ": robots.txt okunamadı (" + rb.st + ")"); return; }
    if (!robots.coz(rb.st === 200 ? rb.b : "").izin(UA, u.pathname + u.search)) { console.log(s + ": robots.txt izin vermiyor"); return; }
    await new Promise(r => setTimeout(r, 1500)); const r = await getir(u.href), t = duz(r.b), l = [];
    for (const m of t.matchAll(/\d[\d.,]*\s*tl/g)) { const p = t.slice(Math.max(0, m.index - 90), m.index + 90); if (/kargo|teslimat|g[öo]nderi/.test(p) && (!l.length || m.index - l[l.length - 1][0] > 60)) l.push([m.index, p]); }
    console.log("== " + s + " " + r.st + " " + t.length + " harf" + (process.env.AYRINTI ? l.slice(0, 16).map(x => "\n   · " + x[1]).join("") + (/her sipari|t[üu]m (al[ıi][şs]veri[şs]|sipari[şs])\S* .{0,40}[üu]cretsiz/.test(t) ? "\n   * " + (/.{60}t[üu]m (?:al[ıi][şs]veri[şs]|sipari[şs])\S* .{0,60}/.exec(t) || [""])[0] : "") : ""));
  }));
})();
