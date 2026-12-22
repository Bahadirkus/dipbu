/* Yeni sürüm bütün isteklere ne zaman ulaşıyor? Her istek yeni bağlantıyla. node yayilma.mjs <site> <yeni içerik> <saniye> */
import https from "node:https";
const [, , SITE, YENI, SURE] = process.argv, bas = Date.now(), k = [], uyu = ms => new Promise(r => setTimeout(r, ms));
const iste = (u, agent) => new Promise(b => { const q = https.get(u, { agent }, r => { let g = ""; r.on("data", x => g += x); r.on("end", () => b({ s: r.statusCode, y: g.trim() === YENI, c: (r.headers["cf-ray"] || "").split("-")[1], o: r.headers["cf-cache-status"] || "-", a: r.headers.age || "-" })); }); q.on("error", () => b({ s: 0 })); q.setTimeout(8000, () => q.destroy()); });
await Promise.all(Array.from({ length: 12 }, async (_, n) => { const acik = n < 4 ? new https.Agent({ keepAlive: true }) : false; for (let i = n; Date.now() - bas < SURE * 1000; i += 12) { const t = Date.now(), r = await iste(SITE + "/data/yayilma-" + i % 40 + ".txt" + (n % 2 ? "?v=" + YENI : ""), acik); k.push({ ...r, t, acik: !!acik, soru: n % 2 }); await uyu(150); } }));
k.sort((a, b) => a.t - b.t); const ilk = k.find(x => x.y); if (!ilk) { console.log("yeni sürüm hiç gelmedi"); process.exit(0); }
const eski = k.filter(x => !x.y && x.t > ilk.t), son = eski[eski.length - 1], dag = {};
eski.forEach(x => { const s = Math.floor((x.t - ilk.t) / 5000) * 5; dag[s] = (dag[s] || 0) + 1; });
console.log("YAYILMA ilk yeni:", new Date(ilk.t).toISOString().slice(11, 19), "| sonra istek:", k.filter(x => x.t > ilk.t).length, "| eski gelen:", eski.length, "| son eski:", son ? ((son.t - ilk.t) / 1000).toFixed(1) + " sn sonra" : "-", "| 200 dışı:", k.filter(x => x.s !== 200 && x.t > ilk.t).length, "| 5 sn'lik dağılım:", JSON.stringify(dag));
const say = f => JSON.stringify(eski.reduce((o, x) => (o[f(x)] = (o[f(x)] || 0) + 1, o), {})); console.log("  eski olanlar: konum", say(x => x.c), "önbellek", say(x => x.o), "age", say(x => x.a), "açık bağlantı", say(x => x.acik), "sorgulu", say(x => x.soru));
