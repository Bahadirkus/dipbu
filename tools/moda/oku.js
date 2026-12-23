#!/usr/bin/env node
/* Haftalık trend araştırması (.github/workflows/moda.yml, pazartesi; elle adım yok). Moda dergilerinin yeni yazılarında tools/moda/sozluk.js'teki trendler
   aranır; her bulgu kaynağı, yazının tarihi ve geçtiği cümleyle data/moda.json'a yazılır. Yapay zekâ kullanılmaz, masrafı yoktur.
   Kurallar (moda.js guncel): trend, son GECERLI_GUN içinde yayımlanmış en az EN_AZ_KAYNAK ayrı derginin yazısında geçiyorsa yürürlüktedir; süresi geçen
   bulgu silinir, trend de onunla düşer. O hafta hiçbir kaynak okunamazsa eski bulgular süreleri dolana kadar geçerli kalır; hiç trend kalmazsa
   günün kombini eski kurallarla kurulur ve "moda" yazılmaz.
   Nezaket: kendini tanıtan User-Agent, robots.txt, istekler arası en az 1,5 sn, dergi başına en çok EN_COK yazı; 401/403/429/503 ya da doğrulama
   sayfasında o dergi hemen bırakılır. Yazının tamamı saklanmaz. Reklam / iş birliği yazıları sayılmaz.
     MODA_FILE=<data/moda.json> node tools/moda/oku.js */
"use strict";
const fs = require("fs"), path = require("path"), robots = require("../feed/robots.js"), M = require("./moda.js");
const F = process.env.MODA_FILE || path.join(__dirname, "../../data/moda.json"), UA = "DipbuBot/1.0 (+https://dipbu.app)", ARA = +process.env.ARA_MS || 1500, EN_COK = 14;
// cins: derginin okuru; adresinde açıkça erkek (men, erkek, gentlemen) ya da kadın yazıyorsa o geçerlidir. l: yeni yazıların listelendiği sayfalar (HTML ya da RSS)
const KAYNAK = [
  { ad: "Vogue Türkiye", cins: "kadin", l: ["https://vogue.com.tr/trend"] },
  { ad: "GQ Türkiye", cins: "erkek", l: ["https://gq.com.tr/stil"] },
  { ad: "Oggusto", cins: "kadin", l: ["https://www.oggusto.com/rss/posts.xml", "https://www.oggusto.com/moda/moda-trendleri", "https://www.oggusto.com/gentlemen/erkek-modasi"] },
  { ad: "InStyle Türkiye", cins: "kadin", l: ["https://www.instyle.com.tr/moda/"] },
  { ad: "Marie Claire", cins: "kadin", l: ["https://www.marieclaire.com/fashion/"] },
  { ad: "Who What Wear", cins: "kadin", l: ["https://www.whowhatwear.com/fashion/trends"] },
  { ad: "Elle", cins: "kadin", l: ["https://www.elle.com/fashion/trend-reports/"] },
  { ad: "Harper's Bazaar", cins: "kadin", l: ["https://www.harpersbazaar.com/fashion/trends/"] },
  { ad: "Esquire", cins: "erkek", l: ["https://www.esquire.com/style/mens-fashion/", "https://www.esquireme.com/style"] },
  { ad: "GQ", cins: "erkek", l: ["https://www.gq.com/style"] },
  { ad: "Fashionography", cins: "kadin", l: ["https://thefashionography.com/men/fashion-trends/", "https://thefashionography.com/fashion/fashion-trends/"] }
];
const uyku = ms => new Promise(r => setTimeout(r, ms));
const getir = async u => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,application/rss+xml,application/xml,text/plain", "Accept-Language": "tr,en;q=0.8" }, signal: AbortSignal.timeout(25000) }); return { st: r.status, b: await r.text() }; } catch (e) { return { st: 0, b: "" }; } };
const engel = r => [401, 402, 403, 429, 503].includes(r.st) || /cf-chl|just a moment|captcha-delivery|px-captcha/i.test(r.b.slice(0, 6000));

async function dergi(K, D, simdi) {
  const kok = new URL(K.l[0]).origin, izinler = {}, yeni = []; let okunan = 0, ara = ARA;
  const izin = async u => { const q = new URL(u); if (izinler[q.origin] === undefined) { const rb = await getir(q.origin + "/robots.txt"); if ((rb.st !== 200 && rb.st !== 404) || engel(rb)) izinler[q.origin] = null; else { izinler[q.origin] = robots.coz(rb.st === 200 ? rb.b : ""); ara = Math.max(ara, izinler[q.origin].gecikme() * 1000); } await uyku(ara); }
    return !!izinler[q.origin] && izinler[q.origin].izin(UA, q.pathname + q.search); };
  const adres = new Map();
  for (const l of K.l) { if (!(await izin(l))) { console.log(K.ad + ": izin yok ya da robots.txt okunamadı · " + l); continue; }
    const r = await getir(l); await uyku(ara); if (engel(r)) return { yeni, okunan, hata: "engel (" + r.st + ")" }; if (r.st !== 200) { console.log(K.ad + ": liste okunamadı (" + r.st + ") · " + l); continue; }
    M.yazilar(r.b, l).forEach((b, u) => { if (!adres.has(u)) adres.set(u, b); }); }
  // Daha önce okunan yazı yeniden okunmaz
  for (const u of [...adres.keys()].filter(u => !D.yazi[u]).slice(0, EN_COK)) {
    if (!(await izin(u))) continue; await uyku(ara); const r = await getir(u); if (engel(r)) return { yeni, okunan, hata: "engel (" + r.st + ")" }; if (r.st !== 200) continue;
    const Y = M.yaziCoz(r.b, u); okunan++; if (!Y.tarih) continue;
    D.yazi[u] = Y.tarih; if (Y.reklam || M.gunFark(simdi, Y.tarih) > M.GECERLI_GUN || Y.tarih > simdi) continue;
    M.bul(Y, M.cinsi(u, K.cins)).forEach(b => yeni.push(Object.assign(b, { ad: K.ad, url: u, tarih: Y.tarih })));
  }
  return { yeni, okunan, bulunan: adres.size };
}
(async () => {
  let D = { v: 1, bulgu: [], yazi: {} }; try { const e = JSON.parse(fs.readFileSync(F, "utf8")); if (e && e.bulgu) D = Object.assign(D, e); } catch (e) { /* ilk çalışma */ }
  const simdi = M.gunTR(); let okunan = 0;
  const S = await Promise.all(KAYNAK.map(async K => { try { return [K, await dergi(K, D, simdi)]; } catch (e) { return [K, { yeni: [], okunan: 0, hata: String(e.message).slice(0, 100) }]; } }));
  for (const [K, r] of S) { okunan += r.okunan; D.bulgu.push(...r.yeni); console.log(K.ad + ": " + (r.bulunan || 0) + " yazı bulundu, " + r.okunan + " okundu, " + r.yeni.length + " bulgu" + (r.hata ? " · " + r.hata : "")); }
  M.temizle(D, simdi); D.at = new Date().toISOString(); if (okunan) D.okundu = D.at;
  D.trendler = M.guncel(D, simdi);
  fs.writeFileSync(F, JSON.stringify(D, null, 1) + "\n");
  for (const t of D.trendler) console.log("  " + t.cins + " · " + t.ad + " (" + t.kaynaklar.length + " kaynak, son gün " + t.bitis + "): " + t.kaynaklar.map(k => k.ad + " " + k.tarih).join(", "));
  if (!okunan) { console.log("::warning::Bu hafta hiçbir moda yazısı okunamadı; eldeki trendler süreleri dolana kadar kullanılır"); }
})();
