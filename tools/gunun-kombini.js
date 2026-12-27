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
const GK_KURAL = 7, ESKI = process.env.GK_ESKI || "";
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
    const we = {}; new Function("window", t)(we); eski = we.GUNUN_KOMBINI || null;
    // Kural değiştiyse yalnız bugünün kombini korunur (görseli hazır, belki paylaşıldı); yarından başlayarak hepsi yeni kuralla kurulur
    if (eski && eski.kural !== GK_KURAL) { const b = T.gun(0); eski = { gunler: { [b]: (eski.gunler || {})[b] || {} } }; }
    console.log(eski ? "önceki yayın okundu (" + Object.keys(eski.gunler || {}).length + " gün)" : "önceki yayın boş");
  } catch (e) { console.log("önceki yayın okunamadı: " + String(e && e.message || e).slice(0, 120)); }
  /* Kombin her gün sosyal medyada da paylaşılır. Önce yürürlükteki bir moda trendine dayanan kombin kurulur (tools/moda): yedi gün içinde ürün yinelenmez,
     toplam enCokTL'yi aşmaz, her parçada beden vardır, havaya uygundur. "moda" trendin kısa adı, "modaCumle" onu anlatan tek cümle, "trend" sözlükteki anahtardır. Yürürlükte trend
     yoksa ya da kurulamazsa Dipbu AI'ın kendi kurallarıyla kurulur ve "moda" yazılmaz. Bugünkü ve yarınki kombin değişmez (manken görselleri hazırdır);
     ancak ürünü satıştan kalkarsa, yarınki bir de sınırı aşarsa yeniden kurulur. */
  const { mevsimUygun } = require("./sosyal/sec"), AY = require("./sosyal/ayar").kombin, EN_COK = AY.hedefTL, DENEME = 150, kullanilan = { kadin: new Set(), erkek: new Set() };
  const toplam = k => k.parcalar.reduce((t, p) => t + p.f, 0), sorun = (k, cins, gun) => k.parcalar.filter(p => kullanilan[cins].has(p.u)).length * 2 + (toplam(k) > AY.enCokTL ? 15 : toplam(k) > EN_COK ? 3 : 0) + (mevsimUygun(k, gun) ? 0 : 5) + (k.parcalar.length < 3 ? 20 : 0);
  const MODA = require("./moda/moda"), KUR = require("./moda/kur"), SOZLUK = require("./moda/sozluk");
  let moda = {}; try { moda = JSON.parse(fs.readFileSync(process.env.MODA || path.join(ROOT, "data/moda.json"), "utf8")); } catch (e) { console.log("trend dosyası okunamadı: " + String(e.message).slice(0, 80)); }
  const hava = process.env.HAVA === "0" ? {} : await require("./moda/hava")();
  console.log("hava: " + (Object.entries(hava).map(([g, h]) => g.slice(5) + " " + h.ust + "°").join(", ") || "okunamadı, mevsime göre"));
  // Son 90 günün kombinleri (site indirmez): aynı kombin yinelenmez, trendler dönüşümlü gelir, ürün yedi gün içinde tekrar seçilmez
  const GECMIS = path.join(path.dirname(CIKTI), "gunun-kombini-gecmis.json"); let gecmis = [];
  if (ESKI) try { const g = ESKI.replace(/gunun-kombini\.js$/, "gunun-kombini-gecmis.json"); const j = JSON.parse(/^https?:/.test(g) ? await (await fetch(g + "?v=" + Date.now())).text() : fs.readFileSync(g, "utf8")); if (Array.isArray(j)) gecmis = j; } catch (e) { console.log("kombin geçmişi yok: yenisi başlar"); }
  gecmis = gecmis.filter(x => x && x.gun < T.gun(0) && x.gun >= T.gun(-90) && Array.isArray(x.u));
  const imza = l => l.slice().sort().join("|"), kayitlar = () => gecmis.concat(Object.values(gunler).flatMap(g => Object.values(g)).map(k => ({ gun: k.gun, cins: k.cins, trend: k.trend || "", tarif: k.tarif, u: k.parcalar.map(p => p.u), ad: k.parcalar.map(KUR.adKod) })));
  /* Mankende görseli gerçek ürünlere uymayan kombinler (api/manken.js gkMankenUret; GK_DENET: adres ya da dosya): o gün için başka kombin kurulur, sorunlu parça
     yeniden seçilmez. "ok" görseli hazır olanlardır: bugünün ya da yarının kombininin görseli hazır değilse yerine sonraki günlerden hazır olanı geçer
     (Bahadir, 25 Aralık 2026: günün kombini mankensiz olmaz). Okunamazsa kombinler olduğu gibi korunur. */
  let red = [], hazir = []; const DENET = process.env.GK_DENET || "";
  if (DENET) try { const j = JSON.parse(/^https?:/.test(DENET) ? await (await fetch(DENET, { signal: AbortSignal.timeout(15e3) })).text() : fs.readFileSync(DENET, "utf8")); red = (j.red || []).filter(x => x && Array.isArray(x.u)); hazir = (j.ok || []).filter(x => x && Array.isArray(x.u)); console.log("görseli hazır kombin: " + hazir.length + " · uymayan: " + red.length); } catch (e) { console.log("görsel denetimi okunamadı: " + String(e && e.message || e).slice(0, 100)); }
  const redMi = k => { const l = red.filter(x => x.gun === k.gun && x.cins === k.cins), i = imza(k.parcalar.map(p => p.u)); return l.length < 8 && l.some(x => imza(x.u) === i); }, kotu = new Set(red.flatMap(x => x.kotu || []));
  const hazirMi = k => !!k && hazir.some(x => x.cins === k.cins && imza(x.u) === imza(k.parcalar.map(p => p.u)));
  const kul = (cins, gun) => { const l = kayitlar(), yakin = l.filter(x => Math.abs(MODA.gunFark(gun, x.gun)) < 7), s = { u: new Set(yakin.flatMap(x => x.u).concat([...kotu])), ad: new Set(yakin.flatMap(x => x.ad || [])), trend: {}, tarif: {}, imza: new Set(l.concat(red).map(x => imza(x.u))) };
    yakin.filter(x => x.cins === cins && x.trend).forEach(x => { s.trend[x.trend] = (s.trend[x.trend] || 0) + 1; }); l.filter(x => x.cins === cins && x.trend && MODA.gunFark(gun, x.gun) < 28).forEach(x => { const t = x.trend + x.tarif; s.tarif[t] = (s.tarif[t] || 0) + 1; }); return s; };
  const trendli = async (cins, gun) => {
    // Bu hafta kullanılmamış trendlerden hedefe yakın (YAKIN) çıkan ilk kombin; öyle bir şey yoksa bulunanların en ucuzu
    const kl = kul(cins, gun), YAKIN = AY.hedefTL + 500; let en = null;
    for (const A of KUR.adaylar(SOZLUK, MODA.guncel(moda, gun), cins, gun, kl)) {
      if (en && kl.trend[A.s.id]) break;
      let y = null; while (Date.now() - t0 < 240e3) { y = KUR.sec(A, w, T, cins, gun, kl, hava[gun], AY.enCokTL, AY.hedefTL); if (y !== null) break; await bekle(100); }
      if (!y || !y.parcalar) { if (process.env.GK_AYRINTI) console.log("  elenen:", gun, cins, A.s.id + A.i, JSON.stringify(y)); continue; } y.mnk = T.mnk(y);
      if (y.parcalar.length >= 3 && y.mnk.length >= 3 && mevsimUygun(y, gun) && !kl.imza.has(imza(y.parcalar.map(p => p.u)))) { if (toplam(y) <= YAKIN) return y; if (!en || toplam(y) < toplam(en)) en = y; continue; }
      if (process.env.GK_AYRINTI) console.log("  elenen:", gun, cins, A.s.id + A.i, y.mnk.length < 3 ? "görsele uymuyor" : !mevsimUygun(y, gun) ? "mevsim" : "tekrar", y.parcalar.map(p => p.n).join(" | "));
    }
    return en; };
  // Önce korunacaklar yerine konur: yeni kombin, sonraki günlerin seçilmiş ürünlerini de kullanmasın
  for (let ek = 0; ek < GUN_SAYISI; ek++) { const gun = T.gun(ek); gunler[gun] = {};
    for (const cins of ["kadin", "erkek"]) {
      const E = eski && eski.gunler && eski.gunler[gun] && eski.gunler[gun][cins]; if (!E || !Array.isArray(E.parcalar) || E.parcalar.length < 3) continue;
      let g = null; while (Date.now() - t0 < 240e3) { g = T.gecerli(E); if (g !== null) break; await bekle(250); }
      if (!g || toplam(g) > AY.enCokTL || (ek > 1 && !MODA.guncel(moda, gun).some(t => t.id === g.trend && t.cins === cins))) continue;
      if (redMi(g)) { console.log(gun + " " + cins + ": görseli uymadı, yeniden kuruluyor (" + g.baslik + ")"); continue; }
      g.mnk = T.mnk(g); gunler[gun][cins] = g; korunan++;
    } }
  if (hazir.length) for (const ek of [0, 1]) for (const cins of ["kadin", "erkek"]) {
    const g = T.gun(ek), k = gunler[g][cins]; if (hazirMi(k)) continue;
    for (let n = ek + 1; n < GUN_SAYISI; n++) { const s = T.gun(n), y = gunler[s][cins]; if (!hazirMi(y) || !mevsimUygun(y, g)) continue;
      y.gun = g; gunler[g][cins] = y; if (k) { k.gun = s; gunler[s][cins] = k; } else delete gunler[s][cins]; console.log(g + " " + cins + ": görseli hazır kombin geçti (" + y.baslik + ", " + s + ")"); break; }
  }
  for (let ek = 0; ek < GUN_SAYISI; ek++) {
    const gun = T.gun(ek);
    for (const cins of ["kadin", "erkek"]) {
      let k = gunler[gun][cins] || null; const korundu = !!k; if (!k) k = await trendli(cins, gun);
      if (!k) {
        kul(cins, gun).u.forEach(u => kullanilan[cins].add(u));
        while (Date.now() - t0 < 240e3) { k = T.hazirla(cins, gun); if (k !== null) break; await bekle(250); }   // null: dizin ya da ürün dosyası iniyor
        if (k) {
          k.mnk = T.mnk(k); let s = sorun(k, cins, gun);
          for (let n = 1; s && n <= DENEME && Date.now() - t0 < 240e3; n++) {
            let y = null; while (Date.now() - t0 < 240e3) { y = T.hazirla(cins, gun, n); if (y !== null) break; await bekle(100); }
            if (!y) continue; y.mnk = T.mnk(y); const s2 = sorun(y, cins, gun); if (s2 < s) { k = y; s = s2; }
          }
          if (toplam(k) > AY.enCokTL) { console.log("UYARI: " + gun + " " + cins + " " + AY.enCokTL + " TL altında kombin yok, gösterilmiyor"); continue; }
          if (s) console.log("UYARI: " + gun + " " + cins + " kuralların hepsine uyan kombin bulunamadı (sorun puanı " + s + ")");
        }
      }
      if (!k || k.parcalar.length < 3) { console.log("UYARI: " + gun + " " + cins + " kurulamadı (" + (k ? k.parcalar.length + " parça" : "zaman aşımı") + ")"); continue; }
      k.mnk = T.mnk(k);
      gunler[gun][cins] = k;
      console.log(gun + " " + cins + (korundu ? " (korundu)" : "") + " · " + (k.trend ? "[" + k.trend + "] " : "[trendsiz] ") + k.baslik + " (" + k.k + (k.stil ? ", " + k.stil : "") + "): " + k.parcalar.map(p => p.pc.arama + " = " + p.b + " " + p.n).join(" | ") + " · " + toplam(k) + " TL");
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
  fs.writeFileSync(GECMIS, JSON.stringify(kayitlar()));
  console.log("yazıldı: " + path.relative(ROOT, CIKTI) + " · " + dolu + "/" + GUN_SAYISI + " gün · " + korunan + " kombin korundu · " + Math.round(fs.statSync(CIKTI).size / 1024) + " KB" + (hatalar.length ? " · JS hataları: " + hatalar.join(" · ") : ""));
  process.exit(0);
})().catch(e => { bos(String(e && e.message || e)); process.exit(1); });
