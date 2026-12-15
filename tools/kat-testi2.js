/* Sayfalama ve süzgeç yolu: dosya sayısı, kart sayısı, sıra kararlılığı. */
/* Gerekli: npm i --no-save jsdom  ·  katalog parçaları: mkdir -p /tmp/katalog && git archive origin/katalog | tar -x -C /tmp/katalog */
const fs = require("fs"), path = require("path"), { JSDOM, requestInterceptor, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, ".."), KAT = "/tmp/katalog";
function kur(url) {
  const istenen = [];
  const yakala = requestInterceptor(req => {
    const u = String(req.url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    let p = null;
    if (u.startsWith("/data/katalog/")) { istenen.push(u.slice(14)); p = path.join(KAT, u.slice(14)); }
    else p = path.join(ROOT, u.replace(/^\//, ""));
    if (!p || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return new Response("", { status: 404 });
    return new Response(fs.readFileSync(p), { headers: { "Content-Type": /\.css$/.test(u) ? "text/css" : "application/javascript" } });
  });
  const vc = new VirtualConsole(); const hatalar = [];
  vc.on("jsdomError", e => { const m = String(e.message); if (!/scrollTo/.test(m)) hatalar.push(m.slice(0, 140)); });
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), {
    url: url, runScripts: "dangerously", resources: { interceptors: [yakala] }, pretendToBeVisual: true, virtualConsole: vc
  });
  return { dom, istenen, hatalar };
}
if (!fs.existsSync(KAT)) { console.log("KATALOG YOK: önce `git archive origin/katalog | tar -x -C /tmp/katalog` ile parçaları indir"); process.exit(0); }
const bekle = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const out = {};
  // A) sayfalama
  {
    const { dom, istenen, hatalar } = kur("https://dipbu.app/?tum=1");
    const w = dom.window, d = w.document;
    await new Promise(r => w.addEventListener("load", r, { once: true })); await bekle(2500);
    const pu = () => [...d.querySelectorAll(".pcard")].map(a => a.dataset.pu || "");
    const adet = () => ((d.querySelector(".fcount") || {}).textContent || "").trim();
    out.sayfalama = []; let onceki = pu();
    out.sayfalama.push({ adim: 0, kart: onceki.length, dosya: istenen.length, adet: adet() });
    for (let i = 1; i <= 5; i++) {
      const b = d.querySelector("[data-more]"); if (!b) { out.sayfalama.push({ adim: i, not: "düğme yok" }); break; }
      b.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await bekle(1500);
      const simdi = pu(); let bozuk = -1;
      for (let j = 0; j < Math.min(onceki.length, simdi.length); j++) if (onceki[j] !== simdi[j]) { bozuk = j; break; }
      out.sayfalama.push({ adim: i, kart: simdi.length, dosya: istenen.length, adet: adet(), onekBozulma: bozuk });
      onceki = simdi;
    }
    out.hatalarA = hatalar.slice(0, 3); w.close();
  }
  // B) süzgeçli (500 TL altı): katalogun tamamı gerekir
  {
    const { dom, istenen, hatalar } = kur("https://dipbu.app/?tum=1&f=500");
    const w = dom.window, d = w.document;
    await new Promise(r => w.addEventListener("load", r, { once: true })); await bekle(3000);
    const al = () => ({ kart: d.querySelectorAll(".pcard").length, dosya: istenen.length, adet: ((d.querySelector(".fcount") || {}).textContent || "").trim(), yuk: !!d.querySelector(".yukleniyor") });
    out.suzgec = [al()]; await bekle(5000); out.suzgec.push(al()); await bekle(8000); out.suzgec.push(al());
    out.hatalarB = hatalar.slice(0, 3); w.close();
  }
  console.log(JSON.stringify(out, null, 1));
})();
