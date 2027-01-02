/* Günün kombini: yalnız bugünün kadın ve erkek kombini → data/gunun-kombini.js. Önceden hazırlanmaz: her gün gece fiyat güncellemesinden sonraki
   ilk yayında, o anki stok ve fiyatla kurulur (Bahadir, 27 Aralık 2026).
   Kombin uygulamanın kendi kurallarıyla (Dipbu AI'ın yerel planı, kombinBul, kombinSec) bütün katalogla kurulur: site jsdom'da
   açılır, DIPBU_TEST.gk.hazirla(cins, gün) çağrılır. Herkes aynı gün aynı kombini görür; ana sayfa katalogu indirmez.
   Yayın iş akışında testlerden sonra çalışır (.github/workflows/yayin.yml); kurulamazsa yayın durmaz, bölüm görünmez.
   Gerekli: jsdom · KAT=<katalog klasörü> (varsayılan data/katalog) */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), KAT = process.env.KAT || path.join(ROOT, "data/katalog"), CIKTI = process.env.CIKTI || path.join(ROOT, "data/gunun-kombini.js");
let J; try { J = require("jsdom"); } catch (e) { fs.writeFileSync(CIKTI, "window.GUNUN_KOMBINI = { gunler: {} };\n"); console.log("ATLANDI: jsdom kurulu değil (boş dosya yazıldı)"); process.exit(0); }
const { JSDOM, requestInterceptor, VirtualConsole } = J;
const ADAY = 3, SABAH = 8, bekle = ms => new Promise(r => setTimeout(r, ms));
/* Önceki yayının dosyası (GK_ESKI: adres ya da dosya yolu): günün kombini gün boyu aynı kalır. Kombin kuralları değişince GK_KURAL artırılır;
   görseli onaylanmamış kombin o zaman yeniden kurulur. */
