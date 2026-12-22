/* Aynı ürün tanısı (elle; feed adresi yazdırılmaz): mağazaların feed'inde barkod ve model kodu ne kadar dolu, mağazalar
   arasında kaç ürün barkodla eşleşiyor. FEED_BASE=... node tools/feed/ayni-tani.js */
"use strict";
const BASE = String(process.env.FEED_BASE || "").trim().replace(/\/?$/, "/");
if (!/^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/$/.test(BASE)) { console.error("FEED_BASE yok"); process.exit(1); }
const stores = require("./stores.json").filter(s => !s.kapali && (!process.argv[2] || process.argv.slice(2).includes(s.store)));
const val = v => String(v).replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const tag = (b, t) => { const m = b.match(new RegExp("<(?:g:)?" + t + ">([\\s\\S]*?)</(?:g:)?" + t + ">")); return m ? val(m[1]) : ""; };
const dest = l => { const i = l.indexOf("&url="); let d = i < 0 ? l : l.slice(i + 5); try { d = decodeURIComponent(d); } catch (e) {} return d.split(/[?#]/)[0]; };
const gecerli = g => { if (!/^\d{8}$|^\d{12,14}$/.test(g)) return false; const d = g.padStart(14, "0").split("").map(Number); let t = 0; for (let i = 0; i < 13; i++) t += d[i] * (i % 2 ? 1 : 3); return (10 - t % 10) % 10 === d[13]; };
(async () => {
  const G = new Map();
  for (const c of stores) {
    try {
      const r = await fetch(BASE + c.slug + ".xml", { headers: { "User-Agent": "Dipbu feed diagnostic (dipbu.app)" } }); if (!r.ok) throw new Error("HTTP " + r.status);
      const t = await r.text(); let n = 0, dolu = 0, gec = 0; const ornek = [], alan = {}, birim = {};
      for (const m of t.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const b = m[1]; n++; for (const a of b.matchAll(/<(?:g:)?([a-z_0-9]+)>/g)) if (n % 50 === 0) alan[a[1]] = 1;
        const g = tag(b, "gtin"); if (g) dolu++; const ok = gecerli(g); if (ok) gec++;
        if (n % 2500 === 7) ornek.push([tag(b, "id"), tag(b, "item_group_id"), g, tag(b, "mpn"), tag(b, "brand"), tag(b, "title").slice(0, 60), tag(b, "size"), tag(b, "color")].join(" ~ "));
        if (!ok) continue; const k = g.padStart(14, "0"); let o = G.get(k); if (!o) G.set(k, o = []);
        o.push([c.store, tag(b, "item_group_id") || dest(tag(b, "link")), tag(b, "id"), tag(b, "brand"), tag(b, "title"), tag(b, "size"), tag(b, "color"), tag(b, "sale_price") || tag(b, "price"), tag(b, "availability"), dest(tag(b, "link"))]);
        (birim[k] = birim[k] || new Set()).add(o[o.length - 1][1]);
      }
      const cok = Object.values(birim).filter(x => x.size > 1).length;
      console.log("MAG " + c.store + " satır " + n + " gtin dolu " + dolu + " geçerli " + gec + " · aynı barkod mağaza içinde >1 grupta " + cok + " · alanlar " + Object.keys(alan).join(" "));
      ornek.slice(0, 5).forEach(x => console.log("   " + x));
    } catch (e) { console.log("MAG " + c.store + " HATA " + e.message); }
  }
  const cift = new Map(); let ortak = 0;
  for (const [g, l] of G) { if (new Set(l.map(x => x[0])).size < 2) continue; ortak++;
    const ilk = new Map(); l.forEach(x => { const k = x[0] + "\t" + x[1] + "\t" + x[6]; if (!ilk.has(k)) ilk.set(k, x); });
    const a = [...ilk.values()].sort((p, q) => p[0] < q[0] ? -1 : 1);
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i][0] !== a[j][0]) { const k = [a[i][0], a[i][1], a[i][6], a[j][0], a[j][1], a[j][6]].join("|"); let c = cift.get(k); if (!c) cift.set(k, c = { n: 0, x: a[i], y: a[j] }); c.n++; } }
  console.log("ORTAK barkod " + ortak + " · eşleşen ürün çifti " + cift.size);
  for (const c of cift.values()) console.log("CIFT\t" + c.n + "\t" + c.x.join("\t") + "\t||\t" + c.y.join("\t"));
})();
