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
// Feed'deki link ortaklık adresidir (ad.reklm.com/aff_c?...&url=<ürün>): ürün adresi url parametresinden çıkarılır
const dest = l => { l = String(l).replace(/&amp;/g, "&"); const i = l.indexOf("&url="); let d = i < 0 ? l : l.slice(i + 5); try { d = decodeURIComponent(d); } catch (e) {} return d.split(/[?#]/)[0]; };
const num = v => { const m = String(v).replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)/); return m ? parseFloat(m[1].replace(",", ".")) : 0; };

async function bak(store, limit) {
  const baglanti = new Map(), gorsel = new Map(), site = new Map();   // kampanya numarası, görsel ve mağaza sunucusu (yeni mağaza eklerken gerekir)
  const alanlar = new Map();           // alan adı -> kaç üründe dolu
  let n = 0, saleVar = 0, saleFarkli = 0;
  const kova = { "0": 0, "1-9": 0, "10-19": 0, "20-29": 0, "30-39": 0, "40-49": 0, "50+": 0 };
  const ornek = [];
  const markalar = new Map();
  const ornekAd = [], tipler = new Map(), ORN = +(process.env.ORNEK || 0);   // marka -> satır, indirimli satır, ürün grubu
  const bd = { av: {}, u: new Map(), ornek: [] };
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
        { const ek = (m, k) => m.set(k, (m.get(k) || 0) + 1), sunucu = u => (String(u).match(/^https?:\/\/([^/?#]+)/) || [])[1] || "-";
          ek(baglanti, (tag(b, "link").match(/[?&;]offer_id=(\d+)/) || [])[1] || "-"); ek(gorsel, sunucu(tag(b, "image_link"))); ek(site, sunucu(dest(tag(b, "link")))); }
        if (process.env.ARA && b.includes(process.env.ARA)) console.log("ARA " + ["id", "item_group_id", "title", "size", "color", "availability", "price", "sale_price"].map(t => t + "=" + tag(b, t)).join(" · ") + " · url=" + dest(tag(b, "link")).replace(/^https:\/\/[^/]+/, ""));
        if (process.env.BEDEN) {   // beden/stok tanısı: hangi bedenler stokta, fiyatı farklı beden var mı, link renk başına mı
          const av = tag(b, "availability"); bd.av[av] = (bd.av[av] || 0) + 1;
          const g = tag(b, "item_group_id") || dest(tag(b, "link")), rk = tag(b, "color"), k = g + "|" + rk;
          let o = bd.u.get(k); if (!o) bd.u.set(k, o = { rows: 0, sz: new Set(), szS: new Map(), ln: new Set(), t: tag(b, "title") });
          o.rows++; o.sz.add(tag(b, "size")); o.ln.add(dest(tag(b, "link"))); if (o.ornek === undefined) o.ornek = []; if (o.ornek.length < 6) o.ornek.push(tag(b, "size") + " " + tag(b, "availability").replace(/ /g, "") + " " + dest(tag(b, "link")).replace(/^https:\/\/[^/]+/, ""));
          if (/^in[ _]stock$/i.test(av) && num(tag(b, "price")) > 0) o.szS.set(tag(b, "size"), (num(tag(b, "sale_price")) || num(tag(b, "price"))) + "|" + num(tag(b, "price")));
          if (bd.ornek.length < 4 && n % 997 === 1) bd.ornek.push(["id", "item_group_id", "title", "size", "color", "availability"].map(t => t + "=" + tag(b, t).slice(0, 50)).join(" · ") + " · url=…" + dest(tag(b, "link")).slice(-50));
        }
        for (const m of b.matchAll(/<(?:g:)?([a-z_0-9]+)>([\s\S]*?)<\/(?:g:)?\1>/g)) if (val(m[2])) alanlar.set(m[1], (alanlar.get(m[1]) || 0) + 1);
        { const g = tag(b, "item_group_id") || dest(tag(b, "link")), rk = tag(b, "color").toLocaleLowerCase("tr");
          let o = grp.get(g); if (!o) grp.set(g, o = { rk: new Set(), ln: new Set(), im: new Set() });
          o.rk.add(rk); o.ln.add(dest(tag(b, "link"))); o.im.add(tag(b, "image_link"));
          const ad = tag(b, "title").toLocaleLowerCase("tr").replace(rk, "").replace(/\s+/g, " ").trim() + "|" + tag(b, "brand");
          let m = model.get(ad); if (!m) model.set(ad, m = new Map()); m.set(g, rk);
          if (!kume.has("#" + g)) { kume.set("#" + g, 1);
            const RW = /\b(siyah|beyaz|ekru|krem|gri|antrasit|fume|lacivert|navy|mavi|indigo|turkuaz|petrol|saks|yesil|haki|mint|kahve|kahverengi|taba|camel|vizon|bej|kum|ten|nude|kirmizi|bordo|pembe|pudra|fusya|mor|lila|sari|hardal|turuncu|black|white|grey|gray|blue|green|red|pink|brown|acik|koyu|optik|kirik|melanj|cok renkli|renkli)\b/g;
            const duz = x => x.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ");
            const k = tag(b, "brand").toLowerCase() + "|" + duz(tag(b, "title")).replace(duz(rk).trim() ? new RegExp("\\b" + duz(rk).trim() + "\\b", "g") : /$^/, " ").replace(RW, " ").replace(/\s+/g, " ").trim() + "|" + num(tag(b, "price"));
            let c = kume.get(k); if (!c) kume.set(k, c = []); c.push({ rk: duz(rk).trim(), id: tag(b, "id"), ln: dest(tag(b, "link")).slice(-60) }); } }
        const p = num(tag(b, "price")), sp = num(tag(b, "sale_price"));
        if (ORN) { const pt = tag(b, "product_type"); tipler.set(pt, (tipler.get(pt) || 0) + 1); if (n % Math.max(1, Math.floor(+(process.env.ORNEK_ARALIK || 37))) === 1 && ornekAd.length < ORN) ornekAd.push([tag(b, "title").slice(0, 70), pt.slice(-60), tag(b, "size"), tag(b, "color"), "brand=" + tag(b, "brand"), num(tag(b, "price")) + "→" + num(tag(b, "sale_price"))].join(" · ")); }
        { const mk = tag(b, "brand") || "(boş)"; let o = markalar.get(mk); if (!o) markalar.set(mk, o = { n: 0, ind: 0, g: new Set() }); o.n++; o.g.add(tag(b, "item_group_id") || tag(b, "id")); if (sp > 0 && sp < p) o.ind++; }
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
  { const yaz = m => [...m.entries()].map(([k, v]) => k + "(" + v + ")").join(" ");
    console.log("üretim: " + (r.headers.get("last-modified") || "-") + " · kampanya no: " + yaz(baglanti) + " · görsel: " + yaz(gorsel) + " · mağaza: " + yaz(site)); }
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
  { const l = [...markalar.entries()].sort((a, b) => b[1].n - a[1].n);
    console.log("markalar: " + l.length + " farklı marka · ilk 60 (satır / indirimli satır / ürün grubu):");
    console.log("  " + l.slice(0, process.env.MARKA_TUM ? 1e9 : 60).map(([k, o]) => k + " " + o.n + "/" + o.ind + "/" + o.g.size).join(" · ")); }
  if (ornekAd.length) { console.log("ad örnekleri (ad · ürün tipi · beden · renk):"); ornekAd.forEach(x => console.log("  " + x)); }
  if (tipler.size) console.log("ürün tipleri: " + [...tipler.entries()].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([k, v]) => k + " (" + v + ")").join(" · "));
  if (ornek.length) console.log("örnek indirimli: \n  " + ornek.join("\n  ")); else console.log("örnek indirimli: YOK");
  if (process.env.BEDEN) {
    const us = [...bd.u.values()], stoklu = us.filter(o => o.szS.size);
    let farkliFiyat = 0, dusen = 0, tekSatir = 0, linkCok = 0;
    for (const o of stoklu) {
      const say = {}; for (const v of o.szS.values()) say[v] = (say[v] || 0) + 1;
      const enCok = Math.max(...Object.values(say)); if (Object.keys(say).length > 1) { farkliFiyat++; dusen += o.szS.size - enCok; }
    }
    us.forEach(o => { if (o.rows === 1) tekSatir++; if (o.ln.size > 1) linkCok++; });
    const dag = {}; stoklu.forEach(o => { const k = Math.min(o.szS.size, 8); dag[k] = (dag[k] || 0) + 1; });
    console.log("beden: availability " + JSON.stringify(bd.av) + " · renk birimi " + us.length + " (tek satırlı " + tekSatir + ", birden çok linkli " + linkCok + ") · stokta bedeni olan " + stoklu.length);
    console.log("beden: stoktaki beden sayısı dağılımı " + JSON.stringify(dag) + " · bedenleri farklı fiyatlı birim " + farkliFiyat + " (bizim attığımız beden " + dusen + ")");
    bd.ornek.forEach(x => console.log("  satır " + x));
    us.filter(o => o.ln.size > 1).slice(0, 3).forEach(o => console.log("  çok linkli birim: " + o.t.slice(0, 50) + "\n      " + o.ornek.join("\n      ")));
    { const gr = new Map(); for (const [k, o] of bd.u) { const g = k.split("|")[0]; (gr.get(g) || gr.set(g, []).get(g)).push(o); }
      const cok = [...gr.values()].filter(l => l.length > 1).slice(0, 2);
      cok.forEach(l => console.log("  çok renkli grup: " + l.map(o => o.t.slice(0, 40) + " → " + o.ornek[0]).join("\n      "))); }
  }
}

(async () => {
  const hedef = process.argv.slice(2);
  const limit = +(process.env.LIMIT || 4000);
  for (const s of hedef) { try { await bak(s, limit); } catch (e) { console.log("\n=== " + s + " === HATA: " + (e.message || e)); } }
})();
