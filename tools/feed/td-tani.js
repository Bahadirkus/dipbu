#!/usr/bin/env node
/* Tradedoubler tanı aracı (elle, feed-tani.yml "td"): onaylı programların ürün feed'leri, alan adları, örnek ürünler.
   Hiçbir şey kaydetmez. Anahtar ve onu taşıyan adres günlüğe yazılmaz. Ürünler arama servisinden (en çok 100) okunur:
   tam dosyanın "sürüm başına 24 saatte 3 indirme" hakkı harcanmaz.
     TRADEDOUBLER_TOKEN=... node tools/feed/td-tani.js 328076 392595 */
"use strict";
const T = String(process.env.TRADEDOUBLER_TOKEN || "").trim(), API = "https://api.tradedoubler.com/1.0/";
if (!/^[0-9a-f]{40}$/i.test(T)) { console.error(T ? "TRADEDOUBLER_TOKEN biçimi yanlış (40 haneli olmalı; gelen " + T.length + " hane)" : "TRADEDOUBLER_TOKEN yok"); process.exit(1); }
const gizle = s => String(s).split(T).join("***"), yaz = s => console.log(gizle(s));
async function al(yol) {
  const r = await fetch(API + yol + "?token=" + T, { headers: { "User-Agent": "Dipbu feed diagnostic" }, signal: AbortSignal.timeout(120000) }), t = await r.text();
  if (!r.ok) throw new Error("HTTP " + r.status + " " + t.slice(0, 300));
  return JSON.parse(t);
}
(async () => {
  let hata = 0;
  for (const p of process.argv.slice(2).filter(x => /^\d+$/.test(x))) {
    try {
      const j = await al("productFeeds.json;programId=" + p), F = j.feeds || j.productFeeds || [];
      yaz("\n=== program " + p + ": " + F.length + " feed ==="); if (!F.length) yaz("cevap: " + JSON.stringify(j).slice(0, 600));
      for (const f of F) {
        const { secret, ...acik } = f; yaz("feed: " + JSON.stringify(acik).slice(0, 700));
        const id = f.feedId || f.id;
        try { yaz("son güncelleme: " + JSON.stringify(await al("productsUnlimited/lastUpdated.json;fid=" + id)).slice(0, 300)); } catch (e) { yaz("son güncelleme okunamadı: " + e.message); }
        const u = await al("products.json;fid=" + id + ";page=1;pageSize=100;limit=100;priceHistory=true"), P = u.products || [], say = new Map(), deger = new Map();
        const ek = (k, v) => { if (v === null || v === "" || v === undefined) return; say.set(k, (say.get(k) || 0) + 1); const d = deger.get(k) || deger.set(k, new Set()).get(k); if (d.size < 6) d.add(String(v).slice(0, 90)); };
        for (const x of P) { for (const [k, v] of Object.entries(x)) if (typeof v !== "object") ek(k, v);
          for (const k of ["identifiers", "productImage"]) for (const [a, v] of Object.entries(x[k] || {})) ek(k + "." + a, v);
          for (const c of x.categories || []) ek("kategori", c.name);
          for (const a of x.fields || []) ek("alan:" + a.name, a.value);
          for (const o of x.offers || []) { for (const [k, v] of Object.entries(o)) if (typeof v !== "object") ek("offer." + k, v); const h = o.priceHistory || []; ek("offer.priceHistory.uzunluk", h.length); if (h[0]) ek("offer.price", JSON.stringify(h[0])); } }
        yaz("okunan ürün: " + P.length + " · toplam: " + JSON.stringify(u.productHeader || {}));
        for (const [k, n] of say) yaz("  " + k + " (" + n + "): " + [...deger.get(k)].join(" | "));
        P.slice(0, 3).forEach((x, i) => yaz("ham ürün " + i + ": " + JSON.stringify(x).slice(0, 3500)));
      }
    } catch (e) { hata = 1; yaz("program " + p + " HATA: " + e.message); }
  }
  process.exit(hata);
})();
