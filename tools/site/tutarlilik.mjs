/* Yayın sürerken açık uygulama ve yeni ziyaretçi gibi davranır: yeniyi gösteren dosya gelince gösterdiği dosya da yeni mi?
   node tools/site/tutarlilik.mjs <site> <işaret>   (işaret: yeni paketin dosyalarına yazılmış iz). Durdurmak için: /tmp/dur */
import fs from "node:fs"; import https from "node:https";
const [, , SITE, IZ] = process.argv, al = y => new Promise(b => { const q = https.get(SITE + y, { agent: false }, r => { let g = ""; r.on("data", x => g += x); r.on("end", () => b({ s: r.statusCode, y: g.includes(IZ) })); }); q.on("error", () => b({ s: 0, y: false })); });
const S = { istek: 0, hata: 0, yeniVeri: 0, eskiListe: 0, yeniListe: 0, eskiKatalog: 0, yeniSayfa: 0, eskiKod: 0 };
const say = async y => { const r = await al(y); S.istek++; if (r.s !== 200) S.hata++; return r.y; };
await Promise.all(Array.from({ length: 10 }, async () => { while (!fs.existsSync("/tmp/dur")) {
  if (await say("/data/yenileme.json?t=" + Date.now())) { S.yeniVeri++; if (!await say("/data/products.js?v=" + IZ)) S.eskiListe++; }
  if (await say("/data/products.js")) { S.yeniListe++; if (!await say("/data/katalog/sporthink-pijama.js?v=" + IZ)) S.eskiKatalog++; }
  if (await say("/")) { S.yeniSayfa++; if (!await say("/assets/app.js?v=" + IZ)) S.eskiKod++; }
} }));
console.log("TUTARLILIK", JSON.stringify(S)); process.exit(S.hata || S.eskiListe || S.eskiKatalog || S.eskiKod ? 1 : 0);
