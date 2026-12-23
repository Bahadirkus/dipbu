/* Günün kombini: bugünden başlayarak 7 gün için kadın ve erkek kombini → data/gunun-kombini.js
   Kombin uygulamanın kendi kurallarıyla (Dipbu AI'ın yerel planı, kombinBul, kombinSec) bütün katalogla kurulur: site jsdom'da
   açılır, DIPBU_TEST.gk.hazirla(cins, gün) çağrılır. Herkes aynı gün aynı kombini görür; ana sayfa katalogu indirmez.
   Yayın iş akışında testlerden sonra çalışır (.github/workflows/yayin.yml); kurulamazsa yayın durmaz, bölüm görünmez.
   Gerekli: jsdom · KAT=<katalog klasörü> (varsayılan data/katalog) */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), KAT = process.env.KAT || path.join(ROOT, "data/katalog"), CIKTI = process.env.CIKTI || path.join(ROOT, "data/gunun-kombini.js");
let J; try { J = require("jsdom"); } catch (e) { fs.writeFileSync(CIKTI, "window.GUNUN_KOMBINI = { gunler: {} };\n"); console.log("ATLANDI: jsdom kurulu değil (boş dosya yazıldı)"); process.exit(0); }
const { JSDOM, requestInterceptor, VirtualConsole } = J;
const GUN_SAYISI = 7, bekle = ms => new Promise(r => setTimeout(r, ms));
/* Önceki yayının dosyası (GK_ESKI: adres ya da dosya yolu). Bir günün kombini ürünleri hâlâ satıştaysa korunur: gün boyu
   aynı kombin ve aynı manken görseli (sistem görseli bir kez üretir). Kombin kuralları değişince GK_KURAL artırılır;
   eski dosya başka kuralla kurulduysa korunmaz. */
