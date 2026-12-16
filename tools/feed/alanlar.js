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
  const grp = new Map(), model = new Map(), kume = new Map();   // kume: birleştirme adayı (marka + renksiz ad + liste fiyatı)   // renk tanısı: grup içinde kaç renk, aynı model kaç gruba bölünmüş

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
        if (process.env.ARA && b.includes(process.env.ARA)) console.log("ARA " + ["id", "item_group_id", "size", "color", "availability", "price", "sale_price"].map(t => t + "=" + tag(b, t)).join(" · "));
        for (const m of b.matchAll(/<(?:g:)?([a-z_0-9]+)>([\s\S]*?)<\/(?:g:)?\1>/g)) if (val(m[2])) alanlar.set(m[1], (alanlar.get(m[1]) || 0) + 1);
        { const g = tag(b, "item_group_id") || tag(b, "link"), rk = tag(b, "color").toLocaleLowerCase("tr");
          let o = grp.get(g); if (!o) grp.set(g, o = { rk: new Set(), ln: new Set(), im: new Set() });
          o.rk.add(rk); o.ln.add(tag(b, "link").split("?")[0]); o.im.add(tag(b, "image_link"));
          const ad = tag(b, "title").toLocaleLowerCase("tr").replace(rk, "").replace(/\s+/g, " ").trim() + "|" + tag(b, "brand");
          let m = model.get(ad); if (!m) model.set(ad, m = new Map()); m.set(g, rk);
          if (!kume.has("#" + g)) { kume.set("#" + g, 1);
            const RW = /\b(siyah|beyaz|ekru|krem|gri|antrasit|fume|lacivert|navy|mavi|indigo|turkuaz|petrol|saks|yesil|haki|mint|kahve|kahverengi|taba|camel|vizon|bej|kum|ten|nude|kirmizi|bordo|pembe|pudra|fusya|mor|lila|sari|hardal|turuncu|black|white|grey|gray|blue|green|red|pink|brown|acik|koyu|optik|kirik|melanj|cok renkli|renkli)\b/g;
            const duz = x => x.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ");
            const k = tag(b, "brand").toLowerCase() + "|" + duz(tag(b, "title")).replace(duz(rk).trim() ? new RegExp("\\b" + duz(rk).trim() + "\\b", "g") : /$^/, " ").replace(RW, " ").replace(/\s+/g, " ").trim() + "|" + num(tag(b, "price"));
            let c = kume.get(k); if (!c) kume.set(k, c = []); c.push({ rk: duz(rk).trim(), id: tag(b, "id"), ln: tag(b, "link").split("?")[0].slice(-60) }); } }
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
  { const cs = [...kume.entries()].filter(([k, c]) => !k.startsWith("#") && c.length > 1);
    const gecerli = cs.filter(([k, c]) => c.every(x => x.rk) && new Set(c.map(x => x.rk)).size === c.length && c.length <= 12);
    const satir = [...kume.entries()].filter(([k]) => !k.startsWith("#")).length;
    console.log("birleştirme: " + satir + " kart -> " + (satir - gecerli.reduce((n, [, c]) => n + c.length - 1, 0)) + " kart · birleşen model " + gecerli.length + " · aynı renk tekrarlandığı için birleştirilmeyen küme " + (cs.length - gecerli.length));
    gecerli.slice(0, 3).forEach(([k, c]) => console.log("  ✓ " + k.slice(0, 60) + "\n      " + c.map(x => x.rk + " " + x.id + " …" + x.ln.slice(-40)).join("\n      ")));
    cs.filter(e => !gecerli.includes(e)).slice(0, 2).forEach(([k, c]) => console.log("  ✗ " + k.slice(0, 60) + " -> " + c.map(x => x.rk || "?").join(", "))); }
  if (ornek.length) console.log("örnek indirimli: \n  " + ornek.join("\n  ")); else console.log("örnek indirimli: YOK");
}

(async () => {
  const hedef = process.argv.slice(2);
  const limit = +(process.env.LIMIT || 4000);
  for (const s of hedef) { try { await bak(s, limit); } catch (e) { console.log("\n=== " + s + " === HATA: " + (e.message || e)); } }
})();