const GK_KURAL = 12, ESKI = process.env.GK_ESKI || "";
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
  const BUGUN = T.gun(0), DUN = T.gun(-1), adaylar = { kadin: [], erkek: [] }; let eski = null, korunan = 0, yeniKural = false;
  if (ESKI) try {
    const t = /^https?:/.test(ESKI) ? await (await fetch(ESKI + (ESKI.includes("?") ? "&" : "?") + "v=" + Date.now())).text() : fs.readFileSync(ESKI, "utf8");
    const we = {}; new Function("window", t)(we); eski = we.GUNUN_KOMBINI || null;
    yeniKural = !!eski && eski.kural !== GK_KURAL;
    console.log(eski ? "önceki yayın okundu (" + Object.keys(eski.gunler || {}).length + " gün)" : "önceki yayın boş");
  } catch (e) { console.log("önceki yayın okunamadı: " + String(e && e.message || e).slice(0, 120)); }
  /* Kombin her gün sosyal medyada da paylaşılır. Önce yürürlükteki bir moda trendine dayanan kombin kurulur (tools/moda): yedi gün içinde ürün yinelenmez,
     toplam enCokTL'yi aşmaz, her parçada beden vardır, havaya uygundur. "moda" trendin kısa adı, "modaCumle" onu anlatan tek cümle, "trend" sözlükteki anahtardır. Yürürlükte trend
     yoksa ya da kurulamazsa Dipbu AI'ın kendi kurallarıyla kurulur ve "moda" yazılmaz. */
  const { mevsimUygun } = require("./sosyal/sec"), AY = require("./sosyal/ayar").kombin, EN_COK = AY.hedefTL, DENEME = 150, kullanilan = { kadin: new Set(), erkek: new Set() };
  const toplam = k => T.topla(k.parcalar), sorun = (k, cins, gun) => k.parcalar.filter(p => kullanilan[cins].has(p.u)).length * 2 + (toplam(k) > AY.enCokTL ? 15 : toplam(k) > EN_COK ? 3 : 0) + (mevsimUygun(k, gun) ? 0 : 5) + (k.parcalar.length < 3 ? 20 : 0) + (KUR.disli(k, gun) ? 0 : 10);
  const MODA = require("./moda/moda"), KUR = require("./moda/kur"), SOZLUK = require("./moda/sozluk");
  let moda = {}; try { moda = JSON.parse(fs.readFileSync(process.env.MODA || path.join(ROOT, "data/moda.json"), "utf8")); } catch (e) { console.log("trend dosyası okunamadı: " + String(e.message).slice(0, 80)); }
  const hava = process.env.HAVA === "0" ? {} : await require("./moda/hava")();
  console.log("hava: " + (Object.entries(hava).map(([g, h]) => g.slice(5) + " " + h.ust + "°").join(", ") || "okunamadı, mevsime göre"));
  // Son 90 günün kombinleri (site indirmez): aynı kombin yinelenmez, trendler dönüşümlü gelir, ürün yedi gün içinde tekrar seçilmez
  const GECMIS = path.join(path.dirname(CIKTI), "gunun-kombini-gecmis.json"); let gecmis = [];
  if (ESKI) try { const g = ESKI.replace(/gunun-kombini\.js$/, "gunun-kombini-gecmis.json"); const j = JSON.parse(/^https?:/.test(g) ? await (await fetch(g + "?v=" + Date.now())).text() : fs.readFileSync(g, "utf8")); if (Array.isArray(j)) gecmis = j; } catch (e) { console.log("kombin geçmişi yok: yenisi başlar"); }
  gecmis = gecmis.filter(x => x && x.gun < T.gun(0) && x.gun >= T.gun(-90) && Array.isArray(x.u));
  const imza = l => l.slice().sort().join("|"), kayit = k => ({ gun: k.gun, cins: k.cins, trend: k.trend || "", tarif: k.tarif, u: k.parcalar.map(p => p.u), ad: k.parcalar.map(KUR.adKod) }), kayitlar = () => gecmis.concat(Object.values(gunler).flatMap(g => Object.values(g)).map(kayit));
  /* Mankende görseli gerçek ürünlere uymayan kombinler (api/manken.js gkMankenUret; GK_DENET: adres ya da dosya): o gün için başka kombin kurulur, sorunlu parça
     yeniden seçilmez. "ok" görseli onaylanmış olanlardır. */
  let red = [], hazir = []; const DENET = process.env.GK_DENET || "";
  if (DENET) try { const j = JSON.parse(/^https?:/.test(DENET) ? await (await fetch(DENET, { signal: AbortSignal.timeout(15e3) })).text() : fs.readFileSync(DENET, "utf8")); red = (j.red || []).filter(x => x && Array.isArray(x.u)); hazir = (j.ok || []).filter(x => x && Array.isArray(x.u)); console.log("görseli hazır kombin: " + hazir.length + " · uymayan: " + red.length); } catch (e) { console.log("görsel denetimi okunamadı: " + String(e && e.message || e).slice(0, 100)); }
  const redMi = k => { const l = red.filter(x => x.gun === k.gun && x.cins === k.cins), i = imza(k.parcalar.map(p => p.u)); return l.length < 16 && l.some(x => imza(x.u) === i); }, kotu = new Set(red.flatMap(x => x.kotu || []));
  const hazirMi = k => !!k && hazir.some(x => x.cins === k.cins && imza(x.u) === imza(k.parcalar.map(p => p.u)));
  const kul = (cins, gun) => { const l = gecmis.concat(adaylar.kadin.concat(adaylar.erkek).map(kayit)), yakin = l.filter(x => Math.abs(MODA.gunFark(gun, x.gun)) < 7), s = { u: new Set(yakin.flatMap(x => x.u).concat([...kotu])), ad: new Set(yakin.flatMap(x => x.ad || [])), trend: {}, son: new Set(yakin.filter(x => x.cins === cins && Math.abs(MODA.gunFark(gun, x.gun)) < 3).map(x => x.trend)), tarif: {}, imza: new Set(l.concat(red).map(x => imza(x.u))),
      /* Denetimden sürekli dönen ürünler (loafer, suni deri ceket, renkli bot) seçilmez; adaylar aynı aileye bağlı kalmaz, hepsi aynı nedenle elenmesin */
      kacin: KUR.kacinilan(red, hazir, adaylar[cins], cins, gun) };
    if (yakin.some(x => x.cins === cins && (x.gun === gun || MODA.gunFark(gun, x.gun) === 1) && (x.ad || []).some(a => /spor ayakkab|sneaker/i.test(a)))) s.kacin.add("sneaker");   // her gün aynı siyah sneaker gelmesin
    yakin.filter(x => x.cins === cins && x.trend).forEach(x => { s.trend[x.trend] = (s.trend[x.trend] || 0) + 1; }); l.filter(x => x.cins === cins && x.trend && MODA.gunFark(gun, x.gun) < 28).forEach(x => { const t = x.trend + x.tarif; s.tarif[t] = (s.tarif[t] || 0) + 1; }); return s; };
  const trendli = async (cins, gun) => { const kl = kul(cins, gun); return (await trendliKur(cins, gun, kl)) || (kl.kacin.delete("sneaker") ? await trendliKur(cins, gun, kl) : null) || (kl.kacin.size ? trendliKur(cins, gun, Object.assign(kl, { kacin: null })) : null); };
  const trendliKur = async (cins, gun, kl) => {
    // Önce bu hafta kullanılmamış trendler, hepsi pahalıysa üç günden eski olanlar: hedefe yakın (YAKIN) çıkan ilk kombin; öyle bir şey yoksa bulunanların en ucuzu
    const YAKIN = AY.hedefTL + 500; let en = null;
    for (const A of KUR.adaylar(SOZLUK, MODA.guncel(moda, gun), cins, gun, kl)) {
      if (en && kl.son.has(A.s.id)) continue;
      let y = null; while (Date.now() - t0 < 240e3) { y = KUR.sec(A, w, T, cins, gun, kl, hava[gun], AY.enCokTL, AY.hedefTL); if (y !== null) break; await bekle(100); }
      if (!y || !y.parcalar) { if (process.env.GK_AYRINTI) console.log("  elenen:", gun, cins, A.s.id + A.i, JSON.stringify(y)); continue; } y.mnk = T.mnk(y);
      if (y.parcalar.length >= 3 && y.mnk.length >= 3 && mevsimUygun(y, gun) && !kl.imza.has(imza(y.parcalar.map(p => p.u)))) { if (toplam(y) > AY.enCokTL) continue; if (toplam(y) <= YAKIN) return y; if (!en || toplam(y) < toplam(en)) en = y; continue; }
      if (process.env.GK_AYRINTI) console.log("  elenen:", gun, cins, A.s.id + A.i, y.mnk.length < 3 ? "görsele uymuyor" : !mevsimUygun(y, gun) ? "mevsim" : "tekrar", y.parcalar.map(p => p.n).join(" | "));
    }
    return en; };
  /* Bugünün kombini. Sıra (L): yayındaki kombin ve yedekleri, görseli uymayanlar çıkarılmış.
       görseli onaylanmış olan varsa o günün kombinidir, gün boyu değişmez: ürünü biterse "yok" yazılır (Tükendi), fiyatı tazelenir, yenisi kurulmaz (Bahadir, 27 Aralık 2026)
       yoksa SABAH'a kadar tükenen ya da sınırı aşan çıkarılır, eksik yer yeni adaylarla dolar; SABAH'tan sonra yalnız hepsi uymadıysa yenisi kurulur
     Yedekler (ADAY - 1) görsel uymazsa sıradakidir: sunucu ilk uyana kadar sırayla dener, ötekilerin görseli hiç üretilmez. */
  const al = async f => { while (Date.now() - t0 < 240e3) { const y = f(); if (y !== null) return y; await bekle(150); } return null; };
  const tazele = async E => { const parcalar = []; for (const p of E.parcalar) { const { yok, ...q } = p, t = await al(() => T.parca(q)); parcalar.push(t === null ? p : t ? Object.assign(q, { f: t.f, old: t.old, et: t.et }) : Object.assign(q, { yok: 1 })); } return Object.assign({}, E, { parcalar }); };
  const saglam = E => E && Array.isArray(E.parcalar) && E.parcalar.length >= 3, eskiGun = g => (eski && eski.gunler && eski.gunler[g]) || {};
  const kur = async (cins, gun) => {
    let k = await trendli(cins, gun);
    if (!k && !adaylar[cins].length) {
      kul(cins, gun).u.forEach(u => kullanilan[cins].add(u));
      k = await al(() => T.hazirla(cins, gun));   // null: dizin ya da ürün dosyası iniyor
      if (k) {
        k.mnk = T.mnk(k); let s = sorun(k, cins, gun);
        for (let n = 1; s && n <= DENEME && Date.now() - t0 < 240e3; n++) { const y = await al(() => T.hazirla(cins, gun, n)); if (!y) continue; y.mnk = T.mnk(y); const s2 = sorun(y, cins, gun); if (s2 < s) { k = y; s = s2; } }
        if (toplam(k) > AY.enCokTL) { console.log("UYARI: " + gun + " " + cins + " " + AY.enCokTL + " TL altında kombin yok, gösterilmiyor"); return null; }
        if (s) console.log("UYARI: " + gun + " " + cins + " kuralların hepsine uyan kombin bulunamadı (sorun puanı " + s + ")");
      }
    }
    if (!k || k.parcalar.length < 3) return null;
    k.mnk = T.mnk(k); return k; };
  const yaz = (gun, cins, ne, k) => console.log(gun + " " + cins + ne + " · " + (k.trend ? "[" + k.trend + "] " : "[trendsiz] ") + k.baslik + " (" + k.k + (k.stil ? ", " + k.stil : "") + "): " + k.parcalar.map(p => p.pc.arama + " = " + p.b + " " + p.n + (p.yok ? " (TÜKENDİ)" : "")).join(" | ") + " · " + toplam(k) + " TL");
  // Dünün kombini dosyada durur: bugününki kurulana kadar (gece yarısından sonraki ilk yayınlar) ya da kurulamazsa uygulama onu gösterir (assets/app.js gkBul)
  const dun = {}; for (const cins of ["kadin", "erkek"]) { const E = eskiGun(DUN)[cins]; if (saglam(E)) dun[cins] = await tazele(E); }
  let donem = Date.parse(process.env.GK_DONEM || "") || 0; if (!donem) try { donem = Date.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "data/yenileme.json"), "utf8")).donem) || 0; } catch (e) {}
  const saat = +(process.env.GK_SAAT || new Date(Date.now() + 3 * 3600e3).getUTCHours()), sabah = saat >= SABAH, hazirla = donem >= Date.parse(BUGUN + "T00:00:00+03:00") || saat >= 6 || !(dun.kadin && dun.erkek);
  if (!hazirla) console.log("gece fiyat güncellemesi henüz gelmedi: bugünün kombini ondan sonra kurulur");
  // Kural değiştiyse yalnız görseli hazır, sınırı aşmayan, kışın dış giyimi olan ve kullanılan trendden kombin kalır
  gunler[BUGUN] = {}; const yedek = {}, cizilmez = new Set(SOZLUK.filter(s => s.cizilmez).map(s => s.id));
  if (hazirla) for (const cins of ["kadin", "erkek"]) {
    const L = [eskiGun(BUGUN)[cins], ...(((eski || {}).yedek || {})[BUGUN] || {})[cins] || []].filter(saglam).filter(k => !yeniKural || (hazirMi(k) && toplam(k) <= AY.enCokTL && KUR.disli(k, BUGUN) && !cizilmez.has(k.trend))).filter(k => !redMi(k) || void console.log(BUGUN + " " + cins + ": görseli uymadı (" + k.baslik + ")")), ok = L.find(hazirMi), A = adaylar[cins];
    if (ok) A.push(await tazele(ok));
    else if (sabah && L.length) for (const k of L) { const t = await tazele(k); if (!A.length || !t.parcalar.some(p => p.yok)) A.push(t); }
    else for (const k of L) { const g = await al(() => T.gecerli(k)); if (g && toplam(g) <= AY.enCokTL) { g.mnk = T.mnk(g); A.push(g); } }
    korunan += A.length; const eskiN = A.length;
    if (!ok && !(sabah && A.length)) while (A.length < ADAY) { const k = await kur(cins, BUGUN); if (!k) break; A.push(k); }
    A.forEach((k, i) => yaz(BUGUN, cins, (i ? " yedek " + i : "") + (i < eskiN ? " (korundu)" : ""), k));
    if (A.length) { gunler[BUGUN][cins] = A[0]; if (A.length > 1) (yedek[BUGUN] = yedek[BUGUN] || {})[cins] = A.slice(1); } else console.log("UYARI: " + BUGUN + " " + cins + " kurulamadı");
  }
  /* Yayın testleri (tools/yayin-testi.js) kombini satıştaki ürünlerle dener: gün içinde bir parça bittiyse o testler için ayrı bir kombin yazılır; site bu dosyayı kullanmaz */
  const deneme = {}; for (const cins of ["kadin", "erkek"]) { const E = gunler[BUGUN][cins] || dun[cins]; let g = E && !E.parcalar.some(p => p.yok) ? await al(() => T.gecerli(E)) : null; if (!g) { adaylar[cins] = []; g = await kur(cins, BUGUN); } if (g) deneme[cins] = g; }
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
  const G = c => gunler[BUGUN][c] || dun[c], dolu = !!(G("kadin") || G("erkek"));
  const gecmisYaz = kayitlar(); if (dun.kadin || dun.erkek) gunler[DUN] = dun;   // dün geçmişte zaten yazılı
  if (!dolu) { bos("hiç kombin kurulamadı" + (hatalar.length ? " · " + hatalar.join(" · ") : "")); process.exit(1); }
  fs.writeFileSync(CIKTI, "/* Günün kombini: tools/gunun-kombini.js yazar, elle düzenlenmez. Kombin yayın anındaki katalogla kurulur;\n" +
    "   fiyat ve stok mağazada değişebilir (\"Kombini aç\" ürünleri güncel katalogla yeniden bulur). */\n" +
    "window.GUNUN_KOMBINI = " + JSON.stringify({ at: new Date().toISOString(), kural: GK_KURAL, gunler, yedek }) + ";\n");
  fs.writeFileSync(CIKTI.replace(/\.js$/, "-deneme.js"), "/* Yalnız yayın testleri için (tools/yayin-testi.js) */\nwindow.GUNUN_KOMBINI = " + JSON.stringify({ at: new Date().toISOString(), kural: GK_KURAL, gunler: { [BUGUN]: deneme } }) + ";\n");
  fs.writeFileSync(GECMIS, JSON.stringify(gecmisYaz));
  console.log("yazıldı: " + path.relative(ROOT, CIKTI) + " · bugün " + Object.keys(gunler[BUGUN]).length + "/2 · " + korunan + " kombin korundu · " + Math.round(fs.statSync(CIKTI).size / 1024) + " KB" + (hatalar.length ? " · JS hataları: " + hatalar.join(" · ") : ""));
  process.exit(0);
})().catch(e => { bos(String(e && e.message || e)); process.exit(1); });
