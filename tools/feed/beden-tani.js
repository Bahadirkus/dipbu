#!/usr/bin/env node
/* Beden tanısı (yalnızca elle): feed'inde beden alanı boş gelen mağazalarda beden ya da varyant bilgisi
   başka bir alanda ya da ayrı satırlarda duruyor mu? Feed adresi yazdırılmaz.
     FEED_BASE=... node tools/feed/beden-tani.js ayakkabidunyasi jeanslab hotic columbia fitmoda */
"use strict";
const BASE = String(process.env.FEED_BASE || "").trim().replace(/\/?$/, "/");
if (!/^https:\/\/feed\.reklamaction\.com\/\d+\/[0-9a-f]+\/$/.test(BASE)) { console.error("FEED_BASE yok ya da biçimi yanlış."); process.exit(1); }
const stores = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "stores.json"), "utf8"));
const slugOf = s => (stores.find(x => x.store === s) || {}).slug || s;
const val = v => String(v).replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").replace(/\s+/g, " ").trim();
const tag = (b, t) => { const m = b.match(new RegExp("<(?:g:)?" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</(?:g:)?" + t + ">")); return m ? val(m[1]) : ""; };
const dest = l => { l = String(l).replace(/&amp;/g, "&"); const i = l.indexOf("&url="); let d = i < 0 ? l : l.slice(i + 5); try { d = decodeURIComponent(d); } catch (e) {} return d; };
const BEDEN = /(^|[\s_\-\/|,(])(XXS|XS|S|M|L|XL|XXL|2XL|3XL|4XL|3[0-9](?:[.,]5)?|4[0-8](?:[.,]5)?|2[4-9](?:\/3[0-6])?|STD|ONE ?SIZE|TEK EBAT|STANDART)([\s_\-\/|,)]|$)/i;
const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => JSON.stringify(k) + ":" + v).join(" · ");
const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);

async function bak(store) {
  const r = await fetch(BASE + slugOf(store) + ".xml", { headers: { "User-Agent": "Dipbu feed diagnostic (dipbu.app)" }, signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const xml = await r.text();
  const head = xml.slice(0, xml.indexOf("<item>")).replace(/https:\/\/feed\.reklamaction\.com\/[^\s<"]+/g, "<feed>");
  const items = [];
  for (let s = xml.indexOf("<item>"); s >= 0; s = xml.indexOf("<item>", s + 6)) { const e = xml.indexOf("</item>", s); if (e < 0) break; items.push(xml.slice(s + 6, e)); }
  const alan = new Map(), sz = new Map(), cl = {}, grpRows = new Map(), idEk = new Map(), titleBeden = new Map(), linkSize = new Map(), ozel = new Map(), attr = new Map();
  let titleB = 0, descB = 0, idB = 0, linkB = 0, mpnB = 0;
  for (const b of items) {
    for (const m of b.matchAll(/<((?:g:)?[a-zA-Z_0-9:]+)(\s[^>]*)?>([\s\S]*?)<\/\1>/g)) { if (val(m[3])) inc(alan, m[1]); if (m[2]) inc(attr, m[1] + m[2].replace(/"[^"]*"/g, '""')); }
    inc(sz, tag(b, "size"));
    for (const k of ["custom_label_0", "custom_label_1", "custom_label_2", "custom_label_3", "custom_label_4", "size_system", "size_type", "product_detail", "variant", "variants"]) { const v = tag(b, k); if (v) { cl[k] = cl[k] || new Map(); inc(cl[k], v.slice(0, 60)); } }
    const g = tag(b, "item_group_id") || "(boş)"; const o = grpRows.get(g) || grpRows.set(g, { n: 0, id: new Set(), sz: new Set(), ln: new Set(), t: new Set(), rk: new Set() }).get(g);
    o.n++; o.id.add(tag(b, "id")); o.sz.add(tag(b, "size")); o.ln.add(dest(tag(b, "link"))); o.t.add(tag(b, "title")); o.rk.add(tag(b, "color"));
    const t = tag(b, "title"), id = tag(b, "id"), d = tag(b, "description"), l = dest(tag(b, "link")), mpn = tag(b, "mpn") + " " + tag(b, "gtin");
    if (BEDEN.test(t.split(" ").slice(-2).join(" "))) { titleB++; inc(titleBeden, (t.match(BEDEN) || [])[2]); }
    if (/(beden|numara|size)\s*[:=]?\s*\S+/i.test(d)) descB++;
    const ek = id.match(/[-_](XXS|XS|S|M|L|XL|XXL|\d{2}(?:[.,]5)?|STD)$/i); if (ek) { idB++; inc(idEk, ek[1]); }
    const ls = l.match(/[?&](size|beden|variant|v)=([^&]*)/i); if (ls) { linkB++; inc(linkSize, ls[1] + "=" + ls[2].slice(0, 12)); }
    if (BEDEN.test(mpn)) mpnB++;
    for (const m of b.matchAll(/<(?:g:)?(product_detail|attribute)[^>]*>([\s\S]*?)<\/(?:g:)?\1>/g)) inc(ozel, val(m[2]).slice(0, 80));
  }
  const gs = [...grpRows.values()], cok = gs.filter(o => o.n > 1);
  const dag = new Map(); gs.forEach(o => inc(dag, Math.min(o.n, 10)));
  console.log("\n=== " + store + " — " + items.length + " satır, " + (xml.length / 1e6).toFixed(1) + " MB ===");
  console.log("feed başı: " + head.replace(/\s+/g, " ").slice(0, 400));
  console.log("alanlar (dolu satır): " + top(alan, 80));
  if (attr.size) console.log("öznitelikli etiketler: " + top(attr, 15));
  console.log("size değerleri: " + top(sz, 20));
  for (const k in cl) console.log(k + ": " + top(cl[k], 12));
  console.log("grup başına satır: " + [...dag.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => k + (k === 10 ? "+" : "") + "→" + v).join(" · ") + " · grup " + gs.length);
  console.log("çok satırlı grup " + cok.length + ": farklı id " + cok.filter(o => o.id.size > 1).length + ", farklı size " + cok.filter(o => o.sz.size > 1).length + ", farklı link " + cok.filter(o => o.ln.size > 1).length + ", farklı ad " + cok.filter(o => o.t.size > 1).length + ", farklı renk " + cok.filter(o => o.rk.size > 1).length);
  cok.filter(o => o.rk.size === 1).slice(0, 3).forEach(o => console.log("  tek renkli çok satırlı grup: id " + [...o.id].slice(0, 6).join(", ") + " | ad " + [...o.t].slice(0, 3).join(" / ").slice(0, 160) + " | link …" + [...o.ln].slice(0, 3).map(x => x.split("?")[0].slice(-45)).join(" , ")));
  console.log("ad sonunda beden benzeri: " + titleB + (titleBeden.size ? " (" + top(titleBeden, 10) + ")" : "") + " · açıklamada 'beden/numara/size': " + descB + " · id sonunda beden eki: " + idB + (idEk.size ? " (" + top(idEk, 10) + ")" : "") + " · linkte beden parametresi: " + linkB + (linkSize.size ? " (" + top(linkSize, 6) + ")" : "") + " · mpn/gtin'de beden benzeri: " + mpnB);
  if (ozel.size) console.log("product_detail/attribute: " + top(ozel, 15));
  // Ham satır örnekleri: her alan, değer 160 karakterle kesik (link'in yalnızca ürün adresi kısmı)
  const sec = [0, Math.floor(items.length / 2), items.length - 1].filter((v, i, a) => items[v] && a.indexOf(v) === i);
  sec.forEach(i => {
    const b = items[i], al = [];
    for (const m of b.matchAll(/<((?:g:)?[a-zA-Z_0-9:]+)(\s[^>]*)?>([\s\S]*?)<\/\1>/g)) { let v = val(m[3]); if (/link$/.test(m[1]) && /reklm\.com/.test(v)) v = "…url=" + dest(v).split("?")[0]; al.push(m[1] + "=" + JSON.stringify(v.slice(0, 160))); }
    console.log("  HAM satır " + (i + 1) + ": " + al.join(" | "));
  });
}
(async () => { for (const s of process.argv.slice(2)) { try { await bak(s); } catch (e) { console.log("\n=== " + s + " === HATA: " + (e.message || e)); } } })();
