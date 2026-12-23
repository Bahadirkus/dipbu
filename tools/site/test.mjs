/* tools/site/worker.js adres kuralları, depodaki dosyalarla ve ağsız: node tools/site/test.mjs */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."), W = (await import("data:text/javascript;base64," + fs.readFileSync(path.join(KOK, "tools/site/worker.js")).toString("base64"))).default;
let kalan = 0; const bak = (ad, ok, ay) => { if (!ok) kalan++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok ? "" : "  " + JSON.stringify(ay))); };
const EK = { "/k/12.html": "gönderi" }, ASSETS = { fetch: async r => { const y = decodeURIComponent(new URL(r.url).pathname), p = path.join(KOK, y); const g = EK[y] || (fs.existsSync(p) && fs.statSync(p).isFile() ? fs.readFileSync(p, "utf8") : null);
  return g === null ? new Response("", { status: 404 }) : new Response(r.method === "HEAD" ? null : g, { headers: { "content-type": "text/html; charset=utf-8", etag: '"e"' } }); } };
const al = async (y, o) => { const r = await W.fetch(new Request("https://dipbu.app" + y, o), { ASSETS }); return { d: r.status, g: await r.text(), h: r.headers }; };
const a = await al("/k/AYSE?utm=ig"), ana = fs.readFileSync(path.join(KOK, "index.html"), "utf8");
bak("davet bağlantısı 200, ana sayfanın başlığı ve görseliyle; kendi adresini taşır, aramaya girmez", a.d === 200 && /<head>\s*<base href="\/">/.test(a.g) && /og:title" content="Dipbu'da buldum/.test(a.g) && /og:image" content="https:\/\/dipbu\.app\/assets\//.test(a.g) && a.g.includes('og:url" content="https://dipbu.app/k/AYSE"') && a.h.get("x-robots-tag") === "noindex" && a.g.length > ana.length, [a.d, a.g.slice(0, 300)]);
bak("davet bağlantısı HEAD: 200, gövdesiz", (x => x.d === 200 && !x.g)(await al("/k/ayse", { method: "HEAD" })));
bak("gönderi sayfası kendi dosyasıyla", (x => x.d === 200 && x.g === "gönderi")(await al("/k/12")));
for (const y of ["/k/9999", "/k/a", "/k/AYSE/x", "/k/%3Cb%3E", "/k/" + "a".repeat(25), "/yok-boyle", "/yok/boyle.js", "/K/AYSE"]) { const r = await al(y); bak("olmayan adres 404 kalır: " + y.slice(0, 30), r.d === 404 && /Sayfa bulunamadı/.test(r.g), r.d); }
bak("ana sayfa ve kısa adres değişmedi", (await al("/")).g === ana && (await al("/ara")).d === 200);
bak("POST 405", (await al("/k/AYSE", { method: "POST" })).d === 405);
console.log(kalan ? kalan + " test kaldı" : "hepsi geçti"); process.exit(kalan ? 1 : 0);
