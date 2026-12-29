/* Her mağazadan N uygun ürünün fotoğrafı Cloudflare'den alınabiliyor ve küçültülebiliyor mu (.github/workflows/manken-olcum.yml, is: magaza).
   Model çağrılmaz; ürün başına 2 küçültme. Mağaza başına aynı anda tek istek. KATALOG: katalog klasörü · ADRES: wrangler dev --remote adresi · N */
import fs from "node:fs"; import path from "node:path"; import { giyilirRol } from "../../../api/giyilir.js";
const K = process.env.KATALOG, ADRES = process.env.ADRES || "http://127.0.0.1:8787", N = +(process.env.N || 6), KIM = { k: "kadin", e: "erkek", c: "cocuk" }, M = {};
for (const f of fs.readdirSync(K).filter(f => /^[a-z0-9]+-[a-z]+(-\d)?\.js$/.test(f))) { const w = {}; new Function("window", fs.readFileSync(path.join(K, f), "utf8"))(w);
  for (const [an, D] of Object.entries(w.KATALOG || {})) { const [s, p] = an.split("|"); for (const a of D.r) if (a[4] && giyilirRol(p, a[0], String(a[5] || "").split("").map(c => KIM[c]).filter(Boolean))) (M[s] ??= []).push({ img: D.ib + a[4], o: new URL(D.ub + a[3]).origin }); } }
// SET (ör. set-pullbear.json): henüz katalogda olmayan mağaza, yalnız test setindeki fotoğraflarla denenir
if (/^set-[a-z]+\.json$/.test(process.env.SET || "") && process.env.YALNIZ_SET) { for (const s of Object.keys(M)) delete M[s]; for (const x of JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "..", process.env.SET), "utf8"))) for (const u of x.urunler) (M[u.m] ??= []).push({ img: u.img, o: u.o }); }
const sonuc = await Promise.all(Object.keys(M).sort().map(async s => { const l = M[s], ay = {}; let ok = 0, n = 0;
  for (let i = 0; i < Math.min(N, l.length); i++) { const x = l[Math.floor((i + 0.61) * l.length / Math.min(N, l.length))]; n++; let y;
    try { y = await (await fetch(ADRES, { method: "POST", body: JSON.stringify(x) })).json(); } catch (e) { y = { al: "deneme sunucusu: " + e.message }; }
    if (y.al === "ok" && y.kucult === "ok") ok++; const k = [y.yer, y.al, y.tip, y.kucult, (y.durum || []).join("/")].filter(Boolean).join(" · "); ay[k] = (ay[k] || 0) + 1; await new Promise(r => setTimeout(r, 500)); }
  return { s, ok, n, ay }; }));
for (const r of sonuc) console.log("MAGAZA " + r.s + " " + r.ok + "/" + r.n + " " + JSON.stringify(r.ay));
if (sonuc.some(r => r.ok < r.n)) process.exitCode = 1;
