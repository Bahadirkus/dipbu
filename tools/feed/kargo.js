#!/usr/bin/env node
/* Sepette yazan kargo ücreti ve ücretsiz kargo sınırı mağazanın kendi sayfasında hâlâ yazıyor mu (24 Aralık 2026). Günlük ürün güncellemesinde
   kendiliğinden çalışır, elle adım yok. Hangi mağazanın hangi sayfası: assets/app.js KARGO tablosu (src). Mağaza ücreti değiştirdiyse yeni değer
   okunur. Sonuç data/products.js sonuna window.KARGO_OKU = { mağaza: { fee, free, all, at } } olarak yazılır; okunamayan mağazanın önceki
   kaydı kalır. Uygulama 14 günden eski kaydı kesin tutar gibi yazmaz ("Kargo ödeme sayfasında").
   Nezaket: dürüst User-Agent, robots.txt, mağaza başına tek sayfa; engel ya da doğrulama sayfasında bırakılır.
     node tools/feed/kargo.js [data/products.js]     (yazılacak dosya) */
"use strict";
const fs = require("fs"), path = require("path"), robots = require("./robots.js"), { execFileSync } = require("child_process");
const KOK = path.join(__dirname, "..", ".."), UA = "DipbuBot/1.0 (+https://dipbu.app)";
const duz = h => String(h || "").replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;|\u00a0/g, " ").replace(/&amp;/g, "&").replace(/&(#39|apos|rsquo);/g, "'").replace(/&#x([0-9a-f]+);/gi, (m, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (m, x) => String.fromCodePoint(+x)).replace(/&uuml;/g, "ü").replace(/&Uuml;/g, "Ü").replace(/&ouml;/g, "ö").replace(/&Ouml;/g, "Ö").replace(/&ccedil;/g, "ç").replace(/&Ccedil;/g, "Ç")
  .replace(/₺\s*(\d[\d.,]*)/g, "$1 TL").toLocaleLowerCase("tr").replace(/\s+/g, " ");
const N = "(\\d[\\d.,]*)\\s*tl", UZ = "(?:ve )?üzeri", rx = (...p) => p.map(x => new RegExp(x));
// Mağazanın kendi cümlesi: ücret, ücretsiz sınır ya da "her siparişte ücretsiz". Cümle değiştiyse değer okunmamış sayılır, tahmin edilmez.
// Sporthink ve Ayakkabı Dünyası botları engelliyor (403): kuralları yok, elle okunan kayıtları süresi dolunca kesin yazılmaz
const KURAL = {
  ms: { fee: rx("standart gönderi \\| " + N), free: rx("standart gönderi \\| .{0,200}?\\*" + N + " " + UZ + " siparişlerde ücretsiz") },
  gap: { fee: rx("standart teslimat \\| " + N), free: rx("standart teslimat \\| .{0,200}? " + N + " " + UZ + " siparişlerde ücretsiz") },
  koton: { fee: rx("her yerine kargo ücreti " + N), free: rx("özel " + N + " " + UZ + " siparişlerinizde kargo ücretsiz") },
  dagi: { fee: rx("kargo ücreti " + N + " olup"), free: rx(" olup " + N + " " + UZ + " siparişlerinizde kargo ücretsiz") },
  hatemoglu: { free: rx(N + " " + UZ + " tüm alışverişlerde ücretsiz kargo") },
  saatsaat: { free: rx(N + " " + UZ + " tüm alışverişlerinizde kargo ücreti") },
  puma: { all: rx("tüm siparişlerde kargo ücretsizdir") }, columbia: { all: rx("tüm siparişlerinizde kargo ücretsizdir") }, hotic: { all: rx("tüm siparişlerinizde kargo ücretsizdir") }
};
const sayi = v => { v = String(v).replace(/[.,]$/, ""); const m = /^(.*)[.,](\d\d)$/.exec(v); return m ? +(m[1].replace(/[.,]/g, "") + "." + m[2]) : +v.replace(/[.,]/g, ""); };
// Sayfa metninden değerler; bir alan okunamıyor ya da makul değilse null (yarım bilgi yazılmaz)
function oku(s, html) {
  const k = KURAL[s], t = duz(html), o = {}; if (!k) return null;
  for (const a of Object.keys(k)) { let m = null; for (const r of k[a]) if ((m = r.exec(t))) break; if (!m) return null; o[a] = a === "all" ? 1 : sayi(m[1]); }
  if (o.fee !== undefined && !(o.fee >= 10 && o.fee <= 500) || o.free !== undefined && !(o.free >= 100 && o.free <= 50000)) return null;
  return o;
}
function tablo() { const a = fs.readFileSync(path.join(KOK, "assets", "app.js"), "utf8"), m = /const KARGO = (\{[\s\S]*?\n  \});/.exec(a); return new Function("return " + m[1])(); }
const eski = metin => { const m = /\nwindow\.KARGO_OKU = (\{[^\n]*\});\n/.exec("\n" + metin); try { return m ? JSON.parse(m[1]) : {}; } catch (e) { return {}; } };
module.exports = { duz, tablo, oku, KURAL, eski };
if (require.main === module) (async () => {
  const F = process.argv[2] || path.join(KOK, "data", "products.js"), ham = fs.readFileSync(F, "utf8"), T = tablo(), bugun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  // Ürün güncellemesi dosyayı baştan yazar: önceki kayıt yayındaki sürümden alınır
  let D = eski(ham); if (!Object.keys(D).length) try { D = eski(execFileSync("git", ["show", "HEAD:data/products.js"], { cwd: KOK, maxBuffer: 1 << 28 }).toString()); } catch (e) { /* ilk çalışma */ }
  const getir = async u => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,text/plain", "Accept-Language": "tr" }, signal: AbortSignal.timeout(25000) }); return { st: r.status, b: await r.text() }; } catch (e) { return { st: 0, b: "" }; } };
  await Promise.all(Object.keys(KURAL).filter(s => T[s]).map(async s => {
    const u = new URL("https://" + (/^(www|tr)\./.test(T[s].src) ? "" : "www.") + T[s].src), rb = await getir(u.origin + "/robots.txt");
    if (rb.st !== 200 && rb.st !== 404) { console.log(s + ": robots.txt okunamadı (" + rb.st + "), önceki kayıt kalır"); return; }
    const kural = robots.coz(rb.st === 200 ? rb.b : ""); if (!kural.izin(UA, u.pathname + u.search)) { console.log(s + ": robots.txt izin vermiyor"); return; }
    await new Promise(r => setTimeout(r, Math.max(1500, kural.gecikme() * 1000))); const r = await getir(u.href);
    if (r.st !== 200 || /cf-chl|just a moment|captcha-delivery|px-captcha/i.test(r.b.slice(0, 6000))) { console.log(s + ": sayfa okunamadı (" + r.st + "), önceki kayıt kalır"); return; }
    const o = oku(s, r.b); D[s] = Object.assign(o || { yok: 1 }, { at: bugun });      // sayfa açıldı ama cümle yok: ücret değişmiş olabilir, kesin yazılmaz
    console.log(s + ": " + (o ? JSON.stringify(o) + (Object.keys(o).every(a => a === "at" || o[a] === T[s][a]) ? "" : " · DEĞİŞTİ, eskisi " + JSON.stringify(T[s])) : "kargo cümlesi bulunamadı, kesin tutar yazılmayacak"));
  }));
  fs.writeFileSync(F, ham.replace(/\n\/\/ Mağazaların kargo ücreti[^\n]*\nwindow\.KARGO_OKU = [^\n]*\n/g, "\n").replace(/\n*$/, "\n") + (Object.keys(D).length ? "// Mağazaların kargo ücreti (tools/feed/kargo.js): mağazanın kendi sayfasından, at okunduğu gün\n" + "window.KARGO_OKU = " + JSON.stringify(D) + ";\n" : ""));
})();
