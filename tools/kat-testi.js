/* "Tüm ürünler" listesini gerçek tarayıcı gibi çalıştırıp ölçer (jsdom).
   Katalog parçaları yerel kopyadan (/tmp/katalog) verilir. Ölçülenler: istenen dosya sayısı,
   yazan ürün sayısı, kart sayısı, listenin sırasının parça geldikçe bozulup bozulmadığı. */
/* Gerekli: npm i --no-save jsdom  ·  katalog parçaları: mkdir -p /tmp/katalog && git archive origin/katalog | tar -x -C /tmp/katalog */
const fs = require("fs"), path = require("path"), { JSDOM, requestInterceptor, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, ".."), KAT = "/tmp/katalog";
const istenen = [];
const yakala = requestInterceptor(req => {
  const u = String(req.url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
  let p = null;
  if (u.startsWith("/data/katalog/")) { istenen.push(u.slice(14)); p = path.join(KAT, u.slice(14)); }
  else p = path.join(ROOT, u.replace(/^\//, ""));
  const tip = /\.css$/.test(u) ? "text/css" : /\.(png|svg|jpg|webp|ico)$/.test(u) ? "image/png" : "application/javascript";
  if (!p || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return new Response("", { status: 404 });
  return new Response(fs.readFileSync(p), { headers: { "Content-Type": tip } });
});
const vc = new VirtualConsole();
const hatalar = [];
vc.on("jsdomError", e => hatalar.push(String(e.message).slice(0, 160)));
vc.on("error", (...a) => hatalar.push(a.map(String).join(" ").slice(0, 160)));
if (!fs.existsSync(KAT)) { console.log("KATALOG YOK: önce `git archive origin/katalog | tar -x -C /tmp/katalog` ile parçaları indir"); process.exit(0); }
const bekle = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), {
    url: "https://dipbu.app/?tum=1", runScripts: "dangerously", resources: { interceptors: [yakala] }, pretendToBeVisual: true, virtualConsole: vc
  });
  const w = dom.window, d = w.document;
  await new Promise(r => w.addEventListener("load", r, { once: true }));
  await bekle(1500);
  const say = () => d.querySelectorAll(".pcard").length;
  const sira = () => [...d.querySelectorAll(".pcard")].slice(0, 12).map(a => a.dataset.pu || "");
  const adet = () => ((d.querySelector(".fcount") || {}).textContent || "").trim();
  const daha = () => ((d.querySelector("[data-more]") || {}).textContent || "").trim();
  const yukleniyor = () => !!d.querySelector(".yukleniyor");
  const olc = et => ({ et, dosya: istenen.length, kart: say(), adet: adet(), daha: daha(), yukleniyor: yukleniyor(), ilk12: sira() });
  const a1 = olc("açılış");
  await bekle(2500); const a2 = olc("2,5 sn sonra");
  await bekle(2500); const a3 = olc("5 sn sonra");
  await bekle(4000); const a4 = olc("9 sn sonra");
  const ayni = (x, y) => { const n = Math.min(x.length, y.length); for (let i = 0; i < n; i++) if (x[i] !== y[i]) return i; return -1; };
  console.log(JSON.stringify({
    hatalar: hatalar.slice(0, 4),
    olcumler: [a1, a2, a3, a4].map(o => ({ et: o.et, dosya: o.dosya, kart: o.kart, adet: o.adet, daha: o.daha, yukleniyor: o.yukleniyor })),
    siraBozulma: { "1→2": ayni(a1.ilk12, a2.ilk12), "2→3": ayni(a2.ilk12, a3.ilk12), "3→4": ayni(a3.ilk12, a4.ilk12) },
    toplamDosya: istenen.length, ilkDosyalar: istenen.slice(0, 10)
  }, null, 1));
  w.close();
})();