const GK_KURAL = 4, ESKI = process.env.GK_ESKI || "";
// Kurulamazsa boş dosya yazılır: site dosyayı bulur (404 yok), "Günün kombini" bölümü görünmez
const bos = neden => { console.log("HATA: " + neden + " (boş dosya yazıldı)"); fs.writeFileSync(CIKTI, "/* Günün kombini kurulamadı: " + String(neden).replace(/\*\//g, "") + " */\nwindow.GUNUN_KOMBINI = { at: \"" + new Date().toISOString() + "\", gunler: {} };\n"); };

(async () => {
  if (!fs.existsSync(path.join(KAT, "index.js"))) { bos("katalog yok (" + KAT + ")"); process.exit(0); }
  const hatalar = [];
  const yakala = requestInterceptor(req => {
    const u = String(req.url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    const p = u.startsWith("/data/katalog/") ? path.join(KAT, u.slice(14)) : path.join(ROOT, u.replace(/^\//, ""));
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return new Response("", { status: 404 });
    return new Response(fs.readFileSync(p), { headers: { "Content-Type": "application/javascript" } });
  });
  const vc = new VirtualConsole(); vc.on("jsdomError", e => { const m = String(e && e.message || e); if (!/Not implemented/.test(m)) hatalar.push(m.slice(0, 200)); });
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "ai.html"), "utf8"), { url: "https://dipbu.app/ai", runScripts: "dangerously", resources: { interceptors: [yakala] },
    pretendToBeVisual: true, virtualConsole: vc,
    beforeParse: w => { w.DIPBU_TEST = {}; w.GUNUN_KOMBINI = { gunler: {} }; w.localStorage.clear(); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) }); } });
  const w = dom.window;
  await new Promise(r => w.addEventListener("load", r, { once: true }));
  const T = w.DIPBU_TEST.gk, gunler = {}, t0 = Date.now();
  let eski = null, korunan = 0;
  if (ESKI) try {
    const t = /^https?:/.test(ESKI) ? await (await fetch(ESKI + (ESKI.includes("?") ? "&" : "?") + "v=" + Date.now())).text() : fs.readFileSync(ESKI, "utf8");
    const we = {}; new Function("window", t)(we); eski = we.GUNUN_KOMBINI && we.GUNUN_KOMBINI.kural === GK_KURAL ? we.GUNUN_KOMBINI : null;
    console.log(eski ? "önceki yayın okundu (" + Object.keys(eski.gunler || {}).length + " gün)" : "önceki yayın başka kuralla kurulmuş: yeniden kurulacak");
  } catch (e) { console.log("önceki yayın okunamadı: " + String(e && e.message || e).slice(0, 120)); }
  for (let ek = 0; ek < GUN_SAYISI; ek++) {
    const gun = T.gun(ek); gunler[gun] = {};
    for (const cins of ["kadin", "erkek"]) {
      let k = null, korundu = false;
      const E = eski && eski.gunler && eski.gunler[gun] && eski.gunler[gun][cins];
      if (E && Array.isArray(E.parcalar) && E.parcalar.length >= 3) {
        let g = null; while (Date.now() - t0 < 240e3) { g = T.gecerli(E); if (g !== null) break; await bekle(250); }
        if (g) { k = g; korundu = true; korunan++; }
      }
      if (!k) while (Date.now() - t0 < 240e3) { k = T.hazirla(cins, gun); if (k !== null) break; await bekle(250); }   // null: dizin ya da ürün dosyası iniyor
      if (!k || k.parcalar.length < 3) { console.log("UYARI: " + gun + " " + cins + " kurulamadı (" + (k ? k.parcalar.length + " parça" : "zaman aşımı") + ")"); continue; }
      k.mnk = T.mnk(k);
      gunler[gun][cins] = k;
      console.log(gun + " " + cins + (korundu ? " (korundu)" : "") + " · " + k.baslik + " (" + k.k + (k.stil ? ", " + k.stil : "") + "): " + k.parcalar.map(p => p.pc.arama + " = " + p.b + " " + p.n).join(" | "));
    }
  }
  /* Sosyal medyada paylaşılan gönderilerin kalıcı sayfaları (tools/sosyal/sayfa.js, "sosyal" dalı): son 30 gönderinin fiyatları bu
     katalogla tazelenir, satıştan kalkan parça işaretlenir. Süre dolarsa paylaşıldığı günkü fiyat ve tarihi kalır. */
  if (process.env.SAYFA && fs.existsSync(process.env.SAYFA)) {
    const D = process.env.SAYFA, l = fs.readdirSync(D).filter(f => /^\d+\.json$/.test(f)).sort((a, b) => parseInt(b) - parseInt(a)).slice(0, 30), t1 = Date.now(); let taze = 0;
    for (const f of l) {
      const G = JSON.parse(fs.readFileSync(path.join(D, f), "utf8")), yeni = [];
      for (const p of G.parcalar) { let t = null; while (Date.now() - t1 < 120e3) { t = T.parca(p); if (t !== null) break; await bekle(100); } if (t === null) break; yeni.push(t || Object.assign({}, p, { yok: 1 })); }
      if (yeni.length === G.parcalar.length) { G.parcalar = yeni; G.taze = 1; fs.writeFileSync(path.join(D, f), JSON.stringify(G)); taze++; }
    }
    console.log("paylaşılan gönderiler: " + taze + "/" + l.length + " tazelendi");
  }
  const dolu = Object.values(gunler).filter(g => g.kadin && g.erkek).length;
  if (!dolu) { bos("hiç kombin kurulamadı" + (hatalar.length ? " · " + hatalar.join(" · ") : "")); process.exit(1); }
  fs.writeFileSync(CIKTI, "/* Günün kombini: tools/gunun-kombini.js yazar, elle düzenlenmez. Kombin yayın anındaki katalogla kurulur;\n" +
    "   fiyat ve stok mağazada değişebilir (\"Kombini aç\" ürünleri güncel katalogla yeniden bulur). */\n" +
    "window.GUNUN_KOMBINI = " + JSON.stringify({ at: new Date().toISOString(), kural: GK_KURAL, gunler }) + ";\n");
  console.log("yazıldı: " + path.relative(ROOT, CIKTI) + " · " + dolu + "/" + GUN_SAYISI + " gün · " + korunan + " kombin korundu · " + Math.round(fs.statSync(CIKTI).size / 1024) + " KB" + (hatalar.length ? " · JS hataları: " + hatalar.join(" · ") : ""));
  process.exit(0);
})().catch(e => { bos(String(e && e.message || e)); process.exit(1); });
