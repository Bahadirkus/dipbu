"use strict";   // geçici tanı (geri alınacak): sepeti tutan ve tutmayan Linens sayfaları
const path = require("path"), { pathToFileURL } = require("url"), UA = "DipbuBot/1.0 (+https://dipbu.app)", fs = require("fs");
(async () => {
  const A = await import(pathToFileURL(path.join(__dirname, "..", "..", "api", "anlik.js")).href), w = {}, D = process.argv[2];
  for (const f of fs.readdirSync(D)) if (/\.js$/.test(f) && !/^(index|suzgec|adlar|gizli|renk-)/.test(f)) new Function("window", fs.readFileSync(path.join(D, f), "utf8"))(w);
  const U = []; for (const k in w.KATALOG) if (k.startsWith("linens|")) for (const a of w.KATALOG[k].r) U.push(w.KATALOG[k].ub + a[3]);
  const al = u => fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "tr-TR,tr;q=0.9" }, signal: AbortSignal.timeout(30000) });
  const r0 = await al("https://www.linens.com.tr/robots.txt"); if (r0.status !== 200) return console.log("robots", r0.status); const rb = await r0.text();
  for (const s of ["-p-267", "-p-1007", "-p-18048", "-p-29"]) { const u = U.find(x => x.endsWith(s)); if (!u) { console.log("yok", s); continue; } if (!A.robotIzin(rb, new URL(u).pathname)) continue;
    await new Promise(r => setTimeout(r, 2000)); const r = await al(u); console.log("\n== " + s, r.status, r.url, "yaş", r.headers.get("age"), r.headers.get("cache-control"), r.headers.get("x-nextjs-cache"), r.headers.get("date")); if (r.status !== 200) break;
    const h = await r.text(), v = A.sayfaOku(h), et = v.now.toLocaleString("tr-TR", { minimumFractionDigits: 2 }) + " TL", g = h.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, ""); const i = g.indexOf(et.replace(" TL", ""));
    console.log("HTML:", g.slice(Math.max(0, i - 900), i + 900).replace(/\s+/g, " "));
    const m = h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/), N = JSON.parse(m[1]), P = N.props.pageProps, p = P.product; console.log("ANAHTAR:", Object.keys(P).join(","), "| build", N.buildId, N.gsp, N.gssp);
    const l = []; (function gez(o, y) { if (o && typeof o === "object") { for (const k in o) if (!/^(relatedVariants|relatedProducts|allCategorySlugs|pictures|categories)$/.test(k)) gez(o[k], y + "." + k); } else if (o !== null && o !== "" && o !== 0 && o !== false) l.push(y + "=" + String(o).slice(0, 90)); })({ sectionGroupedTexts: p.sectionGroupedTexts, showcaseGroups: p.showcaseGroups, icons: p.icons, badges: p.badges, price: p.price, prices: p.prices, updatedAt: p.updatedAt, stock: p.totalStock, sku: p.sku, erp: p.erpCode, cat: [p.itemCategory1, p.itemCategory2, p.itemCategory3], vars: p.variants }, ""); console.log("VERİ:\n " + l.slice(0, 110).join("\n "));
  }
})().catch(e => { console.log("HATA", e); process.exit(1); });
