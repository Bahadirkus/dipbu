#!/usr/bin/env node
/* Feed tanı aracı: bir mağazanın feed'inde hangi alanlar var, indirim oranları nasıl dağılıyor.
   Yalnızca elle çalıştırılır. Feed adresi yazdırılmaz; ekrana sadece alan adları ve sayılar düşer.
     FEED_BASE=... node tools/feed/alanlar.js colins koton gap */
"use strict";
const BASE = String(process.env.FEED_BASE || "").trim().replace(/\/?$/, "/");
if (!/^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/$/.test(BASE)) { console.error("FEED_BASE yok ya da biçimi yanlış."); process.exit(1); }
const stores = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "stores.json"), "utf8"));
const slugOf = s => (stores.find(x => x.store === s) || {}).slug || s;
const val = v => String(v).replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").replace(/\s+/g, " ").trim();
const tag = (b, t) => { const m = b.match(new RegExp("<(?:g:)?" + t + ">([\\s\\S]*?)</(?:g:)?" + t + ">")); return m ? val(m[1]) : ""; };
const num = v => { const m = String(v).replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)/); return m ? parseFloat(m[1].replace(",", ".")) : 0; };

async function bak(store, limit) {
  const alanlar = new Map();           // alan adı -> kaç üründe dolu
  let n = 0, saleVar = 0, saleFarkli = 0;
  const kova = { "0": 0, "1-9": 0, "10-19": 0, "20-29": 0, "30-39": 0, "40-49": 0, "50+": 0 };
  const ornek = [];
  const grp = new Map(), model = new Map();   // renk tanısı: grup içinde kaç renk, aynı model kaç gruba bölünmüş

  const r = await fetch(BASE + slugOf(store) + ".xml", { headers: { "User-Agent": "Dipbu feed diagnostic (dipbu.app)" }, signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const dec = new TextDecoder(); let buf = "";
  const rd = r.body.getReader();
  loop: for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let e;
    while ((e = buf.indexOf("</item>")) >= 0) {
      const s = buf.lastIndexOf("<item>", e);
      if (s >= 0) {
        const b = buf.slice(s + 6, e); n++;
        for (const m of b.matchAll(/<(?:g:)?([a-z_0-9]+)>([\s\S]*?)<\/(?:g:)?\1>/g)) if (val(m[2])) alanlar.set(m[1], (alanlar.get(m[1]) || 0) + 1);
        { const g = tag(b, "item_group_id") || tag(b, "link"), rk = tag(b, "color").toLocaleLowerCase("tr");
          let o = grp.get(g); if (!o) grp.set(g, o = { rk: new Set(), ln: new Set(), im: new Set() });
          o.rk.add(rk); o.ln.add(tag(b, "link").split("?")[0]); o.im.add(tag(b, "image_link"));
          const ad = tag(b, "title").toLocaleLowerCase("tr").replace(rk, "").replace(/\s+/g, " ").trim() + "|" + tag(b, "brand");
          let m = model.get(ad); if (!m) model.set(ad, m = new Map()); m.set(g, rk); }
        const p = num(tag(b, "price")), sp = num(tag(b, "sale_price"));
        if (sp > 0) { saleVar++; if (sp !== p) saleFarkli++; }
        const now = sp > 0 ? sp : p, pct = p > 0 && now < p ? Math.round((1 - now / p) * 100) : 0;
        kova[pct === 0 ? "0" : pct < 10 ? "1-9" : pct < 20 ? "10-19" : pct < 30 ? "20-29" : pct < 40 ? "30-39" : pct < 50 ? "40-49" : "50+"]++;
        if (pct > 0 && ornek.length < 3) ornek.push(tag(b, "title").slice(0, 44) + "  " + p + " -> " + now + "  (%" + pct + ")");
      }
      buf = buf.slice(e + 7);
      if (n >= limit) break loop;
    }
  }
  try { await rd.cancel(); } catch (e) {}
  console.log("\n=== " + store + " — incelenen " + n + " satır ===");
  console.log("alanlar: " + [...alanlar.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => k + "(" + v + ")").join(" "));
  console.log("sale_price dolu: " + saleVar + " · price'tan farklı: " + saleFarkli);
  console.log("indirim dağılımı: " + Object.entries(kova).map(([k, v]) => k + "% -> " + v).join(" · "));
  { const gs = [...grp.values()], cokRenk = gs.filter(o => o.rk.size > 1), ms = [...model.values()], bolunmus = ms.filter(m => new Set(m.values()).size > 1);
    console.log("renk: grup " + gs.length + " · içinde >1 renk olan grup " + cokRenk.length + " (bunların farklı link " + cokRenk.filter(o => o.ln.size > 1).length + ", farklı görsel " + cokRenk.filter(o => o.im.size > 1).length + ")");
    console.log("renk: aynı ad+marka, farklı renkte ayrı grup olan model " + bolunmus.length + " / " + ms.length + (bolunmus[0] ? " · örnek " + [...model.entries()].find(e => e[1] === bolunmus[0])[0].slice(0, 50) + " -> " + [...bolunmus[0].values()].join(", ") : "")); }
  if (ornek.length) console.log("örnek indirimli: \n  " + ornek.join("\n  ")); else console.log("örnek indirimli: YOK");
}

(async () => {
  const hedef = process.argv.slice(2);
  const limit = +(process.env.LIMIT || 4000);
  for (const s of hedef) { try { await bak(s, limit); } catch (e) { console.log("\n=== " + s + " === HATA: " + (e.message || e)); } }
})();
