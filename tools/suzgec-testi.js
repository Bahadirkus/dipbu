/* Süzgeç dizini KESİNLİK testi: aynı süzgeç bir kez dizinle, bir kez dizinsiz (katalogun tamamı yüklenerek)
   çalıştırılır; ürün sayısı ve en ucuz 60 ürünün fiyat sırası birebir aynı olmalı.
   Gerekli: npm i --no-save jsdom  ·  KAT=<katalog klasörü> (içinde suzgec.js olmalı) */
const fs = require("fs"), path = require("path"), { JSDOM, requestInterceptor, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, ".."), KAT = process.env.KAT || "/tmp/katalog";
if (!fs.existsSync(path.join(KAT, "suzgec.js"))) { console.log("ATLANDI: " + KAT + "/suzgec.js yok"); process.exit(0); }
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function calis(url, dizinli) {
  const istenen = [];
  const yakala = requestInterceptor(req => {
    const u = String(req.url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    let p;
    if (u.startsWith("/data/katalog/")) { const ad = u.slice(14); istenen.push(ad); if (ad === "suzgec.js" && !dizinli) return new Response("", { status: 404 }); p = path.join(KAT, ad); }
    else p = path.join(ROOT, u.replace(/^\//, ""));
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return new Response("", { status: 404 });
    return new Response(fs.readFileSync(p), { headers: { "Content-Type": /\.css$/.test(u) ? "text/css" : "application/javascript" } });
  });
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), { url, runScripts: "dangerously", resources: { interceptors: [yakala] }, pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  const w = dom.window, d = w.document;
  await new Promise(r => w.addEventListener("load", r, { once: true }));
  const adet = () => ((d.querySelector(".fcount") || {}).textContent || "").replace(/[^\d]/g, "");
  // dosya sayısı ve yazan sayı 2,5 sn boyunca değişmeyene kadar bekle (en çok 90 sn)
  let son = "", sabit = 0;
  for (let i = 0; i < 180 && sabit < 5; i++) { await bekle(500); const s = istenen.length + "|" + adet() + "|" + d.querySelectorAll(".isk-k").length; if (s === son) sabit++; else { sabit = 0; son = s; } }
  const fiyat = [...d.querySelectorAll(".pcard")].slice(0, 60).map(a => (a.textContent.match(/([\d.]+(?:,\d+)?) TL\s*$/) || [])[1] || "?");
  const o = { adet: adet(), dosya: istenen.length, kart: d.querySelectorAll(".pcard").length, iskelet: d.querySelectorAll(".isk-k").length, fiyat };
  w.close(); return o;
}
(async () => {
  const B = "https://dipbu.app/?tum=1&";
  const durumlar = [["500 TL altı", "f=500"], ["L beden", "b=" + encodeURIComponent("g:L")], ["erkek", "k=erkek"], ["%50 ve üzeri", "i=50"],
    ["iki kategori", "u=" + encodeURIComponent("ayakkabi~bot")], ["en ucuz + 1000 TL altı", "s=ucuz&f=1000"], ["en pahalı + kadın", "s=pahali&k=kadin"],
    ["42 numara + erkek + en ucuz", "s=ucuz&k=erkek&b=" + encodeURIComponent("a:42")], ["marka: Nike", "m=Nike"]];
  let hata = 0;
  for (const [ad, q] of durumlar) {
    const a = await calis(B + q, true), b = await calis(B + q, false);
    const sirali = /s=/.test(q), ayniSayi = a.adet === b.adet && a.adet !== "", ayniSira = !sirali || a.fiyat.join() === b.fiyat.join();
    if (!ayniSayi || !ayniSira || a.iskelet) hata++;
    console.log((ayniSayi && ayniSira && !a.iskelet ? "TAMAM " : "HATA  ") + ad.padEnd(24) + " dizinli: " + a.adet + " ürün, " + a.dosya + " dosya · dizinsiz: " + b.adet + " ürün, " + b.dosya + " dosya" + (sirali ? " · sıra " + (ayniSira ? "aynı" : "FARKLI") : "") + (a.iskelet ? " · " + a.iskelet + " kart boş kaldı" : ""));
  }
  console.log(hata ? "SONUÇ: " + hata + " hata" : "SONUÇ: dizin ile tam katalog birebir aynı");
  process.exit(hata ? 1 : 0);
})();
