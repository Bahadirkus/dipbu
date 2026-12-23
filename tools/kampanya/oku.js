#!/usr/bin/env node
/* Mağaza kampanyalarını mağazanın kendi sayfasından okur (22 Aralık 2026). Ürün güncellemesinde (feed.yml, günde iki kez) çalışır; elle adım yok.
   Neden bu mağazalar: 22 Aralık'ta 15 mağaza denendi. Koşulu ve bitiş tarihini açıkça yazanlar: Koton ve M&S (ürünün sepet teklifi), Koton,
   Saat&Saat ve Hatemoğlu (kampanya sayfası), Hotiç (ana sayfa). Puma ve Slazenger koşul yazıyor ama tarih yazmıyor; GAP, Sportive, Taç, Linens,
   Columbia, Kütahya, Jeanslab, Dagi okunabilir bir bitiş yazmıyor: bunların kampanyası gösterilmez. GAP, Sportive ve Madame Coco'nun sepet teklifi
   her gün yine okunur; bir gün bitiş tarihi yazarlarsa kampanyaları kendiliğinden görünür.
   Nezaket: dürüst User-Agent, robots.txt, istekler arası en az 1,5 sn, mağaza başına en çok 10 sayfa; 403/429/503 ya da doğrulama sayfasında o mağaza hemen bırakılır.
   Sonuç data/kampanya.json: kaynak başına { t: okuma anı, l: kampanyalar }. Okunamayan kaynağın eski kaydına dokunulmaz (yaz.js 36 saatten
   eskisini göstermez); okunup kampanya çıkmayan kaynağınki boşalır.
     TEKLIF_FILE=/tmp/teklif.json node tools/kampanya/oku.js   (TEKLIF_FILE: tools/feed/sepet-teklif.js'nin okuduğu sepet teklifleri) */
"use strict";
const fs = require("fs"), path = require("path"), robots = require("../feed/robots.js"), K = require("./coz.js"), { basamak } = require("../feed/sepet-teklif.js");
const KOK = path.join(__dirname, "..", ".."), F = process.env.KAMPANYA_FILE || path.join(KOK, "data", "kampanya.json"), UA = "DipbuBot/1.0 (+https://dipbu.app)", ARA = +process.env.ARA_MS || 1500, EN_COK = 10;
const SAYFA = { koton: "https://www.koton.com/kampanyalarimiz", saatsaat: "https://www.saatvesaat.com.tr/kampanyalar-bilgilendirme", hotic: "https://www.hotic.com.tr/", hatemoglu: "https://www.hatemoglu.com/kampanyalar" };
const uyku = ms => new Promise(r => setTimeout(r, ms));
const getir = async u => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,text/plain", "Accept-Language": "tr" }, signal: AbortSignal.timeout(25000) }); return { st: r.status, b: await r.text() }; } catch (e) { return { st: 0, b: "" }; } };
const engel = r => [401, 403, 429, 503].includes(r.st) || /cf-chl|just a moment|captcha-delivery|px-captcha/i.test(r.b.slice(0, 6000));
async function sayfaOku(s, bugun) {
  const u = SAYFA[s], rb = await getir(new URL(u).origin + "/robots.txt"); if ((rb.st !== 200 && rb.st !== 404) || engel(rb)) return { hata: "robots.txt okunamadı (" + rb.st + ")" };
  const kural = robots.coz(rb.st === 200 ? rb.b : ""), ara = Math.max(ARA, kural.gecikme() * 1000), izin = a => { const q = new URL(a); return kural.izin(UA, q.pathname + q.search); };
  if (!izin(u)) return { hata: "robots.txt izin vermiyor" };
  await uyku(ara); const r = await getir(u); if (r.st !== 200 || engel(r)) return { hata: "sayfa okunamadı (" + r.st + ")" };
  if (s !== "hatemoglu") return { l: K.tekil(K.OKU[s](r.b, u, bugun)) };
  const l = []; for (const [a, ad] of K.hatemogluListe(r.b, u).slice(0, EN_COK)) {
    if (!izin(a)) continue; await uyku(ara); const q = await getir(a); if (engel(q) || !q.st) return { hata: "kampanya sayfası okunamadı (" + q.st + ")" }; if (q.st === 200) l.push(...K.OKU.hatemoglu(q.b, a, bugun, ad));
  }
  return { l: K.tekil(l) };
}
(async () => {
  let D = { v: 1, k: {} }; try { const e = JSON.parse(fs.readFileSync(F, "utf8")); if (e && e.k) D = e; } catch (e) { /* ilk çalışma */ }
  const simdi = Date.now(), bugun = K.istanbul(simdi), w = {}; for (const f of ["campaigns.js", "products.js"]) new Function("window", fs.readFileSync(path.join(KOK, "data", f), "utf8"))(w);
  // Kimin için: mağazanın Dipbu'daki ürünleri kimlereyse (Hatemoğlu'nun kampanyası çocuk seçiliyken çıkmasın)
  const gen = s => { const l = (w.DEALS || []).filter(x => x.s === s && (x.g || []).length), g = ["kadin", "erkek", "cocuk"].filter(c => l.filter(x => x.g.includes(c)).length > l.length * 0.02); return g.length ? g : ["kadin", "erkek", "cocuk"]; };
  const yaz = (anahtar, s, r) => { if (r.hata) { console.log(anahtar + ": " + r.hata + ", önceki okuma en çok 36 saat kalır"); return; }
    D.k[anahtar] = { t: new Date(simdi).toISOString(), l: r.l.map(c => Object.assign(c, { gen: gen(s) })) }; console.log(anahtar + ": " + r.l.length + " kampanya" + r.l.map(c => "\n   " + c.title + " · " + (c.son || c.end)).join("")); };
  let T = {}; try { T = JSON.parse(fs.readFileSync(process.env.TEKLIF_FILE, "utf8")); } catch (e) { console.log("sepet teklifleri okunmamış"); }
  for (const [s, o] of Object.entries(T)) if (w.BRANDS[s]) yaz(s + ":teklif", s, { l: K.tekil(K.akinon(s, o, basamak, w.BRANDS[s].url, simdi)) });
  await Promise.all(Object.keys(SAYFA).filter(s => w.BRANDS[s]).map(async s => { let r; try { r = await sayfaOku(s, bugun); } catch (e) { r = { hata: String(e.message) }; } yaz(s + ":sayfa", s, r); }));
  fs.writeFileSync(F, JSON.stringify(D, null, 1) + "\n");
})();
