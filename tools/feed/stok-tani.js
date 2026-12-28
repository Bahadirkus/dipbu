/* Elle tanı (feed-tani.yml, stok=1): yayındaki katalogdan mağaza başına örnek ürünlerin sayfası okunur, "stokta yok" diyen ve fiyatı tutmayan sayılır.
   Hiçbir şey yazmaz. Önce tek bedeni kalanlar (tükenmesi en olası olan). Dürüst kimlik, robots.txt, istekler arası en az 1,5 sn, engelde durur.
   Kullanım: node tools/feed/stok-tani.js <katalog klasörü> <mağaza...>   ORNEK=40 */
"use strict";
const fs = require("fs"), path = require("path"), { pathToFileURL } = require("url"), UA = "DipbuBot/1.0 (+https://dipbu.app)";
const [DIR, ...istenen] = process.argv.slice(2), N = +process.env.ORNEK || 40, bekle = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const A = await import(pathToFileURL(path.join(__dirname, "..", "ortak", "sayfa-oku.mjs")).href), w = {};
  for (const f of fs.readdirSync(DIR)) if (/\.js$/.test(f) && !/^(index|suzgec|adlar|gizli|renk-)/.test(f)) new Function("window", fs.readFileSync(path.join(DIR, f), "utf8"))(w);
  const L = {}; for (const k in w.KATALOG) { const s = k.split("|")[0], d = w.KATALOG[k]; for (const a of d.r) if (!/#/.test(a[3])) (L[s] = L[s] || []).push({ u: d.ub + a[3], now: a[1], et: a[12] || 0, sz: a[6] || [] }); }
  const al = u => fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "tr-TR,tr;q=0.9" }, signal: AbortSignal.timeout(30000) });
  await Promise.all(istenen.filter(s => A.MAGAZA[s] && L[s]).map(async s => {
    const o = { tek: 0, cok: 0, tekYok: 0, cokYok: 0, kalkmis: 0, bos: 0, pahali: 0, ucuz: 0 }, not = [];
    try {
      const sec = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.floor(i * l.length / n)]), T = L[s].filter(x => x.sz.length === 1), C = L[s].filter(x => x.sz.length > 1);
      const r0 = await al("https://" + A.MAGAZA[s] + "/robots.txt"); if (r0.status !== 200 && r0.status !== 404) { console.log(s + ": robots.txt " + r0.status + ", okunmadı"); return; } const rb = r0.status === 200 ? await r0.text() : "";
      for (const x of sec(T, N).concat(sec(C, Math.ceil(N / 2)))) {
        const y = new URL(x.u), tek = x.sz.length === 1; if (!A.robotIzin(rb, y.pathname + y.search)) continue;
        await bekle(1500); const r = await al(x.u); if ([401, 403, 406, 429, 503].includes(r.status)) { not.push("DURDU " + r.status); break; }
        o[tek ? "tek" : "cok"]++; if (r.status === 404 || r.status === 410) { o.kalkmis++; not.push("kalkmış " + x.u); continue; }
        const h = await r.text(), v = A.sayfaOku(h), bd = /[?&]integration_size/.test(r.url || ""), ayri = r.url && new URL(r.url).pathname !== y.pathname; if (!v || ayri && !bd) { o.bos++; continue; }
        if (!v.stok) { if (!bd || tek) { o[tek ? "tekYok" : "cokYok"]++; not.push("stokta yok [" + x.sz.join() + "] " + x.now + " " + r.url); } continue; }
        const sf = A.sepetFiyati(s, h, v.now), p = sf ? sf[0] : v.now; if (Math.abs(p - x.now) > 1) { o[p > x.now ? "pahali" : "ucuz"]++; not.push("fiyat bizde " + x.now + (x.et ? "/" + x.et : "") + " sayfada " + p + " " + x.u); }
      }
    } catch (e) { not.push("HATA " + String((e.cause && e.cause.code) || e.message)); }
    console.log(s + " " + JSON.stringify(o) + " (katalogda tek bedenli " + L[s].filter(x => x.sz.length === 1).length + ")" + not.map(n => "\n    " + n).join(""));
  }));
})().catch(e => { console.log("HATA", e); process.exit(1); });
