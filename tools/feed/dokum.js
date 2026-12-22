#!/usr/bin/env node
/* Feed dökümü (elle; "Feed tanı" iş akışında dokum=1): her ürünün her rengi için tek satır — ad, ürün tipi yolu, cinsiyet,
   yaş grubu, renk, marka, sayfa adresi, bedenler. Kategori ve cinsiyet kuralları değişmeden önce bütün katalogda denenebilsin diye;
   feed'i yeniden istemeden kurallar bilgisayarda çalıştırılır. Çıktı günlüğe sıkıştırılmış yazılır (base64 gzip, "DOKUM " satırları):
     grep -o 'DOKUM .*' günlük | cut -c7- | tr -d '\n' | base64 -d | gunzip
   Feed adresi, fiyat ve ortaklık bağlantısı yazılmaz. FEED_BASE=... node tools/feed/dokum.js koton gap */
"use strict";
const BASE = String(process.env.FEED_BASE || "").trim().replace(/\/?$/, "/");
if (!/^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/$/.test(BASE)) { console.error("FEED_BASE yok ya da biçimi yanlış."); process.exit(1); }
const stores = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "stores.json"), "utf8"));
const val = v => String(v).replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const tag = (b, t) => { const m = b.match(new RegExp("<(?:g:)?" + t + ">([\\s\\S]*?)</(?:g:)?" + t + ">")); return m ? val(m[1]) : ""; };
const yol = l => { const i = l.indexOf("&url="); let d = i < 0 ? l : l.slice(i + 5); try { d = decodeURIComponent(d); } catch (e) {} return d.split(/[?#]/)[0].replace(/^https?:\/\/[^/]+/, ""); };
(async () => {
  const out = [];
  for (const s of process.argv.slice(2)) {
    try {
      const r = await fetch(BASE + (stores.find(x => x.store === s) || {}).slug + ".xml", { headers: { "User-Agent": "Dipbu feed diagnostic (dipbu.app)" }, signal: AbortSignal.timeout(300000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const dec = new TextDecoder(), rd = r.body.getReader(), u = new Map(); let buf = "", n = 0;
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let e; while ((e = buf.indexOf("</item>")) >= 0) {
          const i = buf.lastIndexOf("<item>", e), b = buf.slice(i + 6, e); buf = buf.slice(e + 7); if (i < 0) continue; n++;
          const y = yol(tag(b, "link")), k = (tag(b, "item_group_id") || y) + "|" + tag(b, "color");
          let o = u.get(k); if (!o) u.set(k, o = [s, tag(b, "title"), tag(b, "product_type"), tag(b, "gender"), tag(b, "age_group"), tag(b, "color"), tag(b, "brand"), y, []]);
          if (/^in[ _]stock$/i.test(tag(b, "availability")) && !o[8].includes(tag(b, "size"))) o[8].push(tag(b, "size"));
        }
      }
      for (const o of u.values()) if (o[8].length) { o[8] = o[8].join("|"); out.push(o.map(x => x.replace(/\t/g, " ")).join("\t")); }
      console.log(s + ": " + n + " satır, " + u.size + " renk birimi");
    } catch (e) { console.log(s + ": HATA " + (e.message || e)); }
  }
  const z = require("zlib").gzipSync(out.join("\n"), { level: 9 }).toString("base64");
  for (let i = 0; i < z.length; i += 8000) console.log("DOKUM " + z.slice(i, i + 8000));
})();
