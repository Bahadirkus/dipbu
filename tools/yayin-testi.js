/* Yayın öncesi duman testi: site gerçek bir tarayıcı motorunda (jsdom) açılır, temel ekranlar denenir.
   Biri bile geçmezse çıkış kodu 1 olur ve yayın durur; böylece bozuk sürüm kullanıcıya ulaşmaz.
   Gerekli: npm i --no-save jsdom  ·  KAT=<katalog klasörü> (varsayılan data/katalog; yoksa katalog testleri atlanır) */
process.env.TZ = "Europe/Istanbul";   // kullanıcıların saati: 00:00-03:00 arası sunucunun (UTC) günü bir gün geride kaldığı için kampanya testi düşüyordu
const fs = require("fs"), path = require("path");
let J; try { J = require("jsdom"); } catch (e) { console.log("ATLANDI: jsdom kurulu değil (" + e.code + ")"); process.exit(process.env.CI ? 1 : 0); }   // GitHub'da testsiz yayın olmaz
const { JSDOM, requestInterceptor, VirtualConsole } = J;
const ROOT = path.join(__dirname, ".."), KAT = process.env.KAT || path.join(ROOT, "data/katalog");
const katVar = fs.existsSync(path.join(KAT, "index.js"));
const bekle = ms => new Promise(r => setTimeout(r, ms));
const ENGEL = new Set();   // testte "inmiyor" sayılacak katalog dosyaları (eski yolun hâlâ çalıştığını denemek için)
const DEGIS = new Map();   // testte bir kez değiştirilip verilecek katalog dosyaları (ad → metin => metin): eski kopya taklidi
const GECIK = new Map();   // testte geç inecek katalog dosyaları (ad → ms): yavaş bağlantı taklidi
// Günün kombini: gün içinde bir parçası bitmiş olabilir; testler satıştaki ürünlerle kurulmuş kopyayı kullanır (tools/gunun-kombini.js yazar)
const GKD = fs.existsSync(path.join(ROOT, "data/gunun-kombini-deneme.js")) ? "data/gunun-kombini-deneme.js" : "data/gunun-kombini.js", gkSon = V => { const g = (V || {}).gunler || {}; return g[new Date(Date.now() + 108e5).toISOString().slice(0, 10)] || g[new Date(Date.now() + 108e5 - 864e5).toISOString().slice(0, 10)]; };   // gece yarısını geçen testte dünkü
const SAHTE = new Map();   // testte dosyadaki yerine verilecek katalog dosyaları (ad → metin; dosya diskte olmayabilir)
async function ac(yol, once) {   // once(window): betikler çalışmadan önce pencereyi hazırlar (ör. uygulama ortamı taklidi)
  const istenen = [], hatalar = [];
  const yakala = requestInterceptor(async req => {
    const u = String(req.url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    if (u.startsWith("/data/katalog/") && GECIK.has(u.slice(14))) await bekle(GECIK.get(u.slice(14)));
    if (GECIK.has(u)) await bekle(GECIK.get(u));      // tam yol: katalog dışı dosya (ör. /data/products.js)
    if (ENGEL.has(u)) return new Response("", { status: 404 });
    if (SAHTE.has(u)) return new Response(SAHTE.get(u), { headers: { "Content-Type": "application/javascript" } });
    let p;
    if (u.startsWith("/data/katalog/")) { istenen.push(u.slice(14)); if (ENGEL.has(u.slice(14))) return new Response("", { status: 404 }); if (SAHTE.has(u.slice(14))) return new Response(SAHTE.get(u.slice(14)), { headers: { "Content-Type": "application/javascript" } }); p = path.join(KAT, u.slice(14)); }
    else p = path.join(ROOT, u === "/data/gunun-kombini.js" ? GKD : u.replace(/^\//, ""));
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return new Response("", { status: 404 });
    const dg = u.startsWith("/data/katalog/") && DEGIS.get(u.slice(14)); if (dg) DEGIS.delete(u.slice(14));
    return new Response(dg ? dg(fs.readFileSync(p, "utf8")) : fs.readFileSync(p), { headers: { "Content-Type": /\.css$/.test(u) ? "text/css" : "application/javascript" } });
  });
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => { const m = String(e && e.message || e); if (!/Not implemented/.test(m)) hatalar.push(m.slice(0, 200)); });
  // Yayındaki gibi: adresin kendi üretilmiş sayfası açılır (marka/koton → marka/koton.html), yoksa 404 sayfası
  const yalin = yol.split("?")[0].replace(/^\//, ""), dosya = !yalin ? "index.html" : fs.existsSync(path.join(ROOT, yalin + ".html")) ? yalin + ".html" : "404.html";
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, dosya), "utf8"), { url: "https://dipbu.app" + yol, runScripts: "dangerously", resources: { interceptors: [yakala] }, pretendToBeVisual: true, virtualConsole: vc, beforeParse: once || undefined });
  const w = dom.window, d = w.document;
  await new Promise(r => w.addEventListener("load", r, { once: true }));
  // durulana kadar bekle: dosya sayısı, kart sayısı ve bekleyen iskelet 1,5 sn değişmesin (en çok 40 sn)
  const durul = async () => { let son = "", sabit = 0; for (let i = 0; i < 80 && sabit < 3; i++) { await bekle(500); const s = istenen.length + "|" + d.querySelectorAll(".pcard").length + "|" + d.querySelectorAll(".isk-k").length; if (s === son) sabit++; else { sabit = 0; son = s; } } };
  await durul();
  if (d.querySelector(".hata-ekrani")) hatalar.push("çizim hatası ekranı göründü");
  return { w, d, istenen, hatalar, durul,
    kart: () => d.querySelectorAll(".pcard").length,
    adet: () => +(((d.querySelector(".lsay b") || d.querySelector(".fcount") || {}).textContent || "").replace(/[^\d]/g, "")) || 0 };
}
const sonuc = [];
const bak = (ad, kosul, ayrinti) => { sonuc.push([!!kosul, ad, ayrinti || ""]); };
/* Bölümler: bolum(süre, async () => { ... }) testi hemen çalıştırmaz, sıraya yazar; süre yaklaşık saniyedir, yalnızca parçaları
   dengelemek içindir. Dosyanın sonunda PARCA=2/8 verilmişse yalnızca o parçanın bölümleri, verilmemişse hepsi çalışır.
   Her bölüm tam bir parçaya düşer (yayında 8 parça ayrı makinelerde aynı anda döner: .github/workflows/testler.yml).
   Bir bölüm başka bölümün değişkenine ya da sırasına güvenmemeli. bolum() ile sarılmayan test her parçada çalışır.
   Tek uzun async fonksiyonun askıdaki çerçevesi bitmiş
   bloklardaki pencereleri (kataloğun tamamıyla) bellekte tutuyordu; test 4 GB'ı aşıp yayını düşürdü.
   Bölüm kendi fonksiyonunda bitince penceresi bırakılır (tepe bellek ~1,6 GB). Yeni bölüm de böyle sarılmalı. */
const BOLUM = [], bolum = (sure, is) => { BOLUM.push({ no: BOLUM.length + 1, sure, is }); };
const UYG = "import { acikGiysi } from " + JSON.stringify(require("url").pathToFileURL(path.join(ROOT, "api/uygunsuz.js")).href) + ";\n";   // manken.js import satırları çıkarılarak denenir, bu kural gerçek dosyadan gelir
const PARCA = (process.env.PARCA || "1/1").split("/").map(Number);
if (PARCA.length !== 2 || !PARCA.every(Number.isInteger) || PARCA[0] < 1 || PARCA[0] > PARCA[1]) { console.log("PARCA hatalı: " + process.env.PARCA + " (ör. 2/8)"); process.exit(1); }
// Uzun bölümden başlayarak her bölüm o an en boş parçaya verilir: aynı dosya her makinede aynı dağılımı verir
const parcala = kac => { const p = Array.from({ length: kac }, () => ({ sure: 0, l: [] }));
  BOLUM.slice().sort((a, b) => b.sure - a.sure || a.no - b.no).forEach(b => { const k = p.reduce((x, y) => y.sure < x.sure ? y : x); k.sure += b.sure; k.l.push(b); });
  return p.map(x => x.l.sort((a, b) => a.no - b.no)); };
/* Mankende gör / Kendinde gör sonucu: ürün fotoğrafındaki gibi iki parmakla büyür, bırakınca yerine oturur, pencere açık kalır */
const sonucYakin = async t => { const im = t.d.querySelector("#sheet .mnk-f img"); if (!im) return "görsel yok"; im.getBoundingClientRect = () => ({ left: 20, top: 100, right: 370, bottom: 566, width: 350, height: 466, x: 20, y: 100 });
  const dk = (tur, n) => { const e = new t.w.Event(tur, { bubbles: true, cancelable: true }); e.touches = n.map(p => ({ clientX: p[0], clientY: p[1] })); im.dispatchEvent(e); };
  dk("touchstart", [[150, 300]]); dk("touchstart", [[150, 300], [250, 300]]); dk("touchmove", [[100, 300], [300, 300]]);
  const k = t.d.querySelector(".zoom-klon"), a = !!k && k.src === im.src && /scale\(2\)/.test(k.style.transform) && im.style.visibility === "hidden"; dk("touchend", [[100, 300]]); dk("touchend", []); await bekle(400);
  return [a, !t.d.querySelector(".zoom-klon,.zoom-perde"), im.style.visibility === "", !!t.d.querySelector("#sheet.open .mnk-f img")].map(Number).join(""); };
/* Çocuk ürünlerine kız / erkek bilgisi yazılmış veri (günlük okuma gibi: products.js "cc", katalog ve dizinde "cq" / "cr"). Bilgi adresten
   hesaplanır ki üç dosyada aynı olsun: ürünlerin dörtte biri kız, dörtte biri erkek, dörtte biri ikisi, dörtte biri bilinmiyor. */
const KIZ_ERKEK = ["k", "e", "ke", ""], kizErkek = u => { let h = 0; for (const c of u) h = (h * 31 + c.charCodeAt(0)) >>> 0; return KIZ_ERKEK[h % 4]; };
const kizErkekVeri = () => {
  const harf = u => ({ k: "cq", e: "cr", ke: "cqr" })[kizErkek(u)] || "c", oku = f => { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(w); return w; };
  const say = {}, urun = {}; for (const f of ["products.js", "ilk.js"]) { const y = path.join(ROOT, "data", f); if (!fs.existsSync(y)) continue;
    SAHTE.set("/data/" + f, fs.readFileSync(y, "utf8").replace(/, cc:"[a-z]*"/g, "").replace(/, g:\["cocuk"\], seen:"[^"]*", u:("[^"]+")/g, (m, u) => { const c = kizErkek(JSON.parse(u)); return m + (c ? ', cc:"' + c + '"' : ""); })); }
  if (fs.existsSync(path.join(KAT, "suzgec.js"))) { const Z = oku("suzgec.js").KATSUZ;
    Object.keys(Z.m).forEach(s => { let b = 0; Z.m[s].p.forEach(([p, i, n]) => { const ad = s + "-" + p + (i > 1 ? "-" + i : "") + ".js", K = oku(ad).KATALOG, k = Object.keys(K)[0], d = K[k]; let c = 0;
      for (let j = 0; j < n; j++) { const a = d.r[j]; if (!/^c/.test(a[5])) continue; c++; const u = d.ub + a[3]; a[5] = harf(u); Z.m[s].r[b + j][2] = a[5]; urun[u] = a[5]; (say[p] = say[p] || {})[a[5]] = (say[p][a[5]] || 0) + 1; }
      if (c) SAHTE.set(ad, "(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(k) + "] = " + JSON.stringify(d) + ";"); b += n; }); });
    SAHTE.set("suzgec.js", "window.KATSUZ = " + JSON.stringify(Z) + ";"); }
  return { say, urun };
};
(async () => {
  /* Uygulamada fiyatların tazeliği: yavaş ya da kesik ağda eski liste güncelmiş gibi gösterilmez, güncel liste gelince ekran yenilenir */
  bolum(30, async () => { {
    const guncelMi = t => [...t.d.querySelectorAll(".pcard")].every(k => /GÜNCEL /.test(k.textContent));
    const ham = fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"), an = d => new Date(d + 3 * 3600e3).toISOString().slice(0, 16);
    const surum = t => (t === yeniT ? ham.replace(/, n:"/g, ', n:"GÜNCEL ') : ham).replace(/PRODUCTS_SEEN_AT = "[^"]+"/, 'PRODUCTS_SEEN_AT = "' + t + '"').replace(/PRODUCT_SEEN = (\{[^}]+\})/, (m, j) => "PRODUCT_SEEN = " + j.replace(/"\d{4}-[^"]+"/g, '"' + t + '"'));
    const yeniT = an(Date.now() - 36e5), tazeT = an(Date.now() - 5 * 36e5), eskiT = an(Date.now() - 9 * 864e5);
    const kur = async (kopya, urun) => { const yazilan = []; const t = await ac("/", w => { w.localStorage.clear();
      w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
      const istekOl = (sonuc) => { const r = { result: sonuc }; return r; };
      w.indexedDB = { open: () => { const r = {}; r.result = { close() {}, transaction: () => { const x = { objectStore: () => ({ get: () => istekOl(kopya), put: v => { yazilan.push(v); return istekOl(); } }) }; setTimeout(() => x.oncomplete && x.oncomplete(), 5); return x; } }; setTimeout(() => r.onsuccess && r.onsuccess(), 5); return r; } };
      w.fetch = async u => { const s = String(u), T = x => ({ ok: true, status: 200, text: async () => x, json: async () => ({}) });
        if (/\/data\/products\.js/.test(s)) return T(await urun());
        if (/\/data\/campaigns\.js/.test(s)) return T(fs.readFileSync(path.join(ROOT, "data/campaigns.js"), "utf8"));
        throw new Error("yok"); }; }); return Object.assign(t, { yazilan, not: () => (t.d.querySelector(".eski-not") || {}).textContent || "" }); };
    // 1) İnternet yok: paketteki liste tarihiyle; bağlantı gelince yerinde güncellenir ve kopya saklanır
    let ag = false; const a = await kur(null, async () => { if (!ag) throw new Error("ağ yok"); return surum(yeniT); });
    bak("uygulama, internet yok: liste açılır, fiyatların güncel olmadığı ve tarihi yazar", a.kart() > 0 && /Güncel fiyatlar alınamadı\. Gördüklerin .+ tarihli/.test(a.not()), a.kart() + " kart · " + a.not());
    ag = true; a.w.dispatchEvent(new a.w.Event("online")); await bekle(2500);
    bak("uygulama: internet gelince güncel liste yerinde açılır, uyarı kalkar, son kopya saklanır", !a.not() && guncelMi(a) && a.w.PRODUCTS_SEEN_AT === yeniT && a.kart() > 0 && a.yazilan.length === 1 && a.hatalar.length === 0, a.not() + " " + a.w.PRODUCTS_SEEN_AT + " " + a.hatalar.join(" · "));
    a.w.close();
    // 2) Yavaş ağ, son kopya bugünden: 4 sn sonra onunla açılır, uyarı yazar, güncel liste gelince kalkar
    let birak; const b = await kur(surum(tazeT), () => new Promise(r => { birak = () => r(surum(yeniT)); })); await b.durul(); await bekle(3500);
    bak("uygulama, yavaş ağ: bugünkü son kopyayla açılır ve \"Fiyatlar güncelleniyor\" yazar", b.kart() > 0 && /^Fiyatlar güncelleniyor\./.test(b.not()) && b.w.PRODUCTS_SEEN_AT === tazeT, b.kart() + " kart · " + b.not());
    birak(); await bekle(2500);
    bak("uygulama, yavaş ağ: indirme yarıda kesilmez, güncel liste gelince uyarı kalkar", !b.not() && guncelMi(b) && b.w.PRODUCTS_SEEN_AT === yeniT && b.hatalar.length === 0, b.not() + b.hatalar.join(" · "));
    b.w.close();
    // 3) Yavaş ağ, son kopya eski: eski fiyat gösterilmez, güncel liste beklenir
    const c = await kur(surum(eskiT), () => new Promise(r => { birak = () => r(surum(yeniT)); })); await bekle(5000);
    bak("uygulama, yavaş ağ: günler önceki fiyatlar gösterilmez, güncel liste beklenir", c.kart() === 0 && !!c.d.querySelector(".iskelet"), c.kart() + " kart");
    birak(); await bekle(2500);
    bak("uygulama, yavaş ağ: güncel liste gelince uyarısız açılır", c.kart() > 0 && !c.not() && c.w.PRODUCTS_SEEN_AT === yeniT && c.hatalar.length === 0, c.kart() + " kart " + c.hatalar.join(" · "));
    c.w.close();
  } });
  /* İlk ekran listesi (tools/build-ilk.js): ana sayfa küçük listeyle açılır, tam liste gelince yerinde tamamlanır */
  if (fs.existsSync(path.join(ROOT, "data/ilk.js"))) bolum(45, async () => { {
    const wt = {}, wi = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(wt); new Function("window", fs.readFileSync(path.join(ROOT, "data/ilk.js"), "utf8"))(wi);
    const tm = new Map(wt.DEALS.map(x => [x.u, JSON.stringify(x)]));
    bak("ilk liste: ürünler tam listeyle birebir aynı (fiyat, beden, tarih), okuma anı aynı", wi.DEALS.length >= 200 && wi.DEALS.length < wt.DEALS.length / 3 && wi.DEALS.every(x => tm.get(x.u) === JSON.stringify(x)) && wi.PRODUCTS_SEEN_AT === wt.PRODUCTS_SEEN_AT, wi.DEALS.length + " / " + wt.DEALS.length);
    const kartlar = d => [...d.querySelectorAll(".pgrid .pcard")].map(e => e.dataset.pu);
    const kur = async (yol, an, hazir) => { let orta = null; GECIK.set("/data/products.js", 5000);
      try { const t = await ac(yol, w => { w.localStorage.clear(); if (hazir) hazir(w); const t0 = Date.now(), z = setInterval(() => { try { if (w.DIPBU_ILK && w.document.querySelector(".pgrid .pcard")) { clearInterval(z); orta = an(w); } else if (Date.now() - t0 > 20000) clearInterval(z); } catch (e) { clearInterval(z); orta = { hata: String(e) }; } }, 50); }); if (t.w.DIPBU_ILK) { await bekle(5500); await t.durul(); } return [t, orta || {}]; }
      finally { GECIK.delete("/data/products.js"); } };
    for (const yol of ["/", "/?k=erkek"]) {
      const [t, o] = await kur(yol, w => ({ k: kartlar(w.document), n: w.DEALS.length, sayi: w.document.querySelectorAll(".lbar .tg .n").length, kb: [...w.document.querySelectorAll(".kbub .kb")].map(e => e.textContent).join() }));
      const son = kartlar(t.d);
      bak("ilk liste (" + yol + "): ana sayfa tam liste inmeden 60 kartla açılır, eksik listeden sayı yazmaz", o.k && o.k.length === 60 && o.n < 2000 && o.sayi === 0, JSON.stringify([o.hata, o.n, (o.k || []).length, o.sayi]));
      bak("ilk liste (" + yol + "): tam liste gelince kartlar ve kategoriler yer değiştirmez, sayılar yazılır", !t.w.DIPBU_ILK && t.w.DEALS.length === wt.DEALS.length && JSON.stringify(son) === JSON.stringify(o.k) && [...t.d.querySelectorAll(".kbub .kb")].map(e => e.textContent).join() === o.kb && t.d.querySelectorAll(".lbar .tg .n").length > 0 && t.hatalar.length === 0, son.filter((u, i) => u !== (o.k || [])[i]).length + " farklı · " + t.hatalar.join(" · "));
      t.w.close();
    }
    /* Açılışta ekran birkaç kez yenilenir; yüklenmiş fotoğraf yeniden oluşturulmaz, aynı öğe yerinde kalır (yoksa telefonda gidip geliyor) */
    const [g1, g0] = await kur("/", w => { w.__foto = [...w.document.querySelectorAll(".pgrid .pcard")].slice(0, 12).map(k => [k.dataset.pu, k.querySelector(".pimg img:not(.lg-img)")]).filter(x => x[1]); return { n: w.__foto.length, kutu: w.document.querySelector(".pgrid") }; },
      w => { Object.defineProperty(w.HTMLImageElement.prototype, "complete", { get: () => true }); Object.defineProperty(w.HTMLImageElement.prototype, "naturalWidth", { get: () => 400 }); });
    const yerinde = (g1.w.__foto || []).filter(([u, im]) => im.isConnected && im.closest(".pcard").dataset.pu === u).length;
    bak("açılış: ekran yenilenince yüklenmiş ürün fotoğrafları yeniden oluşturulmaz", g0.n >= 8 && yerinde === g0.n && !g0.kutu.isConnected && g1.hatalar.length === 0, yerinde + " / " + g0.n + " · " + g1.hatalar.join(" · "));
    g1.w.close();
    const u0 = wt.DEALS.find(x => !wi.DEALS.some(y => y.u === x.u) && wi.PRODUCT_SEEN[x.s] && x.old > x.now && x.sz && x.sz.length);
    const [s1, o1] = await kur("/", w => { w.document.querySelector('#tabbar [data-tab="sepet"]').click(); return { y: /Ürünler yükleniyor/.test(w.document.getElementById("app").textContent), r: (w.document.getElementById("cart-badge") || {}).textContent }; }, w => w.localStorage.setItem("ir-cart", JSON.stringify([{ u: u0.u, sz: u0.sz[0] }])));
    bak("ilk liste: Sepet'e hemen geçilirse eksik listeyle çizilmez, tam liste gelince ürün görünür", o1.y && o1.r === "1" && s1.d.getElementById("app").textContent.includes(u0.n) && s1.hatalar.length === 0, JSON.stringify(o1) + " " + u0.n + " " + s1.hatalar.join(" · "));
    s1.w.close();
    const [f1, o2] = await kur("/", w => { w.document.querySelector('.lbar [data-fopen=""]').click(); return { ac: !!w.document.querySelector("#fs-body") }; });
    bak("ilk liste: Filtrele'ye erken dokunulursa tam liste gelince açılır", o2.ac === false && !!f1.d.getElementById("fs-body") && f1.hatalar.length === 0, JSON.stringify(o2) + f1.hatalar.join(" · "));
    f1.w.close();
    ENGEL.add("/data/ilk.js"); try { const y = await ac("/"); bak("ilk liste inmezse ana sayfa tam listeyle açılır", y.kart() === 60 && y.w.DEALS.length === wt.DEALS.length); y.w.close(); } finally { ENGEL.delete("/data/ilk.js"); }
  } });
  /* Önden indirme: arama kutusuna dokununca dizin ve adlar iner, sayfa bu yüzden yeniden çizilmez */
  if (katVar) bolum(15, async () => { {
    const t = await ac("/"), once = t.istenen.slice(), kart = t.d.querySelector(".pcard");
    t.d.getElementById("pq").focus(); await bekle(3500);
    bak("arama kutusuna dokununca arama dosyaları önden iner", !once.includes("adlar.js") && t.istenen.includes("adlar.js") && t.istenen.includes("suzgec.js"), t.istenen.join(","));
    bak("önden indirme sayfayı yeniden çizmez, odak kutuda kalır", t.d.contains(kart) && t.d.activeElement.id === "pq" && t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
    const k = await ac("/kategoriler");
    bak("Kategoriler açılınca süzgeç dizini önden iner, ürün adları inmez", k.istenen.includes("suzgec.js") && !k.istenen.includes("adlar.js") && k.hatalar.length === 0, k.istenen.join(","));
    k.w.close();
  } });
  // Sırayla öde (uygulama): sepetteki mağazalar tek düğmeyle arka arkaya açılır; kart ekranına gidenler önce, yalnızca sepet olanlar sonra
  bolum(12, async () => { {
    const w0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(w0);
    const urun = s => (w0.DEALS || []).find(x => x.s === s), uc = ["kutahyaporselen", "hotic", "dagi"].map(urun);
    bak("sırayla öde: denenecek üç mağazanın ürünü var", uc.every(Boolean));
    if (uc.every(Boolean)) {
      const adr = { id: "a1", ad: "Deneme", soyad: "Test", eposta: "deneme@example.com", tel: "5000000000", il: "İstanbul", ilce: "Kadıköy", mahalle: "Caferağa", adres: "Deneme Sokak No 1 Daire 1", pk: "", izin: 1 };
      const kur = async (adres, l, ek) => {
        const acilan = [], dinle = {};
        const SC = { open: async o => { acilan.push(o); }, close: async () => {}, addListener: (n, f) => { dinle[n] = f; } };
        const t = await ac("/#/sepet", w => { w.DIPBU_TEST = {}; w.localStorage.clear();
          w.localStorage.setItem("ir-cart", JSON.stringify(l.map(x => ({ u: x.u, sz: (x.sz && x.sz[0]) || "", n: x.n }))));
          if (adres) { const ky = ek && ek.kayit ? ek.kayit(adr) : { s: 2, l: [Object.assign({}, adr, ek && ek.adr)], v: "a1", ep: ek && ek.ep || [adr.eposta] };
            if (ky.s === 2 && !(ek && ek.sor)) ky.on = 0;      // zorunlu kutular izni sorulmuş, verilmemiş (sor: hiç sorulmamış)
            w.localStorage.setItem("ir-addr", JSON.stringify(ky)); } if (ek && ek.uye) w.localStorage.setItem("ir-uye", JSON.stringify(ek.uye));
          w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { StoreCart: SC } };
          w.fetch = async (u, o) => /\/eposta\//.test(String(u)) && ek && ek.posta ? ek.posta(String(u).split("/eposta/")[1], JSON.parse(o.body)) : /sepet-surucu/.test(String(u)) ? { ok: true, status: 200, text: async () => "window.DIPBU_DRV=function(){}" } : /siparis-izle/.test(String(u)) && !(ek && ek.izleYok) ? { ok: true, status: 200, text: async () => "window.DIPBU_SIP=function(){return ''}" } : { ok: false, status: 404, text: async () => "", json: async () => ({}) }; });
        const bas = async q => { const b = t.d.querySelector(q); if (b) b.click(); await bekle(400); return !!b; };
        const kapan = async j => { if (j) dinle.cart({ json: JSON.stringify(j) }); dinle.closed({}); await bekle(300); };
        const sip = o => dinle.siparis({ json: JSON.stringify(o) }), ls = k => JSON.parse(t.w.localStorage.getItem(k) || "null"), git = async y => { t.w.location.hash = "#" + y; await bekle(400); };
        return { t, acilan, bas, kapan, dinle, sip, ls, git };
      };
      const p = await kur(true, uc), ad = s => p.t.w.BRANDS[s].name;
      bak("sırayla öde: düğme kaç mağazada ödeme, kaçında sepet olduğunu yazar", /Ayrı ayrı öde 2 ödeme, 1 sepet/.test((p.t.d.querySelector("[data-sira-basla]") || {}).textContent || ""), (p.t.d.querySelector("[data-sira-basla]") || {}).textContent);
      bak("sepet: çok mağazada tutarın kaç mağazanın olduğu yazar", /^3 mağaza( ·|$)/.test((p.t.d.querySelector(".cbar-t span") || {}).textContent || ""), (p.t.d.querySelector(".cbar-t span") || {}).textContent);
      await p.bas("[data-sira-basla]");
      bak("sırayla öde: ilk mağaza açılır (ödemeye gidenler, sepetteki sırayla)", p.acilan.length === 1 && p.acilan[0].title === ad("dagi"), p.acilan.map(o => o.title).join());
      bak("sırayla öde: ödemeye giden mağazaya adres yazılır", /"sadeceSepet":0/.test((p.acilan[0] || {}).fill || "") && /Caferağa/.test((p.acilan[0] || {}).fill || ""));
      await p.kapan({ items: [{ u: uc[2].u, sz: "", ok: true }], total: null });
      bak("sırayla öde: mağaza kapanınca sıradaki sorulur, kendiliğinden açılmaz", p.acilan.length === 1 && /Sıradaki: .*\(2\/3\)/.test((p.t.d.querySelector("[data-sira-sonraki]") || {}).textContent || ""));
      await p.bas("[data-sira-sonraki]");
      bak("sırayla öde: ikinci mağaza açılır", p.acilan.length === 2 && p.acilan[1].title === ad("hotic"));
      await p.kapan(null);
      bak("sırayla öde: sonuç okunamazsa 'eklendi' denmez, sıra sürer", /okunamadı/.test(p.t.d.body.textContent) && !!p.t.d.querySelector("[data-sira-sonraki]"));
      await p.bas("[data-sira-sonraki]");
      bak("sırayla öde: üyelik isteyen mağaza sona kalır, yalnızca sepeti dolar, adres verilmez", p.acilan.length === 3 && p.acilan[2].title === ad("kutahyaporselen") && /"sadeceSepet":1/.test(p.acilan[2].fill) && !/Caferağa/.test(p.acilan[2].fill));
      await p.kapan(null);
      bak("sırayla öde: son mağazadan sonra 'Sıradaki' yok", !p.t.d.querySelector("[data-sira-sonraki]") && !!p.t.d.querySelector("[data-sira-bitir]"));
      bak("sırayla öde: JS hatası yok", p.t.hatalar.length === 0, p.t.hatalar.join(" | ")); p.t.w.close();
      bak("sepet: genel sürücü mağazanın sepet sayfasında başlar, arada ürün sayfası yüklenmez", p.acilan[0].yerinde === 1 && /\/cart$/.test(p.acilan[0].url), JSON.stringify([p.acilan[0].yerinde, p.acilan[0].url]));
      /* Geçmiş siparişler (25 Aralık 2026): onay sayfası kesinse kendiliğinden geçer, değilse sorulur; verilmemiş sipariş hiçbir zaman geçmişe yazılmaz */
      { const yz = h => h.t.d.body.textContent, sh = h => (h.t.d.getElementById("sheet") || {}).textContent || "", tam = l => ({ items: l.map(x => ({ u: x.u, sz: (x.sz && x.sz[0]) || "", ok: true })), total: null });
        const a = await kur(true, uc.slice(1)); await a.bas('[data-sira-basla]');
        bak("sipariş: mağaza penceresine onayı tanıyan betik verilir", /DIPBU_SIP/.test((a.acilan[0] || {}).izle || ""));
        a.dinle.cart({ json: JSON.stringify(tam([uc[2]])) }); a.sip({ d: "odeme" });
        bak("sipariş: ödeme ekranı görülünce ürün sepette kalır, soru saklanır (uygulama kapanırsa kaybolmaz)", a.ls("ir-cart").length === 2 && !!(a.ls("ir-sip-bek") || {}).dagi && !a.ls("ir-siparis"));
        a.sip({ d: "tamam", no: "9876543210" }); a.sip({ d: "tamam", no: "9876543210" }); await a.kapan(null);
        const S = a.ls("ir-siparis") || [];
        bak("sipariş: onay sayfası görülünce sepetten çıkar, geçmişe bir kez yazılır, sormaz", S.length === 1 && S[0].s === "dagi" && S[0].no === "9876543210" && S[0].l.length === 1 && S[0].l[0].u === uc[2].u && a.ls("ir-cart").length === 1 && a.ls("ir-cart")[0].u === uc[1].u && !(a.ls("ir-sip-bek") || {}).dagi && /Siparişin alındı/.test(sh(a)) && !/tamamladın mı|vermedim/.test(sh(a)), sh(a));
        bak("sipariş: sırayla ödemede sıradaki mağazaya geçilir", !!a.t.d.querySelector("#sheet [data-sira-sonraki]")); await a.bas("#sheet [data-sira-sonraki]");
        bak("sipariş: ikinci mağaza açılır", a.acilan.length === 2 && a.acilan[1].title === ad("hotic"), a.acilan.map(o => o.title).join());
        a.dinle.cart({ json: JSON.stringify(tam([uc[1]])) }); a.sip({ d: "odeme" }); await a.kapan(null);
        bak("sipariş: onay görülmediyse hiçbir yerde sorulmaz, ürün sepette kalır, geçmişe yazılmaz", !a.t.d.querySelector("#sheet") && !/tamamladın mı|vermedim|siparişini verdim/.test(yz(a)) && a.ls("ir-cart").length === 1 && a.ls("ir-siparis").length === 1, yz(a).slice(0, 300));
        await a.bas("#app .appbar [data-sip-panel]"); bak("sipariş paneli: tek düğme, ne olacağını yazar", /Sipariş verdiğin mağaza\s*Ürünleri geçmiş siparişlere taşınır/.test(sh(a)) && a.t.d.querySelectorAll("#sheet [data-sip-verdim]").length === 1 && sh(a).includes(ad("hotic")) && !/vermedim/.test(sh(a)), sh(a));
        await a.bas('#sheet [data-sip-verdim="hotic"]');
        bak("sipariş paneli: Sipariş verdim denince geçmişe geçer", a.ls("ir-siparis").length === 2 && a.ls("ir-siparis")[0].s === "hotic" && a.ls("ir-siparis")[0].no === "" && a.ls("ir-cart").length === 0, sh(a));
        bak("sipariş paneli: ekran sepette kalır, sepet yenilenir, düğme kalkar", /^#\/sepet/.test(a.t.w.location.hash) && /Sepetin boş/.test(a.t.d.getElementById("app").textContent) && !!a.t.d.querySelector('#app a.sip-kart') && !a.t.d.querySelector("#sheet") && !a.t.d.querySelector("[data-sip-panel]"), a.t.w.location.hash);
        await a.git("/siparisler"); const g = a.t.d.getElementById("app");
        bak("geçmiş siparişler: iki sipariş, mağaza, ürün ve numara görünür", g.querySelectorAll(".cgroup").length === 2 && g.textContent.includes(uc[2].n) && g.textContent.includes(uc[1].n) && /Sipariş no: 9876543210/.test(g.textContent) && (g.textContent.match(/Sipariş no/g) || []).length === 1 && !/undefined|null/.test(g.textContent), g.textContent);
        { const h = [...g.querySelectorAll(".cgroup a.cad")].map(x => x.getAttribute("href")); bak("geçmiş siparişler: her ürün kendi sayfasına bağlıdır", h.length === 2 && h.every(x => /^#\/dipbu\?p=.+/.test(x)), h.join());
          await a.git(h[0].slice(1)); bak("geçmiş siparişler: satıştaki ürünün sayfası açılır", yz(a).includes(uc[1].n) && !/artık satışta görünmüyor|artık listede yok/.test(yz(a)) && !!a.t.d.querySelector("#app .it"), yz(a).slice(0, 200)); await a.git("/siparisler"); }
        await a.bas("#app [data-sip-geri]"); bak("geçmiş siparişler: yanlış geçen sipariş sepete geri alınır", a.ls("ir-siparis").length === 1 && a.ls("ir-cart").length === 1 && a.ls("ir-cart")[0].u === uc[1].u);
        await a.bas("#app [data-sip-sil]"); bak("geçmiş siparişler: Sil yalnız kaydı siler, boş ekran yazar", a.ls("ir-siparis").length === 0 && a.ls("ir-cart").length === 1 && /Henüz siparişin yok/.test(yz(a)));
        await a.git("/profil"); bak("profil: Geçmiş siparişler satırı var", !!a.t.d.querySelector('#app a[href="#/siparisler"]') && a.t.hatalar.length === 0, a.t.hatalar.join(" | ")); a.t.w.close();
        // Sırayla ödemede onay görülmezse yalnız sıradaki mağaza önerilir; listeden kalkan ürün sipariş kaydındaki hâliyle açılır
        const k = await kur(true, uc.slice(1)); await k.bas("[data-sira-basla]"); k.dinle.cart({ json: JSON.stringify(tam([uc[2]])) }); k.sip({ d: "odeme" }); await k.kapan(null);
        bak("sipariş: sırada mağaza varken onay görülmediyse sorulmaz, sıradaki önerilir", new RegExp("Sıradaki: " + ad("hotic")).test(sh(k)) && !/tamamladın mı|vermedim/.test(sh(k)) && !k.ls("ir-siparis") && k.ls("ir-cart").length === 2, sh(k)); await k.bas("#sheet [data-sira-sonraki]");
        bak("sipariş: sıradaki mağaza açılır, geçmişe gidilmez", k.acilan.length === 2 && k.acilan[1].title === ad("hotic") && /^#\/sepet/.test(k.t.w.location.hash), k.t.w.location.hash);
        k.dinle.cart({ json: JSON.stringify(tam([uc[1]])) }); k.sip({ d: "odeme" }); k.sip({ d: "tamam", no: "" }); await k.kapan(null);
        bak("sipariş: son mağazanın onayı görülünce ürün geçmişe geçer, ekran sepette kalır; onayı görülmeyen mağaza sepette durur", k.ls("ir-siparis").length === 1 && k.ls("ir-siparis")[0].s === "hotic" && k.ls("ir-cart").length === 1 && k.ls("ir-cart")[0].u === uc[2].u && !k.t.d.querySelector("#sheet.open") && /^#\/sepet/.test(k.t.w.location.hash) && k.t.hatalar.length === 0, k.t.w.location.hash + k.t.hatalar.join(" | ")); k.t.w.close();
        const yok = { u: "https://www.dagi.com.tr/dipbu-test-olmayan-urun-1", sz: "M", n: "Kalkan Ürün", img: "", b: "Beden", p: uc[2].p, g: "" };
        const m = await ac("/#/siparisler", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-siparis", JSON.stringify([{ id: "x1", s: "dagi", no: "", t: Date.now(), l: [yok] }])); });
        const mb = m.d.querySelector("#app a.cad"), mt = () => m.d.getElementById("app").textContent; if (mb) mb.click(); await bekle(300); for (let i = 0; i < 60 && /yükleniyor/.test(mt()); i++) await bekle(500);
        const my = mt();
        bak("geçmiş siparişler: listeden kalkan ürün kayıttaki hâliyle açılır, fiyat ve sepete ekle yazmaz", (!katVar || /Kalkan Ürün/.test(my)) && (katVar ? /artık satışta görünmüyor/ : /artık satışta görünmüyor|Ürün yüklenemedi/).test(my) && !/\d TL|Sepete ekle/.test(my) && m.hatalar.length === 0, my.slice(0, 200) + m.hatalar.join(" | ")); m.w.close();
        // Elle taşıma (29 Aralık 2026): sepette soru ve "sipariş verdim" yazısı yok; sağ üstteki düğme paneli açar, her mağazanın kendi satırı, Geri al
        const v = await kur(true, uc.slice(1)), vs = v.t.w.localStorage.getItem("ir-cart"), vd = () => [...v.t.d.querySelectorAll("#sheet [data-sip-verdim]")], ust = () => [...v.t.d.querySelectorAll("#app .appbar-in > *")];
        bak("sipariş paneli: sepette sipariş yazısı yok, düğme sağ üstte profilin yanında, yazısız", !/sipariş(ini)? ver|vermedim|tamamladın mı/i.test(v.t.d.getElementById("app").textContent) && !v.t.d.querySelector("#app [data-sip-verdim]") && ust().length === 3 && ust()[1].matches("button.icon-btn[data-sip-panel]") && ust()[1].getAttribute("aria-label") === "Sipariş verdim" && !ust()[1].textContent && ust()[2].matches(".prof-btn"), v.t.d.getElementById("app").textContent.slice(0, 300));
        await v.bas("[data-sip-panel]");
        bak("sipariş paneli: sepetteki her mağaza bir kez, adı ve ürün sayısıyla, sepetteki sırayla", vd().map(x => x.dataset.sipVerdim).join() === "dagi,hotic" && vd().every(x => x.getAttribute("aria-label") === ad(x.dataset.sipVerdim) + " siparişini verdim" && x.parentNode.querySelector("b").textContent === ad(x.dataset.sipVerdim) && x.parentNode.querySelector("small").textContent === "1 ürün" && x.textContent === "Sipariş verdim"), sh(v));
        await v.bas("#sheet [data-close-sheet]"); await bekle(300); bak("sipariş paneli: kapatınca hiçbir şey değişmez", !v.t.d.querySelector("#sheet") && v.t.w.localStorage.getItem("ir-cart") === vs && !v.ls("ir-siparis"));
        await v.bas("[data-sip-panel]"); await v.bas('#sheet [data-sip-verdim="dagi"]');
        bak("sipariş elle: yalnız o mağazanın ürünü geçmişe geçer, panel kapanır, ekran sepette kalır", (v.ls("ir-siparis") || []).length === 1 && v.ls("ir-siparis")[0].s === "dagi" && v.ls("ir-siparis")[0].l.length === 1 && v.ls("ir-siparis")[0].l[0].u === uc[2].u && v.ls("ir-cart").length === 1 && v.ls("ir-cart")[0].u === uc[1].u && /^#\/sepet/.test(v.t.w.location.hash) && !v.t.d.querySelector("#sheet") && !!v.t.d.querySelector("#app a.sip-kart"), v.t.w.location.hash);
        await v.bas("#toast .toast-geri");
        bak("sipariş elle: Geri al sepeti olduğu gibi geri getirir", v.ls("ir-siparis").length === 0 && v.t.w.localStorage.getItem("ir-cart") === vs && /^#\/sepet/.test(v.t.w.location.hash) && v.t.d.querySelectorAll("#app .cgroup.ayri").length === 2, v.t.w.location.hash);
        await v.bas('[data-cart-auto="dagi"]'); v.dinle.cart({ json: JSON.stringify(tam([uc[2]])) }); v.sip({ d: "odeme" }); await v.kapan(null); const vq = v.t.d.querySelector("#sheet"); await v.bas("[data-sip-panel]");
        bak("sipariş paneli: ödemesi görülen mağaza da bir kez yazar, kendiliğinden soru açılmaz", !vq && vd().map(x => x.dataset.sipVerdim).join() === "dagi,hotic", sh(v));
        await v.bas('#sheet [data-sip-verdim="dagi"]'); await v.bas("#toast .toast-geri"); bak("sipariş elle: ödemesi görülen mağazada da Geri al her şeyi geri getirir", v.t.w.localStorage.getItem("ir-cart") === vs && !v.ls("ir-siparis").length && !!v.ls("ir-sip-bek").dagi);
        await v.bas('#app [data-cart-del="' + uc[2].u + '"]'); await v.bas("[data-sip-panel]"); bak("sipariş paneli: ödemesi görülüp ürünü sepetten çıkarılan mağaza da yazar", vd().map(x => x.dataset.sipVerdim).join() === "hotic,dagi" && v.t.hatalar.length === 0, sh(v) + v.t.hatalar.join(" | ")); v.t.w.close();
        // Ödeme görülmeden "onay", eklenemeyen ürün
        const b = await kur(true, [uc[2]]); await b.bas("[data-cart-auto]"); b.dinle.cart({ json: JSON.stringify(tam([uc[2]])) }); b.sip({ d: "tamam", no: "", y: 1 });
        bak("sipariş: ödeme ekranı hiç görülmediyse onay kesin sayılmaz, taşınmaz", !b.ls("ir-siparis") && b.ls("ir-cart").length === 1 && !!b.ls("ir-sip-bek").dagi); await b.kapan(null);
        bak("sipariş: soru açılmaz, ürün sepette kalır", !b.t.d.querySelector("#sheet") && !/tamamladın mı|vermedim/.test(yz(b)) && !!b.t.d.querySelector("#app [data-sip-panel]") && b.ls("ir-cart").length === 1 && !b.ls("ir-siparis"));
        await b.bas("[data-cart-auto]"); b.dinle.cart({ json: JSON.stringify({ items: [{ u: uc[2].u, sz: (uc[2].sz && uc[2].sz[0]) || "", ok: false, err: "Stokta kalmamış" }], total: null }) }); b.sip({ d: "odeme" }); b.sip({ d: "tamam", no: "12345678" }); await b.kapan(null);
        bak("sipariş: mağazanın sepetine giremeyen ürün sipariş edilmiş sayılmaz, eklenemediği yazar", !b.ls("ir-siparis") && b.ls("ir-cart").length === 1 && /Stokta kalmamış/.test(sh(b)) && b.t.hatalar.length === 0, b.t.hatalar.join(" | ")); b.t.w.close();
        const e = await kur(true, [uc[2]]); await e.bas("[data-cart-auto]"); e.dinle.cart({ json: JSON.stringify(tam([uc[2]])) }); e.sip({ d: "odeme" }); e.sip({ d: "tamam", no: "" }); const e1 = e.ls("ir-siparis") || [];
        bak("sipariş: numara yazmasa da onay yazısı görülünce sormadan geçer", e1.length === 1 && e1[0].no === "" && e.ls("ir-cart").length === 0, JSON.stringify(e1)); e.sip({ d: "tamam", no: "55667788" }); await e.kapan(null);
        bak("sipariş: sonradan gelen numara aynı kayda yazılır", e.ls("ir-siparis").length === 1 && e.ls("ir-siparis")[0].no === "55667788" && /^#\/sepet/.test(e.t.w.location.hash) && !e.t.d.querySelector("#sheet.open") && e.t.hatalar.length === 0, sh(e)); e.t.w.close();
        const c = await kur(true, [uc[2]], { izleYok: 1 }); await c.bas("[data-cart-auto]"); bak("sipariş: tanıyan betik inmezse mağaza yine açılır", c.acilan.length === 1 && c.acilan[0].izle === "", c.acilan.length); c.t.w.close(); }
      // Sitede (uygulama dışında): "Ödemeye geç" uygulamayı indirme penceresini açar; mağaza adresi yokken bağlantı konmaz, ürünleri mağazada açma yolu kalır
      { const s = await ac("/sepet", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-cart", JSON.stringify(uc.slice(1).map(x => ({ u: x.u, sz: (x.sz && x.sz[0]) || "", n: x.n })))); });
        const d = [...s.d.querySelectorAll("[data-cart-go]")], sh = () => s.d.querySelector("#sheet.open") || s.d.getElementById("sheet");
        bak("site sepeti: çok mağazada düğme mağazanın adını yazar", d.length === 2 && d.every(b => b.textContent === s.w.BRANDS[b.closest(".cgroup").querySelector("[data-odeme]").dataset.odeme].name + " ödemesine geç"), d.map(b => b.textContent).join());
        const od = new RegExp(require("./sosyal/kalip/telefon").ODEME); bak("günün kombini videosu sepetteki ödeme düğmesini yazısından bulur (tools/sosyal/kalip/telefon.js ODEME)", od.test("Ödemeye geç") && d.length > 0 && d.every(b => od.test(b.textContent)), d.map(b => b.textContent).join());
        s.w.DIPBU_UYGULAMA = { ios: "", android: "" }; d[0].click(); await bekle(400);
        bak("site sepeti: uygulama yokken 'çok yakında' yazar, indirme bağlantısı konmaz", /Ödemeye uygulamada geç/.test(sh().textContent) && /çok yakında/.test(sh().textContent) && !sh().querySelector("[data-uyg-indir]"), sh().textContent.slice(0, 200));
        sh().querySelector("[data-cart-ac]").click(); await bekle(400);
        bak("site sepeti: ürünler mağazanın sitesinde açılabilir", !!sh().querySelector('a.step-link[href^="https:"]') && s.hatalar.length === 0, s.hatalar.join(" | ")); s.w.close(); }
      // Ödeme ekranına geçilemeyen mağaza (Kütahya üyelik istiyor): "Sepete git" yazar, sepette durur, adres verilmez
      for (const m of ["hatemoglu", "saatsaat"]) { const x = urun(m); if (x) { const h = await kur(true, [x]), yz = (h.t.d.querySelector("[data-cart-auto]") || {}).textContent; await h.bas("[data-cart-auto]");
        bak("sepet: " + m + " 'Ödemeye geç' yazar, adres verilir, T.C. sorulmaz", yz === "Ödemeye geç" && h.acilan.length === 1 && /"sadeceSepet":0/.test(h.acilan[0].fill) && /Caferağa/.test(h.acilan[0].fill) && !/"tc":/.test(h.acilan[0].fill), yz + " " + h.acilan.length); h.t.w.close(); } }
      for (const s of ["kutahyaporselen"]) { const x = urun(s); if (!x) continue;
        const h = await kur(true, [x]), b = h.t.d.querySelector("[data-cart-auto]"), yz = (b || {}).textContent; await h.bas("[data-cart-auto]");
        bak("sepet: " + s + " 'Sepete git' yazar, sepette durur, adres verilmez ve sorulmaz", yz === "Sepete git" && h.acilan.length === 1 && /"sadeceSepet":1/.test(h.acilan[0].fill) && !/Caferağa/.test(JSON.stringify(h.acilan[0])) && !h.t.d.querySelector(".cadres"), yz + " " + h.acilan.length); h.t.w.close(); }
      // "Ürün ekle" en düşük fiyat sırasıyla açılmaz: önerilen sıra, sepettekinin cinsiyeti, eksik tutarı tamamlayan fiyat
      { const x = (w0.DEALS || []).find(y => y.s === "dagi" && !y.bp && y.now > 500 && y.now < 1200 && (y.g || []).length === 1);
        bak("ürün ekle: denenecek ürün var", !!x);
        if (x) { const h = await kur(true, [x]), l = (h.t.d.querySelector(".cfree") || { getAttribute: () => "" }).getAttribute("href"), q = new URLSearchParams(l.split("?")[1] || ""), eksik = Math.ceil(Math.round((1500 - x.now) * 100) / 100); h.t.w.close();
          bak("ürün ekle: sıralama önerilen, cinsiyet ve eksik tutar seçili", !!l && !q.get("s") && q.get("k") === x.g[0] && +q.get("fa") === eksik, l + " " + x.now);
          const m = await ac(l.replace(/^#/, "")); bak("ürün ekle: açılan mağaza sayfasında ürün var", m.adet() > 0, m.adet()); m.w.close(); } }
      { const h = await kur(true, uc.slice(1)); bak("adres: yeni biçimde kaydedilen adres açılışta silinmez", JSON.parse(h.t.w.localStorage.getItem("ir-addr")).l[0].mahalle === "Caferağa");
        { const o = await kur(true, uc.slice(1), { kayit: a => Object.assign({ tc: "10000000146" }, a) }), L = o.t.w.localStorage; await o.bas("[data-cart-auto]"); bak("adres: doğrulamadan önceki kayıt bütünüyle silinir, sepet kalır, ödemede form istenir", L.getItem("ir-addr") === null && JSON.parse(L.getItem("ir-cart")).length === 2 && o.acilan.length === 0 && !!o.t.d.querySelector("[data-cart-adres]")); o.t.w.close(); } h.t.w.location.hash = "#/adres"; await bekle(700);
        { const w = {}; const ko = f => new Function("window", fs.readFileSync(path.join(ROOT, "data/adres", f + ".js"), "utf8"))(w); ko("iller"); w.ADRES_IL.forEach(x => ko(x[0]));
          bak("adres listesi: 81 il, her ilçenin mahallesi var", w.ADRES_IL.length === 81 && w.ADRES_IL.every(x => x[2].length && x[2].every(i => (w.ADRES_MAH[x[0]][i] || []).length))); }
        bak("adres formu: T.C. kimlik numarası sorulmaz", !!h.t.d.querySelector("[name=ilce]") && !h.t.d.querySelector("[name=tc]") && !/kimlik/i.test(h.t.d.querySelector("form").textContent)); h.t.w.close(); }
      // Teslimat e-postası (22 Aralık): hesaptan dolmaz, Apple'ın gizli adresi geçmez, kodla doğrulanmadan ödemeye geçilmez
      { const tek = uc.slice(1, 2), J = (s, j) => ({ ok: s === 200, status: s, json: async () => j, text: async () => JSON.stringify(j) }), uye = e => ({ oturum: "o.i", ad: "Ali", eposta: e, saglayici: "apple", taban: {}, at: Date.now() });
        const epl = h => JSON.parse(h.t.w.localStorage.getItem("ir-addr")).ep; const gizli = "x7ab@privaterelay.appleid.com", sh = h => h.t.d.getElementById("sheet") || { textContent: "", querySelector: () => null };
        const yazKod = async (h, v) => { const f = h.t.d.getElementById("ep-form"); f.elements.kod.value = v; f.dispatchEvent(new h.t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(300); };
        { const h = await kur(false, tek, { uye: uye("ali@ornek.com") }); h.t.w.location.hash = "#/adres"; await bekle(700);
          bak("e-posta: adres formu hesaptaki e-postayı yazmaz, otomatik doldurma kapalı", h.t.d.querySelector("[name=eposta]").value === "" && h.t.d.querySelector("[name=eposta]").autocomplete === "off"); h.t.w.close(); }
        { const h = await kur(true, tek, { uye: uye(gizli) }); h.t.w.location.hash = "#/adres"; await bekle(700);
          const i = h.t.d.querySelector("[name=eposta]"); i.value = gizli; h.t.d.querySelector("[name=tel]").value = "5321234567"; await h.bas("[data-addr-save]");
          bak("e-posta: gizli adres kaydedilmez", /Apple'ın gizli adresi/.test(h.t.d.getElementById("addr-err").textContent)); bak("adres formu: hata yazısı hatalı alanın içinde, altında", i.closest("label").contains(h.t.d.getElementById("addr-err")) && !h.t.d.getElementById("addr-err").hidden); h.t.w.close(); }
        { const h = await kur(true, tek, { adr: { eposta: "ali@ornek.com" }, ep: [" "], uye: uye("Ali@ornek.com") }); await h.bas("[data-cart-auto]");
          bak("e-posta: girişte doğrulanmış adresle aynıysa kod istenmez", h.acilan.length === 1);
          bak("e-posta: giriş adresi cihazda doğrulanmış kalır, çıkıştan sonra kod istenmez", epl(h).includes("ali@ornek.com")); h.t.w.close(); }
        { const is = [], h = await kur(true, tek, { adr: { eposta: "ali@ornek.com" }, ep: [" "], uye: uye("veli@ornek.com"), posta: async y => { is.push(y); return J(200, { ok: true, bekle: 60 }); } }); await h.bas("[data-cart-auto]");
          bak("e-posta: başka hesapla girişte adresin e-postası doğrulanmış sayılmaz", h.acilan.length === 0 && is.join() === "kod" && !epl(h).includes("ali@ornek.com")); h.t.w.close(); }
        // Google/Apple adresiyle aynı e-posta: kod gitmez, nedeni yazılır (23 Aralık: "kod gelmeden onayladı")
        { const is = [], h = await kur(true, tek, { adr: { eposta: "ali@ornek.com" }, ep: [" "], uye: Object.assign(uye("ali@ornek.com"), { saglayici: "google" }), posta: async y => { is.push(y); return J(200, { ok: true, bekle: 60 }); } }); h.t.w.location.hash = "#/adres"; await bekle(900);
          const f = h.t.d.getElementById("addr-form"), nd = ["ali@ornek.com", "baska@ornek.com", "ali@ornek.com"].map(v => { f.elements.eposta.value = v; f.elements.eposta.dispatchEvent(new h.t.w.Event("input", { bubbles: true })); return h.t.d.getElementById("ep-durum").textContent; }), ko = a => new Function("window", fs.readFileSync(path.join(ROOT, "data/adres", a + ".js"), "utf8"))(h.t.w); ko("iller"); ko("34"); const sec = (n, v) => { const o = h.t.d.createElement("option"); o.textContent = v; f.elements[n].innerHTML = ""; f.elements[n].appendChild(o); f.elements[n].value = v; };
          f.elements.tel.value = "5321234567"; f.elements.adres.value = "Moda Caddesi No 12 Daire 3"; f.elements.izin.checked = f.elements.onay.checked = true; sec("il", "İstanbul"); sec("ilce", "Kadıköy"); sec("mahalle", h.t.w.ADRES_MAH["34"]["Kadıköy"][0]); await h.bas("[data-addr-save]"); const y = h.t.d.getElementById("toast").textContent;
          bak("e-posta: giriş adresiyle kaydedince kod gitmez, nedeni yazılır", !is.length && /Bu e-posta doğrulanmış, kod istenmez/.test(y) && nd[0] === "Bu e-posta doğrulanmış, kod istenmez." && /doğrulama kodu göndeririz/.test(nd[1]) && epl(h).includes("ali@ornek.com"), is.join() + " " + y + " " + nd.join("|") + (h.t.d.getElementById("addr-err") || {}).textContent); h.t.w.close(); }
        { const is = []; const h = await kur(true, tek, { ep: [" "], posta: async (y, g) => { is.push([y, g]); return y === "kod" ? J(200, { ok: true, bekle: 60 }) : g.kod === "123456" ? J(200, { ok: true }) : J(400, { hata: "Kod yanlış." }); } });
          await h.bas("[data-cart-auto]");
          bak("e-posta: doğrulanmamış adresle mağaza açılmaz, yazılan adrese kod gider", h.acilan.length === 0 && is.length === 1 && is[0][1].eposta === "deneme@example.com" && /kod gönderdik/.test(sh(h).textContent), JSON.stringify(is) + sh(h).textContent);
          bak("e-posta: yeniden gönder bir dakika bekletir, adresi düzelt var", sh(h).querySelector("[data-ep-yeni]").disabled && !!sh(h).querySelector("[data-ep-duzelt]"));
          await yazKod(h, "000000"); bak("e-posta: yanlış kodda ödeme açılmaz", /Kod yanlış/.test(sh(h).textContent) && !epl(h).includes("deneme@example.com"));
          await yazKod(h, "123456"); await h.bas("[data-cart-auto]"); bak("e-posta: doğru koddan sonra ödemeye geçilir", h.acilan.length === 1 && h.t.hatalar.length === 0, h.t.hatalar.join(" | "));
          h.t.w.location.hash = "#/adres"; await bekle(900); const f = h.t.d.getElementById("addr-form"); f.elements.adres.value = "Moda Caddesi No 12 Daire 3"; f.elements.tel.value = "5321234567"; f.elements.eposta.value = "yeni@example.com"; f.elements.onay.checked = true;
          const ko = a => new Function("window", fs.readFileSync(path.join(ROOT, "data/adres", a + ".js"), "utf8"))(h.t.w); ko("iller"); ko("34"); const sec = (n, v) => { const o = h.t.d.createElement("option"); o.textContent = v; f.elements[n].innerHTML = ""; f.elements[n].appendChild(o); f.elements[n].value = v; };
          sec("il", "İstanbul"); sec("ilce", "Kadıköy"); sec("mahalle", (h.t.w.ADRES_MAH["34"]["Kadıköy"] || [])[0]); await h.bas("[data-addr-save]");
          bak("e-posta: adres değişince yeniden doğrulanır", is[is.length - 1][0] === "kod" && is[is.length - 1][1].eposta === "yeni@example.com" && !epl(h).includes("yeni@example.com") && epl(h).includes("deneme@example.com"), h.t.d.getElementById("addr-err") && h.t.d.getElementById("addr-err").textContent); h.t.w.close(); }
        // Adres uzunluğu: sınıra yaklaşınca sayaç görünür; sınırdan önce kaydedilmiş uzun adres silinmez, kısaltılması istenir
        { const uzun = "Deneme Sokak ".repeat(14) + "No 12 Daire 34", h = await kur(true, tek, { adr: { adres: uzun } }), L = () => JSON.parse(h.t.w.localStorage.getItem("ir-addr")).l[0].adres; h.t.w.location.hash = "#/adres"; await bekle(700);
          const e = h.t.d.getElementById("addr-form").elements.adres, k = () => h.t.d.getElementById("adr-say"), y = v => { e.value = v; e.dispatchEvent(new h.t.w.Event("input", { bubbles: true })); return k().hidden ? "" : k().textContent; }, ilk = k().textContent;
          bak("adres sınırı: eski uzun adres durur, kısaltması istenir", e.value === uzun && L() === uzun && /Biraz kısalt/.test(ilk), ilk);
          const m = +e.getAttribute("maxlength"), s = [y("Moda Caddesi No 12"), y("a".repeat(m - 10)), y("a".repeat(m))]; bak("adres sınırı: sayaç yalnızca yaklaşınca görünür", m > 0 && m <= 200 && s[0] === "" && s[1] === (m - 10) + "/" + m && /numarası sığdı mı/.test(s[2]), JSON.stringify(s)); h.t.w.close(); }
        // Adreslerim: birden fazla adres; varsayılan seçili gelir, sepette tek dokunuşla değişir; doğrulanmış e-posta ikinci adreste kod istemez
        { const is = [], h = await kur(true, tek, { kayit: a => ({ s: 2, l: [a, Object.assign({}, a, { id: "a2", etk: "İş", mahalle: "Barbaros", eposta: "is@example.com" })], v: "a1", ep: [a.eposta] }), posta: async (y, g) => { is.push(g.eposta); return J(200, { ok: true, bekle: 60 }); } }), L = () => JSON.parse(h.t.w.localStorage.getItem("ir-addr"));
          bak("adreslerim: sepette varsayılan adres yazar", /Kadıköy, İstanbul/.test(h.t.d.querySelector(".cadres").textContent)); await h.bas(".cadres"); await h.bas('[data-adr-sec="a2"]');
          bak("adreslerim: sepette dokununca adres değişir, varsayılan kalır", /İş/.test(h.t.d.querySelector(".cadres").textContent) && L().v === "a1"); await h.bas(".cadres"); await h.bas("[data-adr-yeni]"); await bekle(500);
          bak("pencereden sayfaya geçiş: sepette 'Yeni adres ekle' formu açar, geçmişte pencere durumu kalmaz", h.t.w.location.hash === "#/adres/yeni" && !!h.t.d.getElementById("addr-form") && !(h.t.w.history.state && h.t.w.history.state.pencere), h.t.w.location.hash);
          bak("pencereden sayfaya geçiş: iPhone'da bozulan location.replace kullanılmaz", !/location\.replace\((?!["'])/.test(fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "")));
          h.t.w.history.back(); await bekle(600); await h.bas("[data-cart-auto]");
          bak("adreslerim: yeni e-postalı adres doğrulanmadan ödemeye geçmez", h.acilan.length === 0 && is.join() === "is@example.com"); await h.bas("[data-ep-duzelt]"); await bekle(700);
          bak("adreslerim: 'adresi düzelt' seçili adresi açar", h.t.w.location.hash === "#/adres/a2" || h.t.d.querySelector("[name=etk]").value === "İş");
          h.t.w.location.hash = "#/adres/yeni"; await bekle(900); const f = h.t.d.getElementById("addr-form");
          bak("adreslerim: yeni adres boş açılır, doğrulanmış e-posta tek dokunuşla yazılır", !f.elements.ad.value && !f.elements.eposta.value && await h.bas('[data-ep-kullan="deneme@example.com"]') && f.elements.eposta.value === "deneme@example.com");
          const sec = (n, v) => { const o = h.t.d.createElement("option"); o.textContent = v; f.elements[n].innerHTML = ""; f.elements[n].appendChild(o); f.elements[n].value = v; }, ko = a => new Function("window", fs.readFileSync(path.join(ROOT, "data/adres", a + ".js"), "utf8"))(h.t.w); ko("iller"); ko("34");
          f.elements.ad.value = "Ayşe"; f.elements.soyad.value = "Kaya"; f.elements.tel.value = "5321234567"; f.elements.adres.value = "Moda Caddesi No 12 Daire 3"; f.elements.izin.checked = f.elements.onay.checked = true; f.elements.vars.checked = true; sec("il", "İstanbul"); sec("ilce", "Kadıköy"); sec("mahalle", h.t.w.ADRES_MAH["34"]["Kadıköy"][0]); await h.bas("[data-addr-save]");
          bak("adreslerim: doğrulanmış e-postayla eklenen adres kod istemez, varsayılan olur", is.length === 1 && L().l.length === 3 && L().v === L().l[2].id, JSON.stringify(L()).slice(0, 300) + (h.t.d.getElementById("addr-err") || {}).textContent);
          h.t.w.location.hash = "#/profil"; await bekle(700); bak("adreslerim: profilde üç adres ve ekle satırı", h.t.d.querySelectorAll('a.p-row[href^="#/adres/a"]').length === 3 && !!h.t.d.querySelector('a.p-row[href="#/adres/yeni"]') && /Varsayılan/.test(h.t.d.body.textContent) && /E-posta doğrulanmadı/.test(h.t.d.body.textContent));
          h.t.w.location.hash = "#/adres/" + L().v; await bekle(700); await h.bas("[data-addr-del]"); await h.bas("[data-addr-del]");
          bak("adreslerim: silinen adres gider, varsayılan kalan adrese geçer", L().l.length === 2 && L().v === "a1" && h.t.hatalar.length === 0, h.t.hatalar.join(" | ")); h.t.w.close(); }
        { let kp = 0; const h = await kur(true, tek, { ep: [" "], posta: async () => (kp++ ? J(200, { ok: true, bekle: 60 }) : J(503, { kapali: true })) }); await h.bas("[data-cart-auto]");
          bak("e-posta: kod gönderilemiyorsa onaysız adresle ödemeye geçilmez, yalnızca sepet önerilir", /Kod şu an gönderilemiyor/.test(sh(h).textContent) && !sh(h).querySelector("[name=kod]") && !!sh(h).querySelector("[data-cart-only]") && !epl(h).includes("deneme@example.com") && h.acilan.length === 0, sh(h).textContent);
          await h.bas("[data-ep-yeni]"); bak("e-posta: hizmet dönünce aynı pencerede kod istenir", /kod gönderdik/.test(sh(h).textContent) && !!sh(h).querySelector("[name=kod]") && h.t.hatalar.length === 0, sh(h).textContent + h.t.hatalar.join("|")); h.t.w.close(); } }
      const q = await kur(false, uc.slice(1)); await q.bas("[data-sira-basla]");
      bak("sırayla öde: adres yoksa mağaza açılmaz, adres sorulur", q.acilan.length === 0 && !!q.t.d.querySelector("[data-cart-adres]"));
      // İlk alışverişteki pencere (Bahadır, 22 Aralık: "adres ekle çalışmıyor"): iki düğmesi de tek mağazada denenir
      { const i1 = await kur(null, [uc[2]]); await i1.bas("[data-cart-auto]"); await i1.bas("[data-cart-adres]"); await bekle(400);
        const form = i1.t.w.location.hash.indexOf("#/adres") === 0 && !!i1.t.d.getElementById("addr-form") && !i1.t.d.getElementById("sheet") && !(i1.t.w.history.state && i1.t.w.history.state.pencere); i1.t.w.close();
        const i2 = await kur(null, [uc[2]]); await i2.bas("[data-cart-auto]"); await i2.bas("[data-cart-only]");
        bak("ilk alışveriş: 'Adres bilgilerimi gir' formu açar, 'Yalnızca sepeti doldur' mağazayı yalnızca sepetle açar", form && i2.acilan.length === 1 && /"sadeceSepet":1/.test(i2.acilan[0].fill || ""), form + " " + i2.acilan.length); i2.t.w.close(); }
      await q.bas("[data-sira-sepet]");
      bak("sırayla öde: adres vermeden yalnızca sepet doldurulabilir", q.acilan.length === 1 && /"sadeceSepet":1/.test(q.acilan[0].fill)); q.t.w.close();
      // Akinon mağazası (servisle sepet): tükenen bedende sürücüye düşülmez, başka hatada düşülür
      const ak = p.t.w.DEALS.find(x => ["gap", "koton", "ms", "madamecoco", "sportive"].includes(x.s) && x.sz && x.sz.length && x.st !== 0);
      if (ak) {
        const k = await kur(true, [ak]); await k.bas("[data-cart-auto]");
        const calistir = async secilir => {
          const ss = {}, yanit = j => ({ status: 200, text: async () => JSON.stringify(j) });
          const f = async u => /format=json/.test(u) ? yanit(secilir === null ? {} : { product: { pk: 1 }, variants: [{ attribute_key: "beden", options: [{ label: ak.sz[0], is_selectable: secilir, product: { pk: 2, in_stock: true } }] }] }) : yanit({ basket: { basketitem_set: [] } });
          const AF = Object.getPrototypeOf(async function () {}).constructor;
          const j = JSON.parse(await new AF("fetch", "document", "sessionStorage", k.acilan[0].cart)(f, { cookie: "" }, { setItem: (a, b) => { ss[a] = b; }, removeItem: a => { delete ss[a]; }, getItem: a => ss[a] || null }));
          return { j, drv: !!ss.dipbuUseDrv };
        };
        // Ölçü seçenek değil ürünün kendi özelliğiyse (havlu 50x70): aynı ölçü eklenir, farklı ölçü eklenmez
        const havlu = async olcu => {
          let sepet = []; const ss = {}, yanit = j => ({ status: 200, text: async () => JSON.stringify(j) });
          const f = async (u, o) => { if (/format=json/.test(u)) return yanit({ product: { pk: 7, in_stock: true, attributes: { EbatBoyut: olcu } }, variants: [] }); if (o && o.method === "POST") sepet = [{ product: { pk: 7 } }]; return yanit({ basket: { basketitem_set: sepet } }); };
          const AF = Object.getPrototypeOf(async function () {}).constructor, kod = k.acilan[0].cart.replace(/\)\(\[\{"u":.*?\}\]\)/, ')([{"u":"/havlu","sz":"50x70 cm"}])');
          return JSON.parse(await new AF("fetch", "document", "sessionStorage", kod)(f, { cookie: "" }, { setItem: (a, b) => { ss[a] = b; }, removeItem: a => { delete ss[a]; }, getItem: a => ss[a] || null }));
        };
        const h1 = await havlu("50 x 70 cm"), h2 = await havlu("70 x 140 cm");
        bak("sepet: ölçüsü ürünün kendi özelliği olan havlu eklenir, başka ölçü eklenmez", h1.items[0].ok && !h1.fallback && !!h2.fallback, JSON.stringify([h1, h2]));
        // Çocuk bedeni: "9-10 Yaş" = "9-10Y"; "9-10 Yaş" ile "9-10 Ay" ya da "10-11Y" aynı sayılmaz
        const yasB = async (istenen, secenek) => {
          let sepet = []; const ss = {}, yanit = j => ({ status: 200, text: async () => JSON.stringify(j) });
          const f = async (u, o) => { if (/format=json/.test(u)) return yanit({ product: { pk: 7, in_stock: true }, variants: [{ attribute_key: "beden", options: secenek.map((l, i) => ({ label: l, product: { pk: 20 + i, in_stock: true } })) }] }); if (o && o.method === "POST") sepet = [{ product: { pk: JSON.parse(o.body).product } }]; return yanit({ basket: { basketitem_set: sepet } }); };
          const AF = Object.getPrototypeOf(async function () {}).constructor, kod = k.acilan[0].cart.replace(/\)\(\[\{"u":.*?\}\]\)/, ')([{"u":"/cocuk","sz":"' + istenen + '"}])');
          const j = JSON.parse(await new AF("fetch", "document", "sessionStorage", kod)(f, { cookie: "" }, { setItem: (a, b) => { ss[a] = b; }, removeItem: a => { delete ss[a]; }, getItem: a => ss[a] || null }));
          return !j.fallback && j.items[0].ok ? secenek[sepet[0].product.pk - 20] : "";
        };
        const y1 = await yasB("9-10 Yaş", ["8-9Y", "9-10Y", "10-11Y"]), y2 = await yasB("9-10 Yaş", ["9-10 Ay", "10-11Y"]), y3 = await yasB("6-9 Ay", ["6-9M", "9-12M"]);
        bak("sepet: '9-10 Yaş' ile '9-10Y' aynı beden, ay ile yaş karışmaz", y1 === "9-10Y" && y2 === "" && y3 === "6-9M", JSON.stringify([y1, y2, y3]));
        const x1 = await yasB("XXL", ["XL", "2XL", "3XL"]), x2 = await yasB("XXL", ["XL", "3XL"]), x3 = await yasB("3XL", ["XXL", "XXXL"]);
        bak("sepet: 'XXL' ile '2XL' aynı beden, komşu beden alınmaz (Sportive)", x1 === "2XL" && x2 === "" && x3 === "XXXL", JSON.stringify([x1, x2, x3]));
        // Mağaza telefonu kayıtlı üyeye ait sayarsa (servis yanıtı) sürücüye "uye" işareti bırakılır; başka hatada bırakılmaz
        const misafir = async hata => {
          const ss = {}, yanit = (j, s) => ({ status: s || 200, text: async () => JSON.stringify(j) });
          const f = async (u, o) => o && o.method === "POST" ? yanit({ errors: { non_field_errors: [hata] } }, 400) : yanit({ context_list: [{ page_name: "IndexPage", page_context: {} }] });
          const AF = Object.getPrototypeOf(async function () {}).constructor;
          await new AF("fetch", "document", "sessionStorage", k.acilan[0].checkoutScript.replace(/"onay":0/, '"onay":1').replace(/"riza":1/, '"riza":0'))(f, { cookie: "" }, { setItem: (a, b) => { ss[a] = b; }, removeItem: a => { delete ss[a]; }, getItem: a => ss[a] || null });
          return ss.dipbuUye || "";
        };
        bak("sepet: 'telefon kayıtlı' yanıtı tanınır, başka hata karışmaz", (await misafir("Bu telefon numarası sistemimizde kayıtlıdır")) === "1" && (await misafir("Geçersiz istek")) === "");
        // İzin verilmemişse mağazanın kutuları kullanıcıya bırakılır
        bak("sepet: izin verilmemişse zorunlu kutular kullanıcıya bırakılır", !/"onay":1/.test(k.acilan[0].fill + k.acilan[0].checkoutScript) && /"onay":0/.test(k.acilan[0].checkoutScript) && (k.acilan[0].fill.match(/"onay":0/g) || []).length >= 2, (k.acilan[0].fill.match(/"onay":./g) || []).join());
        // Zorunlu kutular izni ilk ödemede bir kez sorulur; yanıtsız mağazaya gidilmez (26 Aralık: isteğe bağlı kutu görülmediği için her mağazada duruluyordu)
        { const cf = o => (o.fill.match(/"onay":./g) || []).concat(o.checkoutScript.match(/"onay":./g) || []).join(), L = h => JSON.parse(h.t.w.localStorage.getItem("ir-addr")), sh = h => (h.t.d.getElementById("sheet") || {}).textContent || "", SOR = /Doğrudan ödeme ekranına gidelim mi/;
          for (const [y, ad] of [["1", "verilirse kutular işaretlenir, doğrudan gidilir"], ["0", "verilmezse kutular kullanıcıya kalır"]]) {
            const h = await kur(true, [ak], { sor: 1 }); await h.bas("[data-cart-auto]"); const sordu = SOR.test(sh(h)) && h.acilan.length === 0;
            await h.bas('[data-kutu="' + y + '"]'); await bekle(500); const c = h.acilan[0] ? cf(h.acilan[0]) : "";
            h.dinle.closed({}); await bekle(300); (h.t.d.querySelectorAll("#sheet [data-close-sheet]")).forEach(e => e.click()); await bekle(300);   // mağaza ekranı kapanmadan ikinci kez açılmaz (çift dokunma koruması)
            await h.bas("[data-cart-auto]"); await bekle(300);
            bak("kutu izni: ilk ödemede sorulur, " + ad + ", bir daha sorulmaz", sordu && h.acilan.length === 2 && L(h).on === +y && new RegExp("^(\"onay\":" + y + ",?)+$").test(c) && cf(h.acilan[1]) === c && !SOR.test(sh(h)) && h.t.hatalar.length === 0, [sordu, h.acilan.length, L(h).on, c, sh(h).slice(0, 80), h.t.hatalar.join()].join(" | ")); 
            if (y === "1") { h.t.w.location.hash = "#/izinler"; await bekle(700); await h.bas('[data-izin="kutu"]'); bak("kutu izni: İzinlerim'den geri alınır", L(h).on === 0); }
            h.t.w.close(); }
          // İzin, verildiği metnin sürümüyle geçerlidir: kapsam değişince (ya da sürümsüz eski izinde) yeniden sorulur, kaydı ayrı satıra yazılır
          const izinK = h => JSON.parse(h.t.w.localStorage.getItem("ir-izin") || "[]");
          for (const [ad, kay] of [["sürümsüz eski", { onay: 1 }], ["eski metne verilmiş", null]]) {
            const e = await kur(true, [ak], kay ? { sor: 1, adr: kay } : { kayit: a => ({ s: 2, l: [a], v: "a1", ep: [a.eposta], on: 1, os: "2026-01-01" }), sor: 1 }); await e.bas("[data-cart-auto]"); const e0 = SOR.test(sh(e)) && /bir kez daha soruyoruz/.test(sh(e)) && e.acilan.length === 0, dt = e.t.d.querySelector("#sheet details");
            bak("kutu izni: " + ad + " izin yeni metin için sayılmaz, Detay'da yapılanlar tek tek yazar", e0 && dt && !dt.open && ["aydınlatma metni", "satış sözleşmesi", "yurt dışına aktarılmasına açık rızanı da senin adına", "çerezlerini kabul etmeyiz", "ödeme düğmesi de sende"].every(x => dt.textContent.includes(x)), sh(e).slice(0, 300));
            await e.bas('[data-kutu="1"]'); await bekle(500); const kl = izinK(e); bak("kutu izni: " + ad + " izin yenilenince metnin sürümü ve zamanı kaydedilir", e.acilan.length === 1 && /"onay":1/.test(cf(e.acilan[0])) && kl.length === 1 && kl[0].k === "kutu" && kl[0].a === 1 && kl[0].s === L(e).os && !isNaN(Date.parse(kl[0].t)), JSON.stringify(kl)); e.t.w.close(); }
          { const g = await kur(true, [ak], { kayit: a => ({ s: 2, l: [a], v: "a1", ep: [a.eposta], on: 0 }) }), rz = ["gap", "ms", "sportive", "madamecoco"].includes(ak.s); await g.bas("[data-cart-auto]"); bak("rıza kutusu olan misafir formu atlanmaz, öteki mağazada servis sürer", g.acilan.length === 1 && g.acilan[0].checkoutScript.includes('"riza":' + (rz ? 1 : 0)) && /a\.onay === 0 \|\| a\.riza/.test(g.acilan[0].checkoutScript), ak.s); g.t.w.close(); }
          { const g = await kur(true, [ak], { kayit: a => ({ s: 2, l: [a], v: "a1", ep: [a.eposta], on: 1, os: "2026-12-30" }), sor: 1 }); await g.bas("[data-cart-auto]"); bak("veri onayını da kapsayan izinle misafir formu her mağazada geçilir", g.acilan.length === 1 && g.acilan[0].checkoutScript.includes('"riza":0') && /"onay":1/.test(g.acilan[0].checkoutScript) && /"riza":1/.test(g.acilan[0].fill), ak.s); g.t.w.close(); }
          const v = await kur(true, uc, { sor: 1, adr: { onay: 0 } }); await v.bas("[data-sira-basla]"); const v0 = SOR.test(sh(v)) && v.acilan.length === 0; v.t.d.querySelector("[data-close-sheet]") ? await v.bas("[data-close-sheet]") : v.t.w.history.back(); await bekle(500); const v1 = v.acilan.length === 0 && L(v).on === undefined;
          await v.bas("[data-sira-basla]"); await v.bas('[data-kutu="1"]'); await bekle(500); bak("kutu izni: sırayla ödede de bir kez sorulur, kapatılırsa izin sayılmaz", v0 && v1 && v.acilan.length === 1 && /"onay":1/.test(cf(v.acilan[0])), [v0, v1, v.acilan.length].join()); v.t.w.close();
          // Bahadır, 26 Aralık: kutu işaretlenmeden adres kaydedilmez; kendiliğinden işaretli gelmez, nedeni yazar
          const z = await kur(true, [ak], { sor: 1 }), F = () => z.t.d.getElementById("addr-form"); z.t.w.location.hash = "#/adres/a1"; await bekle(1500); const z0 = F().elements.onay.checked; F().elements.etk.value = "Ev"; F().elements.tel.value = "5321234567"; F().elements.adres.value = "Moda Caddesi No 12 Daire 3";
          for (const a of ["iller", "34"]) new Function("window", fs.readFileSync(path.join(ROOT, "data/adres", a + ".js"), "utf8"))(z.t.w); for (const [n, d] of [["il", "İstanbul"], ["ilce", "Kadıköy"], ["mahalle", z.t.w.ADRES_MAH["34"]["Kadıköy"][0]]]) { const o = z.t.d.createElement("option"); o.textContent = d; F().elements[n].innerHTML = ""; F().elements[n].appendChild(o); F().elements[n].value = d; } await z.bas("[data-addr-save]");
          const zy = (z.t.d.getElementById("addr-err") || {}).textContent || "", z1 = !!F() && L(z).on === undefined && !L(z).l[0].etk && !z.t.d.getElementById("addr-err").hidden; F().elements.onay.checked = true; await z.bas("[data-addr-save]"); await bekle(500);
          bak("adres formu: zorunlu kutu izni işaretlenmeden kaydedilmez, nedeni yazar", !z0 && z1 && /kutuyu da işaretle/.test(zy) && L(z).on === 1 && L(z).l[0].etk === "Ev", [z0, z1, zy, L(z).on].join(" | "));
          z.t.w.location.hash = "#/sepet"; await bekle(700); await z.bas("[data-cart-auto]"); await bekle(300); bak("kutu izni: formda verilince ödemede sorulmaz, doğrudan gidilir", z.acilan.length === 1 && /"onay":1/.test(cf(z.acilan[0])) && z.t.hatalar.length === 0, z.t.hatalar.join());
          // Posta kodu (30 Aralık): mahalleden gelir ve görünür; kullanıcının yazdığı kod, mahalle değişse de kalır; sildiği kod geri gelmez; açık adreste yazan kod önce gelir
          { new Function("window", fs.readFileSync(path.join(ROOT, "data/adres/p34.js"), "utf8"))(z.t.w); z.t.w.location.hash = "#/adres/yeni"; await bekle(700); const E = F().elements, W = z.t.w, ps = [];
            const olay = (e, t) => e.dispatchEvent(new W.Event(t, { bubbles: true })), yz = (n, d) => { E[n].value = d; olay(E[n], "input"); }, mh = async (ilce, m) => { for (const [n, d] of [["il", "İstanbul"], ["ilce", ilce], ["mahalle", m]]) { const o = z.t.d.createElement("option"); o.textContent = d; E[n].innerHTML = ""; E[n].appendChild(o); E[n].value = d; } olay(E.mahalle, "change"); await bekle(200); ps.push(E.pk.value); };
            await mh("Kadıköy", "Caferağa Mah"); await mh("Beşiktaş", "Levent Mah"); yz("pk", "34999"); await mh("Kadıköy", "Caferağa Mah"); yz("pk", ""); await bekle(200); ps.push(E.pk.value); await mh("Beşiktaş", "Levent Mah"); yz("adres", "Deneme Sokak 3, 34335 Beşiktaş"); ps.push(E.pk.value);
            bak("adres formu: posta kodu mahalleden gelir, görünür ve değiştirilebilir; kullanıcının yazdığı kalır", ps.join() === "34710,34330,34999,,34330,", ps.join()); z.t.w.location.hash = "#/sepet"; await bekle(400); }
          z.t.w.location.hash = "#/adres/yeni"; await bekle(700); bak("adres formu: yeni adreste izin kutusu kendiliğinden işaretli gelmez", !F().elements.onay.checked && !F().elements.izin.checked); z.t.w.close(); }
        // Zorunlu kutuları bize bırakmayan (onay 0) kullanıcıda misafir formu arkadan gönderilmez: kutular sayfada kendisine sorulur
        { let post = 0; const AF = Object.getPrototypeOf(async function () {}).constructor, src = k.acilan[0].checkoutScript, src0 = src;
          const r = await new AF("fetch", "document", "sessionStorage", src0)(async (u, o) => { if (o && o.method === "POST") post++; return { status: 200, text: async () => JSON.stringify({ context_list: [{ page_name: "IndexPage", page_context: {} }] }) }; }, { cookie: "" }, { setItem() {}, removeItem() {}, getItem: () => null });
          bak("sepet: zorunlu kutular kullanıcıdaysa misafir formu arkadan gönderilmez", post === 0 && JSON.parse(r).stop === "onay", r + " " + post); }
        // GAP: aynı adres ikinci kez "zaten mevcut" denirse adres başlığı değiştirilip bir kez daha denenir, sonra durulur
        const adresTekrar = async kabul => {
          const ss = {}, basliklar = [], kargo = [], yanit = (j, s) => ({ status: s || 200, text: async () => JSON.stringify(j) }), sf = (...n) => ({ context_list: n.map(x => ({ page_name: x, page_context: { country: { pk: 1 }, addresses: [], shipping_options: [{ pk: 4, name: "Mağazadan Teslim", shipping_amount: "0.00" }, { pk: 6, name: "Ertesi Gün", shipping_amount: "149.99" }, { pk: 5, name: "Standart", shipping_amount: "99.99" }] } })) });
          const f = async (u, o) => {
            if (/address\/city/.test(u)) return yanit([{ pk: 1, name: "İstanbul" }]); if (/address\/township/.test(u)) return yanit([{ pk: 2, name: "Kadıköy" }]); if (/district/.test(u)) return yanit([{ pk: 3, name: "Caferağa" }]);
            if (o && o.method === "POST" && /\/address\//.test(u)) { const b = String(o.body), m = /title=([^&]*)/.exec(b) || /"title":"([^"]*)"/.exec(b); basliklar.push(decodeURIComponent(m[1])); return kabul && basliklar.length > 1 ? yanit({ pk: 9 }) : yanit({ non_field_errors: "hash_data zaten mevcut" }, 406); }
            if (/ShippingOption/.test(u)) kargo.push((/shipping_option\D+(\d+)/.exec(String(o.body)) || [])[1]);
            if (o && o.method === "POST") return yanit(sf("ShippingOptionSelectionPage"));
            return yanit(sf("AddressSelectionPage"));
          };
          const AF = Object.getPrototypeOf(async function () {}).constructor;
          const c = JSON.parse(await new AF("fetch", "document", "sessionStorage", k.acilan[0].checkoutScript.replace(/"onay":0/, '"onay":1'))(f, { cookie: "" }, { setItem: (a, b) => { ss[a] = b; }, removeItem: a => { delete ss[a]; }, getItem: a => ss[a] || null }));
          return { c, basliklar, kargo };
        };
        const g1 = await adresTekrar(true), g2 = await adresTekrar(false);
        bak("sepet: aynı adres reddedilirse yeni başlıkla kaydedilir; yine reddedilirse durulur", g1.c.done && g1.basliklar.length === 2 && g1.basliklar[0] !== g1.basliklar[1] && !g2.c.done && g2.basliklar.length <= 3, JSON.stringify([g1, g2]).slice(0, 300));
        bak("sepet: ödeme hazırlığı en ucuz adrese teslimi seçer (M&S: ertesi gün değil standart)", g1.kargo.join() === "5", JSON.stringify(g1.kargo));
        bak("devam et: uygulamaya sürdürme betiği verilir, yalnızca sepette verilmez", /"devam":"DEVAM_NO"/.test(k.acilan[0].resume || "") && !p.acilan[2].resume && /"devam":"DEVAM_NO"/.test(p.acilan[0].resume || ""));
        const tuk = await calistir(false), yok = await calistir(null);
        bak("sepet: mağaza 'tükendi' derse sürücü denenmez, ürün eklendi sayılmaz", !tuk.drv && !tuk.j.items[0].ok && tuk.j.items[0].err === "Stokta kalmamış", JSON.stringify(tuk));
        bak("sepet: servis ürünü okuyamazsa sürücüye düşülür", yok.drv, JSON.stringify(yok)); k.t.w.close();
      } else bak("sepet: Akinon mağazası verisi var", false);
      const z = await kur(true, uc.slice(2));
      bak("sırayla öde: tek mağazada düğme çıkmaz", !z.t.d.querySelector("[data-sira-basla]") && !!z.t.d.querySelector("[data-cart-auto]")); z.t.w.close();
      // Sepet sayfası: satırdan beden değişir, eski beden sepette kalmaz; ekrandaki genel toplam ürünlerin toplamından az olamaz
      const bx = (w0.DEALS || []).find(x => x.s === "koton" && (x.sz || []).length > 2), v = await kur(true, [bx, uc[1]]);
      const sep = () => JSON.parse(v.t.w.localStorage.getItem("ir-cart")), para = s => parseFloat(String(s).replace(/[^\d,]/g, "").replace(",", "."));
      const topl = para((v.t.d.querySelector(".cbar-t b") || {}).textContent), kart = [...v.t.d.querySelectorAll(".cgroup .csum.tot b")].reduce((q, e) => q + para(e.textContent), 0);
      bak("sepet sayfası: genel toplam, mağaza toplamlarının toplamıdır", kart > 0 && Math.abs(topl - kart) < 0.01, topl + " / " + kart);
      bak("sepet sayfası: mağaza toplamı açılmadan görünür ve bilinen kargoyu içerir", [...v.t.d.querySelectorAll(".cgroup")].every(g => { const e0 = g.querySelector(".csum.tot b"), t = e0.textContent, f = [...g.querySelectorAll(".cprice")].reduce((q, e) => q + para(e.firstChild.textContent), 0), k = /Kargo([\d.,]+ TL)/.exec(g.querySelector(".code").textContent); return !!e0.closest("details:not([open]) > summary") && Math.abs(f + (k ? para(k[1]) : 0) - para(t)) < 0.01; }), [...v.t.d.querySelectorAll(".cgroup")].map(g => g.textContent).join(" | "));
      const hz = [...v.t.d.querySelectorAll(".crow")].map(e => { const a = e.querySelector("a.cgor") || { getAttribute: () => "" }; return [(e.querySelector("a.cad") || {}).hash || "", a.getAttribute("aria-label"), a.href || ""]; });
      bak("sepet sayfası: ürün Dipbu sayfasına, alt bağlantı mağazadaki ürüne gider", hz.length === 2 && hz.every(h => /^#\/dipbu\?p=/.test(h[0]) && /mağazasında gör$/.test(h[1]) && /^https:/.test(h[2])) && hz.some(h => h[1] === "Koton mağazasında gör"), JSON.stringify(hz));
      const bdn = '[data-cart-beden="' + bx.u + '"]'; await v.bas(bdn); await v.bas('[data-eski][data-sz="' + bx.sz[1] + '"]');
      bak("sepet sayfası: beden değişince satır aynı yerde kalır, eskisi silinir", sep().length === 2 && sep()[0].u === bx.u && sep()[0].sz === bx.sz[1], JSON.stringify(sep()));
      bak("sepet sayfası: yeni beden satırda yazar", (v.t.d.querySelector(bdn) || {}).textContent === "Beden " + bx.sz[1]); v.t.w.close();
      /* Aynı beden listede ve katalogda farklı yazılabilir ("XXL" / "2XL", "7-8 Yaş" / "7-8Y", "39.5" / "39,5"): stoktaki beden sepette alınabilir kalır, listede olmayan kalmaz */
      { const CF = [["XXL", "2XL", "3XL", x => !/ayakkabi|bot/.test(x.p)], ["7-8 Yaş", "7-8Y", "9-10Y", x => (x.g || []).includes("cocuk") && !/ayakkabi|bot/.test(x.p)], ["39.5", "39,5", "39", x => /ayakkabi|bot/.test(x.p)]];
        for (const [li, ka, yan, f] of CF) {
          const x = (w0.DEALS || []).find(y => f(y) && (y.sz || []).length > 1 && y.sz.includes(li)); if (!x) { bak("beden yazımı: denenecek ürün var, " + li, false); continue; }
          const q = await kur(true, [Object.assign({}, x, { sz: [ka] })]), st = () => q.t.w.DIPBU_TEST.sepetSatir()[0], w = st().x, ilk = st().ok, dg = !!q.t.d.querySelector("[data-cart-auto]");
          w.sz = [ka, "ZZ"]; q.t.w.DIPBU_TEST.sepetSatir()[0].c.sz = li; const ters = st().ok;
          w.sz = [li, "ZZ"]; st().c.sz = yan; const yanlis = st().ok; st().c.sz = "";  const bos = st().ok;
          bak("beden yazımı: listede " + li + ", sepette " + ka + " alınabilir, ödeme düğmesi durur", ilk && dg); bak("beden yazımı: listede " + ka + ", sepette " + li + " alınabilir", ters);
          bak("beden yazımı: listede " + li + ", sepette " + yan + " stokta görünmez; bedensiz satır da alınamaz", !yanlis && !bos); w.sz = x.sz; st().c.sz = ka;
          await q.bas('[data-cart-beden="' + x.u + '"]'); bak("beden yazımı: beden penceresinde yalnız " + li + " işaretli", [...q.t.d.querySelectorAll("#sheet .fo.on")].map(e => e.dataset.sz).join() === li, [...q.t.d.querySelectorAll("#sheet .fo.on")].map(e => e.dataset.sz).join());
          await q.bas("[data-close-sheet]"); await q.git("/dipbu?p=" + w.id); await q.bas('[data-item-sz="' + li + '"]'); await q.bas("[data-item-add]");
          bak("beden yazımı: " + li + " yeniden eklenince ikinci satır açılmaz (sepette " + ka + ")", q.ls("ir-cart").length === 1, JSON.stringify(q.ls("ir-cart"))); q.t.w.close();
        } }
      /* Sıra (Bahadır, 28 Aralık: "her ürün karışık duruyor"): son ürün eklenen mağaza ve mağazada son eklenen ürün üstte; fiyat, stok ve beden
         değişince yer değişmez */
      { const g2 = s => (w0.DEALS || []).filter(x => x.s === s && (x.sz || []).length > 2).slice(0, 3), [k1, k2, k3] = g2("koton"), [h1] = g2("hotic"), v3 = await kur(true, [k1, h1, k2]), W = v3.t.w;
        const dz = () => [...v3.t.d.querySelectorAll(".cgroup")].map(g => [...g.querySelectorAll("[data-cart-del]")].map(e => e.dataset.cartDel)), es = (...l) => JSON.stringify(dz()) === JSON.stringify(l.map(g => g.map(x => x.u))), ciz = async () => { await v3.git("/favoriler"); await v3.git("/sepet"); };
        bak("sepet sırası: son eklenen mağaza ve son eklenen ürün üstte", es([k2, k1], [h1]), JSON.stringify(dz()));
        { const sr = () => v3.t.d.querySelector('[data-serit="koton"]'), say = v3.t.d.querySelector(".cgroup .say"), e0 = sr(); e0.scrollLeft = 120; W.DIPBU_TEST.sepetSatir(); await v3.bas('[data-cart-del="' + h1.u + '"]'); const e1 = sr(), x1 = e1.scrollLeft; const geri = [...v3.t.d.querySelectorAll(".toast button")][0]; if (geri) geri.click(); await bekle(400);
          bak("sepet: aynı mağazanın birden çok ürünü yana kayan şerittedir, sayısı yazar, tek üründe şerit yoktur", v3.t.d.querySelectorAll(".cserit").length === 1 && e0.querySelectorAll(".crow").length === 2 && say.textContent === "2 ürün");
          bak("sepet: iki ürün yan yana sığar, noktası yoktur", v3.t.d.querySelectorAll(".cnokta").length === 0);
        /* Üç ve daha çok ürün: ekranda tam görünenlerin noktası yanar. Kart iki parça: ürünler ve sabit ödeme bölümü (Bahadır, 28 Aralık);
           ödeme bölümünden yana kaydırılırsa da ürünler kayar, dikey hareket ve sol kenar karışmaz */
        { const v4 = await kur(true, [k1, k2, k3]), W = v4.t.w, e = v4.t.d.querySelector(".cserit"), kod = v4.t.d.querySelector(".calt .csum.tot"), nk = () => [...e.nextElementSibling.children].map(i => +i.classList.contains("on")).join(""), n0 = nk();
          Object.defineProperty(e, "clientWidth", { value: 350 }); [...e.children].forEach((r, i) => { Object.defineProperty(r, "offsetLeft", { value: 12 + i * 150 }); Object.defineProperty(r, "offsetWidth", { value: 142 }); }); e.scrollTo = o => { e.scrollLeft = o.left; };
          const git_ = x => { e.scrollLeft = x; e.dispatchEvent(new W.Event("scroll")); return nk(); }, n1 = git_(130), n2 = git_(0);
          bak("sepet: üç ürünün altında üç nokta vardır, ekranda tam görünenlerinki yanar", e.children.length === 3 && n0 === "110" && n1 === "011" && n2 === "110", [n0, n1, n2].join());
          const kay = (x, dx, dy) => { e.scrollLeft = 0; const yay = (t, l) => { const o = new W.Event(t, { bubbles: true }); o.touches = l; kod.dispatchEvent(o); }; yay("touchstart", [{ clientX: x, clientY: 300 }]); [.5, 1].forEach(k => yay("touchmove", [{ clientX: x + dx * k, clientY: 300 + dy * k }])); const ara = e.scrollLeft; yay("touchend", []); return [ara, e.scrollLeft]; };
          const d1 = kay(250, -110, 5), d2 = kay(250, -40, -180), d3 = kay(10, -180, 0);
          bak("sepet: ödeme bölümünden yana kaydırınca da ürünler kayar; dikey hareket ve sol kenar kaydırmaz", !kod.closest(".cust") && d1.join() === "110,128" && d2.join() === "0,0" && d3.join() === "0,0", JSON.stringify([d1, d2, d3]));
          const dt = () => v4.t.d.querySelector('[data-odeme="koton"]'), ilk = dt(), kap = !ilk.open; ilk.open = true; await v4.bas('[data-cart-del="' + k3.u + '"]');
          bak("sepet: döküm kapalı gelir; açılırsa sepet tazelenince açık kalır", kap && dt() !== ilk && dt().open && /Ürünler.*Kargo/.test(dt().textContent)); W.close(); }
          bak("sepet: sayfa tazelenince kaydırılan ürün yerinde kalır, geri alınan ürün eski yerine döner", e1 !== e0 && x1 === 120 && es([k2, k1], [h1]), x1 + " " + JSON.stringify(dz())); }
        const s0 = W.DIPBU_TEST.sepetSatir().map(r => r.x), once = s0.map(x => [x.now, x.eff, x.sz]); s0[2].now = s0[2].eff = 1; s0[0].sz = []; await ciz(); const a = es([k2, k1], [h1]) && !v3.t.d.querySelector(".cgroup .say") && (v3.t.d.getElementById("cart-badge") || {}).textContent === "2";
        s0.forEach((x, i) => { [x.now, x.eff, x.sz] = once[i]; }); await ciz(); await v3.bas('[data-cart-beden="' + k1.u + '"]'); await v3.bas('[data-eski][data-sz="' + k1.sz[1] + '"]');
        bak("sepet sırası: fiyat, stok ya da beden değişince yer değişmez", a && es([k2, k1], [h1]), JSON.stringify(dz()));
        await v3.bas('[data-cart-del="' + h1.u + '"]'); await v3.git("/dipbu?p=" + s0[1].id); await v3.bas("[data-item-sz]"); await v3.bas("[data-item-add]"); await v3.git("/sepet");
        bak("sepet sırası: yeni eklenen ürünün mağazası en üste gelir", es([h1], [k2, k1]), JSON.stringify(dz())); W.close(); }
      /* Mağazanın sepet indirimi ve kargo sınırı (Bahadır'ın 22 Aralık Koton denemesi: 2.999,99 + 429,99 TL sepet mağazada 500 TL indirimle
         2.929,98 TL oldu, 79,99 TL kargo eklendi; Dipbu "Kargo bedava" yazıyordu). Hangi ürünün indirime girdiği bilinmez: tahmin düşülmez. */
      { const kn = (w0.DEALS || []).filter(x => x.s === "koton" && (x.sz || []).length).slice(0, 2), v2 = await kur(true, kn), W = v2.t.w, D = v2.t.d, q = s => (D.querySelector(s) || {}).textContent || "", kar = () => ([...D.querySelectorAll(".code .csum")].map(e => e.textContent).find(t => /^Kargo/.test(t)) || "");
        const gunOnce = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), T = [[2500, 500], [3500, 1000]], ciz = async (a, b, son) => { W.DIPBU_TEST.sepetSatir().forEach((r, i) => { r.x.now = r.x.eff = [a, b][i]; r.x.bp = 0; }); W.KARGO_OKU = { koton: { fee: 79.99, free: 3000, at: gunOnce(0) } }; W.SEPET_TEKLIF = { koton: { t: T, son: new Date(Date.now() + son).toISOString() } }; W.location.hash = "#/favoriler"; await bekle(300); W.location.hash = "#/sepet"; await bekle(400);
          return { n: q(".cgroup .csum.tot b"), t: q(".code"), k: kar(), f: q(".cfree"), b: q(".cbar-t"), a: q(".code details") }; };
        { const l = W.DIPBU_TEST.sepetSatir().map(r => r.x), once = l.map(x => [x.old, x.ref]); l.forEach((x, i) => { x.old = [3399.99, 0][i]; x.ref = 0; }); const y = await ciz(1699.99, 429.99, -1000);
          bak("sepet sayfası: kuruşlu iki fiyatın farkı 1 TL eksik yazılmaz (3.399,99 − 1.699,99 = 1.700)", /1\.700 TL indirim/.test(y.b), JSON.stringify(y)); l.forEach((x, i) => { [x.old, x.ref] = once[i]; }); }
        const s1 = await ciz(2999.99, 429.99, 864e5), s2 = await ciz(1000, 500, 864e5), s3 = await ciz(2999.99, 429.99, -1000), s4 = await ciz(5000, 3000, 864e5);
        bak("sepet sayfası: mağaza indirimi yazılır ama tahmin olarak düşülmez; süresi geçince görünmez", s1.n === "3.429,98 TL + kargo" && /Sepet indirimiMağazada düşebilir/.test(s1.t) && /bu tutarda seçili ürünlere sepette 500 TL indirim yapıyor/.test(s1.a) && /mağaza indirimi hariç/.test(s1.b) && /2\.500 TL üzeri 500 TL, 3\.500 TL üzeri 1\.000 TL/.test(s2.a) && !/düşebilir/.test(s2.t) && !/Sepet indirimi|indirim yapıyor/.test(s3.t), JSON.stringify([s1, s2, s3]));
        bak("sepet sayfası: indirimle sınırın altına inebilecek sepete 'Kargo bedava' yazılmaz", s1.k === "KargoÖdeme sayfasında" && /Kargo 3\.000 TL ve üzeri bedava.*79,99 TL olur/.test(s1.a) && /\+ kargo.*mağaza indirimi hariç/.test(s1.b) && /en az/.test(s2.f) && s4.k === "KargoBedava", JSON.stringify([s1.k, s2.f, s4.k]));
        // Kargo ücreti günlük okumadan gelir; cümle bulunamadıysa ya da okuma eskiyse tutar kesin gibi yazılmaz
        const kg = async o => { await ciz(1000, 500, 864e5); W.KARGO_OKU = { koton: o }; W.location.hash = "#/favoriler"; await bekle(300); W.location.hash = "#/sepet"; await bekle(400); return kar(); };
        W.eval("window.__sim = Date.now"); const k1 = await kg({ fee: 89.99, free: 3000, at: gunOnce(0) }), k2 = await kg({ yok: 1, at: gunOnce(0) }); W.Date.now = () => W.__sim.call(W.Date) + 40 * 864e5; const k3 = await kg({ fee: 89.99, free: 3000, at: gunOnce(0) }); W.Date.now = W.__sim;
        bak("sepet sayfası: kargo mağazadan okunan tutardır; doğrulanamayan kesin yazılmaz", k1 === "Kargo89,99 TL" && k2 === "KargoÖdeme sayfasında" && k3 === "KargoÖdeme sayfasında", JSON.stringify([k1, k2, k3]));
        // Mağazanın sepetinde okunan tutar aynı ürünler için mağaza toplamı olur; ürün ya da adet uymuyorsa kullanılmaz
        // Ürün verisi arkada geç yüklenirse sepetteki ürün nesneleri yenilenir, testin koyduğu fiyatlar silinir: o zaman baştan kurulur
        let ikinci = 429.99; const kondu = () => W.DIPBU_TEST.sepetSatir().every((r, i) => r.x.eff === [2999.99, ikinci][i]);
        const gor = async (total, count) => { for (let n = 0; n < 4; n++) { await ciz(2999.99, 429.99, 864e5); W.localStorage.removeItem("ir-mgt"); await v2.bas("[data-cart-auto]"); W.DIPBU_TEST.sepetSatir()[1].x.now = W.DIPBU_TEST.sepetSatir()[1].x.eff = ikinci; await v2.kapan({ items: kn.map(x => ({ u: x.u, ok: true })), count, total }); if (kondu()) break; } return { n: q(".cgroup .csum.tot b"), t: q(".code"), k: kar(), b: q(".cbar-t b"), f: q(".cfree") }; };
        const m1 = await gor("2929.98", 2), m2 = await ciz(2999.99, 459.99, 864e5), m3 = await gor("2929.98", 3), m4 = await gor("3429.98", 2);
        bak("sepet sayfası: mağazada okunan tutar indirimi ve kargosuyla toplama yansır", m1.n === "3.009,97 TL" && /Ürünler3\.429,98 TLSepet indirimi−500 TLKargo/.test(m1.t) && m1.k === "Kargo79,99 TL" && m1.b === "3.009,97 TL", JSON.stringify(m1));
        bak("sepet sayfası: sepet değişince ya da adet uymazsa okunan tutar kullanılmaz", m2.n === "3.459,98 TL + kargo" && m3.n === "3.429,98 TL + kargo" && m4.k === "KargoBedava" && !/indirimi|fark/.test(m4.t), JSON.stringify([m2, m3, m4]));
        ikinci = 399.99; const m5 = await gor("2899.98", 2); bak("sepet sayfası: mağaza açıkken canlı fiyat değişse de okunan tutar yazılır", m5.n === "2.979,97 TL", JSON.stringify(m5)); W.close(); }
      /* Sepet indirimini yalnız bir ürüne yapan mağaza (29 Aralık 2026, Hatemoğlu: 9.980, 11.980 ve iki 1.998 TL'lik ürün; Dipbu 21.762,80, mağaza 24.708 TL): birden çok üründe
         etiket fiyatı yazılır, tek üründe "Sepette" tutarı kalır; Taç'ta yalnız %25'lik indirim, öbür mağazalarda her ürünün kendi tutarı */
      { const al = (m, n) => (w0.DEALS || []).filter(x => x.s === m && (EVK_.has(x.p) || (x.sz || []).length)).slice(0, n), dene = async (l, F) => { const v = await kur(true, l), W = v.t.w, q = s => (v.t.d.querySelector(s) || {}).textContent || "";
            const koy = () => W.DIPBU_TEST.sepetSatir().forEach((r, i) => { r.x.now = F[i][0]; r.x.eff = r.x.bp = F[i][1]; r.x.old = r.x.ref = F[i][0] * 2; }); koy(); W.location.hash = "#/favoriler"; await bekle(300); koy(); W.location.hash = "#/sepet"; await bekle(400);
            const y = { f: W.DIPBU_TEST.sepetSatir().map(r => r.f).join(), s: q(".code .csum:not(.tot)"), t: q(".code"), b: q(".cbar-t"), n: (v.t.d.querySelector(".cgroup").textContent.match(/Sepette/g) || []).length }; W.close(); return y; };
        const EVK_ = new Set((w0.PRODUCTS || []).filter(p => p.g === "ev").map(p => p.k)), H = al("hatemoglu", 4), F = [[9980, 8982], [11980, 9584], [1998, 1598.4], [1998, 1598.4]], T = al("tac", 2), S = al("sportive", 2);
        const c = await dene(H, F), t1 = await dene(H.slice(0, 1), F), t2 = await dene(H.slice(0, 2), [F[0], [500, 500]]), a = await dene(T, [[3000, 2250], [1000, 750]]), a2 = await dene(T, [[3000, 1800], [1000, 750]]), o = await dene(S, [[3000, 2250], [1000, 750]]);
        bak("sepet: indirimi tek ürüne yapan mağazada (Hatemoğlu) toplam mağazanınkinden düşük yazılmaz", c.f === "9980,11980,1998,1998" && c.s === "Ürünler25.956 TL" && c.n === 0 && /Mağazada düşebilir/.test(c.t) && /her ürüne ayrı yapmıyor/.test(c.t) && /mağaza indirimi hariç/.test(c.b), JSON.stringify(c));
        bak("sepet: tek ürünün, indirimli tek ürünün ve öbür mağazaların 'Sepette' tutarı değişmez; Taç'ta yalnız %25'lik indirim", t1.f === "8982" && t1.n === 1 && t2.f === "8982,500" && a.f === "3000,1000" && a2.f === "1800,750" && o.f === "2250,750" && !/ayrı yapmıyor/.test(t1.t + t2.t + a2.t + o.t), JSON.stringify([t1, t2, a, a2, o])); }
      { const kn = (w0.DEALS || []).find(x => x.s === "koton" && (x.sz || []).length), v2 = await kur(true, [kn]), W = v2.t.w;
        // Mağazanın sepet tutarı farklıysa söylenir, aynıysa söylenmez
        await v2.bas("[data-cart-auto]");
        const tutar = async top => { const ss = {}; let sepet = []; const yanit = j => ({ status: 200, text: async () => JSON.stringify(j) }), AF = Object.getPrototypeOf(async function () {}).constructor;
          const f = async (u, o) => { if (/format=json/.test(u)) return yanit({ product: { pk: 1 }, variants: [{ attribute_key: "beden", options: [{ label: kn.sz[0], is_selectable: true, product: { pk: 2, in_stock: true } }] }] }); if (o && o.method === "POST") sepet = [{ product: { pk: 2 } }]; return yanit({ basket: { basketitem_set: sepet, total_quantity: 1, total_amount: top } }); };
          return JSON.parse(await new AF("fetch", "document", "sessionStorage", v2.acilan[0].cart)(f, { cookie: "" }, { setItem: (a, b) => { ss[a] = b; }, removeItem: a => { delete ss[a]; }, getItem: a => ss[a] || null })).fark || ""; };
        const f1 = await tutar(String(kn.now + 700)), f2 = await tutar(String(kn.now));
        bak("sepet: mağazanın tutarı Dipbu'dakinden farklıysa yazılır, aynıysa yazılmaz", /^Mağaza tutarı .* TL, Dipbu'da .* TL$/.test(f1) && f2 === "", JSON.stringify([f1, f2])); W.close(); }
      // Düşüşü ölçülmeyen ürün sepette satılmaya devam eder, mağazanın yazdığı eski fiyatla (indirimi hiç olmayan: aşağıda DENEMED)
      const gx = (w0.DEALS || []).find(x => x.r30 > 0 && x.tk >= 7 && x.now >= x.r30 && !(x.bp > 0) && !(x.onc > x.now) && (x.sz || []).length && x.old > x.now);
      if (gx) { const g = await kur(true, [gx]), sat = g.t.d.querySelector(".crow");
        bak("sepet sayfası: düşüşü ölçülmeyen ürün sepette kalır, mağazanın eski fiyatı yazar", !!sat && !sat.classList.contains("off") && !!sat.querySelector("s") && !!g.t.d.querySelector(".cbar [data-cart-auto]"), gx.u); g.t.w.close(); }
    }
  } });
  // 0) Yüzdenin yönelme eki: uygulamanın yardımcısı (yuzdeYe) 1–100 arası her sayıda, sayının okunuşundan bağımsız
  //    hesaplanan ekle aynı (son sözcüğün son ünlüsü: kalın → a, ince → e; ünlüyle biten sözcükte araya y)
  bolum(3, async () => { {
    const t = await ac("/", w => { w.DIPBU_TEST = {}; });
    const BIR = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"], ON = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
    const okunus = n => n === 100 ? "yüz" : (ON[Math.floor(n / 10)] + " " + BIR[n % 10]).trim();
    const ek = n => { const s = okunus(n).split(" ").pop(), u = s.match(/[aeıioöuü]/g).pop(); return (/[aeıioöuü]$/.test(s) ? "y" : "") + (/[aıou]/.test(u) ? "a" : "e"); };
    const f = t.w.DIPBU_TEST.yuzdeYe, yanlis = [];
    for (let n = 1; n <= 100; n++) { const b = "%" + n + "'" + ek(n); if (!f || f(n) !== b) yanlis.push(n + ": " + (f ? f(n) : "yok") + " ≠ " + b); }
    bak("yüzde eki: 1–100 arası her sayıda doğru (%82'ye, %40'a, %54'e, %70'e, %61'e, %100'e)", yanlis.length === 0, yanlis.slice(0, 5).join(" · ") || [82, 40, 54, 70, 61, 100].map(f).join(" "));
    t.w.close();
  } });
  // 1) Dip fiyatlar listesi
  bolum(5, async () => { {
    const t = await ac("/");
    bak("dip listesi: kartlar çiziliyor", t.kart() >= 20, t.kart() + " kart");
    bak("dip listesi: açılış iskeleti kalkmış", !t.d.querySelector(".iskelet"));
    bak("ana sayfa: liste başlığı yazıyor", !!t.d.querySelector(".lsay"), (t.d.querySelector(".lsay") || {}).textContent);
    bak("dip listesi: katalog dosyası istenmiyor", t.istenen.filter(f => f !== "index.js").length === 0, t.istenen.length + " dosya");
    bak("dip listesi: alt menüde 5 sekme", t.d.querySelectorAll("#tabbar a").length === 5);
    // 2) Ürün sayfası
    const ilk = t.d.querySelector(".pcard"); const ad = ilk ? ilk.textContent : "";
    await (async () => { if (ilk) { ilk.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(800); } })();
    bak("ürün sayfası açılıyor", /[?&]p=/.test(t.w.location.search) && !!t.d.querySelector(".it, #it-gal, .it-media"), t.w.location.pathname + t.w.location.search);
    bak("ürün sayfası: fiyat yazıyor", / TL/.test((t.d.getElementById("app") || {}).textContent || ""));
    t.w.history.back(); await bekle(900);
    bak("geri dönüş: liste yeniden geliyor", t.kart() >= 20, t.kart() + " kart");
    bak("dip listesi ve ürün sayfası: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  } });
  // 2b) Ürün sayfasından benzer ürüne geçiş: yeni ürün sayfanın başından açılır; geri gelince eski konum döner.
  //     Alt çubukta mağazaya giden bağlantı (ortaklık bağlantısı) ve Dipbu sepeti düğmesi var.
  bolum(6, async () => { {
    const kaydir = w => { w.__sy = 0; Object.defineProperty(w, "scrollY", { get: () => w.__sy || 0, configurable: true }); Object.defineProperty(w, "pageYOffset", { get: () => w.__sy || 0, configurable: true });
      w.scrollTo = (a, b) => { w.__sy = a && typeof a === "object" ? (a.top || 0) : (+b || 0); }; };
    const t = await ac("/", kaydir);
    const ilk = t.d.querySelector(".pcard"); await (async () => { if (ilk) { ilk.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(800); } })();
    const p1 = new t.w.URLSearchParams(t.w.location.search).get("p");
    const sep = t.d.querySelector(".actionbar .it-sep"), dug = [...t.d.querySelectorAll(".actionbar .btn")];
    bak("ürün sayfası: alt çubukta fiyat ve 'Sepete ekle' (uygun üründe yanında 'Kendinde gör'), 'Mağazaya git' ve 'Mankende gör' yok", !!sep && dug.every(e => e === sep || e.matches("[data-av-urun]")) && dug.length <= 2 && !/Mankende gör/.test(t.d.querySelector(".actionbar").textContent) && sep.classList.contains("accent") && !!t.d.querySelector(".actionbar .it-barp b") && !/Mağazaya git/.test(t.d.getElementById("app").textContent), dug.map(e => e.textContent).join(" | "));
    const benzer = [...t.d.querySelectorAll(".section .rail .pcard")].find(a => !String(a.getAttribute("href") || "").includes(p1));
    t.w.__sy = 1800;
    await (async () => { if (benzer) { benzer.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(900); } })();
    const p2 = new t.w.URLSearchParams(t.w.location.search).get("p");
    bak("benzer ürüne geçince yeni ürün sayfanın başından açılıyor", !!benzer && !!p2 && p2 !== p1 && t.w.__sy === 0, "p " + p1 + " → " + p2 + ", kaydırma " + t.w.__sy);
    t.w.history.back(); await bekle(900);
    bak("geri gelince önceki ürün eski konumunda", new t.w.URLSearchParams(t.w.location.search).get("p") === p1 && t.w.__sy === 1800, "kaydırma " + t.w.__sy);
    bak("benzer ürün geçişi: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  } });
  // 2d) Kök sayfadan uygulama içinde mağaza sayfasına geçip "Tüm ürünler": katalog parçaları kökten (/data/katalog/) istenmeli.
  //     <base> yokken adres /marka/hotic olunca dosyalar /marka/data/katalog/... diye isteniyor, ürünler açılmıyordu.
  bolum(6, async () => { if (katVar) {
    const t = await ac("/");
    const git = h => { t.w.history.pushState(null, "", h); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); };
    git("/magazalar"); await bekle(1200); git("/marka/hotic"); await t.durul();
    const yanlis = t.istenen.filter(f => /\//.test(f));
    bak("uygulama içinde mağazanın tüm ürünleri açılıyor (katalog kökten iniyor)", t.kart() > 0 && !/açılamadı/.test((t.d.getElementById("app") || {}).textContent || ""), t.kart() + " kart" + (yanlis.length ? ", yanlış yol: " + yanlis[0] : ""));
    t.w.close();
  } });
  // 2c) Mağazanın beden bildirmediği ürün (Ayakkabı Dünyası, Fitmoda): 22 Aralık'tan beri hiçbir listede görünmez (tools/feed/beden-ayar.json), numara gelince
  //     kendiliğinden döner. Favoride, sepette ve bağlantıda gizli.js'ten çalışır: "STD" düğmesi yok, bedenin mağazada seçileceği yazıyor.
  //     Liste henüz gizlemeden önceki yenilemeden kaldıysa ürün katalog dosyasından alınır.
  bolum(12, async () => { if (katVar) {
    const oku = f => { const w = {}; try { new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(w); } catch (e) {} return w; }, G = oku("gizli.js").KATGIZLI || {}, K = "ayakkabidunyasi|bot", STD = a => (a[6] || []).join() === "STD";
    const D = (G[K] && G[K].r.some(STD) ? G[K] : (oku("ayakkabidunyasi-bot.js").KATALOG || {})[K]) || { r: [] }, X = D.r.find(STD), gizliMi = !(((oku("ayakkabidunyasi-bot.js").KATALOG || {})[K] || { r: [] }).r.some(STD));
    if (!X) { console.log("NOT: bedeni bildirilmeyen bot yok, deneme atlandı"); return; }
    const U = D.ub + X[3], kur = ek => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); Object.entries(ek || {}).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v))); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) }); }, app = t => (t.d.getElementById("app") || {}).textContent || "", hata = [];
    const snap = { [U]: { s: "ayakkabidunyasi", b: X[7], n: X[0], now: X[1], old: X[2] || X[1], p: "bot", g: ["kadin"], img: X[4] ? D.ib + X[4] : "", sz: X[6], aff: "", seen: "", kat: 1 } };
    const f = await ac("/favoriler", kur({ "ir-like": [U], "ir-katsnap": snap })), id = f.w.DIPBU_TEST.bil.pidOf(U); bak("bedeni bildirilmeyen ürün: favoride duruyor", [...f.d.querySelectorAll(".pcard")].some(a => a.dataset.pu === U) && !/artık listede değil/.test(app(f)), app(f).slice(0, 120)); hata.push(...f.hatalar); f.w.close();
    const c = await ac("/sepet", kur({ "ir-cart": [{ u: U, sz: "", n: X[0] }], "ir-katsnap": snap })); bak("bedeni bildirilmeyen ürün: sepette duruyor", app(c).includes(X[0]) && !/stokta (değil|görünmüyor)|artık listede/i.test(app(c)), app(c).slice(0, 200)); hata.push(...c.hatalar); c.w.close();
    const t = await ac("/dipbu?p=" + id + "&mz=ayakkabidunyasi&kt=bot", kur()); bak("bedensiz ürün: 'STD' beden düğmesi yok, beden bilgisinin mağazada olduğu yazıyor", !t.d.querySelector("[data-item-sz]") && !!t.d.querySelector(".it-szyok") && !/\bSTD\b/.test(app(t)), app(t).slice(0, 80)); hata.push(...t.hatalar); t.w.close();
    if (gizliMi) { const m = await ac("/marka/ayakkabidunyasi", kur()); bak("bedeni bildirilmeyen ürün: mağaza sayfasında bot ve ayakkabı yok, sayfa çalışıyor", m.kart() > 0 && ![...m.d.querySelectorAll(".pcard")].some(k => /(^|\s)(bot|sneaker|babet|loafer|sandalet|terlik)$/i.test(((k.querySelector(".pn") || {}).textContent || "").trim())), m.kart() + " kart"); hata.push(...m.hatalar); m.w.close(); }
    const kotu = hata.filter(h => !(gizliMi && /ayakkabidunyasi-bot\.js/.test(h)));   // dizin gelmeden istenen, artık olmayan kategori dosyası: uygulama gizli.js'e geçer
    bak("bedeni bildirilmeyen ürün: JS hatası yok", !kotu.length, kotu.join(" · "));
  } });
  // 3) Diğer ekranlar
  bolum(17, async () => { for (const [ad, yol, sec] of [["kategoriler", "/kategoriler", ".kt-izgara a.kt"], ["arama", "/ara", "input"], ["sepet", "/sepet", ".appbar"], ["profil", "/profil", ".appbar"], ["favoriler", "/favoriler", ".appbar"], ["mağaza sayfası", "/marka/koton", ".appbar"], ["kategori sayfası", "/urun/ayakkabi", ".appbar"]]) {
    const t = await ac(yol);
    bak(ad + " ekranı çiziliyor", !!t.d.querySelector("#app " + sec) && !t.d.querySelector(".iskelet") && !t.d.querySelector("#app-fail") && t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  } });
  /* Ürün sayfasında Kendinde gör (24 Aralık 2026): hangi üründe çıktığı, sunucunun aynı kuralı katalogdan okuyarak uyguladığı ve istemin
     kişiyi hiçbir üründe çıplak bırakmadığı. Sonra ürün sayfasındaki akış: düğme, istek, avatarı olmayan kişi, Plus olmayan kişi. */
  bolum(12, async () => {
    const os = require("os"), d = fs.mkdtempSync(path.join(os.tmpdir(), "tek-")), url = f => require("url").pathToFileURL(path.join(d, f)).href, oku = f => fs.readFileSync(path.join(ROOT, "api", f), "utf8");
    fs.writeFileSync(path.join(d, "package.json"), '{"type":"module"}'); fs.writeFileSync(path.join(d, "giyilir.js"), oku("giyilir.js"));
    fs.writeFileSync(path.join(d, "manken.js"), UYG + oku("manken.js").replace(/^import .*$/gm, "").replace("extends DurableObject", "") + "\nexport { flux };\n");
    fs.writeFileSync(path.join(d, "galeri.js"), oku("galeri.js")); for (const f of ["jpeg.js", "avatar-iz.js", "yapay.js", "maliyet.js"]) fs.writeFileSync(path.join(d, f), oku(f));
    fs.writeFileSync(path.join(d, "avatar.js"), oku("avatar.js").replace(/^import .*cloudflare.*$/m, "").replace(/^import .*hak\.js.*$/m, "").replace("extends DurableObject", ""));
    const G = await import(url("giyilir.js")), M = await import(url("manken.js")), A = await import(url("avatar.js")), rol = G.giyilirRol, K = ["kadin"], E = ["erkek"];
    const al = t => { const i = t.indexOf("function giyilirRol"); return t.slice(i).split("\n").reduce((o, l) => { if (!o.bit) { o.l.push(l.trim()); if (/^ {0,2}}$/.test(l)) o.bit = 1; } return o; }, { l: [] }).l.join("\n"); };
    bak("kendinde gör (ürün): site ve sunucu aynı uygunluk kuralını kullanır", al(oku("giyilir.js")).length > 1500 && al(oku("giyilir.js")) === al(fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8")));
    bak("kendinde gör (ürün): alt üst takım yetişkinde takım sayılır, çocukta ve pijamada çıkmaz", rol("altust", "Keten Gömlek Pantolon Takım", K) === "takim" && rol("altust", "Bebek Takımı", ["cocuk"]) === "" && rol("altust", "Saten Pijama Takımı", K) === "");
    const yok = [["icgiyim", "Siyah Bikini Üstü", K], ["pijama", "Saten Gecelik", K], ["bluz", "Dantelli Bodysuit", K], ["pantolon", "Erkek Mayo Şort", E], ["elbise", "Plaj Elbisesi", K], ["elbise", "Yarı Transparan Tül Elbise", K], ["spor", "Sporcu Sütyeni", K],
      ["tisort", "Baskılı Tişört", ["cocuk"]], ["tisort", "Baskılı Tişört", ["kadin", "cocuk"]], ["tisort", "Baskılı Tişört", []], ["corap", "Soket Çorap", K], ["evmutfak", "Saklama Kabı", K], ["evmutfak", "Saklama Kabı", []], ["canta", "Kabin Boy Valiz", K], ["canta", "Deri Cüzdan", K], ["ayakkabi", "Beyaz Bağcık", E], ["ayakkabi", "Deri Bakım Kremi", E], ["canta", "Çanta Askısı", K], ["pantolon", "Deniz Şortu", E], ["taki", "Kol Saati", E], ["aksesuar", "Deri Kemer", E], ["constructor", "x", K]].filter(x => rol(...x));
    bak("kendinde gör (ürün): açık giysi, çocuk ürünü, ev ürünü, çorap ve giyilmeyen üründe düğme yok", yok.length === 0, JSON.stringify(yok));
    const var_ = [["pantolon", "Slim Fit Jean Pantolon", E, "alt"], ["elbise", "Pileli Mini Etek", K, "alt"], ["elbise", "Midi Elbise", K, "tek"], ["gomlek", "Keten Gömlek", E, "ust"], ["mont", "Şişme Mont", K, "dis"], ["spor", "Eşofman Takımı", E, "takim"], ["spor", "Yüksek Bel Tayt", K, "alt"], ["spor", "Galatasaray Forma", E, "ust"], ["ayakkabi", "Bağcık Detaylı Loafer", K, "ayak"], ["canta", "Omuz Çantası", K, "canta"], ["ayakkabi", "Krem Kadın Sneaker", K, "ayak"], ["ayakkabi", "Erkek Deniz Ayakkabısı", E, "ayak"], ["canta", "Zincir Askı Detaylı Çanta", K, "canta"], ["spor", "Kadın Eşofman Alt", K, "alt"], ["tisort", "Deniz Kabuğu Baskılı Tişört", K, "ust"]].filter(x => rol(x[0], x[1], x[2]) !== x[3]);
    bak("kendinde gör (ürün): giysi, ayakkabı ve çantada doğru parça", var_.length === 0, JSON.stringify(var_));
    const dosya = { "koton-bluz": { ub: "https://k.com/", ib: "https://cdn.shopify.com/", r: [["Kadın Bodysuit", 1, 0, "body", "b.jpg", "k", [], "Koton"], ["Kadın Saten Bluz", 1, 0, "bluz", "s.jpg", "k", [], "Koton"], ["Kız Çocuk Bluz", 1, 0, "cc", "c.jpg", "c", [], "Koton"]] }, "koton-icgiyim": { ub: "https://k.com/", ib: "https://cdn.shopify.com/", r: [["Bikini Takımı", 1, 0, "bikini", "x.jpg", "k", [], "Koton"]] } };
    const cek = async a => { const ad = a.replace(/^.*\/|\.js$/g, ""); if (ad === "gizli") return { ok: true, status: 200, text: async () => 'window.KATGIZLI = {};\n' }; return dosya[ad] ? { ok: true, status: 200, text: async () => "/* [x] = */\n(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(ad.replace("-", "|")) + "] = {ub:" + JSON.stringify(dosya[ad].ub) + ",ib:" + JSON.stringify(dosya[ad].ib) + ',ab:"",at:"2026-12-24T12:28",r:' + JSON.stringify(dosya[ad].r) + "};\n" } : { ok: false, status: 404 }; };
    const ist = (p, u, c) => A.tekIstek({ s: "koton", p, u: "https://k.com/" + u, ad: "Kazak", img: "https://cdn.shopify.com/sahte.jpg" }, c || "kadin", cek), iyi = await ist("bluz", "bluz");
    const red = [await ist("bluz", "body"), await ist("bluz", "cc"), await ist("icgiyim", "bikini"), await ist("bluz", "bikini"), await ist("bluz", "yok"), await ist("bluz", "bluz", "erkek"), await A.tekIstek({}, "kadin", cek), await A.tekIstek({ s: "../x", p: "bluz", u: "https://k.com/bluz" }, "kadin", cek)];
    const kop = await A.tekIstek({ s: "koton", p: "bluz", u: "https://k.com/bluz" }, "kadin", async () => ({ ok: false, status: 500 }));
    bak("kendinde gör (ürün): sunucu ürünü katalogdan okur, istemcinin yazdığı ada ve fotoğrafa bakmaz", iyi.tek === 1 && iyi.urunler.length === 1 && iyi.urunler[0].img === "https://cdn.shopify.com/s.jpg" && iyi.urunler[0].rol === "ust", JSON.stringify(iyi));
    bak("kendinde gör (ürün): sunucu açık giysiyi, çocuk ürününü, listede olmayanı ve başka cinsi reddeder; katalog okunamazsa üretmez", red.every(x => typeof x === "string") && /kullanılamıyor/.test(kop), JSON.stringify(red.concat(kop)));
    if (katVar) {   // günün gerçek katalog dosyalarıyla: her mağazadan bir ürün, bir de gizli.js'ten
      const w = {}; new Function("window", fs.readFileSync(path.join(KAT, "gizli.js"), "utf8"))(w);
      const ger = async a => { const y = path.join(KAT, a.replace(/^.*\//, "")); return fs.existsSync(y) ? { ok: true, status: 200, text: async () => fs.readFileSync(y, "utf8") } : { ok: false, status: 404 }; };
      const bek = [], ekle = (an, D) => { const [s, p] = an.split("|"), a = D.r.find(x => /^[ke]$/.test(x[5]) && x[4] && rol(p, x[0], [x[5] === "k" ? "kadin" : "erkek"])); if (a && !/^HTTPS:/.test(D.ib + a[4])) bek.push([s, p, D.ub + a[3], a[5] === "k" ? "kadin" : "erkek", D.ib + a[4]]); };
      const gor = new Set(); fs.readdirSync(KAT).filter(f => /^[a-z0-9]+-(tisort|pantolon|ayakkabi|ceket|canta)(-\d)?\.js$/.test(f)).forEach(f => { const s = f.split("-")[0]; if (gor.has(s) && !/-\d\.js$/.test(f)) return; gor.add(s); const o = {}; new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(o); Object.entries(o.KATALOG).forEach(([k, v]) => ekle(k, v)); });
      Object.entries(w.KATGIZLI || {}).slice(0, 40).forEach(([k, v]) => ekle(k, v));
      const kotu = []; for (const [s, p, u, c, img] of bek) { const x = await A.tekIstek({ s, p, u }, c, ger); if (!x.tek || x.urunler[0].img !== new URL(img).toString()) kotu.push([s, p, u, x.tek ? x.urunler[0].img : x]); }
      bak("kendinde gör (ürün): sunucu günün katalog dosyalarını okur, her mağazanın ürününü bulur", bek.length > 10 && kotu.length === 0, bek.length + " ürün " + JSON.stringify(kotu.slice(0, 4)));
    }
    // Giydirme kapalı türler (stores.json "giydirYok"): katalogdaki adres "HTTPS://", site ve telefon düğmeyi göstermez, sunucu çizmez; öteki türler açık
    { const { giydirFoto: gf, asilHali: ah } = require("./giydir-yok"), I = "https://static.e-stradivarius.net/a.jpg", js = fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8"), kapali = gf("stradivarius", "elbise", I);
      const ciz = img => M.mankenIstek({ cins: "kadin", urunler: [{ img, ad: "Elbise", k: "elbise", rol: "tek" }] }, [], 0, 1);
      const kosul = [/const tekVar = x => [^\n]*\/\^https:\\\/\\\/\/\.test\(x\.img\)/, /if \(t && t\.img && \/\^https:\\\/\\\/\/\.test\(t\.img\)/, /!\/\^https:\\\/\\\/\/\.test\(p\.img \|\| ""\)/].map(r => r.test(js));
      bak("giydirme kapalı tür: site, uygulama ve sunucu bu fotoğrafı çizmez; öteki tür ve mağazalar açık kalır", kapali === "HTTPS://static.e-stradivarius.net/a.jpg" && ah(kapali) === I && gf("stradivarius", "ceket", I) === I && gf("koton", "elbise", I) === I && typeof ciz(kapali) === "string" && typeof ciz(I) === "object" && kosul.every(Boolean), JSON.stringify([kapali, ciz(kapali), kosul])); }
    { const h = s => (s.match(/const DEPO_MAGAZA = (\{.*?\})/) || [])[1] || "{}", m = Object.keys(JSON.parse(h(oku("manken.js")))), r = new RegExp((fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8").match(/const DEPO_SUNUCU = \/(.*)\/;/) || [])[1] || "^$");
      bak("ürün fotoğrafı deposu: depodaki mağazaların hepsinde (ve yalnız onlarda) site düğmeyi eksik listesine göre gösterir", m.length >= 3 && m.every(x => r.test(x)) && !r.test("cdn.shopify.com") && m.includes("www.slazenger.com.tr"), JSON.stringify(m)); }
    /* Marka amblemi yüzünden filtreye takılan görsel (3030): aynı istem yinelenmez, amblemsiz istenir; en çok üç deneme (maliyet artmaz) */
    { const den = async (n, amblem) => { const p = []; let kes = 0, hata = ""; const env = { AI: { run: async (m, o) => { p.push(await new Response(o.multipart.body, { headers: { "content-type": o.multipart.contentType } }).formData()); if (p.length <= n) throw new Error("AiError: 3030: Your output has been flagged"); return { image: "/9j/" }; } } }, g = [new Uint8Array([1]), Object.assign(new Uint8Array([2]), { maskeli: 1 })];
        try { await M.flux(env, M.istemTek("erkek", { rol: "ust", k: "tisort", ad: "Tişört" }), g, 5, async () => { kes++; return [new Uint8Array([3])]; }, amblem); } catch (e) { hata = String(e.isaret); } return { l: p.map(f => /unbranded plain version/.test(f.get("prompt")) && !/print, logo/.test(f.get("prompt"))), kes, hata }; };
      const a = [await den(0), await den(1), await den(9), await den(1, 1)], k = M.amblemsiz(M.istem("kadin", M.panolar([{ rol: "ust", k: "tisort", ad: "T", img: "a" }, { rol: "alt", k: "pantolon", ad: "P", img: "b" }])));
      bak("kendinde gör: filtreye takılan görsel ikinci denemede amblemsiz istenir, en çok üç deneme; günün kombininde istem değişmez", JSON.stringify(a) === JSON.stringify([{ l: [false], kes: 0, hata: "" }, { l: [false, true], kes: 1, hata: "" }, { l: [false, true, true], kes: 1, hata: "3" }, { l: [false, false], kes: 1, hata: "" }]) && /unbranded plain version/.test(k) && !/print, logo/.test(k), JSON.stringify(a)); }
    /* Fotoğraf deposu: Hatemoğlu'nun fotoğrafı dipbu.app'ten okunur; öbür mağazalarda oraya hiç gidilmez.
       Depoyu dolduran araç aynı mağaza listesini ve aynı dosya adını kullanır, çocuk ürününü almaz. */
    { const K = require("./kucuk-foto.js"), y = "generated-images-01/Ab_c-1/9f.png", y2 = "generated-images-02/Ab/0a.png", O = "https://creatives-media.adsmurai.com/", k = fs.mkdtempSync(path.join(os.tmpdir(), "kucuk-")), dp = path.join(k, "depo"), kt = path.join(k, "katalog"), D = "https://www.pullandbear.com/tr/";
      fs.mkdirSync(path.join(dp, "pullbear"), { recursive: true }); fs.mkdirSync(kt); fs.writeFileSync(path.join(dp, "pullbear", K.ad(y)), "x");
      fs.writeFileSync(path.join(k, "products.js"), "window.DEALS=" + JSON.stringify([{ img: O + y }, { img: O + y2 }]) + ";");
      fs.writeFileSync(path.join(kt, "pullbear-bot.js"), '(window.KATALOG = window.KATALOG || {})["pullbear|bot"] = {ub:"' + D + '",ib:"' + O + '",ab:"",at:"",r:[\n' + [["Bot", 1, 0, "a", y, "k", ["37"], "P"], ["Bot 2", 1, 0, "b", y2, "k", ["37"], "P"]].map(r => JSON.stringify(r)).join(",\n") + "\n]};\n");
      const n = K.yerine(k, dp), w = {}; new Function("window", fs.readFileSync(path.join(k, "products.js"), "utf8"))(w); const oku = async u => (await G.katalogUrun("pullbear", "bot", D + u, async a => { const f = path.join(kt, path.basename(a)); return { ok: true, status: fs.existsSync(f) ? 200 : 404, text: async () => fs.readFileSync(f, "utf8") }; })).img, a = K.adres(y), i = M.mankenIstek({ cins: "kadin", urunler: [{ img: a, k: "bot", ad: "Bot" }, { img: O + y, k: "bot", ad: "Bot" }] }, [], 0, 1);
      const r = [n, w.DEALS[0].img === a, w.DEALS[1].img === O + y2, await oku("a") === a, await oku("b") === O + y2, M.asilFoto(a) === O + y, i.urunler && i.urunler.length === 1 && i.urunler[0].img === a, typeof M.mankenIstek({ cins: "kadin", urunler: [{ img: "https://dipbu.app/x.jpg", k: "bot", ad: "Bot" }] }, [], 0, 1) === "string"]; fs.rmSync(k, { recursive: true });
      bak("küçük fotoğraf: depoda olan ürün küçüğüyle, olmayan mağazadaki fotoğrafıyla açılır; Kendinde gör özgün fotoğrafı kullanır", r[0] === 2 && r.slice(1).every(Boolean), JSON.stringify(r)); }
    { const ist = [], f0 = global.fetch, S = "https://www.slazenger.com.tr/a/b.jpg", H = "https://www.hatemoglu.com/a/b.jpg", ad = u => "https://dipbu.app/data/gorsel/" + (u === S ? "slazenger/" : "hatemoglu/") + require("crypto").createHash("sha1").update(u).digest("hex").slice(0, 20) + ".jpg"; let r = [], yok = 1;
      global.fetch = async u => { ist.push(String(u)); return new Response("foto", { headers: { "content-type": "image/jpeg" } }); };
      try { for (const u of [S, H, "https://ktnimg2.mncdn.com/a.jpg"]) r.push(!!(await M.depodan(u))); global.fetch = async () => new Response("", { status: 404 }); yok = await M.depodan(H); } finally { global.fetch = f0; }
      bak("ürün fotoğrafı deposu: Slazenger ve Hatemoğlu depodan, öbürleri mağazadan; depoda yoksa mağazaya geçer", r.join() === "true,true,false" && ist.join() === [ad(S), ad(H)].join() && yok === null, JSON.stringify([r, ist, yok]));
      const k = fs.mkdtempSync(path.join(os.tmpdir(), "depo-")), dp = path.join(k, "depo"), kt = path.join(k, "kat"), var1 = path.basename(ad(H)), varS = path.basename(ad(S)); fs.mkdirSync(kt); for (const m of ["slazenger", "hatemoglu"]) fs.mkdirSync(path.join(dp, m), { recursive: true });
      fs.writeFileSync(path.join(kt, "slazenger-tisort.js"), 'window.KATALOG={"slazenger|tisort":{ub:"https://www.slazenger.com.tr/",ib:"https://www.slazenger.com.tr/a/",r:[["Tişört",1,0,"x","b.jpg","e"],["Çocuk Tişört",1,0,"y","c.jpg","c"]]}}');
      fs.writeFileSync(path.join(kt, "hatemoglu-tisort.js"), fs.readFileSync(path.join(kt, "slazenger-tisort.js"), "utf8").replace(/www\.slazenger\.com\.tr/g, "www.hatemoglu.com").replace(/slazenger/g, "hatemoglu"));
      fs.writeFileSync(path.join(dp, "slazenger", varS), "x"); fs.writeFileSync(path.join(dp, "slazenger", "a.jpg"), "x"); for (const n of [var1, "0".repeat(20) + ".jpg"]) fs.writeFileSync(path.join(dp, "hatemoglu", n), "x");
      const c = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools/gorsel-depo.js"), "esitle", kt, dp], { encoding: "utf8", timeout: 60000 });
      bak("ürün fotoğrafı deposu: çocuk ürününü almaz, listeden çıkanı siler", c.status === 0 && fs.readdirSync(path.join(dp, "slazenger")).join() === varS && /hatemoglu: Mankende gör'de kullanılabilen 1 görsel/.test(c.stdout) && fs.readdirSync(path.join(dp, "hatemoglu")).join() === var1, c.stdout + c.stderr);
      fs.rmSync(path.join(dp, "slazenger", varS)); fs.writeFileSync(path.join(kt, "gizli.js"), 'window.KATGIZLI={"slazenger|mont":{ub:"https://www.slazenger.com.tr/",ib:"https://www.slazenger.com.tr/a/",r:[["Mont",1,0,"x","g h.jpg","k"]]}}');
      require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools/gorsel-depo.js"), "eksik", kt, dp]); const wE = {}; new Function("window", fs.readFileSync(path.join(dp, "eksik.js"), "utf8"))(wE);
      bak("ürün fotoğrafı deposu: fotoğrafı olmayan ürünler eksik.js'e yazılır (listelenmeyen ürün de)", JSON.stringify(wE.GORSEL_EKSIK) === JSON.stringify([S, "https://www.slazenger.com.tr/a/g%20h.jpg"]), JSON.stringify(wE)); }
    {   // mankenin öbür giysileri: ne zaman bakılır, açık üst ne zaman elenir
      const m = (y0, y1) => ({ x0: 0.2, x1: 0.8, y0, y1, gen: 1, yuk: 1, g: [1] }), P = renk => { const d = new Uint8Array(504 * 504 * 4); for (let i = 0; i < 504 * 504; i++) d.set([...renk, 255], i * 4); return { data: d, width: 504, height: 504 }; }, h = { x: 252, y: 4, w: 248, h: 372 };
      const Y = M.yanKes;
      bak("kendinde gör (ürün): öbür giysiler yalnız fotoğrafta görünüyorsa alınır, baş hiç girmez", Y("alt", null) === null && Y("canta", m(0.2, 0.5)) === null && Y("alt", m(0.45, 0.9)) >= 0.18 && Y("alt", m(0.05, 0.98)) === null && Y("ust", m(0.17, 0.6)) >= 0.17 && Y("ust", m(0.17, 0.98)) === null);
      bak("kendinde gör (ürün): mankenin üstü açıksa o görünüm taşınmaz; tişörtlüyse taşınır", M.tenAcik(P([214, 170, 145]), h, 0.2, "alt", m(0.5, 0.95)) && M.tenAcik(P([120, 80, 60]), h, 0.2, "alt", m(0.5, 0.95)) && ![[250, 250, 250], [30, 40, 90], [100, 30, 45], [128, 128, 128]].some(r => M.tenAcik(P(r), h, 0.2, "alt", m(0.5, 0.95))));
      bak("kendinde gör (ürün): istem öbür giysileri yalnız fotoğraf konunca söyler", /right half of image 2/i.test(M.istemTek("kadin", { rol: "alt", k: "pantolon", ad: "Pantolon" }, true)) && !/right half of image 2/i.test(M.istemTek("kadin", { rol: "alt", k: "pantolon", ad: "Pantolon" })));
      bak("kendinde gör (ürün): korse grubu şortta çıkmaz, tayt ve pantolonda çıkar", rol("pantolon", "Ten Light Şekillendirici Midi Şort", K) === "" && rol("spor", "Dikişsiz Şekillendirici Biker Tayt", K) === "alt" && rol("pantolon", "Şekillendirici Jean Pantolon", K) === "alt");
    }
    const T = (r, k, ad) => M.istemTek("kadin", Object.assign({ rol: r, k, ad }, M.tekTur(r, k, ad) ? { tur: M.tekTur(r, k, ad) } : {}));
    bak("kendinde gör (ürün): alt giyimde üst, üst giyimde pantolon yerinde kalır; mont kendi üstünün üstüne", /shorts/.test(T("alt", "pantolon", "Kot Şort")) && /plain grey top and the plain white sneakers of image 0 stay/.test(T("alt", "pantolon", "Kot Şort")) && /grey trousers and the plain white sneakers of image 0 stay/.test(T("ust", "bluz", "Bluz")) && /worn open over the plain grey top/.test(T("dis", "mont", "Mont")) && /top, the plain grey trousers and the plain white sneakers/.test(T("canta", "canta", "Omuz Çantası")) && !/sportswear set/.test(T("alt", "spor", "Tayt")));
  });
  bolum(14, async () => { if (katVar) {
    // Yalnız fiyat yenilenirken "Kendinde gör" düğmesinin denemesi uyarıdır; ürünün kendisi, sepeti, giysiye uygunluğu ve JS hatası her zaman durdurur
    { const { uyariMi } = require("./yayin-kapisi.js"), U = ["ürün sayfası: Slazenger ürününde düğme fotoğraf listesi inince çıkar", "ürün sayfası: Kendinde gör düğmesi sepetin yanında, 2 jeton yazar", "ürün sayfası (uygulama): avatarı olmayan, ürüne uyan kişinin sayfasına gider"],
        D = ["ürün sayfası: uygun olmayan üründe Kendinde gör hiç yok", "ürün sayfası Kendinde gör: JS hatası yok", "ürün sayfası: fotoğrafı alınamamış üründe Kendinde gör yok, sepet düğmesi durur", "ürün sayfası: fiyat doğru", "sepet: Kendinde gör", "yayın kapısı: x"];
      bak("yayın kapısı: Kendinde gör düğmesinin denemesi fiyat yayınını durdurmaz, ürün ve fiyat denemeleri durdurur", U.every(uyariMi) && !D.some(uyariMi), JSON.stringify([U.filter(x => !uyariMi(x)), D.filter(uyariMi)])); }
    const HP = { plus: true, plusBitis: Date.now() + 9e9, odeme: true, jeton: 0, hediye: 0, uye: true, manken: { kalan: 50, sinir: 100, ek: 0, yenilenme: 0 }, foto: { kalan: 3, sinir: 3, yenilenme: 0 } }, UYE = JSON.stringify({ oturum: "oturum.y", ad: "Deneme", eposta: "deneme@example.com", saglayici: "google" });
    const kur = (H, kisiler, istek, uyg) => w => { w.DIPBU_TEST = {}; if (uyg) uyg(w); w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); if (H) { w.localStorage.setItem("ir-uye", UYE); w.localStorage.setItem("ir-hak", JSON.stringify(H)); } w.localStorage.setItem("ir-kisiler", JSON.stringify(kisiler));
      w.Image = class { set src(v) { setTimeout(() => this.onload && this.onload(), 5); } };
      w.fetch = async (u, o) => { const y = String(u).replace(/^https?:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], J = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
        if (y === "/manken") { istek.push(JSON.parse(o.body)); return J(200, { resim: "https://dipbu-api.dipbu-app.workers.dev/manken/" + "a".repeat(32) + ".jpg", yeni: true, kullanilan: [], jeton: 2, hak: Object.assign({}, HP, { manken: { kalan: 48, sinir: 100 } }) }); }
        if (y === "/avatar/sec") return J(200, { av: { t: "c".repeat(32), at: 1, cins: "erkek" } });
        if (y === "/uye/veri") return J(200, { veri: {}, surum: 0, uye: { ad: "Deneme", eposta: "deneme@example.com", saglayici: "google" } });
        return y === "/hak/durum" && H ? J(200, H) : J(404, { hata: "yok" }); }; };
    const tikla = async (t, sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 300); return true; };
    const yazi = t => (t.d.getElementById("sheet") || {}).textContent || "", ac1 = async (sec, ...a) => { const t = await ac("/dipbu?k=all", kur(...a)), x = t.w.DEALS.find(sec), id = x && t.w.DIPBU_TEST.bil.pidOf(x.u);
      if (x) { t.w.history.pushState(null, "", "/dipbu?p=" + id); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(500); await t.durul(); } return { t, x, id }; };
    const jean = x => x.p === "pantolon" && (x.g || []).join() === "erkek" && x.img && /jean|pantolon/i.test(x.n) && !/transparan|deniz|plaj|\d+\s*['’]?(l[iıuü]|L[İIUÜ]) /i.test(x.n), i1 = [];
    const a = await ac1(jean, HP, [{ id: "k1", ad: "Ali", k: "erkek", av: { t: "b".repeat(32), at: 1, cins: "erkek" } }], i1), dg = a.t.d.querySelector(".actionbar [data-av-urun]");
    bak("ürün sayfası: Kendinde gör düğmesi sepetin yanında, 2 jeton yazar", !!dg && /Kendinde gör2 jeton/.test(dg.textContent) && !!a.t.d.querySelector(".actionbar .it-sep"), dg ? dg.textContent : "düğme yok");
    const jt = t => { const e = t.d.querySelector(".appbar .jt-pill"); return e ? e.textContent.trim() : "yok"; }, jt0 = jt(a.t);
    if (dg) await tikla(a.t, dg, 900);
    bak("ürün sayfası: kalan jeton üstte yazar, Kendinde gör'den sonra kendiliğinden düşer", jt0 === "50" && jt(a.t) === "48", jt0 + " → " + jt(a.t));
    bak("ürün sayfası: dokununca yalnızca o ürün istenir, görsel pencerede açılır", i1.length === 1 && i1[0].avatar === "k1" && i1[0].tek && i1[0].tek.u === a.x.u && i1[0].tek.p === "pantolon" && !i1[0].urunler && /Ali üstünde/.test(yazi(a.t)) && !!a.t.d.querySelector("#sheet .mnk-f img") && !/Kombini kaydet/.test(yazi(a.t)), JSON.stringify(i1) + yazi(a.t));
    { const y = await sonucYakin(a.t); bak("ürün sayfası Kendinde gör: görsel iki parmakla büyür, bırakınca eski hâline döner", y === "1111", y); }
    bak("ürün sayfası Kendinde gör: JS hatası yok", a.t.hatalar.length === 0, a.t.hatalar.join(" · ")); a.t.w.close();
    { // Günün kombini sayfası: Plus üyesi, avatarı var
      const ig = [], t = await ac("/gunun-kombini/erkek", kur(HP, [{ id: "k1", ad: "Ali", k: "erkek", av: { t: "b".repeat(32), at: 1, cins: "erkek" } }], ig)), G = gkSon(t.w.GUNUN_KOMBINI).erkek, d = t.d.querySelector(".gkp [data-av-kendinde]");
      bak("günün kombini: Kendinde gör düğmesi 2 jeton yazar, üstte jeton sayısı", !!d && /Kendinde gör2 jeton/.test(d.textContent) && !!t.d.querySelector(".appbar .jt-pill"), d ? d.textContent : "düğme yok");
      { const once = d && d.dataset.avKendinde; t.w.DIPBU_TEST.hak.kaydet(Object.assign({}, HP)); const e = t.d.querySelector(".gkp [data-av-kendinde]");
        bak("günün kombini: jeton sayısı yenilenince Kendinde gör yine bu kombinindir", !!once && !!e && e.dataset.avKendinde === once, once + " → " + (e && e.dataset.avKendinde)); }
      if (d) await tikla(t, ".gkp [data-av-kendinde]", 900); const u = (ig[0] || {}).urunler || [];
      bak("günün kombini, Kendinde gör: sayfadaki ürünler bir kez istenir, görsel açılır, Dipbu AI'a dokunulmaz", ig.length === 1 && ig[0].avatar === "k1" && ig[0].cins === "erkek" && u.length >= 2 && u.every(x => G.parcalar.some(p => p.img === x.img)) && /Ali üstünde/.test(yazi(t)) && !!t.d.querySelector("#sheet .mnk-f img") && !t.w.DIPBU_TEST.ai.durum().kb, JSON.stringify(ig).slice(0, 300) + yazi(t));
      await tikla(t, "#sheet [data-av-kaydet]", 400); const k = JSON.parse(t.w.localStorage.getItem("ir-kombinler") || "[]");
      bak("günün kombini, Kendinde gör: Kombini kaydet günün kombinini bu görselle kaydeder", k.length === 1 && k[0].slotlar.length === G.parcalar.length && /a{32}/.test((k[0].mnk || {}).resim || "") && /Kaydedildi/.test(yazi(t)), JSON.stringify(k).slice(0, 200));
      bak("günün kombini, Kendinde gör: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · ")); t.w.close(); }
    const i2 = [], b = await ac1(x => /^(corap|icgiyim|aksesuar|taki|pijama)$/.test(x.p) || /^ev/.test(x.p), HP, [], i2);
    bak("ürün sayfası: uygun olmayan üründe Kendinde gör hiç yok", !!b.x && !!b.t.d.querySelector(".actionbar") && !b.t.d.querySelector("[data-av-urun]"), b.x && b.x.p + " " + b.x.n);
    bak("ürün sayfası: Kendinde gör olmayan üründe jeton sayacı da yok", jt(b.t) === "yok", jt(b.t)); b.t.w.close();
    /* Denenen ürün kategorisiyle değil uygulamanın kendi kuralıyla seçilir (giyilirRol): 31 Aralık gecesi listede ilk sıraya "2 Lİ SET" sweatshirt geldi, düğme doğru olarak
       çıkmadı ve fiyat yayını sabaha kadar durdu. Kuralın kendisi ayrıca denenir ("kendinde gör (ürün)"). Hiç uygun ürün kalmazsa test yine kalır */
    const AJ = fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8"), AI = AJ.indexOf("  function giyilirRol("), GIY = new Function(AJ.slice(AI, AJ.indexOf("\n  }\n", AI) + 4) + "; return giyilirRol;")();
    bak("ürün sayfası: Kendinde gör denemesi çoklu paketi seçmez, tekini seçer", !GIY("sweat", "KURTIS 2 Lİ SET Erkek Kapüşonlu Sweatshirt", ["erkek"]) && GIY("sweat", "Erkek Kapüşonlu Sweatshirt", ["erkek"]) === "ust");
    /* Depodan okunan mağaza (Slazenger): liste inmeden düğme yok; inince fotoğrafı olan üründe çıkar, olmayanda çıkmaz */
    { const tut = w => { const ek = w.Node.prototype.appendChild; w.Node.prototype.appendChild = function (e) { if (/gorsel\/eksik\.js/.test(e.src || "")) { w.EKSIK_EL = e; return e; } return ek.call(this, e); }; };
      const in_ = async (t, l) => { const e = t.w.EKSIK_EL; if (!e) return false; t.w.GORSEL_EKSIK = l; e.onload(); await bekle(400); return true; }, uygun = s => x => x.s === s && /^(tisort|ayakkabi|pantolon|sweat|mont)$/.test(x.p) && (x.g || []).join() === "erkek" && /^https:/.test(x.img || "") && GIY(x.p, x.n, x.g), sla = uygun("slazenger");
      const s = await ac1(sla, HP, [], [], tut), var_ = () => !!s.t.d.querySelector("[data-av-urun]"), S = [var_()]; S.push(await in_(s.t, []), var_());
      bak("ürün sayfası: Slazenger ürününde düğme fotoğraf listesi inince çıkar", !!s.x && S.join() === "false,true,true", (s.x ? s.x.n : "ürün bulunamadı") + " " + S); s.t.w.close();
      const y = await ac1(sla, HP, [], [], tut), e = await in_(y.t, [new URL(y.x.img).toString()]);
      bak("ürün sayfası: fotoğrafı alınamamış üründe Kendinde gör yok, sepet düğmesi durur", e && !y.t.d.querySelector("[data-av-urun]") && !!y.t.d.querySelector(".actionbar")); y.t.w.close();
      // Liste hiç inmezse (404, ağ) çalışan mağaza düğmesini kaybetmez; liste inince fotoğrafı olmayan ürün yine gizlenir
      const h = await ac1(uygun("hatemoglu"), HP, [], [], tut), hv = () => !!h.t.d.querySelector("[data-av-urun]"), H = [hv(), !!h.t.w.EKSIK_EL]; if (h.t.w.EKSIK_EL) h.t.w.EKSIK_EL.onerror(); await bekle(300); H.push(hv());
      H.push(await in_(h.t, [new URL(h.x.img).toString()]), hv()); bak("ürün sayfası: Hatemoğlu'nda düğme fotoğraf listesi inmese de durur", H.join() === "true,true,true,true,false", (h.x ? h.x.n : "ürün bulunamadı") + " " + H); h.t.w.close(); }
    const i3 = [], c = await ac1(jean, HP, [{ id: "k1", ad: "Ayşe", k: "kadin", av: { t: "b".repeat(32), at: 1, cins: "kadin" } }, { id: "k2", ad: "Can", k: "cocuk" }], i3); await tikla(c.t, "[data-av-urun]", 700);
    bak("ürün sayfası: ürüne uyan avatar yoksa indirme ekranı ve hangi avatarın eksik olduğu, istek gitmez", i3.length === 0 && /^Dipbu'yu indirBunun için erkek avatarı gerekli\./.test(yazi(c.t)) && !c.t.d.querySelector("#sheet [data-av-giris]"), yazi(c.t));
    { const K = (kalan, ek) => { c.t.w.DIPBU_TEST.hak.kaydet(Object.assign({}, HP, { manken: { kalan, sinir: 3, ek: 0, yenilenme: 0 } }, ek)); return jt(c.t); }, l = [K(3, { plus: false }), K(0, { plus: false }), K(50, { sinirsiz: true })];
      await tikla(c.t, "#sheet [data-close-sheet]", 400); await tikla(c.t, ".appbar .jt-pill", 400);
      bak("ürün sayfası: jeton sayacı Plus olmayanda, bitince (0) ve sınırsızda (∞) doğru; dokununca jeton ekranı", l.join() === "3,0,∞" && /Sınırsız jeton/.test(yazi(c.t)), l.join() + " | " + yazi(c.t).slice(0, 80)); }
    c.t.w.close();
    const i5 = [], uyg = w => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; };
    const n = await ac("/", kur(HP, [{ id: "k9", ad: "Ali", k: "erkek" }], i5, uyg)), nx = n.w.DEALS.find(jean), nid = nx && n.w.DIPBU_TEST.bil.pidOf(nx.u), yer = () => n.w.location.hash || n.w.location.href;
    n.w.location.hash = "#/dipbu?p=" + nid; await bekle(700); await n.durul(); await tikla(n, "[data-av-urun]", 700); await tikla(n, "#sheet [data-av-tekav]", 900); const y1 = yer();
    const sahte = n.d.createElement("button"); sahte.dataset.avAday = "0"; n.d.body.appendChild(sahte); await tikla(n, sahte, 1200); const y2 = yer();
    bak("ürün sayfası (uygulama): avatarı olmayan, ürüne uyan kişinin sayfasına gider; avatar oluşunca ürüne döner, jeton kendiliğinden harcanmaz", /kisi\/k9/.test(y1) && y2.includes("p=" + nid) && !!n.d.querySelector("[data-av-urun]") && i5.length === 0 && n.hatalar.length === 0, y1 + " → " + y2 + " " + n.hatalar.join(" · ")); n.w.close();
    const i4 = [], e = await ac1(jean, null, [], i4); await tikla(e.t, "[data-av-urun]", 1800); const e1 = yazi(e.t); await tikla(e.t, "#sheet [data-av-giris]", 400);
    bak("ürün sayfası: girişsiz yalnız kısa indirme ekranını görür (çalışmayan mağaza bağlantısı yok), giriş ekranına geçer, istek gitmez", i4.length === 0 && e1 === "Dipbu'yu indirÇok yakında App Store ve Google Play'deTamamGiriş yap" && e1 !== yazi(e.t), e1 + " | " + yazi(e.t));
    bak("ürün sayfası: girişsizde jeton sayacı yok", jt(e.t) === "yok", jt(e.t));
    await tikla(e.t, "#sheet [data-close-sheet]", 400); e.t.w.DIPBU_UYGULAMA = { ios: "https://apps.apple.com/tr/app/dipbu/id1", android: "" }; await tikla(e.t, "[data-av-urun]", 700);
    bak("ürün sayfası: mağaza adresi gelince indirme ekranında bağlantı kendiliğinden çıkar", !!e.t.d.querySelector('#sheet a[data-uyg-indir="ios"]') && !/yakında/.test(yazi(e.t)), yazi(e.t)); e.t.w.close();
    const i6 = [], z = await ac1(jean, HP, [], i6); await tikla(z.t, "[data-av-urun]", 1800);
    bak("ürün sayfası: girişli ama avatarı olmayan yalnız indirme ekranını görür", i6.length === 0 && yazi(z.t) === "Dipbu'yu indirÇok yakında App Store ve Google Play'deTamam", yazi(z.t)); z.t.w.close();
  } });
  /* iPhone uygulamasında klavye açıkken alttaki menü ekranın ortasında kalıyordu (25 Aralık 2026) */
  bolum(6, async () => {
    const V = new (class extends EventTarget {})(); Object.assign(V, { height: 844, offsetTop: 0, scale: 1 });
    const t = await ac("/", w => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; w.visualViewport = V; w.fetch = async () => { throw new Error("yok"); }; });
    const kok = t.d.documentElement; Object.defineProperty(kok, "clientHeight", { value: 844, configurable: true });
    const k = t.d.createElement("input"); t.d.body.appendChild(k); const var_ = () => kok.classList.contains("klavye-i"), S = [var_()];
    k.focus(); V.height = 500; V.dispatchEvent(new Event("resize")); await bekle(120); S.push(var_());
    V.offsetTop = 0; V.dispatchEvent(new Event("scroll")); await bekle(120); S.push(var_());
    V.height = 844; V.dispatchEvent(new Event("resize")); await bekle(120); S.push(var_());
    bak("iPhone uygulaması: klavye açıkken alttaki menü görünmez, kapanınca döner", S.join() === "false,true,true,false", S.join());
    // AI yazma kutusu klavyenin 8 px üstüne iner; iPhone klavye açıkken görünen alanın üstünden ölçer (simülatörde görüldü): V.offsetTop düşülmüş gelir (27 Aralık 2026)
    const ky = t.d.createElement("div"), ta = t.d.createElement("textarea"), inis = () => parseInt(kok.style.getPropertyValue("--inis"), 10) || 0; ky.className = "ai-yazar"; ta.id = "aiq"; ky.appendChild(ta); t.d.body.appendChild(ky);
    ky.getBoundingClientRect = () => ({ top: 688 - V.offsetTop + inis(), bottom: 740 - V.offsetTop + inis(), left: 0, right: 390, width: 390, height: 52 });
    const I = [], olc = async (h, y) => { V.height = h; V.offsetTop = y; V.dispatchEvent(new Event("resize")); await bekle(120); I.push(inis()); };
    ta.focus(); await olc(500, 0); await olc(500, 344); await olc(500, 344); await olc(500, 300); await olc(844, 0);
    bak("iPhone uygulaması: AI yazma kutusu klavyenin hemen üstünde durur, klavye kapanınca yerine döner", I.join() === "-248,96,96,52,0" && /\.klavye-i \.ai-yazar\{transform:translateY\(var\(--inis/.test(fs.readFileSync(path.join(ROOT, "assets/style.css"), "utf8")), I.join());  t.w.close();
  });
  /* Hesap değişimi ve eskiyen kayıt (24 Aralık 2026: "yeni hesap + eski abonelik" hiç denenmemişti). Her durum gerçek akışla: kilit, avatar ve jeton hep o anki hesabındır */
  bolum(16, async () => { if (katVar) {
    const T0 = Date.now(), HK = o => Object.assign({ plus: false, plusBitis: 0, odeme: false, jeton: 0, hediye: 0, uye: true, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: T0 + 2e8 }, foto: { kalan: 25, sinir: 25, yenilenme: 0 } }, o || {}), PL = o => HK(Object.assign({ plus: true, plusBitis: T0 + 9e9, manken: { kalan: 100, sinir: 100, ek: 0, yenilenme: T0 + 2e8 } }, o || {}));
    const UY = (ad, ek) => JSON.stringify({ oturum: "oturum." + ad, ad, eposta: ad + "@example.com", saglayici: "google", ...ek }), av = { t: "b".repeat(32), at: 1, cins: "erkek" };
    // S: sunucunun o anki cevabı; değiştirilebilir. bekle_: /hak/durum cevabının gecikmesi
    const kur = (S, ls) => w => { w.DIPBU_TEST = {}; w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); Object.entries(ls).forEach(([k, v]) => w.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)));
      w.Image = class { set src(v) { setTimeout(() => this.onload && this.onload(), 5); } };
      w.fetch = async (u, o) => { const y = String(u).replace(/^https?:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], J = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) }); S.istek.push(y);
        if (y === "/hak/durum") { const h = S.hak; if (S.gec) await bekle(S.gec); return h ? J(200, h) : J(500, {}); }
        if (y === "/manken") return S.manken ? J(S.manken[0], S.manken[1]) : J(200, { resim: "https://dipbu-api.dipbu-app.workers.dev/manken/" + "a".repeat(32) + ".jpg", yeni: true, kullanilan: [], hak: S.hak });
        if (y === "/uye/giris") return J(200, { oturum: "oturum.yeni", uye: { ad: "Yeni", eposta: "yeni@example.com", saglayici: "google" }, ...(S.girisHak ? { hak: { durum: S.girisHak } } : {}) });
        if (y === "/uye/sil") return J(200, { ok: true }); if (y === "/uye/veri") return S.oturumBitti ? J(401, { oturum: false }) : J(200, { veri: {}, surum: 0, uye: { ad: "Ali", eposta: "ali@example.com", saglayici: "google" } });
        return J(404, { hata: "yok" }); }; };
    const tikla = async (t, sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 300); return true; };
    const yazi = t => (t.d.getElementById("sheet") || {}).textContent || "", kisi = t => JSON.parse(t.w.localStorage.getItem("ir-kisiler") || "[]"), jean = x => x.p === "pantolon" && (x.g || []).join() === "erkek" && x.img && /jean|pantolon/i.test(x.n) && !/transparan|deniz|plaj/i.test(x.n);
    const urunde = async (S, ls) => { const t = await ac("/", kur(S, ls)), x = t.w.DEALS.find(jean); t.w.location.hash = "#/dipbu?p=" + t.w.DIPBU_TEST.bil.pidOf(x.u); await bekle(600); await t.durul(); return t; };
    { const S = { istek: [], hak: PL() }, t = await urunde(S, { "ir-uye": UY("ali"), "ir-hak": HK({ at: T0 }), "ir-kisiler": [{ id: "k1", ad: "Ali", k: "erkek", av }] }); await tikla(t, "[data-av-urun]", 900);
      bak("Plus başka cihazda alınmış, bu telefonun kaydı eski: Kendinde gör çalışır", S.istek.includes("/manken") && /Ali üstünde/.test(yazi(t)) && !/Dipbu Plus'a bak/.test(yazi(t)), yazi(t).slice(0, 200)); t.w.close(); }
    { // 1 jetonu kalan Plus: sayı sıfırlanmaz, "bitti" denmez. Önbellekte bakiye yokken sayaç, bakiye gelince sayfa çizilmeden çıkar
      const S = { istek: [], hak: PL({ manken: { kalan: 1, sinir: 100, ek: 0, yenilenme: T0 + 9e8 } }), manken: [429, { limit: true, tur: "manken", hata: "Jetonun bitti.", odeme: true }] }, t = await urunde(S, { "ir-uye": UY("ali"), "ir-kisiler": [{ id: "k1", ad: "Ali", k: "erkek", av }] });
      const p = () => (t.d.querySelector(".appbar .jt-pill") || {}).textContent || "yok", p0 = p(); t.w.DIPBU_TEST.hak.kaydet(PL({ manken: { kalan: 5, sinir: 100, ek: 0, yenilenme: 0 } })); const p1 = p(); await tikla(t, "[data-av-urun]", 1200);
      bak("Kendinde gör, 1 jeton kaldıysa: üstte 1 yazar, pencere kaç jeton gerektiğini söyler", p0 === "yok" && p1 === "5" && p() === "1" && /Kendinde gör 2 jeton, sende 1 jeton var/.test(yazi(t)) && !/Jetonun bitti/.test(yazi(t)), [p0, p1, p(), yazi(t).slice(0, 160)].join(" | ")); t.w.close(); }
    { const S = { istek: [], hak: HK() }, t = await urunde(S, { "ir-uye": UY("ali"), "ir-hak": HK({ at: T0, plusBitis: T0 - 9e8 }), "ir-kisiler": [{ id: "k1", ad: "Ali", k: "erkek", av }] }); await tikla(t, "[data-av-urun]", 900);
      bak("Plus olmayan, avatarı olan üye: Kendinde gör jetonla çalışır, Plus istenmez", S.istek.includes("/manken") && /Ali üstünde/.test(yazi(t)) && !/Plus/.test(yazi(t)), yazi(t).slice(0, 200)); t.w.close(); }
    { // Plus olmayanın 1 avatar hakkı (27 Aralık 2026), uygulamada: hakkı varken yüz tarama açılır ve tek hak olduğu yazar; dolunca kısa Plus ekranı
      const l = []; for (const [hak, ks] of [[HK(), [{ id: "k1", ad: "Ali", k: "erkek", boy: 180, kilo: 80 }]], [HK({ avatarDolu: true }), [{ id: "k1", ad: "Ali", k: "erkek", boy: 180, kilo: 80 }]], [HK(), [{ id: "k1", ad: "Ali", k: "erkek", boy: 180, kilo: 80 }, { id: "k2", ad: "Can", k: "erkek", av }]], [PL(), [{ id: "k1", ad: "Ali", k: "erkek", boy: 180, kilo: 80 }, { id: "k2", ad: "Can", k: "erkek", av }]]]) {
        const S = { istek: [], hak }, k0 = kur(S, { "ir-uye": UY("ali"), "ir-hak": Object.assign({ at: T0 }, hak), "ir-kisiler": ks }), t = await ac("/", w => { k0(w); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; });
        t.w.location.hash = "#/kisi/k1"; await bekle(500); const s = (t.d.querySelector("[data-av-olustur]") || {}).textContent || ""; await tikla(t, "[data-av-olustur]", 700); l.push([/Plus/.test(s), /Yüz tarama/.test(yazi(t)), /1 avatar hakkın var/.test(yazi(t)), /her kişin için avatar oluşturabilirsin/.test(yazi(t)) && /Dipbu Plus'a bak/.test(yazi(t))].map(Number).join("")); t.w.close(); }
      bak("avatar: ücretsiz üyede 1 hak, dolunca kısa Plus ekranı, Plus'ta sınır yazmaz", l.join() === "0110,1001,1001,0100", l.join()); }
    { const S = { istek: [], hak: PL(), manken: [404, { avatarYok: true, hata: "Bu kişinin avatarı yok." }] }, t = await urunde(S, { "ir-uye": UY("yeni"), "ir-hak": PL({ at: T0 }), "ir-kisiler": [{ id: "k1", ad: "Ali", k: "erkek", av }] }); await tikla(t, "[data-av-urun]", 1200);
      bak("ikinci hesapta önceki hesabın avatarı kalmışsa \"Yeniden dene\" döngüsü değil, avatar oluşturma açılır", /Önce avatarını oluştur/.test(yazi(t)) && !t.d.querySelector("#sheet [data-av-yeniden]") && !kisi(t)[0].av && S.istek.filter(y => y === "/manken").length === 1, yazi(t).slice(0, 200)); t.w.close(); }
    { /* Kapatılan görsel isteği başka pencereye yazılmaz (Bahadir, 26 Aralık 2026: Mankende gör kapatılıp Kendinde gör açılınca mankendeki görsel çıkıyordu).
         Cevaplar elle, istenen sırayla verilir: Mankende gör ↔ Kendinde gör, ürün → başka ürün, kapatılan istekte jeton bitmesi */
      const S = { istek: [], hak: PL() }, bek = [], R = c => c.repeat(32), kisiler = [{ id: "k1", ad: "Ali", k: "erkek", av }, { id: "k2", ad: "Ece", k: "kadin", av: Object.assign({}, av, { cins: "kadin" }) }];
      const kurB = w => { kur(S, { "ir-uye": UY("ali"), "ir-hak": PL({ at: T0 }), "ir-kisiler": kisiler })(w); const f = w.fetch; w.fetch = (u, o) => /\/manken$/.test(String(u)) ? new Promise(ok => bek.push((st, j) => ok({ ok: st < 300, status: st, json: async () => j }))) : f(u, o); };
      const ver = async (i, c) => { bek[i](200, { resim: "https://dipbu-api.dipbu-app.workers.dev/manken/" + R(c) + ".jpg", yeni: true, kullanilan: [], hak: S.hak }); await bekle(300); }, gor = t => { const i = t.d.querySelector("#sheet .mnk-f img"); return (/Mankende/.test((t.d.querySelector("#sheet h2") || {}).textContent) ? "M" : /üstünde/.test((t.d.querySelector("#sheet h2") || {}).textContent) ? "K" : "-") + (i ? /manken\/(.)/.exec(i.src)[1] : t.d.querySelector("#sheet .mnk-bekle") ? "…" : ""); };
      const t = await ac("/", kurB), kapat = () => tikla(t, "#sheet [data-close-sheet]", 20); t.w.location.hash = "#/ai"; await bekle(600);
      await tikla(t, '[data-aigonder="Sade bir mezuniyet kombini"]', 200); await tikla(t, '[data-kurkim="kadin"]', 900); await t.durul();
      const l = []; await tikla(t, "[data-ksmanken]", 300); l.push(gor(t)); const bk = () => { const e = t.d.querySelector("#sheet .mnk-bekle"), c = e && e.querySelector(".bek-c b"); return c ? parseInt(c.style.width, 10) : 0; }, b0 = bk(); await bekle(1600); const b1 = bk(); await kapat(); await tikla(t, "[data-av-kendinde]", 400); l.push(gor(t)); await ver(0, "1"); l.push(gor(t)); await ver(1, "2"); l.push(gor(t));
      bak("görsel hazırlanırken pencerede ilerleyen bir çizgi görünür", b0 > 0 && b1 > b0 && b1 < 96, [b0, b1]);
      bak("Mankende gör kapatılıp Kendinde gör açılınca yalnız Kendinde gör'ün görseli çıkar", l.join() === "M…,K…,K…,K2" && bek.length === 2, l.join() + " " + bek.length);
      l.length = 0; await kapat(); await bekle(300); await tikla(t, "[data-av-kendinde]", 400); l.push(gor(t)); await kapat(); await tikla(t, "[data-ksmanken]", 400); l.push(gor(t)); await ver(2, "3"); l.push(gor(t)); await kapat(); await bekle(300);
      bak("Kendinde gör kapatılıp Mankende gör açılınca yalnız mankendeki görsel çıkar", l.join() === "K…,M1,M1", l.join());
      l.length = 0; await tikla(t, "[data-av-kendinde]", 400); await kapat(); await bekle(300); bek[3](429, { limit: true, hata: "Jetonun bitti.", hak: S.hak }); await bekle(300); l.push(!t.d.getElementById("sheet"));
      bak("kapatılan görsel isteğinin jeton uyarısı başka ekranın üstüne açılmaz", l[0], yazi(t).slice(0, 120));
      const iki = t.w.DEALS.filter(jean).slice(0, 2); l.length = 0;
      for (const [i, x] of iki.entries()) { t.w.location.hash = "#/dipbu?p=" + t.w.DIPBU_TEST.bil.pidOf(x.u); await bekle(700); await t.durul(); await tikla(t, "[data-av-urun]", 500); l.push(gor(t)); if (!i) { await kapat(); await bekle(300); } }
      await ver(4, "4"); l.push(gor(t)); await ver(5, "5"); l.push(gor(t));
      bak("bir ürünün Kendinde gör'ü kapatılıp başka üründe açılınca yalnız o ürünün görseli çıkar", iki.length === 2 && l.join() === "K…,K…,K…,K5" && t.hatalar.length === 0, l.join() + " " + t.hatalar.join(" · ")); t.w.close(); }
    { // Çıkış ve başka hesapla giriş: yolda kalan eski cevap yeni hesaba yazılmaz
      const S = { istek: [], hak: PL({ jeton: 55 }), gec: 900 }, t = await ac("/", kur(S, { "ir-uye": UY("ali"), "ir-hak": PL({ at: 1, jeton: 55 }) })), hak = () => JSON.parse(t.w.localStorage.getItem("ir-hak") || "null");
      t.w.location.hash = "#/profil"; await bekle(300); await tikla(t, "[data-uye-cikis]", 100); const c1 = hak(); S.girisHak = HK(); S.hak = HK(); await t.w.DIPBU_TEST.uye.giris("google", "belge", "Yeni"); await bekle(1800); const h = hak();
      bak("çıkınca önceki hesabın Plus'ı ve jetonu silinir; yeni hesaba geç gelen cevapla geri gelmez", !(c1 && (c1.plus || c1.jeton)) && h && !h.plus && h.jeton === 0 && !t.w.DIPBU_TEST.hak.durum().plus && t.hatalar.length === 0, JSON.stringify([c1, h]) + t.hatalar.join(" · ")); t.w.close(); }
    { const S = { istek: [], hak: PL({ jeton: 55 }) }, t = await ac("/", kur(S, { "ir-uye": UY("ali"), "ir-hak": PL({ at: T0, jeton: 55 }) })); S.oturumBitti = true; S.hak = null; await t.w.DIPBU_TEST.uye.esitle(true); await bekle(300);
      bak("oturumu düşen üyenin Plus'ı ve jetonu ekranda kalmaz", !t.w.localStorage.getItem("ir-uye") && !t.w.localStorage.getItem("ir-hak"), t.w.localStorage.getItem("ir-hak")); t.w.close(); }
    { const S = { istek: [], hak: PL() }, t = await ac("/", kur(S, { "ir-uye": UY("ali"), "ir-hak": PL({ at: T0 }), "ir-kisiler": [{ id: "k1", ad: "Ali", k: "erkek", boy: 180, kilo: 80, av }] })); t.w.location.hash = "#/profil"; await bekle(500); await tikla(t, "[data-uye-sil]", 800); await tikla(t, "#sheet [data-uye-sil-onay]", 700); const k = kisi(t);
      bak("hesap silinince sunucudan silinen avatar cihazda kalmaz; Plus ve jeton da silinir", S.istek.includes("/uye/sil") && !k.some(x => x.av) && !JSON.parse(t.w.localStorage.getItem("ir-hak") || "{}").plus && t.hatalar.length === 0, JSON.stringify(k) + t.hatalar.join(" · ")); t.w.close(); }
  } });
  /* Durum × ekran: her üye durumu her ekranda açılır; hata ekranı, boş sayfa, "undefined" ya da başka durumun metni çıkmaz */
  { const T0 = Date.now(), HK = o => Object.assign({ plus: false, plusBitis: 0, plusUrun: "", plusYer: "", odeme: true, jeton: 0, hediye: 0, uye: true, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: T0 + 2e8 }, foto: { kalan: 25, sinir: 25, yenilenme: T0 + 8e7 } }, o || {}), M = (kalan, sinir) => ({ kalan, sinir, ek: 0, yenilenme: T0 + 2e8 }), UY = JSON.stringify({ oturum: "oturum.y", ad: "Deneme", eposta: "deneme@example.com", saglayici: "apple" });
    const AV = [{ id: "k1", ad: "Ali", k: "erkek", boy: 180, kilo: 80, av: { t: "b".repeat(32), at: 1, cins: "erkek" } }], YOK = [{ id: "k1", ad: "Ali", k: "erkek" }];
    // [ad, üye mi, hak, kişiler, Plus mı, internet yok mu]
    const DURUM = [["girişsiz", 0, null, [], 0], ["yeni hesap", 1, HK(), [], 0], ["jetonu bitmiş üye", 1, HK({ manken: M(0, 3) }), YOK, 0], ["aylık Plus, avatarlı", 1, HK({ plus: true, plusBitis: T0 + 20 * 864e5, plusUrun: "plus_aylik", plusYer: "ios", manken: M(80, 100) }), AV, 1],
      ["yıllık Plus, avatarsız", 1, HK({ plus: true, plusBitis: T0 + 300 * 864e5, plusUrun: "plus_yillik", plusYer: "android", manken: M(0, 100), jeton: 20 }), YOK, 1], ["süresi bitmiş Plus, avatarlı", 1, HK({ plusBitis: T0 - 5 * 864e5, jeton: 7 }), AV, 0], ["hediye Plus", 1, HK({ plus: true, plusBitis: T0 + 5 * 864e5, manken: M(100, 100) }), AV, 1], ["internetsiz üye", 1, HK({ jeton: 4 }), AV, 0, 1], ["internetsiz girişsiz", 0, null, [], 0, 1]];
    const EKRAN = ["/", "/kategoriler", "/ara", "/dipbu?k=all", "URUN", "/favoriler", "/favoriler?f=dusen", "/sepet", "/ai", "/profil", "/kisi/k1", "/kisi/yeni", "/adres", "/adres/yeni", "/bildirimler", "/gorseller", "/siparisler", "/iletisim", "/izinler", "/gizlilik", "/kosullar", "/magazalar", "/kampanyalar", "/marka/koton", "/boyle-bir-sayfa-yok"];
    const BOZUK = /undefined|\bNaN\b|\[object |\bnull\b|Invalid Date|\bInfinity\b/;
    for (const pl of ["ios", "android", "web"]) for (let i = 0; i < DURUM.length; i += 3) bolum(24, async () => { if (katVar) for (const [ad, uye, H, kisiler, plus, agYok] of DURUM.slice(i, i + 3)) {
      const kac = [], t = await ac("/", w => { w.DIPBU_TEST = {}; if (pl !== "web") w.Capacitor = { isNativePlatform: () => true, getPlatform: () => pl, Plugins: {} }; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); if (uye) { w.localStorage.setItem("ir-uye", UY); w.localStorage.setItem("ir-hak", JSON.stringify(Object.assign({ at: T0 }, H))); } w.localStorage.setItem("ir-kisiler", JSON.stringify(kisiler));
        w.addEventListener("unhandledrejection", e => kac.push("yakalanmayan: " + String(e.reason).slice(0, 120)));
        w.fetch = async u => { if (agYok) throw new w.TypeError("Failed to fetch"); const y = String(u).replace(/^https?:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], J = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) }); return y === "/hak/durum" && H ? J(200, H) : y === "/uye/veri" && uye ? J(200, { veri: {}, surum: 0, uye: { ad: "Deneme", eposta: "deneme@example.com", saglayici: "apple" } }) : y === "/uye/galeri" && uye ? J(200, { l: [{ id: "a".repeat(32), at: T0, tur: "kendinde", u: { s: "koton", p: "elbise", u: "https://www.koton.com/deneme-1/", n: "Deneme", img: "https://ktnimg2.mncdn.com/a.jpg" } }] }) : J(404, { hata: "yok" }); }; });
      const git = async y => { if (pl === "web") { t.w.history.pushState(null, "", y); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); } else t.w.location.hash = "#" + y; await bekle(350); }, sheet = () => (t.d.getElementById("sheet") || {}).textContent || "";
      const metin = k => { const c = k.cloneNode(true); c.querySelectorAll("script,style").forEach(x => x.remove()); return c.textContent; }, x = t.w.DEALS.find(d => d.p === "pantolon" && (d.g || []).join() === "erkek" && d.img), pid = x && t.w.DIPBU_TEST.bil.pidOf(x.u);
      for (const e of EKRAN) { await git(e === "URUN" ? "/dipbu?p=" + pid : e); const a = t.d.getElementById("app"), m = metin(a), b = BOZUK.exec(m); if (t.d.querySelector(".hata-ekrani")) kac.push(e + " hata ekranı"); if (m.trim().length < 15 && !a.querySelector(".gal-g")) kac.push(e + " boş"); if (b) kac.push(e + " «" + m.slice(Math.max(0, b.index - 40), b.index + 40) + "»"); }
      // Jeton ekranı: yalnız kendi durumunun metni
      await git("/profil"); t.w.DIPBU_TEST.hak.jeton(); await bekle(300); const j = sheet(), jb = BOZUK.exec(j); if (jb) kac.push("jeton «" + j.slice(Math.max(0, jb.index - 40), jb.index + 40) + "»"); if (!j.trim()) kac.push("jeton penceresi boş"); if (uye && /Dipbu Plus üyesisin/.test(j) !== !!plus) kac.push("jeton ekranı yanlış durum: " + j.slice(0, 160));
      if (t.w.DIPBU_TEST.hak.durum() && !uye && t.w.DIPBU_TEST.hak.durum().plus) kac.push("girişsizde Plus");
      bak("durum × ekran (" + pl + "): " + ad + ", " + (EKRAN.length + 1) + " ekran", kac.length === 0 && t.hatalar.length === 0, kac.concat(t.hatalar).slice(0, 6).join(" · ")); t.w.close();
    } }); }
  /* Dipbu sunucusuna ulaşılamıyor ama katalog açık (24 Aralık 2026: Turkcell aile süzgeci API adresini engelliyordu). Cevap kopar ya da süzgecin
     uyarı sayfası gelir: ekranlar ayakta, favori cihazda kalır, giriş nedenini söyler, para alınmaz; bağlantı gelince satın alma çalışır */
  for (const [ad, uyari] of [["bağlantı kopuyor", 0], ["süzgecin uyarı sayfası geliyor", 1]]) bolum(20, async () => { if (katVar) {
    const kac = [], T0 = Date.now(), H = { plus: false, plusBitis: 0, odeme: true, jeton: 4, hediye: 0, uye: true, manken: { kalan: 7, sinir: 3, ek: 4, yenilenme: T0 + 2e8 }, foto: { kalan: 25, sinir: 25, yenilenme: T0 + 8e7 } }; let kapali = true, al = 0, bitti = 0;
    const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "oturum.y", ad: "Deneme", eposta: "deneme@example.com", saglayici: "apple" })); w.localStorage.setItem("ir-hak", JSON.stringify(Object.assign({ at: T0 }, H)));
      w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuSatin: { urunler: async () => ({ urunler: [{ urun: "jeton_20", fiyat: "49,99 TL" }, { urun: "plus_aylik", fiyat: "99,99 TL" }, { urun: "plus_yillik", fiyat: "699,99 TL" }] }), sahip: async () => ({ islemler: [] }), bekleyenler: async () => ({ islemler: [] }), satinAl: async o => { al++; return { urun: o.urun, islem: "77" }; }, bitir: async () => { bitti++; } } } };
      w.addEventListener("unhandledrejection", e => kac.push("yakalanmayan: " + String(e.reason).slice(0, 120)));
      w.fetch = async u => { if (/dipbu\.app\/api\//.test(String(u)) && kapali) { if (!uyari) throw new w.TypeError("Failed to fetch"); return { ok: true, status: 200, headers: { get: () => "text/html" }, json: async () => { throw new SyntaxError("Unexpected token <"); }, text: async () => "<html>Engellendi</html>" }; }
        const y = String(u).replace(/^https?:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], J = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) }); return y === "/hak/durum" ? J(200, H) : y === "/hak/satin" ? J(200, { durum: Object.assign({}, H, { jeton: 24 }) }) : J(404, { hata: "yok" }); }; });
    const git = async y => { t.w.location.hash = "#" + y; await bekle(400); }, dok = async s => { const e = t.d.querySelector(s); if (!e) return kac.push("düğme yok " + s); e.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(600); }, tst = () => (t.d.getElementById("toast") || t.d.querySelector(".toast") || {}).textContent || "";
    for (const e of ["/", "/dipbu?k=all", "/favoriler", "/sepet", "/ai", "/profil", "/bildirimler", "/gorseller", "/kisi/yeni"]) { await git(e); const a = t.d.getElementById("app"); if (t.d.querySelector(".hata-ekrani")) kac.push(e + " hata ekranı"); if (a.textContent.trim().length < 15) kac.push(e + " boş"); if (/undefined|Unexpected token|Failed to fetch/.test(a.textContent)) kac.push(e + " ham hata"); }
    await git("/dipbu?k=all"); await dok("[data-like]"); if (JSON.parse(t.w.localStorage.getItem("ir-like") || "[]").length !== 1) kac.push("favori cihazda kalmadı"); if (!t.w.localStorage.getItem("ir-uye")) kac.push("oturum silindi");
    await git("/profil"); t.w.DIPBU_TEST.hak.jeton(); await bekle(500); const btn = t.d.querySelector('#sheet [data-satin="jeton_20"]') || t.d.querySelector("#sheet [data-jeton-al], #sheet [data-satin]"); if (!btn) kac.push("satın alma düğmesi yok: " + t.d.getElementById("sheet").innerHTML.slice(0, 600));
    else { const bas = async () => { (t.d.querySelector('#sheet [data-satin="jeton_20"]') || btn).dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(900); }; await bas(); if (al) kac.push("sunucu yokken ödeme alındı"); if (!/ödeme alınmadı/.test(tst())) kac.push("ödeme yazısı: " + tst()); kapali = false; await bas(); if (al !== 1 || bitti !== 1 || t.w.DIPBU_TEST.hak.durum().jeton !== 24) kac.push("bağlantı gelince alınamadı " + [al, bitti, tst()]); kapali = true; }
    t.w.DIPBU_TEST.uye && t.w.DIPBU_TEST.uye.giris && await t.w.DIPBU_TEST.uye.giris("google", "belge", "Yeni"); await bekle(300); if (!/bağlan|Bağlantı/i.test(tst())) kac.push("giriş yazısı: " + tst());
    bak("sunucuya ulaşılamıyor, katalog açık (" + ad + "): ekranlar ayakta, para alınmaz, giriş nedenini söyler", kac.length === 0 && t.hatalar.length === 0, kac.concat(t.hatalar).slice(0, 6).join(" · ")); t.w.close();
  } });
  // Mankende gör istemi: çanta tek yerde (elde, öteki el belde; bel ve sırt çantası kendi yerinde); aynı rolden iki ürün modele gitmez
  bolum(2, async () => { {
    const os = require("os"), gecici = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mnk-")), "manken.mjs");
    fs.writeFileSync(gecici, UYG + fs.readFileSync(path.join(ROOT, "api/manken.js"), "utf8").replace(/^import .*$/gm, "").replace("extends DurableObject", ""));
    const M = await import(require("url").pathToFileURL(gecici)), u = (k, rol, ad, n) => ({ img: "https://cdn.shopify.com/" + n + ".jpg", k, rol, ad });
    const kur = (...c) => { const i = M.mankenIstek({ cins: "kadin", urunler: [u("elbise", "tek", "Siyah Elbise", 1), u("ayakkabi", "ayak", "Topuklu", 2)].concat(c.map((ad, n) => u("canta", "canta", ad, 9 + n))) }, [], 0), P = M.panolar(i.urunler || []); return { P, t: P.length ? M.istem("kadin", P) : String(i) }; };
    const el = kur("Siyah Omuz Çantası", "Gold Abiye Çanta"), bel = kur("Gri Bel Çantası"), sirt = kur("Phase Backpack Sırt Çantası"), yok = kur();
    bak("mankende gör: iki çanta gönderilse de modele tek çanta gider", el.P.flat().filter(x => x.rol === "canta").length === 1, el.t.slice(0, 80));
    bak("mankende gör: çanta elde, öteki el belde; bel ve sırt çantası kendi yerinde; çantasız kombinde çanta yazmaz", /right hand holds the bag and the left hand rests on the hip/.test(el.t) && !/relaxed|Omuz/.test(el.t) && /relaxed standing pose/.test(yok.t) && /Bel Çantası/.test(bel.t) && /waist bag around the waist/.test(bel.t) && /backpack on the back/.test(sirt.t) && !/on the hip/.test(yok.t + sirt.t));
    // Ceketin altındaki üst (22 Aralık 2026): kendi panosunda tek başına ve istemde adıyla; ceket fotoğrafındaki kişinin kıyafeti çizilmez
    const kat = (...l) => { const P = M.panolar(M.mankenIstek({ cins: "erkek", urunler: l }, [], 0).urunler); return { P, t: M.istem("erkek", P) }; };
    const g = u("gomlek", "ust", "Mavi Gömlek", 1), p = u("pantolon", "alt", "Siyah Pantolon", 2), b = u("ayakkabi", "ayak", "Bot", 3), c = u("mont", "dis", "Yeşil Yelek", 4), kt = kat(c, g, p, b), tk = kat(g, p, b), el2 = kat(u("elbise", "tek", "Elbise", 5), c, b);
    bak("mankende gör: ceket altındaki üst kendi panosunda, istemde adıyla; en çok 3 pano, parça kaybolmaz", kt.P.length === 3 && kt.P[0].length === 1 && kt.P[0][0].rol === "ust" && kt.P.flat().length === 4 && /Under it the person wears the shirt from image 1,/.test(kt.t) && /under the vest in image 2 on the left/.test(kt.t) && !/Under it/.test(tk.t) && tk.P.length === 3 && /Under it the person wears the dress from image 1 on the left/.test(el2.t), kt.t.slice(0, 60));
  } });
  /* Kendinde gör yüz nakli (api/yuz-nakil.js, 22 Aralık 2026): çıktıdaki yüz avatarın yüzüyle değişir; başın dışı aynen kalır; hizalanamayan
     ya da okunamayan görsele dokunulmaz. Çizilmiş baş ile, gerçek JPEG açma/kapama dahil. */
  bolum(3, async () => {
    const os = require("os"), d = fs.mkdtempSync(path.join(os.tmpdir(), "nkl-")); fs.writeFileSync(path.join(d, "package.json"), '{"type":"module"}');
    for (const f of ["jpeg.js", "avatar-iz.js", "yuz-nakil.js"]) fs.copyFileSync(path.join(ROOT, "api", f), path.join(d, f));
    const yol = f => require("url").pathToFileURL(path.join(d, f)).href, N = await import(yol("yuz-nakil.js")), J = await import(yol("jpeg.js")), W = 480, H = 640;
    // baş boyu 80: düz zemin, gövde, yüz (gözler, kaş, ağız). k: gözlerin arası (kişiden kişiye değişir), dx/dy: başın yeri
    const ciz = (k, dx, dy, bas = true) => { const v = new Uint8ClampedArray(W * H * 4).fill(255), kutu = (x0, y0, x1, y1, r) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; v[i] = r[0]; v[i + 1] = r[1]; v[i + 2] = r[2]; } };
      kutu(0, 0, W, H, [205, 206, 208]); kutu(195, 100, 285, 620, [40, 50, 90]); if (!bas) return { width: W, height: H, data: v };
      for (let y = -42; y < 42; y++) for (let x = -30; x < 30; x++) if (Math.hypot(x / 29, y / 41) < 1) kutu(240 + dx + x, 62 + dy + y, 241 + dx + x, 63 + dy + y, y < -24 ? [50, 35, 25] : [215 - x * x / 9 - y, 165 - x * x / 9 - y, 130 - y]);
      for (const s of [-1, 1]) { kutu(240 + dx + s * k - 4, 60 + dy, 240 + dx + s * k + 4, 64 + dy, [30, 25, 25]); kutu(240 + dx + s * k - 6, 52 + dy, 240 + dx + s * k + 6, 54 + dy, [70, 45, 35]); } kutu(231 + dx, 84 + dy, 249 + dx, 88 + dy, [170, 70, 70]);
      return { width: W, height: H, data: v }; };
    const jpg = g => J.encode(g, 92).data, fark = (a, b, x0, y0, x1, y1) => { let t = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { t += Math.abs(a.data[(y * W + x) * 4 + 1] - b.data[(y * W + x) * 4 + 1]); n++; } return t / n; };
    const av = ciz(11, 0, 0), cik = ciz(13, 4, 4), hedef = ciz(11, 4, 4), s = N.yuzNakli(jpg(av), jpg(cik)), y = J.decode(s.veri), goz = g => fark(g, hedef, 226, 64, 229, 68) + fark(g, hedef, 259, 64, 262, 68), once = goz(cik), sonra = goz(y);   // yalnız çıktıdaki yüzde göz olan yer
    bak("kendinde gör: çıktıdaki yüz avatarın yüzü olur, kıyafet ve zemin değişmez", s.r.ok && sonra < once * .55 && fark(y, cik, 0, 130, W, H) < 1.5, JSON.stringify([s.r, once, sonra]));
    const bos = jpg(ciz(11, 0, 0, false)), b1 = N.yuzNakli(jpg(av), bos), b2 = N.yuzNakli(jpg(av), new Uint8Array([255, 216, 1, 2])), b3 = N.yuzNakli(new Uint8Array([1, 2, 3]), bos);
    bak("kendinde gör: yüz bulunamazsa ya da görsel okunamazsa çıktı olduğu gibi kalır", !b1.r.ok && b1.veri === bos && !b2.r.ok && b2.veri.length === 4 && !b3.r.ok && b3.veri === bos, JSON.stringify([b1.r, b2.r, b3.r]));
  });
  /* Kombin çeşitliliği ve uyumu (21 Aralık 2026): aynı istek hep aynı kombini veriyordu (1.140 kombinin %93'ü tekrar). Her istek
     6 kez kurulur: kombinler farklı, hepsi giyilebilir (üst + alt ya da elbise ya da takım, ayakkabı), adıyla yanlış ürün yok. */
  bolum(12, async () => { if (katVar) {
    const t = await ac("/ai", w => { w.DIPBU_TEST = {}; }), A = t.w.DIPBU_TEST.ai;
    for (let i = 0; i < 60 && !A.kur("günlük kombin", "kadin", "", 0, 0); i++) await bekle(500);
    A.ayAyarla(11);
    const L = [["günlük kombin", "kadin"], ["günlük kombin", "erkek"], ["ofis için kombin", "kadin"], ["ofis için kombin", "erkek"], ["randevu için şık kombin", "kadin"], ["randevu için şık kombin", "erkek"], ["düğün için kombin", "kadin"], ["nişan için kombin", "erkek"],
      ["yaz tatili kombini", "kadin"], ["spor salonu kombini", "erkek"], ["bordo kazakla kombin", "kadin"], ["doğum günü kombini", "cocuk", "erkek"], ["okul için kombin", "cocuk", "kiz"]];
    const gor = new Set(), eksik = [], kotu = [], desen = []; let top = 0, tekrar = 0, sayi = 0;
    const KOTU = /\b(hamile|maternity|lohusa|emzirme|pijama|gecelik|noel|christmas|batman|stitch|kilifi|kayak)\b/, EV = /\b(modal|penye|havlu|beli lastikli|esofman)\b/;
    for (const [m, c, cc] of L) for (let i = 0; i < 6; i++) {
      const P = (A.kur(m, c, cc, ((++sayi) * 0.6180339) % 1, 1000 + sayi * 7919) || []).filter(p => p.kod), R = new Set(P.map(p => p.rol)), ne = m + "/" + c + (cc || "") + ": ";
      const kod = c + (cc || "") + P.map(p => p.kod).sort().join(); top++; if (gor.has(kod)) tekrar++; gor.add(kod);
      if (!R.has("ayak") || !(R.has("tek") || R.has("takim") || (R.has("ust") && R.has("alt")))) eksik.push(ne + P.map(p => p.arama).join(", "));
      const k = P.find(p => KOTU.test(p.ad) || (/ofis|düğün|nişan/.test(m) && /^(ust|alt|tek|takim)$/.test(p.rol) && EV.test(p.ad))); if (k) kotu.push(ne + k.ad);
      if (!/spor/.test(m) && P.filter(p => p.desen && /^(ust|alt|tek|takim|ceket|dis)$/.test(p.rol)).length > 1) desen.push(ne + P.filter(p => p.desen).map(p => p.ad).join(" + "));
    }
    bak("kombin çeşitliliği: aynı istek 6 kez, tekrar en çok %5", tekrar <= top * 0.05, tekrar + " / " + top + " tekrar");
    bak("kombin: her çeşit giyilebilir (üst + alt ya da elbise ya da takım, ayakkabı)", !eksik.length, eksik.slice(0, 4).join(" · "));
    bak("kombin: hamile, pijama, temalı, kılıf, kayak ürünü ve resmi kombinde ev kumaşı yok", !kotu.length, kotu.slice(0, 4).join(" · "));
    bak("kombin: iki desenli giysi yan yana gelmiyor", !desen.length, desen.slice(0, 3).join(" · "));
    const e = JSON.stringify(A.kur("ofis için kombin", "kadin", "", 0.4, 42)), e2 = JSON.stringify(A.kur("ofis için kombin", "kadin", "", 0.4, 42));
    bak("kombin: aynı tohum aynı kombini verir (sayfa yenilenince değişmez)", e === e2 && e.length > 50);
    const k1 = A.kur("günlük kombin", "erkek", "", 0.3, 77), k2 = A.kur("günlük kombin", "erkek", "", 0.3, 77, true);
    bak("karıştır: kilitli parça kalır, ötekilerin hepsi değişir", k1[0].kod === k2[0].kod && k1.slice(1).every((p, i) => p.kod !== k2[i + 1].kod), k2.map(p => p.ad).join(" | "));
    const kahve = [0, 0.2, 0.5, 0.8].flatMap(r => A.kur("kahve buluşması için kombin", "kadin", "", r, 5).filter(p => /^(ust|tek|takim)$/.test(p.rol) && p.renk === "kahve"));
    bak("kombin: 'kahve buluşması' kahverengi istemek değildir; 'kahverengi bir kombin' istemektir", !kahve.length && A.kur("kahverengi bir kombin", "kadin", "", 0, 5).some(p => /^(ust|tek)$/.test(p.rol) && p.renk === "kahve"), kahve.map(p => p.arama).join(", "));
    const bozuk = A.cesitler().filter(x => !x[4]); bak("kombin çeşitleri: her satırın kategorisi ve rengi geçerli", A.cesitler().length > 200 && !bozuk.length, JSON.stringify(bozuk.slice(0, 3)));
    bak("kombin çeşitliliği: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  } });
  // Mağazaya yönlendirme sayfası: yalnızca mağaza ve ortaklık alan adlarına gider (başka siteye yönlendirmez)
  bolum(6, async () => {
    const kodla = u => Buffer.from(u, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const g1 = await ac("/git?u=" + kodla("https://kotu-site.example/giris"));
    const mesaj = t => ((t.d.getElementById("m") || {}).textContent || "").trim();   // sayfanın görünen yazısı (betiğin metni değil)
    bak("git sayfası: listede olmayan siteye yönlendirmiyor", /açılamadı/.test(mesaj(g1)) && g1.hatalar.length === 0, mesaj(g1));
    g1.w.close();
    const g2 = await ac("/git?u=" + kodla("https://www.koton.com/"));
    bak("git sayfası: mağazanın adresine yönlendiriyor", /Mağazaya gidiliyor/.test(mesaj(g2)), mesaj(g2));
    g2.w.close();
    const g3 = await ac("/git?u=" + kodla("http://www.koton.com/"));
    bak("git sayfası: https olmayan adrese yönlendirmiyor", /açılamadı/.test(mesaj(g3)), mesaj(g3));
    g3.w.close();
    bak("robots.txt: git sayfası taranmaz", /Disallow: \/git/.test(fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8")));
  });
  // Profil: teslimat adresi yok; beden profilinde isteğe bağlı marka seçimi listeyi süzer
  bolum(8, async () => { if (katVar) {
    const p = await ac("/profil");
    bak("profil: teslimat adresi ve adres formu yok", !/Üyelik bilgilerim|Teslimat adresi/.test(p.d.getElementById("app").textContent) && !p.d.querySelector("#addr-form"), p.d.getElementById("app").textContent.replace(/\s+/g, " ").slice(0, 120));
    p.w.close();
    const k = await ac("/kisi/yeni");
    const kTik = async s => { const el = k.d.querySelector(s); if (el) { el.dispatchEvent(new k.w.MouseEvent("click", { bubbles: true })); await bekle(250); } return !!el; };
    bak("kişi formu: sade sayfa (seçenek düğmeleri sayfada değil, satırlarda)", !k.d.querySelector("#app [data-kz], #app [data-km]") && ["g", "a", "m"].every(g => k.d.querySelector('#app [data-kisi-ac="' + g + '"]')) && !!k.d.querySelector("#app #kisi-boy"));
    // Beden satırı: alt sayfada seçilir, satırda görünür, "Temizle" siler; yazılan ad kaybolmaz
    k.d.getElementById("kisi-ad").value = "Ben";
    await kTik('[data-kisi-ac="g"]'); await kTik('#sheet [data-kz="g:M"]');
    const deger = g => (k.d.querySelector('#app [data-kisi-ac="' + g + '"] b') || {}).textContent;
    const secildi = deger("g") === "M" && k.d.querySelector('#sheet [data-kz="g:M"]').classList.contains("on");
    // Beden boş bırakılır: aşağıda seçilen marka yalnızca ayakkabı satıyorsa M bedenle liste haklı olarak boş kalır
    await kTik("#sheet [data-kisi-temizle]"); const temiz = deger("g") === "Seç" && !k.d.querySelector("#sheet [data-kz].on");
    await kTik("#sheet .fs-foot [data-close-sheet]"); await bekle(300);
    bak("kişi formu: beden alt sayfada seçilir, satırda görünür, temizlenir; ad kaybolmaz", secildi && temiz && k.d.getElementById("kisi-ad").value === "Ben" && !k.d.getElementById("sheet"), [secildi, temiz].join(" · "));
    const bosMarka = deger("m"); await kTik('[data-kisi-ac="m"]');
    const ilk = k.d.querySelector("#sheet .kisi-marka [data-km]");
    bak("beden profili: marka seçimi (isteğe bağlı)", !!ilk && bosMarka === "Hepsi" && !!k.d.querySelector("#sheet .kisi-marka"), k.d.querySelectorAll(".kisi-marka [data-km]").length + " marka");
    const marka = ilk ? ilk.getAttribute("data-km") : "";
    if (ilk) { ilk.dispatchEvent(new k.w.MouseEvent("click", { bubbles: true })); await bekle(250); }
    await kTik("#sheet .fs-foot [data-close-sheet]"); await bekle(300);
    const ad = k.d.getElementById("kisi-ad"); if (ad) ad.value = "Ben";
    const kay = k.d.querySelector("[data-kisi-kaydet]"); if (kay) { kay.dispatchEvent(new k.w.MouseEvent("click", { bubbles: true })); await bekle(900); await k.durul(); }
    const prm = new k.w.URLSearchParams(k.w.location.search), kayit = JSON.parse(k.w.localStorage.getItem("ir-kisiler") || "[]");
    bak("beden profili: seçilen marka kaydedilir ve liste o markayla açılır", kayit.length === 1 && (kayit[0].m || [])[0] === marka && (prm.get("m") || "").split("~").includes(marka), JSON.stringify(kayit[0] || {}).slice(0, 120) + " · " + k.w.location.search.slice(0, 80));
    const kartlar = [...k.d.querySelectorAll(".pcard")].slice(0, 12);
    bak("beden profili: listede yalnızca seçilen markanın ürünleri", kartlar.length > 0 && kartlar.every(a => a.textContent.toLocaleLowerCase("tr").includes(marka.toLocaleLowerCase("tr"))), kartlar.length + " kart · " + marka);
    bak("profil ve beden profili: JS hatası yok", k.hatalar.length === 0, k.hatalar.join(" · "));
    k.w.close();
  } });
  // Mağazalar sekmesi (eski Ara sekmesinin yeri) ve eski arama adresi
  bolum(10, async () => { {
    const m = await ac("/magazalar");
    const kartlar = m.d.querySelectorAll(".mlist .mrow"), sekme = m.d.querySelector('#tabbar a[data-tab="kategoriler"]');
    bak("mağazalar: Kategoriler sekmesinin altında (Kategoriler | Markalar | Mağazalar), alt menüde AI sekmesi var", !!sekme && sekme.classList.contains("on") && !!m.d.querySelector('#tabbar a[data-tab="ai"]') && !m.d.querySelector('#tabbar a[data-tab="magaza"]') && !!m.d.querySelector('.seg a[href$="magazalar"].on'));
    bak("mağazalar: her mağaza kartı adıyla çiziliyor", kartlar.length >= 10 && [...kartlar].every(k => k.querySelector(".mr-nm").textContent.trim() && /^#\/marka\/|^\/marka\//.test(k.querySelector("a").getAttribute("href"))) && m.hatalar.length === 0, kartlar.length + " kart " + m.hatalar.join(" · "));
    m.w.close();
    // Fiyat takibi kutusu: onaylı üründe "en düşük" asla güncel fiyattan yüksek yazılmaz
    const o = await ac("/?d=1");
    const ilk = o.d.querySelector(".pcard");
    await (async () => { if (ilk) { o.w.location.hash = ""; ilk.click(); await new Promise(r => setTimeout(r, 1500)); } })();
    const kutu = o.d.querySelector(".it-track"), sat = kutu ? kutu.textContent : "";
    const enAz = (sat.match(/en düşük: ([\d.,]+) TL/) || [])[1], say = v => +String(v).replace(/\./g, "").replace(",", ".");
    const guncel = o.d.querySelector(".it-track .onayli b + b, .it-track .onayli span b:nth-of-type(1)");
    bak("fiyat takibi: onaylı satır sade, en düşük fiyat çelişmiyor", !!kutu && /Fiyatı düştü/.test(sat) && !/Kayıtlardaki|Takip süresindeki/.test(sat) && (!enAz || !/→ ([\d.,]+) TL/.test(sat) || say(enAz) <= say(sat.match(/→ ([\d.,]+) TL/)[1])) && o.hatalar.length === 0, sat.slice(0, 160));
    o.w.close();
    const a = await ac("/ara?q=" + encodeURIComponent("siyah mont"));
    bak("eski arama adresi Dipbu aramasına gidiyor", /^\/\?q=siyah(%20|\+)mont$/.test(a.w.location.pathname + a.w.location.search) && !!a.d.querySelector(".pcard") && a.hatalar.length === 0, a.w.location.pathname + a.w.location.search);
    a.w.close();
  } });
  /* Ölçümde düşüşü görülmeyen ürün (22 Aralık): 7 günden uzun izlense de mağazanın yüzdesiyle görünür, onay ya da dip rozeti almaz */
  bolum(12, async () => { {
    const kur = (yol, sepet) => ac(yol, w => { let l = []; if (sepet) w.localStorage.setItem("ir-cart", JSON.stringify([{ u: sepet.u, sz: (sepet.sz || [])[0] || "", n: sepet.n }])); Object.defineProperty(w, "DEALS", { configurable: true, get: () => l, set: v => {
      const s = Object.keys(w.PRODUCT_SEEN || {}).length ? v.slice().sort((a, b) => String((w.PRODUCT_SEEN || {})[b.s]).localeCompare(String((w.PRODUCT_SEEN || {})[a.s])))[0].s : v[0].s;
      const o = v.find(x => x.s === s && !/^ev/.test(x.p)) || v[0], yap = (ad, ek) => { const x = Object.assign({}, o, { n: ad, u: o.u + "#" + ad, now: 1000, old: 2000, g: ["kadin", "erkek"] }); ["bp", "bl", "r30", "dip", "tk", "sbt", "dd", "onc", "dz", "md"].forEach(k => delete x[k]); return Object.assign(x, ek); };
      l = [yap("DENEMEA", { r30: 1000, dip: 1000, tk: 8, sbt: 8 }), yap("DENEMEB", { r30: 1000, dip: 1000, tk: 20, sbt: 20 }), yap("DENEMEC", { r30: 1250, dip: 1000, tk: 8 }), yap("DENEMED", { old: 1000, r30: 1000, tk: 8 }), yap("DENEMEE", { r30: 1250, dip: 1000, tk: 20 }), yap("DENEMEF", { r30: 1000, dip: 1000, tk: 60, dd: 40, onc: 1600 })].map(x => Object.assign(x, { pz: 900 }))
        .concat(Array.from({ length: 70 }, (_, i) => yap("DOLGU" + i, { pz: 1 })));   // ana sayfa 60 karttan azsa katalog listesine geçer, sahte ürünler orada yok
    } }); });
    const t = await kur("/"), kart = (t2, ad) => [...t2.d.querySelectorAll(".pcard")].find(k => k.textContent.includes(ad)), roz = k => k ? ((k.querySelector(".pver") || {}).textContent || "").trim() : "kart yok";
    const [A, B, C, D, E] = ["A", "B", "C", "D", "E"].map(h => kart(t, "DENEME" + h));
    bak("düşüşü ölçülmeyen ürün: 8 ve 20 gün izlense de mağazanın yüzdesiyle görünür", !!A && !!B && /%50/.test(A.textContent) && /%50/.test(B.textContent), [A, B].map(k => k ? k.textContent.slice(0, 80) : "kart yok").join(" | "));
    bak("düşüşü ölçülmeyen ürün: Dipbu onaylı rozeti yok", roz(A) === "" && roz(B) === "", roz(A) + " | " + roz(B));
    bak("düşüşü ölçülen ürün: rozet kalır, yüzde kendi ölçümümüzden", /Dipbu onaylı/.test(roz(C)) && /%20/.test(C.textContent) && /^Dipbu onaylı$/.test(roz(E)) && ![...t.d.querySelectorAll(".pver")].some(x => /dip fiyat/i.test(x.textContent)), roz(C) + " | " + roz(E));
    { const e1 = await kur("/dipbu?k=all&z=d"), e2 = await kur("/dipbu?k=all&d=1"), ad = x => [...x.d.querySelectorAll(".lbar .on")].map(b => b.textContent.replace(/[\d.\s]+$/, "").trim()).join(); bak("eski \"Dip fiyat\" bağlantısı (z=d) Dipbu onaylı listesini açar, boş kalmaz", e1.kart() > 0 && e1.adet() === e2.adet() && ad(e1) === ad(e2) && !/Dip fiyat/.test(e1.d.getElementById("app").textContent) && !e1.hatalar.length, [e1.adet(), e2.adet(), ad(e1), ad(e2)].join(" | ")); e1.w.close(); e2.w.close(); }
    bak("indirimi olmayan ürün indirim listesine girmez", !D && t.hatalar.length === 0, t.hatalar.join(" · "));
    const Fk = kart(t, "DENEMEF"); bak("düşüşü 30 günden eski ürün: mağazanın yüzdesiyle, onaysız", !!Fk && /%50/.test(Fk.textContent) && roz(Fk) === "", Fk ? Fk.textContent.slice(0, 80) : "kart yok");
    if (A) { A.click(); await bekle(1500); }
    const kutu = (t.d.querySelector(".it-track") || {}).textContent || "";
    bak("düşüşü ölçülmeyen ürünün sayfası: eski fiyatın mağaza beyanı olduğu yazar", /Dipbu doğrulamadı/.test(kutu) && !/kendi ölçümüyle doğruladı/.test(kutu), kutu.slice(0, 160));
    const dUrun = t.w.DEALS.find(x => x.n === "DENEMED"), sp = await kur("/sepet", dUrun), str = sp.d.querySelector(".crow");
    bak("sepet: listeden çıkan ama satılan ürün sepette kalır, indirimi yazılmaz", !!str && /DENEMED/.test(str.textContent) && !str.classList.contains("off") && !str.querySelector("s") && !sp.d.querySelector(".cbar em"), str ? str.textContent.slice(0, 100) : "satır yok"); sp.w.close();
    t.w.close();
    const o = await kur("/?d=1");
    bak("Dipbu onaylı süzgeci: düşüşü ölçülmeyen ürün gelmez", !!kart(o, "DENEMEC") && !kart(o, "DENEMEA") && !kart(o, "DENEMEB"), o.kart() + " kart");
    o.w.close();
  } });
  /* Görsellerim (24 Aralık 2026): kendiliğinden kayıt için giden tarif, liste, ürüne ve kombine dönüş, seçerek silme, çıkışta iz kalmaması.
     Sunucu tarafı: tools/galeri-testi.mjs. */
  bolum(9, async () => {
    const IMG = "https://dipbu.app/api/manken/", N = c => c.repeat(32), UYE = JSON.stringify({ oturum: "oturum.y", ad: "Deneme", eposta: "deneme@example.com", saglayici: "google" });
    const u = { id: "x", s: "koton", p: "elbise", u: "https://www.koton.com/deneme-elbise-1/", n: "Deneme Elbise", b: "Koton", img: "https://ktnimg2.mncdn.com/a.jpg" }, P = (k, i) => ({ pc: { kategori: k, arama: k, ana: true }, u: "https://www.koton.com/" + i + "/", s: "koton", img: "https://ktnimg2.mncdn.com/" + i + ".jpg", n: "Deneme " + i, b: "Koton" });
    const L0 = () => [{ id: N("a"), at: 3, tur: "kendinde", kisi: "k1", u }, { id: N("b"), at: 2, tur: "manken", kul: ["https://ktnimg2.mncdn.com/ust.jpg", "https://ktnimg2.mncdn.com/alt.jpg"], k: { t: "Ofis <b>kombini</b>", cins: "kadin", cc: "", butce: 0, ortam: "gunluk", k: "", slotlar: [P("gomlek", "ust"), P("pantolon", "alt")] } }, { id: N("c"), at: 1, tur: "manken", u }];
    const kur = (S, giris) => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); if (giris) w.localStorage.setItem("ir-uye", UYE);
      w.fetch = async (a, o) => { const y = String(a).replace(/^https?:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], J = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
        if (y === "/uye/galeri") { S.n = (S.n || 0) + 1; return S.hata ? J(500, { hata: "x" }) : J(200, { l: S.l }); }
        if (y === "/uye/galeri/sil") { S.sil = JSON.parse(o.body); S.l = S.l.filter(g => !S.sil.idler.includes(g.id)); return J(200, { ok: true }); }
        return y === "/uye/veri" ? J(200, { veri: {}, surum: 0 }) : J(404, { hata: "yok" }); }; };
    const tik = async (t, s, ms) => { const e = typeof s === "string" ? t.d.querySelector(s) : s; if (!e) return; e.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 250); }, git = async (t, y) => { t.w.history.pushState(null, "", y); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(500); };
    const S = { l: L0() }, t = await ac("/profil", kur(S, true)), app = () => t.d.getElementById("app"), sh = () => t.d.getElementById("sheet"), g = () => [...t.d.querySelectorAll(".gal-g")]; await bekle(400);
    const sat = t.d.querySelector(".gal-satir"); bak("görsellerim: profilde satır, sayı ve son görsel", !!sat && /Görsellerim3/.test(sat.textContent) && sat.querySelector("img").src === IMG + N("a") + ".jpg", sat && sat.outerHTML);
    await git(t, "/gorseller"); bak("görsellerim: yeniden eskiye üç görsel, fiyat yazmaz", g().length === 3 && g()[0].dataset.galAc === N("a") && !/TL/.test(app().textContent), app().textContent);
    await tik(t, g()[0]); const ug = sh() && sh().querySelector("a.btn"), pid = t.w.DIPBU_TEST.bil.pidOf(u.u); bak("görsellerim: ürün görselinden ürüne gidilir (güncel fiyat ürün sayfasında)", !!ug && ug.textContent === "Ürüne git" && ug.getAttribute("href").includes("p=" + pid) && /mz=koton/.test(ug.getAttribute("href")) && /kt=elbise/.test(ug.getAttribute("href")) && /temsili/.test(sh().textContent) && !/TL/.test(sh().textContent), ug && ug.outerHTML);
    await tik(t, "#sheet [data-close-sheet]", 350); await tik(t, g()[1]); bak("görsellerim: kombinde ürünler ve Kombini aç; ad düz yazı olarak basılır", sh().querySelectorAll(".mnk-su a").length === 2 && !!sh().querySelector("[data-gal-kombin]") && !sh().querySelector("h2 b"), sh() && sh().textContent);
    bak("pencere: açılınca odak pencerenin kendisinde, ilk üründe siyah halka yok", t.d.activeElement === t.d.querySelector("#sheet .sheet"), (t.d.activeElement || {}).outerHTML && t.d.activeElement.outerHTML.slice(0, 80));
    await tik(t, "[data-gal-kombin]", 900); const kb = JSON.parse(t.w.localStorage.getItem("ir-ai") || "{}").kb; bak("görsellerim: Kombini aç aynı ürünlerle AI'da kurar, görseli hazır", t.w.location.pathname === "/ai" && !!kb && kb.slotlar.map(s => s.u).join() === "https://www.koton.com/ust/,https://www.koton.com/alt/" && kb.mnk && kb.mnk.resim === IMG + N("b") + ".jpg", t.w.location.pathname + JSON.stringify(kb));
    await git(t, "/gorseller"); await tik(t, "[data-gal-sec]"); await tik(t, g()[0]); await tik(t, g()[2]); const dg = t.d.querySelector(".actionbar [data-gal-sil]"); bak("görsellerim: seçince pencere açılmaz, sayı düğmede", !sh() && !!dg && dg.textContent === "Sil (2)", dg && dg.textContent);
    await tik(t, dg); bak("görsellerim: silmeden önce sorar", /2 görsel silinsin mi/.test(sh().textContent) && !S.sil); await tik(t, "[data-gal-sil-onay]", 400); bak("görsellerim: yalnız seçilenler silinir", S.sil.idler.sort().join() === [N("a"), N("c")].join() && g().length === 1 && g()[0].dataset.galAc === N("b") && !t.d.querySelector(".actionbar"), JSON.stringify(S.sil));
    bak("görsellerim: liste cihazda saklanmaz", !Object.keys(t.w.localStorage).some(k => (t.w.localStorage.getItem(k) || "").includes("Deneme Elbise")));
    const tr = t.w.DIPBU_TEST.galeri.tarif({ tek: Object.assign({ eff: 100, old: 200 }, u) }); bak("görsellerim: üretim isteğiyle giden tarifte fiyat yok", JSON.stringify(Object.keys(tr.u).sort()) === '["b","id","img","n","p","s","u"]', JSON.stringify(tr));
    await git(t, "/profil"); await tik(t, "#app [data-uye-cikis]", 500); if (sh() && sh().querySelector("[data-uye-cikis]")) await tik(t, "#sheet [data-uye-cikis]", 500); await git(t, "/gorseller"); bak("görsellerim: çıkınca bellekte de ekranda da kalmaz", !t.w.localStorage.getItem("ir-uye") && !t.w.DIPBU_TEST.galeri.durum() && !t.d.querySelector(".gal-g") && /Giriş yap/.test(app().textContent), app().textContent.slice(0, 200));
    bak("görsellerim: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · ")); t.w.close();
    const H = { hata: 1 }, e = await ac("/gorseller", kur(H, true)); await bekle(1500); const n0 = H.n; bak("görsellerim: okunamazsa söyler, durmadan yeniden istemez", /yüklenemedi/.test(e.d.getElementById("app").textContent) && n0 <= 2, n0); H.hata = 0; H.l = L0(); await tik(e, "[data-yeniden]", 1200); bak("görsellerim: Yeniden dene listeyi getirir", e.d.querySelectorAll(".gal-g").length === 3, H.n); e.w.close();
    { const K = { l: L0() }, k = await ac("/gorseller", kur(K, true)); await bekle(400); const ks = () => [...k.d.querySelectorAll(".gal-g")].filter(x => !x.hidden), hata = i => k.d.querySelectorAll(".gal-g img")[i].dispatchEvent(new k.w.Event("error")), net = v => Object.defineProperty(k.w.navigator, "onLine", { value: v, configurable: true });
      net(false); [0, 1, 2].forEach(hata); await bekle(200); bak("görsellerim: internet kesikken görseller açılmasa da liste durur", ks().length === 3, ks().length);
      net(true); hata(0); await tik(k, "[data-gal-sec]"); await tik(k, "[data-gal-hepsi]"); const kd = k.d.querySelector(".actionbar [data-gal-sil]"); bak("görsellerim: internet varken açılmayan görsel gizlenir, Tümünü seç'e girmez", ks().length === 2 && !!kd && kd.textContent === "Sil (2)", ks().length + (kd ? kd.textContent : ""));
      hata(0); await bekle(200); hata(0); await bekle(300); bak("görsellerim: hiçbiri açılmazsa boş sayfa değil, Yeniden dene çıkar", /yüklenemedi/.test(k.d.getElementById("app").textContent) && !!k.d.querySelector("[data-yeniden]"), k.d.getElementById("app").textContent);
      k.w.dispatchEvent(new k.w.Event("online")); await bekle(400); bak("görsellerim: bağlantı gelince hepsi geri gelir", ks().length === 3 && k.hatalar.filter(h => !/Could not load script/.test(h)).length === 0, ks().length + k.hatalar.join()); k.w.close(); }
    const B = { l: [] }, b = await ac("/gorseller", kur(B, true)); await bekle(400); bak("görsellerim: boşken ne yapılacağı yazar", /Henüz görselin yok/.test(b.d.getElementById("app").textContent) && !b.d.querySelector("[data-gal-sec]")); b.w.close();
    const G = {}, c = await ac("/gorseller", kur(G)); bak("görsellerim: girişsiz istek gitmez, giriş istenir", !G.n && /Giriş yap/.test(c.d.getElementById("app").textContent)); await git(c, "/profil"); bak("görsellerim: girişsiz profilde satır yok", !c.d.querySelector(".gal-satir")); c.w.close();
  });
  /* Kişisel veri (24 Aralık 2026): avatar silinince o kişinin avatarıyla üretilen Kendinde gör görselleri de silinir, rıza kaydedilir,
     Plus'ı biten de silebilir; yapay zekâ görselinde makineyle okunan işaret var. Bellekte sahte Durable Object ile, ağa çıkmaz. */
  bolum(12, async () => {
    const os = require("os"), d = fs.mkdtempSync(path.join(os.tmpdir(), "av-")), oku = f => fs.readFileSync(path.join(ROOT, "api", f), "utf8"), url = f => require("url").pathToFileURL(path.join(d, f)).href;
    fs.writeFileSync(path.join(d, "package.json"), '{"type":"module"}'); fs.writeFileSync(path.join(d, "giyilir.js"), oku("giyilir.js")); fs.writeFileSync(path.join(d, "galeri.js"), oku("galeri.js")); for (const f of ["jpeg.js", "avatar-iz.js", "yapay.js", "maliyet.js"]) fs.writeFileSync(path.join(d, f), oku(f));
    const DO = "class DurableObject { constructor(c, e) { this.ctx = c; this.env = e; } }\n";
    fs.writeFileSync(path.join(d, "manken.js"), DO + oku("manken.js").replace(/^import .*$/gm, ""));
    fs.writeFileSync(path.join(d, "avatar.js"), DO + 'const kimlikBul = async (r, e) => e.K, defter = e => e.D, hakAl = async () => ({ izin: true, k: "u:1" }), hakTamam = async () => null, hakGeri = async () => {}, hakTuket = async () => {}, ucretliHak = () => true, frenSiniri = () => 1, avatarFreni = () => 1, dakikaAnahtari = async () => "x";\n' + oku("avatar.js").replace(/^import .*cloudflare.*$/m, "").replace(/^import .*hak\.js.*$/m, ""));
    const A = await import(url("avatar.js")), M = await import(url("manken.js"));
    const ns = (Sinif, env) => { const m = new Map(), depo = new Map(); return { depo, idFromName: n => n, get(n) { if (!m.has(n)) { const h = new Map(); depo.set(n, h); m.set(n, new Sinif({ storage: {
      get: async k => Array.isArray(k) ? new Map(k.filter(x => h.has(x)).map(x => [x, h.get(x)])) : h.get(k), put: async (k, v) => { if (typeof k === "object") Object.entries(k).forEach(([a, b]) => h.set(a, b)); else h.set(k, v); }, delete: async k => { [].concat(k).forEach(x => h.delete(x)); }, deleteAll: async () => h.clear(),
      list: async o => new Map([...h].filter(([k]) => !o || !o.prefix || k.startsWith(o.prefix))), setAlarm: async () => {}, deleteAlarm: async () => {}, getAlarm: async () => null } }, env)); } return m.get(n); } }; };
    const env = { K: { uye: "1", kim: "u:1" }, D: { durum: async () => ({ plus: env.plus }), durdu: async () => null, avatarSec: async () => true, avatarSecGeri: async () => true }, plus: true, IMAGES: {}, AI: {} }; env.AVATAR = ns(A.Avatar, env); env.MANKEN = ns(M.Manken, env);
    const iste = async (yol, g) => { const r = await A.avatarUcu({ method: "POST", json: async () => g }, env, new URL("https://a.test" + yol), (o, s) => ({ o, s }), "x"); return r; };
    const D = env.AVATAR.get("h|u:1"), T = "a".repeat(32), T2 = "b".repeat(32), kur = async (t, g) => { await env.AVATAR.get("t|" + t).gorselYaz(new Uint8Array([255, 216, 1]), true); await D.adayYaz("ben", [t], "kadin"); const r = await iste("/avatar/sec", { kisi: "ben", aday: 0 }); if (g) { env.MANKEN.get("k|" + g); env.MANKEN.depo.get("k|" + g).set("img", 1); await D.gorselEkle("ben", g); } return r; };
    const dolu = g => env.MANKEN.depo.get("k|" + g).size > 0;
    await kur(T, "g1"); const once = dolu("g1"); await D.gorselEkle("es", "g9"); env.MANKEN.get("k|g9"); env.MANKEN.depo.get("k|g9").set("img", 1);
    await kur(T2, "g2"); bak("avatar yenilenince eski avatar silinir, Görsellerim'deki görseller durur", once && dolu("g1") && !env.AVATAR.depo.get("t|" + T).size && dolu("g2") && dolu("g9"));
    env.plus = false; const s1 = await iste("/avatar/sil", { kisi: "ben" }); bak("avatar silme: Plus bitmiş olsa da çalışır, Kendinde gör görselleri de silinir", s1.s === 200 && !dolu("g1") && !dolu("g2") && !env.AVATAR.depo.get("t|" + T2).size && !(await D.oku("ben")) && dolu("g9"), JSON.stringify(s1));
    await D.rizaYaz("ben", "2026-12-24"); const rz = env.AVATAR.depo.get("h|u:1").get("r:ben"); await A.avatarHesapSil(env, "u:1");
    bak("hesap silinince bütün Kendinde gör görselleri ve rıza kaydı da silinir", !!rz && rz.v === "2026-12-24" && rz.at > 0 && !dolu("g9") && env.AVATAR.depo.get("h|u:1").size === 0);
    const J = new Uint8Array([255, 216, 255, 224, 0, 4, 1, 2, 255, 219, 7]), i = M.aiIsaret(J), yz = Buffer.from(i).toString("latin1"), n = i[10] * 256 + i[11];
    bak("yapay zekâ görselinde makineyle okunan işaret var, görüntü verisi değişmez", yz.includes("digitalsourcetype/trainedAlgorithmicMedia") && i[8] === 255 && i[9] === 225 && i[10 + n] === 255 && i[11 + n] === 219 && i[12 + n] === 7 && M.aiIsaret(new Uint8Array([1, 2])).length === 2);
  });
  // İzinler verildiği kadar kolay geri alınır; İletişim, Gizlilik ve Koşullar'da yasal bölümler
  bolum(6, async () => {
    const t = await ac("/izinler", w => { w.localStorage.setItem("ir-consent", '"yes"'); w.localStorage.setItem("ir-foto-izin", "1"); }), b = k => t.d.querySelector('[data-izin="' + k + '"]');
    const ilk = [b("foto"), b("olcum")].map(x => x && x.getAttribute("aria-checked")).join(), bas = t.d.querySelectorAll('[data-izin]').length; for (const k of ["foto", "olcum"]) { if (b(k)) b(k).dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(100); }
    bak("izinler: Profil > İzinlerim'de açık görünür, tek dokunuşla geri alınır", bas === 2 && ilk === "true,true" && !JSON.parse(t.w.localStorage.getItem("ir-foto-izin")) && t.w.localStorage.getItem("ir-consent") === '"no"' && t.w["ga-disable-" + t.w.SITE.ga4] === true && b("olcum").getAttribute("aria-checked") === "false", ilk + " " + t.w.localStorage.getItem("ir-consent"));
    t.w.close(); const u = await ac("/profil", w => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; w.fetch = async () => { throw new Error("yok"); }; }); u.w.location.hash = "#/gizlilik"; await bekle(600); const yz = u.d.body.textContent;
    bak("gizlilik (uygulama): veri sorumlusu, hukuki dayanak, aktarım ve KVKK m.11 hakları yazar", ["Veri sorumlusu", "Hangi hukuki dayanakla", "Kimlere aktarılır", "KVKK m.11", "30 gün"].every(x => yz.includes(x)), yz.slice(0, 200)); u.w.close();
    const g = fs.readFileSync(path.join(ROOT, "gizlilik.html"), "utf8"); bak("gizlilik.html aynı bölümleri taşır", ["<!--satici-->", "Hangi hukuki dayanakla", "Kimlere aktarılır", "KVKK m.11"].every(x => g.includes(x)) && !/anonim kullanım/.test(g));
    // Teknik ayrıntı yazılmaz (Bahadır, 25 Aralık): hizmet şirketlerinin adı yalnızca gizlilikte "Kimlere aktarılır" bölümünde geçer
    const fazla = fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8").replace(/^\s*\/\*[\s\S]*?\*\//gm, "").split("\n").map(x => x.replace(/(^|\s)\/\/ .*$/, "")).filter(x => /Cloudflare|Google Analytics|Firebase Cloud/.test(x) && !/<h3>Kimlere aktarılır<\/h3>/.test(x));
    const gsade = g.replace(/<h2>Kimlere aktarılır<\/h2>[\s\S]*?<h2>/, "<h2>"), hs = fs.readFileSync(path.join(ROOT, "hesap-silme.html"), "utf8");
    bak("teknik ayrıntı yok: hizmet şirketleri yalnızca “Kimlere aktarılır”da, yurt dışı bilgisiyle", !fazla.length && !/Cloudflare|Google Analytics|Firebase/.test(gsade + hs) && [yz, g].every(x => /Cloudflare \(sunucu/.test(x) && /Google Analytics çerezleri/.test(x) && /Türkiye dışındaki sunucularına aktarılır/.test(x) && /çerez penceresinde/.test(x) && /satış sözleşmesi kutuları/.test(x)), fazla.map(x => x.trim().slice(0, 120)).join(" · "));
    // 27 Aralık (Bahadır): bilgilendirmeler kısa; nasıl hesaplandığı, nereden okunduğu, ne yüklendiği yazılmaz
    const uzun = fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8").split("\n").filter(x => /ölçümümüzle doğrulanmış|beri ölçüyoruz\.|ürün listelerinden gün içinde|simgelerden otomatik|Yüz algılama yükleniyor|Bildirimden sonra fiyatlar değişti|Son indirilen ürünler gösteriliyor|açıkça yazdığı kampanyaları|Bu liste yalnızca bu cihazda durur|Açarsan telefonuna|aynı anahtardan|ürün" : "Mağazalarımızın ürünleri|birbirine uyan parçaları seçiyorum|yani bütün cihazlarından|İndirimleri cebinde takip/.test(x));
    bak("bilgilendirmeler kısa: iç işleyişi anlatan yazılar geri gelmez", !uzun.length, uzun.map(x => x.trim().slice(0, 120)).join(" · "));
    const c = await ac("/izinler"), cb = c.d.getElementById("consent"), oz = c.d.querySelector('[data-izin="olcum"]');
    bak("çerez sorusu ve izni sade: çerez kullanıldığı yazar, Google Analytics yazmaz", !!cb && /çerez kullanabilir miyiz/.test(cb.textContent) && cb.querySelectorAll("button").length === 2 && !!oz && /^Çerezler/.test(oz.textContent) && !/Google/.test(cb.textContent + oz.textContent), cb ? cb.textContent : "soru yok"); c.w.close();
    const i = await ac("/iletisim"); bak("iletişim sayfası açılır, e-posta yazar", /info@dipbu\.app/.test(i.d.body.textContent) && /Satın alma adımları/.test(i.d.body.textContent)); i.w.close();
  });
  // Kullanım ölçümü: izin verilmeden hiçbir Google betiği yüklenmemeli; "Kabul" denince yüklenmeli, "Reddet" denince asla
  bolum(6, async () => { {
    const t = await ac("/");
    const gt = () => t.d.querySelectorAll('script[src*="googletagmanager"]').length;
    const bar = t.d.getElementById("consent");
    bak("ölçüm: izin sorusu çıkıyor, izin verilmeden Google betiği yok", !!bar && gt() === 0 && typeof t.w.gtag !== "function");
    const red = bar && bar.querySelector('[data-consent="no"]'); await (async () => { if (red) red.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); })(); await bekle(300);
    bak("ölçüm: Reddet → soru kalkıyor, Google betiği yüklenmiyor", !t.d.getElementById("consent") && gt() === 0 && typeof t.w.gtag !== "function");
    t.w.close();
    const k = await ac("/");
    const kabul = (k.d.getElementById("consent") || { querySelector: () => null }).querySelector('[data-consent="yes"]');
    await (async () => { if (kabul) kabul.dispatchEvent(new k.w.MouseEvent("click", { bubbles: true, cancelable: true })); })(); await bekle(300);
    bak("ölçüm: Kabul → Google betiği doğru kimlikle yükleniyor", k.d.querySelectorAll('script[src*="googletagmanager.com/gtag/js?id=G-"]').length === 1 && typeof k.w.gtag === "function");
    k.w.close();
  } });
  // Uygulama (iPhone/Android) ortamı: ölçüm asla yüklenmez; favori bildirimi yalnızca gerçekten kurulursa "tamam" der
  bolum(16, async () => { {
    const uyg = (sahte, ek) => w => {
      w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: Object.assign({ FirebaseMessaging: sahte }, ek || {}) };
      // Uygulama veriyi fetch ile dipbu.app'ten alır; testte aynı dosyalar diskten verilir
      w.fetch = async u => { const yol = path.join(ROOT, String(u).replace(/^https?:\/\/[^/]+\//, "").split("?")[0]); const var_ = fs.existsSync(yol) && !fs.statSync(yol).isDirectory();
        return { ok: var_, status: var_ ? 200 : 404, text: async () => var_ ? fs.readFileSync(yol, "utf8") : "" }; };
    };
    const tik = (t, el) => el && el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true }));
    const dene = async (tokenOlur) => {
      const cagri = [];
      const sahte = { addListener: () => ({ remove() {} }),
        requestPermissions: async () => { cagri.push("izin"); return { receive: "granted" }; },
        getToken: async () => { cagri.push("adres"); if (!tokenOlur) throw new Error("Firebase is not configured"); return { token: "t" }; },
        subscribeToTopic: async o => { cagri.push("abone:" + o.topic); }, unsubscribeFromTopic: async () => {} };
      const t = await ac("/", uyg(sahte));
      const olcumYok = !t.d.getElementById("consent") && t.d.querySelectorAll('script[src*="googletagmanager"]').length === 0 && typeof t.w.gtag !== "function";
      const acilista = cagri.length;                       // açılışta izin/adres istenmemeli
      tik(t, t.d.querySelector(".pcard [data-like]")); await bekle(300);
      const soru = t.d.querySelector('[data-push-ok="fiyat"]');
      tik(t, soru); await bekle(500);
      const durum = JSON.parse(t.w.localStorage.getItem("ir-push") || "{}"), yazi = (t.d.getElementById("toast") || {}).textContent || "";
      const r = { olcumYok, acilista, soru: !!soru, cagri, durum, yazi, hatalar: t.hatalar };
      t.w.close(); return r;
    };
    await (async () => { {
      const sahte0 = { addListener: () => ({ remove() {} }), requestPermissions: async () => ({ receive: "denied" }), getToken: async () => ({ token: "t" }), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {} };
      const t = await ac("/", uyg(sahte0));
      tik(t, t.d.querySelector(".pcard")); await bekle(800);
      const urunde = () => /[?&]p=/.test(t.w.location.href) && !!t.d.querySelector(".it"), el = t.d.getElementById("app");   // uygulamada adres # ile tutulur
      const once = urunde();
      const dk = (tur, n) => { const e = new t.w.Event(tur, { bubbles: true, cancelable: true }); e.touches = n.map(q => ({ clientX: q[0], clientY: q[1] })); el.dispatchEvent(e); };
      dk("touchstart", [[4, 300]]); dk("touchmove", [[90, 302]]); dk("touchmove", [[280, 304]]); dk("touchend", []); await bekle(700);
      bak("uygulama: yana kaydırmak geri götürmüyor", once && urunde() && !t.d.getElementById("geriarka"), t.w.location.href);
      tik(t, t.d.querySelector(".appbar [data-back]")); await bekle(900);
      bak("uygulama: üstteki geri tuşu listeye döndürüyor", !urunde() && t.kart() >= 20 && t.hatalar.length === 0, t.kart() + " kart " + t.hatalar.join(" · "));
      t.w.close();
    } })();
    await (async () => { {
      // Mağaza bağlantısı: uygulama içi tarayıcıya giden adreste iOS'un "geçersiz" saydığı karakter kalmamalı (yoksa adres çift kodlanıp 404'te kalıyor)
      const sahte0 = { addListener: () => ({ remove() {} }), requestPermissions: async () => ({ receive: "denied" }), getToken: async () => ({ token: "t" }), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {} };
      const acilan = [];
      const t = await ac("/", uyg(sahte0, { Browser: { open: async o => { acilan.push(o.url); } } }));
      tik(t, t.d.querySelector(".pcard")); await bekle(800);
      // Ürün sayfasında mağaza bağlantısı yok; mağazaya sepetteki satırdan gidilir
      const s0 = await ac("/", uyg(sahte0, { Browser: { open: async o => { acilan.push(o.url); } } }));
      tik(s0, s0.d.querySelector(".pcard")); await bekle(800);
      tik(s0, s0.d.querySelector("[data-item-sz]")); await bekle(300); tik(s0, s0.d.querySelector("[data-item-add]")); await bekle(300);
      s0.w.location.hash = "#/sepet"; await bekle(900);
      const bag = s0.d.querySelector('.crow a.cgor[data-out][data-ck="urun"]');
      const asil = bag ? bag.href : "";
      tik(s0, bag); await bekle(200); s0.w.close();
      const u = acilan[0] || "";
      bak("uygulama: mağaza bağlantısı iOS için geçerli adresle açılıyor (çift kodlama yok)",
        !!u && !/[{}|\[\]\s"<>\\^`]/.test(u) && !/%25[0-9A-Fa-f]{2}/.test(u) && decodeURIComponent(u) === decodeURIComponent(asil) && /^https:\/\//.test(u), u.slice(0, 160));
      // Galeri: iki parmakla yakınlaştırıp parmakları ayrı ayrı kaldırınca sonraki fotoğrafa geçmemeli
      const gal = t.d.getElementById("it-gal");
      await (async () => { if (gal && gal.children.length > 1) {
        Object.defineProperty(gal, "clientWidth", { get: () => 300 }); Object.defineProperty(gal, "scrollWidth", { get: () => 300 * gal.children.length });
        const dk = (tur, n) => { const e = new t.w.Event(tur, { bubbles: true, cancelable: true }); e.touches = n.map(q => ({ clientX: q[0], clientY: q[1] })); gal.dispatchEvent(e); };
        dk("touchstart", [[100, 300]]); dk("touchmove", [[90, 300]]);                       // ilk parmak hafif yana kaydı
        dk("touchstart", [[90, 300], [200, 380]]); dk("touchmove", [[60, 280], [240, 400]]);   // ikinci parmak: yakınlaştırma
        dk("touchend", [[40, 300]]);                                                        // bir parmak kalktı, diğeri ekranda
        dk("touchmove", [[30, 300]]); dk("touchmove", [[20, 300]]); dk("touchend", []);
        await bekle(500);
        const yakin = gal.scrollLeft;
        dk("touchstart", [[200, 300]]); dk("touchmove", [[150, 300]]); dk("touchmove", [[120, 300]]); dk("touchend", []);   // gerçek sürükleme hâlâ çalışmalı
        await bekle(500);
        bak("uygulama galerisi: yakınlaştırma sonrası fotoğraf değişmiyor, tek parmakla sürükleme hâlâ geçiriyor", yakin === 0 && gal.scrollLeft === 300 && t.hatalar.length === 0, yakin + " → " + gal.scrollLeft + " " + t.hatalar.join(" · "));
      } else bak("uygulama galerisi: denenecek çok fotoğraflı ürün", false, "ilk kart tek fotoğraflı"); })();
      t.w.close();
    } })();
    const iyi = await dene(true), kotu = await dene(false);
    bak("uygulama: ölçüm sorusu ve Google betiği hiç yok", iyi.olcumYok && iyi.hatalar.length === 0, iyi.hatalar.join(" · "));
    bak("uygulama bildirimi: açılışta izin/adres istenmiyor, ilk favoride soruluyor", iyi.acilista === 0 && iyi.soru);
    bak("uygulama bildirimi: izin → adres → ürünün konusuna abonelik, sonra “Tamam”",
      iyi.cagri[0] === "izin" && iyi.cagri[1] === "adres" && /^abone:u_[a-z0-9]+$/.test(iyi.cagri[2] || "") && iyi.durum.ok === 1 && iyi.durum.t.length === 1 && /Tamam/.test(iyi.yazi), iyi.cagri.join(",") + " · " + iyi.yazi);
    bak("uygulama bildirimi: adres alınamazsa “Tamam” denmiyor, abonelik yok, sonra yeniden sorulur",
      !kotu.cagri.some(c => c.startsWith("abone")) && !kotu.durum.ok && !kotu.durum.sor && /açılamadı/.test(kotu.yazi), kotu.cagri.join(",") + " · " + kotu.yazi);
  } });
  // Dokunma ve fare davranışları: çek-yenile yön kilidi, tek fotoğrafta yakınlaştırma, fareyle büyütme penceresi, geri hareketi yok
  bolum(9, async () => { {
    const pidOf = u => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < u.length; i++) { const c = u.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
      a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
    const dokun = (t, el, tur, noktalar) => { const e = new t.w.Event(tur, { bubbles: true, cancelable: true }); e.touches = noktalar.map(n => ({ clientX: n[0], clientY: n[1] })); el.dispatchEvent(e); };
    const kutuVer = (el, x, y, w, h) => { el.getBoundingClientRect = () => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, x, y }); };
    const yazi = t => (t.d.getElementById("toast") || {}).textContent || "";
    // a) çek-yenile
    await (async () => { {
      const t = await ac("/"), hedef = t.d.querySelector("#pres") || t.d.body;
      dokun(t, hedef, "touchstart", [[100, 200]]); dokun(t, hedef, "touchmove", [[160, 215]]); dokun(t, hedef, "touchmove", [[300, 345]]); dokun(t, hedef, "touchend", []);
      await bekle(200);
      bak("çek-yenile: yana kaydırırken parmak aşağı kaysa da liste yenilenmiyor", !/yenilendi/.test(yazi(t)), yazi(t));
      const serit = t.d.createElement("div"); serit.style.overflowX = "auto"; Object.defineProperty(serit, "scrollWidth", { get: () => 900 }); Object.defineProperty(serit, "clientWidth", { get: () => 300 });
      hedef.appendChild(serit);
      dokun(t, serit, "touchstart", [[100, 200]]); dokun(t, serit, "touchmove", [[101, 230]]); dokun(t, serit, "touchmove", [[102, 360]]); dokun(t, serit, "touchend", []);
      await bekle(200);
      bak("çek-yenile: yana kayan şeritte başlayan dokunuş yenilemiyor", !/yenilendi/.test(yazi(t)), yazi(t));
      serit.remove();
      dokun(t, hedef, "touchstart", [[100, 200]]); dokun(t, hedef, "touchmove", [[102, 230]]); dokun(t, hedef, "touchmove", [[104, 360]]); dokun(t, hedef, "touchend", []);
      await bekle(600);
      bak("çek-yenile: düz aşağı çekince liste yenileniyor", /yenilendi/.test(yazi(t)) && t.kart() >= 20 && t.hatalar.length === 0, yazi(t) + " " + t.hatalar.join(" · "));
      t.w.close();
    } })();
    // b) ürün fotoğrafı: bir çok fotoğraflı, bir tek fotoğraflı ürün
    const P = {}; await (async () => { { const sahte = { PDETAIL: P }; await (async () => { for (const f of fs.readdirSync(path.join(ROOT, "data/detay"))) new Function("window", fs.readFileSync(path.join(ROOT, "data/detay", f), "utf8"))(sahte); })(); } })();
    const urunler = (() => { const w0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(w0); return w0.DEALS || []; })();
    const fotoSay = x => { const it = P[x.s] && P[x.s].items[x.u]; return it && it.im ? it.im.length : 0; };
    const cok = urunler.find(x => fotoSay(x) >= 3), tek = urunler.find(x => !fotoSay(x) && x.img);
    const fareli = w => { w.matchMedia = q => ({ matches: /hover/.test(q), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }); };
    const fare = (t, el, x, y) => el.dispatchEvent(new t.w.MouseEvent("mousemove", { bubbles: true, clientX: x, clientY: y }));
    const yerler = [];
    await (async () => { for (const [ad, x, sec, kapSec] of [["çok fotoğraflı", cok, "#it-gal img", "#it-gal"], ["tek fotoğraflı", tek, ".it-img img", ".it-img"]]) {
      if (!x) { bak("ürün fotoğrafı (" + ad + "): denenecek ürün var", false); continue; }
      const t = await ac("/dipbu?p=" + pidOf(x.u), fareli);
      const im = t.d.querySelector(sec), kap = t.d.querySelector(kapSec);
      if (!im || !kap) { bak("ürün fotoğrafı (" + ad + "): sayfada fotoğraf var", false, x.u); t.w.close(); continue; }
      kutuVer(kap, 100, 100, 400, 500); kutuVer(im, 100, 100, 400, 500);
      let dogal = [0, 0]; Object.defineProperty(im, "naturalWidth", { configurable: true, get: () => dogal[0] }); Object.defineProperty(im, "naturalHeight", { configurable: true, get: () => dogal[1] });
      const pen = () => t.d.querySelector(".zoomp");
      fare(t, im, 300, 300); const yuklenmeden = !!pen();
      dogal = [1000, 1000];                       // kare fotoğraf: üstte ve altta 50 piksel boşluk kalır
      fare(t, im, 300, 300); const acildi = !!pen(), yer = pen() ? pen().style.left + "," + pen().style.top : "";
      fare(t, im, 300, 120); const boslukta = !!pen();
      fare(t, im, 300, 320); const yeniden = !!pen();
      t.w.dispatchEvent(new t.w.Event("scroll")); const kaydirinca = !!pen();
      fare(t, im, 310, 330); const kaydirmaSonrasi = !!pen();
      fare(t, t.d.body, 900, 700); const disarida = !!pen();
      yerler.push(yer);
      bak("fareyle büyütme (" + ad + "): fotoğraf yüklenince açılıyor, boşlukta kapanıp geri dönünce yeniden açılıyor",
        !yuklenmeden && acildi && !boslukta && yeniden && !kaydirinca && kaydirmaSonrasi && !disarida && t.hatalar.length === 0,
        [yuklenmeden, acildi, boslukta, yeniden, kaydirinca, kaydirmaSonrasi, disarida].map(Number).join("") + " " + yer + " " + t.hatalar.join(" · "));
      // iki parmakla yakınlaştırma
      dokun(t, im, "touchstart", [[250, 300], [350, 400]]); const klon = !!t.d.querySelector(".zoom-klon");
      dokun(t, im, "touchend", []); await bekle(400);
      bak("iki parmakla yakınlaştırma (" + ad + "): fotoğraf tam ekrana kalkıyor, bırakınca kapanıyor", klon && !t.d.querySelector(".zoom-klon") && t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    bak("fareyle büyütme: pencere her üründe aynı yerde (çerçevenin sağında)", yerler.length === 2 && yerler[0] === "520px,100px" && yerler[1] === yerler[0], yerler.join(" | "));
  } });
  // Çizim hatası olursa ekran boş kalmamalı: fiyat yazımı bilerek bozulur, kurtarma ekranı beklenir
  bolum(4, async () => { {
    const t = await ac("/");
    Object.defineProperty(t.w.Intl.NumberFormat.prototype, "format", { configurable: true, get() { return () => { throw new Error("deneme hatası"); }; } });
    const sekme = t.d.querySelector('#tabbar [data-tab="kategoriler"]'); sekme.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(300);
    t.w.history.back(); await bekle(600);
    bak("çizim hatasında kurtarma ekranı çıkıyor", !!t.d.querySelector(".hata-ekrani") && /Yeniden dene/.test(t.d.getElementById("app").textContent));
    t.w.close();
  } });
  if (!katVar) console.log("NOT: katalog klasörü yok (" + KAT + "), katalog testleri atlandı");
  else {
    // Aynı modelin renkleri: listede tek kart (sayı model başına), ürün sayfasında renk seçimi, seçince o rengin sayfası
    bolum(14, async () => { {
      const w0 = {}; new Function("window", fs.readFileSync(path.join(KAT, "index.js"), "utf8"))(w0);
      const T0 = w0.KATINDEX.t || {}, RN0 = w0.KATINDEX.rn || {}, s0 = Object.keys(T0).find(x => RN0[x] && fs.existsSync(path.join(KAT, "renk-" + x + "-0.js")));
      await (async () => { if (!s0) console.log("NOT: katalogda renk birleştirmesi yok, renk testleri atlandı");
      else {
        new Function("window", fs.readFileSync(path.join(KAT, "renk-" + s0 + "-0.js"), "utf8"))(w0);
        const R = w0.KATRENK[s0 + "|0"], [md, l] = Object.entries(R.m).find(e => e[1].length >= 2 && T0[s0][e[1][0][10]] != null), p0 = l[0][10];
        const r = await ac("/marka/" + s0 + "?u=" + p0 + "&n=5000");
        const sayi = r.adet();
        const adr = l.map(a => R.ub + a[3]), kartlar = [...r.d.querySelectorAll(".pcard")].filter(k => adr.includes(k.dataset.pu));
        bak("renk birleştirme: mağaza kategorisinde sayı model başına, modelin tek kartı var", sayi === T0[s0][p0] && kartlar.length === 1, sayi + " / " + T0[s0][p0] + " · " + kartlar.length + " kart");
        await (async () => { if (kartlar.length === 1) {
          kartlar[0].dispatchEvent(new r.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(2500);
          const rn = [...r.d.querySelectorAll(".it-rn .rn")], on = r.d.querySelector(".it-rn .rn.on");
          bak("renk seçimi: ürün sayfasında modelin bütün renkleri, açık olan işaretli", rn.length === l.length && !!on, rn.length + " renk");
          { const ac0 = l.find(e => R.ub + e[3] === kartlar[0].dataset.pu) || [], beklenen = (ac0[11] || []).length + 1, gal = r.d.querySelectorAll("#it-gal img").length;
            if (beklenen > 1) bak("renk seçimi: katalog ürününde o rengin bütün fotoğrafları", gal >= Math.min(beklenen, 2), gal + " / " + beklenen); }
          if (l[0].length > 11) bak("renk sayısı kartta yazıyor", ((kartlar[0].querySelector(".prs") || {}).textContent || "") === l.length + " renk", (kartlar[0].querySelector(".prs") || {}).textContent);
          const diger = rn.find(x => !x.classList.contains("on"));
          if (diger) {
            const hedef = diger.getAttribute("data-rn"), gecmis = r.w.history.length;
            diger.dispatchEvent(new r.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(2500);
            bak("renk seçimi: renk değişimi geçmişe eklenmiyor (geri tuşu önceki sayfaya döner)", r.w.history.length === gecmis, gecmis + " -> " + r.w.history.length);
            const on2 = r.d.querySelector(".it-rn .rn.on");
            bak("renk seçimi: başka renge dokununca o rengin sayfası açılıyor", !!on2 && on2.getAttribute("data-rn") === hedef && !!r.d.querySelector(".it-name") && r.hatalar.filter(h => !/data\/detay\//.test(h)).length === 0, (on2 && on2.getAttribute("data-rn")) + " / " + hedef + " " + r.hatalar.join(" · "));   // detay dosyası olmayan mağazada (dip ürünü yok) o dosyanın inmemesi beklenir
          }
        } })();
        r.w.close();
        // İndirimsiz katalog ürünü: üstü çizili fiyat, "0 TL ucuz", "%0" yazılmaz
        await (async () => { { const wk = {}; new Function("window", fs.readFileSync(path.join(KAT, s0 + "-" + p0 + ".js"), "utf8"))(wk);
          // Listede görünen ilk indirimsiz ürün (feed'de kategorisi yanlış olan ürün listede gösterilmez; o yüzden ilk satır değil, görünen satır)
          // Dip listesindeki (data/products.js) ürün indirimli gösterilir: o adresler hariç
          const wd = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(wd); const dipU = new Set((wd.DEALS || []).map(x => x.u));
          const D0 = wk.KATALOG[s0 + "|" + p0], inds = new Set(D0.r.filter(a => !a[2] && !dipU.has(D0.ub + a[3])).map(a => D0.ub + a[3])), ind = inds.size;
          if (ind) {
            const z = await ac("/marka/" + s0 + "?u=" + p0 + "&n=5000"), k = [...z.d.querySelectorAll(".pcard")].find(c => inds.has(c.dataset.pu));
            if (k) { k.dispatchEvent(new z.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(2500); }
            const fy = z.d.querySelector(".it-price");
            bak("indirimsiz ürün: eski fiyat, '0 TL ucuz' ve %0 yazılmıyor", !!k && !!fy && !fy.querySelector("s") && !z.d.querySelector(".it-save") && !/%0\b/.test(z.d.querySelector(".it").textContent + z.d.querySelector(".it-barp").textContent), fy ? fy.textContent : "kart yok");
            z.w.close();
          }
        } })();
      } })();
    } });
    // 4) Ana sayfa akışı: süzgeçsiz ana sayfa katalog beklemeden açılır, "daha fazla" sırayı bozmaz
    const tik = (t, el) => el && el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true }));
    const sheetBekle = async (t, sec) => { for (let i = 0; i < 40; i++) { await bekle(400); if (t.d.querySelector(sec)) return true; } return false; };
    const n = el => +((el && el.textContent) || "").replace(/\D/g, "");
    bolum(13, async () => { {
      const t = await ac("/");
      bak("ana sayfa: 60 kart, katalog dosyası beklenmiyor", t.kart() === 60 && t.istenen.filter(f => f !== "index.js").length === 0, t.kart() + " kart, " + t.istenen.join(","));
      bak("ana sayfa: Sırala, Filtrele, Beden, Marka, Kategori, Fiyat çubukta", ["Sırala", "Filtrele", "Beden", "Marka", "Kategori", "Fiyat"].every(a => [...t.d.querySelectorAll(".lbar .lb")].some(b => b.textContent.includes(a))), [...t.d.querySelectorAll(".lbar .lb")].map(b => b.textContent.trim()).join(" · "));
      bak("ana sayfa: kategori kısa yolları kategori sayfasına gidiyor (sayfanın cinsiyetiyle)", t.d.querySelectorAll(".kbub a.kb").length >= 5 && [...t.d.querySelectorAll(".kbub a.kb")].slice(1).every(a => /\/urun\/[a-z]+\?k=(all|kadin|erkek|cocuk)$/.test(a.getAttribute("href"))));   // v167: cinsiyet adreste
      const once = [...t.d.querySelectorAll(".pcard")].map(a => a.getAttribute("href"));
      tik(t, t.d.querySelector("[data-more]")); await t.durul();
      const sonra = [...t.d.querySelectorAll(".pcard")].map(a => a.getAttribute("href"));
      bak("ana sayfa: daha fazla göster 120 kart, sıra bozulmuyor", sonra.length === 120 && once.every((h, i) => h === sonra[i]), sonra.length + " kart");
      // Dipbu onaylı ve Son 24 saat: çipte yazan sayı, dokununca çıkan listeyle aynı
      await (async () => { for (const [ad, sec] of [["Dipbu onaylı", '.lbar a.lb.tg[href*="d=1"]'], ["Son 24 saat", '.lbar a.lb.tg[href*="z=g"]']]) {
        const c = t.d.querySelector(sec);
        if (!c) { bak(ad + " çipi var", ad === "Son 24 saat", "çip yok"); continue; }
        const yazan = n(c.querySelector(".n")), u = await ac(c.getAttribute("href").replace(/^#/, ""));
        bak(ad + ": çipte yazan sayı listeyle aynı, kartlar dolu", u.adet() === yazan && yazan > 0 && u.kart() === Math.min(60, yazan) && !u.hatalar.length, yazan + " / " + u.adet());
        u.w.close();
      } })();
      bak("ana sayfa: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } });
    // 5) Süzgeçler bütün katalogda: sayılar seçenekte yazanla aynı, yalnızca gereken dosyalar iner
    if (fs.existsSync(path.join(KAT, "suzgec.js"))) {
      bolum(54, async () => {   // sıralı: sonraki iki deneme buradaki sayıları (a2, toplamSayi) kullanır
      const s = await ac("/?f=500");
      bak("süzgeç (500 TL altı): dizin kullanılıyor", s.istenen.includes("suzgec.js") && s.istenen.length <= 70, s.istenen.length + " dosya");
      bak("süzgeç: 60 kart, bekleyen boş kart yok", s.kart() === 60 && s.d.querySelectorAll("#pres .isk-k").length === 0, s.kart() + " kart");
      const fiyatlar = [...s.d.querySelectorAll(".pcard")].map(a => { const el = a.querySelector(".pbk b") || a.querySelector(".p-price b"), m = el && el.textContent.match(/^([\d.]+)(?:,(\d+))? TL$/); return m ? +(m[1].replace(/\./g, "") + "." + (m[2] || "0")) : NaN; });
      bak("süzgeç: gösterilen her ürün 500 TL ya da altında", fiyatlar.length === 60 && fiyatlar.every(f => f <= 500), "en yüksek " + Math.max.apply(null, fiyatlar));
      const a2 = s.adet(); await bekle(2000);
      bak("süzgeç: sayı sabit, uygulanan süzgeç üstte kaldırılabilir", s.adet() === a2 && a2 > 0 && !!s.d.querySelector(".lact a.lc"), a2 + " ürün");
      bak("süzgeç: JS hatası yok", s.hatalar.length === 0, s.hatalar.join(" · "));
      s.w.close();
      // Fiyat seçenek sayfası: "500 TL ve altı" sayısı listedekiyle aynı; Filtrele düğmesi bütün katalog sayısını yazar
      let toplamSayi = 0;
      await (async () => { {
        const f = await ac("/");
        tik(f, f.d.querySelector('.lbar [data-fopen="f"]'));
        await sheetBekle(f, '#fs-body [data-f="fp"]');
        const n500 = n(f.d.querySelector('#fs-body [data-f="fp"][data-v="0-500"] .n'));
        bak("Fiyat sayfası: \"500 TL ve altı\" sayısı listedekiyle aynı", n500 === a2, n500 + " / " + a2);
        toplamSayi = n(f.d.getElementById("fs-apply"));
        const tum = await ac("/?s=ucuz");
        bak("Filtrele düğmesi: bütün katalog sayısı (sıralı listeyle aynı)", toplamSayi > 1000 && tum.adet() === toplamSayi, toplamSayi + " / " + tum.adet());
        const ucuz = [...tum.d.querySelectorAll(".pcard")].map(a => { const el = a.querySelector(".pbk b") || a.querySelector(".p-price b"), m = el && el.textContent.match(/^([\d.]+)(?:,(\d+))? TL$/); return m ? +(m[1].replace(/\./g, "") + "." + (m[2] || "0")) : NaN; });
        bak("Sırala → En düşük fiyat: fiyatlar artan", ucuz.length === 60 && ucuz.every((x, i) => !i || x >= ucuz[i - 1]), ucuz.slice(0, 5).join(", "));
        tum.w.close();
        // Renk sayfası: seçenek sayısı o rengin listesiyle aynı; iki renk birlikte birleşimdir
        await (async () => { { const sh = f.d.getElementById("sheet"); if (sh) sh.remove(); } })();
        tik(f, f.d.querySelector('.lbar [data-fopen="r"]'));
        await sheetBekle(f, '#fs-body [data-f="r"]');
        const renkler = [...f.d.querySelectorAll('#fs-body [data-f="r"]')].map(x => [x.getAttribute("data-v"), n(x.querySelector(".n"))]);
        bak("Renk sayfası: renk seçenekleri var", renkler.length >= 8, renkler.length + " renk");
        bak("süzgeç sayfaları: JS hatası yok", f.hatalar.length === 0, f.hatalar.join(" · "));
        f.w.close();
        await (async () => { if (renkler.length >= 2) {
          const [r1, n1] = renkler[0], [r2, n2] = renkler[1];
          const a = await ac("/?r=" + r1), b = await ac("/?r=" + r1 + "~" + r2);
          bak("renk süzgeci: listedeki sayı seçenekte yazanla aynı", a.adet() === n1 && a.kart() === 60 && a.d.querySelectorAll("#pres .isk-k").length === 0 && a.hatalar.length === 0, r1 + ": " + a.adet() + " / " + n1);
          bak("renk süzgeci: iki renk birlikte, tek tek sayılardan az değil toplamdan çok değil", b.adet() >= Math.max(n1, n2) && b.adet() <= n1 + n2, r1 + "+" + r2 + ": " + b.adet());
          a.w.close(); b.w.close();
        } })();
      } })();
      // Kategori sayfası: Kategori seçeneklerinde yazan sayı hem ana listede hem kategori sayfasında aynı
      await (async () => { {
        const k = await ac("/");
        tik(k, k.d.querySelector('.lbar [data-fopen="u"]'));
        await sheetBekle(k, '#fs-body [data-f="u"]');
        const kat = [...k.d.querySelectorAll('#fs-body [data-f="u"]')].map(x => [x.getAttribute("data-v"), n(x.querySelector(".n"))]);
        const top = kat.reduce((x, y) => x + y[1], 0);
        bak("Kategori sayfası: sayıların toplamı bütün katalog sayısına eşit", kat.length > 10 && top === toplamSayi, kat.length + " kategori, " + top + " / " + toplamSayi);
        k.w.close();
        const tutmayan = [];
        await (async () => { for (const [kk, yazan] of kat.slice(0, 5).concat(kat.slice(-2))) {
          const a = await ac("/?u=" + kk), b = await ac("/urun/" + kk);
          if (a.adet() !== yazan || b.adet() !== yazan || a.kart() !== Math.min(60, yazan) || a.hatalar.length || b.hatalar.length) tutmayan.push(kk + ": " + yazan + " → liste " + a.adet() + ", sayfa " + b.adet());
          a.w.close(); b.w.close();
        } })();
        bak("kategori sayıları: seçenek = ana liste = kategori sayfası", !tutmayan.length, tutmayan.join(" · "));
      } })();
      });
      // Beden, çocuk yaşı ve çocuk araması (22 Aralık 2026 denetimi)
      bolum(30, async () => { {
        const Z = {}; new Function("window", fs.readFileSync(path.join(KAT, "suzgec.js"), "utf8"))(Z);
        const ham = new Set(); Object.values(Z.KATSUZ.m).forEach(o => o.r.forEach(r => String(r[3] || "").split("|").forEach(v => ham.add(v))));
        const iki = [["g:XXL", "g:2XL"], ["c:7-8 Yaş", "c:7/8 Yaş"]].filter(x => ham.has(x[1].slice(2)));
        for (const [bir, obur] of iki) { const a = await ac("/?b=" + encodeURIComponent(bir)), b = await ac("/?b=" + encodeURIComponent(obur));
          bak("beden süzgeci: " + bir.slice(2) + " ile " + obur.slice(2) + " aynı liste", a.adet() > 0 && a.adet() === b.adet(), a.adet() + " / " + b.adet()); a.w.close(); b.w.close(); }
        const f = await ac("/?k=kadin"); tik(f, f.d.querySelector('.lbar [data-fopen="b"]')); await sheetBekle(f, '#fs-body [data-f="b"]');
        const bd = [...f.d.querySelectorAll('#fs-body [data-f="b"]')].map(x => x.getAttribute("data-v"));
        bak("beden sayfası: aynı bedenin ikinci yazımı düğme olmaz", bd.length > 5 && !bd.some(v => /:(2XL|2XS|XXXL)$|REG$|\dX\d/.test(v)), bd.length + " düğme"); f.w.close();
        const y = await ac("/?k=cocuk&y=3-6");
        bak("çocuk yaşı: 3-6 yaş bütün katalogda aranır", y.adet() > 500 && y.kart() === 60, y.adet() + " ürün"); y.w.close();
        const kiz = await ac("/ara?q=" + encodeURIComponent("kız çocuk mont")), erk = await ac("/ara?q=" + encodeURIComponent("erkek çocuk mont"));
        const adlar = t => [...t.d.querySelectorAll(".pcard")].map(x => x.textContent.toLocaleLowerCase("tr-TR"));
        bak("arama: kız çocuk montunda erkek çocuk ürünü yok", adlar(kiz).length > 0 && !adlar(kiz).some(x => /erkek (çocuk|bebek)/.test(x)), kiz.adet() + " ürün");
        bak("arama: erkek çocuk montunda kız çocuk ürünü yok", adlar(erk).length > 0 && !adlar(erk).some(x => /kız (çocuk|bebek)/.test(x)), erk.adet() + " ürün");
        bak("beden, yaş, çocuk araması: JS hatası yok", !kiz.hatalar.concat(erk.hatalar).length, kiz.hatalar.concat(erk.hatalar).join(" · "));
        kiz.w.close(); erk.w.close();
      } });
      // Alt türler (Saat, Kolye, Küpe…): sayılar tutarlı, dokununca çıkan liste yalnızca o türden
      bolum(6, async () => { {
        const t = await ac("/urun/taki");
        const cipler = [...t.d.querySelectorAll(".falt a.ac")].filter(x => x.querySelector(".n"));
        const top = cipler.reduce((x, y) => x + n(y.querySelector(".n")), 0);
        bak("alt türler: takıda türler var, toplamları kategoriyi aşmıyor", cipler.length >= 3 && top > 0 && top <= t.adet(), cipler.length + " tür, " + top + " / " + t.adet());
        const kupe = cipler.find(x => /Küpe/.test(x.textContent));
        await (async () => { if (kupe) {
          const yazan = n(kupe.querySelector(".n"));
          tik(t, kupe); await t.durul();
          const adlar = [...t.d.querySelectorAll(".pcard")].map(x => x.textContent.toLocaleLowerCase("tr-TR"));
          bak("alt tür Küpe: sayı türde yazanla aynı", t.adet() === yazan, yazan + " / " + t.adet());
          bak("alt tür Küpe: gösterilen her ürünün adında küpe geçiyor", adlar.length === Math.min(60, yazan) && adlar.every(x => /küpe/.test(x)), adlar.length + " kart");
        } else bak("alt tür Küpe var", false); })();
        bak("alt türler: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
        t.w.close();
      } });
      /* Alt tür çipleri bütün kategorilerde (v166, tools/alt-tur.js): beklenen liste süzgeç dizininden (KATSUZ.t) okunur.
         Her kategori sayfasında çip sayısı listeyle aynı (en çok 8 + Hepsi), her çip en az 20 ürün; listesi olmayan kategoride çip
         satırı yok. Çantada çipe dokununca sayı tutuyor, her kartın adında tür kelime sınırıyla geçiyor, seçim adreste; cinsiyetle
         birlikte paylaşılan adres aynı görünümü açıyor; ürünü kalmayan ya da bilinmeyen tür seçimi bırakılıyor. */
      bolum(81, async () => { {
        const Z = {}; new Function("window", fs.readFileSync(path.join(KAT, "suzgec.js"), "utf8"))(Z);
        const T = (Z.KATSUZ && Z.KATSUZ.t) || {}, AT = require("./alt-tur.js");
        const katlar = JSON.parse(JSON.stringify(Object.keys(AT.ALT)));
        bak("alt türler: dizinde en az 15 kategoride tür listesi var", Object.keys(T).length >= 15, Object.keys(T).join(", "));
        bak("alt türler: hiçbir kategoride 8'den çok tür yok", Object.values(T).every(l => l.length >= 2 && l.length <= 8), Object.keys(T).map(k => k + ":" + T[k].length).join(" "));
        const bozuk = [];
        await (async () => { for (const kat of katlar) {
          const a = await ac("/urun/" + kat + "?k=all");
          const cip = [...a.d.querySelectorAll(".falt a.ac")], say = cip.filter(x => x.querySelector(".n"));
          const bek = T[kat] || [];
          if (!bek.length) { if (a.d.querySelector(".falt")) bozuk.push(kat + ": tür listesi yok ama çip satırı var"); }
          else {
            if (say.length !== bek.length) bozuk.push(kat + ": " + say.length + " çip, beklenen " + bek.length);
            if (!cip.length || !/Hepsi/.test(cip[0].textContent) || !cip[0].classList.contains("on")) bozuk.push(kat + ": ilk çip seçili Hepsi değil");
            const az = say.filter(x => n(x.querySelector(".n")) < AT.ALT_EN_AZ); if (az.length) bozuk.push(kat + ": 20'den az çip " + az.map(x => x.textContent.trim()).join(", "));
            const top = say.reduce((x, y) => x + n(y.querySelector(".n")), 0); if (top > a.adet()) bozuk.push(kat + ": çip toplamı " + top + " > " + a.adet());
          }
          if (a.hatalar.length) bozuk.push(kat + ": " + a.hatalar.join(" · "));
          a.w.close();
        } })();
        bak("alt türler: her kategoride çipler dizinle aynı, Hepsi seçili, her çip ≥ 20 ürün, listesiz kategoride çip yok", !bozuk.length, bozuk.slice(0, 6).join(" · ") || katlar.length + " kategori");
        // Çanta: Sırt çantası çipi (alt-tur.js deseniyle kart adları denetlenir)
        const t = await ac("/urun/canta?k=all");
        const sirt = [...t.d.querySelectorAll(".falt a.ac")].find(x => /Sırt çantası/.test(x.textContent));
        bak("çanta: Sırt çantası çipi var", !!sirt);
        await (async () => { if (sirt) {
          const yazan = n(sirt.querySelector(".n")), href = sirt.getAttribute("href");
          bak("çanta: çip bağlantısı seçimi adrese yazıyor", /[?&]t=sirt\b/.test(href || ""), href);
          tik(t, sirt); await t.durul();
          const re = AT.ALT.canta.l.find(e => e[0] === "sirt")[2];
          const kart = [...t.d.querySelectorAll(".pcard .pn")].map(x => AT.duz(x.textContent));
          bak("çanta Sırt çantası: liste sayısı çiptekiyle aynı", t.adet() === yazan, yazan + " / " + t.adet());
          bak("çanta Sırt çantası: her kartın adında tür kelime sınırıyla geçiyor", kart.length === Math.min(60, yazan) && kart.every(x => re.test(x)), kart.length + " kart");
          bak("çanta Sırt çantası: adres ?t=sirt, çip seçili", /[?&]t=sirt\b/.test(t.w.location.search) && !!t.d.querySelector('.falt a.ac.on[aria-current="true"]'), t.w.location.href);
          // Cinsiyet sekmesi seçimi korur; o adres (paylaşılan bağlantı) açılınca aynı görünüm ve sayı
          const erkekLink = [...t.d.querySelectorAll("a[href]")].map(x => x.getAttribute("href")).find(h => /[?&]k=erkek\b/.test(h) && /[?&]t=sirt\b/.test(h));
          bak("çanta Sırt çantası: Erkek sekmesi seçimi koruyor", !!erkekLink, erkekLink || "yok");
          const kodlar = Z.KATSUZ.t.canta.map(e => e[0]), ti = kodlar.indexOf("sirt") + 1;
          const beklenenErkek = Object.values(Z.KATSUZ.m).reduce((s, o) => { let bas = 0; o.p.forEach(e => { if (e[0] === "canta") for (let i = bas; i < bas + e[2]; i++) { const r = o.r[i]; if (r[6] === ti && (!r[2] || String(r[2]).includes("e"))) s++; } bas += e[2]; }); return s; }, 0);
          const p = await ac("/urun/canta?k=erkek&t=sirt");
          const cipE = p.d.querySelector('.falt a.ac.on[aria-current="true"]');
          bak("paylaşılan adres /urun/canta?k=erkek&t=sirt: çip seçili, sayı çiple aynı", !!cipE && /Sırt/.test(cipE.textContent) && n(cipE.querySelector(".n")) === p.adet() && p.adet() > 0, (cipE ? cipE.textContent.trim() : "çip yok") + " / " + p.adet() + " (dizinde erkek+sırt ≈ " + beklenenErkek + ")");
          p.w.close();
        } })();
        t.w.close();
        // Bilinmeyen tür ve ürünü kalmayan tür: seçim bırakılır, adres düzelir, Hepsi seçili
        const u = await ac("/urun/canta?k=all&t=uydurma");
        bak("bilinmeyen tür (?t=uydurma): seçim bırakıldı, Hepsi seçili, adreste t yok", !/[?&]t=/.test(u.w.location.search) && !!u.d.querySelector(".falt a.ac.on") && /Hepsi/.test(u.d.querySelector(".falt a.ac.on").textContent) && u.adet() > 0, u.w.location.href + " · " + u.adet());
        u.w.close();
        // Dizinden ürünü 0 olan bir (kategori, tür, cinsiyet) üçlüsü bulunur
        let bos = null;
        for (const kat of Object.keys(T).filter(k => !/^ev/.test(k))) { for (const [g, harf] of [["erkek", "e"], ["kadin", "k"], ["cocuk", "c"]]) {
          const sy = T[kat].map(() => 0); let topK = 0;
          Object.values(Z.KATSUZ.m).forEach(o => { let bas = 0; o.p.forEach(e => { if (e[0] === kat) for (let i = bas; i < bas + e[2]; i++) { const r = o.r[i]; if (!r[2] || String(r[2]).includes(harf)) { topK++; if (r[6]) sy[r[6] - 1]++; } } bas += e[2]; }); });
          const j = sy.findIndex(v => v === 0); if (j >= 0 && topK > 0) { bos = [kat, T[kat][j][0], g]; break; } } if (bos) break; }
        await (async () => { if (bos) {
          const z = await ac("/urun/" + bos[0] + "?k=" + bos[2] + "&t=" + bos[1]);
          const gizli = ![...z.d.querySelectorAll(".falt a.ac")].some(x => x.getAttribute("href").includes("t=" + bos[1]) && x.querySelector(".n") && n(x.querySelector(".n")) === 0);
          bak("ürünü kalmayan tür (" + bos.join("/") + "): çip gizli, seçim bırakıldı, liste boş değil", gizli && !/[?&]t=/.test(z.w.location.search) && z.adet() > 0, z.w.location.href + " · " + z.adet());
          bak("ürünü kalmayan tür: JS hatası yok", z.hatalar.length === 0, z.hatalar.join(" · "));
          z.w.close();
        } else bak("ürünü kalmayan tür örneği bulunamadı (atlandı)", true); })();
      } });
      /* Tür + Dipbu onaylı / Son 24 saat (27 Aralık 2026): "Takı > Saat" seçiliyken Dipbu onaylı açılınca bileklik, küpe de görünüyordu; bütün
         kategorilerde aynıydı. Her kategoride her tür denenir: karttaki ad o türden, sayı çiptekiyle aynı, tür seçimi duruyor. */
      bolum(70, async () => { {
        const Z = {}; new Function("window", fs.readFileSync(path.join(KAT, "suzgec.js"), "utf8"))(Z);
        const T = Z.KATSUZ.t, AT = require("./alt-tur.js"), bozuk = []; let denenen = 0, kartli = 0;
        const turde = (kat, kod, ad) => { const i = AT.altBul(kat, ad, new Set(T[kat].map(e => e[0]))); return i > 0 && AT.ALT[kat].l[i - 1][0] === kod; };
        const bakTur = (t, kat, kod, ek) => { denenen++; const c = t.d.querySelector('.falt a.ac.on[aria-current="true"]'), k = [...t.d.querySelectorAll(".pcard .pn")].map(x => x.textContent), ters = k.filter(x => !turde(kat, kod, x)); kartli += k.length;
          if (!c || !c.getAttribute("href") || n(c.querySelector(".n")) !== t.adet()) bozuk.push(kat + "/" + kod + ek + ": çip " + (c ? c.textContent.trim() : "yok") + ", liste " + t.adet());
          if (ters.length) bozuk.push(kat + "/" + kod + ek + ": " + ters.length + " yabancı ürün, ör. " + ters[0]); };
        for (const kat of Object.keys(T)) {
          const t = await ac("/urun/" + kat + "?k=all&d=1&t=" + T[kat][0][0]);
          bakTur(t, kat, T[kat][0][0], " + onaylı (adresten)");
          for (const [kod] of T[kat].slice(1)) { const c = [...t.d.querySelectorAll(".falt a.ac")].find(x => new RegExp("[?&]t=" + kod + "(&|$)").test(x.getAttribute("href"))); if (!c) continue;   // o türde onaylı ürün yok: çip gizli
            tik(t, c); await bekle(60); bakTur(t, kat, kod, " + onaylı"); }
          const g = t.d.querySelector('.lbar a.tg[href*="z=g"]'); if (g) { const kod = (g.getAttribute("href").match(/[?&]t=([a-z0-9-]+)/) || [])[1]; tik(t, g); await bekle(60); if (!kod) bozuk.push(kat + ": Son 24 saat bağlantısı türü taşımıyor"); else bakTur(t, kat, kod, " + son 24 saat"); }
          if (t.hatalar.length) bozuk.push(kat + ": " + t.hatalar.join(" · ")); t.w.close();
        }
        bak("tür + Dipbu onaylı / Son 24 saat: her kategoride her türde yalnız o türün ürünleri, sayı çiple aynı", !bozuk.length && denenen > 60 && kartli > 500, bozuk.slice(0, 6).join(" · ") || denenen + " liste, " + kartli + " kart");
        // Bahadır'ın yolu: Takı > Saat > Dipbu onaylı (dokunarak); Dipbu onaylı kapanınca Saat yine seçili
        const s = await ac("/urun/taki?k=erkek"), cip = [...s.d.querySelectorAll(".falt a.ac")].find(x => /^Saat/.test(x.textContent));
        tik(s, cip); await s.durul(); const hepsi = s.adet(), on = [...s.d.querySelectorAll(".lbar a.tg")].find(x => /Dipbu onaylı/.test(x.textContent)), yazan = on ? n(on.querySelector(".n")) : 0;
        if (on) { tik(s, on); await s.durul(); }
        const adlar = [...s.d.querySelectorAll(".pcard .pn")].map(x => x.textContent);
        bak("Takı > Saat > Dipbu onaylı: yalnız saat, sayı düğmede yazanla aynı", yazan > 0 && s.adet() === yazan && yazan < hepsi && adlar.length > 0 && adlar.every(x => turde("taki", "saat", x)), yazan + " / " + s.adet() + " · " + (adlar.find(x => !turde("taki", "saat", x)) || adlar.length + " kart"));
        const off = [...s.d.querySelectorAll(".lbar a.tg.on")][0]; if (off) { tik(s, off); await s.durul(); }
        bak("Takı > Saat: Dipbu onaylı kapanınca Saat seçili kalır", s.adet() === hepsi && /[?&]t=saat/.test(s.w.location.search) && !s.hatalar.length, s.adet() + " / " + hepsi + s.hatalar.join(" · ")); s.w.close();
        // Filtrele penceresi, dizin dosyaları daha inmemişken açılınca kendiliğinden dolar; yazan sayı listedekiyle aynı
        const f = await ac("/?k=all&d=1&u=taki&r=siyah"); tik(f, f.d.querySelector('.lbar [data-fopen=""]')); for (let i = 0; i < 40 && !/\d/.test((f.d.getElementById("fs-apply") || {}).textContent || ""); i++) await bekle(250);
        bak("Dipbu onaylı listede Filtrele penceresi yüklenmede kalmaz, sayı listeyle aynı", f.adet() > 0 && n(f.d.getElementById("fs-apply")) === f.adet() && !f.hatalar.length, (f.d.getElementById("fs-apply") || {}).textContent + " / " + f.adet()); f.w.close();
        // Dizin hiç inmezse tür uygulanamaz: seçiliymiş gibi durmaz
        ENGEL.add("suzgec.js"); let y; try { y = await ac("/urun/taki?k=erkek&t=saat&d=1"); } finally { ENGEL.delete("suzgec.js"); }
        bak("tür süzgeci dosyası inmezse tür seçimi kalkar, liste açılır", y.adet() > 0 && !/[?&]t=/.test(y.w.location.search) && !/saat/i.test((y.d.querySelector(".lact") || {}).textContent || "") && !y.hatalar.some(h => !/suzgec\.js/.test(h)), y.w.location.search + " " + y.adet() + " " + y.hatalar.join(" · ")); y.w.close();
        // Ürün listesi ile dizin farklı okumadan ve yeniden istenince düzelir
        DEGIS.set("suzgec.js", m => m.replace(/"dk":"[^"]*"/, '"dk":"eski"')); const e = await ac("/urun/taki?k=erkek&t=saat&d=1"); DEGIS.delete("suzgec.js"); const ea = [...e.d.querySelectorAll(".pcard .pn")].map(x => x.textContent);
        bak("dizin eski okumadansa bir kez yeniden istenir, tür yine doğru", ea.length > 0 && ea.every(x => turde("taki", "saat", x)) && e.adet() === yazan, e.adet() + " / " + yazan); e.w.close();
      } });
      /* v167 (1): kategori sayfasında kategori satırı. Cinsiyet sekmelerinin altında, seçili kategori işaretli (aria-current),
         "Sırayla keşfet" yok, büyük başlık yok (ekran okuyucu başlığı var); sıra ana sayfadaki satırla aynı; başka kategoriye
         dokununca sayfa yerinde değişiyor (geçmiş uzunluğu aynı, geri tuşu kategoriye girilen sayfaya); kategori o cinsiyetin
         satırında yoksa sekme Dipbu sayfasını o cinsiyetle açıyor. */
      bolum(38, async () => { {
        const ana = await ac("/?k=kadin");
        const anaSira = [...ana.d.querySelectorAll(".kbub a.kb:not(.kdk)")].map(a => a.getAttribute("href").split("?")[0].replace("/urun/", ""));
        ana.w.close();
        /* Ana sayfa süzülünce ya da arama yapılınca kategori satırı kalır (küçük boy); kategori değişince süzgeç ve arama durur */
        { const g = await ac("/?k=kadin&i=50"), satir = () => g.d.querySelector(".kbub.kbs"), href = a => decodeURIComponent(a.getAttribute("href"));
          bak("süzülmüş ana sayfa: kategori satırı yerinde, bağlantılar süzgeci taşıyor", !!satir() && satir().children.length >= 4 && [...satir().children].every(a => /[?&]i=50/.test(href(a)) && /k=kadin/.test(href(a)) && /[?&]u=/.test(href(a))), satir() ? href(satir().children[0]) : "yok");
          const h = satir() && satir().children[1], hk = h && (href(h).match(/u=([a-z]+)/) || [])[1]; if (h) { tik(g, h); await g.durul(); }
          const on = satir() && satir().querySelector(".kb.on");
          bak("süzülmüş ana sayfa: kategoriye dokununca süzgeç durur, kategori işaretlenir, ürün var", !!on && new RegExp("u=" + hk).test(g.w.location.search) && /i=50/.test(g.w.location.search) && g.adet() > 0 && !/u=/.test(href(on)), g.w.location.search);
          bak("süzülmüş ana sayfa: JS hatası yok", g.hatalar.length === 0, g.hatalar.join(" · ")); g.w.close(); }
        for (const [q, kat, kalan] of [["siyah mont", "Mont", "siyah"], ["mont", "Mont", ""], ["spor ayakkabı", "Ayakkabı", ""], ["bikini", "İç giyim", ""], ["mavi bikini", "İç giyim", "mavi"], ["alt üst takım", "takım", ""]]) { const g = await ac("/?k=all&q=" + encodeURIComponent(q)), r = g.d.querySelector(".kbub.kbs"), on = r && r.querySelector(".kb.on"), b = r && r.querySelector("a.kb:not(.on)");
          bak("arama (" + q + "): kategori satırı durur, aranan kategori işaretli, başkasına geçince aramanın kalanı durur", !!on && on.textContent.includes(kat) && !!b && (new URLSearchParams(b.getAttribute("href").split("?")[1]).get("q") || "") === kalan, on ? on.textContent + " " + (b && b.getAttribute("href")) : "yok"); g.w.close(); }
        const t = await ac("/urun/canta?k=kadin");
        const row = t.d.querySelector(".kbub.kbk"), tabs = t.d.querySelector(".ltabs");
        bak("kategori satırı: kategori sayfasında, cinsiyet sekmelerinin hemen altında", !!row && !!tabs && (tabs.nextElementSibling || tabs.parentNode.nextElementSibling) === row);
        const on = row && row.querySelector(".kb.on");
        bak("kategori satırı: seçili kategori işaretli (Çanta, aria-current), Sırayla keşfet yok", !!on && /Çanta/.test(on.textContent) && on.getAttribute("aria-current") === "page" && !row.querySelector(".kdk, [href*='kaydir']"), on ? on.textContent : "yok");
        const sira = row ? [...row.querySelectorAll(".kb")].map(a => a.classList.contains("on") ? "canta" : a.getAttribute("href").split("?")[0].replace("/urun/", "")) : [];
        bak("kategori satırı: ana sayfadaki satırla aynı kategoriler, aynı sıra (Kadın)", sira.length >= 4 && JSON.stringify(sira) === JSON.stringify(anaSira), sira.join(",") + " / " + anaSira.join(","));
        for (const c of ["all", "erkek", "cocuk"]) {
          const oku = async (yol, sec) => { const s = await ac(yol), r = [...s.d.querySelectorAll(sec)].map(a => a.classList.contains("on") ? "ayakkabi" : a.getAttribute("href").split("?")[0].replace("/urun/", "")).join(","); s.w.close(); return r; };
          const [a1, a2] = [await oku("/?k=" + c, ".kbub a.kb:not(.kdk)"), await oku("/urun/ayakkabi?k=" + c, ".kbub.kbk .kb")];
          bak("kategori satırı: ana sayfayla aynı sıra (" + c + ")", a1.split(",").length >= 4 && a1 === a2, a2 + " / " + a1);
        }
        bak("kategori satırı: büyük başlık yok, ekran okuyucu başlığı ve 'Çanta içinde ara' var", !t.d.querySelector(".lhead") && /Çanta/.test((t.d.querySelector("h1.sr") || {}).textContent || "") && /Çanta içinde ara/.test(t.d.getElementById("pq").getAttribute("data-ph")));
        bak("kategori satırı: bağlantılar cinsiyeti taşıyor ve yerinde geçiş (data-kgec)", row && [...row.querySelectorAll("a.kb")].every(a => /\?k=kadin$/.test(a.getAttribute("href")) && a.hasAttribute("data-kgec")));
        const uz = t.w.history.length, hedef = row && row.querySelector('a.kb[href^="/urun/"]:not([href^="/urun/canta"])');
        const hedefK = hedef ? hedef.getAttribute("href").split("?")[0].replace("/urun/", "") : "";
        tik(t, hedef); await t.durul();
        const on2 = t.d.querySelector(".kbub.kbk .kb.on");
        bak("kategori satırı: başka kategoriye dokununca sayfa yerinde değişiyor, geçmişe kayıt eklenmiyor", t.w.location.pathname === "/urun/" + hedefK && /k=kadin/.test(t.w.location.search) && t.w.history.length === uz && !!on2 && t.adet() > 0,
          t.w.location.href + " · geçmiş " + uz + "→" + t.w.history.length + " · " + (on2 ? on2.textContent : ""));
        bak("kategori satırı: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
        t.w.close();
        // Ana sayfa → kategori → satırdan başka kategori → geri: ana sayfa
        const g = await ac("/?k=erkek");
        const giris = g.d.querySelector('.kbub a.kb[href^="/urun/"]'); tik(g, giris); await g.durul();
        const ikinci = g.d.querySelector(".kbub.kbk a.kb"); tik(g, ikinci); await g.durul();
        const kat2 = g.w.location.pathname;
        g.w.history.back(); await bekle(400); await g.durul();
        bak("kategori satırı: satırla geçtikten sonra geri tuşu tek basışta ana sayfaya", kat2.startsWith("/urun/") && g.w.location.pathname === "/" && /k=erkek/.test(g.w.location.search) && !!g.d.querySelector(".kbub a.kdk, .kbub a.kb"), kat2 + " → " + g.w.location.href);
        g.w.close();
        // Kategori o cinsiyetin satırında yoksa sekme Dipbu sayfasını o cinsiyetle açar
        const T = {}; ["kadin", "erkek", "cocuk"].forEach(k => { const a = []; T[k] = a; });
        let ornek = null;
        await (async () => { for (const k of ["kadin", "erkek", "cocuk"]) { const h = await ac("/?k=" + k); T[k] = [...h.d.querySelectorAll(".kbub a.kb:not(.kdk)")].map(a => a.getAttribute("href").split("?")[0].replace("/urun/", "")); h.w.close(); } })();
        for (const k of ["kadin", "erkek", "cocuk"]) { const yok = Object.keys(T).find(g2 => g2 !== k && T[k].some(c => !T[g2].includes(c))); if (yok) { ornek = [T[k].find(c => !T[yok].includes(c)), k, yok]; break; } }
        await (async () => { if (ornek) {
          const s = await ac("/urun/" + ornek[0] + "?k=" + ornek[1]);
          const sek = s.d.querySelector('.ltabs a[data-gtab="' + ornek[2] + '"]'), var_ = s.d.querySelector('.ltabs a[data-gtab="' + ornek[1] + '"]');
          bak("cinsiyet sekmesi: kategori o cinsiyette yoksa Dipbu sayfası o cinsiyetle (" + ornek.join(" / ") + ")", !!sek && sek.getAttribute("href") === "/?k=" + ornek[2] && /^\/urun\//.test(var_.getAttribute("href")), sek ? sek.getAttribute("href") : "yok");
          s.w.close();
        } else bak("cinsiyet sekmesi: satırları farklı cinsiyet örneği yok (atlandı)", true); })();
      } });
      /* v167 (2): adres ile ekran aynı. /urun/bot → Chelsea → Erkek → geri: Hepsi ve Chelsea'nin Hepsi sayısı; ileri: Erkek.
         Alt tür ya da cinsiyet seçiliyken adres cinsiyeti taşıyor; dışarıdan açılan cinsiyetsiz adres hatırlanan cinsiyete bakmıyor;
         ana sayfa açılışında hatırlanan cinsiyet adrese yazılıyor. */
      bolum(24, async () => { {
        const b = await ac("/urun/bot");
        const ch = b.d.querySelector('.falt a.ac[href*="t=chelsea"]');
        await (async () => { if (ch) {
          tik(b, ch); await b.durul();
          const hepsi = b.adet(), a1 = b.w.location.search;
          bak("geri/cinsiyet: alt tür seçilince adres cinsiyeti taşıyor (k=all)", /k=all/.test(a1) && /t=chelsea/.test(a1), a1);
          tik(b, b.d.querySelector('.ltabs a[data-gtab="erkek"]')); await b.durul();
          const erkek = b.adet(), a2 = b.w.location.search;
          b.w.history.back(); await bekle(400); await b.durul();
          const geri = b.adet(), a3 = b.w.location.search, kim3 = (b.d.querySelector(".ltabs .lt.on") || {}).textContent;
          bak("geri/cinsiyet: geri tuşunda cinsiyet adresten (Hepsi, sayı Chelsea Hepsi ile aynı)", a3 === a1 && kim3 === "Hepsi" && geri === hepsi && erkek < hepsi, [a1, hepsi, a2, erkek, a3, kim3, geri].join(" · "));
          b.w.history.forward(); await bekle(400); await b.durul();
          bak("geri/cinsiyet: ileri tuşunda Erkek ve Erkek sayısı", b.w.location.search === a2 && (b.d.querySelector(".ltabs .lt.on") || {}).textContent === "Erkek" && b.adet() === erkek, b.w.location.search + " · " + b.adet());
        } else bak("geri/cinsiyet: Chelsea çipi var", false); })();
        bak("geri/cinsiyet: JS hatası yok", b.hatalar.length === 0, b.hatalar.join(" · "));
        b.w.close();
        const erkekHafiza = w => { w.localStorage.setItem("ir-gender", JSON.stringify("erkek")); };
        const d1 = await ac("/urun/bot?t=chelsea", erkekHafiza), d2 = await ac("/urun/bot?k=all&t=chelsea");
        bak("paylaşılan cinsiyetsiz adres herkeste aynı: hatırlanan cinsiyet Erkek iken /urun/bot?t=chelsea Hepsi açılıyor", (d1.d.querySelector(".ltabs .lt.on") || {}).textContent === "Hepsi" && d1.adet() === d2.adet() && d1.w.location.search === "?t=chelsea", d1.adet() + " / " + d2.adet());
        d1.w.close(); d2.w.close();
        const r = await ac("/", erkekHafiza);
        bak("ana sayfa açılışı: hatırlanan cinsiyet adrese yazılıyor (/?k=erkek, Erkek seçili)", r.w.location.search === "?k=erkek" && (r.d.querySelector(".ltabs .lt.on") || {}).textContent === "Erkek", r.w.location.href);
        const kat = r.d.querySelector('.kbub a.kb[href^="/urun/"]');
        bak("ana sayfa satırı: kategori bağlantısı sayfanın cinsiyetini taşıyor", !!kat && /\?k=erkek$/.test(kat.getAttribute("href")), kat ? kat.getAttribute("href") : "");
        // Alt menüdeki Kategoriler → cinsiyetsiz /urun/… bağlantısı: hatırlanan cinsiyet adrese yazılır
        r.w.history.pushState(null, "", "/kategoriler"); r.w.dispatchEvent(new r.w.PopStateEvent("popstate")); await bekle(300); await r.durul();
        const yalin = [...r.d.querySelectorAll('#app a[href^="/urun/"]:not([href*="k="])')].find(a => !/^\/urun\/ev/.test(a.getAttribute("href")));
        tik(r, yalin); await r.durul();
        bak("uygulama içinden cinsiyetsiz bağlantı: hatırlanan cinsiyet adrese yazılıyor, ekran Erkek", !!yalin && /k=erkek/.test(r.w.location.search) && (r.d.querySelector(".ltabs .lt.on") || {}).textContent === "Erkek", (yalin ? yalin.getAttribute("href") : "bağlantı yok") + " → " + r.w.location.href);
        r.w.close();
      } });
      // Beden: seçenek sayfasında bir beden seçilip uygulanınca liste, düğmede yazan sayıyı verir
      bolum(6, async () => { {
        const b = await ac("/urun/tisort");
        tik(b, b.d.querySelector('.lbar [data-fopen="b"]'));
        await sheetBekle(b, '#fs-body .szb[data-f="b"]');
        const m = [...b.d.querySelectorAll('#fs-body .szb[data-f="b"]')].find(x => /^(M|38|L)$/.test(x.textContent.trim())) || b.d.querySelector('#fs-body .szb[data-f="b"]');
        tik(b, m); await bekle(600);
        const yazan = n(b.d.getElementById("fs-apply"));
        tik(b, b.d.getElementById("fs-apply")); await b.durul();
        bak("Beden: \"N ürünü göster\" sayısı uygulanınca listede çıkan sayı", yazan > 0 && b.adet() === yazan && /[?&]b=/.test(b.w.location.search) && !b.hatalar.length, (m && m.textContent) + ": " + yazan + " / " + b.adet());
        b.w.close();
      } });
      // Cinsiyet: kategori sayfasında Erkek sekmesi sayıyı düşürür, kartlar dolu
      bolum(5, async () => { {
        const h = await ac("/urun/ayakkabi"), e = await ac("/urun/ayakkabi?k=erkek");
        bak("cinsiyet: Erkek sekmesinde sayı daha az, 60 kart", e.adet() > 0 && e.adet() < h.adet() && e.kart() === 60 && e.d.querySelectorAll("#pres .isk-k").length === 0, e.adet() + " / " + h.adet());
        h.w.close(); e.w.close();
      } });
      // Mağaza ve marka sayfaları aynı listeyi kullanır
      bolum(7, async () => { {
        const m = await ac("/marka/koton");
        bak("mağaza sayfası: mağazanın ürünleri, süzgeç çubuğu, sayı", m.kart() === 60 && m.adet() > 1000 && !!m.d.querySelector(".lbar") && !m.hatalar.length, m.adet() + " ürün");
        m.w.close();
        const nk = await ac("/indirim/nike");
        bak("marka sayfası (Nike): bütün mağazalardaki Nike ürünleri", nk.kart() > 0 && nk.adet() > 0 && [...nk.d.querySelectorAll(".pcard")].slice(0, 10).every(c => /nike/i.test(c.textContent)) && !nk.hatalar.length, nk.adet() + " ürün");
        nk.w.close();
      } });
      // Mağaza sayfasında kategori çipleri: sayı listeyle aynı, liste yalnızca o kategoriden, sıralama ve cinsiyet korunur
      bolum(8, async () => { {
        const t = await ac("/marka/gap?s=ucuz&k=kadin"), cip = () => [...t.d.querySelectorAll(".mkat a.ac")], toplam = t.adet();
        const say = cip().filter(x => x.querySelector(".n")).map(x => n(x.querySelector(".n")));
        bak("mağaza kategorileri: çipler var, sayıların toplamı mağazanın sayısı, Tümü seçili", say.length >= 5 && say.reduce((a, b) => a + b, 0) === toplam && /Tümü/.test((t.d.querySelector(".mkat .on") || {}).textContent || ""), say.join("+") + " / " + toplam);
        const c = cip()[1], yazan = n(c.querySelector(".n")), kat = (c.getAttribute("href").match(/[?&]u=([a-z]+)/) || [])[1];
        tik(t, c); await t.durul();
        bak("mağaza kategorileri: dokununca liste o kategoriye iner, sıralama ve cinsiyet kalır", !!kat && t.adet() === yazan && t.w.location.pathname === "/marka/gap" && ["u=" + kat, "s=ucuz", "k=kadin"].every(x => t.w.location.search.includes(x)) && t.kart() === Math.min(60, yazan), t.w.location.search + " " + t.adet() + " / " + yazan);
        tik(t, cip()[0]); await t.durul();
        bak("mağaza kategorileri: Tümü seçimi kaldırır", t.adet() === toplam && !/[?&]u=/.test(t.w.location.search) && !t.hatalar.length, t.adet() + " / " + toplam + t.hatalar.join(" · "));
        t.w.close();
      } });
      /* Katalog, uygulama açıkken yenilendi (elde eski dizin, yeni ürün dosyaları) ya da dizin hiç inmiyor: mağaza listesi eksiksiz
         ve gerçekten en ucuzdan başlar, bütün mağazaların dosyaları inmez */
      bolum(12, async () => { {
        const fiyat = t => [...t.d.querySelectorAll(".pcard")].map(a => { const el = a.querySelector(".pbk b") || a.querySelector(".p-price b"), m = el && el.textContent.match(/^([\d.]+)(?:,(\d+))? TL$/); return m ? +(m[1].replace(/\./g, "") + "." + (m[2] || "0")) : NaN; });
        const iyi = await ac("/marka/gap?s=ucuz"), f0 = fiyat(iyi), a0 = iyi.adet(); iyi.w.close();
        const Z = {}; new Function("window", fs.readFileSync(path.join(KAT, "suzgec.js"), "utf8"))(Z);
        const enUcuz = Math.min(...Z.KATSUZ.m.gap.r.map(a => a[0]));
        bak("mağazada En düşük fiyat: en ucuz üründen başlar, fiyatlar artan", f0.length === 60 && f0[0] <= enUcuz && f0.every((x, i) => !i || x >= f0[i - 1]), f0.slice(0, 4).join(", ") + " / en ucuz " + enUcuz);
        DEGIS.set("suzgec.js", m => { const w = {}; new Function("window", m)(w); w.KATSUZ.m.gap.r.forEach((a, i) => { if (i % 50 === 0) a[0] = Math.max(1, a[0] / 2); }); return "window.KATSUZ = " + JSON.stringify(w.KATSUZ); });
        const eski = await ac("/marka/gap?s=ucuz"), f1 = fiyat(eski);
        bak("mağaza listesi, eski dizin: kendiliğinden tazelenir, sayı ve sıra doğru", eski.adet() === a0 && f1.join() === f0.join() && eski.istenen.length < 80 && !eski.hatalar.length, eski.adet() + " / " + a0 + " · " + f1.slice(0, 4).join(", ") + " · " + eski.istenen.length + " dosya");
        eski.w.close(); DEGIS.clear();
        ENGEL.add("suzgec.js"); const yok = await ac("/marka/gap?s=ucuz"), f2 = fiyat(yok); ENGEL.delete("suzgec.js");
        bak("mağaza listesi, dizin inmiyor: yalnızca mağazanın dosyalarıyla sayı ve sıra doğru", yok.adet() === a0 && f2.join() === f0.join() && yok.istenen.every(x => /^(gap-|ek-|index|suzgec)/.test(x)) && yok.hatalar.every(h => /suzgec\.js/.test(h)),   // inmeyen dizinin kendi hatası beklenir
          yok.adet() + " / " + a0 + " · " + f2.slice(0, 4).join(", ") + " · " + yok.istenen.length + " dosya");
        yok.w.close();
      } });
      // Liste her açılışta farklı sırayla gelir (oturum içinde sabit); sayı değişmez
      bolum(7, async () => { {
        const ilk8 = t => [...t.d.querySelectorAll(".pcard")].slice(0, 8).map(x => x.getAttribute("href")).join(",");
        const c = await ac("/urun/ayakkabi"), d2 = await ac("/urun/ayakkabi");
        const c1 = ilk8(c); await bekle(1500);
        bak("kategori listesi: iki açılışta farklı sıra, oturum içinde sabit, aynı sayı", c1 !== ilk8(d2) && c1 === ilk8(c) && c.adet() === d2.adet() && c.adet() > 0, c.adet() + " / " + d2.adet());
        c.w.close(); d2.w.close();
      } });
      // Arama sırası: aranan kategori ve adında geçenler önce
      bolum(4, async () => { {
        const s3 = await ac("/?q=" + encodeURIComponent("siyah bot"));
        const ilk = [...s3.d.querySelectorAll(".pcard")].slice(0, 20).map(x => x.textContent.toLocaleLowerCase("tr-TR"));
        bak("arama \"siyah bot\": ilk 20 sonucun hepsinin adında bot geçiyor", ilk.length === 20 && ilk.every(t => /\bbot/.test(t)), ilk.filter(t => !/\bbot/.test(t)).slice(0, 2).join(" | ").slice(0, 160));
        s3.w.close();
      } });
      // Yazıyla arama: dizin + arama metinleri (adlar.js); sonuç eski yolla (bütün katalog) birebir aynı sayıda olmalı
      if (fs.existsSync(path.join(KAT, "adlar.js"))) {
        for (const q of ["siyah bot", "kadın beyaz sneaker", "levis jean"]) bolum(126, async () => {
          const yeni = await ac("/?q=" + encodeURIComponent(q));
          ENGEL.add("adlar.js"); const eski = await ac("/?q=" + encodeURIComponent(q));
          const tumDosya = fs.readdirSync(KAT).filter(f => /\.js$/.test(f) && !["index.js", "suzgec.js", "adlar.js"].includes(f) && !f.startsWith("renk-")).length;
          for (let i = 0; i < 12 && eski.istenen.filter(f => !["index.js", "suzgec.js", "adlar.js"].includes(f)).length < tumDosya; i++) await eski.durul();   // eski yol bütün katalogu indirir: bitmesini bekle
          ENGEL.delete("adlar.js");
          bak("yazıyla arama \"" + q + "\": dizin + adlar.js ile, az dosya", yeni.istenen.includes("adlar.js") && yeni.istenen.length <= 70 && yeni.hatalar.length === 0, yeni.istenen.length + " dosya (eski yol " + eski.istenen.length + ")");
          /* Renk kelimesi: dizinde ürünün rengi de bilinir (mağazanın renk bilgisi; adında yazmasa da), eski yolda yalnızca ad.
             Bu yüzden renkli aramada dizin eski yolun bulduklarının hepsini ve birkaç fazlasını bulur; renksiz aramada birebir aynı. */
          const renkli = /siyah|beyaz|kırmızı|mavi|yeşil|gri|lacivert|bej|pembe|mor|sarı|turuncu|kahve/.test(q);
          bak("yazıyla arama \"" + q + "\": sonuç sayısı eski yolla " + (renkli ? "aynı ya da renk bilgisiyle biraz fazla" : "aynı") + ", kartlar dolu", (renkli ? yeni.adet() >= eski.adet() && yeni.adet() <= Math.ceil(eski.adet() * 1.3) : yeni.adet() === eski.adet()) && yeni.adet() > 0 && yeni.kart() === Math.min(60, yeni.adet()) && yeni.d.querySelectorAll("#pres .isk-k").length === 0 && eski.hatalar.filter(h => !/adlar\.js/.test(h)).length === 0,
            yeni.adet() + " / " + eski.adet() + " · " + yeni.kart() + " kart, " + yeni.d.querySelectorAll("#pres .isk-k").length + " boş, eski " + eski.istenen.length + " dosya " + eski.hatalar.join(" "));
          yeni.w.close(); eski.w.close();
        });
        // Yayın anında arama metni önceki yayından kalabilir: ürün sayıları aynı, sıra farklı. Başka ürünün adıyla bulunan kart gösterilmez
        bolum(126, async () => {
          const W = {}; new Function("window", fs.readFileSync(path.join(KAT, "adlar.js"), "utf8"))(W);
          Object.values(W.KATAD.m).forEach(l => l.push(...l.splice(0, 40)));   // sıra kaydı, imza aynı kaldı
          SAHTE.set("adlar.js", "window.KATAD = " + JSON.stringify(W.KATAD) + ";");
          try { const ara = new Set(); let gorevli;   // dosyalar inerken görünen kartlar da izlenir
            const k = await ac("/?q=" + encodeURIComponent("siyah elbise"), w => { gorevli = setInterval(() => { try { w.document.querySelectorAll("#pres .pcard").forEach(c => ara.add(c.textContent.toLocaleLowerCase("tr-TR"))); if (/onsuz aradık/.test((w.document.querySelector(".qnot") || {}).textContent || "")) ara.add("ONSUZ ARADIK"); } catch (e) {} }, 100); });
            for (let i = 0; i < 40 && k.kart() < 20; i++) await k.durul(); clearInterval(gorevli);
            const yanlis = [...ara].filter(t => !/elb/.test(t));
            bak("arama metni eski yayından kaldıysa: dosyalar inerken ilgisiz ürün görünmez", ara.size >= 20 && !yanlis.length, ara.size + " kart görüldü, " + yanlis.length + " ilgisiz · " + yanlis.slice(0, 2).join(" | ").slice(0, 200));
            const l = [...k.d.querySelectorAll("#app .pcard")].slice(0, 20).map(x => x.textContent.toLocaleLowerCase("tr-TR"));
            bak("arama metni eski yayından kaldıysa \"siyah elbise\" yine elbise getirir", l.length === 20 && l.every(t => /elb/.test(t)) && !k.hatalar.length, l.length + " kart · " + l.filter(t => !/elb/.test(t)).slice(0, 2).join(" | ").slice(0, 200) + k.hatalar.join(" ")); k.w.close();
          } finally { SAHTE.delete("adlar.js"); }
        });
      } else console.log("NOT: adlar.js yok, arama testleri atlandı");
    } else console.log("NOT: suzgec.js yok, dizin testleri atlandı");
    // Paylaşılan favoriler: bağlantıdaki ürün açılıyor, "Hepsini favorilerime ekle" çalışıyor
    bolum(5, async () => { {
      const w0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(w0);
      const t = await ac("/");
      const ids = [...t.d.querySelectorAll(".pcard")].slice(0, 3).map(a => ((a.getAttribute("href") || "").match(/[?&]p=([^&]+)/) || [])[1]).filter(Boolean);
      t.w.close();
      const f = await ac("/favoriler?pay=" + ids.join("~"));
      bak("paylaşılan favoriler: bağlantıdaki ürünler görünüyor", f.kart() === ids.length && ids.length === 3 && !f.hatalar.length, f.kart() + " / " + ids.length);
      tik(f, f.d.querySelector("[data-fav-hepsi]")); await bekle(600);
      let kayit = []; try { kayit = JSON.parse(f.w.localStorage.getItem("ir-like") || "[]"); } catch (e) {}
      bak("paylaşılan favoriler: hepsi tek dokunuşla favorilere ekleniyor", kayit.length === 3, kayit.length + " favori");
      f.w.close();
    } });
  }
  // 4) Arama hiç boş kalmaz, öneriler, Dipbu Home ve fotoğraftan kombin
  bolum(50, async () => { if (katVar) {
    const metin = d => ((d.getElementById("app") || {}).textContent || "").replace(/\s+/g, " ");
    const kartAd = t => [...t.d.querySelectorAll(".pcard")].map(a => a.textContent.replace(/\s+/g, " "));   // tam metin (kesilirse "Nevresi…" kalıyordu)
    const evKat = (() => { try { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, "index.js"), "utf8"))(w); return Object.values(w.KATINDEX.m).some(o => Object.keys(o).some(k => /^ev/.test(k))); } catch (e) { return false; } })();
    await (async () => { {
      const t = await ac("/?q=mnot"); await t.durul();
      const n = t.d.querySelector(".qnot");
      bak("arama: yazım hatası düzeltilir (mnot → mont)", !!n && /mont/.test(n.textContent) && t.kart() >= 10, (n ? n.textContent : "not yok") + " · " + t.kart() + " kart");
      t.w.close();
    } })();
    await (async () => { {
      const t = await ac("/?q=asdfghjk"); await t.durul();
      const n = t.d.querySelector(".qnot");
      bak("arama: anlamsız kelimede liste boş kalmaz, nedeni yazar", !!n && /bulamadık/.test(n.textContent) && t.kart() >= 10, (n ? n.textContent : "not yok") + " · " + t.kart() + " kart");
      t.w.close();
    } })();
    await (async () => { {
      const t = await ac("/?q=t-shirt"); await t.durul();
      bak("arama: eş anlamlı (t-shirt = tişört)", t.kart() >= 10 && !t.d.querySelector(".qnot"), t.adet() + " ürün");
      t.w.close();
      const k = await ac("/?q=kot%20pantolon"); await k.durul();
      bak("arama: eş anlamlı (kot = jean)", k.kart() >= 10 && !k.d.querySelector(".qnot"), k.adet() + " ürün");
      k.w.close();
    } })();
    await (async () => { {
      const t = await ac("/?q=k%C4%B1rm%C4%B1z%C4%B1%20deri%20ceket%20100%20tl%20alt%C4%B1"); await t.durul();
      const n = t.d.querySelector(".qnot");
      bak("arama: aramadaki fiyat şartı sonuç bırakmazsa kalkar, en ucuzlar önce", !!n && /fiyat/.test(n.textContent) && t.kart() >= 1, (n ? n.textContent : "not yok") + " · " + t.kart() + " kart");
      t.w.close();
    } })();
    await (async () => { {
      const t = await ac("/");
      const yaz = async (v, ms) => { const pq = t.d.getElementById("pq"); pq.focus(); pq.value = v; pq.dispatchEvent(new t.w.Event("input", { bubbles: true })); await bekle(ms || 150); return t.d.getElementById("qoner"); };
      let o = await yaz("nik", 700); o = t.d.getElementById("qoner");
      bak("arama önerisi: yazarken marka kısa yolu (nik → Nike)", !!o && !o.hidden && /Nike/.test(o.textContent), o ? o.textContent.slice(0, 120) : "");
      o = await yaz("");
      bak("arama önerisi: boşken fotoğrafla arama", !!o && !o.hidden && /Fotoğrafla kombin bul/.test(o.textContent));
      o = await yaz("pantolın");
      bak("arama önerisi: yazım hatasında da kategori (pantolın → Pantolon)", !!o && /Pantolon/.test(o.textContent), o ? o.textContent.slice(0, 120) : "");
      bak("arama önerisi: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    await (async () => { {
      const once = w => { w.DIPBU_TEST = {}; w.fetch = async () => { await new Promise(r => setTimeout(r, 300)); return { ok: true, json: async () => ({ ozet: "Şık bir iş kombini — gri takım elbise, beyaz gömlek ve siyah ayakkabı.", cinsiyet: "erkek",
        parcalar: [{ kategori: "takim", renk: "gri", arama: "gri takım elbise" }, { kategori: "gomlek", renk: "beyaz", arama: "beyaz gömlek" }, { kategori: "ayakkabi", renk: "siyah", arama: "siyah bağcıklı ayakkabı" }] }) }; }; };
      const t = await ac("/kombin", once);
      bak("fotoğraftan kombin: fotoğraf seçme ekranı", /Fotoğraf seç/.test(metin(t.d)));
      t.w.DIPBU_TEST.kombin(); await bekle(100);
      bak("fotoğraftan kombin: bekleme adımları", /Kıyafetleri tek tek ayırıyoruz/.test(metin(t.d)) && t.d.querySelectorAll("#kmb-adim li").length === 3);
      await bekle(800); await t.durul();
      const bol = [...t.d.querySelectorAll(".kmb-p")];
      bak("fotoğraftan kombin: kombinin tarzı başlıkta", ((t.d.querySelector(".kmb-bil h2") || {}).textContent || "") === "Şık bir iş kombini");
      bak("fotoğraftan kombin: her parçada ürün", bol.length === 3 && bol.every(b => b.querySelectorAll(".pcard").length >= 3), bol.map(b => b.querySelectorAll(".pcard").length).join(","));
      bak("fotoğraftan kombin: takım elbise parçasında takım elbiseler", bol[0] && [...bol[0].querySelectorAll(".pcard")].slice(0, 3).every(a => /takım|takim/i.test(a.textContent)), bol[0] ? [...bol[0].querySelectorAll(".pcard")].slice(0, 3).map(a => a.textContent.replace(/\s+/g, " ").slice(0, 40)).join(" | ") : "");
      /* Mağazanın rengi yanlış yazdığı ürün (Koton: kahve ceket elbise "Ekru") kendi fotoğrafıyla da bulunur; kısa tarifte renk kesin kalır */
      const F = t.w.DIPBU_TEST.fotoEs, el = [["Kadın Drapeli A Kesim Uzun Kollu Kruvaze Yaka Ceket Elbise", "beyaz"], ["Kadın Uzun Kollu Mini Elbise", "kahve"], ["Kadın Bisiklet Yaka Uzun Kollu Elbise", "kahve"]], ce = [["Erkek Kruvaze Yaka Blazer Ceket", "kahve"], ["Erkek Slim Fit Blazer Ceket", "lacivert"]];
      const f1 = F({ kategori: "elbise", renk: "kahve", arama: "kahve kruvaze uzun kollu ceket elbise" }, "kadin", el), f2 = F({ kategori: "ceket", renk: "lacivert", arama: "lacivert kruvaze blazer ceket" }, "erkek", ce), f3 = F({ kategori: "elbise", renk: "kahve", arama: "kahve kruvaze uzun kollu ceket elbise" }, "kadin", el.concat([["Kadın Kruvaze Uzun Kollu Ceket Elbise", "kahve"]]));
      bak("fotoğraftan kombin: rengi mağazada yanlış yazan aynı ürün ilk sırada", f1.length === 3 && /kruvaze/.test(f1[0]), f1.join(" | "));
      bak("fotoğraftan kombin: kısa tarifte ve rengi tutan eşi varken başka renk gelmez", f2.length === 1 && /slim fit/.test(f2[0]) && f3.length === 3 && !f3.some(x => /drapeli/.test(x)), f2.join(" | ") + " · " + f3.join(" | "));
      bak("fotoğraftan kombin: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    await (async () => { if (evKat) {
      await (async () => { {
        const t = await ac("/");
        const ev = t.d.querySelector(".ltabs .lt-ev");
        bak("Dipbu Home: ana sayfada Home sekmesi", !!ev && /\/ev$/.test(ev.getAttribute("href") || ""));
        // "Havlu" tek başına ev ürünü değil: GAP'in "Fransız Havlu Kumaş" şort ve sweatshirt'leri giyimdir
        bak("Dipbu Home: ana sayfa akışında ev ürünü yok", !kartAd(t).some(s => /Nevresim|Tabağı|Yemek Takımı|Kırlent|Banyo Havlusu|El Havlusu|Havlu Seti/i.test(s)) && ![...t.d.querySelectorAll(".pcard[data-s]")].some(a => /^(tac|linens|madamecoco|kutahyaporselen)$/.test(a.dataset.s)), kartAd(t).filter(s => /Havlu|Nevresim/i.test(s)).slice(0, 2).join(" | "));
        t.w.close();
      } })();
      await (async () => { {
        const t = await ac("/ev");
        bak("Dipbu Home: ev ürünleri listeleniyor", t.kart() >= 3, t.kart() + " kart · " + kartAd(t).slice(0, 2).map(x => x.slice(0, 80)).join(" | "));
        bak("Dipbu Home: Home sekmesi seçili, kategori kısa yolları var", !!t.d.querySelector(".lt-ev.on") && t.d.querySelectorAll(".kbub .kb").length >= 2);
        const lb = [...t.d.querySelectorAll(".lbar .lb")].map(b => b.textContent);
        bak("Dipbu Home: süzgeçte beden yerine ölçü", lb.some(s => /Ölçü/.test(s)) && !lb.some(s => /Beden/.test(s)), lb.join(","));
        bak("Dipbu Home: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
        t.w.close();
      } })();
      await (async () => { {
        const t = await ac("/?q=nevresim"); await t.durul();
        const k = kartAd(t);
        bak("Dipbu Home: 'nevresim' araması ev bölümünde, adında geçen önce", k.length >= 1 && /nevresim/i.test(k[0]) && !!t.d.querySelector(".lt-ev.on"), k.slice(0, 2).map(x => x.slice(0, 80)).join(" | "));
        t.w.close();
      } })();
      await (async () => { {
        const t = await ac("/kategoriler");
        const evSek = t.d.querySelector("[data-set-ev]"), once = !t.d.querySelector('#app a.kt[href*="/urun/ev"]'); if (evSek) evSek.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(300);
        bak("Dipbu Home: Kategoriler'de Kadın, Erkek, Çocuk gibi sekme; ev kategorileri yalnız orada", !!evSek && once && (t.d.querySelector("#app .ltabs .on") || {}).textContent === "Home" && [...t.d.querySelectorAll("#app a.kt")].every(x => /\/urun\/ev/.test(x.getAttribute("href"))) && !!t.d.querySelector('#app a[href$="/ev"]') && !t.hatalar.length, t.hatalar.join(" · "));
        t.w.close();
      } })();
    } else bak("Dipbu Home: katalogda ev ürünü yok, Home testleri atlandı", true); })();
  } });
  /* Ekran incelemesi (22 Aralık 2026): "bütün bilgilerimi sil" gerçekten siliyor, silinen kişinin sayfası geçmişte kalmıyor, indirimi bitmiş
     ürünün düğmeleri çalışıyor, favori mağazada kampanya yerine indirimli ürün sayısı yazıyor. */
  bolum(22, async () => {
    const kur = (ek, sonra) => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); Object.entries(ek || {}).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v))); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) }); if (sonra) sonra(w); };
    const metin = t => t.d.getElementById("app").textContent, tik = (t, s) => { const e = t.d.querySelector(s); if (e) e.click(); return !!e; };
    const olana = async (f, sure) => { for (let i = 0; i < (sure || 6000) / 100; i++) { if (f()) return true; await bekle(100); } return !!f(); };
    const kisi = { id: "kx", ad: "Zeynepcan", k: "kadin", g: ["g:M"], a: [], c: [], m: [] }, hata = [];
    // Uygulamanın kaydettiği bütün anahtarlar kodun kendisinden okunur: yeni eklenen kayıt da silinmeli
    const adlar = [...new Set([...fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8").matchAll(/(?:save|setItem)\("(ir-[a-z-]+)"/g)].map(m => m[1]))];
    const t = await ac("/profil", kur({ "ir-kisiler": [kisi], "ir-like": ["https://ornek.com/u"], "ir-seenp": ["https://ornek.com/u"], "ir-kombinler": [{ id: "k1", t: "Deneme", at: 1, slotlar: [] }] }));
    bak("bilgilerimi sil: kişi önce profilde", /Zeynepcan/.test(metin(t)));
    adlar.forEach(k => { if (t.w.localStorage.getItem(k) === null) t.w.localStorage.setItem(k, '"eski-deger"'); });
    tik(t, "[data-reset]"); tik(t, "[data-reset]"); await olana(() => t.w.location.pathname === "/");
    const kalan = Object.keys(t.w.localStorage).filter(k => k.startsWith("ir-") && k !== "ir-cihaz" && /eski-deger|Zeynepcan|ornek\.com|Deneme/.test(t.w.localStorage.getItem(k)));
    bak("bilgilerimi sil: bu cihazda hiçbir kayıt kalmıyor", adlar.length > 25 && !kalan.length, kalan.join(", ") || adlar.length + " anahtar");
    t.w.history.pushState(null, "", "/profil"); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await olana(() => /Kendini ekle/.test(metin(t)));
    bak("bilgilerimi sil: kişi ekranda da kalmıyor (sayfa yenilenmeden)", /Kendini ekle/.test(metin(t)) && !/Zeynepcan/.test(metin(t))); hata.push(...t.hatalar); t.w.close();

    const s = await ac("/profil", kur({ "ir-kisiler": [kisi] }));
    tik(s, 'a[href*="/kisi/kx"]'); await olana(() => s.d.querySelector("[data-kisi-sil]")); tik(s, "[data-kisi-sil]"); await olana(() => s.d.querySelector("#sheet [data-onay]")); tik(s, "#sheet [data-onay]");
    await olana(() => s.w.location.pathname === "/profil" && /Kendini ekle/.test(metin(s))); s.w.history.back(); await bekle(500);
    bak("kişi silinince geri tuşu silinen kişiyi açmıyor", !/bulunamadı/.test(metin(s)) && !/\/kisi\//.test(s.w.location.pathname), s.w.location.pathname); hata.push(...s.hatalar); s.w.close();

    const paylas = [], g = await ac("/", kur({}, w => { w.navigator.share = async o => { paylas.push(o.text); }; }));
    const D = g.w.DEALS.find(x => x.now > 100 && !(x.sz || []).length) || g.w.DEALS[0], U = D.u + (D.u.includes("?") ? "&" : "?") + "indirimsiz=1";
    g.w.DEALS.push(Object.assign({}, D, { u: U, n: "İndirimi biten deneme ürünü", old: D.now, onc: 0, r30: 0, bp: 0, sz: [] })); g.w.DIPBU_VERI(true); await bekle(300);
    g.w.history.pushState(null, "", "/dipbu?p=" + g.w.DIPBU_TEST.bil.pidOf(U)); g.w.dispatchEvent(new g.w.PopStateEvent("popstate")); await olana(() => /İndirimi biten deneme/.test(metin(g)));
    tik(g, "[data-item-share]"); bak("indirimsiz ürün paylaşılıyor, metinde %0 yok", paylas.length === 1 && !/%0/.test(paylas[0]), paylas[0] || "paylaşım açılmadı");
    tik(g, "[data-item-add]"); bak("indirimsiz ürün sepete giriyor", JSON.parse(g.w.localStorage.getItem("ir-cart") || "[]").some(c => c.u === U && c.n)); hata.push(...g.hatalar); g.w.close();

    for (const eski of ["magaza", "kampanya"]) {   // sekmeler kalktı: eski bağlantı Ürünler'i açar, eski kayıtlar silinmez
      const f = await ac("/favoriler?s=" + eski, kur({ "ir-fav": ["koton"], "ir-saved": ["x1"] })), sek = [...f.d.querySelectorAll(".chips .chip")].map(c => c.textContent.replace(/\s*\d+$/, "")).join(), ac_ = (f.d.querySelector(".chips .chip.on") || {}).textContent || "";
      bak("Favoriler: yalnız Ürünler ve Kombinler; eski " + eski + " bağlantısı Ürünler'i açar, kayıt durur", sek === "Ürünler,Kombinler" && /^Ürünler/.test(ac_) && f.w.localStorage.getItem("ir-fav") === '["koton"]' && f.w.localStorage.getItem("ir-saved") === '["x1"]', sek + " · " + ac_); hata.push(...f.hatalar); f.w.close(); }
    { const m = await ac("/magazalar", kur({})), sat = (m.d.querySelector(".mrow") || {}).textContent || ""; bak("mağaza satırı: indirimli ürün sayısı yazıyor, kalp yok", /indirimli/.test(sat) && !/kampanya/.test(sat) && !m.d.querySelector("[data-fav]"), sat); hata.push(...m.hatalar); m.w.close(); }
    // Özel alarm katalog dizini inmeden açılırsa markalar yine gelir; üye olmayana "0 jeton" satırı çıkmaz
    if (katVar) {
      GECIK.set("index.js", 4000);
      const uygulama = w => { const bos = async () => ({}); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { FirebaseMessaging: { requestPermissions: async () => ({ receive: "granted" }), checkPermissions: async () => ({ receive: "granted" }), getToken: async () => ({ token: "t" }), subscribeToTopic: bos, unsubscribeFromTopic: bos, deleteToken: bos, addListener: () => {} } } }; };
      const hk = o => Object.assign({ plus: false, odeme: true, jeton: 0, hediye: 0, manken: { kalan: 0, sinir: 3, ek: 0, yenilenme: 0 }, foto: { kalan: 25, sinir: 25 }, at: Date.now() }, o || {});
      const kayit = await ac("/", kur({}, w => { uygulama(w); w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "x", ad: "Ayşe", eposta: "a@ornek.com", saglayici: "apple", taban: {}, surum: 1, at: Date.now() })); w.localStorage.setItem("ir-hak", JSON.stringify(hk({ uye: true, plus: true, manken: { kalan: 80, sinir: 100, ek: 0, yenilenme: 0 } }))); }));
      kayit.w.DIPBU_TEST.hak.alarmAc(); const geldi = await olana(() => kayit.d.querySelectorAll("#sheet [data-alarm-sec^='s|']").length > 3, 9000);
      bak("özel alarm: markalar dizin geç inse de geliyor", geldi, kayit.d.querySelectorAll("#sheet [data-alarm-sec^='s|']").length + " marka"); kayit.w.close(); GECIK.clear();
      const z = await ac("/profil", kur({ "ir-hak": hk() })); bak("üye olmayan: profilde \"Jetonlarım: 0\" yok", /Giriş yap/.test(metin(z)) && !/Jetonlarım/.test(metin(z)), metin(z).slice(0, 80)); z.w.close();
    }
    bak("ekran incelemesi: JS hatası yok", !hata.length, hata.join(" · "));
  });
  // Favoriler hesaptan yalnız adresleriyle iner (yeni telefon, yeniden kurma): kopyası olmayan ürün mağazasının dosyalarında bulunur, "listede değil" denip silinmez
  bolum(45, async () => { if (!katVar) return;
    const oku = f => { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(w); return w; }, I = oku("index.js").KATINDEX, dw = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(dw);
    const dipte = new Set((dw.DEALS || []).map(x => x.u)), kur = ek => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); Object.entries(ek || {}).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v))); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
      w.__ayni = 0; w.__enCok = 0; const ekle = w.Node.prototype.appendChild; w.Node.prototype.appendChild = function (el) { if (el && el.tagName === "SCRIPT" && /data\/katalog\//.test(el.src || "")) { w.__enCok = Math.max(w.__enCok, ++w.__ayni); ["load", "error"].forEach(o => el.addEventListener(o, () => { w.__ayni--; })); } return ekle.call(this, el); }; };
    const metin = t => t.d.getElementById("app").textContent, olana = async (f, sure) => { for (let i = 0; i < (sure || 40000) / 100; i++) { if (f()) return true; await bekle(100); } return !!f(); }, hata = [], pu = t => new Set([...t.d.querySelectorAll(".pcard")].map(a => a.dataset.pu)), al = (t, k) => JSON.parse(t.w.localStorage.getItem(k) || "null");
    const sec = (s, p, n) => { const d = (oku(s + "-" + p + ".js").KATALOG || {})[s + "|" + p]; return d.r.map(a => d.ub + a[3]).filter(u => !dipte.has(u)).slice(0, n); }, M = ["gap", "colins", "dagi", "jeanslab", "columbia"].filter(s => I.m[s] && I.m[s].gomlek > 40 && I.m[s].tisort > 40);
    bak("kopyasız favori: denenecek mağaza var", M.length >= 2, M.join()); if (M.length < 2) return;
    const U = sec(M[0], "gomlek", 3), YOK = U[0].replace(/[^/]*\/?$/, "olmayan-gomlek-p-1");
    try {
      const f = await ac("/favoriler", kur({ "ir-like": [U[0], YOK] })); let erken = false;
      await olana(() => { const y = /artık listede değil/.test(metin(f)); if (y && !pu(f).has(U[0])) erken = true; return pu(f).has(U[0]) && y; });
      bak("kopyasız favori: ürün görünüyor, kalkmış olan \"listede değil\" kalıyor", pu(f).has(U[0]) && /1 favorin artık listede değil/.test(metin(f)) && !erken, metin(f).slice(0, 160));
      f.d.querySelector("[data-clear-likes]").click(); await bekle(300); bak("kopyasız favori: \"Temizle\" yalnız kalkmış olanı siler", JSON.stringify(al(f, "ir-like")) === JSON.stringify([U[0]]), al(f, "ir-like")); hata.push(...f.hatalar);
      const yk = al(f, "ir-katyok"), sn = al(f, "ir-katsnap"); bak("kopyasız favori: kopyası yazıldı, kalkmış olan aynı listede yeniden aranmaz", !!sn[U[0]] && sn[U[0]].p === "gomlek" && !!yk[YOK]); f.w.close();
      const g = await ac("/favoriler", kur({ "ir-like": [YOK], "ir-katyok": yk })); await olana(() => /artık listede değil/.test(metin(g))); bak("kalkmış favori: sonraki açılışta mağazanın dosyaları inmiyor", g.istenen.filter(x => x.startsWith(M[0] + "-")).length === 0, g.istenen.join()); g.w.close();
      const cok = [].concat(...M.map(s => sec(s, "gomlek", 40).concat(sec(s, "tisort", 40)))).slice(0, 180), c = await ac("/favoriler", kur({ "ir-like": cok })); await olana(() => pu(c).size === cok.length, 90000);
      bak("120'den çok favori: hepsi görünüyor", pu(c).size === cok.length && !/artık listede değil/.test(metin(c)), pu(c).size + " / " + cok.length); bak("çok favori: aynı anda az dosya isteniyor", c.w.__enCok <= 5, "en çok " + c.w.__enCok);
      const s1 = al(c, "ir-katsnap"); bak("120'den çok favori: kopyalar birbirini silmiyor", cok.every(u => s1[u]), Object.keys(s1).length + " kopya"); hata.push(...c.hatalar); c.w.close();
      const e = await ac("/favoriler", kur({ "ir-like": cok, "ir-katsnap": s1 })); await olana(() => pu(e).size === cok.length); bak("120'den çok favori: yeniden açılınca hepsi duruyor", pu(e).size === cok.length, pu(e).size); hata.push(...e.hatalar); e.w.close();
      // Mağazanın hiçbir dosyası inmiyor
      Object.keys(I.m[M[0]]).forEach(p => { for (let i = 1; i <= (((I.k || {})[M[0]] || {})[p] || 1); i++) ENGEL.add(M[0] + "-" + p + (i > 1 ? "-" + i : "") + ".js"); });
      const n = await ac("/favoriler", kur({ "ir-like": [U[1]] })); await olana(() => /yüklenemedi/.test(metin(n)));
      bak("kopyasız favori, dosya inmiyor: \"yüklenemedi\" der, \"listede değil\" demez, temizlenemez", /yüklenemedi/.test(metin(n)) && !/artık listede değil/.test(metin(n)) && !n.d.querySelector("[data-clear-likes]") && al(n, "ir-like").length === 1 && !(al(n, "ir-katyok") || {})[U[1]], metin(n).slice(0, 160));
      const q = await ac("/sepet", kur({ "ir-cart": [{ u: U[1], sz: "", n: "x" }] })); await olana(() => /denetlenemedi/.test(metin(q))); bak("kopyasız sepet ürünü, dosya inmiyor: \"listede yok\" demez", /denetlenemedi/.test(metin(q)) && !/Artık listede yok/.test(metin(q)), metin(q).slice(0, 200)); q.w.close();
      ENGEL.clear(); const b = n.d.querySelector("[data-yeniden]"); if (b) b.click(); await olana(() => pu(n).has(U[1])); bak("kopyasız favori: internet gelince görünüyor", pu(n).has(U[1]), metin(n).slice(0, 160)); n.w.close();
      const r = await ac("/sepet", kur({ "ir-cart": [{ u: U[2], sz: "", n: "x" }] })); await olana(() => al(r, "ir-katsnap") && al(r, "ir-katsnap")[U[2]]); await bekle(600);
      bak("kopyasız sepet ürünü bulunuyor", !!(al(r, "ir-katsnap") || {})[U[2]] && !/Artık listede yok/.test(metin(r)), metin(r).slice(0, 200)); hata.push(...r.hatalar); r.w.close();
    } finally { ENGEL.clear(); }
    bak("kopyasız favori: JS hatası yok", !hata.length, hata.join(" · "));
  });
  // İnternet kesikken "yok" denmez: liste, favori ve bildirim "yüklenemedi" der, yeniden denenince gelir; favori yanlışlıkla temizlenemez
  bolum(30, async () => { if (!katVar) return;
    const kur = ek => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); Object.entries(ek || {}).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v))); w.fetch = async () => { throw new TypeError("Failed to fetch"); }; };
    const metin = t => t.d.getElementById("app").textContent, olana = async (f, sure) => { for (let i = 0; i < (sure || 15000) / 100; i++) { if (f()) return true; await bekle(100); } return !!f(); }, hata = [];
    const dizin = ["index.js", "suzgec.js"], U = "https://www.koton.com/deneme-favori-p-1";
    try {
      dizin.forEach(x => ENGEL.add(x));
      const m = await ac("/marka/koton", kur()); await olana(() => /yüklenemedi/.test(metin(m)));
      bak("internet yok: mağaza \"yüklenemedi\" der, süzgeç suçlanmaz", /Ürünler yüklenemedi/.test(metin(m)) && !/Bu seçimlere uyan/.test(metin(m)), metin(m).slice(0, 200));
      ENGEL.clear(); const b = m.d.querySelector("[data-yeniden]"); if (b) b.click(); await olana(() => m.kart() > 0);
      bak("internet gelince \"Yeniden dene\" ürünleri getiriyor", m.kart() > 0 && !/yüklenemedi/.test(metin(m)), m.kart() + " kart"); hata.push(...m.hatalar); m.w.close();
      dizin.forEach(x => ENGEL.add(x));
      // Arama eksik listede yapılmışken "geçmiyor", "bulamadık" denmez (Android denemesi, 27 Aralık): liste ve Dipbu AI
      ENGEL.add("adlar.js"); const l = await ac("/ara?q=" + encodeURIComponent("zzqar mont"), kur()); await olana(() => /yüklenemedi|geçmiyor|bulamadık/.test(metin(l)));
      bak("internet yok: arama \"geçmiyor\" demez, \"yüklenemedi\" der", /Ürünler yüklenemedi/.test(metin(l)) && !/geçmiyor|bulamadık|olmadan gösteriyoruz/.test(metin(l)), metin(l).slice(0, 300)); hata.push(...l.hatalar);
      ENGEL.clear(); { const b = l.d.querySelector("[data-yeniden]"); if (b) b.click(); } await olana(() => /geçmiyor/.test(metin(l))); bak("internet gelince aynı arama sonuç getirir, geçmeyen kelimeyi söyler", l.kart() > 0 && /geçmiyor/.test(metin(l)), l.kart() + " " + metin(l).slice(0, 200)); l.w.close();
      fs.readdirSync(KAT).forEach(x => { if (x !== "index.js" && !/^koton-gomlek/.test(x)) ENGEL.add(x); });   // telefonda yalnız ana dizin ve birkaç dosya kalmış
      const s = await ac("/ai", kur()); { const ta = s.d.getElementById("aiq"); ta.value = "erkek mont"; ta.closest("form").dispatchEvent(new s.w.Event("submit", { bubbles: true, cancelable: true })); } await olana(() => /yüklenemedi|geçmiyor|bulamadık/.test(metin(s)), 9000);
      bak("internet yok: Dipbu AI ürün aramasında \"geçmiyor\" demez", /Ürünler yüklenemedi/.test(metin(s)) && !/geçmiyor|bulamadık|bunları buldum/.test(metin(s)), metin(s).slice(0, 400));
      s.w.DIPBU_ESKI = "yok"; s.w.DIPBU_VERI(false); await bekle(600); bak("internet yok: Dipbu AI'da fiyatların tarihi yazar", /Güncel fiyatlar alınamadı/.test(metin(s)), metin(s).slice(0, 200)); s.w.close();
      { const y = ["data/gunun-kombini.js", GKD]; y.forEach(x => ENGEL.add("/" + x)); const g = await ac("/gunun-kombini/kadin", kur()); await olana(() => /yüklenemedi|hazır değil/.test(metin(g)), 25000);
        const m1 = metin(g); y.forEach(x => ENGEL.delete("/" + x)); const b = g.d.querySelector("[data-yeniden]"); if (b) b.click(); await olana(() => !/yüklenemedi|yükleniyor/.test(metin(g)), 8000);
        bak("internet yok: günün kombini \"hazır değil\" demez, \"yüklenemedi\" der; yeniden denenince gelir", /Günün kombini yüklenemedi/.test(m1) && !/hazır değil/.test(m1) && !/yüklenemedi/.test(metin(g)), m1.slice(0, 160) + " → " + metin(g).slice(0, 160)); g.w.close(); }
      const l2 = await ac("/ara?q=" + encodeURIComponent("erkek mont"), kur()); await olana(() => /yüklenemedi|geçmiyor|bulamadık|uyan ürün yok/.test(metin(l2))); bak("internet yok, ana dizin var: arama \"geçmiyor\" demez", /Ürünler yüklenemedi/.test(metin(l2)) && !/geçmiyor|bulamadık|olmadan gösteriyoruz|uyan ürün yok/.test(metin(l2)), metin(l2).slice(0, 400)); l2.w.close(); ENGEL.clear(); dizin.forEach(x => ENGEL.add(x));
      const f = await ac("/favoriler", kur({ "ir-like": [U] })); await olana(() => /yüklenemedi/.test(metin(f)));
      bak("internet yok: favori \"artık listede değil\" demiyor, temizlenemiyor", /yüklenemedi/.test(metin(f)) && !/artık listede değil|Henüz favori/.test(metin(f)) && !f.d.querySelector("[data-clear-likes]"), metin(f).slice(0, 200)); hata.push(...f.hatalar); f.w.close();
      ENGEL.clear();
      const n = await ac("/bildirimler", kur({ "ir-like": [U] })); await olana(() => /yüklenemedi/.test(metin(n)));
      bak("internet yok: bildirimler \"henüz yok\" demiyor", /Bildirimler yüklenemedi/.test(metin(n)) && !/Henüz bildirimin yok/.test(metin(n)), metin(n).slice(0, 150)); hata.push(...n.hatalar); n.w.close();
      const n2 = await ac("/bildirimler", kur()); bak("bildirimi olmayan: \"henüz bildirimin yok\"", /Henüz bildirimin yok/.test(metin(n2)), metin(n2).slice(0, 150)); hata.push(...n2.hatalar); n2.w.close();
      { const h = hata.filter(x => !/Could not load script/.test(x)); bak("internet yok: JS hatası yok", !h.length, h.join(" · ")); }   // inmeyen dosya testin kendisi
    } finally { ENGEL.clear(); }
  });
  /* Mağaza kampanyaları (22 Aralık 2026, tools/kampanya): kendiliğinden okunan kampanya mağaza sayfasında; bitince, 48 saattir doğrulanmayınca
     ya da hiç kampanya yoksa bölüm kalkar, boş başlık kalmaz. Gün içinde biten kampanyada gerçek bitiş saati yazar. */
  bolum(12, async () => {
    let cik = ""; try { cik = require("child_process").execFileSync("node", [path.join(__dirname, "kampanya", "test.js")], { encoding: "utf8" }); } catch (e) { cik = String(e.stdout || e); }
    bak("kampanya: okuyucunun kendi testi geçiyor", /hepsi geçti/.test(cik), cik.split("\n").filter(x => /KALDI/.test(x)).join(" · "));
    const gun = n => new Date(Date.now() + 108e5 + n * 864e5).toISOString().slice(0, 10), an = sa => new Date(Date.now() + sa * 36e5).toISOString(), son = an(30), hata = [];
    const k = (title, x) => Object.assign({ brand: "koton", title, badge: "%15", pct: 15, type: "indirim", gen: ["kadin", "erkek", "cocuk"], prod: ["Seçili ürünler"], channel: "online", end: gun(3), gor: an(-2), checked: gun(0) }, x);
    const kur = l => w => { w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); let v; Object.defineProperty(w, "CAMPAIGNS", { configurable: true, get: () => v && l, set: y => { v = y; } }); };
    const l = [k("Seçili ürünlerde sepette %15 indirim"), k("Öğlen biten kampanya denemesi", { end: gun(0), son }), k("Bitmiş kampanya denemesi", { end: gun(-1) }), k("Saati geçmiş kampanya denemesi", { son: an(-1) }), k("Doğrulanmamış kampanya denemesi", { gor: an(-49) }), k("Axess kartlara 6 aya varan taksit", { type: "taksit", perk: ["axess"] })];
    const t = await ac("/marka/koton", kur(l)); await bekle(300); const b = t.d.querySelector("details.camps"), y = b ? b.textContent : "";
    bak("kampanya: mağaza sayfasında yalnız geçerli olanlar", !!b && /sepette %15 indirim/.test(y) && /Öğlen biten/.test(y) && !/Bitmiş|Saati geçmiş|Doğrulanmamış/.test(y) && b.querySelector("summary b").textContent === "2", y.slice(0, 300));
    const a = [...(b || t.d).querySelectorAll("a.deal")].find(x => /Öğlen/.test(x.textContent)); if (a) { a.click(); await bekle(400); } const s = new Date(son), dt = (t.d.querySelector(".timer") || {}).textContent || "", bilgi = (t.d.querySelector(".info") || {}).textContent || "";
    bak("kampanya: gün içinde bitenin saati yazar, kapsamı “Seçili ürünler”", dt.includes("saat " + String(s.getHours()).padStart(2, "0") + ":" + String(s.getMinutes()).padStart(2, "0")) && /Seçili ürünler/.test(bilgi) && !/Mağazanın geneli/.test(bilgi), dt + " | " + bilgi); hata.push(...t.hatalar); t.w.close();
    const o = await ac("/marka/koton", kur([])); await bekle(300);
    bak("kampanya: hiç kampanya yoksa bölüm yok, ürünler duruyor", !o.d.querySelector("details.camps") && !/kampanyaları/.test(o.d.getElementById("app").textContent) && o.kart() > 0); hata.push(...o.hatalar); o.w.close();
    bak("kampanya: JS hatası yok", !hata.length, hata.join(" · "));
  });
  /* Yanlış anlaşılmayan yazılar (22 Aralık 2026): jetonun ne işe yaradığı, kuponun mağazada geçmediği, boy ve kilonun niye sorulduğu,
     kampanyası olmayan kartın "şu an yok" (desteklenmiyor) gibi görünmemesi ve silmenin sonucu, o ekranda yazar. */
  bolum(14, async () => {
    const kur = ek => w => { w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); Object.entries(ek || {}).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v))); }, hata = [];
    const metin = t => t.d.getElementById("app").textContent, kapat = t => { hata.push(...t.hatalar); t.w.close(); };
    const p = await ac("/profil", kur()); await bekle(300);
    bak("anlaşılır: girişte ilk girişin üyelik olduğu yazıyor, haftalık jeton yazmıyor (Bahadır, 27 Aralık)", !/pazartesi|1 jeton =/i.test(metin(p)) && /İlk girişte üye olursun/.test(metin(p)), metin(p).slice(0, 200));
    bak("anlaşılır: kupon mağaza kuponu sanılmıyor", /Dipbu kuponun var mı\?/.test(metin(p)) && /mağazada geçmez/.test(metin(p)));
    p.d.querySelector("[data-reset]").click(); bak("anlaşılır: silmeden önce geri alınamayacağı yazıyor", /Geri alınamaz/.test(p.d.getElementById("reset-label").textContent), p.d.getElementById("reset-label").textContent); kapat(p);
    const k = await ac("/kisi/yeni", kur()); await bekle(300);
    bak("anlaşılır: boy ve kilonun niye sorulduğu yazıyor, örnek değer dolu gibi durmuyor", /Boy ve kilo yalnızca avatar için/.test(metin(k)) && /^ör\. /.test(k.d.getElementById("kisi-boy").placeholder) && /^ör\. /.test(k.d.getElementById("kisi-kilo").placeholder)); kapat(k);
    // Bahadır 22 Ara 2026: gereksiz açıklama yazılmaz (süzgeçte indirim notu, ürün sayfasında "… TL ucuz" satırı); fiyat takibi kutusu kalır
    { const l = await ac("/", kur()); const dg = l.d.querySelector('[data-fopen="i"]'); if (dg) dg.click(); for (let i = 0; i < 150 && l.d.querySelectorAll('#sheet [data-f="i"]').length < 4; i++) await bekle(100);   // seçenekler dizin inince gelir
      const sh = l.d.getElementById("sheet");
      bak("sade: İndirim süzgecinde açıklama yok, seçenekler yerinde", !!sh && sh.querySelectorAll('[data-f="i"]').length === 4 && !sh.querySelector(".fs-not"), sh && sh.textContent.slice(0, 200)); kapat(l);
      const u = await ac("/dipbu", kur()); const h = u.d.querySelector('a[href*="p="]'), hr = h && h.getAttribute("href").replace(/^#/, ""); kapat(u);
      { const t = await ac(hr || "/dipbu", kur()); await bekle(300); const it = t.d.querySelector(".it");
        bak("sade: ürün sayfasında fiyatın altında “… TL ucuz” satırı yok, fiyat duruyor", !!it && !!it.querySelector(".it-price") && !it.querySelector(".it-save") && !/fiyattan [\d.,]+ TL ucuz/.test(it.textContent), it && it.textContent.slice(0, 200)); kapat(t); } }
    const s = await ac("/sana-ozel", kur()); await bekle(300);
    bak("anlaşılır: kampanyası olmayan kartta “kampanya yok” yazıyor", s.d.querySelectorAll(".pchip").length > 5 && ![...s.d.querySelectorAll(".pchip")].some(b => /şu an yok/.test(b.textContent))); kapat(s);
    const o = await ac("/dipbu?d=1", kur({ "ir-kisiler": [{ id: "kx", ad: "Zeynepcan", k: "kadin", g: ["g:M"], a: [], c: [], m: [] }] })); await bekle(600);
    bak("anlaşılır: Dipbu onaylı listesinde ne demek olduğu yazıyor", /fiyatı son 30 günde düştü/.test((o.d.querySelector(".lsay") || {}).textContent || ""), (o.d.querySelector(".lsay") || {}).textContent); kapat(o);
    const a = await ac("/ai", kur()); await bekle(300);
    bak("anlaşılır: AI sayfasındaki davet ne kazandıracağını söylüyor", /Üye ol, kombini mankende ücretsiz gör/.test(metin(a)), metin(a).slice(0, 160)); kapat(a);
    const W = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(W); const B = W.DEALS.find(x => x.sz && x.sz.length), D = W.DEALS.find(x => x.sz && x.sz.length && x.s !== B.s);
    const u = await ac("/dipbu", kur({ "ir-cart": [{ u: B.u, sz: B.sz[0] }] })); await bekle(400); const kart = [...u.d.querySelectorAll(".pcard")].find(e => (W.DEALS.find(x => x.u === e.dataset.pu) || { s: B.s }).s !== B.s);
    if (kart) { (kart.matches("a") ? kart : kart.querySelector("a[href]")).click(); await bekle(500); }
    bak("ürün sayfası: sepette başka mağaza varken “ayrı kargoyla gönderilir” uyarısı yok", !!D && !!u.d.querySelector(".it-main") && !!u.d.querySelector(".cart-n") && !/ayrı kargo|aynı kargoda gelir\./.test(metin(u)), metin(u).slice(0, 160)); kapat(u);
    bak("anlaşılır: JS hatası yok", !hata.length, hata.join(" · "));
  });
  // 5) Dipbu AI: sorularla kombin, parça değiştirme/kilit/ekleme, tek ürün, fotoğrafta numaralı işaretler, Home Dipbu onaylı (API sahte)
  bolum(82, async () => { if (katVar) {
    const metin = d => ((d.getElementById("app") || {}).textContent || "").replace(/\s+/g, " ");
    const PLAN = { niyet: "kombin", cinsiyet: "erkek", butce: 0, baslik: "Sade mezuniyet kombini", parcalar: [{ kategori: "takim", renk: "gri", arama: "gri takım elbise", ana: true }, { kategori: "gomlek", renk: "beyaz", arama: "beyaz klasik gömlek", ana: true }, { kategori: "ayakkabi", renk: "siyah", arama: "siyah deri ayakkabı", ana: true }], arama: "", cevap: "Mezuniyet için gri takımı beyaz gömlek ve siyah deri ayakkabıyla sade tuttum.", oneriler: ["Daha ucuz olsun", "Saat ekle", "Daha şık olsun"] };
    const PLAN2 = Object.assign({}, PLAN, { parcalar: [{ kategori: "ceket", renk: "kahve", arama: "kahverengi blazer ceket", ana: true }, { kategori: "gomlek", renk: "beyaz", arama: "beyaz klasik gömlek", ana: true }, { kategori: "pantolon", renk: "mavi", arama: "açık mavi kot pantolon", ana: true }, { kategori: "ayakkabi", renk: "siyah", arama: "siyah deri ayakkabı", ana: true }], cevap: "Ceketi kahverengi yaptım." });
    const URUN = { niyet: "urun", cinsiyet: "kadin", butce: 1500, baslik: "Siyah kadın bot", parcalar: [], arama: "siyah bot", cevap: "1.500 TL altındaki siyah kadın botlarını listeledim.", oneriler: ["Daha ucuz olsun"] };
  const istekler = [], mankenIst = [];
  const once = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async (u, o) => { if (/\/manken$/.test(String(u))) { mankenIst.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ resim: "https://dipbu-api.dipbu-app.workers.dev/manken/" + "0".repeat(32) + ".jpg", yeni: true }) }; } if (/asistan/.test(String(u))) { const g = JSON.parse(o.body); istekler.push(g); await new Promise(r => setTimeout(r, 200)); const cev = /kahverengi/.test(g.metin) ? PLAN2 : /bot/.test(g.metin) ? URUN : PLAN; return { ok: true, json: async () => JSON.parse(JSON.stringify(cev)) }; } return { ok: false, json: async () => ({}) }; }; };
  const t = await ac("/ai", once);
  const tik = async (sec, ms) => { const el = t.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 150); return true; };
  bak("AI: alt menüde AI sekmesi seçili", !!t.d.querySelector('#tabbar a[data-tab="ai"].on'));
  bak("AI: karşılama, yazma kutusu, fotoğraf düğmesi, örnekler", !!t.d.querySelector("#aiq") && !!t.d.querySelector(".ai-yazar .ai-kam[data-foto]") && t.d.querySelectorAll(".ai-ornek .ai-cip").length >= 4);
  await tik('[data-aigonder="Sade bir mezuniyet kombini"]', 200);
  // Kişi bilinmiyorsa tek soru: kimin için (27 Aralık). Mağaza, bütçe, beden ve tür sorulmaz (Düzenle'de); seçince soru kalkar, kombin hemen kurulur
  bak("AI: kişi bilinmiyorsa yalnız kimin için sorulur (4 seçenek); mağaza, bütçe, beden, tür sorulmuyor", t.d.querySelectorAll(".aim .kur").length === 1 && t.d.querySelectorAll("[data-kurkim]").length === 4 && !t.d.querySelector("[data-kurmag]") &&
    !/Bütçen ne kadar|Hangi bedende|Nasıl bir kombin olsun|Ne giymek/.test(metin(t.d)), metin(t.d).slice(-160));
  await tik('[data-kurkim="erkek"]', 900); await t.durul();
  bak("AI: kişi seçilince soru kalkar, istek ile cevabı kalır", t.w.DIPBU_TEST.ai.durum().m.length === 2 && !t.d.querySelector(".aim .kur"), JSON.stringify(t.w.DIPBU_TEST.ai.durum().m.map(m => m.t)));
  // Anlaşılan istek modele (Dipbu AI'a) gitmez: kombin kendi kurallarımızla anında kurulur
  bak("AI: anlaşılan kombin isteği modele gitmeden kuruldu (tek adımda)", istekler.length === 0 && !!t.w.DIPBU_TEST.ai.durum().kb && t.w.DIPBU_TEST.ai.durum().kb.ortam === "resmi" && t.w.DIPBU_TEST.ai.durum().kb.butce === 0, istekler.length + " model isteği");
  // Bütçe, beden ve tür panonun üstünden değişir; kombin yerinde yeniden kurulur (sohbete mesaj eklenmez)
  { const m0 = t.d.querySelectorAll(".aim").length;
    await tik('.pano-tur [data-kbsec="tur|takim"]', 900); await t.durul();
    await tik(".pano [data-kbbeden]", 300); await tik('#sheet [data-kbsec="beden|g:M"]', 900); await t.durul();
    bak("AI: panodan tür (Takım elbise) ve beden (M) seçilir, kombin yerinde kurulur, beden cihazda", t.d.querySelectorAll(".aim").length === m0 && t.w.DIPBU_TEST.ai.durum().kb.stil === "takim" &&
      JSON.parse(t.w.localStorage.getItem("ir-ai-tercih") || "{}").beden.erkek.t.join() === "g:M" && /Beden M/.test((t.d.querySelector(".pano [data-kbbeden]") || {}).textContent || ""), (t.d.querySelector(".pano .kb-sec") || {}).textContent); }
  { const pn = t.w.DIPBU_TEST.ai.pano(); bak("AI (21 Aralık): beden M seçiliyken parça adaylarında bedeni bilinmeyen ürün yok", pn.length > 0 && pn.every(p => p.bilinmez === 0), pn.map(p => p.pc.kategori + ":" + p.bilinmez).join(",")); }
  let ks = t.d.querySelectorAll(".pano .ks");
  const n0 = ks.length;
  bak("AI: kombin panosu en az 3 parça, her birinde ürün", ks.length >= 3 && [...ks].every(k => k.querySelector(".pcard")), [...ks].map(k => (k.querySelector(".pcard") || {}).textContent || "yok").map(s => s.replace(/\s+/g, " ").slice(0, 50)).join(" | "));
  bak("AI: takım parçasında takım elbise", ks[0] && /takım|takim/i.test(ks[0].querySelector(".pcard").textContent));
  bak("AI: toplam fiyat yazıyor", /Toplam/.test(t.d.querySelector(".pano-bas").textContent) && !!t.d.querySelector(".pano-top b"));
  // Mankende gör: kombinin seçili ürünleri (en çok 4, takı/aksesuar yok, fotoğraflı) sabit mankene; sonuç bir sayfada
  bak("AI: Mankende gör düğmesi", !!t.d.querySelector(".pano [data-ksmanken]"));
  await tik("[data-ksmanken]", 300);
  // Sitede de Mankende gör çalışır; girişsiz kişiye önce üye ol ekranı açılır, istek gitmez (manken akışı 5h'de)
  bak("AI: sitede girişsiz Mankende gör üye ol ekranını açıyor, istek gitmiyor", !!t.d.querySelector("#sheet .uyeol-s") && !/pazartesi/i.test(t.d.getElementById("sheet").textContent) && !/uygulamasını indir/.test(t.d.getElementById("sheet").textContent) && mankenIst.length === 0, (t.d.getElementById("sheet") || {}).textContent);
  const mu = t.w.DIPBU_TEST.ai.mankenUrunleri();
  // Giysiler (en çok 6) ve aksesuar türü belli olan takı/aksesuar (şapka, atkı, kemer, kolye, küpe, saat); hangisinin çizileceğine sunucu karar verir
  bak("AI: mankene gidecek parçalar fotoğraflı, giysi ve takım dahil, aksesuar yalnızca bilinen türüyle", mu.length >= 2 && mu.filter(u => !/^(sapka|atki|kemer|kolye|kupe|saat)$/.test(u.rol)).length <= 6 &&
    mu.every(u => /^https:\/\//.test(u.img) && (/^(ust|alt|tek|takim|ceket|dis|ayak|canta)$/.test(u.rol) ? !/^(taki|aksesuar)$/.test(u.k) : /^(taki|aksesuar)$/.test(u.k) && /^(sapka|atki|kemer|kolye|kupe|saat)$/.test(u.rol))) && mu.some(u => u.rol === "takim"), JSON.stringify(mu).slice(0, 240));
  await tik("#sheet [data-close-sheet]", 400);
  const ilk = ks[0].querySelector(".pcard").getAttribute("href");
  await tik('[data-ksgec="0|1"]', 400); await t.durul();
  ks = t.d.querySelectorAll(".pano .ks");
  bak("AI: › ile parça değişiyor", ks[0].querySelector(".pcard") && ks[0].querySelector(".pcard").getAttribute("href") !== ilk && /seçenekten 2\./.test(ks[0].querySelector(".ks-sira").textContent));   // sayaç: "12 seçenekten 2."
  await tik('[data-kskilit="1"]', 200);
  const kilitli = t.d.querySelectorAll(".pano .ks")[1].querySelector(".pcard").getAttribute("href");
  bak("AI: kilit", t.d.querySelectorAll(".pano .ks")[1].classList.contains("kilit"));
  await tik('[data-ksekle="saat"]', 500); await t.durul();
  ks = t.d.querySelectorAll(".pano .ks");
  bak("AI: + Saat ile saat parçası eklendi", ks.length === n0 + 1 && /saat/i.test((ks[n0].querySelector(".pcard") || {}).textContent || ""), ((ks[n0] && ks[n0].querySelector(".pcard")) || {}).textContent);
  /* Düzenle (27 Aralık): kişi, tür, parça ekle, mağaza, bütçe, beden ve mevsim tek pencerede; seçince pencere kapanır */
  { await tik("[data-ksduz]", 300); const sh = t.d.querySelector("#sheet .duz"), var_ = ["[data-kurkim]", ".pano-tur [data-kbsec]", "[data-kbmag]", "[data-kbbutce]", "[data-kbbeden]", "[data-kbmevsim]"].filter(x => !sh || !sh.querySelector(x));
    bak("AI: Düzenle penceresinde kişi, tür, mağaza, bütçe, beden, mevsim var", !!sh && !var_.length, var_.join(", "));
    await tik("#sheet [data-close-sheet]", 400); await tik(".pano-ic + .pano-ed [data-ksarti]", 300);
    const e = t.d.querySelector("#sheet [data-ksekle]"), ad = e && e.dataset.ksekle, say = t.d.querySelectorAll(".pano .ks").length; await tik("#sheet [data-ksekle]", 500); await t.durul();
    bak("AI: ürünlerin altındaki “Parça ekle”den seçilen parça kombine girer, pencere kapanır", t.d.querySelectorAll(".pano .ks").length === say + 1 && !t.d.querySelector("#sheet"), ad + " " + say + " > " + t.d.querySelectorAll(".pano .ks").length);
    const ad2 = t.w.DIPBU_TEST.ai.durum().kb.slotlar.map(x => x.pc.arama).join(); await tik('.pano .ks-cik[data-kssil="' + say + '"]', 500); await t.durul();
    const cikti = t.d.querySelectorAll(".pano .ks").length === say, gb = t.d.querySelector("#toast .toast-geri"); if (gb) gb.click(); await bekle(400); await t.durul();
    { const ts = t.d.getElementById("toast"), n1 = t.d.querySelectorAll(".pano .ks").length; await tik('.pano .ks-cik[data-kssil="' + say + '"]', 5150); const g2 = ts.querySelector(".toast-geri"), solan = ts.classList.contains("eylem") && !ts.classList.contains("show"); if (g2) g2.click(); await bekle(400); await t.durul();
      bak("AI: “Geri al” solarken basılırsa da geri alır", solan && t.d.querySelectorAll(".pano .ks").length === n1, solan + " " + t.d.querySelectorAll(".pano .ks").length + "/" + n1); }
    bak("AI: fotoğraftaki çarpı parçayı hemen çıkarır, “Geri al” yerine koyar", cikti && !!gb && t.w.DIPBU_TEST.ai.durum().kb.slotlar.map(x => x.pc.arama).join() === ad2, cikti + " " + ad2);
    await tik('.pano .ks-cik[data-kssil="' + say + '"]', 500); await t.durul(); }
  await tik('.pano .ks-cik[data-kssil="' + n0 + '"]', 500); await t.durul();
  bak("AI: Değiştir penceresindeki Parçayı çıkar yalnız o parçayı çıkarır, pencere kapanır", t.d.querySelectorAll(".pano .ks").length === n0 && !t.d.querySelector("#sheet"), t.d.querySelectorAll(".pano .ks").length + " / " + n0);
  await tik('[data-ksekle="saat"]', 500); await t.durul();
  await tik("[data-kskaristir]", 500); await t.durul();
  bak("AI: karıştırınca kilitli parça kalır", t.d.querySelectorAll(".pano .ks")[1].querySelector(".pcard").getAttribute("href") === kilitli);
  // Pencere, seçeneklerin mağaza dosyaları inince açılır (en çok 6 sn bekler); test de açılmasını bekler
  await tik('[data-ksdeg="2"]', 1200); for (let i = 0; i < 40 && !t.d.querySelector("#sheet .ksa"); i++) await bekle(200);
  const sec = t.d.querySelectorAll("#sheet .ksa");
  bak("AI: Değiştir sayfası seçeneklerle açılıyor", sec.length >= 6, sec.length + " seçenek");
  bak("AI: pencere açılınca “Seçenekler yükleniyor…” yazısı kalkar", !(t.d.getElementById("toast").classList.contains("show") && /yükleniyor/.test(t.d.getElementById("toast").textContent)));
  const secAd = sec[3] ? sec[3].querySelector("small").textContent : "";
  await (async () => { if (sec[3]) { sec[3].dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await bekle(400); await t.durul(); } })();
  const parcaMetni = i => t.d.querySelectorAll(".pano .ks")[i].textContent;
  bak("AI: seçilen ürün panoya geldi", !!secAd && parcaMetni(2).includes(secAd), secAd + " / " + parcaMetni(2).slice(0, 120));
  /* Tümünü gör (22 Aralık 2026): parçanın kategorisindeki bütün modeller; arama ve tür süzer, seçilen model kombine gelir ve saklanır */
  const secAc = async i => { await tik('[data-ksdeg="' + i + '"]', 600); for (let k = 0; k < 40 && !t.d.querySelector("#sheet [data-kssec]"); k++) await bekle(200); };
  const tumBekle = async () => { for (let k = 0; k < 60 && (!t.d.querySelector("#tum-g [data-tumsecim]") || t.d.querySelector("#tum-g [data-tumbos]")); k++) await bekle(200); };
  await secAc(2); await tik("#sheet [data-kstum]", 300); await tumBekle();
  const tumN = () => +((t.d.getElementById("tum-say") || {}).textContent || "").replace(/ model.*/, "").replace(/\D/g, ""), tum0 = tumN();
  bak("AI: Tümünü gör bütün modelleri açıyor", tum0 > 24 && t.d.querySelectorAll("#tum-g [data-tumsecim]").length >= 20, tum0 + " model");
  const tumTur = t.d.querySelectorAll("#sheet [data-tumtur]");
  if (tumTur[1]) { tumTur[1].dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await tumBekle(); bak("AI: Tümünü gör'de tür süzülüyor", tumN() > 0 && tumN() < tum0, tumN() + " / " + tum0); tumTur[0].dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await tumBekle(); }
  const tq = t.d.getElementById("tum-q"); tq.value = "zzqqxx"; tq.dispatchEvent(new t.w.Event("input", { bubbles: true })); await bekle(500);
  bak("AI: Tümünü gör'de olmayan model açıkça söyleniyor", /bulamadım/.test(t.d.getElementById("tum-say").textContent) && !t.d.querySelector("#tum-g .ksa"));
  tq.value = ""; tq.dispatchEvent(new t.w.Event("input", { bubbles: true })); await bekle(500);
  t.d.querySelector("#sheet [data-tumdaha]").dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await tumBekle();
  const tumK = [...t.d.querySelectorAll("#tum-g [data-tumsecim]")], tumS = tumK[tumK.length - 1], tumAd = tumS.querySelector("small").textContent;
  bak("AI: Daha fazla göster", tumK.length > 24, tumK.length + " kart");
  tumS.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await bekle(400); await t.durul();
  bak("AI: Tümünü gör'den seçilen model kombine geldi", !t.d.querySelector("#sheet.open") && parcaMetni(2).includes(tumAd), tumAd + " / " + parcaMetni(2).slice(0, 120));
  bak("AI: Tümünü gör'den seçilen model saklanıyor", (JSON.parse(t.w.localStorage.getItem("ir-ai") || "{}").kb.slotlar[2] || {}).u && t.d.querySelectorAll(".pano .ks")[1].querySelector(".pcard").getAttribute("href") === kilitli);
  // Tümünü gör'den gelen modelden sonra da öneriler açılır ve kombine uyan bir ürüne dönülür
  await secAc(2); const geriS = t.d.querySelectorAll("#sheet [data-kssec]")[1], geriAd = geriS ? geriS.querySelector("small").textContent : "";
  if (geriS) { geriS.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await bekle(400); await t.durul(); }
  bak("AI: Tümünü gör'den sonra önerilere dönülüyor", !!geriAd && parcaMetni(2).includes(geriAd), geriAd);
  /* Değiştir'de marka karışık gelir: havuzda çok marka varken tek marka pencereyi doldurmaz (koşu ayakkabısının 24 seçeneği Slazenger'dı) */
  for (const [a, c] of [[{ kategori: "ayakkabi", arama: "koşu ayakkabısı", o: "spor" }, "erkek"], [{ kategori: "tisort", arama: "tişört", o: "gunluk" }, "kadin"], [{ kategori: "ayakkabi", arama: "sneaker", o: "gunluk" }, "kadin"]]) {
    const r = t.w.DIPBU_TEST.ai.secenekler(a, c), m = {}; r.l.forEach(b => { m[b] = (m[b] || 0) + 1; }); const en = Math.max(...Object.values(m));
bak("AI: Değiştir markaları karışık: " + c + " " + a.arama, r.esMarka < 6 || (Object.keys(m).length >= 6 && en <= r.l.length / 2), Object.keys(m).length + " marka, en çok " + en + "/" + r.l.length + ", eşit uyanlarda " + r.esMarka);
    // Marka çeşidi uyumun önüne geçmez: liste uyum sırasında ve en uygun ürünlerden
    bak("AI: Değiştir'de önce kombine uyum: " + c + " " + a.arama, r.uy.length > 0 && r.uy.every((u, i) => (!i || u <= r.uy[i - 1]) && u >= r.enUygun[Math.min(i + 1, r.enUygun.length - 1)]), r.uy.join(","));
  }
  // "Tüm … modelleri" yazısı gelen ürünlerle aynı: etekte elbise, kemerde başka aksesuar yazmaz ve gelmez
  for (const [k, a, c, ad, re] of [["elbise", "midi etek", "kadin", "etek", /^elbise\|etek$/], ["elbise", "elbise", "kadin", "elbise", /^elbise\|(?!etek)/], ["aksesuar", "kemer", "erkek", "kemer", /^aksesuar\|kemer$/], ["aksesuar", "atkı", "kadin", "atkı", /^aksesuar\|atki$/],
    ["taki", "saat", "erkek", "saat", /^taki\|saat$/], ["taki", "kolye", "kadin", "kolye", /^taki\|kolye$/], ["mont", "kaban", "kadin", "mont ve kaban", /^mont\|/], ["bot", "çizme", "kadin", "bot ve çizme", /^bot\|/], ["spor", "tayt", "kadin", "spor alt giyim", /^spor\|(tayt|sort|esofman)$/],
    ["spor", "spor tişört", "erkek", "spor üst giyim", /^spor\|(ust|sutyen)$/], ["pantolon", "jean", "erkek", "alt giyim", /^(pantolon|spor)\|/], ["pantolon", "şort", "erkek", "alt giyim", /^(pantolon|spor)\|/], ["gomlek", "gömlek", "erkek", "gömlek", /^gomlek\|/], ["canta", "omuz çantası", "kadin", "çanta", /^canta\|/]]) {
    const r = t.w.DIPBU_TEST.ai.tum({ kategori: k, arama: a }, c), y = Object.keys(r.m).filter(x => !re.test(x));
    bak("AI: Tümünü gör yazısı ve ürünleri aynı tür: " + a, r.ad === ad && Object.keys(r.m).length > 0 && !y.length, r.ad + " · " + JSON.stringify(r.m)); }
  // Kombini kaydet: Favoriler → Kombinler'de ayrı kayıt, ürün favorilerine karışmaz
  const favOnce = [...JSON.parse(t.w.localStorage.getItem("ir-like") || "[]")].length;
  await tik("[data-kskaydet]", 300);
  const kayit = JSON.parse(t.w.localStorage.getItem("ir-kombinler") || "[]");
  bak("AI: kombin kaydedildi, ürün favorilerine eklenmedi", kayit.length === 1 && kayit[0].slotlar.length === n0 + 1 && kayit[0].slotlar.every(x => x.u && x.n) && JSON.parse(t.w.localStorage.getItem("ir-like") || "[]").length === favOnce, kayit.length + " kayıt");
  // Sayfa yenilense de kombinin ortamı ve kayıt bağı kalır (eskiden yalnızca başlık ve parçalar saklanıyordu)
  const saklanan = JSON.parse(t.w.localStorage.getItem("ir-ai") || "{}").kb || {};
  bak("AI: kombinin ortamı, etkinliği ve kayıt kimliği saklanıyor", saklanan.ortam === "resmi" && saklanan.k === "mezuniyet" && saklanan.kid === kayit[0].id, JSON.stringify({ o: saklanan.ortam, k: saklanan.k, kid: saklanan.kid }));
  { const dg = () => t.d.querySelector("[data-kskaydet]").getAttribute("aria-pressed"), kl = () => JSON.parse(t.w.localStorage.getItem("ir-kombinler") || "[]"), S = [dg() + kl().length];
    await tik("[data-kskaydet]", 300); S.push(dg() + kl().length); { const g = t.d.querySelector("#toast .toast-geri"); if (g) g.click(); } await bekle(300); S.push(dg() + kl().length);
    bak("AI: kayıtlı kombinde yer imine yeniden basınca favorilerden çıkar, “Geri al” geri koyar", S.join() === "true1,false0,true1" && kl()[0].id === kayit[0].id, S.join());
    await tik("[data-kskaydet]", 300); for (let i = 0; i < 3; i++) await tik("[data-kskaydet]", 200); bak("AI: art arda basınca kopya birikmez", kl().length === 1, kl().length + ""); }
  // takip mesajı: ceketi kahverengi yap → takım elbisede takımın kendisi kahverengi olur; modele gitmez, ortam ve kilit korunur
  const ta = t.d.getElementById("aiq"); ta.value = "ceketi kahverengi yap"; ta.closest("form").dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true }));
  await bekle(900); await t.durul();
  ks = t.d.querySelectorAll(".pano .ks");
  const kbK = t.w.DIPBU_TEST.ai.durum().kb, tk = kbK.slotlar.find(s => s.pc.kategori === "takim");
  bak("AI: \"ceketi kahverengi yap\" modele gitmeden takımı kahverengi yaptı", istekler.length === 0 && tk && tk.pc.renk === "kahve" && /kahverengi/.test(tk.pc.arama) && ks.length === n0 + 1, (tk ? tk.pc.arama : "takım yok") + " · " + istekler.length + " model isteği");
  bak("AI: değişiklikte ortam resmi kalıyor, kilitli gömlek kilitli", kbK.ortam === "resmi" && [...ks].some(k => k.classList.contains("kilit")) && t.w.DIPBU_TEST.ai.pano().filter(p => !/^(taki|aksesuar)$/.test(p.pc.kategori)).every(p => !p.n || ["resmi", "sik"].includes(p.ts[1])), kbK.ortam);
  bak("AI: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
  // tek ürün
  await tik("[data-aiyeni]", 200);
  const ta2 = t.d.getElementById("aiq"); ta2.value = "1.500 TL altı siyah bot"; ta2.closest("form").dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true }));
  await bekle(200);
  bak("AI: tek üründe de cinsiyet sorulur, bütçe sorulmaz", /Kimin için/.test(metin(t.d)));
  await tik('[data-aicev^="cins|kadin"]', 900); await t.durul();
  bak("AI: tek ürün araması ürün ızgarası ve Hepsini gör", t.d.querySelectorAll(".ai-grid .pcard").length >= 4 && /Hepsini gör/.test(metin(t.d)), t.d.querySelectorAll(".ai-grid .pcard").length + " kart");
  bak("AI: JS hatası yok (2)", t.hatalar.length === 0, t.hatalar.join(" · "));
  t.w.close();
  // fotoğraf: numaralı işaretler ve kombine çevirme
  const once2 = w => { w.DIPBU_TEST = {}; w.fetch = async () => { await new Promise(r => setTimeout(r, 200)); return { ok: true, json: async () => ({ ozet: "Rahat bir günlük kombin — açık mavi kot pantolon, yeşil triko ve siyah ayakkabı.", cinsiyet: "kadin",
    parcalar: [{ kategori: "pantolon", renk: "mavi", arama: "açık mavi kot pantolon", x: 50, y: 62 }, { kategori: "triko", renk: "yesil", arama: "yeşil triko", x: 50, y: 30 }, { kategori: "ayakkabi", renk: "siyah", arama: "siyah ayakkabı", x: -1, y: -1 }] }) }; }; };
  const f = await ac("/kombin", once2);
  f.w.DIPBU_TEST.kombin(); await bekle(1500); await f.durul();
  bak("foto: tek parça açık, görselin üstünde tür etiketi yok", [...f.d.querySelectorAll(".kmb-p")].filter(b => !b.hidden).length === 1 && !f.d.querySelector(".kmb .ks-ne"));
  { const c2 = f.d.querySelector('.kmb-cip[data-kmbgit="1"]'); if (c2) c2.dispatchEvent(new f.w.MouseEvent("click", { bubbles: true })); await bekle(100); await f.durul(); }
  bak("foto: parça seçince yalnız onun ürünleri görünüyor, noktası seçili", [...f.d.querySelectorAll(".kmb-p")].filter(b => !b.hidden).map(b => b.id).join() === "kmbp-1" && [...f.d.querySelectorAll(".kmb-no.on")].map(b => b.dataset.kmbgit).join() === "1");
  bak("foto: işaretler ve parça sekmeleri", f.d.querySelectorAll(".kmb-no").length === 3 && f.d.querySelectorAll(".kmb-cip").length === 3, [...f.d.querySelectorAll(".kmb-no")].map(b => b.getAttribute("style")).join(" "));
  const p0 = f.d.querySelector("#kmbp-0");
  bak("foto: kot pantolon bölümünde şort yok", p0 && p0.querySelectorAll(".pcard").length >= 4 && ![...p0.querySelectorAll(".pcard")].some(a => /şort|bermuda/i.test(a.textContent)), p0 ? [...p0.querySelectorAll(".pcard")].slice(0, 4).map(a => a.textContent.replace(/\s+/g, " ").slice(0, 40)).join(" | ") : "");
  bak("foto: bekleme yazıları LookFoundMe'nin yazıları değil", !/Fotoğraftaki parçaları buluyoruz|Renkleri ve stili okuyoruz|Bütün markalarımızda arıyoruz/.test(fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8")));
  f.d.querySelector("[data-kmbkur]").dispatchEvent(new f.w.MouseEvent("click", { bubbles: true })); await bekle(800); await f.durul();
  bak("foto: Bu parçalarla kombin kur → AI panosu", /\/ai$|#\/ai$/.test(f.w.location.pathname + f.w.location.hash) && f.d.querySelectorAll(".pano .ks").length === 3, f.w.location.pathname + f.w.location.hash);
  bak("foto: JS hatası yok", f.hatalar.length === 0, f.hatalar.join(" · "));
  f.w.close();
  // "Şık" kombindeki jean ve sandalet: kombinin ortamı parçayı elemez (0 ürün çıkıyordu); bulunan ürün yine jean ve terlik/sandalettir
  const fs2 = await ac("/kombin", w => { w.DIPBU_TEST = {}; w.fetch = async () => ({ ok: true, json: async () => ({ ozet: "Günlük şık kadın kombin \u2014 beyaz kare yakalı bluz, mavi dar paça jean ve bej sandalet.", cinsiyet: "kadin",
    parcalar: [{ kategori: "bluz", renk: "beyaz", arama: "beyaz kare yakalı bluz" }, { kategori: "pantolon", renk: "mavi", arama: "mavi dar paça jean" }, { kategori: "ayakkabi", renk: "bej", arama: "bej sandalet" }] }) }); });
  fs2.w.DIPBU_TEST.kombin(); await bekle(1500); await fs2.durul();
  bak("foto: şık kombinde jean ve sandalet de bulunuyor", fs2.d.querySelectorAll(".kmb-cip").length === 3 && ["#kmbp-1", "#kmbp-2"].every(q => fs2.d.querySelectorAll(q + " .pcard").length >= 3) && [...fs2.d.querySelectorAll("#kmbp-1 .pcard")].every(a => /jean|denim|kot/i.test(a.textContent)), [...fs2.d.querySelectorAll(".kmb-p")].map(b => b.querySelectorAll(".pcard").length).join(","));
  bak("foto: JS hatası yok (şık)", fs2.hatalar.length === 0, fs2.hatalar.join(" · "));
  fs2.w.close();
  // Home: Dipbu onaylı
  const h = await ac("/ev");
  bak("Home: Dipbu onaylı düğmesi", [...h.d.querySelectorAll(".lbar .lb")].some(b => /Dipbu onaylı/.test(b.textContent)), [...h.d.querySelectorAll(".lbar .lb")].map(b => b.textContent).join(","));
  h.w.close();
  const h2 = await ac("/ev?d=1"); await h2.durul();
  bak("Home: Dipbu onaylı listesi (ya da ölçüm açıklaması)", h2.kart() > 0 || /ölçüyoruz/.test(metin(h2.d)), h2.kart() + " kart · " + metin(h2.d).slice(0, 0));
  h2.w.close();
  const a = await ac("/");
  bak("ana sayfa: Dipbu AI şeridi", !!a.d.querySelector(".ai-serit a[href$='ai']") && !!a.d.querySelector(".ai-serit [data-foto]"));
  a.w.close();
  // Favoriler → Kombinler: kayıtlı kombinler listelenir, açılınca panoda kurulur, silinebilir
  await (async () => {
    const KAYIT = [{ id: "dnm1", t: "Sade mezuniyet kombini", cins: "erkek", butce: 0, at: Date.now(), slotlar: [{ pc: { kategori: "takim", renk: "lacivert", arama: "lacivert takım elbise", ana: true }, kilit: false, u: "", n: "Takım", f: 4000 }, { pc: { kategori: "gomlek", renk: "beyaz", arama: "beyaz klasik gömlek", ana: true }, kilit: true, u: "", n: "Gömlek", f: 900 }] },
      { id: "dnm2", t: "Hafta sonu kombini", cins: "kadin", butce: 0, at: Date.now() - 864e5, slotlar: [{ pc: { kategori: "tisort", renk: "beyaz", arama: "beyaz tişört", ana: true }, kilit: false, u: "", n: "Tişört", f: 500 }] }];
    const onceF = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-kombinler", JSON.stringify(KAYIT)); };
    const f = await ac("/favoriler?s=kombin", onceF);
    bak("Favoriler: Kombinler bölümü ayrı, iki kayıtlı kombin kart olarak", /Kombinler/.test(metin(f.d)) && f.d.querySelectorAll(".kk-kart").length === 2 && !f.d.querySelector(".pgrid .pcard"), f.d.querySelectorAll(".kk-kart").length + " kart");
    const sil = f.d.querySelector('[data-kmbsil="dnm2"]'); if (sil) { sil.dispatchEvent(new f.w.MouseEvent("click", { bubbles: true })); await bekle(300); }
    bak("Favoriler: kombin silinince listeden kalkıyor", f.d.querySelectorAll(".kk-kart").length === 1 && JSON.parse(f.w.localStorage.getItem("ir-kombinler")).length === 1);
    const ac2 = f.d.querySelector('[data-kmbac="dnm1"]'); if (ac2) { ac2.dispatchEvent(new f.w.MouseEvent("click", { bubbles: true })); await bekle(900); await f.durul(); }
    bak("Favoriler: kombini aç → AI panosunda iki parça, kilit korunmuş", /\/ai$/.test(f.w.location.pathname) && f.d.querySelectorAll(".pano .ks").length === 2 && f.d.querySelectorAll(".pano .ks.kilit").length === 1, f.w.location.pathname + " " + f.d.querySelectorAll(".pano .ks").length);
    bak("Favoriler: JS hatası yok", f.hatalar.length === 0, f.hatalar.join(" · "));
    f.w.close();
    // Önceden birikmiş kopyalar (27 Aralık 2026): aynı ürünler tek kart olur, manken görseli kaybolmaz; bir ürünü farklı ya da ürünü eksik kombin kalır
    const sl = (...l) => l.map(u => ({ pc: { kategori: "tisort", renk: "", arama: "tişört" }, kilit: false, u, n: "Ü" + u, f: 100 })), KK = (id, at, slotlar, ek) => Object.assign({ id, t: id, cins: "kadin", butce: 0, at, slotlar }, ek);
    const g = await ac("/favoriler?s=kombin", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-kombinler", JSON.stringify([KK("c3", 30, sl("a", "b")), KK("c2", 20, sl("b", "a"), { mnk: { resim: "https://dipbu.app/m.png" } }), KK("c1", 10, sl("a", "b")), KK("d1", 9, sl("a", "c")), KK("e1", 8, sl("a", "")), KK("e2", 7, sl("a", ""))])); });
    const gi = [...g.d.querySelectorAll("[data-kmbsil]")].map(b => b.dataset.kmbsil).join(), kap = g.d.querySelectorAll(".kk-mnk img").length;
    bak("Favoriler: birikmiş aynı kombinler tek görünür, farklı kombin silinmez", gi === "c3,d1,e1,e2" && kap === 1, gi + " kapak " + kap); g.w.close();
  })();
  // Kadın düğün kombini: çanta parçasında el/omuz çantası (okul, kalem, beslenme, sırt çantası değil); kartta önerilen parça yazıyor
  await (async () => {
    const PLANK = { niyet: "kombin", cinsiyet: "kadin", butce: 0, baslik: "Yaz düğünü kombini", parcalar: [{ kategori: "elbise", renk: "pembe", arama: "pembe çiçekli elbise", ana: true }, { kategori: "ayakkabi", renk: "bej", arama: "bej topuklu ayakkabı", ana: true }, { kategori: "canta", renk: "beyaz", arama: "beyaz el çantası", ana: false }, { kategori: "canta", renk: "siyah", arama: "siyah çanta", ana: false }], arama: "", cevap: "Düğün için hazırladım.", oneriler: [] };
    const onceK = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async (u) => /asistan/.test(String(u)) ? { ok: true, json: async () => JSON.parse(JSON.stringify(PLANK)) } : { ok: false, json: async () => ({}) }; };
    const k = await ac("/ai", onceK);
    const ta = k.d.getElementById("aiq"); ta.value = "yaz düğünü için kombin"; ta.closest("form").dispatchEvent(new k.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(400);
    const c = k.d.querySelector('[data-kurkim="kadin"]'); if (c) { c.dispatchEvent(new k.w.MouseEvent("click", { bubbles: true })); await bekle(900); }
    await k.durul();
    const ks = [...k.d.querySelectorAll(".pano .ks")], ad = i => ((ks[i] && ks[i].querySelector(".pcard")) || {}).textContent || "";
    // Modelin ikinci çantası ("siyah çanta") düşer: bir kombinde tek çanta
    bak("AI kombin: el çantası istenince el ya da omuz çantası, okul/kalem/beslenme/sırt çantası değil; ikinci çanta yok", ks.length === 3 && /el çanta|clutch|portföy|abiye|tote|omuz|çapraz/i.test(ad(2)) && !/sırt|kalem|beslenme|okul|valiz|bel çanta|laptop|evrak/i.test(ad(2)), ks.length + " parça · " + ad(2).slice(0, 80));
    bak("AI kombin: önerilen parça kartın başlığında yazıyor, fotoğrafta etiket yok", ks.length >= 3 && ks.every(x => !x.querySelector(".pcard .ks-ne") && (x.querySelector(".ks-ust b") || {}).textContent) && /elbise/i.test(ks[0].querySelector(".ks-ust b").textContent), ks.map(x => (x.querySelector(".ks-ust b") || {}).textContent + (x.querySelector(".pcard .ks-ne") ? " [etiket var]" : "")).join(", "));
    const turler = ks.map(x => (x.querySelector(".pcard .ks-tur") || {}).textContent || "");
    bak("AI kombin: her kartta parçanın türü yazıyor (manken fotoğrafında hangi parça olduğu belli)", turler.length === ks.length && turler[0] === "Elbise" && /ayakkabı|sandalet|terlik|babet|loafer|sneaker/i.test(turler[1]) && /çanta/i.test(turler[2]), turler.join(", "));
    bak("AI kombin: JS hatası yok", k.hatalar.length === 0, k.hatalar.join(" · "));
    k.w.close();
  })();
  // Kategoriler: büyük kategori karoları, kategori görselleri (ürün fotoğrafı değil)
  await (async () => {
    const k = await ac("/kategoriler");
    const kt = [...k.d.querySelectorAll(".kt-izgara a.kt")];
    bak("Kategoriler: karolar kategori görselleriyle", kt.length >= 10 && kt.filter(a => /\/assets\/kat\/[a-z]+\.webp/.test((a.querySelector("img") || {}).getAttribute ? a.querySelector("img").getAttribute("src") : "")).length >= kt.length - 2 && kt.every(a => a.querySelector(".kt-ad") && a.querySelector(".kt-ok")), kt.length + " karo");
    const eksik = kt.map(a => (a.querySelector("img") || { getAttribute: () => "" }).getAttribute("src")).filter(Boolean).map(v => v.split("?")[0]).filter(v => !fs.existsSync(path.join(ROOT, v)));
    bak("Kategoriler: karo görsel dosyaları var", eksik.length === 0, eksik.join(", "));
    k.w.close();
  })();
  /* Elbise mi pantolon mu (22 Aralık 2026): başlığın altındaki sıra; seçilmezse kombin aynı kalır, seçilince o türle yerinde kurulur */
  { const e = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) }); });
    const tikE = async (sec, ms) => { const el = e.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new e.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 150); return true; };
    const sor = async (yazi, kim) => { await tikE("[data-aiyeni]", 300); const q = e.d.getElementById("aiq"); q.value = yazi; q.closest("form").dispatchEvent(new e.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(400);
      if (e.d.querySelector("[data-kurkim]")) { await tikE('[data-kurkim="' + kim + '"]', 900); } await e.durul(); };
    const parca = () => e.w.DIPBU_TEST.ai.pano().filter(p => p.n).map(p => p.pc.kategori + ":" + e.w.DIPBU_TEST.ai.rol(p.pc)), secili = () => [...e.d.querySelectorAll(".pano-tur .on")].map(b => b.textContent).join();
    { await sor("erkek için topuklu olmasın davet kombini", "erkek"); await tikE('.pano [data-kurkim="kadin"]', 900); await e.durul(); const l = e.w.DIPBU_TEST.ai.gercek(), D = e.w.DIPBU_TEST.ai.durum();
      bak("AI: Düzenle'den kişi değişince yazılan şart korunur (“topuklu olmasın”)", D.kb.cins === "kadin" && l.length >= 2 && !l.some(p => p.tur === "topuklu" || /topuklu|stiletto/.test(p.ad)), D.kb.cins + " " + l.map(p => p.ad.slice(0, 24)).join(" | ")); }
    await sor("günlük kombin", "kadin");
    const sira = [...e.d.querySelectorAll(".pano-tur button")].map(b => b.textContent).join();
    bak("AI tür: kadın günlük kombinde Elbise, Pantolon, Etek; o anki tür seçili", sira === "Elbise,Pantolon,Etek" && secili() === "Pantolon", sira + " · seçili " + secili());
    for (const [v, ad, uyar] of [["elbise", "Elbise", l => l.includes("elbise:tek") && !l.some(x => /:(ust|alt)$/.test(x))], ["etek", "Etek", l => l.includes("elbise:alt") && l.some(x => /:ust$/.test(x))], ["pantolon", "Pantolon", l => l.includes("pantolon:alt") && l.some(x => /:ust$/.test(x)) && !l.some(x => /^elbise/.test(x))]]) {
      await tikE('.pano-tur [data-kbsec="tur|' + v + '"]', 900); await e.durul(); const l = parca();
      bak("AI tür: " + ad + " seçilince kombin " + ad.toLocaleLowerCase("tr-TR") + " ile kurulur", uyar(l) && l.some(x => /:ayak$/.test(x)) && secili() === ad, l.join(" ") + " · seçili " + secili()); }
    await sor("spor kombin", "kadin"); bak("AI tür: spor kombinde tür sırası yok", !!e.d.querySelector(".pano .ks") && !e.d.querySelector(".pano-tur"));
    await sor("kırmızı elbiseyle akşam yemeği kombini", "kadin"); bak("AI tür: giysiyi kendisi yazana tür sırası çıkmaz", !!e.d.querySelector(".pano .ks") && !e.d.querySelector(".pano-tur"));
    /* Söylenen seçim uygulanır, uygulanamayan panoda yazılır (22 Aralık 2026: 846 kombinin çoğunda yazılan mağaza, marka, bütçe, beden sessizce atlanıyordu) */
    const G = () => e.w.DIPBU_TEST.ai.gercek(), nt = () => [...e.d.querySelectorAll(".pano .qnot")].map(x => x.textContent).join(" / "), yaz = l => l.map(p => p.arama + ":" + p.s + ":" + p.ad.trim().slice(0, 24)).join(" | ") + " · not " + nt(), tam = l => (l.some(p => p.rol === "ayak") || (e.w.DIPBU_TEST.ai.durum().kb.magS && /mağazasında uygun ayakkabı yok/.test(nt()))) && (l.some(p => /^(tek|takim)$/.test(p.rol)) || (l.some(p => p.rol === "ust") && l.some(p => p.rol === "alt")));
    for (const kim of ["kadin", "erkek", "cocuk-kiz", "cocuk-erkek"]) { await sor("flodan günlük kombin", kim); const l = G();
      bak("AI seçim: FLO yazınca kombin FLO'dan · " + kim, tam(l) && l.filter(p => /^(ust|alt|tek|takim|ayak)$/.test(p.rol)).every(p => p.s === "flo") && (l.every(p => p.s === "flo") || /FLO/.test(nt())), yaz(l)); }
    for (const [q, kim, ad, uyar] of [
      ["Koton'dan günlük kombin", "kadin", "bütün parçalar o mağazadan", l => l.every(p => p.s === "koton")],
      ["nike spor kombin", "erkek", "yazılan marka", l => l.every(p => p.b.includes("nike")) || /Nike/.test(nt())],
      ["adidas ayakkabı ile spor kombin", "kadin", "yalnız o parçanın markası", l => l.some(p => p.rol === "ayak" && p.b === "adidas")],
      ["3000 TL'ye günlük kombin", "kadin", "yazılan tutar bütçedir ve aşılmaz", l => e.w.DIPBU_TEST.ai.durum().kb.butce === 3000 && l.reduce((t, p) => t + p.f, 0) <= 3000],
      ["XL beden günlük kombin", "erkek", "o bedende olmayan parça yazılır", l => l.every(p => p.beden !== false) || /beden/i.test(nt())],
      ["6 yaş günlük kombin", "cocuk-erkek", "yaşa uymayan parça yazılır", l => l.every(p => p.yas !== false) || /6 yaş/.test(nt())],
      ["topuklu olmasın davet kombini", "kadin", "topuklu gelmez", l => !l.some(p => p.tur === "topuklu" || /topuklu|stiletto/.test(p.ad))],
      ["elbise istemiyorum düğün için kombin", "kadin", "elbise gelmez", l => !l.some(p => p.rol === "tek")],
      ["ceketsiz iş kombini", "erkek", "iş kombini, ceketsiz", l => e.w.DIPBU_TEST.ai.durum().kb.ortam === "resmi" && !l.some(p => p.rol === "ceket" || p.rol === "takim")],
      ["zara kombini", "kadin", "olmayan mağaza söylenir", () => /Zara Dipbu’da yok/.test(nt())]]) {
      await sor(q, kim); const l = G(); bak("AI seçim: " + q + " · " + ad, tam(l) && uyar(l), yaz(l)); }
    // Kurulmuş kombine sonradan yazılan seçim
    const ekle = async yazi => { const q = e.d.getElementById("aiq"); q.value = yazi; q.closest("form").dispatchEvent(new e.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(600); await e.durul(); };
    await sor("günlük kombin", "kadin");
    for (const [q, ad, uyar] of [["koton'dan olsun", "mağaza değişir", l => l.every(p => p.s === "koton")], ["jean olmasın", "yerine başka alt gelir", l => !l.some(p => /\b(jean|kot|denim)\b/.test(p.ad))], ["elbise istiyorum", "elbiseyle kurulur", l => l.some(p => p.rol === "tek")]]) {
      await ekle(q); const l = G(); bak("AI seçim (kurulmuş kombinde): " + q + " · " + ad, tam(l) && uyar(l), yaz(l)); }
    bak("AI tür: JS hatası yok", !e.hatalar.length, e.hatalar.join(" | ")); }
  // Dipbu AI'a ulaşılamazsa (günlük sınır): kombin kendi kurallarımızla, ürün araması kendi motorumuzla; boş ekran yok
  const onceH = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async (u) => /asistan/.test(String(u)) ? { ok: false, status: 503, json: async () => ({ hata: "Dipbu AI bugünlük doldu. Yarın yeniden dene; bu arada aramayı kullanabilirsin." }) } : { ok: false, json: async () => ({}) }; };
  const y = await ac("/ai", onceH);
  const tikY = async (sec, ms) => { const el = y.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 150);
    return true; };
  await tikY('[data-aigonder="Sade bir mezuniyet kombini"]', 200); await tikY('[data-kurkim="erkek"]', 900); await y.durul();
  await tikY('.pano-tur [data-kbsec="tur|takim"]', 900); await y.durul();
  const yks = y.d.querySelectorAll(".pano .ks");
  const yN = yks.length;
  bak("AI sınırı: kombin kendi kurallarımızla kuruluyor (takım elbise, gömlek, ayakkabı), hata yazmıyor", yks.length >= 3 && /takım|takim/i.test((yks[0].querySelector(".pcard") || {}).textContent || "") && !/bugünlük doldu|bu arada aramayı/.test(metin(y.d)), yks.length + " parça · " + ((yks[0] && yks[0].querySelector(".pcard")) || {}).textContent);
  const yta = y.d.getElementById("aiq"); yta.value = "daha ucuz olsun"; yta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(900);
  bak("AI sınırı: kombindeki değişiklik isteğinde kombin yerinde kalıyor", y.d.querySelectorAll(".pano .ks").length === yN && !y.d.querySelector(".ai-grid"));
  const ytaS = y.d.getElementById("aiq"); ytaS.value = "saat ekle"; ytaS.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(900); await y.durul();
  const yks2 = y.d.querySelectorAll(".pano .ks");
  bak("AI sınırı: \"saat ekle\" kendi kurallarımızla ekleniyor", yks2.length === yN + 1 && /saat/i.test(((yks2[yN] && yks2[yN].querySelector(".pcard")) || {}).textContent || ""), yks2.length + " parça");
  const yta2 = y.d.getElementById("aiq"); yta2.value = "siyah deri bot"; yta2.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(900); await y.durul();
  bak("AI sınırı: ürün isteği kendi arama motorumuzla listeleniyor", y.d.querySelectorAll(".ai-grid .pcard").length >= 4, y.d.querySelectorAll(".ai-grid .pcard").length + " kart");
  const yta3 = y.d.getElementById("aiq"); yta3.value = "bana bir sürpriz yap"; yta3.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(900); await y.durul();
  bak("AI sınırı: anlaşılmayan istekte (model de yokken) yol gösteren cümle", /tam anlayamadım/.test(metin(y.d)), metin(y.d).slice(-160));
  bak("AI sınırı: JS hatası yok", y.hatalar.length === 0, y.hatalar.join(" · "));
  y.w.close();
  } });
  // 5b) Dipbu AI senaryo matrisi: her etkinlikte (iş, düğün, taziye, spor, kamp, yaz, kış…) kadın, erkek, kız ve erkek çocuk için
  // kurulan kombinin her parçası ortama uyar. İki yol denenir: yerel kurallar (AI'a ulaşılamadığında) ve bilerek hatalı plan yazan model.
  bolum(190, async () => { if (katVar) {
    const IZIN = { resmi: ["resmi", "sik"], sik: ["sik", "resmi", "gunluk"], gunluk: ["gunluk", "sik", "spor"], spor: ["spor"] };
    // Slazenger bütün montlarına "Mont & Kaban" yazar: şişme mont spordur (uygulama da öyle sayar), kumaş kaban değildir
    const YASAK = { resmi: /\b(esofman|sweat|sweatshirt|kapusonlu|hoodie|jogger|tayt|legging|sort|sneakers?|kosu|running|training|antrenman|track|terlik|sandalet|krampon|sirt cantasi|bel cantasi|spor cantasi|denim|jean|tisort|t shirt|pijama|hamile)\b/,
      spor: /\b(blazer|kumas pantolon|klasik gomlek|jean|denim|topuklu|stiletto|loafer|babet|el cantasi|abiye|saten|kravat|takim elbise|elbise|etek|chino|oxford|pijama|hamile|(?<!\bsisme\b.*\bmont )kaban|palto)\b/,
      sik: /\b(esofman|jogger|tayt|legging|kosu|running|training|antrenman|track|krampon|terlik|spor cantasi|pijama|hamile)\b/, gunluk: /\b(abiye|smokin|kravat|takim elbise|pijama|hamile)\b/ };
    const ROL = { gomlek: "ust", tisort: "ust", bluz: "ust", triko: "ust", sweat: "ust", pantolon: "alt", elbise: "tek", takim: "takim", ayakkabi: "ayak", bot: "ayak" };
    { // Pantolon türü: örme pantolon "Kumaş pantolon" yazılmaz (Dagi, 27 Aralık 2026)
      const js = fs.readFileSync(path.join(__dirname, "..", "assets", "app.js"), "utf8"), i = js.indexOf("  const SPOR_MARKA ="), k = js.indexOf("  const urunTS =", i);
      const T = new Function(js.slice(i, k) + ";return turStil")(), yanlis = [["gri melanj yan serit detayli bol paca pantolon", "dagi", "orme"], ["siyah pantolon", "dagi", "orme"], ["siyah keten lyocell karisimli dokuma pantolon", "dagi", "kumas"],
        ["kadin yumusak dokulu ispanyol paca triko pantolon", "koton", "orme"], ["kadin bol paca pantolon", "koton", ""], ["kadin duz bol paca kumas pantolon", "koton", "kumas"], ["kadin pileli palazzo pantolon", "koton", "kumas"],
        ["yun karisimli kumas pantolon", "ms", "kumas"], ["kadin ispanyol paca pantolon flare jeans", "koton", "jean"], ["siyah jogger pantolon", "dagi", "esofman"], ["gri kumas pantolon", "", "kumas"]]
        .filter(([a, m, b]) => T("pantolon", a, a + " " + m)[0] !== b).map(([a, m]) => a + " → " + T("pantolon", a, a + " " + m).join("/"));
      bak("pantolon türü: örme pantolon kumaş pantolon sayılmaz, resmi kombine girmez", !yanlis.length && T("pantolon", "gri melanj bol paca pantolon", "dagi")[1] === "gunluk", yanlis.join(" · ")); }
    let mod = null;   // null: AI'a ulaşılamıyor (yerel kurallar); nesne: modelin (hatalı) planı
    const once = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async (u) => /asistan/.test(String(u))
      ? (mod ? { ok: true, json: async () => JSON.parse(JSON.stringify(mod)) } : { ok: false, status: 503, json: async () => ({ hata: "Dipbu AI bugünlük doldu." }) }) : { ok: false, json: async () => ({}) }; };
    const y = await ac("/ai", once);
    const tikY = async (sec, ms) => { const el = y.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200);
      return true; };
    const dene = async (q, cins, ortam, plan) => {
      mod = plan || null; y.w.DIPBU_TEST.modelZorla = !!plan;   // hatalı model planı denemesinde istek modele gitsin (kendi kurallarımız anlasa da)
      await tikY("[data-aiyeni]", 100);
      const ta = y.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(250);
      await tikY('[data-kurkim="' + cins + '"]', 600); await y.durul();
      const kb = y.w.DIPBU_TEST.ai.durum().kb, pano = y.w.DIPBU_TEST.ai.pano(), izin = IZIN[ortam], h = [];
      if (!kb || kb.ortam !== ortam) h.push("ortam " + (kb && kb.ortam));
      const kiz = cins === "cocuk-kiz", oglan = cins === "cocuk-erkek";
      pano.forEach(p => {
        if (!p.n) { h.push("boş:" + p.pc.arama); return; }
        if (plan && p.pc.o === "") return;   // kullanıcının açıkça istediği parça (ör. takım elbiseyle sneaker) ortam süzgecinden geçmez
        // "Mont & Kaban" mağazanın kategori adıdır (Slazenger şişme montu); tek başına "kaban" ve "palto" yine yasak
        p.adaylar.forEach(([a, ts, , tx, rk], i) => {
          const neden = !izin.includes(ts[1]) ? "stil " + ts.join("/") : YASAK[ortam].test(a.replace(/\bmont kaban\b/g, "mont")) ? "yasak" :
            ortam === "resmi" && p.pc.kategori === "pantolon" && /\b(melanj|kaskorse|ribli|sardonlu|interlok|triko)\b/.test(a) && !/\b(kumas pantolon|klasik|yun|yunlu|krep)\b/.test(a) ? "örme pantolon" : kiz && /\berkek\b/.test(tx) ? "erkek ürünü" :
            oglan && (/\b(kiz|fiyonk|fiyonklu|firfirli|tutu|elbise|etek)\b/.test(a) || /\bkiz\b/.test(tx) || (rk & (1 << 9)) || (rk && !(rk & ~((1 << 9) | (1 << 10))))) ? "kız ürünü" : "";
          if (neden) h.push((i ? "aday " : "") + "[" + p.pc.arama + "] " + a.slice(0, 44) + " (" + neden + ")");
        });
      });
      const roller = new Set(pano.map(p => p.pc.kategori === "spor" ? (/tayt|esofman|alti|sort/.test(p.pc.arama) ? "alt" : "takim") : ROL[p.pc.kategori]));
      if (!roller.has("ayak") || !(roller.has("tek") || (roller.has("takim") && roller.has("ust")) || (roller.has("ust") && roller.has("alt")))) h.push("eksik rol: " + pano.map(p => p.pc.kategori).join(","));
      if (["elbise", "takim"].filter(c => pano.some(p => p.pc.kategori === c)).length === 2 || (roller.has("tek") && (roller.has("ust") || roller.has("alt")))) h.push("çakışan parçalar: " + pano.map(p => p.pc.kategori).join(","));
      // Taziyede renk koyu, parça sade
      if (/cenaze|taziye/.test(q)) pano.forEach(p => { if (p.pc.kategori !== "gomlek" && !/^(siyah|gri|lacivert|kahve)$/.test(p.pc.renk || "")) h.push("taziye rengi: " + p.pc.arama + " " + p.pc.renk); if (/\b(payet|payetli|saten|simli|dantel|askili|desenli|cicekli)\b/.test(p.ad)) h.push("taziye sade değil: " + p.ad.slice(0, 40)); });
      // Dış giyim (kaban, mont, ceket) kendiliğinden eklenmez; yalnızca dış mekân/soğuk istekte (kayak, kamp, doğa yürüyüşü) gelir
      if (!/kayak|kamp|doğa/.test(q) && !(plan && /ceket|kaban|mont/.test(q)) && pano.some(p => p.n && /^(mont|ceket)$/.test(p.pc.kategori))) h.push("dış giyim kendiliğinden: " + pano.filter(p => /^(mont|ceket)$/.test(p.pc.kategori)).map(p => p.pc.arama).join(","));
      // Aksesuar (çanta, takı, kemer…) bütçesizken kombindeki en pahalı giysiden pahalı değil
      { const gm = Math.max(0, ...pano.filter(p => p.n && /^(gomlek|tisort|bluz|triko|sweat|pantolon|elbise|takim|spor|ceket|mont|tesettur)$/.test(p.pc.kategori)).map(p => p.f || 0));
        pano.filter(p => p.n && /^(canta|aksesuar|taki)$/.test(p.pc.kategori)).forEach(p => { if (gm && p.f > gm) h.push("aksesuar pahalı: " + p.pc.arama + " " + p.f + " > " + gm); }); }
      if (/hali saha|halı saha/.test(q) && !pano.some(p => /\b(krampon|hali saha|futsal|halisaha)\b/.test(p.ad))) h.push("halı saha ayakkabısı yok");
      bak("AI senaryo" + (plan ? " (hatalı model planı)" : "") + ": " + q + " · " + cins, h.length === 0, h.slice(0, 5).join(" ; ") + " || " + pano.map(p => "[" + p.pc.arama + "] " + p.ad.slice(0, 36)).join(" | "));
    };
    const SENARYO = [
      ["iş görüşmesi için kombin", "erkek", "resmi"], ["iş görüşmesi için kombin", "kadin", "resmi"], ["toplantı için kombin", "erkek", "resmi"],
      ["mezuniyet kombini", "erkek", "resmi"], ["mezuniyet kombini", "kadin", "resmi"], ["düğün için kombin", "erkek", "resmi"], ["düğün için kombin", "kadin", "resmi"],
      ["kına gecesi kombini", "kadin", "resmi"], ["taziye ziyareti için kombin", "erkek", "resmi"], ["taziye ziyareti için kombin", "kadin", "resmi"],
      ["akşam yemeği için kombin", "erkek", "sik"], ["akşam yemeği için kombin", "kadin", "sik"], ["doğum günü partisi kombini", "kadin", "sik"], ["konser kombini", "erkek", "sik"],
      ["spor salonu için kombin", "erkek", "spor"], ["spor salonu için kombin", "kadin", "spor"], ["koşu kombini", "erkek", "spor"], ["yoga kombini", "kadin", "spor"],
      ["halı saha kombini", "erkek", "spor"], ["kamp için kombin", "erkek", "spor"], ["doğa yürüyüşü kombini", "kadin", "spor"],
      ["hafta sonu rahat kombin", "erkek", "gunluk"], ["hafta sonu rahat kombin", "kadin", "gunluk"], ["okul için kombin", "kadin", "gunluk"],
      ["yaz tatili kombini", "erkek", "gunluk"], ["yaz tatili kombini", "kadin", "gunluk"], ["kış için kombin", "kadin", "gunluk"], ["kış için kombin", "erkek", "gunluk"],
      ["okul için kombin", "cocuk-kiz", "gunluk"], ["okul için kombin", "cocuk-erkek", "gunluk"], ["düğün için kombin", "cocuk-kiz", "resmi"], ["düğün için kombin", "cocuk-erkek", "resmi"],
      ["spor için kombin", "cocuk-erkek", "spor"], ["yılbaşı gecesi için şık kombin", "kadin", "sik"], ["yılbaşı gecesi için şık kombin", "erkek", "sik"],
["yılbaşı gecesi için şık kombin", "cocuk-erkek", "sik"], ["yılbaşı gecesi için şık kombin", "cocuk-kiz", "sik"], ["kış için kombin", "cocuk-erkek", "gunluk"], ["kış için kombin", "cocuk-kiz", "gunluk"],
            ["kayak tatili kombini", "erkek", "spor"], ["kış düğünü kombini", "kadin", "resmi"], ["sevgililer günü akşam yemeği kombini", "kadin", "sik"]];
    for (const [q, c, o] of SENARYO) await dene(q, c, o);
    const P = (ortam, parcalar) => ({ niyet: "kombin", ortam, cinsiyet: "belirsiz", butce: 0, baslik: "Kombin", parcalar: parcalar.map(([kategori, renk, arama]) => ({ kategori, renk, arama, ana: true })), arama: "", cevap: "Kombini hazırladım.", oneriler: [] });
    const GURULTU = [
      ["iş görüşmesi için kombin", "erkek", "resmi", P("resmi", [["ceket", "lacivert", "lacivert blazer ceket"], ["gomlek", "beyaz", "beyaz gömlek"], ["pantolon", "gri", "gri kumaş pantolon"], ["sweat", "gri", "gri kapüşonlu sweatshirt"], ["ayakkabi", "beyaz", "beyaz sneaker"]])],
      ["iş görüşmesi için kombin", "kadin", "resmi", P("gunluk", [["sweat", "gri", "gri eşofman üstü"], ["pantolon", "mavi", "mavi jean"], ["ayakkabi", "beyaz", "beyaz spor ayakkabı"], ["canta", "siyah", "siyah sırt çantası"]])],
      ["spor salonu için kombin", "kadin", "spor", P("spor", [["gomlek", "beyaz", "beyaz gömlek"], ["pantolon", "siyah", "siyah tayt"], ["ayakkabi", "siyah", "siyah topuklu ayakkabı"], ["canta", "siyah", "siyah el çantası"]])],
      ["koşu için kombin", "erkek", "spor", P("sik", [["ceket", "lacivert", "lacivert blazer ceket"], ["pantolon", "bej", "bej chino pantolon"], ["ayakkabi", "kahve", "kahverengi loafer"]])],
      ["düğün için kombin", "kadin", "resmi", P("gunluk", [["tisort", "beyaz", "beyaz tişört"], ["pantolon", "mavi", "mavi jean"], ["ayakkabi", "beyaz", "beyaz sneaker"], ["canta", "siyah", "siyah sırt çantası"]])],
      ["cenaze için ne giyeyim", "kadin", "resmi", P("resmi", [["elbise", "kirmizi", "kırmızı payetli elbise"], ["ayakkabi", "siyah", "siyah topuklu ayakkabı"]])],
      ["kamp için kombin", "erkek", "spor", P("spor", [["mont", "siyah", "siyah kaban"], ["gomlek", "beyaz", "beyaz klasik gömlek"], ["pantolon", "lacivert", "lacivert kumaş pantolon"], ["ayakkabi", "siyah", "siyah klasik ayakkabı"]])],
      ["akşam yemeği için kombin", "erkek", "sik", P("sik", [["sweat", "gri", "gri eşofman üstü"], ["pantolon", "siyah", "siyah eşofman altı"], ["ayakkabi", "beyaz", "beyaz koşu ayakkabısı"]])],
      ["mezuniyet için kombin", "erkek", "resmi", P("resmi", [["takim", "lacivert", "lacivert takım elbise"], ["pantolon", "siyah", "siyah hamile pantolon"], ["ayakkabi", "siyah", "siyah deri ayakkabı"], ["canta", "siyah", "siyah kalem çantası"]])]];
    for (const [q, c, o, plan] of GURULTU) await dene(q, c, o, plan);
    // Kullanıcı açıkça istediyse (takım elbiseyle sneaker) o parça kalır
    await dene("düğün için takım elbiseyle beyaz sneaker kombini", "erkek", "resmi", P("resmi", [["takim", "lacivert", "lacivert takım elbise"], ["gomlek", "beyaz", "beyaz gömlek"], ["ayakkabi", "beyaz", "beyaz sneaker"]]));
    const sn = y.w.DIPBU_TEST.ai.pano().find(p => p.pc.kategori === "ayakkabi");
    bak("AI senaryo: kullanıcının istediği sneaker resmi kombinde kalır", sn && /sneaker/.test(sn.pc.arama) && sn.n > 0, sn ? sn.pc.arama + " · " + sn.ad : "yok");
    // "Ceketi kahverengi yap": değişiklikte kombinin ortamı korunur (model günlük dese de)
    await dene("iş görüşmesi için kombin", "erkek", "resmi", P("resmi", [["ceket", "lacivert", "lacivert blazer ceket"], ["gomlek", "beyaz", "beyaz klasik gömlek"], ["pantolon", "gri", "gri kumaş pantolon"], ["ayakkabi", "siyah", "siyah klasik ayakkabı"]]));
    mod = P("gunluk", [["ceket", "kahve", "kahverengi kot ceket"], ["tisort", "beyaz", "beyaz tişört"], ["pantolon", "gri", "gri kumaş pantolon"], ["ayakkabi", "beyaz", "beyaz sneaker"]]); y.w.DIPBU_TEST.modelZorla = true;
    const ta = y.d.getElementById("aiq"); ta.value = "ceketi kahverengi yap"; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(700); await y.durul();
    const kb2 = y.w.DIPBU_TEST.ai.durum().kb, p2 = y.w.DIPBU_TEST.ai.pano();
    bak("AI senaryo: değişiklikte ortam korunur, kot ceket/tişört/sneaker resmi kombine girmez", kb2 && kb2.ortam === "resmi" && p2.every(p => p.n && ["resmi", "sik"].includes(p.ts[1])), p2.map(p => "[" + p.pc.arama + "] " + p.ad.slice(0, 30) + " " + (p.ts || []).join("/")).join(" | "));
    // "Yeni sohbet" sormaz: pano boşalır, önceki sohbet kombiniyle Geçmiş'te durur; Geçmiş'ten açılınca aynı ürünlerle gelir
    { const A = () => y.w.DIPBU_TEST.ai.durum(), id0 = A().id, u0 = A().kb.slotlar.map(s => s.u).join("|");
      await tikY("[data-aiyeni]", 200);
      const bos = !y.d.querySelector("#sheet") && !A().kb && !A().m.length, kay = y.w.DIPBU_TEST.sohbet.liste().find(s => s.id === id0);
      bak("AI geçmiş: Yeni sohbet sormadan boş sayfa açar, önceki sohbet kombiniyle geçmişte", bos && !!kay && kay.t === "iş görüşmesi için kombin" && kay.kb.slotlar.map(s => s.u).join("|") === u0, JSON.stringify(kay || {}).slice(0, 150));
      await tikY("[data-sohbetler]", 200); await tikY('#sheet [data-sohbet-ac="' + id0 + '"]', 500); await y.durul();
      bak("AI geçmiş: listeden açınca aynı sohbet aynı ürünlerle", A().id === id0 && !y.d.querySelector("#sheet") && A().kb.slotlar.map(s => s.u).join("|") === u0 && y.d.querySelectorAll(".pano .ks .pcard").length === u0.split("|").length, A().kb && A().kb.slotlar.map(s => s.u).join("|").slice(0, 150)); }
    // Çocuk için sorulur: kız mı erkek mi
    mod = null; y.w.DIPBU_TEST.modelZorla = false; await tikY("[data-aiyeni]", 100);
    const ta3 = y.d.getElementById("aiq"); ta3.value = "çocuğum için bayramlık kombin"; ta3.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(300);
    bak("AI senaryo: çocukta kız mı erkek mi seçilir (yalnız ikisi sorulur, hiçbiri seçili değil)", !!y.d.querySelector('[data-kurkim="cocuk-kiz"]') && !!y.d.querySelector('[data-kurkim="cocuk-erkek"]') && y.d.querySelectorAll("[data-kurkim]").length === 2 && !y.d.querySelector("[data-kurkim].on"));
    // "Mont & Kaban" mağazanın kategori adıdır (22 Aralık: 53 Slazenger montu "Kaban" sayılıyordu, 31'i resmi kombine girebiliyordu)
    { const l = ["kadin", "erkek"].flatMap(c => y.w.DIPBU_TEST.ai.yuvaAday({ kategori: "mont", arama: "mont" }, c).concat(y.w.DIPBU_TEST.ai.yuvaAday({ kategori: "mont", arama: "kaban" }, c))),
        yanlis = l.filter(x => x.tur === "kaban" && /\bmont kaban\b/.test(x.ad) && !/\b(kaban|palto|trenckot|trench|kase|caban|coat)\b/.test(x.ad.replace(/\bmont kaban\b/g, "")));
      bak('AI senaryo: "Mont & Kaban" kategori adı ürünü kaban yapmaz, gerçek kaban kaban kalır', !yanlis.length && l.some(x => x.tur === "kaban"), yanlis.slice(0, 3).map(x => x.ad).join(" | ") + " · kaban " + l.filter(x => x.tur === "kaban").length); }
    bak("AI senaryo: JS hatası yok", y.hatalar.length === 0, y.hatalar.join(" · "));
    y.w.close();
  } });
  // 5f) Yerel anlama: kombinde renk/tür değişikliği, çıkar, ekle, "yerine"; hediye; selam; anlaşılmayan istek modele gider
  bolum(41, async () => { if (katVar) {
    const istek = []; let baslikY = {};
    const PLANM = { niyet: "kombin", cinsiyet: "kadin", butce: 0, baslik: "Sürpriz kombin", parcalar: [{ kategori: "elbise", renk: "siyah", arama: "siyah midi elbise", ana: true }, { kategori: "ayakkabi", renk: "siyah", arama: "siyah babet", ana: true }], arama: "", cevap: "Bir kombin hazırladım.", oneriler: [] };
    const onceY = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async (u, o) => { if (/asistan/.test(String(u))) { istek.push(JSON.parse(o.body).metin); baslikY = o.headers; return { ok: true, json: async () => JSON.parse(JSON.stringify(PLANM)) }; } return { ok: false, json: async () => ({}) }; }; };
    const y = await ac("/ai", onceY);
    const tikY = async (sec, ms) => { const el = y.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200);
      return true; };
    const yaz = async (q, ms) => { const ta = y.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(ms || 500); await y.durul(); };
    const kb = () => y.w.DIPBU_TEST.ai.durum().kb, son = () => { const m = y.w.DIPBU_TEST.ai.durum().m; return (m[m.length - 1] || {}).t || ""; };
    const kat = () => kb().slotlar.map(s => s.pc.kategori + ":" + s.pc.arama).join(", ");
    await yaz("kış için günlük kombin", 300); await tikY('[data-kurkim="kadin"]', 700); await y.durul();
    bak("Yerel: kış günlük kadın kombini modele gitmeden kuruldu", istek.length === 0 && kb() && kb().slotlar.length >= 4 && y.d.querySelectorAll(".pano .ks").length >= 3, kat());
    await yaz("kazağı kırmızı yap");
    const tr = kb().slotlar.find(s => s.pc.kategori === "triko");
    bak("Yerel: \"kazağı kırmızı yap\" → triko kırmızı", tr && tr.pc.renk === "kirmizi" && /kırmızı/.test(tr.pc.arama) && istek.length === 0, (tr ? tr.pc.arama : "triko yok") + " · " + son());
    const ayakOnce = kb().slotlar.find(s => /^(ayakkabi|bot)$/.test(s.pc.kategori));
    await yaz(ayakOnce && ayakOnce.pc.kategori === "bot" ? "botu sneaker yap" : "ayakkabıyı sneaker yap");
    const ay = kb().slotlar.find(s => /^(ayakkabi|bot)$/.test(s.pc.kategori));
    bak("Yerel: ayakkabı türü sneaker oldu, sneaker ürünü seçili", ay && ay.pc.kategori === "ayakkabi" && /sneaker/.test(ay.pc.arama) && y.w.DIPBU_TEST.ai.pano().some(p => p.pc === ay.pc || (p.pc.kategori === "ayakkabi" && /sneaker/i.test(p.ad))), (ay ? ay.pc.arama : "yok") + " · " + son());
    await yaz("jean yerine kumaş pantolon");
    const pt = kb().slotlar.find(s => s.pc.kategori === "pantolon");
    bak("Yerel: \"jean yerine kumaş pantolon\"", pt && /kumaş pantolon/.test(pt.pc.arama) && !/jean/.test(pt.pc.arama), (pt ? pt.pc.arama : "yok") + " · " + son());
    const nOnce = kb().slotlar.length;
    await yaz("çanta ekle");
    bak("Yerel: \"çanta ekle\" → çanta parçası", kb().slotlar.length === nOnce + 1 && kb().slotlar.some(s => s.pc.kategori === "canta"), kat() + " · " + son());
    await yaz("çantayı çıkar");
    bak("Yerel: \"çantayı çıkar\" → çanta yok", kb().slotlar.length === nOnce && !kb().slotlar.some(s => s.pc.kategori === "canta"), kat() + " · " + son());
    await yaz("elbise ekle");
    bak("Yerel: elbise üst ve altla çakışır, eklenmez", !kb().slotlar.some(s => s.pc.kategori === "elbise") && /çakışıyor/.test(son()), son());
    bak("Yerel: değişikliklerin hiçbiri modele gitmedi", istek.length === 0, istek.join(" | "));
    // Anlaşılmayan istek modele gider
    await yaz("bana bir sürpriz yap", 700);
    bak("Yerel: anlaşılmayan istek Dipbu AI'a gidiyor", istek.length === 1 && /sürpriz/.test(istek[0]), istek.join(" | "));
    await tikY("[data-aiyeni]", 100);
    await yaz("merhaba", 300);
    bak("Dipbu AI: istek cihaz kimliğiyle gider (üye, üye olmayanın günlük sınırına takılmaz)", /^[A-Za-z0-9_-]{16,64}$/.test(baslikY["x-dipbu-cihaz"] || "") && baslikY["content-type"] === "application/json");
    bak("Yerel: selama modele gitmeden cevap", istek.length === 1 && /Merhaba/.test(son()), son());
    // Yazılan parça plana girer: "siyah deri ceketle günlük kombin"
    await yaz("siyah deri ceketle günlük kombin", 300); await tikY('[data-kurkim="erkek"]', 700); await y.durul();
    const ck = kb() && kb().slotlar.find(s => s.pc.kategori === "ceket");
    bak("Yerel: yazılan parça kombine girer (siyah deri ceket)", ck && ck.pc.renk === "siyah" && /deri ceket/.test(ck.pc.arama) && istek.length === 1, kat());
    // Hediye: saat, kemer, cüzdan…; mankende gör yok
    await tikY("[data-aiyeni]", 100);
    await yaz("babama hediye", 300); await tikY('[data-kurkim="erkek"]', 700); await y.durul();
    bak("Yerel: hediye fikirleri (saat, kemer…), mankende gör düğmesi yok", kb() && kb().k === "hediye" && kb().slotlar.some(s => s.pc.kategori === "taki") && !y.d.querySelector("[data-ksmanken]"), kat());
    /* Serbest yazılmış mesaj (26 Aralık 2026): 97 gerçekçi mesajın ölçümünde yanlış anlaşılanlar. Modele gitmeden anlaşılır. */
    const nIst = istek.length, sonM = () => { const m = y.w.DIPBU_TEST.ai.durum().m; return m[m.length - 1] || {}; };
    const kur = async (q, kim) => { await tikY("[data-aiyeni]", 100); await yaz(q, 300); if (y.d.querySelector('[data-kurkim="' + kim + '"]:not(.on)')) await tikY('[data-kurkim="' + kim + '"]', 700); await y.durul(); };
    for (const [q, kim, ad, uyar] of [
      ["6 bin lirayı geçmesin, bişeyler öner bana", "kadin", "bütçeli kombin", k => k.butce === 6000],
      ["cenazeye gitmem gerekiyor", "erkek", "taziye kombini", k => k.k === "taziye"],
      ["siyah giymekten bıktım bi şeyler öner", "kadin", "siyah giysi gelmez", () => !y.w.DIPBU_TEST.ai.gercek().some(p => /^(ust|alt|tek)$/.test(p.rol) && /siyah/.test(p.ad + " " + p.arama))],
      ["topuklu giyemiyorum ama düğün var", "kadin", "davet kombini, topuksuz", k => k.k === "davet" && !y.w.DIPBU_TEST.ai.gercek().some(p => /topuklu|stiletto/.test(p.ad + " " + p.arama))],
      ["kırmızı ruj süreceğim ona göre siyah kombin", "kadin", "ruj rengi giysiye geçmez", k => !k.slotlar.some(s => s.pc.renk === "kirmizi")],
      ["erkek arkadaşımın ailesiyle tanışıcam", "kadin", "kişi kadın", k => k.cins === "kadin" && k.ortam === "sik"],
      ["jean ile akşam yemeği kombini", "kadin", "yazılan jean'e ürün bulunur", () => y.w.DIPBU_TEST.ai.gercek().some(p => p.rol === "alt" && /\b(jean|kot|denim)\b/.test(p.ad))]]) {
      await kur(q, kim); bak("Yerel serbest mesaj: " + q + " · " + ad, !!kb() && istek.length === nIst && uyar(kb()), kb() ? kat() : son()); }
    for (const [q, kim, ad, uyar] of [
      ["balon etek var mı", "kadin", "balo değil, etek araması", m => /etek/.test(m.arama)],
      ["converse tarzı ayakkabı", "kadin", "ürün araması", m => /ayakkab/.test(m.arama)],
      ["okul çantası", "kadin", "ürün araması", m => /çanta/.test(m.arama)]]) {
      await kur(q, kim); if (y.d.querySelector("[data-aicev]")) { await tikY('[data-aicev^="cins|' + kim + '|"]', 600); await y.durul(); }
      bak("Yerel serbest mesaj: " + q + " · " + ad, !kb() && istek.length === nIst && sonM().tur === "urun" && uyar(sonM()), son()); }
    { const Q = y.w.DIPBU_TEST.ai.aiOku("5 bine kadar mont"); bak("Yerel serbest mesaj: \"5 bine kadar\" 5.000 TL'dir", Q.butce === 5000 && !Q.kombin, String(Q.butce)); }
    { const O = y.w.DIPBU_TEST.ai.aiOku, a = O("65 yaşındayım, XL beden, oğlumun düğünü var kendime kombin"), b = O("oğluma düğün için kombin");
      bak("Yerel serbest mesaj: \"oğlumun düğünü var kendime\" yetişkin, \"oğluma\" çocuktur", !/cocuk|erkek_c|kiz/.test(String(a.cins || "")) && !a.cocuk && b.cins === "cocuk", a.cins + "/" + a.cocuk + " · " + b.cins + "/" + b.cocuk); }
    { const O = y.w.DIPBU_TEST.ai.aiOku, kim = q => O(q).cins || "", L = [["kız arkadaşımla sinemaya gidicem", ""], ["kızımla sinemaya gidicem", ""], ["erkek arkadaşlarımla maça gidiyorum", ""], ["kızımla gidiyoruz ona kombin", "cocuk"], ["kız arkadaşım için kombin", "kadin"], ["kadın kombini, kız arkadaşımla yemek", "kadin"]].filter(x => kim(x[0]) !== x[1]);
      bak("Yerel serbest mesaj: \"X ile gidiyorum\" yazan kişi içindir, X kişi sayılmaz", !L.length, L.map(x => x[0] + "=" + kim(x[0])).join(" · "));
      const secili = () => { const b = y.d.querySelector("[data-kurkim].on"); return b ? b.getAttribute("data-kurkim") : ""; };
      await kur("ofis için kombin", "kadin"); await tikY("[data-aiyeni]", 100); await yaz("ofis için kombin", 300); const a = secili();
      await tikY("[data-aiyeni]", 100); await yaz("kız arkadaşımla sinemaya gidicem", 300); const b = secili(), v = !!y.d.querySelector(".aim .kur");
      bak("Yerel serbest mesaj: \"kız arkadaşımla\" yazınca önceki Kadın seçimi kendiliğinden gelmez", a === "kadin" && v && b !== "kadin", a + " / " + b); }
    await kur("ofis için kombin", "erkek");
    await yaz("gömleğin rengini açık mavi yapalım");
    bak("Yerel serbest değişiklik: gömleğin rengi mavi", kb().slotlar.some(s => s.pc.kategori === "gomlek" && s.pc.renk === "mavi"), kat() + " · " + son());
    await yaz("ben 38 beden giyiyorum ayakkabı 42");
    bak("Yerel serbest değişiklik: beden ve numara birlikte", (kb().beden || []).join() === "g:38,a:42", (kb().beden || []).join() + " · " + son());
    { const once = y.w.DIPBU_TEST.ai.gercek(); await yaz("ayakkabıyı sevmedim başka göster"); const sonra = y.w.DIPBU_TEST.ai.gercek(), d = sonra.filter((p, i) => once[i] && p.u !== once[i].u);   // adı aynı başka model olabilir: ürün adresiyle ayrılır
      bak("Yerel serbest değişiklik: yalnız ayakkabı değişir", sonra.length === once.length && d.length === 1 && d[0].rol === "ayak", d.map(p => p.rol + ":" + p.ad).join(" | ") + " · " + son()); }
    await kur("siyah kombin", "kadin"); await yaz("biraz renk katsak");
    bak("Yerel serbest değişiklik: \"renk katsak\" ana parçanın yazılı rengini bırakır", kb().renkli === 1 && !kb().slotlar.find(s => /^(ust|tek|takim)$/.test(y.w.DIPBU_TEST.ai.rol(s.pc))).pc.renk, kat());
    bak("Yerel serbest mesaj: hiçbiri modele gitmedi", istek.length === nIst, istek.slice(nIst).join(" | "));
    bak("Yerel: JS hatası yok", y.hatalar.length === 0, y.hatalar.join(" · "));
    y.w.close();
  } });
  // 5c2) Karma kombin: adayları kurallar seçer, kombini yapay zekâ kurar (/asistan/kur); cevap bozuk, geç ya da yoksa kuralların kombini
  /* "Kırmızı elbise kombini"ne önceki sohbetten kalan "erkek" yüzünden siyah erkek kayak tulumu gelmişti (30 Aralık 2026) */
  bolum(20, async () => { if (katVar) {
    let kurIstek = 0; const y = await ac("/ai", w => { w.DIPBU_TEST = { yz: 1 }; w.localStorage.clear(); w.fetch = async u => { if (/asistan\/kur/.test(String(u))) kurIstek++; return { ok: false, status: 502, json: async () => ({}) }; }; });
    const D = () => y.w.DIPBU_TEST.ai, tik = async (sec, ms) => { const el = y.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200); return true; };
    const biter = async f => { for (let i = 0; i < 100; i++) { if (f()) return true; await bekle(200); } return false; }, kb = () => D().durum().kb, sor = () => !!y.d.querySelector(".kur [data-kurkim]"), yazi = () => y.d.getElementById("app").textContent;
    const yaz = async (q, ayni) => { if (!ayni) await tik("[data-aiyeni]", 150); const ta = y.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(500); await biter(() => sor() || (kb() && kb().sec && !kb().yz)); await bekle(200); };
    const elb = () => D().gercek().filter(x => x.rol === "tek"), tercih = () => JSON.parse(y.w.localStorage.getItem("ir-ai-tercih") || "{}").kim || "";
    await yaz("İş görüşmesi için sade erkek kombini"); const t1 = tercih(), n1 = D().gercek().length;
    bak("AI kombin: yazılan “erkek” yalnız o sohbetin, sonraki sohbete kalmaz", n1 >= 3 && !t1, n1 + " parça, tercih " + t1);
    await yaz("kırmızı elbise kombini", 1); const s1 = sor() && !kb();
    await yaz("İş görüşmesi için sade erkek kombini"); await yaz("kırmızı elbise kombini");
    bak("AI kombin: aynı sohbette erkek kombininden sonra elbise istenince de kimin için diye sorar", s1, yazi().slice(0, 200));
    bak("AI kombin: erkek kombininden sonra yeni sohbette “kırmızı elbise kombini” kimin için diye sorar", sor() && !kb(), yazi().slice(0, 200));
    await tik('[data-kurkim="kadin"]', 400); await biter(() => kb() && kb().sec && !kb().yz); await bekle(300);
    bak("AI kombin: kırmızı elbise kırmızı ve elbise (etek, tulum, başka renk değil)", elb().length === 1 && elb()[0].ana === "kirmizi" && !/^(etek|tulum)$/.test(elb()[0].tur), JSON.stringify(elb()));
    await yaz("günlük kombin"); const g1 = yazi().slice(0, 160), h1 = !sor() && D().gercek().length >= 3;
    y.w.DIPBU_TEST.ai.kimYaz("erkek"); await yaz("kırmızı elbise kombini");
    bak("AI kombin: dokunarak seçilen kişi hatırlanır; hatırlanan erkekse elbisede yine sorulur", h1 && sor(), [h1, sor(), g1].join());
    const k0 = kurIstek; await yaz("erkek için kırmızı elbise kombini");
    bak("AI kombin: istenen parça yoksa yerine başkası konmaz, bulunamadığı yazar, AI'a gidilmez", !y.d.querySelector(".pano") && !y.d.querySelector(".pcard") && /kırmızı elbise bulamadım/i.test(yazi()) && kurIstek === k0, JSON.stringify(D().gercek()) + yazi().slice(0, 200));
    { const R = y.w.DIPBU_TEST.ai.palet(), kot = []; let n = 0; for (const [c, kat, ad] of [["kadin", "elbise", "elbise"], ["kadin", "ayakkabi", "topuklu ayakkabı"], ["erkek", "elbise", "elbise"], ["erkek", "mont", "mont"], ["cocuk", "mont", "mont"]]) R.forEach((r, i) => { if (r === "cok") return;
        D().yuvaAday({ kategori: kat, arama: r + " " + ad, renk: r, renkYaz: 1, o: "gunluk" }, c).forEach(x => { n++; if (!(x.rk & (1 << i)) || /^(etek|tulum)$/.test(x.tur)) kot.push(c + " " + r + ": " + x.ad); }); });
      bak("AI kombin: rengi yazılan parçaya başka renk, elbiseye etek ve tulum, monta kayak tulumu gelmez", n > 300 && !kot.length, n + " aday · " + kot.slice(0, 4).join(" | ")); }
    { const e = async (kim, sec) => { const z = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-ai-tercih", JSON.stringify({ mag: "", beden: {}, kim, sec })); w.fetch = async () => ({ ok: false, status: 502, json: async () => ({}) }); });
        const ta = z.d.getElementById("aiq"); ta.value = "günlük kombin öner"; ta.closest("form").dispatchEvent(new z.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(1500); const r = !!z.d.querySelector(".kur [data-kurkim]"); z.w.close(); return r; };
      const eski = await e("erkek"), yeni = await e("erkek", 1); bak("AI kombin: eski sürümün yazıdan sakladığı kişi kullanılmaz, dokunarak seçilen kullanılır", eski && !yeni, [eski, yeni].join()); }
    bak("AI kombin (kırmızı elbise): JS hatası yok", !y.hatalar.length, y.hatalar.join(" · ")); y.w.close();
  } });
  bolum(27, async () => { if (katVar) {
    const gov = []; let cevapla = null, birak = null;   // cevapla(govde) → { urunler } | null (sunucu hatası) | "bekle"
    const onceK = w => { w.DIPBU_TEST = { yz: 1 }; w.localStorage.clear(); w.fetch = async (u, o) => { if (!/asistan\/kur/.test(String(u))) return { ok: false, json: async () => ({}) };
      const g = JSON.parse(o.body); gov.push(g); let c = cevapla(g); if (c === "bekle") { c = await new Promise(r => { birak = r; }); } return c ? { ok: true, json: async () => c } : { ok: false, status: 503, json: async () => ({}) }; }; };
    const y = await ac("/ai", onceK), D = () => y.w.DIPBU_TEST.ai, kb = () => D().durum().kb;
    const tik = async (sec, ms) => { const el = y.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200); return true; };
    const gonder = async (q, ms) => { const ta = y.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(ms || 400); };
    const biter = async f => { for (let i = 0; i < 100; i++) { if (f()) return true; await bekle(200); } return false; };
    const hazir = () => biter(() => kb() && !kb().yz && !kb().yzM && y.d.querySelectorAll(".pano .ks").length >= 2);
    // Adaylardan geçerli bir kombin: üst, alt ve ayakkabıda son sıradaki aday (kuralların seçtiği ilk aday değil)
    const sonNo = (g, r) => { let n = 0; g.urunler.forEach((x, i) => { if (x.r === r) n = i + 1; }); return n; };
    const iyi = g => ({ urunler: [sonNo(g, "ust"), sonNo(g, "alt"), sonNo(g, "ayak")] });
    const ad = () => D().gercek().map(x => x.ad.trim()), sec = (g, l) => l.map(i => g.urunler[i - 1].ad).sort().join("|");
    const kur = async (q, c) => { cevapla = c; const n = gov.length; await tik("[data-aiyeni]", 150); await gonder(q); if (y.d.querySelector('[data-kurkim="erkek"]')) { await tik('[data-kurkim="erkek"]', 300); } await biter(() => gov.length > n); };
    await kur("erkek için günlük kış kombini", () => "bekle");
    const g1 = gov[0];
    bak("Karma: istekte mesaj, kişi, mevsim ve fiyatlı adaylar var; kişisel bilgi yok", !!g1 && /günlük kış/.test(g1.metin) && g1.cinsiyet === "erkek" && g1.mevsim === "kis" && g1.urunler.length >= 4 && g1.urunler.length <= 110 && g1.urunler.every(x => x.r && x.ad && x.f > 0) && Object.keys(g1).sort().join() === "butce,cinsiyet,cocuk,metin,mevsim,urunler", g1 && JSON.stringify(g1).slice(0, 300));
    bak("Karma: cevap beklenirken kuralların kombini gösterilmez (sonradan değişmesin)", !!kb().yz && y.d.querySelectorAll(".pano .ks[data-kp], .pano .ks img").length === 0, y.d.querySelectorAll(".pano .ks").length);
    { let pay = 0; y.w.navigator.share = async () => { pay = 1; }; const k0 = y.w.localStorage.getItem("ir-kombinler"); await tik("[data-kskaydet]", 200); await tik("[data-kspaylas]", 200);
      bak("Karma: cevap beklenirken kombin kaydedilmez ve paylaşılmaz", y.w.localStorage.getItem("ir-kombinler") === k0 && !pay && !!kb().yz && !kb().kid, [pay, kb().kid].join()); }
    const kod1 = (D().yzKod || []).slice(), u1 = iyi(g1); birak(u1); await hazir();
    bak("Karma: yapay zekânın seçtiği ürünler panoda", ad().sort().join("|") === sec(g1, u1.urunler), ad().join(" | ") + " ≠ " + sec(g1, u1.urunler));
    bak("Karma: yapay zekânın kombininde giysiler tek kişiye uyar", D().ortakBeden() > 0, D().ortakBeden());
    { const f = D().bedenKisi, kot = [];   // yalnız XL kazak ile yalnız S mont (29 Aralık)
      for (const [ne, c, l, uyar] of [["XL ile S", "erkek", [["triko", "XL"], ["mont", "S"]], 0], ["S-L ile M-XL", "erkek", [["triko", "S", "M", "L"], ["mont", "M", "L", "XL"]], 1], ["36 ile 38", "kadin", [["pantolon", "36"], ["ceket", "38", "40"]], 0], ["XL ile 36", "kadin", [["triko", "XL"], ["pantolon", "34", "36"]], 0],
        ["M ile 38", "kadin", [["triko", "M"], ["pantolon", "38"]], 1], ["8 (İngiliz) ile 36", "kadin", [["elbise", "8"], ["ceket", "36"]], 1], ["8 ile 44", "kadin", [["elbise", "8"], ["ceket", "44"]], 0], ["27 bel ile XXL", "kadin", [["pantolon", "27-32"], ["triko", "XXL"]], 0], ["S/M ile M", "kadin", [["triko", "S/M"], ["bluz", "M"]], 1],
        ["32-32 bel ile XXL", "erkek", [["pantolon", "32-32"], ["triko", "XXL"]], 0], ["okunamayan beden", "erkek", [["pantolon", "38", "40", "42", "44"], ["triko", "XL"]], 1], ["bedensiz", "kadin", [["triko"], ["pantolon", "36"]], 1],
        ["GAP 24SHORT ile S-XL ve XS, L (iPhone, 29 Aralık)", "kadin", [["triko", "S", "M", "L", "XL"], ["mont", "XS", "L"], ["pantolon", "24SHORT", "25SHORT"]], 0], ["24SHORT ile XS", "kadin", [["triko", "XS"], ["pantolon", "24SHORT"]], 1], ["32LONG ile XS", "kadin", [["triko", "XS"], ["pantolon", "32LONG", "31TALL"]], 0], ["REG34 ile S", "erkek", [["triko", "S"], ["pantolon", "REG34"]], 0], ["38XL (uzun boy) ile XXL", "erkek", [["triko", "XXL"], ["pantolon", "38XL"]], 1], ["SM ile XL", "kadin", [["triko", "SM"], ["bluz", "XL"]], 0]]) if ((f(c, l) > 0 ? 1 : 0) !== uyar) kot.push(ne);
      bak("kombin: beden uyumu harf, sayı, bel ve İngiliz bedenini okur", !kot.length, kot.join(" · ")); }
    // Aynı istek yeniden: gösterilen ürünler aday değil
    await kur("erkek için günlük kış kombini", iyi); await hazir();
    const g2 = gov[1]; { // Ürün koduyla bakılır: adı ve fiyatı aynı iki ayrı ürün olabilir (Hotiç'te iki "Erkek Deri Beyaz Spor Ayakkabı", 30 Aralık)
      const kod2 = D().yzKod || [], once = u1.urunler.map(i => kod1[i - 1]), yine = g2 ? g2.urunler.filter((x, i) => once.includes(kod2[i])) : [];
      bak("Karma: az önce gösterilen ürünler yeniden aday olmaz", !!g2 && g2 !== g1 && kod1.length === g1.urunler.length && kod2.length === g2.urunler.length && once.length === 3 && once.every(Boolean) && kod1.join() !== kod2.join() && !yine.length, [kod1.length, kod2.length, once.join("/"), yine.map(x => x.ad).join()].join(" · ")); }
    // Rengi yazılan parça: adaylarda yalnızca ana rengi o olanlar (modele giden renk listesinde ana renk başta)
    await kur("erkek için siyah ayakkabılı günlük kış kombini", iyi); await hazir();
    { const l = gov[gov.length - 1].urunler.filter(x => x.r === "ayak"); bak("Karma: siyah ayakkabı istenince adayların ana rengi siyah", l.length > 0 && l.every(x => /^siyah(\/|$)/.test(x.rk)), l.map(x => x.ad + " [" + x.rk + "]").slice(0, 4).join(" | ")); }
    // Bozuk cevaplar: ayakkabısız, iki alt, listede olmayan numara, sunucu hatası
    for (const [ne, c] of [["ayakkabısız kombin", g => ({ urunler: [sonNo(g, "ust"), sonNo(g, "alt")] })], ["iki alt parça", g => ({ urunler: [sonNo(g, "ust"), sonNo(g, "alt"), sonNo(g, "alt") - 1, sonNo(g, "ayak")] })], ["listede olmayan ürün", g => ({ urunler: [sonNo(g, "ust"), sonNo(g, "alt"), 999] })], ["sunucu hatası", () => null]]) {
      let kural = ""; await kur("erkek için günlük kış kombini", g => { kural = ad().join("|"); return c(g); }); await hazir();
      bak("Karma: " + ne + " → kuralların kombini tam gösterilir", !!kural && ad().join("|") === kural && D().gercek().some(x => x.rol === "ayak") && D().gercek().length >= 3, kural + " ≠ " + ad().join("|")); }
    // Bütçe: seçim bütçeyi aşamaz
    await kur("erkek için 5000 liraya kadar günlük kombin", iyi); await hazir();
    { const top = D().gercek().reduce((t, x) => t + x.f, 0); bak("Karma: bütçe istekte gider, toplam bütçeyi aşmaz", gov[gov.length - 1].butce === 5000 && top > 0 && top <= 5000, top); }
    // Beklerken yazılan mesaj: bekleme biter, geç gelen cevap kombini değiştirmez
    await kur("erkek için günlük kış kombini", () => "bekle");
    { const g = gov[gov.length - 1], n = gov.length, b = birak; await gonder("ayakkabı siyah olsun", 600); const bitti = !kb().yz; await y.durul(); const once = ad().join("|"); b(iyi(g)); await bekle(600);
      bak("Karma: beklerken yazılan değişiklik anında işler, geç cevap kombini değiştirmez", bitti && gov.length === n && once.length > 0 && ad().join("|") === once, [bitti, gov.length - n, once, ad().join("|")].join(" · ")); }
    // Cevap hiç gelmezse 8 saniyede kuralların kombini
    await kur("erkek için günlük kış kombini", () => "bekle");
    { const t0 = Date.now(), kural = ad().join("|"); await hazir(); const sn = (Date.now() - t0) / 1000; bak("Karma: cevap gelmezse en geç 8 saniyede kuralların kombini gösterilir", sn < 9.5 && !!kural && ad().join("|") === kural, sn + " sn"); }
    // Kombin değişince eskiyen mesaj, o ana kadar panoda görünen parçaları yazar (278: kuralların göstermediği parçaları yazıyordu)
    { const balon = () => [...y.d.querySelectorAll(".aim.a > p")].map(p => p.textContent.trim()), pano = () => [...y.d.querySelectorAll(".pano .ks-ust b")].map(b => b.textContent.trim().toLocaleLowerCase("tr-TR"));
      const eskir = async (ne, q) => { await y.durul(); const l = pano(), n = balon().length; await gonder(q, 600); await y.durul(); const m = balon()[n - 1] || "", say = m.replace(/^[^:]*: /, "").replace(/ seçtim\..*$/, "").split(/, | ve /);
        bak("Karma: " + ne + " mesaj panodaki parçaları yazar", l.length >= 3 && balon().length > n && say.slice().sort().join() === l.slice().sort().join(), m + " ≠ " + l.join(", ")); return m; };
      await kur("erkek için günlük kış kombini", iyi); await hazir(); const m1 = await eskir("yazıyla değişince eski", "ayakkabı siyah olsun"), id = kb() && y.w.localStorage.getItem("ir-ai");
      await tik("[data-aiyeni]", 200); const s = JSON.parse(y.w.localStorage.getItem("ir-sohbet") || "[]").find(x => x.id === JSON.parse(id).id);
      bak("Karma: eskiyen mesaj sohbet geçmişine de doğru yazılır", !!s && s.m.some(x => x.t === m1), s && s.m.map(x => x.t).join(" | "));
      await kur("erkek için günlük kış kombini", iyi); await hazir(); await tik("[data-kskaristir]", 500); await eskir("Karıştır'dan sonra eskiyen", "ayakkabı siyah olsun");
      await kur("erkek için günlük kış kombini", iyi); await hazir(); await tik('.pano [data-ksgec$="|1"]', 500); await eskir("ürün değiştirilince eskiyen", "ayakkabı siyah olsun");
      await kur("erkek için günlük kış kombini", () => "bekle"); await gonder("ayakkabı siyah olsun", 600); await y.durul();
      bak("Karma: ürünler seçilmeden eskiyen mesaj parça saymaz", balon().some(x => x === "Kombini hazırladım.") && !balon().some(x => /: .*seçtim/.test(x)), balon().join(" | ")); }
    // İnternet yoksa istek gitmez
    { const n = gov.length; Object.defineProperty(y.w.navigator, "onLine", { value: false, configurable: true }); cevapla = iyi; await tik("[data-aiyeni]", 150); await gonder("erkek için günlük kış kombini"); if (y.d.querySelector('[data-kurkim="erkek"]')) { await tik('[data-kurkim="erkek"]', 300); } await hazir();
      bak("Karma: internet yokken istek gitmez, kuralların kombini hemen gelir", gov.length === n && D().gercek().length >= 3, gov.length - n); }
    // En sonda: 80 kombin kurar, "son gösterilen 90 ürün" kaydını doldurur; önce koşunca yukarıdaki "yeniden aday olmaz" şansa kalıyordu (30 Aralık)
    { let n = 0; const kot = []; for (const [c, t] of [["kadin", "günlük kombin"], ["kadin", "kışlık kombin"], ["kadin", "ofis kombini"], ["kadin", "kabanlı kombin"], ["erkek", "günlük kombin"], ["erkek", "kışlık kombin"], ["erkek", "ofis kombini"], ["erkek", "montlu kombin"]]) for (let i = 0; i < 10; i++) {
        const k = D().kur(t, c, "", i / 10 + .03, 4001 + i * 7919, i % 2); if (!k || k[0].kisi === null) continue; n++; if (!k[0].kisi) kot.push(t + ": " + k.map(x => x.ad.trim()).join(", ")); }
      bak("kombin: beden seçilmeden kurulan yetişkin kombinlerinde giysiler tek kişiye uyar", n >= 60 && kot.length <= 1, n + " kombinde " + kot.length + " · " + kot.slice(0, 3).join(" | ")); }
    bak("Karma: JS hatası yok", y.hatalar.length === 0, y.hatalar.join(" · "));
    y.w.close();
  } });
  // 5c3) "Ayakkabı siyah olsun" (27 Aralık): iki renkli ürünün ana rengi sayılır; "Beyaz / Siyah" ayakkabı siyah değildir
  bolum(6, async () => { if (katVar) {
    const y = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); }), R = y.w.DIPBU_TEST.renk, P = R.palet(), no = r => P.indexOf(r), rk = (...l) => l.reduce((a, r) => a | (1 << no(r)), 0), u = (n, m) => ({ n, rk: m, b: "Slazenger", s: "slazenger", p: "ayakkabi", u: "https://www.slazenger.com.tr/x" });
    const ana = [R.ana(u("ZIPPER I Erkek Beyaz / Siyah Spor Ayakkabı", rk("siyah", "beyaz"))), R.ana(u("ZIPPER I Erkek Siyah / Beyaz Spor Ayakkabı", rk("siyah", "beyaz"))), R.ana(u("Erkek Sneaker", rk("siyah"))), R.ana(u("Erkek Sneaker", rk("siyah", "beyaz"))), R.ana(u("Erkek Sneaker", 0))];
    bak("Renk: iki renkli ürünün ana rengi adında ilk yazan renktir; yazmıyorsa bilinmez", ana.join() === [no("beyaz"), no("siyah"), no("siyah"), -1, -1].join(), ana.join());
    const pc = (renk, ad) => ({ kategori: "ayakkabi", arama: renk + " " + (ad || "sneaker"), renk, ana: true, m: "kis" }), kb0 = (cins, ek) => Object.assign({ cins, cc: "", butce: 0, beden: [], slotlar: [{ pc: { kategori: "ayakkabi", arama: "sneaker", ana: true, m: "kis" }, kilit: false, u: "" }] }, ek);
    const yan = [], var_ = [];
    for (const c of ["erkek", "kadin"]) for (const r of ["siyah", "beyaz", "gri", "lacivert", "kahve", "kirmizi"]) { if (R.ham(pc(r), c).some(x => x.ana !== no(r))) var_.push(c + " " + r); R.liste(pc(r), kb0(c)).forEach(x => { if (x.ana !== no(r)) yan.push(c + " " + r + ": " + x.ad); }); }
    bak("Renk: istenen renk ayakkabının ana rengidir (12 istek), ikinci rengi o olan öneri listesine girmez", !yan.length && var_.length > 0, yan.slice(0, 3).join(" | ") + " · ikinci renkte ürünü olan istek " + var_.length);
    // Yalnızca ikinci rengi tutan ürün varsa (mağaza seçiliyken) o gelir ve cevap bunu söyler
    let bul = null; for (const S of ["slazenger", "flo", "sporthink", "sportive", "puma", "columbia"]) for (const c of ["erkek", "kadin"]) for (const r of ["siyah", "beyaz", "gri", "lacivert", "mavi", "yesil", "kahve", "bej", "kirmizi", "pembe", "turuncu", "mor", "sari"]) if (!bul && R.ikinci(pc(r), kb0(c, { mag: "tek", magS: S }))) bul = [S, c, r];
    if (bul) { const kb = kb0(bul[1], { mag: "tek", magS: bul[0] }), ad = { yesil: "yeşil", kahve: "kahverengi", kirmizi: "kırmızı", sari: "sarı" }[bul[2]] || bul[2], m = R.degis(kb, "ayakkabı " + ad + " olsun"), et = R.etiket(kb.slotlar[0], kb);
      bak("Renk: yalnızca ikinci rengi tutan ürün varsa cevap ve parça adı bunu söyler", /^Ana rengi /.test(m) && m.includes(ad) && !/seçtim\. Bu renkte/.test(m) && (et.includes(" ve " + ad) || R.liste(kb.slotlar[0].pc, kb)[0].ana < 0), bul.join(" ") + " · " + m + " · " + et); }
    else console.log("  atlandı  Renk: yalnızca ikinci rengi tutan ürün bugün katalogda yok");
    { const kb = kb0("erkek"), m = R.degis(kb, "ayakkabı siyah olsun"); bak("Renk: siyah ayakkabı varken cevap \"Siyah … seçtim.\"", /^Siyah \S+ seçtim\.$/.test(m), m); }
    // "Rahat", "çok resmi olmasın": takım elbise gelmez; toplantı, mülakat, cenaze ve takımın adı yazılınca kalır
    const rs = [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, .99], takim = (t, st) => rs.filter(r => R.plan(t, "erkek", r, st).parcalar.some(p => p.kategori === "takim")).length, tam = t => rs.every(r => { const k = R.plan(t, "erkek", r).parcalar.map(p => p.kategori); return k.includes("pantolon") && k.some(x => /^(gomlek|triko|sweat|tisort)$/.test(x)) && k.some(x => /^(ayakkabi|bot)$/.test(x)); });
    { const q = ["ofiste rahat ama derli toplu görünmek istiyorum", "işe giderken rahat bir kombin", "iş yemeği var çok resmi de olmasın", "düğüne gideceğim çok resmi olmasın"], n = q.map(t => takim(t));
      bak("Takım: “rahat” ve “çok resmi olmasın” yazılınca takım elbise gelmez, kombin tamdır", n.every(x => x === 0) && q.every(tam), n.join()); }
    { const q = ["iş toplantısı var", "mülakata gidiyorum", "cenazeye gideceğim çok resmi olmasın", "ofis için rahat bir takım elbise"], n = q.map(t => takim(t)), s = takim("ofiste rahat ama derli toplu görünmek istiyorum", "takim");
      bak("Takım: toplantı, mülakat, cenaze ve adı yazılınca takım kalır; panodan Takım elbise seçilebilir", n.every(x => x > 0) && s === rs.length, n.join() + " · " + s); }
    bak("Renk: JS hatası yok", y.hatalar.length === 0, y.hatalar.join(" · "));
    y.w.close();
  } });
  // 5c4) "Çanta çok büyük olmasın" (27 Aralık): istenmeyen özellik parçayı kombinden çıkarmaz, ürünü değişir; "çanta olmasın" çıkarır
  bolum(20, async () => { if (katVar) {
    const istek = [], y = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async (u, o) => { if (/asistan/.test(String(u))) istek.push(String(o && o.body)); return { ok: false, json: async () => ({}) }; }; });
    const tik = async (sec, ms) => { const el = y.d.querySelector(sec); if (el) el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200); };
    const yaz = async (q, ms) => { const ta = y.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(ms || 350); };
    const A = () => y.w.DIPBU_TEST.ai, kb = () => A().durum().kb, son = () => { const m = A().durum().m; return (m[m.length - 1] || {}).t || ""; }, bul = k => A().gercek().find(x => x.rol === k), roller = () => A().gercek().map(x => x.rol).sort().join();
    const kur = async (kim, q) => { await tik("[data-aiyeni]", 100); await yaz(q, 300); await tik('[data-kurkim="' + kim + '"]', 200); await tik("[data-kurkur]", 500); };
    const BUYUK = /\b(buyuk|maxi|maksi|shopper|oversize|jumbo|xl)\b/;
    await kur("kadin", "günlük kombin"); if (!bul("canta")) await yaz("çanta ekle"); const r0 = roller();
    await yaz("çanta kahverengi olsun ama çok büyük olmasın lütfen"); { const s = kb().slotlar.find(s => s.pc.kategori === "canta"), x = bul("canta"); bak("Olmasın: “çanta kahverengi olsun ama çok büyük olmasın” çantayı çıkarmaz, rengi ve özelliği uygular", !!x && roller() === r0 && s.pc.renk === "kahve" && !BUYUK.test(x.ad) && /^Kahverengi çanta seçtim/.test(son()), son() + " · " + (x && x.ad)); }
    { const once = kb().slotlar.filter(s => s.pc.kategori !== "canta").map(s => s.u).join(); await yaz("çanta siyah olsun"); const x = bul("canta"); bak("Olmasın: sonraki renk değişikliğinde “büyük olmasın” sürer, öteki parçaların ürünü değişmez", !!x && !BUYUK.test(x.ad) && kb().slotlar.filter(s => s.pc.kategori !== "canta").map(s => s.u).join() === once, x && x.ad); }
    await yaz("çanta ağır olmasın"); bak("Olmasın: ürün bilgisinde yazmayan özellikte parça yerinde kalır ve bu söylenir", !!bul("canta") && /yerinde kaldı/.test(son()), son());
    await yaz("çanta olmasın"); bak("Olmasın: “çanta olmasın” çantayı çıkarır", !bul("canta") && /çanta kombinden çıktı/i.test(son()), son());
    await kur("erkek", "günlük kombin"); const r1 = roller(), kalan = [];
    for (const [m, rol, re] of [["pantolon dar olmasın", "alt", /\b(dar|skinny|slim)\b/], ["kazak desenli olmasın", "ust", /\b(desenli|baskili|cizgili|kareli)\b/], ["ayakkabı spor olmasın", "ayak", /\b(spor|sneaker|kosu)\b/], ["bu ayakkabı olmasın", "ayak", null], ["ayakkabı pahalı olmasın", "ayak", null], ["pantolon jean olmasın", "alt", /\b(jean|denim|kot)\b/]]) {
      const x0 = bul(rol); await yaz(m); const x = bul(rol); if (roller() !== r1 || !x || (re && re.test(x.ad)) || (/^bu/.test(m) && x.ad === x0.ad) || (/pahalı/.test(m) && !(x.f < x0.f))) kalan.push(m + " → " + son() + " [" + (x0 && x0.ad) + " → " + (x && x.ad) + "]"); }
    bak("Olmasın: dar, desenli, spor, “bu ayakkabı”, pahalı, jean (6 cümle) parçayı çıkarmaz, uyan ürün gelir", !kalan.length, kalan.join(" | "));
    bak("Olmasın: hiçbiri modele gitmedi, JS hatası yok", !istek.length && !y.hatalar.length, istek.length + " · " + y.hatalar.join(" · "));
    y.w.close();
  } });
  // 5c4b) Cevap beklenirken yazılan ikinci mesaj kaybolmaz, yarım yazı yenilemede silinmez (Android denemesi, 27 Aralık)
  bolum(8, async () => {
    const gelen = [], birak = [], y = await ac("/ai", w => { w.DIPBU_TEST = { anla: 1 }; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.fetch = (u, o) => { if (!/anla$/.test(String(u))) return Promise.resolve({ ok: false, status: 503, json: async () => ({}) }); gelen.push(JSON.parse(o.body).metin); return new Promise(r => birak.push(() => r({ ok: false, status: 503, json: async () => ({}) }))); }; });
    const kutu = () => y.d.getElementById("aiq"), yaz = v => { const k = kutu(); k.focus(); k.value = v; k.dispatchEvent(new y.w.Event("input", { bubbles: true })); }, gonder = () => kutu().closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })), mesaj = () => y.w.DIPBU_TEST.ai.durum().m.filter(m => m.r === "k").map(m => m.t).join(" | ");
    const tikla = e => e.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true }));
    yaz("kadın için günlük kombin"); gonder(); await bekle(150); const bos = kutu().value === "";
    yaz("çanta da olsun"); tikla(kutu().closest("form").querySelector("[type=submit]")); gonder(); await bekle(150);
    bak("bekleyen cevap: ikinci mesaj gönderilince kutuda kalır, ilk mesaj kutudan çıkar", bos && gelen.length === 1 && kutu().value === "çanta da olsun", kutu().value + " · " + gelen.join(" | "));
    { // Klavye açılırken telefon sayfayı kaydırır: son mesaj başlığın altına geri alınır; kişi kendisi kaydırınca dokunulmaz (iPhone denemesi)
      let kay = 0; const ol = [], R = (t, b) => () => ({ top: t - kay, bottom: b - kay, left: 0, right: 390, width: 390, height: b - t }), koy = (s, f) => { const e = [...y.d.querySelectorAll(s)].pop(); if (e) e.getBoundingClientRect = f; return !!e; }, eski = y.w.scrollBy;
      y.w.scrollBy = (a, b) => { ol.push(b); kay += b; };
      const var_ = [koy(".ai-akis .aim.k", R(64, 106)), koy(".ai-akis .aim.yaziyor", R(114, 136)), koy("#app .appbar", () => ({ top: 0, bottom: 56 })), koy(".ai-yazar", () => ({ top: 422, bottom: 474 }))].every(Boolean);
      kutu().blur(); kutu().focus(); kay = 300; await bekle(700); const geri = kay; kutu().blur(); kutu().focus(); kay = 300; y.w.dispatchEvent(new y.w.Event("touchmove")); y.w.dispatchEvent(new y.w.Event("resize")); y.w.innerHeight -= 40; y.w.dispatchEvent(new y.w.Event("resize")); await bekle(700);
      bak("bekleyen cevap: klavye sayfayı kaydırınca son mesaj yeniden görünür, kişinin kaydırmasına dokunulmaz", var_ && geri === 0 && kay === 300, JSON.stringify([var_, geri, kay, ol])); y.w.scrollBy = eski; }
    birak.splice(0).forEach(f => f()); await bekle(700); await y.durul();
    bak("bekleyen cevap: cevap gelince yazı durur, kendiliğinden gitmez", kutu().value === "çanta da olsun" && mesaj() === "kadın için günlük kombin", kutu().value + " · " + mesaj());
    gonder(); await bekle(150); bak("bekleyen cevap: sonra gönderilen ikinci mesaj gider, kutu boşalır", gelen[1] === "çanta da olsun" && kutu().value === "", gelen.join(" | ")); birak.splice(0).forEach(f => f()); await bekle(700);
    yaz("yarım yazı"); tikla(y.d.querySelector(".ai-akis") || y.d.getElementById("app")); kutu().blur(); const e = kutu(); y.w.DIPBU_VERI(false); await bekle(800);
    bak("yarım yazı: boş yere dokunup kutudan çıkınca arka plan yenilemesi silmez", kutu() !== e && kutu().value === "yarım yazı", (kutu() !== e) + " · " + kutu().value);
    const yeni = y.d.querySelector("[data-aiyeni]"); if (yeni) tikla(yeni); await bekle(300); bak("yarım yazı: yeni sohbete taşınmaz", !!yeni && kutu().value === "", kutu().value);
    y.w.close();
  });
  // 5c4c) "Düzenle"de mağaza seçilince pencere açık kalır; arkada yeniden kurulan kombinin parçaları pencere kapanmadan gelir (Android denemesi, 27 Aralık)
  bolum(10, async () => { if (katVar) {
    const y = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) }); });
    const tik = async (sec, ms) => { const el = y.d.querySelector(sec); if (el) el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200); return !!el; }, bekleyen = () => y.d.querySelectorAll(".pano .ks.bek").length;
    const q = y.d.getElementById("aiq"); q.value = "kadın günlük kombin"; q.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(800); await y.durul();
    const ad = fs.readdirSync(KAT).filter(f => /^[a-z]+-/.test(f) && !y.istenen.includes(f)); ad.forEach(f => GECIK.set(f, 1200));
    try { await tik("[data-ksduz]", 300); const mod = ["tek", "altust"].find(m => { const b = y.d.querySelector('#sheet [data-kbmag="' + m + '"]'); return b && b.getAttribute("aria-disabled") !== "true"; }); await tik('#sheet [data-kbmag="' + mod + '"]', 300);
      const once = bekleyen(); for (let i = 0; i < 24 && bekleyen(); i++) await bekle(250);
      bak("Düzenle: mağaza seçilince arkadaki kombin pencere kapanmadan tamamlanır", !!mod && !!y.d.querySelector("#sheet .duz") && !bekleyen() && y.d.querySelectorAll(".pano .ks .pcard").length >= 2, JSON.stringify([mod, once, bekleyen(), y.d.querySelectorAll(".pano .ks").length])); } finally { ad.forEach(f => GECIK.delete(f)); }
    y.w.close();
  } });
  // 5c5) Yazılan her mesajı önce yapay zekâ okur (27 Aralık, api/anla.js); isteği kurallar uygular ve denetler. Cevap yoksa kurallar okur.
  bolum(25, async () => { if (katVar) {
    const istek = []; let cevap = null;
    const y = await ac("/ai", w => { w.DIPBU_TEST = { anla: 1 }; w.localStorage.clear(); w.fetch = async (u, o) => { if (/asistan/.test(String(u))) istek.push([String(u).split("/").pop(), JSON.parse(o.body)]); if (/anla$/.test(String(u)) && cevap) return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(cevap)) }; return { ok: false, status: 503, json: async () => ({ hata: "x." }) }; }; });
    const J = o => Object.assign({ is: "degistir", kisi: "belirsiz", yer: "", stil: [], mevsim: "", renkli: false, renk: "", ucuz: false, butce: 0, beden: [], yas: 0, magaza: "", istemez: [], hepsi: false, parcalar: [], arama: "", cevap: "" }, o), P = (parca, islem, o) => Object.assign({ parca, islem, tur: "", renk: "", ton: "", ozellik: [], istenmeyen: [] }, o);
    const tik = async (sec, ms) => { const el = y.d.querySelector(sec); if (el) el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200); return !!el; };
    const yaz = async (q, c, ms) => { cevap = c; const ta = y.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(ms || 500); };
    const A = () => y.w.DIPBU_TEST.ai, kb = () => A().durum().kb, son = () => { const m = A().durum().m; return (m[m.length - 1] || {}).t || ""; }, bul = k => A().gercek().find(x => x.rol === k), anla = () => istek.filter(x => x[0] === "anla");
    // Giyim tamam: elbise ya da üst + alt, ve ayakkabı. Parça sayısı günün ürünlerine göre değişir (çanta giysiden pahalıysa düşer), sınanmaz
    const tamam = () => { const R = A().gercek().map(x => x.rol); return R.includes("ayak") && (R.includes("tek") || R.includes("takim") || (R.includes("ust") && R.includes("alt"))); };
    await yaz("sade ve şık bişey", J({ is: "yeni", stil: ["sade", "şık"] })); await tik('[data-kurkim="kadin"]', 600);
    bak("Okuma: ilk mesaj yapay zekâya gider; kimin için olduğu yazmıyorsa sorulur, seçince kombin kurulur", anla().length === 1 && anla()[0][1].metin === "sade ve şık bişey" && kb() && kb().cins === "kadin" && tamam(), [istek.length, kb() && kb().cins]);
    bak("Okuma: giysiden ucuz çanta varken çanta kombinden düşmez", !!bul("canta") || Math.max(...A().gercek().filter(x => /^(tek|ust|alt)$/.test(x.rol)).map(x => x.f)) < 700, A().gercek().map(x => x.rol + " " + x.f).join());
    const once = kb().slotlar.length;
    await yaz("Çocuk için kombin bul renkli oslun ucuz olsun. Kız için", J({ is: "yeni", kisi: "kiz", renkli: true, ucuz: true }));
    { const g = anla()[1][1], canli = A().gercek().some(x => /mavi|yesil|kirmizi|bordo|pembe|mor|lila|sari|hardal|turuncu|fusya/.test(x.ad) && !/jean|denim/.test(x.ad)); bak("Okuma: açık kadın kombininde “çocuk için, renkli, ucuz, kız için” yazınca kız çocuk kombini kurulur; model önceki mesajları ve paneldeki ürünleri görür", kb().cins === "cocuk" && kb().cc === "kiz" && kb().renkli === 1 && kb().ucuz === 1 && g.kombin.kisi === "kadin" && g.kombin.parcalar.length === once && g.kombin.parcalar.every(p => p.ad && p.f > 0) && g.gecmis.some(m => /sade ve şık/.test(m.metin)), [kb().cins, kb().cc, kb().renkli, kb().ucuz, canli, g]); }
    await tik("[data-aiyeni]", 150); await yaz("erkek günlük kombin", J({ is: "yeni", kisi: "erkek", yer: "günlük" })); const ayak = bul("ayak").ad, ust = bul("ust").ad;
    await yaz("ayakkabı kalsın üstü biraz daha açık renk olsun", J({ parcalar: [P("ayakkabı", "kalsin"), P("üst", "degistir", { ton: "acik" })] }));
    bak("Okuma: “ayakkabı kalsın, üstü daha açık renk” ayakkabıyı bırakır, yalnız üstü değiştirir", bul("ayak").ad === ayak && bul("ust").ad !== ust && /Daha açık renk/.test(son()) && /yerinde kaldı/.test(son()), son());
    await yaz("toplam 4000 ü geçmesin", J({ butce: 4000 })); { const t = A().gercek().reduce((a, x) => a + x.f, 0); bak("Okuma: yazılan bütçe kurallarla uygulanır, toplam aşmaz", kb().butce === 4000 && t <= 4000, [kb().butce, t]); }
    const n0 = anla().length, u0 = A().gercek().map(x => x.ad).join(); await tik("[data-kskaristir]", 400); const u1 = A().gercek().map(x => x.ad).join(); const cip = await tik("[data-aigonder]", 500); bak("Okuma: Karıştır ve öneri çipi yapay zekâya gitmez, anında çalışır", anla().length === n0 && u1 !== u0 && cip, [anla().length, n0]);
    await yaz("çanta ekle", null, 600); bak("Okuma: yapay zekâ cevap vermezse mesajı kurallar okur", anla().length === n0 + 1 && !!bul("canta") && /çanta ekledim/.test(son()), son());
    await yaz("bot", { is: "yok", parcalar: 5 }, 600); bak("Okuma: tanınmayan cevapta sayfa bozulmaz", !y.hatalar.length && !!son(), y.hatalar.join(" · "));
    // Renk ürünün kayıtlı ana renginden okunur: Stradivarius adına rengini yazmıyor ("Arkası Açık Sivri Burun Babet", renk Siyah), 2 Ocak 2027'de fiyat yayınları burada durdu
    await tik("[data-aiyeni]", 150); await yaz("topuklu ayakkabılı şık kombin kadın", J({ is: "yeni", kisi: "kadin", stil: ["şık"], parcalar: [P("ayakkabı", "degistir", { tur: "topuklu ayakkabı" })] })); { const o = bul("ayak"), u = bul("ust") || bul("tek"); await yaz("ayakkabı siyah olsun, çanta da siyah olsun ama rahat dursun", J({ stil: ["rahat"], parcalar: [P("ayakkabı", "degistir", { renk: "siyah" }), P("çanta", "degistir", { renk: "siyah" })] })); const y1 = bul("ayak"), u1 = bul("ust") || bul("tek"); const kc = t => t.toLocaleLowerCase("tr-TR"); bak("Okuma: topuklu varken “ayakkabı siyah olsun ama rahat dursun” düz tabanlı siyah ayakkabı getirir, giysiye dokunmaz", /topuklu/.test(kc(o.ad)) && !/topuklu|stiletto|platform/.test(kc(y1.ad)) && y1.ana === "siyah" && u1.ad === u.ad, [o.ad, y1.ad, y1.ana, u.ad, u1.ad, son()]); }
    await tik("[data-aiyeni]", 150); await yaz("kadın günlük kombin", null); await yaz("Çocuk için kombin bul renkli oslun ucuz olsun. Kız için", null); bak("Okuma: yapay zekâ yokken de aynı mesaj kız çocuk kombini kurar", kb().cins === "cocuk" && kb().cc === "kiz" && kb().renkli === 1 && kb().ucuz === 1, [kb().cins, kb().cc, kb().renkli, kb().ucuz]);
    await tik("[data-aiyeni]", 150); await yaz("erkek günlük kombin", null); { const o = bul("ayak").ad, u = bul("ust").ad; await yaz("ayakkabı kalsın, üstü biraz daha açık renk olsun", null); bak("Okuma: yapay zekâ yokken de “ayakkabı kalsın, üstü daha açık renk” uygulanır", bul("ayak").ad === o && bul("ust").ad !== u && /Daha açık renk/.test(son()), son()); }
    await tik("[data-aiyeni]", 150); await yaz("kadın elbise topuklu ayakkabı ile şık kombin", null); await yaz("elbise kırmızı olsun", null); { const o = bul("tek").ad, a = bul("ayak").ad; await yaz("ayakkabı topuksuz olsun", J({ parcalar: [P("ayakkabı", "degistir", { ozellik: ["topuksuz"] })] })); bak("Okuma: topuksuz ayakkabı istenince seçilmiş elbise değişmez", bul("tek").ad === o && bul("ayak").ad !== a && !/topuklu|stiletto/.test(bul("ayak").ad.toLocaleLowerCase("tr-TR")), [o, a, bul("tek").ad, bul("ayak").ad]); }
    // İki hata (280'in birleşik denemesi): özelliği değişen çanta fiyat tavanı yüzünden panodan düşüyordu; ofis kombininden sonra "kız için, renkli" siyah beyaz iş kombini kuruyordu
    await tik("[data-aiyeni]", 150); await yaz("kadın için ofise şık kombin", J({ is: "yeni", kisi: "kadin", yer: "ofis", stil: ["şık"] })); if (!bul("canta")) await yaz("çanta ekle", null); { const n = A().gercek().length; await yaz("çanta çok büyük olmasın ayakkabı siyah olsun", J({ parcalar: [P("çanta", "degistir", { istenmeyen: ["büyük"] }), P("ayakkabı", "degistir", { renk: "siyah" })] })); const c = bul("canta"), g = A().gercek(); bak("Okuma: “çanta çok büyük olmasın” ofis kombininde çantayı panodan düşürmez, çok pahalısını da koymaz", g.length === n && !!c && !/buyuk|shopper/.test(c.ad) && c.f < 6000 && y.d.querySelectorAll(".pano-ic .ks").length === n, [n, g.map(x => x.ad + " " + x.f), son()]); }
    await yaz("Çocuk için kombin bul renkli oslun ucuz olsun. Kız için", J({ is: "yeni", kisi: "kiz", renkli: true, ucuz: true })); bak("Okuma: ofis kombininden sonra kız çocuk için iş kombini kurulmaz, renkli parça vardır", kb().cins === "cocuk" && kb().k !== "is" && kb().slotlar.some(s => s.renkliOldu), [kb().k, A().gercek().map(x => x.ad)]);
    await tik("[data-aiyeni]", 150); await yaz("kadın ofis kombini renkli", J({ is: "yeni", kisi: "kadin", yer: "ofis", renkli: true })); bak("Okuma: şablonu siyah beyaz olan ofis kombini “renkli” istenince renkli parça taşır", kb().slotlar.some(s => s.renkliOldu), A().gercek().map(x => x.ad));
    // Kayıtlı kombin bildirimden açılınca parçalar gelene kadar eksik toplam yazmaz (Android denemesi: önce 2.800, sonra 3.800 TL)
    { await tik("[data-kskaydet]", 300); const dep = {}; for (let i = 0; i < y.w.localStorage.length; i++) { const k = y.w.localStorage.key(i); dep[k] = y.w.localStorage.getItem(k); }
      const dos = y.istenen.filter(f => /^[a-z]+-(?!.*renk)/.test(f) && !/^renk-/.test(f)), top = [], para = p => p.querySelector(".pano-top") ? p.querySelector(".pano-top").textContent : "";
      const ilkP = A().gercek()[0], ilkD = ilkP.s + "-" + ilkP.kat; dos.forEach(f => GECIK.set(f, f.startsWith(ilkD) ? 0 : 2500)); const digerU = kb().slotlar.map(x => x.u).filter(u => u !== kb().slotlar.find(x => x.s === ilkP.s && x.pc.kategori === ilkP.kat).u);
      SAHTE.set("/data/products.js", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8") + "\n;window.DEALS=window.DEALS.filter(function(x){return " + JSON.stringify(digerU) + ".indexOf(x.u)<0});");   // yalnız ilk parçanın dosyası hemen iner; öteki parçalar ana listede de olmaz: hepsi ondaysa bir anda gelir, sınanan hâl oluşmaz
      let bek = 0;
      try { const z = await ac("/favoriler?s=kombin", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); Object.keys(dep).forEach(k => w.localStorage.setItem(k, dep[k])); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
          w.setInterval(() => { const p = w.document.querySelector(".pano"); if (!p) return; const b = p.querySelector(".ks.bek"), n = p.querySelectorAll(".ks:not(.bek) .pcard").length; if (b && n) bek++; if (b && para(p)) top.push("eksik " + para(p)); }, 20); });
        const kt = z.d.querySelector("[data-kmbac]"); if (kt) kt.dispatchEvent(new z.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(3000); for (let i = 0; i < 40 && z.d.querySelector(".pano .ks.bek"); i++) await bekle(500); await z.durul(); const p = z.d.querySelector(".pano"); bak("kombin: bütün parçalar gelmeden toplam yazmaz, gelince yazar", bek > 0 && !top.length && !!p && !p.querySelector(".ks.bek") && /TL/.test(para(p)), JSON.stringify([bek, top.slice(0, 2), p && para(p), dos.length, !!kt])); z.w.close(); } finally { GECIK.clear(); SAHTE.delete("/data/products.js"); } }
    await tik("[data-aiyeni]", 150); await yaz("oğlum 18 yaşında ona kombin", J({ is: "yeni", kisi: "oglan", yas: 18 })); bak("Okuma: 18 yaşındaki oğul için yetişkin kombini kurulur", kb().cins === "erkek", kb().cins);
    // Bahadır'ın 280 için istediği dört düzeltme (27 Aralık 15:14): yalnız yazılan parça değişir, bütçe aşılırsa söylenir, soğukta mont gelir
    const fiy = k => bul(k).f, ad4 = () => ["ust", "alt", "ayak"].map(k => (bul(k) || {}).ad).join();
    await tik("[data-aiyeni]", 150); await yaz("maça gidiyoruz soğuk olcak", J({ is: "yeni", kisi: "erkek", yer: "maç", mevsim: "kis" })); bak("Okuma: “maç, soğuk olacak” yazınca kombinde mont olur", !!bul("dis"), A().gercek().map(x => x.rol).join());
    { const f = fiy("dis"), o = ad4(); await yaz("mont pahalı daha ucuzunu bul", J({ ucuz: true, istemez: ["pahalı"], parcalar: [P("mont", "degistir", { ozellik: ["ucuz"], istenmeyen: ["pahalı"] })] })); bak("Okuma: “mont pahalı, ucuzunu bul” yalnız montu ucuzlatır, öteki parçalar kalır", !!bul("dis") && (fiy("dis") < f || /bulamadım/.test(son())) && ad4() === o && !kb().ucuz, [f, bul("dis") && fiy("dis"), son()]); }
    { const o = ad4(), f = fiy("dis"); await yaz("montun ucuzu yok mu daha ucuz olsun mont", null); bak("Okuma: yapay zekâ yokken de yalnız mont ucuzlar", !!bul("dis") && (fiy("dis") < f || /bulamadım/.test(son())) && ad4() === o, [f, fiy("dis"), son()]); }
    await yaz("toplam 900 lirayı geçmesin", J({ butce: 900 })); { const t = A().gercek().reduce((a, x) => a + x.f, 0); bak("Okuma: bütçeye sığmayan kombinde cevap bunu açıkça yazar", t <= 900 || (/bütçeye sığmadı/.test(son()) && /En pahalı parça/.test(son()) && !/bütçe için yeniden seçtim/.test(son())), [t, son()]); }
    for (const kim of ["erkek", "kadin"]) for (const c of [J({ parcalar: [P("alt", "degistir", { istenmeyen: ["eşofman"] })] }), null]) { await tik("[data-aiyeni]", 150); await yaz("spor kombini", J({ is: "yeni", kisi: kim, yer: "spor" })); await yaz("ayakkabı beyaz sneaker olsun", J({ parcalar: [P("ayakkabı", "degistir", { tur: "sneaker", renk: "beyaz" })] })); const o = [bul("ust").ad, bul("ayak").ad].join(); await yaz("eşofman olmasın", c); bak("Okuma: spor kombinde “eşofman olmasın” (" + kim + (c ? "" : ", kurallar") + ") yalnız altı değiştirir", !!bul("alt") && !/eşofman|esofman|jogger/i.test(bul("alt").ad) && [bul("ust").ad, bul("ayak").ad].join() === o, [bul("alt") && bul("alt").ad, o, son()]); }
    await yaz("eşofman istemiyorum", J({ parcalar: [P("alt", "cikar", { tur: "eşofman" })] })); bak("Okuma: “çıkar” diye okunan alt parça kombini altsız bırakmaz", !!bul("alt"), son());
    await tik("[data-aiyeni]", 150); await yaz("erkek günlük kombin", J({ is: "yeni", kisi: "erkek" })); await yaz("koyu renk olsun hepsi", J({ hepsi: true })); bak("Okuma: “koyu renk olsun hepsi” giysileri koyu renge çevirir", /koyu renklerle/.test(son()) && !!bul("ust") && !!bul("alt"), son());
    // Değişen parça kombinin renklerine uyar, eskisine yakın fiyattan gelir (450 TL'lik siyah pantolon yerine 2.800 TL'lik yeşil etek gelmişti)
    { const kotu = []; let n = 0;
      for (const [kim, ilk, c, pr] of [["kadin", "kadın ofis kombini", "pantolon yerine etek olsun", P("pantolon", "degistir", { tur: "etek" })], ["kadin", "kadın ofis kombini", "çantayı değiştir", P("çanta", "degistir")], ["erkek", "erkek ofis kombini", "ayakkabı yerine bot olsun", P("ayakkabı", "degistir", { tur: "bot" })], ["erkek", "erkek günlük kombin", "pantolon yerine jean olsun", P("pantolon", "degistir", { tur: "jean" })], ["erkek", "erkek günlük kombin", "ayakkabıyı değiştir", P("ayakkabı", "degistir")]])
        for (const cv of [J({ parcalar: [pr] }), null]) { await tik("[data-aiyeni]", 150); await yaz(ilk, J({ is: "yeni", kisi: kim, yer: /ofis/.test(ilk) ? "ofis" : "" })); const o = A().gercek(), adO = o.map(x => x.ad); await yaz(c, cv); const g = A().gercek(), yeni = g.filter(x => !adO.includes(x.ad)), gid = o.filter(x => !g.some(z => z.ad === x.ad));
          if (yeni.length !== 1 || gid.length !== 1) { if (yeni.length > 1) kotu.push(c + ": " + yeni.length + " parça değişti"); continue; } n++;
          const x = yeni[0], e = gid[0], kal = o.filter(z => z !== e).reduce((a, z) => a | z.canli, 0) | e.canli; if (x.f > e.f * 1.7 && x.f - e.f > 150) kotu.push(c + ": " + e.f + " → " + x.f); if (x.canli && !(x.canli & kal) && !/jean|denim/.test(x.ad)) kotu.push(c + ": renk " + x.ad); }
      bak("Okuma: değişen parça eskisine yakın fiyattan ve kombinin renklerinden gelir (yapay zekâyla ve onsuz)", n >= 5 && !kotu.length, n + " · " + kotu.join(" | ")); }
    { await tik("[data-aiyeni]", 150); await yaz("kadın ofis kombini", J({ is: "yeni", kisi: "kadin", yer: "ofis" })); await yaz("ayakkabı kırmızı olsun", J({ parcalar: [P("ayakkabı", "degistir", { renk: "kırmızı" })] })); bak("Okuma: yazılan renk kombinin rengine uymasa da gelir", /kirmizi|bordo/.test(bul("ayak").ad), bul("ayak").ad); }
    // Çocuk kombini (280'in iPhone turu): sweatshirt 5-6 yaş, jean 13-14 yaş, bot 31 yan yana gelmişti. Ortak yaş uygulamanın kendi hesabından değil, bedenlerden burada yeniden bulunur
    { const NO = { 3: [25, 26], 4: [27, 28], 5: [28, 29], 6: [30, 31], 7: [31, 32], 8: [33, 34], 9: [34, 35], 10: [35, 35], 11: [36, 36], 12: [37, 37] };
      const uyar = (x, y) => x.szt.some(t => { const v = t.slice(2).replace(/,/g, "."), n = (v.match(/\d+(\.\d+)?/g) || []).map(Number), a = n[0], b = n[n.length - 1]; return t[0] === "a" ? /^[\d.\- /]+$/.test(v) && a <= NO[y][1] && b >= NO[y][0] : /^[\d\- /]+( Yaş)?$/.test(v) && a <= y && y <= b; });
      const ortak = () => { const g = A().gercek().filter(x => !/^(canta|aksesuar|taki)$/.test(x.kat)); return Object.keys(NO).map(Number).filter(y => g.length > 1 && g.every(x => uyar(x, y))); }, kotu = []; let n = 0;
      const dene = ad => { n++; const o = ortak(), y = kb().yas, ust = (y0() || {}).textContent || ""; if (!o.includes(y) || !ust.includes(y + " yaş")) kotu.push(ad + ": yaş " + y + ", ortak " + o.join() + ", " + ust); }, y0 = () => y.d.querySelector(".pano-bas p");
      for (const [ilk, kisi, yas, ...sonra] of [["Çocuk için kombin bul renkli oslun ucuz olsun. Kız için", "kiz", 0, "ayakkabısı pembe olsun", "mont ekle"], ["kız çocuk kombini", "kiz", 0, "botu değiştir"], ["erkek çocuk kombini", "oglan", 0, "pantolon yerine eşofman altı", "9 yaşında"], ["6 yaş kız çocuk kombini", "kiz", 6, "elbise yerine pantolon"]]) {
        await tik("[data-aiyeni]", 150); await yaz(ilk, J({ is: "yeni", kisi, yas, renkli: /renkli/.test(ilk), ucuz: /ucuz/.test(ilk) })); dene(ilk); const y1 = kb().yas; if (yas && y1 !== yas) kotu.push(ilk + ": yaş " + y1);
        if (/renkli/.test(ilk) && !A().gercek().some(x => /^(yesil|kirmizi|pembe|mor|sari|turuncu)$/.test(x.ana))) kotu.push("renkli parça yok: " + A().gercek().map(x => x.ana).join());
        for (const c of sonra) { await yaz(c, null); dene(c); const s = /^(\d+) yaş/.exec(c); if (kb().yas !== (s ? +s[1] : y1)) kotu.push(c + ": yaş " + y1 + " → " + kb().yas); }
        await tik("[data-kskaristir]", 400); dene("Karıştır"); }
      bak("Okuma: çocuk kombininde bütün parçalar aynı yaşa uyar, yaş panoda yazar; değiştirince, ekleyince, karıştırınca da", n >= 12 && !kotu.length, n + " · " + kotu.join(" | ")); }
    // Düğünde Karıştır eşofman altı, ilk kuruluş mavi bağcıklı trekking botu ("Bot Bohi Erkek Çocuk Siyah Bot") getirmişti: seçilen de "Değiştir"in adayları da böyle olmaz
    { const kotu = new Set(), KOTU = /\b(jogger|esofman|parasut|kargo|sweat\w*|yagmur|cizme\w*|trek\w*|outdoor|bungee|bohi|rapthor|andor|batman|spiderman|runner|terlik|krampon)\b/; let n = 0;
      const bak1 = ad => { for (const p of A().pano()) { if (!/^(pantolon|spor|ayakkabi|bot)$/.test(p.pc.kategori)) continue; n++; if (!p.n) kotu.add(ad + ": boş " + p.pc.arama); [p.ad].concat(p.adaylar.map(x => x[0])).forEach(x => { if (KOTU.test(x)) kotu.add(ad + ": " + x); }); } };
      for (const [q, kisi, yas, yer] of [["7 yaş erkek çocuk düğün kombini", "oglan", 7, "düğün"], ["4 yaş erkek çocuk düğün kombini", "oglan", 4, "düğün"], ["11 yaş erkek çocuk mezuniyet kombini", "oglan", 11, "mezuniyet"], ["kız çocuk düğün kombini", "kiz", 0, "düğün"]]) {
        await tik("[data-aiyeni]", 150); await yaz(q, J({ is: "yeni", kisi, yas, yer })); bak1(q); for (let i = 0; i < 5; i++) { await tik("[data-kskaristir]", 250); bak1(q + " Karıştır"); } }
      bak("Okuma: çocuk düğün kombinine eşofman altı, trekking botu, yağmur çizmesi girmez (ilk kuruluş, Karıştır, Değiştir)", n >= 40 && !kotu.size, n + " · " + [...kotu].slice(0, 6).join(" | "));
      await tik("[data-aiyeni]", 150); await yaz("7 yaş erkek çocuk düğün kombini", J({ is: "yeni", kisi: "oglan", yas: 7, yer: "düğün" })); await yaz("ayakkabı sneaker olsun", null); bak("Okuma: çocuk düğün kombininde kişinin yazdığı sneaker gelir", /sneaker/.test((A().pano().find(p => p.pc.kategori === "ayakkabi") || { pc: {} }).pc.arama || ""), A().pano().map(p => p.pc.arama).join()); }
    // "Spor şık" 0 parça veriyordu (spor şablonu, şık süzgeci): iki stilin arası kurulur, çelişen iki stil hiçbir zaman boş kalmaz
    { const kotu = [], OLMAZ = /\b(esofman|jogger|kargo|tayt|topuklu|kosu|spor cantasi|abiye|krampon)\b/; let n = 0;
      const bak1 = (ad, ss) => { const p = kb() ? A().pano() : []; n++; if (!tamam() || p.some(x => !x.n)) kotu.push(ad + ": " + p.map(x => x.pc.arama + " " + x.n).join()); if (!ss || !p.length) return;
        const kat = p.map(x => x.pc.kategori); if (!kat.includes("pantolon") || !kat.includes("ayakkabi") || !kat.some(k => /^(triko|ceket|gomlek|tisort)$/.test(k))) kotu.push(ad + ": " + kat.join()); p.forEach(x => { if (OLMAZ.test(x.ad)) kotu.push(ad + ": " + x.ad); }); };
      for (const [kisi, kim] of [["kadin", "kadın"], ["erkek", "erkek"]]) for (const [soz, stil, ss] of [["spor şık", ["spor", "şık"], 1], ["sportif şık", ["sportif", "şık"], 1], ["rahat ama şık", ["rahat", "şık"], 1], ["smart casual", ["smart casual"], 1], ["sokak ama şık", ["sokak", "şık"]], ["klasik spor", ["klasik", "spor"]], ["sade spor", ["sade", "spor"]]])
        for (const cv of [J({ is: "yeni", kisi, stil }), null]) { await tik("[data-aiyeni]", 150); await yaz(kim + " " + soz + " kombin", cv); const ad = kim + " " + soz + (cv ? "" : " (AI yok)"); bak1(ad, ss); if (ss) for (let i = 0; i < 2; i++) { await tik("[data-kskaristir]", 250); bak1(ad + " Karıştır", ss); } }
      for (const m of ["Koton", "FLO"]) { await tik("[data-aiyeni]", 150); await yaz("erkek " + m + "'dan spor şık kombin", J({ is: "yeni", kisi: "erkek", stil: ["spor", "şık"], magaza: m })); 
        // Mağaza seçilince parça yalnız oradan: o tarzda giysisi yoksa kombin kurulmaz ve yazar, ayakkabısı yoksa o yazar
        await bekle(600); await y.durul(); const g = kb() ? A().gercek() : [], K = m.toLowerCase(), ek = y.d.getElementById("app").textContent, dolu = g.some(x => x.rol === "ust") && g.some(x => x.rol === "alt") && (g.some(x => x.rol === "ayak") || /mağazasında uygun ayakkabı yok/.test(ek)); n++;
        if (/mağazasında bu tarzda erkek kombini yok/.test(ek) ? y.d.querySelector(".pano .ks") : !dolu || g.some(x => x.s !== K || OLMAZ.test(x.ad))) kotu.push("erkek " + m + ": " + ek.slice(-160) + " " + g.map(x => x.rol + ":" + x.s + ":" + x.ad).join()); }
      await tik("[data-aiyeni]", 150); await yaz("kadın düğün kombini", J({ is: "yeni", kisi: "kadin", yer: "düğün" })); await yaz("daha spor şık olsun", J({ stil: ["spor", "şık"] })); bak1("düğünden sonra spor şık", 1);
      bak("Okuma: “spor şık”, “rahat ama şık” günlük şık kombin kurar; çelişen iki stil boş kalmaz (yapay zekâyla ve onsuz)", n >= 40 && !kotu.length, n + " · " + kotu.slice(0, 6).join(" | ")); }
    /* Gidilen yer mevsimin önüne geçer (28 Aralık 2026: aralıkta "bali kombini yap" mont ve bot getiriyordu). AI alanlarıyla (gidilen, mevsim: api/anla.js),
       eski sunucu cevabıyla (yalnız "tatil", kış) ve AI yokken */
    { A().ayAyarla(11); const kotu = [], KIS = /\b(mont|kaban|palto|sweat\w*|kazak|h[ıi]rka|bot|[çc]izme|kadife|polar|y[üu]nl[üu])\b/i; let n = 0;
      const bakYaz = ad => { n++; const g = A().gercek(), k = g.filter(x => KIS.test(x.ad) || /^(mont|bot|sweat|triko)$/.test(x.pc && x.pc.kategori || "")); if (kb().mevsim !== "yaz" || !/^Yaz tatili/.test(kb().baslik) || kb().slotlar.some(s => /^(mont|bot|sweat|triko)$/.test(s.pc.kategori)) || k.length || !tamam()) kotu.push(ad + ": " + kb().baslik + " " + kb().mevsim + " " + kb().slotlar.map(s => s.pc.arama).join() + " " + k.map(x => x.ad).join()); };
      for (const [kisi, kim] of [["kadin", "kadın"], ["erkek", "erkek"], ["kiz", "7 yaş kız çocuk"], ["oglan", "7 yaş erkek çocuk"]]) for (const yer of ["bali", "Maldivler", "Phuket", "Dubai", "Sidney"]) {
        const q = kim + " " + yer + " kombini yap", yas = /^(kiz|oglan)$/.test(kisi) ? 7 : 0;
        for (const c of yer === "bali" ? [J({ is: "yeni", kisi, yas, yer: "tatil", gidilen: "Bali", mevsim: "yaz" }), J({ is: "yeni", kisi, yas, yer: "tatil", mevsim: "kis" }), null] : [kisi === "kadin" ? null : J({ is: "yeni", kisi, yas, yer: "tatil", mevsim: "kis" })]) { await tik("[data-aiyeni]", 150); await yaz(q, c); bakYaz(q + (c ? " AI" : "")); } }
      bak("Okuma: aralıkta Bali, Maldivler, Phuket, Dubai, Sidney kombini yazlıktır; mont, bot, sweatshirt gelmez, başlık yaz der (yapay zekâyla ve onsuz)", n === 28 && !kotu.length, n + " · " + kotu.slice(0, 4).join(" | "));
      const G = []; for (const [q, c, m, b] of [["kadın uludağ kombini", J({ is: "yeni", kisi: "kadin", yer: "tatil", gidilen: "Uludağ", mevsim: "kis" }), "kis", /^Kayak/], ["erkek erzurum kombini", J({ is: "yeni", kisi: "erkek", yer: "tatil", gidilen: "Erzurum", mevsim: "kis" }), "kis", /^Kış/], ["erkek erzurum kombini", null, "kis", /^Kış/], ["kadın Balıkesir kombini", null, "kis", /^Kış/], ["kadın kışın bali kombini", null, "yaz", /^Yaz/], ["kadın yazın Paris tatili kombini", null, "yaz", /^Yaz/], ["kadın Bali kayak kombini", null, "kis", /^Kayak/]]) {
        await tik("[data-aiyeni]", 150); await yaz(q, c); const mv = kb().mevsim || kb().slotlar[0].pc.m; if (mv !== m || !b.test(kb().baslik)) G.push(q + ": " + mv + " " + kb().baslik); }
      bak("Okuma: Uludağ kayak, Erzurum kış kombinidir; Balıkesir Bali sayılmaz, “kışın Bali” yine yazlıktır", !G.length, G.join(" | "));
      const H = []; for (const [q, c] of [["bali diyorum kış diyo", J({ yer: "tatil", gidilen: "Bali", mevsim: "yaz" })], ["bali diyorum kış diyo", null], ["orası sıcak olur", J({})], ["dubaiye gidicem", null]]) { await tik("[data-aiyeni]", 150); await yaz("kadın kış kombini", J({ is: "yeni", kisi: "kadin", mevsim: "kis" })); await yaz(q, c);
        if (kb().mevsim !== "yaz" || /Kış/.test(kb().baslik) || kb().slotlar.some(s => /^(mont|bot|sweat|triko)$/.test(s.pc.kategori)) || !tamam()) H.push(q + (c ? " AI" : "") + ": " + kb().baslik + " " + kb().slotlar.map(s => s.pc.arama).join()); }
      A().ayAyarla(null); bak("Okuma: kış kombini açıkken “bali diyorum kış diyo” yazınca kombin yazlık olur", !H.length, H.join(" | ")); }
    // iPhone denemesi: ofis kombininde "pantolon yerine etek olsun" Sportive'in beyaz tenis eteğini getirmişti (adı "günlük stil etek"); düğünde, akşam yemeğinde de gelmez
    { const kotu = new Set(), KOTU = /\b(ispirare|kiona|doppyo|tenis|tennis|antrenman|kosu|golf|fitness|training|active|biker|taytli|etek uclu|etek ucu)\b/; let n = 0;   // "etek uçlu üst" etek değildir (Android denemesi)
      const bak1 = ad => { for (const p of A().pano()) { if (!/\betek\b/.test(p.pc.arama || "")) continue; n++; if (!p.n) kotu.add(ad + ": boş"); [p.ad].concat(p.adaylar.map(x => x[0])).forEach(x => { if (KOTU.test(x)) kotu.add(ad + ": " + x); }); } };
      for (const [ilk, yer, c, eski] of [["kadın ofis kombini", "ofis", "pantolon yerine etek olsun", "pantolon"], ["kadın ofis kombini", "ofis", "pantolon yerine beyaz etek olsun", "pantolon"], ["kadın düğün kombini", "düğün", "elbise yerine etek", "elbise"], ["kadın akşam yemeği kombini", "akşam yemeği", "elbise yerine etek", "elbise"]])
        for (const cv of [J({ parcalar: [P(eski, "degistir", /beyaz/.test(c) ? { tur: "etek", renk: "beyaz" } : { tur: "etek" })] }), null]) { await tik("[data-aiyeni]", 150); await yaz(ilk, J({ is: "yeni", kisi: "kadin", yer })); await yaz(c, cv); const ad = c + (cv ? "" : " (AI yok)"); bak1(ad); for (let i = 0; i < 3; i++) { await tik("[data-kskaristir]", 250); bak1(ad + " Karıştır"); } }
      bak("Okuma: ofis, düğün ve akşam yemeği kombinine tenis eteği, spor etek, etek uçlu üst girmez (yapay zekâyla ve onsuz, Karıştır, Değiştir)", n >= 20 && !kotu.size, n + " · " + [...kotu].slice(0, 6).join(" | ")); }
    /* Android 280 ön turu: daha önce Kadın seçen kişi "kız arkadaşımla sinemaya" yazınca sorulmadan kadın kombini kuruluyordu. Modelin alanlarında yeri olmayan
       sözler (yanındaki kişi, tesettür, hamile, "18 aylık", yalnız ayakkabının markası) kişinin kendi cümlesinden okunur */
    { const kotu = [], kim = () => { const m = A().durum(); return m.kb ? m.kb.cins + (m.kb.cc || "") : "sorar"; };
      const kur = async (kayitli, q, o) => { await tik("[data-aiyeni]", 150); await yaz(kayitli === "kadin" ? "kadın günlük kombin" : "erkek günlük kombin", null); await tik("[data-aiyeni]", 150); await yaz("günlük bir kombin", J({ is: "yeni", yer: "günlük" })); await tik('[data-kurkim="' + kayitli + '"]', 500); await tik("[data-aiyeni]", 150); await yaz(q, J(Object.assign({ is: "yeni" }, o))); };
      for (const [kayitli, q, o, bek] of [["kadin", "kız arkadaşımla sinemaya gideceğim ne giysem", { yer: "randevu" }, "sorar"], ["kadin", "hanımla akşam yemeğine gidiyoruz", { yer: "akşam yemeği", kisi: "kadin" }, "sorar"], ["erkek", "kocamla yemeğe çıkcam ne giyeyim", { yer: "akşam yemeği" }, "sorar"],
        ["kadin", "kızımla parka gidiyoruz ne giysem", { kisi: "kiz" }, "kadin"], ["kadin", "eşimle düğüne gidiyoruz ne giysem", { yer: "düğün", kisi: "erkek" }, "kadin"], ["erkek", "anneme günlük kombin", { yer: "günlük" }, "kadin"], ["kadin", "kız arkadaşıma şık kombin", { kisi: "kadin", stil: ["şık"] }, "kadin"], ["kadin", "kızım için okul kombini", { kisi: "kiz", yer: "okul" }, "cocukkiz"],
        ["kadin", "18 aylık kızıma kombin", { kisi: "kiz", yas: 18 }, "cocukkiz"], ["erkek", "tesettürlüyüm düğüne ne giysem", { yer: "düğün" }, "kadin"]]) {
        await kur(kayitli, q, o); if (kim() !== bek) kotu.push(q + ": " + kim() + ", beklenen " + bek);
        if (/tesett/.test(q) && (!kb() || !kb().tes)) kotu.push("tesettür uygulanmadı"); if (/18 ayl/.test(q) && (!kb() || kb().yas !== 1.5)) kotu.push("18 aylık: " + (kb() && kb().yas)); }
      bak("Okuma: yanındaki kişi (“kız arkadaşımla”) kombinin sahibi sayılmaz, “kız arkadaşıma” sayılır; tesettür ve “18 aylık” kaybolmaz", !kotu.length, kotu.join(" | "));
      await tik("[data-aiyeni]", 150); await yaz("adidas ayakkabılı spor kombin erkek", J({ is: "yeni", kisi: "erkek", stil: ["spor"], magaza: "adidas" })); bak("Okuma: “adidas ayakkabılı” yalnız ayakkabının markasıdır", kb() && !kb().marka && kb().slotlar.some(s => s.pc.mar && /adidas/.test(s.pc.mar[0])), kb() && [kb().marka, kb().slotlar.map(s => s.pc.arama + "@" + (s.pc.mar || [])[0]).join()]);
      await tik("[data-aiyeni]", 150); await yaz("kadın ofis kombini", J({ is: "yeni", kisi: "kadin", yer: "ofis" })); await yaz("tesettüre uygun olsun", J({ stil: ["tesettür"] })); bak("Okuma: açık kombinde “tesettüre uygun olsun” aynı yer için yeniden kurar", kb().tes === 1 && kb().cins === "kadin" && /^İş/.test(kb().baslik), [kb().tes, kb().baslik]); }
    y.w.close();
  } });
  // 5d) Kombin paylaşma: panodan ve kayıtlı kombinden bağlantı; bağlantıyı açan aynı ürünlerle aynı kombini görür
  bolum(24, async () => { if (katVar) {
    let paylasilan = null;
    const onceP = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.navigator.share = async o => { paylasilan = o; };
      w.fetch = async (u) => /asistan/.test(String(u)) ? { ok: false, status: 503, json: async () => ({ hata: "Dipbu AI bugünlük doldu." }) } : { ok: false, json: async () => ({}) }; };
    const a = await ac("/ai", onceP);
    const tik = async (sec, ms) => { const el = a.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new a.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200); return true; };
    const ta = a.d.getElementById("aiq"); ta.value = "iş görüşmesi için kombin"; ta.closest("form").dispatchEvent(new a.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(250);
    await tik('[data-kurkim="kadin"]', 700); await a.durul();
    const urunler = [...a.d.querySelectorAll(".pano .ks .pcard")].map(k => k.getAttribute("href"));
    await tik("[data-kspaylas]", 300);
    const url = paylasilan && paylasilan.url || "";
    bak("kombin paylaş: panoda Paylaş, bağlantı ve parça listesi gidiyor", /^https:\/\/dipbu\.app\/ai\?kombin=[A-Za-z0-9_-]+$/.test(url) && /Toplam/.test(paylasilan.text) && urunler.length >= 3, url.slice(0, 60) + " · " + String(paylasilan && paylasilan.text).slice(0, 80));
    await tik("[data-kskaydet]", 300); paylasilan = null;
    const f = await ac("/favoriler?s=kombin", w => { const ls = a.w.localStorage.getItem("ir-kombinler"); onceP(w); w.localStorage.setItem("ir-kombinler", ls); });
    const pb = f.d.querySelector("[data-kmbpaylas]"); if (pb) { pb.dispatchEvent(new f.w.MouseEvent("click", { bubbles: true })); await bekle(300); }
    bak("kombin paylaş: kayıtlı kombin kartından da paylaşılıyor", !!paylasilan && /ai\?kombin=/.test(paylasilan.url));
    f.w.close();
    // Bağlantıyı başka biri açar: aynı parçalar, aynı ürünler; adres /ai'ye döner
    const b = await ac(url.replace("https://dipbu.app", ""), w => { w.DIPBU_TEST = {}; w.localStorage.clear(); });
    const urunler2 = [...b.d.querySelectorAll(".pano .ks .pcard")].map(k => k.getAttribute("href"));
    bak("kombin paylaş: bağlantıyı açan aynı kombini aynı ürünlerle görüyor", urunler2.length === urunler.length && urunler2.every((h, i) => h === urunler[i]) && /paylaşılan kombini/.test(b.d.getElementById("app").textContent) && b.w.location.pathname === "/ai" && !b.w.location.search, urunler2.length + "/" + urunler.length + " · " + b.w.location.search.slice(0, 30));
    // Açanın kayıtlı tercihi (Hepsi tek mağaza, beden M) bağlantıdaki ürünleri değiştirmez: kendi ürünleriyle, karışık modda
    const kayitli = a.w.localStorage.getItem("ir-kombinler");
    const b2 = await ac(url.replace("https://dipbu.app", ""), w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-ai-tercih", JSON.stringify({ mag: "tek", beden: { kadin: { t: ["g:M"] } } })); });
    const urunler3 = [...b2.d.querySelectorAll(".pano .ks .pcard")].map(k => k.getAttribute("href"));
    bak("kombin paylaş: açanın tercihi (tek mağaza, beden M) varken de aynı ürünler, karışık mod", urunler3.length === urunler.length && urunler3.every((h, i) => h === urunler[i]) && !!b2.d.querySelector('.pano [data-kbmag=""].on'), urunler3.length + "/" + urunler.length);
    // Kayıtlı kombin de kendi ürünleriyle, karışık modda açılır
    const f2 = await ac("/favoriler?s=kombin", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-kombinler", kayitli); w.localStorage.setItem("ir-ai-tercih", JSON.stringify({ mag: "tek", beden: { kadin: { t: ["g:M"] } } })); });
    const ac2 = f2.d.querySelector("[data-kmbac]"); if (ac2) { ac2.dispatchEvent(new f2.w.MouseEvent("click", { bubbles: true })); await bekle(700); await f2.durul(); }
    const urunler4 = [...f2.d.querySelectorAll(".pano .ks .pcard")].map(k => k.getAttribute("href"));
    bak("kayıtlı kombin: tercih varken de kendi ürünleriyle, karışık modda açılıyor", urunler4.length === urunler.length && urunler4.every((h, i) => h === urunler[i]) && !!f2.d.querySelector('.pano [data-kbmag=""].on'), urunler4.length + "/" + urunler.length);
    bak("kombin paylaş: JS hatası yok", a.hatalar.length === 0 && b.hatalar.length === 0 && b2.hatalar.length === 0 && f2.hatalar.length === 0, a.hatalar.concat(b.hatalar, b2.hatalar, f2.hatalar).join(" · "));
    a.w.close(); b.w.close(); b2.w.close(); f2.w.close();
    const c = await ac("/ai?kombin=bozuk!!", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); });
    bak("kombin paylaş: bozuk bağlantıda sayfa açılıyor, hata yok", !!c.d.getElementById("aiq") && c.hatalar.length === 0, c.hatalar.join(" · "));
    c.w.close();
  } });
  // 5g) Günün kombini (yayında tools/gunun-kombini.js yazar: data/gunun-kombini.js) ve kayıtlı profillerin "Kimin için"de durması
  bolum(31, async () => { if (katVar) {
    const nrm = x => String(x || "").toLocaleLowerCase("tr-TR").replace(/[ışğüöçâîû]/g, c => ({ ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u" })[c]).replace(/[^a-z0-9]+/g, " ");
    const gkDosya = path.join(ROOT, GKD), wg = {};
    if (fs.existsSync(gkDosya)) new Function("window", fs.readFileSync(gkDosya, "utf8"))(wg);
    const G = gkSon(wg.GUNUN_KOMBINI);
    if (!G || !G.kadin || !G.erkek) { bak("günün kombini: dosyada bugünün kadın ve erkek kombini var", false, fs.existsSync(gkDosya) ? "bugün yok" : "dosya yok"); return; }
    bak("günün kombini: bugün kadın ve erkek için en az 3 parça, her parça fotoğraflı, bağlantılı, fiyatlı", ["kadin", "erkek"].every(c => G[c].parcalar.length >= 3 && G[c].parcalar.every(p => /^https:\/\//.test(p.img) && /^https:\/\//.test(p.u) && p.n && p.f > 0)),
      ["kadin", "erkek"].map(c => G[c].parcalar.length).join("/"));
    const ay = new Date(Date.now() + 3 * 3600e3).getUTCMonth(), kis = ay <= 1 || ay === 11;
    const metinler = Object.values((wg.GUNUN_KOMBINI || {}).gunler || {}).flatMap(g => ["kadin", "erkek"].flatMap(c => g[c] ? g[c].parcalar.map(p => [p.pc.kategori, nrm(p.n + " " + p.u)]) : []));
    bak("günün kombini: kışın kısa kollu gömlek ve bluz, şort, sandalet, terlik yok", !kis || metinler.every(([k, t]) => !(/^(gomlek|bluz)$/.test(k) && /\b(kisa kol|kisa kollu|kolsuz|askili)\b/.test(t)) && !/\b(sort|sortu|bermuda|sandalet|terlik)\b/.test(t)),
      metinler.filter(([k, t]) => /\b(kisa kol|sort|bermuda|sandalet|terlik)\b/.test(t)).map(x => x[1].slice(0, 60)).join(" | "));
    bak("günün kombini: dosyada sistemin üreteceği manken ürünleri (mnk) ve ürün sayfası bilgisi", ["kadin", "erkek"].every(c => Array.isArray(G[c].mnk) && G[c].mnk.length >= 2 && G[c].mnk.every(u => /^https:\/\//.test(u.img) && u.rol) && G[c].parcalar.every(p => p.id && p.p && p.s)) && wg.GUNUN_KOMBINI.kural >= 2,
      ["kadin", "erkek"].map(c => (G[c].mnk || []).length).join("/"));
    /* Dosya inmezse kart uygulama kapanana kadar kaybolmaz (26 Aralık): kendiliğinden, ana sayfaya dönünce ve internet gelince yeniden istenir */
    { const GD = "/data/gunun-kombini.js", say = t => t.d.querySelectorAll(".section.gk .kk-kart").length, git = async (t, y) => { t.w.history.pushState(null, "", y); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(500); }, gel = async t => { for (let i = 0; i < 25 && !say(t); i++) await bekle(200); return say(t); };
      const ac0 = () => ac("/", w => w.localStorage.clear());
      const dene = async (ad, is) => { ENGEL.add(GD); let t; try { t = await ac0(); const once = say(t), n = await is(t); bak("günün kombini, dosya inmedi: " + ad, once === 0 && n === 2, once + " → " + n); } finally { ENGEL.delete(GD); if (t) t.w.close(); } };
      await dene("birkaç saniye sonra kendiliğinden yeniden istenir", async t => { ENGEL.delete(GD); return gel(t); });
      await dene("internet gelince yeniden istenir", async t => { ENGEL.delete(GD); t.w.dispatchEvent(new t.w.Event("online")); await bekle(600); return say(t); });
      await dene("sonraki denemeler de olmadıysa ana sayfaya dönünce yeniden istenir", async t => { await bekle(12500); ENGEL.delete(GD); await git(t, "/profil"); const n0 = t.w.Date.now; t.w.Date.now = () => n0() + 20e3; await git(t, "/"); return gel(t); });
      ENGEL.add(GD); let t; try { t = await ac0(); ENGEL.delete(GD); GECIK.set(GD, 2000); t.w.dispatchEvent(new t.w.Event("online")); await bekle(100); const once = say(t), b = t.d.querySelector("[data-fopen]"); if (b) b.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(3500);
        const acik = !!t.d.querySelector("#sheet.open"), ara = say(t); const k = t.d.querySelector("#sheet [data-close-sheet]"); if (k) k.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(800);
        bak("günün kombini: dosya pencere açıkken inerse kart pencere kapanınca gelir", once === 0 && acik && ara === 0 && say(t) === 2, [once, acik, ara, say(t)].join(" · ")); } finally { ENGEL.delete(GD); GECIK.delete(GD); if (t) t.w.close(); } }
    // Ana sayfa (Hepsi): iki kart; "Kombini aç" kombinin kendi sayfasını açar (Dipbu AI'daki kombine dokunmaz)
    const a = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); });
    const kartlar = a.d.querySelectorAll(".section.gk .kk-kart");
    bak("günün kombini: ana sayfada kadın ve erkek kartı, Kombini aç; Mankende gör düğmesi yok (görseli sistem üretir)", kartlar.length === 2 && !!a.d.querySelector('[data-gkac="kadin"]') && !!a.d.querySelector('[data-gkac="erkek"]') && !a.d.querySelector("[data-gkmanken], .gk-kart [data-ksmanken]"), kartlar.length + " kart");
    bak("günün kombini: ana sayfa katalog dosyası indirmiyor", a.istenen.filter(f => f !== "index.js").length === 0, a.istenen.join(", "));
    const gkTik = async (sec, ms) => { const el = typeof sec === "string" ? a.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new a.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 500); await a.durul(); return true; };
    await gkTik('[data-gkac="erkek"]', 600);
    const satirlar = [...a.d.querySelectorAll(".gkp .gkp-r")];
    bak("günün kombini: Kombini aç kendi sayfasında aynı ürünlerle açılıyor, Dipbu AI'a dokunmuyor", /gunun-kombini\/erkek/.test(a.w.location.pathname + a.w.location.hash) && satirlar.length === G.erkek.parcalar.length &&
      satirlar.every((r, i) => r.getAttribute("data-pu") === G.erkek.parcalar[i].u && /^#?\/dipbu\?p=/.test(r.getAttribute("href") || "")) && !a.w.DIPBU_TEST.ai.durum().kb && a.istenen.filter(f => f !== "index.js").length === 0,
      satirlar.length + " satır · " + (a.w.location.pathname + a.w.location.hash));
    bak("günün kombini: sayfada toplam, Kaydet, Paylaş ve Dipbu AI'da değiştir", /Toplam/.test(a.d.querySelector(".gkp").textContent) && !!a.d.querySelector("[data-gkkaydet]") && !!a.d.querySelector("[data-gkpaylas]") && !!a.d.querySelector("[data-gkduzenle]"));
    bak("günün kombini: “Güncel fiyat ve stok ürünün sayfasında” yazmaz (Bahadır, 26 Aralık)", !/ürünün sayfasında/.test(a.d.querySelector(".gkp").textContent));
    // Tümünü sepete ekle (25 Aralık): katalog ancak basınca iner; beden bilinmiyorsa sorulur, seçilmeden sepete girmez
    { const sp = () => JSON.parse(a.w.localStorage.getItem("ir-cart") || "[]"), once = sp().length, dug = () => (a.d.querySelector(".gkp-sepet") || {}).textContent || "";
      bak("günün kombini: Tümünü sepete ekle düğmesi var", /Tümünü sepete ekle/.test(dug()));
      await gkTik("[data-gksepet]", 200); for (let i = 0; i < 90 && !a.d.querySelector("#sheet .ksb") && /Ekleniyor/.test(dug()); i++) await bekle(200); await bekle(300);
      const satir = [...a.d.querySelectorAll("#sheet .ksb")], adet = sp().length;
      bak("günün kombini: beden bilinmiyorsa sorulur, seçilmeden sepete girmez", satir.length >= 2 && adet === once && !a.d.querySelector("#sheet .fo.on"), satir.length + " soru, sepette " + adet);
      const sec = satir.map(s => { const b = s.querySelector(".fo"); b.dispatchEvent(new a.w.MouseEvent("click", { bubbles: true })); return b.dataset.sz; });
      await gkTik("[data-ksbitir]", 500); const c = sp(), yazi = a.d.getElementById("toast").textContent;
      bak("günün kombini: parçalar bir kez ve seçilen bedenle sepete girer, eklenmeyen söylenir", c.length >= 2 && new Set(c.map(x => x.u)).size === c.length && c.every(x => G.erkek.parcalar.some(p => p.u === x.u)) && c.filter(x => x.sz).map(x => x.sz).sort().join() === sec.slice().sort().join() &&
        (c.length === G.erkek.parcalar.length ? /Sepette/.test(dug()) : /eklenmedi/.test(yazi)), c.length + "/" + G.erkek.parcalar.length + " · " + yazi); }
    await gkTik("[data-gkkaydet]", 300);
    const kay = JSON.parse(a.w.localStorage.getItem("ir-kombinler") || "[]");
    bak("günün kombini: Kaydet kombinler listesine aynı ürünlerle yazıyor", kay.length === 1 && /Günün kombini/.test(kay[0].t) && kay[0].slotlar.every((sl, i) => sl.u === G.erkek.parcalar[i].u), JSON.stringify(kay.map(k => k.t)));
    await gkTik("[data-gkduzenle]", 700);
    let kb = a.w.DIPBU_TEST.ai.durum().kb;
    bak("günün kombini: Dipbu AI'da değiştir (açık kombin yokken) aynı ürünlerle panoyu kuruyor", /\/ai/.test(a.w.location.pathname + a.w.location.hash) && kb && kb.cins === "erkek" && kb.slotlar.length === G.erkek.parcalar.length &&
      kb.slotlar.every((sl, i) => sl.u === G.erkek.parcalar[i].u) && a.d.querySelectorAll(".pano .ks .pcard").length === G.erkek.parcalar.length, kb ? kb.slotlar.filter((sl, i) => sl.u !== G.erkek.parcalar[i].u).length + " farklı" : "kombin yok");
    bak("günün kombini: yalnız açılıp bakılan kombin sohbet sayılmaz, Geçmiş'e yazılmaz", a.w.DIPBU_TEST.sohbet.liste().length === 0);
    await gkTik("[data-kskilit]", 400);   // değiştirildi: artık sohbettir
    // Dipbu AI'da kombin açıkken başka kombin açılır: sorulmaz
    a.w.history.pushState(null, "", "/gunun-kombini/kadin"); a.w.dispatchEvent(new a.w.PopStateEvent("popstate")); await bekle(500); await a.durul();
    await gkTik("[data-gkduzenle]", 400);
    bak("günün kombini: Dipbu AI'da açık kombin varken sormadan açılır, önceki geçmişte durur", !a.d.getElementById("sheet") && a.w.DIPBU_TEST.sohbet.liste().some(x => x.kb && x.kb.cins === "erkek") && a.w.DIPBU_TEST.sohbet.liste().length === 1 && a.w.DIPBU_TEST.ai.durum().kb.cins === "kadin", a.w.DIPBU_TEST.sohbet.liste().map(x => x.t).join(" | "));
    kb = a.w.DIPBU_TEST.ai.durum().kb;
    bak("günün kombini: Kaydetmeden aç → kadın kombini Dipbu AI'da", !!kb && kb.cins === "kadin" && kb.slotlar.every((sl, i) => sl.u === G.kadin.parcalar[i].u),
      kb ? kb.cins + " · " + kb.slotlar.map((sl, i) => sl.u === G.kadin.parcalar[i].u ? "=" : i + ":" + String(sl.u).slice(8, 50) + (sl.uX ? " uX" : "") + (sl.uAra ? " uAra" : "")).join(" ") : "yok");
    /* 27 Aralık: günün kombini gün boyu aynı kalır; biten parça "Tükendi" yazar, toplama girmez. Bugünkü henüz kurulmadıysa dünkü görünür. */
    { const F = "/data/gunun-kombini.js", gunAd = i => new Date(Date.now() + 108e5 + i * 864e5).toISOString().slice(0, 10), k = JSON.parse(JSON.stringify(G)), e = k.erkek.parcalar, tl_ = l => a.w.DIPBU_TEST.gk.topla(l), rakam = x => String((x || {}).textContent || "").replace(/\D/g, ""); e[0].yok = 1;
      SAHTE.set(F, "window.GUNUN_KOMBINI = " + JSON.stringify({ at: new Date(Date.now() - 6e5).toISOString(), kural: 8, gunler: { [gunAd(0)]: { erkek: k.erkek }, [gunAd(-1)]: { kadin: k.kadin } } }) + ";");
      try { const t = await ac("/"), kart = c => t.d.querySelector('[data-gkac="' + c + '"] .kk-bilgi p'); bak("günün kombini: biten parça kartta yazar, toplama girmez; bugünkü kurulmadıysa dünkü görünür", /1 tükendi/.test((kart("erkek") || {}).textContent) && rakam({ textContent: kart("erkek").textContent.split("·").pop() }) === String(tl_(e.slice(1))) && !!kart("kadin") && !/tükendi/.test(kart("kadin").textContent), t.d.querySelector(".section.gk") ? t.d.querySelector(".section.gk").textContent.slice(0, 300) : "bölüm yok");
        t.w.history.pushState(null, "", "/gunun-kombini/erkek"); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(500); const r = [...t.d.querySelectorAll(".gkp .gkp-r")];
        bak("günün kombini: sayfasında biten parça Tükendi yazar, açılmaz; toplam satıştaki parçaların", r.length === e.length && /Tükendi/.test(r[0].textContent) && !r[0].getAttribute("href") && !/Tükendi/.test(r[1].textContent) && rakam(t.d.querySelector(".gkp .pano-top b")) === String(tl_(e.slice(1))) && !t.hatalar.length, t.hatalar.join(" | ") || r.map(x => x.textContent).join(" | ").slice(0, 300)); t.w.close(); } finally { SAHTE.delete(F); } }
    // Sosyal medyada paylaşılan gönderinin kalıcı sayfası (dipbu.app/k/<no>): günün kombini değişse de aynı ürünler
    {
      const K = c => { const o = JSON.parse(JSON.stringify(G[c])); return { no: 7, tur: "kombin", gun: "2026-12-01", cins: c, baslik: "Deneme kombini", k: o.k, ortam: o.ortam, gorsel: "", parcalar: o.parcalar.map((p, i) => i ? p : Object.assign(p, { yok: 1 })) }; }, kayit = K("erkek");
      const s = await ac("/k/7", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.DIPBU_K = { 7: kayit }; w.DIPBU_K_LISTE = [{ no: 7, gun: kayit.gun, tur: "kombin", cins: "erkek", baslik: kayit.baslik, top: 1000, gorsel: "" }]; });
      const r = [...s.d.querySelectorAll(".gkp .gkp-r")], top = s.w.DIPBU_TEST.gk.topla(kayit.parcalar.slice(1));
      bak("kombin paylaş: kalıcı sayfa (/k/7) o gönderinin ürünlerini gösteriyor; satıştan kalkan parça yazılı, toplama girmiyor", r.length === kayit.parcalar.length && /Satışta değil/.test(r[0].textContent) && !r[0].getAttribute("href") && r.slice(1).every((x, i) => x.getAttribute("data-pu") === kayit.parcalar[i + 1].u) &&
        (s.d.querySelector(".gkp .pano-top b") || {}).textContent.replace(/\D/g, "") === String(top) && !s.d.querySelector("[data-uygac]") && !s.hatalar.length, r.length + " satır · " + s.hatalar.join(" | "));
      // Sepet indirimini tek ürüne yapan mağazadan (data/campaigns.js TEK_INDIRIM) iki indirimli ürün: kombinin toplamı mağazanınkinden düşük yazılmaz (29 Aralık 2026)
      { const iki = (m, n) => ({ ...kayit, no: 8, parcalar: kayit.parcalar.map((p, i) => ({ ...p, yok: 0, old: 0, s: i < n ? m : "koton", f: i < n ? 900 : 500, et: i < n ? 1000 : 0 })) }), ek = 500 * (kayit.parcalar.length - 2), gor = async G => {
          const v = await ac("/k/8", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.DIPBU_K = { 8: G }; }), y = { t: v.d.querySelector(".gkp .pano-top b").textContent.replace(/\D/g, ""), f: [...v.d.querySelectorAll(".gkp-f b")].slice(0, 2).map(b => b.textContent).join(), n: /her ürüne ayrı yapmıyor/.test(v.d.querySelector(".gkp").textContent) }; v.w.close(); return y; };
        const h = await gor(iki("hatemoglu", 2)), h1 = await gor(iki("hatemoglu", 1)), o = await gor(iki("sportive", 2));
        bak("kombin: indirimi tek ürüne yapan mağazadan iki üründe etiket fiyatı ve toplamı yazılır; tek üründe ve öbür mağazada değişmez", h.t === String(2000 + ek) && h.f === "1.000 TL,1.000 TL" && h.n && h1.t === String(1400 + ek) && !h1.n && o.t === String(1800 + ek) && !o.n, JSON.stringify([h, h1, o, ek]));
        const T = s.w.DIPBU_TEST.gk.topla, P = require("./sosyal/sayfa").toplam, l = iki("hatemoglu", 2).parcalar;
        bak("kombin: uygulama ve paylaşım sayfası aynı toplamı verir", T(l) === P({ tur: "kombin", parcalar: l }) && T(l) === 2000 + ek, T(l)); }
      s.w.history.pushState(null, "", "/k"); s.w.dispatchEvent(new s.w.PopStateEvent("popstate")); await bekle(500); await s.durul();
      bak("kombin paylaş: /k son paylaşılanları listeliyor", (s.d.querySelector(".kpy-k") || { getAttribute() {} }).getAttribute("href") === "/k/7" || (s.d.querySelector(".kpy-k") || { getAttribute() {} }).getAttribute("href") === "#/k/7");
      const y = s.w.DIPBU_TEST.uygYol;
      bak("kombin paylaş: uygulamaya gelen bağlantıdan yalnızca paylaşılan sayfa açılıyor", y("app.dipbu://k/12") === "#/k/12" && y("https://dipbu.app/k/12?x=1") === "#/k/12" && !y("app.dipbu://giris") && !y("https://kotu.app/k/12") && !y("app.dipbu://k/12/../../git"));
      s.w.close();
    }
    // Seçili ürün panonun aday listesinde değilken dosyası daha iniyorsa yerine başka ürün konmaz (eskiden konuyor, ürün kayboluyordu); dosya inince o ürün gelir
    {
      const kb2 = a.w.DIPBU_TEST.ai.durum().kb, i = kb2 ? kb2.slotlar.findIndex(sl => sl.uOk && !sl.uX && sl.s) : -1;
      let F = "", U = "", S = ""; const listede = new Set((a.w.DEALS || []).map(x => x.u));   // indirim listesindeki ürün dosya beklemeden kendi kaydıyla gelir: denemeye uymaz
      if (i >= 0) for (const f of fs.readdirSync(KAT).sort()) {
        if (!f.endsWith(".js") || a.istenen.includes(f)) continue;
        const icerik = fs.readFileSync(path.join(KAT, f), "utf8"), m = icerik.match(/\["([^"|]+)\|([^"|\]]+)[^"\]]*"\]\s*=/);
        if (!m || m[2] !== kb2.slotlar[i].pc.kategori || m[1] === kb2.slotlar[i].s) continue;
        const kw = {}; try { new Function("window", icerik)(kw); } catch (e) { continue; }
        const o = Object.values(kw.KATALOG || {})[0], r = o && (o.r || []).find(x => /k/.test(x[5] || "") && x[2] > x[1] && x[4] && !listede.has(o.ub + x[3]));
        if (r) { F = f; U = o.ub + r[3]; S = m[1]; break; }
      }
      if (!F) bak("günün kombini: seçili ürünün dosyası inerken yerine başka ürün konmuyor", false, i < 0 ? "uygun parça yok" : "uygun dosya yok");
      else {
        GECIK.set(F, 3000);
        const sl = kb2.slotlar[i]; Object.assign(sl, { u: U, s: S }); delete sl.uOk; delete sl.uBek; delete sl.uAra; kb2.sec = false;
        const git = async (y, ms) => { a.w.history.pushState(null, "", y); a.w.dispatchEvent(new a.w.PopStateEvent("popstate")); await bekle(ms); };
        await git("/favoriler", 200); await git("/ai", 1300);
        const k1 = a.d.querySelectorAll(".pano .ks")[i], ara = sl.u === U && !!k1 && !!k1.querySelector(".isk-k");
        await bekle(3000); await a.durul();
        const k2 = a.d.querySelectorAll(".pano .ks")[i], son = a.w.DIPBU_TEST.ai.durum().kb.slotlar[i];
        bak("günün kombini: seçili ürünün dosyası inerken yerine başka ürün konmuyor; inince o ürün geliyor", ara && son.u === U && !!k2 && !k2.querySelector(".isk-k") && !!k2.querySelector(".pcard") && a.istenen.includes(F),
          [F, "beklerken: " + (ara ? "iskelet" : sl.u === U ? "başka kart" : "ürün değişti"), "sonra: " + (son.u === U ? "aynı ürün" : "değişti")].join(" · "));
        GECIK.delete(F);
      }
    }
    bak("günün kombini: JS hatası yok", a.hatalar.length === 0, a.hatalar.join(" · "));
    a.w.close();
    // Kadın seçiliyse yalnızca kadın kartı; Dipbu AI açılışında da bölüm var
    const b = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-gender", JSON.stringify("kadin")); });
    bak("günün kombini: Dipbu AI açılışında, kadın seçiliyken yalnızca kadın kartı", b.d.querySelectorAll(".section.gk .kk-kart").length === 1 && !!b.d.querySelector('[data-gkac="kadin"]'), b.d.querySelectorAll(".section.gk .kk-kart").length + " kart");
    b.w.close();
    // Kayıtlı profiller süzgeçte "Kimin için"de; "Beden"de değil
    const PROF = [{ id: "p1", ad: "Ben", k: "erkek", g: ["g:M"], a: ["a:43"], c: [], m: [] }];
    const f = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-kisiler", JSON.stringify(PROF)); });
    const fTik = el => el && el.dispatchEvent(new f.w.MouseEvent("click", { bubbles: true, cancelable: true }));
    const bekleS = async sec => { for (let i = 0; i < 40 && !f.d.querySelector(sec); i++) await bekle(250); return f.d.querySelector(sec); };
    fTik(f.d.querySelector('.lbar [data-fopen=""]')); await bekleS('[data-fview="k"]');
    fTik(f.d.querySelector('[data-fview="k"]')); const kk = await bekleS("#fs-body .fs-kisi");
    bak("profiller: kayıtlı profil süzgecin Kimin için bölümünde", !!kk && /Ben/.test(kk.textContent) && /Erkek/.test(kk.textContent), kk ? kk.textContent.slice(0, 60) : "yok");
    fTik(f.d.querySelector("[data-fback]")); await bekleS('[data-fview="b"]');
    fTik(f.d.querySelector('[data-fview="b"]')); await bekleS("#fs-body .szb, #fs-body .fs-wait");
    bak("profiller: Beden bölümünde kayıtlı profil yok", !!f.d.querySelector("#fs-body") && !f.d.querySelector("#fs-body .fs-kisi"));
    bak("profiller ve günün kombini: JS hatası yok", f.hatalar.length === 0, f.hatalar.join(" · "));
    f.w.close();
  } });
  // 5e) Kombin kalitesi: çocuğa yalnızca çocuk ürünü, kategori hatası olan ürün (aksesuar diye gelen şort) ve takım seti yok,
  // uygun ürünü olmayan parça gösterilmez, "Yakışır" önerileri uygun, stil notu, kendi kurallarımızla daha şık / ucuz / renkli
  bolum(37, async () => { if (katVar) {
    const onceE = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async (u) => /asistan/.test(String(u)) ? { ok: false, status: 503, json: async () => ({ hata: "Dipbu AI bugünlük doldu." }) } : { ok: false, json: async () => ({}) }; };
    const y = await ac("/ai", onceE);
    const tikY = async (sec, ms) => { const el = y.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 200);
      return true; };
    const yaz = async (q, ms) => { const ta = y.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new y.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(ms || 500); await y.durul(); };
    const YANLIS_KAT = /\b(sort|etek|elbise|pantolon|tisort|takimi?|tulum|body)\b/;
    // Kız çocuk düğün: önerilen bütün parçaları ekle; her parçanın adayları çocuk ürünü, kategorisi doğru, set değil
    await yaz("düğün için kombin", 300); await tikY('[data-kurkim="cocuk-kiz"]', 700); await y.durul();
    const cipler = [...y.d.querySelectorAll(".ai-ekle [data-ksekle]")].map(b => b.getAttribute("data-ksekle"));
    for (const c of cipler) await tikY('[data-ksekle="' + c + '"]', 300);
    await y.durul();
    const pano = y.w.DIPBU_TEST.ai.pano(), h = [];
    pano.forEach(p => { if (!p.n) return; p.adaylar.forEach(([a, ts, cocukMu]) => {
      if (/^(aksesuar|canta|taki)$/.test(p.pc.kategori) && YANLIS_KAT.test(a.replace(/\b[a-z]+ (detayli|desenli|baskili|kemerli|fiyonklu|cepli)\b/g, " ")) && !/\b(askisi|kemer|sapka|canta|kolye|saat)\b/.test(a)) h.push("[" + p.pc.arama + "] " + a.slice(0, 40));
      if (ts[0] === "set") h.push("set: " + a.slice(0, 40));
      if (/\b(bebek|0 \d+ yas|\d+ ay)\b/.test(a)) h.push("bebek: " + a.slice(0, 40));
      if (!/\b(cocuk|kids|kid|junior|jr|genc|yas|kiz)\b/.test(a) && !cocukMu) h.push("yetişkin?: " + a.slice(0, 40)); }); });
    bak("AI kalite: kız çocuk düğün, eklenen parçalar dahil hepsi çocuk ürünü, kategori hatası ve set yok", h.length === 0 && pano.length >= 2, cipler.join(",") + " || " + h.slice(0, 6).join(" ; "));
    const gorunen = y.d.querySelectorAll(".pano .ks").length;
    // Kız çocuk kış: kemer yerine "Şort Etek Kemer Tokalı", çanta yerine yetişkin tote gelmez
    await tikY("[data-aiyeni]", 100); await yaz("kış için kombin", 300); await tikY('[data-kurkim="cocuk-kiz"]', 700); await y.durul();
    for (const c of ["canta", "kemer", "sapka", "atki"]) { const b = y.d.querySelector('[data-ksekle="' + c + '"]'); if (b) { b.dispatchEvent(new y.w.MouseEvent("click", { bubbles: true })); await bekle(300); } }
    await y.durul();
    const kp = y.w.DIPBU_TEST.ai.pano(), kh = [];
    kp.forEach(p => p.adaylar.forEach(([a]) => { if (/^(canta|aksesuar|taki)$/.test(p.pc.kategori) && !/\b(cocuk|kids|kid|junior|jr|kiz|erkek|yas|genc|okul)\b/.test(a)) kh.push(a.slice(0, 40)); if (/\b(sort|etek)\b/.test(a) && p.pc.kategori === "aksesuar") kh.push(a.slice(0, 40)); }));
    bak("AI kalite: kız çocuk kış: çanta ve aksesuar adında çocuk ürünü, şort-etek yok", kh.length === 0, kh.slice(0, 5).join(" ; "));
    bak("AI kalite: uygun ürünü olmayan parça panoda gösterilmez (boş parça kartı yok)", !y.d.querySelector(".pano .ks.bos") && gorunen === pano.filter(p => p.n).length, gorunen + " kart / " + pano.length + " parça");
    bak("AI kalite: kız çocuğa kravat önerilmez", !cipler.includes("kravat"), cipler.join(","));
    // Eski kayıt (ortamı yok): başlığından resmi okunur, şapka ve tişört gösterilmez
    const ESKI = { m: [{ r: "a", t: "Kaydettiğin kombini açtım.", tur: "kombin" }], bil: { cins: "cocuk", cc: "kiz" }, ist: "", kb: { baslik: "Davet kombini", cins: "cocuk", cc: "kiz", butce: 0, sec: false, slotlar: [
      { pc: { kategori: "elbise", arama: "elbise", renk: "" }, kilit: false, u: "" }, { pc: { kategori: "ayakkabi", arama: "babet", renk: "" }, kilit: false, u: "" },
      { pc: { kategori: "aksesuar", arama: "şapka", renk: "" }, kilit: false, u: "" }, { pc: { kategori: "tisort", arama: "baskılı tişört", renk: "" }, kilit: false, u: "" }] } };
    const z = await ac("/ai", w => { onceE(w); w.sessionStorage.setItem("ir-ai-ot", String(Date.now())); w.localStorage.setItem("ir-ai", JSON.stringify(ESKI)); });
    const zb = [...z.d.querySelectorAll(".pano .ks")].filter(k => k.querySelector(".pcard")).map(k => k.querySelector(".ks-ust b").textContent);
    bak("AI kalite: ortamı yazılmamış eski davet kombininde şapka ve tişört gösterilmez", zb.length >= 2 && !zb.some(t => /şapka|tişört/i.test(t)), zb.join(", "));
    z.w.close();
    // Panoda da aynı kural (data/campaigns.js TEK_INDIRIM): sepet indirimini tek ürüne yapan mağazadan iki "Sepette" ürün varsa toplam etiket fiyatıyla; kampanya bittiyse denenecek ürün yoktur
    { const kt = k => { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, "hatemoglu-" + k + ".js"), "utf8"))(w); const o = w.KATALOG["hatemoglu|" + k], a = o.r.find(a => a[12] > a[1] && a[5] === "e" && a[6] && a[4]); return a && { u: /^https/.test(a[3]) ? a[3] : o.ub + a[3], n: a[0], f: a[1], et: a[12] }; };
      const P = [["gomlek", "gömlek"], ["pantolon", "pantolon"]].map(([k, ad]) => fs.existsSync(path.join(KAT, "hatemoglu-" + k + ".js")) && { k, ad, x: kt(k) }).filter(e => e && e.x), rakam = v => +String(v || "").replace(/[^\d]/g, "");
      if (P.length === 2) { const gor = async l => { const q = await ac("/ai", w => { onceE(w); w.sessionStorage.setItem("ir-ai-ot", String(Date.now())); w.localStorage.setItem("ir-ai", JSON.stringify({ m: [{ r: "a", t: "Kombin", tur: "kombin" }], bil: { cins: "erkek" }, ist: "", kb: { baslik: "Deneme", cins: "erkek", butce: 0, sec: false, slotlar: l.map(e => ({ pc: { kategori: e.k, arama: e.ad, renk: "" }, kilit: true, u: e.x.u, s: "hatemoglu" })) } })); });
            await q.durul(); const b = q.d.querySelector(".pano .pano-top b"), y = { t: rakam((b || {}).textContent), n: /her ürüne ayrı yapmıyor/.test((q.d.querySelector(".pano") || {}).textContent) };
            const kaydet = q.d.querySelector("[data-kskaydet]"); if (kaydet) kaydet.dispatchEvent(new q.w.MouseEvent("click", { bubbles: true })); await bekle(200); const kk = JSON.parse(q.w.localStorage.getItem("ir-kombinler") || "[]")[0]; y.k = kk ? q.w.DIPBU_TEST.gk.topla(kk.slotlar) : 0; q.w.close(); return y; };
        const iki = await gor(P), bir = await gor(P.slice(0, 1)), et = P[0].x.et + P[1].x.et;
        bak("AI kombin: indirimi tek ürüne yapan mağazadan iki üründe toplam etiket fiyatıyla yazılır, kaydı da aynıdır; tek üründe 'Sepette' tutarı kalır", iki.t === Math.round(et) && iki.n && Math.abs(iki.k - et) < 0.01 && bir.t === Math.round(P[0].x.f) && !bir.n, JSON.stringify([iki, bir, P.map(e => e.x)])); } }
    // Kendi kurallarımızla: daha şık, daha ucuz, renkli; stil notu
    await tikY("[data-aiyeni]", 100);
    await yaz("hafta sonu rahat kombin", 300); await tikY('[data-kurkim="kadin"]', 700); await y.durul();
    const not = (y.d.querySelector(".pano-not") || {}).textContent || "";
    bak("AI kalite: stil notu (renk uyumu ya da ipucu) yazıyor", not.length > 30, not.slice(0, 120));
    const oneri = [...y.d.querySelectorAll('.ai-cip[data-aigonder]')].map(b => b.getAttribute("data-aigonder"));
    bak("AI kalite: kendi kurallarımızla kurulan kombinde geliştirme önerileri", oneri.includes("Daha şık olsun") && oneri.includes("Daha ucuz olsun"), oneri.join(", "));
    const toplam = () => +(((y.d.querySelector(".pano-top b") || {}).textContent || "").replace(/[^\d]/g, "")) || 0;
    const t0 = toplam();
    await yaz("Daha ucuz olsun", 600);
    const t1 = toplam();
    bak("AI kalite: daha ucuz olsun → toplam düşer, parçalar ortama uygun", t1 > 0 && t1 <= t0 && y.w.DIPBU_TEST.ai.pano().every(p => !p.n || ["gunluk", "sik", "spor"].includes(p.ts[1])), t0 + " → " + t1);
    await yaz("Daha şık olsun", 600);
    const kb = y.w.DIPBU_TEST.ai.durum().kb, p2 = y.w.DIPBU_TEST.ai.pano();
    bak("AI kalite: daha şık olsun → ortam şık, parçalar şık/resmi", kb.ortam === "sik" && p2.filter(p => p.n).every(p => ["sik", "resmi", "gunluk"].includes(p.ts[1])) && !p2.some(p => p.n && /\b(esofman|sweat|kapusonlu|sneaker)\b/.test(p.ad)), kb.ortam + " · " + p2.map(p => p.ad.slice(0, 25)).join(" | "));
    await yaz("Renkli olsun", 600);
    const rk = y.w.DIPBU_TEST.ai.durum().kb.slotlar.some(s => s.renkliOldu);
    bak("AI kalite: renkli olsun → ana parça canlı renkte", rk);
    bak("AI kalite: JS hatası yok", y.hatalar.length === 0, y.hatalar.join(" · "));
    y.w.close();
  } });
  // 5c) Üyelik: Google/Apple ile giriş, favori ve kombinlerin hesapla eşitlenmesi, çıkış, hesap silme (API sahte)
  bolum(13, async () => { if (katVar) {
    // Yapılandırma yoksa giriş bölümü görünmez
    const p0 = await ac("/profil", w => { let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: {} }); } }); });
    bak("üyelik: yapılandırılmamışken profilde giriş bölümü yok", !/Giriş yap|Hesabım/.test(p0.d.getElementById("app").textContent) && !p0.d.querySelector("[data-uye-giris]"), "");
    p0.w.close();
    const istek = [];
    let sunucu = { veri: { like: ["https://www.koton.com/sunucudaki-favori"], kombinler: [{ id: "srv1", t: "Sunucudaki kombin", cins: "kadin", at: 1, slotlar: [] }] }, surum: 3 }, cakis = 1;
    const onceU = w => {
      w.DIPBU_TEST = {}; w.localStorage.clear();
      w.localStorage.setItem("ir-like", JSON.stringify(["https://www.koton.com/bu-cihazdaki-favori"]));
      // Google'ın düğme betiği testte indirilmez: aynı arayüzü taklit eden küçük bir nesne
      w.google = { accounts: { id: { initialize() {}, renderButton(el) { el.textContent = "Google ile devam et"; } } } };
      let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "test-web.apps.googleusercontent.com", apple: "app.dipbu.web" } }); } });
      w.fetch = async (u, o) => {
        const yol = String(u).replace(/^https:\/\/[^/]+(\/api(?=\/))?/, ""), y = (o && o.method) || "GET", g = o && o.body ? JSON.parse(o.body) : null;
        if (!/\/uye\//.test(yol)) return { ok: false, status: 404, json: async () => ({}) };
        istek.push([y, yol, g, (o && o.headers && o.headers.authorization) || ""]);
        const J = (st, j) => ({ ok: st < 300, status: st, json: async () => j });
        if (yol === "/uye/giris") return J(200, { oturum: "oturum.imza", uye: { ad: "Ali Veli", eposta: "ali@ornek.com", saglayici: g.saglayici }, yeni: false });
        if (yol === "/uye/veri" && y === "GET") return J(200, { veri: sunucu.veri, surum: sunucu.surum, uye: { ad: "Ali Veli", eposta: "ali@ornek.com", saglayici: "google" }, oturum: istek[istek.length - 1][3] === "Bearer oturum.imza" ? "uzayan.imza" : undefined });
        if (yol === "/uye/veri" && y === "PUT") {
          // İlk yazışta başka cihaz araya girmiş olsun: 409 ve hesaptaki yeni hâl
          if (cakis) { cakis = 0; sunucu = { veri: Object.assign({}, sunucu.veri, { like: sunucu.veri.like.concat("https://www.koton.com/obur-cihaz") }), surum: 4 }; return J(409, { cakisma: true, veri: sunucu.veri, surum: 4 }); }
          if (g.taban !== sunucu.surum) return J(409, { cakisma: true, veri: sunucu.veri, surum: sunucu.surum });
          sunucu = { veri: g.veri, surum: sunucu.surum + 1 }; return J(200, { surum: sunucu.surum });
        }
        if (yol === "/uye/sil") return J(200, { ok: true, apple: "elle" });
        return J(404, { hata: "yok" });
      };
    };
    const u = await ac("/profil", onceU);
    bak("üyelik: profilde Apple ve Google ile giriş", !!u.d.querySelector('[data-uye-giris="apple"]') && !!u.d.querySelector('[data-uye-giris="google"]') && !/pazartesi/i.test(u.d.getElementById("app").textContent) && /Giriş yap/.test(u.d.getElementById("app").textContent));
    // Birleştirme kuralları
    const B = u.w.DIPBU_TEST.uye.birlestir;
    bak("üyelik: birleştirme (küme): bu cihazda silinen düşer, eklenen eklenir, hesaptaki kalır", JSON.stringify(B("kume", ["a", "b"], ["b", "c"], ["a", "b", "d"])) === JSON.stringify(["b", "d", "c"]), JSON.stringify(B("kume", ["a", "b"], ["b", "c"], ["a", "b", "d"])));
    const N = B("nesne", [{ id: "1", v: 1 }, { id: "2", v: 1 }], [{ id: "1", v: 2 }, { id: "3", v: 1 }], [{ id: "1", v: 1 }, { id: "2", v: 1 }, { id: "4", v: 1 }]);
    bak("üyelik: birleştirme (kombin): değişen bu cihazdan, silinen düşer, yeniler ikisinden", JSON.stringify(N.map(o => o.id + ":" + o.v).sort()) === JSON.stringify(["1:2", "3:1", "4:1"]), JSON.stringify(N));
    await u.w.DIPBU_TEST.uye.giris("google", "sahte-belge", ""); await bekle(400); await u.durul();
    const durum = u.w.DIPBU_TEST.uye.durum(), likeler = JSON.parse(u.w.localStorage.getItem("ir-like") || "[]"), kayitK = JSON.parse(u.w.localStorage.getItem("ir-kombinler") || "[]");
    bak("üyelik: giriş sonrası oturum kaydı ve ad", durum && durum.oturum === "uzayan.imza" && durum.ad === "Ali Veli" && /Hesabım/.test(u.d.getElementById("app").textContent) && /Ali Veli/.test(u.d.getElementById("app").textContent), JSON.stringify(durum || {}).slice(0, 120));
    { const k = u.d.querySelector(".uye-ben .uye-ad"); bak("üyelik: profil başlığında ad ve e-posta var, hangi hesapla girildiği yazmaz", !!k && k.textContent === "Ali Veli" + (durum.eposta || "") && !/ile giriş/.test(k.textContent), k ? k.textContent : "başlık yok"); }
    bak("üyelik: bu cihazdaki, hesaptaki ve başka cihazın favorisi birleşti (çakışmadan sonra)", ["bu-cihazdaki-favori", "sunucudaki-favori", "obur-cihaz"].every(x => likeler.some(l => l.includes(x))) && kayitK.some(k => k.id === "srv1"), JSON.stringify(likeler));
    const putlar = istek.filter(i => i[0] === "PUT");
    bak("üyelik: hesaba yazılan veri birleşik, oturum anahtarıyla", putlar.length === 2 && putlar[1][2].taban === 4 && putlar[1][2].veri.like.length === 3 && /^Bearer uzayan\.imza$/.test(putlar[1][3]), JSON.stringify(putlar.map(p => [p[2].taban, (p[2].veri.like || []).length])));
    bak("üyelik: Google düğmesi profilde", /Google ile devam et/.test((u.d.querySelector('[data-uye-giris="google"]') || {}).textContent || "") || !!u.d.querySelector("[data-uye-cikis]"));
    // Bu cihazda favoriye eklenince birkaç saniye içinde hesaba yazılır
    const n0 = istek.filter(i => i[0] === "PUT").length, yeni = "https://www.koton.com/yeni-eklenen";
    const fb = u.d.createElement("button"); fb.dataset.like = yeni; u.d.body.appendChild(fb); fb.dispatchEvent(new u.w.MouseEvent("click", { bubbles: true }));
    await bekle(3500);
    const sonPut = istek.filter(i => i[0] === "PUT").slice(-1)[0];
    bak("üyelik: yeni favori birkaç saniye içinde hesaba yazıldı", istek.filter(i => i[0] === "PUT").length === n0 + 1 && sonPut[2].veri.like.includes(yeni), istek.filter(i => i[0] === "PUT").length - n0 + " yazma");
    // Çıkış: cihazda hiçbir şey kalmaz, hesaptaki durur
    const cik = u.d.querySelector("[data-uye-cikis]"); if (cik) { cik.dispatchEvent(new u.w.MouseEvent("click", { bubbles: true })); await bekle(300); }
    bak("üyelik: çıkış yapılınca oturum ve favoriler bu cihazdan silinir, hesaptakiler durur", !u.w.localStorage.getItem("ir-uye") && !JSON.parse(u.w.localStorage.getItem("ir-like") || "[]").length && sunucu.veri.like.length >= 4 && !!u.d.querySelector("[data-uye-giris]"), JSON.stringify(sunucu.veri.like));
    // Hesap silme: satıra dokununca alt pencere açılır (hesaptaki sayılar yazar, istek gitmez); hemen gelen ikinci dokunuş
    // (çift dokunuş) silmez; "Vazgeç" kapatır; onaylayınca sunucuya silme isteği gider
    await u.w.DIPBU_TEST.uye.giris("apple", "sahte-belge", "Ali"); await bekle(400);
    const sil = () => u.d.querySelector("[data-uye-sil]"), onay = () => u.d.querySelector("#sheet [data-uye-sil-onay]"), tikU = async (el, ms) => { if (el) { el.dispatchEvent(new u.w.MouseEvent("click", { bubbles: true })); await bekle(ms); } };
    await tikU(sil(), 60);
    const pencere = (u.d.querySelector("#sheet .uyesil-say") || {}).textContent || "";
    await tikU(onay(), 100);   // çift dokunuş: pencere yeni açıldı
    const silindiMi1 = istek.some(i => i[1] === "/uye/sil");
    await tikU(u.d.querySelector("#sheet [data-close-sheet].btn"), 300);
    const vazgec = !u.d.querySelector("#sheet .uyesil-s") && !istek.some(i => i[1] === "/uye/sil") && !!u.w.localStorage.getItem("ir-uye");
    await tikU(sil(), 800); await tikU(onay(), 500);
    bak("üyelik: hesabımı sil alt pencereyle; sayılar yazar, çift dokunuş ve Vazgeç silmez, onaylayınca silinir, sonra oturum yok",
      /\d+ favori/.test(pencere) && /\d+ kombin/.test(pencere) && /\d+ kişi/.test(pencere) && !silindiMi1 && vazgec && istek.filter(i => i[1] === "/uye/sil").length === 1 && !u.w.localStorage.getItem("ir-uye"), pencere);
    bak("üyelik: giriş süresi kullandıkça uzar (sunucunun verdiği yeni oturum hemen kullanılır)", istek.some(i => i[1] === "/uye/veri" && i[0] === "GET" && i[3] === "Bearer oturum.imza") && istek.filter(i => i[0] === "PUT" || i[1] === "/uye/sil").every(i => i[3] === "Bearer uzayan.imza"), istek.map(i => i[0] + i[1] + " " + i[3]).join(" | "));
    bak("üyelik: Apple bağlantısı iptal edilemediyse nasıl kaldırılacağı söylenir", /Hesabın silindi/.test((u.d.querySelector("#sheet") || {}).textContent || "") && !!u.d.querySelector('#sheet a[href^="https://support.apple.com/"]'), (u.d.querySelector("#sheet") || {}).textContent);
    bak("üyelik: JS hatası yok", u.hatalar.length === 0, u.hatalar.join(" · "));
    u.w.close();
  } });
  // 5c2) Sohbet geçmişi: AI'a her gidişte yeni sohbet, liste, silme, sınır, geç gelen cevap, hesapla eşitleme (sahte sunucu; gerçeği tools/sohbet-testi.mjs)
  bolum(32, async () => { {
    const DEPO = new Map(); let v = 0, birak = null; const istek = [];   // sunucu: id → { v, s } (s boş: silinmiş)
    const once = (depo, yolla) => w => { w.DIPBU_TEST = { modelZorla: !!yolla }; w.localStorage.clear(); Object.keys(depo || {}).forEach(k => w.localStorage.setItem(k, JSON.stringify(depo[k])));
      w.fetch = async (u, o) => { const yol = String(u).replace(/^https:\/\/[^/]+(\/api(?=\/))?/, ""), g = o && o.body ? JSON.parse(o.body) : null, J = j => ({ ok: true, status: 200, json: async () => j });
        if (/asistan/.test(yol)) { await new Promise(r => { birak = r; }); return J({ niyet: "urun", cinsiyet: "kadin", arama: "siyah bot", cevap: "Geç cevap", oneriler: [], parcalar: [] }); }
        if (yol === "/uye/giris") return J({ oturum: "o.i", uye: { ad: "Ali", eposta: "ali@ornek.com", saglayici: "google" } });
        if (yol === "/uye/veri") return J(o.method === "PUT" ? { surum: 1 } : { veri: {}, surum: 0, uye: {} });
        if (yol === "/uye/sohbet") { istek.push(g); const yz = new Set();
          g.sil.forEach(i => { if (!DEPO.has(i) || DEPO.get(i).s) DEPO.set(i, { v: ++v }); });
          g.yaz.forEach(s => { const e = DEPO.get(s.id); if (!e || (e.s && e.s.g < s.g)) { DEPO.set(s.id, { v: ++v, s }); yz.add(s.id); } });
          const l = [...DEPO].filter(([i, e]) => e.v > g.surum && !yz.has(i)); return J({ surum: v, yaz: l.filter(x => x[1].s).map(x => x[1].s), sil: l.filter(x => !x[1].s).map(x => x[0]) }); }
        return { ok: false, status: 404, json: async () => ({}) }; }; };
    const arac = p => { const tik = async (q, ms) => { const el = typeof q === "string" ? p.d.querySelector(q) : q; if (!el) return false; el.dispatchEvent(new p.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 200); return true; };
      const yaz = async q => { const ta = p.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new p.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(250); };
      return { tik, yaz, ai: () => p.w.DIPBU_TEST.ai.durum(), sb: p.w.DIPBU_TEST.sohbet, bas: () => p.w.DIPBU_TEST.sohbet.liste().map(s => s.t).join("|") }; };
    const p = await ac("/ai", once()), P = arac(p);
    bak("AI geçmiş: hiç sohbet yokken düğme yok", !p.d.querySelector("[data-sohbetler]"));
    await P.yaz("merhaba"); await P.tik('#tabbar a[data-tab="kesfet"], #tabbar a', 400); await P.tik('#tabbar [data-tab="ai"]', 400);
    bak("AI geçmiş: başka sayfaya bakıp alt menüden kısa arada dönünce sohbet yerinde", P.ai().m.length === 2 && P.bas() === "merhaba" && !!p.d.querySelector(".aim"), P.ai().m.length + " " + P.bas());
    // Süre AI sayfasından çıkınca başlar; başka sayfadayken uygulamadan çıkıp dönmek süreyi baştan başlatmaz
    await P.tik('#tabbar a', 300); p.w.sessionStorage.setItem("ir-ai-ot", String(Date.now() - 40 * 6e4)); p.w.dispatchEvent(new p.w.Event("pagehide")); p.d.dispatchEvent(new p.w.Event("visibilitychange")); const beklerken = P.ai().m.length; await P.tik('#tabbar [data-tab="ai"]', 400);
    bak("AI geçmiş: AI'dan yarım saatten uzun ayrı kalıp alt menüden dönünce boş sohbet, önceki listede", beklerken === 2 && !P.ai().m.length && !p.d.getElementById("sheet") && P.bas() === "merhaba" && !!p.d.querySelector("[data-sohbetler]"), P.bas());
    await P.yaz("selam"); const acikId = P.ai().id; await P.tik('#tabbar a', 300); p.w.history.back(); await bekle(500);
    bak("AI geçmiş: geri tuşuyla dönünce sohbet yerinde", P.ai().id === acikId && P.ai().m.length === 2, P.ai().m.length + "");
    // Uygulamaya dönüş: kısa arada sohbet yerinde; yarım saatten uzun arada boş sohbet, önceki geçmişte (yarım yazı varsa dokunulmaz)
    { const g = await ac("/ai", once()), G = arac(g); let gor = "visible"; Object.defineProperty(g.d, "visibilityState", { configurable: true, get: () => gor });
      const git = dk => { gor = "hidden"; g.d.dispatchEvent(new g.w.Event("visibilitychange")); g.w.sessionStorage.setItem("ir-ai-ot", String(Date.now() - dk * 6e4)); gor = "visible"; g.d.dispatchEvent(new g.w.Event("visibilitychange")); };
      await G.yaz("merhaba"); git(10); const kisa = G.ai().m.length; g.d.getElementById("aiq").value = "yarım"; git(40); const yarim = G.ai().m.length; g.d.getElementById("aiq").value = ""; git(40);
      bak("AI geçmiş: uygulamaya uzun aradan sonra dönünce yeni sohbet, kısa arada ve yarım yazıda yerinde", kisa === 2 && yarim === 2 && !G.ai().m.length && G.bas() === "merhaba" && !g.d.querySelector(".ai-akis:not(.bos)"), kisa + "/" + yarim + "/" + G.ai().m.length);
      const kayit = g.w.localStorage.getItem("ir-sohbet"), k = JSON.parse(kayit)[0], ac2 = dk => ac("/ai", w => { once()(w); w.localStorage.setItem("ir-sohbet", kayit); w.localStorage.setItem("ir-ai", JSON.stringify(k)); if (dk !== null) w.sessionStorage.setItem("ir-ai-ot", String(Date.now() - dk * 6e4)); });
      const r = []; for (const dk of [null, 1, 60]) { const z = await ac2(dk); r.push(z.w.DIPBU_TEST.ai.durum().m.length + "+" + z.w.DIPBU_TEST.sohbet.liste().length); z.w.close(); }
      bak("AI geçmiş: yeniden açılışta boş sohbet, sayfa yenilenince yerinde, eski sekme geri açılınca boş", r.join() === "0+1,2+1,0+1", r.join()); g.w.close(); }
    await P.tik("[data-sohbetler]");
    bak("AI geçmiş: liste yeniden eskiye, açık olan işaretli", [...p.d.querySelectorAll("#sheet .sg-on")].map(b => b.textContent).join("|").replace(/\d\d:\d\d/, "S") === "selamŞu an açık|merhabaBugün S", (p.d.getElementById("sheet") || {}).textContent);
    await bekle(60); bak("AI geçmiş: açılışta odak pencerede, Sil düğmesinde değil", !!p.d.activeElement && p.d.activeElement.matches("#sheet .sheet, #sheet .clear-btn[data-close-sheet]"), (p.d.activeElement || {}).outerHTML);
    await P.tik(p.d.querySelectorAll("#sheet [data-sohbet-sil]")[1]);
    bak("AI geçmiş: tek sohbet silinir, liste açık kalır", P.bas() === "selam" && p.d.querySelectorAll("#sheet .sg").length === 1 && P.ai().m.length === 2);
    await P.tik("[data-sohbet-hepsi]"); const onayda = P.bas(); await P.tik("[data-sohbet-geri]"); const donus = p.d.querySelectorAll("#sheet .sg").length;
    await P.tik("[data-sohbet-hepsi]"); await P.tik("[data-sohbet-hepsi-evet]", 400);
    bak("AI geçmiş: Tümünü temizle önce sorar, Vazgeç listeye döner, onayda hepsi silinir", onayda === "selam" && donus === 1 && P.bas() === "" && !P.ai().m.length && !p.d.querySelector("[data-sohbetler]") && !p.d.getElementById("sheet"));
    for (let i = 0; i < 32; i++) { P.sb.yeni(); P.ai().m.push({ r: "k", t: "s" + i }); P.sb.yeni(); await bekle(3); }
    bak("AI geçmiş: en çok 30 sohbet, en eskiler düşer", P.sb.liste().length === 30 && P.sb.liste()[0].t === "s31" && P.sb.liste()[29].t === "s2", P.sb.liste().length + "");
    bak("AI geçmiş: girişsizken sunucuya istek gitmez", istek.length === 0); p.w.close();
    // Cevap gelmeden yeni sohbet açılırsa cevap sorulduğu sohbete yazılır; o arada silinen sohbet geri gelmez
    const c = await ac("/ai", once({}, true)), C = arac(c); await C.yaz("qwx bir soru"); const cid = C.ai().id;
    await C.tik("[data-aiyeni]"); await C.yaz("başka soru zxq").catch(() => {}); const birak2 = birak; birak && birak(); await bekle(300);
    bak("AI geçmiş: iki sohbet cevap beklerken karışmaz", C.ai().id !== cid && C.ai().m.filter(m => m.r === "a").length === 1, C.ai().m.length + "");
    c.w.close();
    const e = await ac("/ai", once({}, true)), E = arac(e); await E.yaz("qwx bir soru"); const eid = E.ai().id; await E.tik("[data-aiyeni]"); birak(); await bekle(300);
    const ek = E.sb.liste().find(s => s.id === eid);
    bak("AI geçmiş: geç gelen cevap kendi sohbetine yazılır, açık sohbet boş kalır", !!ek && ek.m.length === 2 && ek.m[1].t === "Geç cevap" && !E.ai().m.length, JSON.stringify(ek || {}).slice(0, 150));
    await E.yaz("qwx ikinci"); const e2 = E.ai().id; await E.tik("[data-sohbetler]"); await E.tik('[data-sohbet-sil="' + e2 + '"]'); birak(); await bekle(300);
    bak("AI geçmiş: cevap beklerken silinen sohbet geri gelmez", !E.sb.liste().some(s => s.id === e2)); e.w.close();
    // Eşitleme: A cihazında girişsiz sohbet girişte hesaba taşınır, B'de görünür; B'de silinen A'dan da gider
    const a = await ac("/ai", once()), A = arac(a); await A.yaz("merhaba"); await a.w.DIPBU_TEST.uye.giris("google", "x", ""); await bekle(200);
    bak("AI eşitleme: girişte bu cihazdaki sohbet hesaba taşındı", [...DEPO.values()].filter(x => x.s && x.s.t === "merhaba" && !("y" in x.s) && !("h" in x.s)).length === 1 && !A.sb.liste().some(s => s.y));
    const n1 = istek.length; await A.tik("[data-aiyeni]"); await A.yaz("selam"); await bekle(1900);
    bak("AI eşitleme: yeni sohbet düğmesiz, kendiliğinden yazıldı (yalnız değişen gider)", istek.length > n1 && istek[istek.length - 1].yaz.map(s => s.t).join() === "selam", JSON.stringify(istek.slice(n1).map(i => i.yaz.map(s => s.t))));
    const b = await ac("/ai", once({ "ir-uye": { oturum: "o.i", ad: "Ali", eposta: "ali@ornek.com", saglayici: "google", taban: {} } })), B = arac(b); await bekle(400);
    bak("AI eşitleme: öteki cihaz açılınca aynı liste", B.bas() === "selam|merhaba", B.bas());
    B.sb.ac(A.ai().id); await bekle(200); await B.yaz("teşekkürler selam"); await B.sb.esitle(); await A.sb.esitle(); await bekle(200);
    bak("AI eşitleme: öteki cihazda süren sohbet burada da güncel", A.ai().m.length === B.ai().m.length && A.ai().m.length > 2, A.ai().m.length + "/" + B.ai().m.length);
    a.d.getElementById("aiq").value = "yarım yazı"; await B.tik("[data-sohbetler]"); await B.tik("[data-sohbet-hepsi]"); await B.tik("[data-sohbet-hepsi-evet]", 300); await B.sb.esitle(); await bekle(200); await A.sb.esitle(); await bekle(200);
    bak("AI eşitleme: bir cihazda temizlenen öbüründen de silinir, yazılmakta olan metin kalır", A.bas() === "" && !A.ai().m.length && (a.d.getElementById("aiq") || {}).value === "yarım yazı", A.bas() + " · " + (a.d.getElementById("aiq") || {}).value);
    await A.yaz("merhaba"); await a.w.DIPBU_TEST.sohbet.esitle(); a.w.history.pushState(null, "", "/profil"); a.w.dispatchEvent(new a.w.PopStateEvent("popstate")); await bekle(300); await A.tik("[data-uye-cikis]", 500);
    bak("AI eşitleme: çıkışta hesabın sohbetleri cihazda kalmaz", !a.w.localStorage.getItem("ir-uye") && A.bas() === "" && !A.ai().m.length);
    await a.w.DIPBU_TEST.uye.giris("google", "x", ""); await bekle(200); bak("AI eşitleme: yeniden girişte geri gelir", A.bas() === "merhaba", A.bas());
    bak("AI geçmiş ve eşitleme: JS hatası yok", ![p, c, e, a, b].some(x => x.hatalar.length), [p, c, e, a, b].flatMap(x => x.hatalar).join(" · ")); a.w.close(); b.w.close();
  } });
  // 5c3) Çıkış: cihaz ilk açılıştaki hâline döner; hesap bozulmaz, yeniden girince gelir, başka hesaba karışmaz (24 Aralık 2026)
  bolum(30, async () => { {
    const HESAP = {}, cagri = []; let ag = true, dusuk = false, gec = null, eskiApi = false;
    const bos = () => ({ veri: {}, surum: 0, soh: [] }), AD = { ali: "Ali Yılmaz", ece: "Ece Kaya" };
    const sahte = w => { w.fetch = async (u, o) => { const yol = String(u).replace(/^https:\/\/[^/]+(\/api(?=\/))?/, ""), y = (o && o.method) || "GET", g = o && o.body ? JSON.parse(o.body) : null, kim = ((o && o.headers && o.headers.authorization) || "").slice(7), H = HESAP[kim], J = (j, st) => ({ ok: !st, status: st || 200, json: async () => JSON.parse(JSON.stringify(j)) });
      if (!ag) throw new Error("ağ yok"); if (!/dipbu\.app\/api\/|dipbu-api\./.test(String(u))) return J({}, 404);
      cagri.push([y, yol, g, kim]);
      if (yol === "/uye/giris") { HESAP[g.token] = HESAP[g.token] || bos(); return J({ oturum: g.token, uye: { ad: AD[g.token], eposta: g.token + "@ornek.com", saglayici: "google" } }); }
      if (/^\/uye\//.test(yol) && (dusuk || !H)) return J({ oturum: false }, 401);
      // Sunucudaki gibi: adres yalnızca isteyene verilir (?adres=1), göndermeyenin yazışı adresi silmez
      if (yol.split("?")[0] === "/uye/veri") { const ver = a => { const v = Object.assign({}, H.veri); if (!a) delete v.adres; return v; }; if (y === "GET") return J({ veri: ver(/adres=1/.test(yol)), surum: H.surum, uye: { ad: AD[kim], eposta: kim + "@ornek.com" } }); if (g.taban !== H.surum) return J({ cakisma: true, veri: ver(g.veri.adres), surum: H.surum }, 409);
        const adr = H.veri.adres; H.veri = Object.assign({}, g.veri); if (!H.veri.adres && adr) H.veri.adres = adr; H.surum++; if (eskiApi) { delete H.veri.sepet; delete H.veri.siparis; delete H.veri.adres; return J({ surum: H.surum }); } return J({ surum: H.surum, sepet: 1, siparis: 1, adres: g.veri.adres ? 1 : 0 }); }
      if (yol === "/uye/sohbet") { g.yaz.forEach(s => { H.soh = H.soh.filter(x => x.id !== s.id).concat(s); }); return J({ surum: 1, yaz: g.surum ? [] : H.soh.filter(s => !g.yaz.some(x => x.id === s.id)), sil: [] }); }
      if (yol === "/uye/sil") { delete HESAP[kim]; return J({ ok: true }); }
      if (yol === "/bildirim/liste") { if (gec) await gec; return J({ l: [{ id: 5, t: Date.now(), b: "Alinin bildirimi", m: "x" }] }); }
      if (yol === "/bildirim/kayit") return J({ ok: true });
      return J({}, 404); }; };
    const KISI = { id: "ka", ad: "Alicanım", k: "erkek", g: ["g:L"], a: [], c: [], m: [], boy: 180, kilo: 80, av: { t: "a".repeat(32), at: 1, cins: "erkek" } };
    const ADRES = { s: 2, v: "ad1", ep: ["ali@ornek.com"], l: [{ id: "ad1", ad: "Ali", soyad: "Yılmaz", eposta: "ali@ornek.com", tel: "5551112233", il: "İzmir", ilce: "Konak", mahalle: "Alsancak", adres: "Gizli Sokak 7", izin: 1 }] };
    const SOH = { id: "sohbet-1", t: "Alinin sohbeti", at: Date.now() - 1000, g: 5, y: 1, m: [{ r: "k", t: "Alinin sorusu" }], bil: {}, kb: null, ist: "" };
    const VERI = { "ir-kisiler": [KISI], "ir-like": ["https://www.koton.com/alinin-favorisi"], "ir-fav": ["koton"], "ir-kombinler": [{ id: "ki", t: "Alinin kombini", at: 1, slotlar: [] }], "ir-sohbet": [SOH], "ir-recent": ["alinin araması"], "ir-gender": "erkek", "ir-foto-izin": 1 };
    const UYE = { oturum: "ali", ad: AD.ali, eposta: "ali@ornek.com", saglayici: "google", taban: {}, at: 0 };
    const temizlenen = [], cikilan = [], iptal = [];
    const uyg = w => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuGiris: {}, Browser: { addListener: () => {}, open: async () => {} }, StoreCart: { open: async () => {}, addListener: () => {}, temizle: async o => { temizlenen.push(o.siteler); } },
      LocalNotifications: { addListener: () => {}, getPending: async () => ({ notifications: [{ id: 42 }] }), cancel: async o => { iptal.push(...o.notifications.map(n => n.id)); }, removeAllDeliveredNotifications: async () => {} },
      FirebaseMessaging: { addListener: () => {}, getToken: async () => ({ token: "adres" }), deleteToken: async () => { cikilan.push("adres"); }, checkPermissions: async () => ({ receive: "granted" }), subscribeToTopic: async () => {}, unsubscribeFromTopic: async o => { cikilan.push(o.topic); }, removeAllDeliveredNotifications: async () => {} } } }; };
    const kur = (ek, uygulama) => ac("/profil", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.localStorage.setItem("ir-cihaz", '"cihaz-kimligi-0123456789"'); if (uygulama) uyg(w); Object.entries(ek).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v))); sahte(w); });
    const tik = async (t, s, ms) => { const e = t.d.querySelector(s); if (e) e.click(); await bekle(ms || 500); return !!e; }, metin = t => t.d.getElementById("app").textContent, pencere = t => (t.d.querySelector("#sheet .sheet") || {}).textContent || "";
    const git = async (t, yol) => { if (t.w.Capacitor) t.w.location.hash = "#" + yol; else { t.w.history.pushState(null, "", yol); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); } await bekle(400); };
    const IZ = /ali|Gizli Sokak|İzmir|koton\.com/i, kalan = t => Object.keys(t.w.localStorage).filter(k => k.startsWith("ir-") && !/^ir-(cihaz|seen)$/.test(k) && IZ.test(t.w.localStorage.getItem(k))).concat(["ir-uye", "ir-hak", "ir-addr", "ir-cart", "ir-foto-izin", "ir-alarm", "ir-sahip"].filter(k => t.w.localStorage.getItem(k) !== null));
    const temizMi = async t => { const l = kalan(t); await git(t, "/profil"); if (/Alicanım|Gizli Sokak|Ali Yılmaz|İzmir/.test(metin(t)) || !/Kendini ekle/.test(metin(t)) || !t.d.querySelector("[data-uye-giris]")) l.push("profil"); await git(t, "/favoriler"); if (/alinin/i.test(metin(t))) l.push("favoriler"); await git(t, "/ai"); if (/alinin/i.test(metin(t))) l.push("ai"); await git(t, "/profil"); return l; };
    const hata = [];

    // 1) Uygulama: hesap adresi yazamadıysa önce söylenir, Vazgeç dokunmaz; yazdıysa sormadan çıkılır ve cihazda hiçbir şey kalmaz
    HESAP.ali = bos(); const a = await kur(Object.assign({ "ir-uye": UYE, "ir-addr": ADRES, "ir-cart": [{ u: "https://www.koton.com/x", sz: "M" }], "ir-alarm": [{ s: "koton", b: "g:M", k: "kadin", t: 5 }, { s: "taninmayan-magaza", b: "a:42", k: "erkek", t: 6 }], "ir-push": { ok: 1, kam: 0, sor: 1, ilk: 1, t: ["u_eski"], g: ["x", Date.now()] } }, VERI), true); hata.push(a);
    await a.w.DIPBU_TEST.uye.esitle(true); await git(a, "/profil");
    a.w.localStorage.setItem("ir-recent", '["alinin araması"]');
    { const cs = [...a.d.querySelectorAll("#app [data-uye-cikis]")], sl = a.d.querySelector("#app [data-uye-sil]"), kart = e => e && e.closest(".p-card"); bak("profil: Çıkış yap altta, kırmızı, silme satırlarının üstünde ve ayrı kartta", cs.length === 1 && cs[0].classList.contains("danger") && !!sl && kart(cs[0]) !== kart(sl) && !!(cs[0].compareDocumentPosition(a.d.querySelector("#app [data-reset]")) & 4) && !!(a.d.querySelector('#app a[href="#/kosullar"], #app a[href="/kosullar"]').compareDocumentPosition(cs[0]) & 4)); }
    eskiApi = true; delete HESAP.ali.veri.adres; await a.w.DIPBU_TEST.uye.esitle(true); await git(a, "/profil"); await tik(a, "[data-uye-cikis]");
    bak("çıkış: hesaba yazılamayan adresin silineceği önce söylenir", /kaydedilemedi, çıkarsan silinir\. Adresin de silinir/.test(pencere(a)) && /Alicanım/.test(metin(a)) && !!a.w.localStorage.getItem("ir-addr"), pencere(a));
    await tik(a, "#sheet .btn.line[data-close-sheet]"); bak("çıkış: Vazgeç hiçbir şey silmez", !!a.w.localStorage.getItem("ir-uye") && !!a.w.localStorage.getItem("ir-addr") && !pencere(a));
    eskiApi = false; await a.w.DIPBU_TEST.uye.esitle(true); await git(a, "/profil"); const n0 = cagri.length; await tik(a, "[data-uye-cikis]", 1200); bak("çıkış: her şey hesaba yazıldıysa adres varken de sormadan çıkılır", !pencere(a) && !a.w.localStorage.getItem("ir-uye"), pencere(a));
    const k1 = await temizMi(a); bak("çıkış: adres, avatar, kişi, favori, kombin, sohbet, sepet, jeton hiçbir yerde kalmaz", !k1.length, k1.join(", "));
    bak("çıkış: cihaz kimliği ve çerez kararı durur", /cihaz-kimligi/.test(a.w.localStorage.getItem("ir-cihaz")) && a.w.localStorage.getItem("ir-consent") === '"no"');
    bak("çıkış: silme hesaba yazılmaz, avatar ve sohbet hesapta durur", HESAP.ali.veri.kisiler[0].av.t === KISI.av.t && HESAP.ali.veri.like.length === 1 && HESAP.ali.soh.length === 1 && !cagri.slice(n0).some(c => /avatar|uye\/sil/.test(c[1]) || (c[0] === "PUT" && c[1] === "/uye/veri")), JSON.stringify(cagri.slice(n0).map(c => c[0] + c[1])));
    bak("çıkış: mağaza girişleri, hatırlatmalar ve bildirim aboneliği de silinir", temizlenen.length === 1 && temizlenen[0].includes("koton.com") && iptal.includes(42) && cikilan.includes("u_eski") && cikilan.includes("adres") && cagri.slice(n0).some(c => c[1] === "/bildirim/kayit" && c[2].fiyat === false && !c[3]), JSON.stringify([temizlenen.length, iptal, cikilan]));
    // 2) Başka hesap: Ali'den hiçbir şey karışmaz; sonra Ali yeniden girince hepsi gelir
    await a.w.DIPBU_TEST.uye.giris("google", "ece", ""); await bekle(400); await git(a, "/profil");
    bak("çıkıştan sonra başka hesap: öncekinden hiçbir şey görünmez ve hesaba yazılmaz", /Ece Kaya/.test(metin(a)) && !/Alicanım|Gizli Sokak/.test(metin(a)) && !IZ.test(JSON.stringify(HESAP.ece)), JSON.stringify(HESAP.ece));
    await tik(a, "[data-uye-cikis]"); bak("çıkış: silinecek yerel bilgi yoksa sorulmadan çıkılır", !pencere(a) && !a.w.localStorage.getItem("ir-uye"), pencere(a));
    await a.w.DIPBU_TEST.uye.giris("google", "ali", ""); await bekle(400); await git(a, "/profil");
    bak("yeniden giriş: kişi, avatar, favori, kombin ve sohbet geri gelir", /Alicanım/.test(metin(a)) && metin(a).includes("Alicanım") && !!a.d.querySelector('.kisi-yuz img') && /alinin-favorisi/.test(a.w.localStorage.getItem("ir-like")) && /Alinin kombini/.test(a.w.localStorage.getItem("ir-kombinler")) && /Alinin sohbeti/.test(a.w.localStorage.getItem("ir-sohbet")));
    { const al = () => JSON.parse(a.w.localStorage.getItem("ir-alarm") || "[]").map(x => x.s + x.b).join(), D = a.w.DIPBU_TEST, g = D.hak.alarmlar();
      bak("yeniden giriş: özel alarm da geri gelir; tanınmayan mağazanınki gösterilmez ama hesaptan silinmez", al() === "kotong:M,taninmayan-magazaa:42" && g.length === 1 && g[0].s === "koton" && HESAP.ali.veri.alarm.length === 2, al());
      const v0 = HESAP.ali.surum; await D.uye.esitle(true); bak("özel alarm: değişiklik yokken hesaba boşuna yazılmaz", HESAP.ali.surum === v0);
      delete HESAP.ali.veri.alarm; await D.uye.esitle(true); bak("özel alarm: alanı bilmeyen sunucu cihazdaki alarmı sildirmez", al().includes("koton") && HESAP.ali.veri.alarm.length === 2, al());
      HESAP.ali.veri.alarm = HESAP.ali.veri.alarm.filter(x => x.s !== "koton"); HESAP.ali.surum++; await D.uye.esitle(true); bak("özel alarm: başka cihazda silinince burada da silinir", !al().includes("koton") && !D.hak.alarmlar().length, al()); }
    // 3) Son dakika değişikliği çıkıştan önce hesaba yazılır; geç gelen bildirim cevabı çıkıştan sonra geri yazılmaz
    let birak; gec = new Promise(r => { birak = r; }); a.w.DIPBU_TEST.bil.cek(true);
    const fb = a.d.createElement("button"); fb.dataset.like = "https://www.koton.com/son-dakika"; a.d.body.appendChild(fb); fb.click(); await bekle(50); await git(a, "/profil"); a.d.querySelectorAll("#sheet [data-close-sheet]").forEach(e => e.click()); await bekle(300);
    await tik(a, "[data-uye-cikis]", 800); if (a.d.querySelector("#sheet [data-uye-cikis]")) await tik(a, "#sheet [data-uye-cikis]", 800); birak(); gec = null; await bekle(300);
    bak("çıkış: henüz eşitlenmemiş favori önce hesaba yazılır", HESAP.ali.veri.like.some(x => /son-dakika/.test(x)) && !a.w.localStorage.getItem("ir-uye"), JSON.stringify(HESAP.ali.veri.like));
    const k3 = await temizMi(a); bak("çıkış: yolda kalan cevap eski hesabın bildirimini geri getirmez", !k3.length, k3.join(", "));

    // 4) Site, internet yok: kaydedilemeyen değişiklik söylenir
    const c = await kur(Object.assign({ "ir-uye": UYE }, VERI)); hata.push(c); await c.w.DIPBU_TEST.uye.esitle(true); ag = false;
    const fc = c.d.createElement("button"); fc.dataset.like = "https://www.koton.com/cevrimdisi"; c.d.body.appendChild(fc); fc.click(); await bekle(100);
    await tik(c, "[data-uye-cikis]", 800); bak("çıkış, internet yok: son değişikliklerin kaydedilemediği söylenir, silinmez", /kaydedilemedi, çıkarsan silinir/.test(pencere(c)) && !!c.w.localStorage.getItem("ir-uye"), pencere(c));
    await tik(c, "#sheet [data-uye-cikis]", 800); const k4 = await temizMi(c); bak("çıkış, internet yok: onaylanınca yine her şey silinir", !k4.length, k4.join(", ")); ag = true;

    // 5) Oturum kendiliğinden düşer: bilgiler durur; aynı hesapla sürer, başka hesapla girilince silinir
    const d = await kur(Object.assign({ "ir-uye": UYE, "ir-addr": ADRES }, VERI), true); hata.push(d); dusuk = true; await d.w.DIPBU_TEST.uye.esitle(true); await bekle(200); dusuk = false;
    bak("oturum düşünce: eşitlenmemiş bilgi kaybolmaz", !d.w.localStorage.getItem("ir-uye") && /Alicanım/.test(d.w.localStorage.getItem("ir-kisiler")) && !!d.w.localStorage.getItem("ir-addr"));
    await d.w.DIPBU_TEST.uye.giris("google", "ali", ""); await bekle(300); bak("oturum düşünce: aynı hesapla girince adres de durur, hesaba yazılır", (HESAP.ali.veri.adres || []).some(x => x.adres === "Gizli Sokak 7") && !!d.w.localStorage.getItem("ir-addr") && !d.w.localStorage.getItem("ir-sahip"));
    dusuk = true; await d.w.DIPBU_TEST.uye.esitle(true); await bekle(200); dusuk = false; HESAP.ece = bos();
    await d.w.DIPBU_TEST.uye.giris("google", "ece", ""); await bekle(300); await git(d, "/profil");
    bak("oturum düşünce başka hesapla giriş: önceki hesabın bilgileri silinir, karışmaz", /Ece Kaya/.test(metin(d)) && !/Alicanım|Gizli Sokak/.test(metin(d)) && !d.w.localStorage.getItem("ir-addr") && !IZ.test(JSON.stringify(HESAP.ece)), JSON.stringify(HESAP.ece));
    // Çıkış yapmadan yeniden giriş: aynı hesapta hiçbir şey silinmez, başka hesaba öncekinin adresi ve kişisi geçmez
    { const v = await kur(Object.assign({ "ir-uye": UYE, "ir-addr": ADRES }, VERI), true); hata.push(v); await v.w.DIPBU_TEST.uye.esitle(true); await v.w.DIPBU_TEST.uye.giris("google", "ali", ""); await bekle(300);
      bak("çıkış yapmadan aynı hesapla giriş: adres ve kişi durur", !!v.w.localStorage.getItem("ir-addr") && /Alicanım/.test(v.w.localStorage.getItem("ir-kisiler")) && /Alicanım/.test(JSON.stringify(HESAP.ali)));
      HESAP.ece = bos(); await v.w.DIPBU_TEST.uye.giris("google", "ece", ""); await bekle(300); await git(v, "/profil");
      bak("çıkış yapmadan başka hesapla giriş: önceki hesabın adresi ve kişisi karışmaz", /Ece Kaya/.test(metin(v)) && !/Alicanım|Gizli Sokak/.test(metin(v)) && !v.w.localStorage.getItem("ir-addr") && !IZ.test(JSON.stringify(HESAP.ece)) && /Alicanım/.test(JSON.stringify(HESAP.ali)), JSON.stringify(HESAP.ece)); }
    // Çıkışa basıldığında oturum sunucuda çoktan düşmüş: onaylanınca yine temizlenir
    const h = await kur(Object.assign({ "ir-uye": UYE, "ir-addr": ADRES }, VERI), true); hata.push(h); await h.w.DIPBU_TEST.uye.esitle(true); await git(h, "/profil"); dusuk = true;
    const fh = h.d.createElement("button"); fh.dataset.like = "https://www.koton.com/dusen-oturum"; h.d.body.appendChild(fh); fh.click(); await bekle(50); await git(h, "/profil"); h.d.querySelectorAll("#sheet [data-close-sheet]").forEach(e => e.click()); await bekle(200); await tik(h, "[data-uye-cikis]", 900);
    const hp = pencere(h), h1 = !!h.w.localStorage.getItem("ir-addr"); await tik(h, "#sheet [data-uye-cikis]", 900); dusuk = false; const k5 = await temizMi(h);
    bak("çıkış, oturum sunucuda düşmüş: önce sorulur, onaylanınca pencere kapanır ve her şey silinir", /çıkarsan silinir/.test(hp) && h1 && !pencere(h) && !k5.length, hp + " · " + k5.join(", ") + " · " + pencere(h));

    // 6) Hesap silme ve başka sekmede çıkış
    const e = await kur(Object.assign({ "ir-uye": Object.assign({}, UYE, { oturum: "ali" }), "ir-addr": ADRES }, VERI), true); hata.push(e); await git(e, "/profil"); await tik(e, "[data-uye-sil]", 800); await tik(e, "#sheet [data-uye-sil-onay]", 800);
    const k6 = await temizMi(e); bak("hesap silme: bu cihazda da hiçbir şey kalmaz", !HESAP.ali && !k6.length, k6.join(", "));
    HESAP.ali = bos(); const f = await kur(Object.assign({ "ir-uye": UYE }, VERI)); hata.push(f); await f.w.DIPBU_TEST.uye.esitle(true); f.w.localStorage.removeItem("ir-uye");
    f.w.dispatchEvent(new f.w.StorageEvent("storage", { key: "ir-uye", oldValue: "x", newValue: null })); await bekle(400); const k7 = await temizMi(f); bak("başka sekmede çıkış yapılınca bu sekme de temizlenir", !k7.length, k7.join(", "));
    // 7) Sepet hesapla gelir (Bahadır, 29 Aralık 2026): aynı ürün, beden ve sıra; başka hesap görmez; girişsizken eklenen kaybolmaz; hesap silinince gider
    { const w0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(w0); const U = [...new Map((w0.DEALS || []).filter(x => (x.sz || []).length > 1 && w0.DEALS.filter(y => y.u === x.u).length === 1).map(x => [x.s, x])).values()].slice(0, 4);
      const S = (x, i) => ({ u: x.u, sz: x.sz[i || 0], n: x.n, img: x.img }), ls = (t, k) => t.w.localStorage.getItem(k), sirasi = t => [...t.d.querySelectorAll("#app [data-cart-del]")].map(e => e.dataset.cartDel + "|" + (e.dataset.sz || "")).join(), ses = (t, c) => t.w.DIPBU_TEST.uye.esitle(c), gir = async (t, k) => { await t.w.DIPBU_TEST.uye.giris("google", k, ""); await bekle(400); };
      const cik = async t => { await git(t, "/profil"); await tik(t, "#app [data-uye-cikis]", 900); if (t.d.querySelector("#sheet [data-uye-cikis]")) await tik(t, "#sheet [data-uye-cikis]", 900); };
      bak("sepet hesapta: denenecek dört ürün var", U.length === 4);
      if (U.length === 4) {
        const L = [S(U[0], 0), S(U[1], 0), S(U[0], 1)]; HESAP.ali = bos(); HESAP.ece = bos(); const g = await kur({ "ir-cart": L }); hata.push(g); await git(g, "/sepet"); await bekle(400);
        const s0 = sirasi(g), c0 = ls(g, "ir-cart"); await gir(g, "ali"); bak("sepet hesapta: girişsizken eklenenler girişte kaybolmaz, hesaba yazılır", ls(g, "ir-cart") === c0 && HESAP.ali.veri.sepet.length === 3, JSON.stringify(HESAP.ali.veri.sepet));
        await git(g, "/profil"); await tik(g, "#app [data-uye-cikis]", 900); bak("sepet hesapta: yalnız sepet varken çıkışta silinir diye uyarılmaz", !pencere(g) && !ls(g, "ir-uye"), pencere(g));
        await git(g, "/sepet"); bak("sepet hesapta: çıkınca sepet boş, hesapta durur", /Sepetin boş/.test(metin(g)) && !ls(g, "ir-cart") && HESAP.ali.veri.sepet.length === 3);
        await gir(g, "ece"); bak("sepet hesapta: başka hesap görmez, onun hesabına yazılmaz", /Sepetin boş/.test(metin(g)) && !(HESAP.ece.veri.sepet || []).length, JSON.stringify(HESAP.ece)); await cik(g); await git(g, "/sepet");
        await gir(g, "ali"); await bekle(300); bak("sepet hesapta: aynı hesapla girince ürün, beden ve sıra aynen gelir", ls(g, "ir-cart") === c0 && s0.split(",").length === 3 && sirasi(g) === s0, sirasi(g) + " / " + s0);
        { const v0 = HESAP.ali.surum; await ses(g, true); bak("sepet hesapta: değişiklik yokken boşuna yazılmaz", HESAP.ali.surum === v0); }
        // Girişsizken yeni ürün eklenip girilir: hesaptakiler ve yenisi birlikte, yeni eklenen üstte
        await cik(g); await git(g, "/dipbu"); { const b = g.d.createElement("button"); b.dataset.cartPut = U[2].u; b.dataset.sz = U[2].sz[0]; g.d.body.appendChild(b); b.click(); await bekle(200); } await gir(g, "ali"); await git(g, "/sepet");
        bak("sepet hesapta: girişsizken eklenen ürün hesaptakilere katılır ve üstte durur", sirasi(g) === U[2].u + "|" + U[2].sz[0] + "," + s0 && HESAP.ali.veri.sepet.length === 4, sirasi(g));
        // Ortadaki ürün çıkarılır, eşitlenir, geri alınır: sıra bozulmaz; çıkarılan ürün yeniden girişte geri gelmez
        { const c1 = ls(g, "ir-cart"), sil = g.d.querySelector('#app [data-cart-del="' + U[1].u + '"]'); sil.click(); await bekle(200); await ses(g); const n1 = HESAP.ali.veri.sepet.length; await tik(g, "#toast .toast-geri"); await ses(g);
          bak("sepet hesapta: çıkarılan ürün hesaptan da çıkar, Geri al yerini bozmaz", n1 === 3 && ls(g, "ir-cart") === c1 && HESAP.ali.veri.sepet.map(x => x.u).join() === JSON.parse(c1).map(x => x.u).join(), ls(g, "ir-cart"));
          g.d.querySelector('#app [data-cart-del="' + U[1].u + '"]').click(); await bekle(200); await cik(g); await gir(g, "ali"); await git(g, "/sepet"); bak("sepet hesapta: çıkarılan ürün yeniden girişte geri gelmez", !sirasi(g).includes(U[1].u) && sirasi(g).split(",").length === 3, sirasi(g)); }
        // Kayıt yoldayken eklenen ürün silinmez
        { const f0 = g.w.fetch; g.w.fetch = async (u, o) => { if (/uye\/veri/.test(String(u)) && (o || {}).method === "PUT") await bekle(400); return f0(u, o); };
          const ekle = (x, i) => { const b = g.d.createElement("button"); b.dataset.cartPut = x.u; b.dataset.sz = x.sz[i]; g.d.body.appendChild(b); b.click(); b.remove(); };
          ekle(U[3], 0); const y = ses(g); await bekle(100); ekle(U[3], 1); await y; const n = JSON.parse(ls(g, "ir-cart")).length; g.w.fetch = f0; await ses(g);
          bak("sepet hesapta: hesaba yazılırken eklenen ürün kaybolmaz, sonra o da yazılır", n === 5 && JSON.parse(ls(g, "ir-cart")).length === 5 && HESAP.ali.veri.sepet.length === 5, n + " " + HESAP.ali.veri.sepet.length); }
        // Başka cihaz: aynı hesapla açılınca aynı sepet; eski sunucu alanı bilmezse sepet silinmez
        const m = await kur({ "ir-uye": UYE }); hata.push(m); await ses(m, true); await bekle(300); bak("sepet hesapta: başka cihazda da aynı sepet", ls(m, "ir-cart") === ls(g, "ir-cart"));
        delete HESAP.ali.veri.sepet; await ses(m, true); bak("sepet hesapta: alanı bilmeyen sunucu cihazdaki sepeti sildirmez", JSON.parse(ls(m, "ir-cart")).length === 5 && HESAP.ali.veri.sepet.length === 5);
        // Sepet uyarısız kaybolmaz: internet yoksa ya da sunucu sepeti yazmadıysa çıkış sorulur, Vazgeç'te sepet durur
        for (const [ad, ac_, kapa] of [["internet yokken", () => { ag = false; }, () => { ag = true; }], ["sunucu sepeti yazmayınca", () => { eskiApi = true; delete HESAP.ali.veri.sepet; }, () => { eskiApi = false; }]]) {
          HESAP.ali = bos(); const n = await kur({ "ir-uye": UYE }); hata.push(n); await ses(n, true); ac_(); const b = n.d.createElement("button"); b.dataset.cartPut = U[0].u; b.dataset.sz = U[0].sz[0]; n.d.body.appendChild(b); b.click(); b.remove(); await bekle(200);
          await git(n, "/profil"); await tik(n, "#app [data-uye-cikis]", 900); const y = pencere(n); await tik(n, "#sheet .btn.line[data-close-sheet]"); kapa(); const c1 = ls(n, "ir-cart");
          bak("sepet hesapta: " + ad + " çıkış sorulur, Vazgeç sepeti silmez", /kaydedilemedi, çıkarsan silinir/.test(y) && !!c1 && JSON.parse(c1).length === 1 && !!ls(n, "ir-uye"), y);
          await ses(n, true); await cik(n); const bosaldi = !ls(n, "ir-cart"); await gir(n, "ali"); bak("sepet hesapta: " + ad + " eklenen ürün sonra yazılır, çıkıp girince gelir", bosaldi && ls(n, "ir-cart") === c1, ls(n, "ir-cart")); }
        // 289'dan gelen: telefondaki sepet, hesap kaydında alan yokken ilk açılışta kendiliğinden hesaba yazılır
        { HESAP.ali = { veri: { like: ["https://www.koton.com/eski"] }, surum: 4, soh: [] }; const n = await kur({ "ir-uye": Object.assign({}, UYE, { surum: 4, taban: { like: ["https://www.koton.com/eski"], fav: [], saved: [], kombinler: [], kisiler: [], alarm: [] }, at: Date.now() }), "ir-like": ["https://www.koton.com/eski"], "ir-cart": L }); hata.push(n);
          for (let i = 0; i < 40 && !HESAP.ali.veri.sepet; i++) await bekle(200); bak("sepet hesapta: 289'daki sepet güncellemeden sonraki ilk açılışta hesaba yazılır, cihazda aynen durur", (HESAP.ali.veri.sepet || []).map(x => x.u + x.sz).join() === L.map(x => x.u + x.sz).join() && ls(n, "ir-cart") === JSON.stringify(L) && HESAP.ali.veri.like.length === 1, JSON.stringify(HESAP.ali.veri)); }
        HESAP.ali = bos(); await gir(g, "ali");
        await git(g, "/profil"); await tik(g, "[data-uye-sil]", 900); bak("hesap silme: sepetin de silineceği yazar", /sepetin/.test(pencere(g)), pencere(g)); await tik(g, "#sheet [data-uye-sil-onay]", 900); await gir(g, "ali"); await git(g, "/sepet");
        bak("sepet hesapta: hesap silinince sepet de silinir, yeniden açılan hesapta yoktur", /Sepetin boş/.test(metin(g)) && !(HESAP.ali.veri.sepet || []).length, JSON.stringify(HESAP.ali)); } }
    // 8) Geçmiş siparişler hesapla gelir (29 Aralık 2026): çıkışta cihazdan silinir, aynı hesapla geri gelir, başka hesap görmez, silinen geri gelmez
    { const SP = [{ id: "s2", s: "gap", no: "", t: Date.now() - 1e6, l: [{ u: "https://gap.com.tr/product/2/", sz: "M", n: "Yolculuk Kazak", img: "" }] }, { id: "s1", s: "koton", no: "77123", t: Date.now() - 9e6, l: [{ u: "https://www.koton.com/product/1/", sz: "L", n: "Yolculuk Gömlek", img: "" }] }];
      const ls = (t, k) => t.w.localStorage.getItem(k), gir = async (t, k) => { await t.w.DIPBU_TEST.uye.giris("google", k, ""); await bekle(500); }, cik = async t => { await git(t, "/profil"); await tik(t, "#app [data-uye-cikis]", 900); const y = pencere(t); if (t.d.querySelector("#sheet [data-uye-cikis]")) await tik(t, "#sheet [data-uye-cikis]", 900); return y; };
      HESAP.ali = bos(); HESAP.ece = bos(); const s = await kur({ "ir-siparis": SP }, true); hata.push(s); await gir(s, "ali");
      bak("geçmiş siparişler hesapta: girişsizken verilen siparişler girişte durur ve hesaba yazılır", ls(s, "ir-siparis") === JSON.stringify(SP) && (HESAP.ali.veri.siparis || []).map(o => o.id).join() === "s2,s1", JSON.stringify(HESAP.ali.veri));
      const y1 = await cik(s); bak("geçmiş siparişler hesapta: yalnız sipariş varken çıkışta silinir diye uyarılmaz, cihazda kalmaz", !y1 && !ls(s, "ir-uye") && !ls(s, "ir-siparis"), y1);
      await gir(s, "ece"); await git(s, "/siparisler"); bak("geçmiş siparişler hesapta: başka hesap görmez, ona yazılmaz", /Henüz siparişin yok/.test(metin(s)) && !(HESAP.ece.veri.siparis || []).length, JSON.stringify(HESAP.ece.veri)); await cik(s);
      await gir(s, "ali"); await git(s, "/siparisler"); bak("geçmiş siparişler hesapta: aynı hesapla girince ürün, beden, numara ve sırayla geri gelir", ls(s, "ir-siparis") === JSON.stringify(SP) && /Yolculuk Kazak[\s\S]*Yolculuk Gömlek/.test(metin(s)) && /77123/.test(metin(s)), ls(s, "ir-siparis"));
      { const v0 = HESAP.ali.surum; await s.w.DIPBU_TEST.uye.esitle(true); bak("geçmiş siparişler hesapta: değişiklik yokken boşuna yazılmaz", HESAP.ali.surum === v0); }
      await tik(s, '#app [data-sip-sil="s2"]', 300); await cik(s); await gir(s, "ali"); bak("geçmiş siparişler hesapta: silinen sipariş yeniden girişte geri gelmez", (JSON.parse(ls(s, "ir-siparis")) || []).map(o => o.id).join() === "s1", ls(s, "ir-siparis"));
      eskiApi = true; delete HESAP.ali.veri.siparis; await s.w.DIPBU_TEST.uye.esitle(true); const y2 = await (async () => { await git(s, "/profil"); await tik(s, "#app [data-uye-cikis]", 900); return pencere(s); })(); await tik(s, "#sheet .btn.line[data-close-sheet]"); eskiApi = false;
      bak("geçmiş siparişler hesapta: sunucu yazmadıysa çıkış sorulur, Vazgeç silmez", /kaydedilemedi, çıkarsan silinir/.test(y2) && /"s1"/.test(ls(s, "ir-siparis") || ""), y2); }
    /* 9) Teslimat adresleri hesapla gelir (Bahadır, 29 Aralık 2026: "çıkış yapıp tekrar girdiğimde adres gidiyor"): hepsi, varsayılanı, doğrulanmış
       e-postası ve kutu izniyle; başka hesap ve site görmez; bir telefonda silinen ötekinden geri gelmez; aynı adres iki kez yazılmaz */
    { const A = (id, x) => Object.assign({ id, ad: "Ali", soyad: "Yılmaz", eposta: "is@ornek.com", tel: "5551112233", il: "İzmir", ilce: "Konak", mahalle: "Alsancak", adres: "Gizli Sokak No 7 Daire 2", pk: "", etk: "Ev", izin: 1, ilk: "35", onay: 1 }, x), IS = { adres: "İş Hanı Caddesi No 40 Kat 3", etk: "İş", eposta: "ali@ornek.com" };
      const IKI = { s: 2, v: "ad2", ep: ["is@ornek.com", "ali@ornek.com"], on: 1, os: "2026-12-30", l: [A("ad1"), A("ad2", IS)] };
      const ls = (t, k) => t.w.localStorage.getItem(k), adr = t => JSON.parse(ls(t, "ir-addr") || "null"), noL = t => ((adr(t) || {}).l || []).map(x => x.id).join(), hes = k => ((HESAP[k].veri.adres || []).filter(x => x.adres).map(x => x.id)).join(), ses = (t, c) => t.w.DIPBU_TEST.uye.esitle(c === undefined ? true : c);
      const duz = o => JSON.stringify([o.s, o.v, o.ep, o.on, o.os, o.l.map(x => Object.keys(x).sort().map(k => k + ":" + x[k]))]), gir = async (t, k) => { await t.w.DIPBU_TEST.uye.giris("google", k, ""); await bekle(400); }, cik = async t => { await git(t, "/profil"); await tik(t, "#app [data-uye-cikis]", 900); const y = pencere(t); if (t.d.querySelector("#sheet [data-uye-cikis]")) await tik(t, "#sheet [data-uye-cikis]", 900); return y; };
      const sil = async (t, id) => { await git(t, "/adres/" + id); await tik(t, "#app [data-addr-del]", 100); await tik(t, "#app [data-addr-del]", 400); };
      // 290'dan gelen: telefondaki adresler güncellemeden sonraki ilk açılışta kendiliğinden hesaba yazılır
      HESAP.ali = { veri: { like: ["https://www.koton.com/eski"], sepet: [], siparis: [] }, surum: 4, soh: [] }; HESAP.ece = bos();
      const s = await kur({ "ir-uye": Object.assign({}, UYE, { surum: 4, taban: { like: ["https://www.koton.com/eski"], fav: [], saved: [], kombinler: [], kisiler: [], alarm: [], sepet: [], siparis: [] }, at: Date.now() }), "ir-like": ["https://www.koton.com/eski"], "ir-addr": IKI }, true); hata.push(s);
      for (let i = 0; i < 40 && !HESAP.ali.veri.adres; i++) await bekle(200); await bekle(200);
      bak("adres hesapta: 290'daki adresler güncellemeden sonraki ilk açılışta hesaba yazılır, telefonda aynen durur", hes("ali") === "ad1,ad2" && duz(adr(s)) === duz(IKI) && HESAP.ali.veri.like.length === 1, JSON.stringify(HESAP.ali.veri));
      { const v0 = HESAP.ali.surum; await ses(s); await ses(s); bak("adres hesapta: değişiklik yokken boşuna yazılmaz", HESAP.ali.surum === v0); }
      const y1 = await cik(s); bak("adres hesapta: çıkışta sorulmaz, telefonda hiçbir iz kalmaz", !y1 && !ls(s, "ir-uye") && !kalan(s).length && !/Gizli Sokak|İş Hanı|5551112233|is@ornek/.test(JSON.stringify(Object.assign({}, s.w.localStorage))), y1 + kalan(s));
      await gir(s, "ece"); await git(s, "/profil"); bak("adres hesapta: başka hesap görmez, ona yazılmaz", !ls(s, "ir-addr") && !/Gizli Sokak|İzmir/.test(metin(s)) && !/Gizli|İş Hanı/.test(JSON.stringify(HESAP.ece)), JSON.stringify(HESAP.ece)); await cik(s);
      await gir(s, "ali"); await git(s, "/profil"); bak("adres hesapta: aynı hesapla girince bütün adresler, varsayılan, doğrulanmış e-posta ve kutu izni geri gelir", !!adr(s) && duz(adr(s)) === duz(IKI) && /İzmir|Ev|İş/.test(metin(s)), ls(s, "ir-addr"));
      // İkinci telefon: aynı adresler gelir; birinde silinen, ötekinde varsayılan değişse de geri gelmez
      let b = await kur({ "ir-uye": UYE }, true); hata.push(b); await ses(b); bak("adres hesapta: öteki telefonda da aynı adresler", noL(b) === "ad1,ad2" && adr(b).v === "ad2", ls(b, "ir-addr"));
      await sil(s, "ad2"); await ses(s, false); const kal = hes("ali"); { const o = adr(b); o.v = "ad1"; b = await kur({ "ir-uye": JSON.parse(ls(b, "ir-uye")), "ir-addr": o }, true); hata.push(b); } await ses(b); await ses(s); await ses(b);
      bak("adres hesapta: bir telefonda silinen adres hesaptan da gider, öteki telefondan geri gelmez", noL(s) === "ad1" && kal === "ad1" && noL(b) === "ad1" && hes("ali") === "ad1" && adr(b).v === "ad1", [noL(s), kal, noL(b), hes("ali")].join(" / "));
      await sil(s, "ad1"); for (let i = 0; i < 20 && hes("ali"); i++) await bekle(250); bak("adres hesapta: son adres silinince hesaptan da kendiliğinden silinir", !hes("ali")); await ses(b); await ses(s); bak("adres hesapta: son adres silinince iki telefonda ve hesapta kalmaz", !ls(s, "ir-addr") && !ls(b, "ir-addr") && !hes("ali") && !/Gizli|ornek\.com/.test(JSON.stringify(HESAP.ali.veri.adres || [])), JSON.stringify(HESAP.ali.veri.adres));
      // Girişsizken eklenen adres girişte hesaptakilere katılır, hesaptaki varsayılan durur; aynı adres iki kez yazılmaz
      HESAP.ali = bos(); const c2 = await kur({ "ir-addr": IKI }, true); hata.push(c2); await gir(c2, "ali"); bak("adres hesapta: girişsizken eklenen adres girişte hesaba yazılır", hes("ali") === "ad1,ad2" && noL(c2) === "ad1,ad2");
      const e2 = await kur({ "ir-addr": { s: 2, v: "yeni1", ep: ["is@ornek.com"], on: 1, os: "2026-12-30", l: [A("yeni1"), A("yeni2", { adres: "Yazlık Sitesi Blok 5 Daire 1", etk: "Yazlık" })] } }, true); hata.push(e2); await gir(e2, "ali"); await ses(e2); await ses(c2);
      bak("adres hesapta: aynı adres iki telefonda ayrı yazılmışsa bir kez kalır, yenisi katılır, hesaptaki varsayılan durur", noL(e2) === "ad1,ad2,yeni2" && hes("ali") === "ad1,ad2,yeni2" && noL(c2) === "ad1,ad2,yeni2" && adr(e2).v === "ad2" && adr(c2).v === "ad2", [noL(e2), hes("ali"), noL(c2), adr(e2).v, adr(c2).v].join(" / "));
      // Site: adres ne istenir ne gönderilir ne görünür; sitedeki değişiklik hesaptaki adresi silmez
      { const n = cagri.length, w = await kur({ "ir-uye": UYE }); hata.push(w); await ses(w); const f = w.d.createElement("button"); f.dataset.like = "https://www.koton.com/siteden"; w.d.body.appendChild(f); f.click(); await bekle(100); await ses(w, false); const cg = cagri.slice(n).filter(x => /uye\/veri/.test(x[1]));
        bak("adres hesapta: site adresi istemez, göndermez, saklamaz; sitedeki değişiklik adresi silmez", cg.some(x => x[0] === "PUT") && !cg.some(x => /adres/.test(x[1]) || (x[2] && x[2].veri.adres)) && !/Gizli Sokak/.test(JSON.stringify(Object.assign({}, w.w.localStorage))) && hes("ali") === "ad1,ad2,yeni2" && HESAP.ali.veri.like.length === 1, JSON.stringify([cg.map(x => x.slice(0, 2)), hes("ali"), HESAP.ali.veri.like, Object.keys(w.w.localStorage).filter(k => /Gizli/.test(w.w.localStorage.getItem(k)))])); }
      // Kayıt yoldayken silinen adres geri gelmez; internet yokken eklenen sonra yazılır
      { await ses(e2); const f0 = e2.w.fetch; let ilk = 1; e2.w.fetch = async (u, o) => { if (ilk && /uye\/veri/.test(String(u)) && (o || {}).method === "PUT") { ilk = 0; await bekle(700); } return f0(u, o); };
        const f = e2.d.createElement("button"); f.dataset.like = "https://www.koton.com/yoldayken"; e2.d.body.appendChild(f); f.click(); const y = ses(e2, false); await bekle(50); await sil(e2, "yeni2"); await y; e2.w.fetch = f0; await ses(e2); bak("adres hesapta: hesaba yazılırken silinen adres geri gelmez", noL(e2) === "ad1,ad2" && hes("ali") === "ad1,ad2", noL(e2) + " / " + hes("ali")); }
      { ag = false; const o = adr(e2); await git(e2, "/adres/ad1"); const F = e2.d.getElementById("addr-form"); bak("adres hesapta: internet yokken kayıtlı adres telefonda durur ve açılır", !!F && F.elements.ad.value === "Ali" && o.l.length === 2, ls(e2, "ir-addr")); ag = true; }
      { await git(e2, "/profil"); await tik(e2, "[data-uye-sil]", 900); bak("hesap silme: adreslerin de silineceği yazar", /teslimat adreslerin/.test(pencere(e2)), pencere(e2)); await tik(e2, "#sheet [data-uye-sil-onay]", 900); await gir(e2, "ali"); bak("adres hesapta: hesap silinince adres de silinir, yeniden açılan hesapta yoktur", !ls(e2, "ir-addr") && !hes("ali"), JSON.stringify(HESAP.ali.veri)); } }
    // 10) Favoriye eklendiği andaki fiyat hesapla gelir: çıkıp girince "fiyat düştü" kutusu durur; fiyatı bilinmeyen favori düştü sayılmaz
    { const w0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(w0); const R = [...new Map((w0.DEALS || []).filter(x => x.now > 0 && !x.d && w0.DEALS.filter(y => y.u === x.u).length === 1).map(x => [x.s, x])).values()].slice(0, 3);
      const gir = async (t, k) => { await t.w.DIPBU_TEST.uye.giris("google", k, ""); await bekle(500); }, ls = t => JSON.parse(t.w.localStorage.getItem("ir-likep") || "{}"), kutu = async t => { await git(t, "/favoriler"); await git(t, "/"); for (let i = 0; i < 20 && !t.d.querySelector(".favdrop"); i++) await bekle(250); return (t.d.querySelector(".favdrop") || {}).textContent || ""; };
      const cik = async t => { await git(t, "/profil"); await tik(t, "#app [data-uye-cikis]", 900); if (t.d.querySelector("#sheet [data-uye-cikis]")) await tik(t, "#sheet [data-uye-cikis]", 900); };
      HESAP.ali = bos(); HESAP.ece = bos(); const f = await kur({ "ir-like": R.map(x => x.u), "ir-likep": { [R[0].u]: 999999, [R[1].u]: 1 } }, true); hata.push(f); await gir(f, "ali");
      const k0 = await kutu(f); await cik(f); const y0 = Object.keys(ls(f)).length; await gir(f, "ece"); const e0 = Object.keys(ls(f)).length; await cik(f); await gir(f, "ali"); const k1 = await kutu(f), p1 = ls(f);
      bak("favori fiyatı hesapta: çıkıp girince 'fiyat düştü' kutusu aynen durur", R.length === 3 && /1 üründe fiyat düştü/.test(k0) && k1 === k0 && !y0 && !e0 && p1[R[0].u] === 999999 && p1[R[1].u] === 1, [k0, k1, y0, e0].join(" / "));
      bak("favori fiyatı hesapta: fiyatı bilinmeyen favoriye fiyat uydurulmaz", !(R[2].u in p1) && HESAP.ali.veri.likep.length === 2 && HESAP.ali.veri.like.length === 3, JSON.stringify(HESAP.ali.veri.likep));
      { const v0 = HESAP.ali.surum; await f.w.DIPBU_TEST.uye.esitle(true); bak("favori fiyatı hesapta: değişiklik yokken boşuna yazılmaz", HESAP.ali.surum === v0); }
      // Hesaptan yalnız favori gelir, fiyat gelmezse (290 ile eklenmiş): kutu çıkmaz
      HESAP.ali = { veri: { like: [R[0].u] }, surum: 3, soh: [] }; const g = await kur({ "ir-uye": UYE }, true); hata.push(g); await g.w.DIPBU_TEST.uye.esitle(true); bak("favori fiyatı hesapta: hesapta fiyat yoksa 'düştü' gösterilmez", !(await kutu(g)) && !Object.keys(ls(g)).length); }
    // 11) Kadın/Erkek seçimi çıkıp aynı hesapla girince geri gelir; başka hesaba geçmez; öteki cihazın seçimi buradakini değiştirmez
    { const gir = async (t, k) => { await t.w.DIPBU_TEST.uye.giris("google", k, ""); await bekle(500); }, c = t => JSON.parse(t.w.localStorage.getItem("ir-gender") || '"all"'), cik = async t => { await git(t, "/profil"); await tik(t, "#app [data-uye-cikis]", 900); };
      HESAP.ali = bos(); HESAP.ece = bos(); const f = await kur({}, true); hata.push(f); await gir(f, "ali"); await git(f, "/kategoriler"); await tik(f, '[data-set-gender="erkek"]', 200); await cik(f); const y = c(f); await gir(f, "ece"); const e = c(f); await cik(f); await gir(f, "ali");
      bak("Kadın/Erkek seçimi: çıkınca sıfırlanır, başka hesaba geçmez, aynı hesapla geri gelir", y === "all" && e === "all" && c(f) === "erkek", [y, e, c(f)].join());
      HESAP.ali.veri.cins = [{ id: "k", k: "kadin", c: "" }]; HESAP.ali.surum++; await f.w.DIPBU_TEST.uye.esitle(true); bak("Kadın/Erkek seçimi: öteki cihazda değişince buradaki liste değişmez", c(f) === "erkek", c(f)); }
    bak("çıkış: JS hatası yok", !hata.some(t => t.hatalar.length), hata.flatMap(t => t.hatalar).join(" · ")); hata.forEach(t => t.w.close());
  } });
  // 5h) Haklar: davet bağlantısı, cihaz kimliği, limit ekranı (ödeme anahtarı kapalı ve açık), satın alma ve geri yükleme, davet kodu
  // Filtrele > Kimin için > Kişilerim: basınca seçilir ve seçili görünür, yeniden basınca bedenleriyle birlikte kalkar (Bahadır, 27 Aralık 2026)
  bolum(12, async () => { if (katVar) {
    const t = await ac("/urun/pantolon?k=erkek", w => { w.localStorage.setItem("ir-kisiler", JSON.stringify([{ id: "k1", ad: "Ali", k: "erkek", g: ["g:M"], a: ["a:44"], c: [], m: [] }, { id: "k2", ad: "Ayşe", k: "kadin", g: ["g:S"], a: [], c: [], m: [] }, { id: "k3", ad: "Can", k: "erkek", g: ["g:M"], a: ["a:44"], c: [], m: [] }])); });
    const bas = async q => { const e = t.d.querySelector(q); if (e) e.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(200); };
    const sec = () => [...t.d.querySelectorAll(".kisi-b.on")].map(x => x.getAttribute("data-fkisi") + x.getAttribute("aria-pressed")).join(), say = () => +((t.d.getElementById("fs-apply") || {}).textContent || "").replace(/\D/g, ""), kim = () => (t.d.querySelector('#fs .fo2.on[data-f="k"]') || { getAttribute: () => "" }).getAttribute("data-v");
    await bas('.lbar [data-fopen=""]'); for (let i = 0; i < 40 && !say(); i++) await bekle(250); await bas('[data-fview="k"]');
    const n0 = say(), s0 = sec(); await bas('[data-fkisi="k1"]'); const n1 = say(), s1 = sec(), k1 = kim();
    await bas('[data-fkisi="k3"]'); const s3 = sec(); await bas('[data-fkisi="k3"]'); const n2 = say(), s2 = sec(), k2 = kim();
    bak("Filtrele: kişiye basınca seçilir, sayı değişir, kart seçili görünür; yeniden basınca kalkar", !s0 && s1 === "k1true" && k1 === "erkek" && n1 > 0 && n1 < n0 && s3 === "k3true" && !s2 && k2 === "all" && n2 > n0, [n0, s1, k1, n1, s3, s2, k2, n2].join(" "));
    await bas('[data-fkisi="k2"]'); const sk = sec(), kk = kim(); await bas('[data-f="k"][data-v="erkek"]');
    bak("Filtrele: kişi seçiliyken başka cinsiyet seçilince kişi bedenleriyle kalkar", sk === "k2true" && kk === "kadin" && !sec() && kim() === "erkek" && say() === n0, [sk, kk, sec(), kim(), say(), n0].join(" "));
    await bas('[data-fkisi="k1"]'); await bas("[data-fapply]"); await t.durul(); const adres = decodeURIComponent(t.w.location.search); await bas('.lbar [data-fopen=""]'); await bas('[data-fview="k"]');
    const s4 = sec(); await bas("[data-fclear]");
    bak("Filtrele: uygulanan kişi yeniden açınca seçili durur, Temizle bedenlerini de kaldırır", /b=[^&]*g:M/.test(adres) && /k=erkek/.test(adres) && s4 === "k1true" && !sec() && say() === n2 && !t.hatalar.length, [adres, s4, sec(), say(), n2, t.hatalar.join(" · ")].join(" ")); t.w.close();
  } });
  /* Yazarak arama (29 Aralık 2026): yazarken yalnız sonuçlar yenilenir; üstteki bölümler de aramaya göre değişmezse sonuçlar günün kombininin altında
     kalıyor, Kadın'a basınca arama siliniyordu. Liste kaymışken yazınca sonuçlar baştan görünür, geri eski yerine döner. */
  bolum(14, async () => { if (katVar) {
    for (const [ad, yol, ust] of [["ana sayfa", "/", ".kdk, .kbub:not(.kbs)"], ["Dipbu Home", "/ev", ".kbub:not(.kbs)"], ["kategori", "/urun/elbise?k=all", ""], ["mağaza", "/marka/koton?k=all", ""]]) {
      const t = await ac(yol, w => { w.localStorage.setItem("ir-onb", "true"); }); await t.durul(); const kay = []; let sy = 0; Object.defineProperty(t.w, "scrollY", { get: () => sy, configurable: true }); t.w.scrollTo = (x, y) => { sy = typeof x === "object" ? x.top : y; kay.push(sy); };
      const yaz = async v => { const e = t.d.getElementById("pq"); e.focus(); e.value = v; e.dispatchEvent(new t.w.Event("input", { bubbles: true })); await bekle(600); await t.durul(); };
      const once = ust ? t.d.querySelectorAll("#ustk " + ust.split(", ").join(", #ustk ")).length : 1, u0 = t.d.getElementById("ustk").innerHTML; sy = 3000; kay.length = 0;
      // Sonuçtan önceki yenileme (günün kombininin fotoğraf listesi o anda iner) yeri korur; sonuç çizilince ekran başa çıkar ve orada kalır
      await yaz("siyah"); const say = (t.d.querySelector(".lsay") || {}).textContent || "", son = ust ? t.d.querySelectorAll("#ustk " + ust.split(", ").join(", #ustk ")).length : 0;
      bak("arama, " + ad + ": yazınca sonuçlar hemen kimin için ve kategori satırının altında", once > 0 && son === 0 && /ürün/.test(say) && !t.d.querySelector("#ustk [class^=gk]"), [once, son, say].join(" "));
      bak("arama, " + ad + ": liste kaymışken yazınca sonuçlar baştan görünür, yazılan ve odak kutuda kalır", kay.length > 0 && kay.includes(0) && kay.slice(kay.indexOf(0)).every(y => !y) && t.d.activeElement.id === "pq" && t.d.activeElement.value === "siyah", kay.join());
      if (yol !== "/ev") { const k = [...t.d.querySelectorAll("#ustk .ltabs a")].find(a => /Kadın/.test(a.textContent)); bak("arama, " + ad + ": aradıktan sonra Kadın'a basınca arama durur", !!k && /q=siyah/.test(k.getAttribute("href")) && /k=kadin/.test(k.getAttribute("href")), k && k.getAttribute("href")); }
      await yaz(""); bak("arama, " + ad + ": silinince üstteki bölümler geri gelir", t.d.getElementById("ustk").innerHTML.length === u0.length && !t.hatalar.length, t.d.getElementById("ustk").innerHTML.length + " / " + u0.length + " " + t.hatalar.join(" · ")); t.w.close();
    }
  } });
  bolum(54, async () => { {
    const HAK0 = (o) => Object.assign({ plus: false, plusBitis: 0, odeme: false, jeton: 0, hediye: 0, kod: "", davet: false,
      manken: { kalan: 2, sinir: 3, ek: 0, yenilenme: Date.now() + 3 * 864e5 }, foto: { kalan: 25, sinir: 25, yenilenme: Date.now() + 864e5 } }, o || {});
    const LIMIT = (tur, teklif) => ({ limit: true, tur, hata: tur === "manken" ? "Jetonun bitti. Pazartesi 3 jeton yenilenecek." : "Bugün çok fotoğraf denendi. Yarın yeniden dene.", yenilenme: Date.now() + 3 * 864e5, plus: false, odeme: !!teklif,
      teklif: teklif ? { plus: [{ urun: "plus_aylik" }, { urun: "plus_yillik" }], jeton: tur === "manken" ? [{ urun: "jeton_20", adet: 20 }, { urun: "jeton_40", adet: 40 }, { urun: "jeton_60", adet: 60 }] : null } : null });
    let geriBaska = false, geriBitti = 0, satinDurum = null;   // abonelik başka Dipbu hesabında; /hak/satin'in vereceği durum
    const istek = [];
    let manken = () => ({ st: 429, j: LIMIT("manken", false) }), kombin = () => ({ st: 429, j: LIMIT("foto", false) });
    const sahteFetch = w => async (u, o) => {
      const s = String(u), yol = s.replace(/^https:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], g = o && o.body ? JSON.parse(o.body) : null, h = (o && o.headers) || {};
      const J = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
      if (/dipbu\.app\/api\/|dipbu-api\./.test(s)) { istek.push({ yol, g, h }); }
      if (/dipbu\.app\/api\/|dipbu-api\./.test(s) && yol === "/manken") { if (g && g.varsa) return J(200, { yok: 1 }); const r = manken(); return J(r.st, r.j); }
      if (/dipbu\.app\/api\/|dipbu-api\./.test(s) && yol === "/kombin") { const r = kombin(); return J(r.st, r.j); }
      if (yol === "/hak/olay") return J(200, { ok: true });
      if (yol === "/hak/durum") return J(200, HAK0({ davet: true }));
      if (yol === "/hak/davet" && g && g.kod === "INCELEME-TEST") return J(200, { ok: true, plus: true, gun: 30, durum: HAK0({ plus: true, plusBitis: Date.now() + 30 * 864e5, manken: { kalan: 100, sinir: 100, ek: 0, yenilenme: 0 }, foto: { kalan: 100, sinir: 100, yenilenme: 0 } }) });
      if (yol === "/hak/davet" && !h.authorization) return J(401, { hata: "Kupon için üye olmalısın.", giris: true });
      if (yol === "/hak/davet") return g && g.kod === "AYSE" ? J(200, { ok: true, hediye: 20, durum: HAK0({ kod: "AYSE", hediye: 20, manken: { kalan: 22, sinir: 3, ek: 20, yenilenme: 0 } }) }) : J(400, { hata: "Bu kupon bulunamadı." });
      if (yol === "/hak/satin") return J(200, { ok: true, durum: satinDurum || HAK0({ plus: true, plusBitis: Date.now() + 30 * 864e5, manken: { kalan: 100, sinir: 100, ek: 0, yenilenme: 0 }, foto: { kalan: 100, sinir: 100, yenilenme: 0 } }) });
      if (yol === "/hak/geriyukle") return geriBitti === 1 ? J(200, { ok: true, sayi: 1, durum: HAK0({ plus: false, odeme: true }) }) : geriBitti === 2 ? J(400, { hata: "Aboneliğinin süresi bitmiş. Yeniden Plus'a geçebilirsin.", bitti: true }) : geriBitti === 3 ? J(502, { hata: "Şu an bağlanılamadı." }) : geriBaska && g.sor ? J(400, { hata: "Dipbu Plus başka bir Dipbu hesabında açık.", baska: true, hesap: "b•••@ornek.com" }) : J(200, { ok: true, sayi: 1, durum: HAK0({ plus: true }) });
      if (yol === "/uye/donus/sonuc") return J(200, { saglayici: "google", token: "sahte-belge", ad: "" });
      if (yol === "/uye/giris") return J(200, { oturum: "oturum.y", uye: { ad: "Ayşe Kaya", eposta: "ayse@ornek.com", saglayici: g.saglayici }, yeni: true, hak: { hediye: 0, durum: HAK0({ uye: true, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: 0 } }) } });
      if (yol === "/uye/veri") return (o && o.method) === "PUT" ? J(200, { surum: 1 }) : J(200, { veri: {}, surum: 0, uye: { ad: "Ayşe Kaya", eposta: "ayse@ornek.com", saglayici: "google" } });
      if (/dipbu\.app\/api\/|dipbu-api\./.test(s)) return J(404, { hata: "yok" });
      // Uygulamada veri dosyaları da fetch ile gelir: diskten
      const p = path.join(ROOT, s.replace(/^https?:\/\/[^/]+\//, "").split("?")[0]); const var_ = fs.existsSync(p) && !fs.statSync(p).isDirectory();
      return { ok: var_, status: var_ ? 200 : 404, text: async () => var_ ? fs.readFileSync(p, "utf8") : "", json: async () => ({}) };
    };
    const tikla = async (t, sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 300); return true; };
    const metin = t => ((t.d.getElementById("sheet") || {}).textContent || "") + " " + (t.d.getElementById("app").textContent || "");
    // Davet bağlantısı: kod saklanır, tıklama kimliksiz sayılır, ana sayfa açılır
    await (async () => { {
      const t = await ac("/k/ayse", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = sahteFetch(w); });
      const tik = istek.find(i => i.yol === "/hak/olay" && i.g && i.g.ad === "davet_tik");
      bak("haklar: davet bağlantısı kodu saklıyor, tıklamayı sayıyor, ana sayfayı açıyor", t.w.localStorage.getItem("ir-davet") === '"AYSE"' && !!tik && tik.g.kod === "AYSE" && t.w.location.pathname === "/" && t.kart() >= 20, (t.w.localStorage.getItem("ir-davet") || "") + " " + t.w.location.pathname);
      bak("haklar: bu cihaza rastgele kimlik verildi", /^"[A-Za-z0-9_-]{16,64}"$/.test(t.w.localStorage.getItem("ir-cihaz") || ""), t.w.localStorage.getItem("ir-cihaz"));
      // Sitede de Mankende gör ve fotoğraf çalışır: girişsiz Mankende gör üye ol ekranını açar; fotoğraf ücretsiz, pencere açılmaz
      const MU = [{ img: "https://img-lcwaikiki.mncdn.com/u1a.jpg", ad: "Bluz", k: "bluz", rol: "ust" }, { img: "https://img-lcwaikiki.mncdn.com/u1b.jpg", ad: "Pantolon", k: "pantolon", rol: "alt" }];
      const once0 = istek.length;
      await t.w.DIPBU_TEST.hak.manken({ cins: "kadin" }, MU); await bekle(400);
      let sh = t.d.getElementById("sheet");
      bak("site: girişsiz Mankende gör üye ol ekranını açıyor (Apple ve Google), istek gitmiyor", !!sh && !!sh.querySelector(".uyeol-s") && !!sh.querySelector('[data-uye-giris="google"]') && !!sh.querySelector('[data-uye-giris="apple"]') && !/uygulamasını indir/.test(sh.textContent) && !istek.slice(once0).some(i => i.yol === "/manken"), sh ? sh.textContent.slice(0, 160) : "pencere yok");
      await tikla(t, "#sheet [data-close-sheet]", 400);
      await tikla(t, ".ai-serit [data-foto]", 500);
      sh = t.d.getElementById("sheet");
      bak("site: fotoğraf düğmesi pencere açmıyor (fotoğraf seçimine gider, ücretsiz)", !t.d.querySelector("#sheet.open"), sh ? sh.textContent.slice(0, 120) : "");
      // Fotoğraf yapay zekâya gitmeden önce bir kez izin sorulur; verilmezse fotoğraf gönderilmez
      { const i = t.d.getElementById("fotoq"), n0 = istek.filter(x => x.yol === "/kombin").length, sec = async () => { Object.defineProperty(i, "files", { configurable: true, value: [new t.w.File(["x"], "a.jpg", { type: "image/jpeg" })] }); i.dispatchEvent(new t.w.Event("change")); await bekle(400); }, pen = () => (t.d.querySelector("#sheet [data-foto-izin]") ? t.d.getElementById("sheet").textContent : "");
        t.w.URL.createObjectURL = () => "blob:x"; t.w.URL.revokeObjectURL = () => {}; const G = t.w.Image; t.w.Image = function () { const o = { naturalWidth: 10, naturalHeight: 10 }; setTimeout(() => o.onload && o.onload(), 20); return o; };
        const C = t.w.HTMLCanvasElement.prototype, c0 = [C.getContext, C.toDataURL]; C.getContext = () => ({ fillRect() {}, drawImage() {} }); C.toDataURL = () => "data:image/jpeg;base64,AAAA";
        await sec(); const y1 = pen(); await tikla(t, "#sheet button[data-close-sheet]", 500); const n1 = istek.filter(x => x.yol === "/kombin").length - n0; await sec(); const y2 = pen(), oku = t.w.URL.createObjectURL; t.w.URL.createObjectURL = () => { throw new Error("okunamaz"); }; /* Android: pencere açıkken bekletilen dosya sonradan okunamıyor */ await tikla(t, "#sheet [data-foto-izin]", 1300); t.w.URL.createObjectURL = oku; const n2 = istek.filter(x => x.yol === "/kombin").length - n0, yer = t.w.location.pathname;
        await sec(); await bekle(500); const y3 = pen(), n3 = istek.filter(x => x.yol === "/kombin").length - n0;
        bak("fotoğraf izni: yapay zekâya gitmeden sorulur; vazgeçince gitmez, izin verince gider ve bir daha sorulmaz", /yurt dışındaki yapay zekâ hizmetine gönderilir/.test(y1) && !/Cloudflare/.test(y1) && n1 === 0 && !!y2 && n2 === 1 && yer === "/kombin" && !y3 && n3 === 2, JSON.stringify([y1, n1, !!y2, n2, yer, y3, n3]));
        t.w.Image = G; [C.getContext, C.toDataURL] = c0; }
      // Günlük fotoğraf sınırı (adil kullanım) dolunca fotoğraf ekranında sakin mesaj
      await t.w.DIPBU_TEST.hak.foto("data:image/jpeg;base64,AAAA"); await bekle(400);
      const ki = istek.filter(i => i.yol === "/kombin").slice(-1)[0];
      bak("haklar: günlük fotoğraf sınırında mesaj ve geri dönüş; istek cihaz kimliğiyle", /Bugün çok fotoğraf denendi/.test(t.d.getElementById("app").textContent) && !!t.d.querySelector(".kmb-bekle .hak-limit") && !!t.d.querySelector(".kmb-bekle [data-back]") && !!ki && !!ki.h["x-dipbu-cihaz"], t.d.getElementById("app").textContent.slice(0, 160));
      // Kalan jeton satırı ("hak" yazmaz)
      t.w.DIPBU_TEST.hak.kaydet(HAK0());
      bak("haklar: kalan jeton satırı (Kalan jeton: 2.)", /^Kalan jeton: 2\.$/.test(t.w.DIPBU_TEST.hak.kalan("manken").replace(/<[^>]+>/g, "")) && /Kalan jeton: 97/.test((t.w.DIPBU_TEST.hak.kaydet(HAK0({ plus: true, manken: { kalan: 97, sinir: 100, ek: 0 } })), t.w.DIPBU_TEST.hak.kalan("manken"))) && !/hak/.test(t.w.DIPBU_TEST.hak.kalan("manken").replace(/<[^>]+>/g, "")), t.w.DIPBU_TEST.hak.kalan("manken"));
      // Dipbu AI sayfasında jeton satırı ve sayfa üstünde jeton; değişince yerinde yenilenir (jeton yalnızca girişliyken görünür)
      await t.w.DIPBU_TEST.uye.giris("google", "sahte-belge", ""); await bekle(300);
      t.w.DIPBU_TEST.hak.kaydet(HAK0({ uye: true, jeton: 5, manken: { kalan: 7, sinir: 3, ek: 5, yenilenme: 0 } }));
      t.w.history.pushState(null, "", "/ai"); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(700);
      const ah = () => (t.d.querySelector(".ai-hak") || {}).textContent || "";
      const ah1 = ah(); t.w.DIPBU_TEST.hak.kaydet(HAK0({ uye: true, jeton: 4, manken: { kalan: 6, sinir: 3, ek: 4, yenilenme: 0 } }));
      const pill = t.d.querySelector(".ai-bar .jt-pill");
      bak("AI sayfası: üstte küçük jeton sayacı (simge + sayı), yerinde yenileniyor; üyeye ayrıca satır yok", !!pill && pill.textContent.trim() === "6" && !ah1 && !ah(), (pill ? pill.textContent : "yok") + " · " + ah1);
      // Pazartesi hediyesinin sayısı yönetimden gelir (sunucudaki "hafta"); 0 ise yazılmaz, göndermeyen eski sunucuda 3 kalır
      { const H = t.w.DIPBU_TEST.hak, bak3 = h => { H.kaydet(HAK0({ uye: true, hafta: h, manken: { kalan: 0, sinir: 3, ek: 0, yenilenme: 0 } })); const k = H.kalan("manken").replace(/<[^>]+>/g, ""); H.jeton({ bitti: true }); return k + " | " + t.d.querySelector("#sheet .jt-bitti").textContent; };
        const l = [bak3(undefined), bak3({ simdi: 3, sonra: 5 }), bak3({ simdi: 5, sonra: 0 })]; H.kaydet(HAK0({ uye: true, hafta: { simdi: 3, sonra: 3 } })); await tikla(t, "#sheet [data-close-sheet]", 400);
        bak("Pazartesi hediyesi: yazıdaki sayı sunucudan gelir, 0 ise yazı geçmez", l.join("\n") === ["Kalan jeton: 0. Pazartesi 3 ücretsiz jeton gelir. | Jetonun bitti. Pazartesi 3 jeton yenilenecek.", "Kalan jeton: 0. Pazartesi 5 ücretsiz jeton gelir. | Jetonun bitti. Pazartesi 5 jeton yenilenecek.", "Kalan jeton: 0. | Jetonun bitti."].join("\n"), l.join(" / ")); }
      t.w.DIPBU_TEST.hak.kaydet(HAK0({ uye: true, jeton: 4, odeme: true, manken: { kalan: 6, sinir: 3, ek: 4, yenilenme: 0 } }));
      await tikla(t, ".ai-bar .jt-pill", 300);
      const jsh = t.d.getElementById("sheet");
      bak("jeton ekranı (site, mağaza adresi yok): bakiye görünür, fiyat listesi ve “Uygulamadan satın al” yerine tek satır", !!jsh && /6 jeton/.test(jsh.textContent) && (jsh.querySelector(".jt-not") || {}).textContent === "Satın alma, uygulama yayınlanınca açılacak." && !jsh.querySelector(".jt-pk, .jt-sec, [data-satin], [data-plus-al], [data-uyg-al]"), jsh ? jsh.textContent.slice(0, 220) : "");
      bak("jeton ekranı: tek sayı ve tek gri satır (“4 jetonun süresi dolmaz”), haftalık jeton yazmaz", /^6 jeton$/.test(jsh.querySelector(".jt-bak h2").textContent.trim()) && jsh.querySelectorAll(".jt-bak p").length === 1 && jsh.querySelector(".jt-bak p").textContent === "4 jetonun süresi dolmaz", jsh.querySelector(".jt-bak").textContent);
      bak("jeton ekranında kupon yok (kupon profilde, 20 Aralık 2026)", !jsh.querySelector("details.jt-kupon, [data-davet-form]"));
      bak("arayüzde “hak”, “biriken”, “devreden” yok (jeton ekranı)", !/\bhak(kı|kın|ları|kını)?\b|biriken|devreden/i.test(jsh.textContent));
      await tikla(t, "#sheet [data-close-sheet]", 300);
      t.w.DIPBU_UYGULAMA = { ios: "https://apps.apple.com/tr/app/dipbu/id1", android: "https://play.google.com/store/apps/details?id=app.dipbu" };
      await tikla(t, ".ai-bar .jt-pill", 300);
      const jsh2 = t.d.getElementById("sheet");
      bak("jeton ekranı (site, mağaza adresi var): paketler var, satın alma düğmesi yerine “Uygulamadan satın al”", !!jsh2 && /20 jeton/.test(jsh2.textContent) && /89,99 TL/.test(jsh2.textContent) && /119,99 TL/.test(jsh2.textContent) && !jsh2.querySelector("[data-satin], [data-plus-al], .jt-not") && /Uygulamadan satın al/.test(jsh2.textContent), jsh2 ? jsh2.textContent.slice(0, 220) : "");
      await tikla(t, "#sheet [data-close-sheet]", 300);
      bak("haklar: JS hatası yok (site)", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    // Mağaza fiyat vermezse uygulamada tahmini fiyat yazılmaz, satın alma açılmaz
    await (async () => { {
      let al = 0, var_ = false, liste = [{ urun: "jeton_20", fiyat: "₺59.99" }], hepsi; const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuSatin: { urunler: async () => { if (!var_) throw new Error("yok"); return { urunler: liste }; }, satinAl: async () => { al++; return { iptal: true }; }, bekleyenler: async () => ({ islemler: [] }) } } }; w.fetch = sahteFetch(w); });
      t.w.DIPBU_TEST.hak.kaydet(HAK0({ odeme: true })); t.w.DIPBU_TEST.hak.jeton(); await bekle(250); const y = t.d.getElementById("sheet").textContent.split("Dipbu Plus her dönemin")[0]; await tikla(t, '#sheet [data-satin="jeton_20"]', 300);
      const a0 = al, m = t.d.getElementById("toast").textContent; var_ = true; await tikla(t, '#sheet [data-satin="jeton_20"]', 300);
      bak("fiyat: mağazadan gelmeden sayı yazılmaz ve satın alma açılmaz; gelince açılır", !/\d TL|NaN|undefined/.test(y) && /Fiyatlar alınamadı\. Yeniden dene/.test(y) && !/…/.test(y) && a0 === 0 && /Fiyat mağazadan alınamadı/.test(m) && al === 1 && /₺59\.99/.test(t.d.querySelector('#sheet [data-satin="jeton_20"]').textContent), [y.slice(0, 200), a0, m, al].join(" · "));
      hepsi = f => ["plus_aylik", "plus_yillik", "jeton_20", "jeton_40", "jeton_60"].map(urun => ({ urun, fiyat: f })); const oku = async f => { liste = hepsi(f); t.w.DIPBU_TEST.hak.jeton(); await bekle(250); return t.d.querySelector('#sheet [data-satin="jeton_20"]').textContent; };
      const f1 = await oku("₺49,99"), f2 = await oku("₺59,99");
      bak("fiyat: mağazada değişen fiyat, uygulama kapanmadan jeton ekranı yeniden açılınca görünür", /₺49,99/.test(f1) && /₺59,99/.test(f2) && !/₺49,99/.test(f2), f1 + " | " + f2);
      t.w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "oturum.imza", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() })); const uye = t.w.localStorage.getItem("ir-uye"); t.w.close();
      const t3 = await ac("/#/profil", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-uye", uye); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuSatin: { urunler: async () => ({ urunler: [] }), bekleyenler: async () => ({ islemler: [] }) } } }; w.fetch = sahteFetch(w); }); await bekle(500);
      bak("uygulama: girişliyken de profilde “Satın alımları geri yükle” var, bir kez", t3.d.querySelectorAll("#app [data-satin-geri]").length === 1 && !!t3.d.querySelector("#app [data-uye-cikis]"), t3.d.getElementById("app").textContent.slice(-300)); t3.w.close();
    } })();
    // Satın alma ekranında bekleme: fiyat gelene kadar yeri dolu, basılan düğmede halka; ikinci basış yeni satın alma açmaz, hiçbir durumda takılı kalmaz
    await (async () => { {
      let ver, al = [], bit, kir, sor = 0; const hepsi = ["plus_aylik", "plus_yillik", "jeton_20", "jeton_40", "jeton_60"].map((urun, i) => ({ urun, fiyat: ["99,99", "699,99", "49,99", "89,99", "119,99"][i] + " TL" }));
      const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuSatin: { urunler: () => { sor++; return new Promise((r, x) => { ver = l => r({ urunler: l }); kir = x; }); },
        satinAl: o => { al.push(o.urun); return new Promise((r, x) => { bit = v => v ? r(v) : x(new Error("ağ")); }); }, sahip: async () => ({ islemler: [] }), bitir: async () => {}, bekleyenler: async () => ({ islemler: [] }) } } }; w.fetch = sahteFetch(w); });
      const D = t.w.DIPBU_TEST.hak, q = x => t.d.querySelector("#sheet " + x), bos = () => t.d.querySelectorAll("#sheet .fy-b").length, donen = () => [...t.d.querySelectorAll("#sheet .aliniyor")].map(b => b.dataset.satin || "plus").join();
      const ol = async f => { for (let i = 0; i < 60 && !f(); i++) await bekle(50); return !!f(); };
      D.kaydet(HAK0({ odeme: true })); D.jeton(); await bekle(150);
      const b0 = bos(), y0 = q(".sheet").textContent; kir(new Error("yok")); await ol(() => !bos()); const b1 = bos(), yok = !!q("[data-fiyat-yeni]");
      await tikla(t, "#sheet [data-fiyat-yeni]", 100); const b2 = bos(), s2 = sor; await ol(() => ver); ver(hepsi); await ol(() => !bos());
      bak("fiyat beklerken: 5 fiyat ve 3 alt satırın yeri dolu, tutar yazmaz; alınamazsa “Yeniden dene”, gelince fiyatlar", b0 === 8 && !/\d,\d\d TL|…|–/.test(y0.split("Dipbu Plus her dönemin")[0]) && b1 === 0 && yok && b2 === 8 && s2 === 2 && !bos() && !q("[data-fiyat-yeni]") && /699,99 TL/.test(q(".sheet").textContent), [b0, b1, yok, b2, s2, bos()].join());
      await tikla(t, '#sheet [data-satin="jeton_20"]', 1); const d0 = donen(), me = q('[data-satin="jeton_20"]').getAttribute("aria-busy"); await ol(() => al.length);
      await tikla(t, '#sheet [data-satin="jeton_20"]', 50); await tikla(t, '#sheet [data-satin="jeton_60"]', 50); await tikla(t, "#sheet [data-plus-al]", 50); await tikla(t, '#sheet [data-plus-sec="plus_aylik"]', 50);
      const a1 = al.join(), d1 = donen(); bit({ iptal: true }); await ol(() => !donen()); const d2 = donen();
      bak("satın alma beklerken: basılan düğmede halka, ikinci basış yeni satın alma açmaz, vazgeçince kalkar", d0 === "jeton_20" && me === "true" && a1 === "jeton_20" && d1 === "jeton_20" && d2 === "" && !q("[aria-busy]") && !!q('[data-plus-sec="plus_yillik"].on'), [d0, me, a1, d1, d2].join(" | "));
      await tikla(t, "#sheet [data-plus-al]", 1); const p0 = donen(); await ol(() => al.length > 1); D.jeton(); await bekle(100); const p1 = donen(); bit(null); await ol(() => !donen());
      bak("satın alma beklerken: Plus düğmesinde halka, ekran yeniden açılınca sürer, hata olunca kalkar", p0 === "plus" && p1 === "plus" && !donen() && al.join() === "jeton_20,plus_yillik" && /Satın alma tamamlanamadı/.test(t.d.getElementById("toast").textContent), [p0, p1, donen(), al.join()].join(" | "));
      const f = t.w.fetch; t.w.fetch = async () => { await bekle(100); throw new Error("internet yok"); }; await tikla(t, '#sheet [data-satin="jeton_40"]', 1); const n0 = donen(); await ol(() => !donen());
      bak("satın alma beklerken: internet yoksa halka kalkar, satın alma açılmaz", n0 === "jeton_40" && !donen() && al.length === 2 && /ödeme alınmadı/.test(t.d.getElementById("toast").textContent), n0 + " | " + donen()); t.w.fetch = f;
      // Mağaza hiç yanıt vermezse: süre dolunca düğme bırakılır; ilk pencerenin geç gelen cevabı yeni satın almanın halkasını kaldırmaz
      const st = t.w.setTimeout; t.w.setTimeout = (fn, ms, ...a) => st.call(t.w, fn, ms === 60e3 ? 700 : ms, ...a);
      await tikla(t, '#sheet [data-satin="jeton_40"]', 1); await ol(() => al.length > 2); const ilk = bit, k0 = donen(); await ol(() => !donen()); const k1 = donen(); t.w.setTimeout = st;
      await tikla(t, '#sheet [data-satin="jeton_60"]', 1); await ol(() => al.length > 3); ilk({ iptal: true }); await bekle(100); const k2 = donen(); bit({ urun: "jeton_60", islem: "7" }); await ol(() => !q(".sheet") || t.d.getElementById("sheet").dataset.kapaniyor);
      bak("satın alma beklerken: mağaza yanıt vermezse halka takılı kalmaz, geç cevap yenisini bozmaz, alınca ekran kapanır", k0 === "jeton_40" && k1 === "" && k2 === "jeton_60" && al.length === 4 && /jeton eklendi/.test(t.d.getElementById("toast").textContent), [k0, k1, k2, al.join()].join(" | "));
      bak("satın alma beklerken: JS hatası yok", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
    } })();
    // Kupon kutusu iPhone ve Android uygulamasında profilde hep var; bağlantıyla gelen kupon saklıyken de durur, yazılan hediye kodu onu silmez
    await (async () => { {
      const say = {}; for (const plat of ["ios", "android"]) for (const uye of [0, 1, 2]) {
        const t = await ac("/#/profil", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); if (uye === 2) w.localStorage.setItem("ir-davet", '"AYSE"'); if (uye === 1) w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "oturum.imza", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() })); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, Plugins: {} }; w.fetch = sahteFetch(w); });
        await bekle(500); const a = t.d.getElementById("app"); say[plat + uye] = [a.querySelectorAll("[data-davet-form]").length, /kupon/i.test(a.textContent), [...a.querySelectorAll(".p-card")].filter(x => !x.textContent.trim()).length, t.hatalar.length]; t.w.close(); }
      bak("kupon kutusu: iPhone ve Android'de girişli, girişsiz ve saklı kuponla profilde var", Object.keys(say).length === 6 && Object.values(say).every(x => x[0] === 1 && x[1] && !x[2] && !x[3]), JSON.stringify(say));
    } })();
    // Android: onayı sonradan gelen ödeme bir kez yazılır; uygulama açıkken gelen bildirim üstte gösterilir, dokununca sayfası açılır
    await (async () => { {
      const D = {}, bitti = [], ser = [], din = ad => ({ addListener: (o, f) => { D[ad + o] = f; return { remove() {} }; } });
      const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
        DipbuSatin: Object.assign(din("s"), { urunler: async () => ({ urunler: [] }), bitir: async o => { bitti.push(o.belirtec); }, bekleyenler: async () => ({ islemler: [] }) }),
        LocalNotifications: Object.assign(din("l"), { schedule: async o => { ser.push(...o.notifications); } }),
        FirebaseMessaging: Object.assign(din("f"), { requestPermissions: async () => ({ receive: "granted" }), getToken: async () => ({ token: "t" }), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {} }) } }; w.fetch = sahteFetch(w); });
      const n0 = istek.filter(i => i.yol === "/hak/satin").length, x = { urun: "jeton_20", islem: "GPA.1", belirtec: "tk1" };
      D.sislem(x); D.sislem(x); await bekle(500); const ys = istek.filter(i => i.yol === "/hak/satin").slice(n0);
      bak("android: onayı sonradan gelen jeton hemen ve bir kez yazılıyor", ys.length === 1 && ys[0].g.platform === "android" && ys[0].g.belirtec === "tk1" && JSON.stringify(bitti) === '["tk1"]' && /20 jeton eklendi/.test(t.d.getElementById("toast").textContent), JSON.stringify([ys, bitti]));
      D.fnotificationReceived({ notification: { title: "Ucuzladı", body: "Gömlek", data: { yol: "#/kategoriler" } } }); await bekle(200);
      const b = ser[0] || {}; D.llocalNotificationActionPerformed({ notification: b }); await bekle(400);
      bak("android: açıkken gelen bildirim şerit olarak gösteriliyor, dokununca sayfası açılıyor", ser.length === 1 && b.title === "Ucuzladı" && b.channelId === "dipbu" && b.isExactNotification === false && /kategoriler/.test(t.w.location.href), JSON.stringify(ser) + " " + t.w.location.href);
      // Fotoğraflı bildirim: aynı bildirime eklenir; eski pakette (işlev yokken) ve fotoğrafsızken yalnız yazı, hata yok
      const fo = [], gel = async data => { ser.length = 0; D.fnotificationReceived({ notification: { title: "Fiyatı düştü", body: "Gömlek", data } }); await bekle(100); return ser[0] || {}; }, P = t.w.Capacitor.Plugins, G = "https://ktnimg2.mncdn.com/a.jpg";
      const e1 = await gel({ g: G }); P.StoreCart = Object.assign(din("m"), { bildirimGorsel: async o => { fo.push(o); return { oldu: true }; } }); const e2 = await gel({ g: G }), e3 = await gel({}); P.StoreCart.bildirimGorsel = async () => { throw new Error("yok"); }; const e4 = await gel({ g: G }); delete P.StoreCart;
      bak("android: açıkken gelen bildirime fotoğrafı eklenir, eklenemezse yazıyla kalır", [e1, e2, e3, e4].every(e => e.title === "Fiyatı düştü") && fo.length === 1 && fo[0].id === e2.id && fo[0].url === G, JSON.stringify(fo));
      bak("android satın alma ve bildirim: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · ")); t.w.close();
    } })();
    // Uygulamada satın alma: fiyat mağazadan, işlem sunucuya bildirilir, sunucu yazınca kapatılır; geri yükleme
    await (async () => { {
      const satin = [];
      const DS = { urunler: async () => ({ urunler: [{ urun: "plus_aylik", fiyat: "99,99 TL" }, { urun: "plus_yillik", fiyat: "699,99 TL" }, { urun: "jeton_20", fiyat: "49,99 TL" }, { urun: "jeton_40", fiyat: "89,99 TL" }, { urun: "jeton_60", fiyat: "119,99 TL" }] }),
        satinAl: async o => { satin.push("al:" + o.urun); return { urun: o.urun, islem: "1001", asil: "1001" }; },
        bitir: async o => { satin.push("bitir:" + o.islem); }, bekleyenler: async () => ({ islemler: [] }),
        geriYukle: async () => { satin.push("geri"); return { islemler: [{ urun: "plus_aylik", islem: "1001" }] }; } };
      const FM = { addListener: () => ({ remove() {} }), requestPermissions: async () => ({ receive: "granted" }), getToken: async () => ({ token: "t" }), subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {} };
      manken = () => ({ st: 429, j: LIMIT("manken", false) });
      const MU = [{ img: "https://img-lcwaikiki.mncdn.com/u1a.jpg", ad: "Bluz", k: "bluz", rol: "ust" }, { img: "https://img-lcwaikiki.mncdn.com/u1b.jpg", ad: "Pantolon", k: "pantolon", rol: "alt" }];
      const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { FirebaseMessaging: FM, DipbuSatin: DS } }; w.fetch = sahteFetch(w); });
      // Hak dolmuş, ödeme anahtarı kapalı: sakin limit ekranı, teklif yok
      await t.w.DIPBU_TEST.hak.manken({ cins: "kadin" }, MU); await bekle(500);
      const mi = istek.filter(i => i.yol === "/manken" && !(i.g && i.g.varsa)).slice(-1)[0];
      bak("uygulama: Mankende gör isteği cihaz kimliğiyle gidiyor", !!mi && /^[A-Za-z0-9_-]{16,64}$/.test(mi.h["x-dipbu-cihaz"] || ""), JSON.stringify((mi || {}).h || {}));
      const sh0 = t.d.getElementById("sheet");
      bak("uygulama: jeton bitince hata yerine jeton ekranı: “Jetonun bitti. Pazartesi 3 jeton yenilenecek.”; anahtar kapalı: satın alma yok", !!sh0 && !!sh0.querySelector(".jt-s .jt-bitti") && /Jetonun bitti\. Pazartesi 3 jeton yenilenecek\./.test(sh0.textContent) && !sh0.querySelector("[data-satin], .jt-plus, [data-plus-al]") && !!sh0.querySelector("[data-close-sheet]"), sh0 ? sh0.textContent.slice(0, 160) : "sayfa yok");
      bak("uygulama: ödeme anahtarı kapalıyken ödeme ekranı sayılmadı", !istek.some(i => i.g && i.g.ad === "odeme_ekrani"));
      await tikla(t, "#sheet [data-close-sheet]", 400);
      // Ödeme anahtarı açık: Dipbu Plus ve 20/40/60 jeton
      manken = () => ({ st: 429, j: LIMIT("manken", true) });
      await t.w.DIPBU_TEST.hak.manken({ cins: "kadin" }, MU); await bekle(600);
      const sh = t.d.getElementById("sheet");
      bak("uygulama: ödeme ekranı görüntülemesi sayıldı", istek.some(i => i.yol === "/hak/olay" && i.g && i.g.ad === "odeme_ekrani"));
      const sira = sh ? [".jt-bitti", ".jt-bak", ".jt-plus", ".jt-h", "[data-satin-geri]", '.jt-s a[href="#/kosullar"]'].map(q => { const e = sh.querySelector(q); return e ? [...sh.querySelectorAll("*")].indexOf(e) : -1; }) : [];
      bak("jeton ekranı: sırayla bakiye, Plus kartı, ek jeton, geri yükleme ve koşullar", sira.every(x => x >= 0) && sira.every((x, i) => !i || x > sira[i - 1]), sira.join(","));
      bak("jeton ekranı: Plus yıllık varsayılan seçili (aylık karşılığı ve kazancı mağaza fiyatından), aylık, tek düğme “Plus'a geç”", !!sh.querySelector('[data-plus-sec="plus_yillik"].on') && /aylık 58,34 TL · %41 daha ucuz/.test(sh.textContent) && !!sh.querySelector('[data-plus-sec="plus_aylik"]') && sh.querySelectorAll("[data-plus-al]").length === 1 && /Plus'a geç/.test(sh.querySelector("[data-plus-al]").textContent), sh.textContent.slice(0, 300));
      bak("jeton ekranı: Plus'ın içeriği tam (100 jeton, her kişiye avatar, alarm)", /Her ay 100 jeton, her kişin için avatar, marka ve beden fiyat alarmı/.test(sh.textContent), (sh.querySelector(".jt-plus") || {}).textContent);
      bak("jeton ekranı: 20/40/60 jeton, fiyatlar mağazadan, 60'ın altında “Plus ile 99,99 TL'ye 100 jeton”", ["jeton_20", "jeton_40", "jeton_60"].every(u => !!sh.querySelector('[data-satin="' + u + '"]')) && /119,99 TL/.test(sh.querySelector('[data-satin="jeton_60"]').textContent) && /Plus ile 99,99 TL'ye 100 jeton/.test(sh.querySelector('[data-satin="jeton_60"]').textContent) && /kendiliğinden yenilenir/.test(sh.textContent) && !!sh.querySelector('a[href="#/gizlilik"]'), sh.textContent.slice(0, 300));
      const nm0 = istek.filter(i => i.yol === "/manken" && !(i.g && i.g.varsa)).length;
      await tikla(t, '#sheet [data-plus-sec="plus_aylik"]', 200);
      bak("jeton ekranı: aylık seçilince seçim değişiyor", !!t.d.querySelector('#sheet [data-plus-sec="plus_aylik"].on') && !t.d.querySelector('#sheet [data-plus-sec="plus_yillik"].on'));
      await tikla(t, "#sheet [data-plus-al]", 1200);
      const si = istek.filter(i => i.yol === "/hak/satin").slice(-1)[0];
      bak("uygulama: satın alma sunucuya bildirildi, sunucu yazınca işlem kapatıldı, Plus açıldı", JSON.stringify(satin) === JSON.stringify(["al:plus_aylik", "bitir:1001"]) && !!si && si.g.platform === "ios" && si.g.islem === "1001" && si.g.urun === "plus_aylik" && t.w.DIPBU_TEST.hak.durum().plus === true && /Dipbu Plus açıldı/.test(t.d.getElementById("toast").textContent), JSON.stringify(satin) + " " + t.d.getElementById("toast").textContent);
      bak("satın alma bitince kaldığı yere dönüp görsel kendiliğinden isteniyor", istek.filter(i => i.yol === "/manken" && !(i.g && i.g.varsa)).length === nm0 + 1, nm0 + " → " + istek.filter(i => i.yol === "/manken" && !(i.g && i.g.varsa)).length);
      await tikla(t, "#sheet [data-close-sheet]", 300);
      // Plus üyesi: "Dipbu Plus üyesisin", kalan 64/100, yenilenme tarihi, Aboneliği yönet; altında yalnızca ek jeton
      t.w.DIPBU_TEST.hak.kaydet(HAK0({ plus: true, odeme: true, manken: { kalan: 64, sinir: 100, ek: 0, yenilenme: Date.now() + 5 * 864e5 } }));
      t.w.DIPBU_TEST.hak.jeton(); await bekle(300);
      const sp = t.d.getElementById("sheet");
      bak("jeton ekranı (Plus üyesi): tek toplam (64 jeton), kaynak satırı “100 jeton … yenilenir”, Aboneliği yönet; Plus satışı yok, ek jeton var", !!sp && /Dipbu Plus üyesisin/.test(sp.textContent) && /100 jeton \d+ \S+'(ta|da|te|de) yenilenir/.test(sp.textContent) && !/64 \/ 100/.test(sp.textContent) && /64 jeton/.test(sp.textContent) && !!sp.querySelector('a.jt-link[href*="apps.apple.com/account/subscriptions"]') && !sp.querySelector("[data-plus-al]") && !!sp.querySelector('[data-satin="jeton_20"]') && !/Plus ile/.test(sp.textContent), sp ? sp.textContent.slice(0, 260) : "");
      // Yönetimdeki indirim: yalnız mağaza aynı fiyatı veriyorsa üstü çizili; farklıysa mağazanın fiyatı tek başına
      { const son = Date.now() + 5 * 864e5, F = (f, bitis) => ({ jeton_20: { fiyat: f, eski: 99.99, bas: Date.now() - 864e5, bitis }, jeton_40: { fiyat: 89.99 }, jeton_60: { fiyat: 119.99 }, plus_aylik: { fiyat: 99.99 }, plus_yillik: { fiyat: 699.99 } });
        const j20 = async (f, bitis) => { t.w.DIPBU_TEST.hak.kaydet(HAK0({ odeme: true, fiyat: F(f, bitis) })); t.w.DIPBU_TEST.hak.jeton(); await bekle(250); return t.d.querySelector('#sheet [data-satin="jeton_20"]'); };
        const a1 = await j20(49.99, son), y1 = a1.textContent, s1 = (a1.querySelector("s") || {}).textContent, a2 = await j20(39.99, son), y2 = a2.textContent, a3 = await j20(49.99, Date.now() - 1000), y3 = a3.textContent;
        bak("fiyat: mağaza indirimli fiyatı veriyorsa eski fiyat, yüzde ve tarih; vermiyorsa ya da süre bittiyse yalnız mağazanın fiyatı", s1 === "99,99 TL" && /%50 indirim, \d+ \S+ – \d+ \S+/.test(y1) && /49,99 TL/.test(y1) && [y2, y3].every(y => /49,99 TL/.test(y) && !/99,99|39,99|indirim/.test(y.replace("49,99", ""))), [y1, y2, y3].join(" | ")); }
      await tikla(t, "#sheet [data-close-sheet]", 300);
      t.w.DIPBU_TEST.hak.kaydet(HAK0());
      await t.w.DIPBU_TEST.hak.manken({ cins: "kadin" }, MU); await bekle(600);
      await tikla(t, "#sheet [data-satin-geri]", 600);
      bak("uygulama: satın alımları geri yükle", satin.includes("geri") && istek.some(i => i.yol === "/hak/geriyukle" && i.g.islemler[0].islem === "1001") && /geri yüklendi/.test(t.d.getElementById("toast").textContent), t.d.getElementById("toast").textContent);
      { const gy = DS.geriYukle, dene = async f => { DS.geriYukle = f; t.w.DIPBU_TEST.hak.kaydet(HAK0({ odeme: true })); t.w.DIPBU_TEST.hak.jeton(); await bekle(250); await tikla(t, "#sheet [data-satin-geri]", 300); return t.d.getElementById("toast").textContent; };
        const v = await dene(async () => { throw new Error("iptal"); }), h = await dene(async () => { throw new Error("Geri yükleme yapılamadı"); }), b = await dene(async () => ({ islemler: [] })); DS.geriYukle = gy; await tikla(t, "#sheet [data-close-sheet]", 300);
        bak("geri yükleme: vazgeçilince “yapılmadı”, mağazaya ulaşılamazsa “yapılamadı”, satın alma yoksa “bulunamadı”", v === "Geri yükleme yapılmadı." && /^Geri yükleme yapılamadı\./.test(h) && b === "Geri yüklenecek satın alma bulunamadı.", [v, h, b].join(" | ")); }
      // Abonelik başka Dipbu hesabında: "Plus'a geç" mağazadan yeniden almaz, taşımayı sorar; onaylanınca taşınır
      { const D = t.w.DIPBU_TEST.hak, son = Date.now() + 20 * 864e5, y0 = () => t.d.getElementById("toast").textContent, sayfa = () => t.d.getElementById("sheet").textContent, al = () => satin.filter(x => /^al:/.test(x)).length; let l = [{ urun: "plus_aylik", islem: "1001", bitis: son }];
        const gy = () => istek.filter(i => i.yol === "/hak/geriyukle"), ac_ = async h => { D.kaydet(HAK0(Object.assign({ odeme: true }, h))); D.jeton(); await bekle(300); };
        DS.sahip = async () => ({ islemler: l }); geriBaska = true; await ac_(); await tikla(t, "#sheet [data-plus-al]", 500);
        bak("Plus başka Dipbu hesabında, girişsiz: taşıma sorulmaz, önce giriş istenir", /Giriş yapıp yeniden dene/.test(y0()) && !t.d.querySelector("#sheet [data-plus-tasi]"), y0());
        D.uye({ oturum: "oturum.imza", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() }); const n0 = al(); await ac_(); await tikla(t, "#sheet [data-plus-al]", 500); const s1 = sayfa(), g1 = gy().slice(-1)[0].g; await tikla(t, "#sheet [data-plus-tasi]", 600); const g2 = gy().slice(-1)[0].g;
        bak("Plus başka Dipbu hesabında: yeniden satın alınmaz, hangi hesapta olduğu yazar, onaylayınca taşınır", al() === n0 && /Dipbu Plus başka hesabında/.test(s1) && /b•••@ornek\.com/.test(s1) && g1.sor === true && g2.sor === false && D.durum().plus && y0() === "Dipbu Plus bu hesaba taşındı.", [s1, JSON.stringify([g1, g2]), y0()].join(" | "));
        geriBaska = false;
        // Mağaza aboneliği hâlâ verse de süresi bitmişse kişi takılmaz: satın alma penceresi açılır. Sunucuya ulaşılamazsa ödeme başlatılmaz
        const bit = []; for (const x of [1, 2, 3]) { geriBitti = x; const n = al(); await ac_(); await tikla(t, "#sheet [data-plus-al]", 900); bit.push([al() - n, D.durum().plus, y0()]); } geriBitti = 0;
        bak("Plus: telefondaki abonelik bitmişse (bu hesabın ya da başkasının) yeniden satın alınır; bağlantı yoksa ödeme başlamaz", bit[0][0] === 1 && bit[0][1] && bit[1][0] === 1 && bit[1][1] && bit[2][0] === 0 && /bağlanılamadı/.test(bit[2][2]), JSON.stringify(bit));
        // Paket: mevcut olan yazar, öteki pakete geçilir; değişiklik günü mağazadan
        const aylik = { plus: true, plusBitis: son, plusUrun: "plus_aylik", plusYer: "ios" }; await ac_(aylik); const p1 = sayfa(), d1 = [...t.d.querySelectorAll("#sheet .jt-sec")].map(x => x.textContent);
        bak("paket: aylık üyede “Mevcut paket” aylıkta, yıllığın fiyatı ve “Yıllık pakete geç” var", /^AylıkMevcut paket$/.test(d1[0]) && /^Yıllık.*699,99 TL$/.test(d1[1]) && d1.length === 2 && /Yıllık pakete geç/.test(p1) && !t.d.querySelector("#sheet [data-plus-al]"), d1.join(" | "));
        const eskiAl = DS.satinAl, n1 = al(); DS.satinAl = async o => { satin.push("al:" + o.urun); l = [{ urun: "plus_aylik", islem: "1001", bitis: son, yenilenir: true, sonraki: "plus_yillik" }]; return { urun: "plus_aylik", islem: "1001" }; }; satinDurum = HAK0(Object.assign({ odeme: true }, aylik));
        await tikla(t, "#sheet [data-plus-degis]", 600); const p2 = sayfa();
        bak("paket: yıllığa geçiş dönem sonundaysa günü yazar, düğme kalkar", al() === n1 + 1 && satin.slice(-2)[0] === "al:plus_yillik" && /yıllık pakete geçeceksin\.$/.test(y0()) && /bu pakete geçeceksin/.test(p2) && !t.d.querySelector("#sheet [data-plus-degis]"), [y0(), p2.slice(0, 200)].join(" | "));
        l = []; const n2 = al(); await ac_(Object.assign({}, aylik, { plusUrun: "plus_yillik" })); await tikla(t, "#sheet [data-plus-degis]", 500);
        bak("paket: abonelik bu telefonun mağaza hesabında değilse ikinci abonelik başlatılmaz", al() === n2 && /hesabında değil/.test(y0()), y0());
        await ac_(Object.assign({}, aylik, { plusYer: "android" })); const p3 = sayfa(); await ac_({ plus: true }); const p4 = sayfa();
        bak("paket: öteki mağazadan alınanda ve hediye Plus'ta değiştirme düğmesi yok", /Google Play'den aldın/.test(p3) && /Mevcut paket/.test(p3) && !/pakete geç/.test(p3) && /Dipbu Plus üyesisin/.test(p4) && !/Mevcut paket|pakete geç/.test(p4), p3.slice(0, 250) + " | " + p4.slice(0, 150));
        DS.satinAl = eskiAl; delete DS.sahip; satinDurum = null; D.uye(null); await tikla(t, "#sheet [data-close-sheet]", 300); }
      // Özel alarm (Plus): marka + beden seçilir, konuya abone olunur
      t.w.DIPBU_TEST.hak.kaydet(HAK0({ plus: true }));
      t.w.DIPBU_TEST.hak.alarmAc(); await bekle(200);
      const mg = t.d.querySelector('#sheet [data-alarm-sec^="s|"]');
      await tikla(t, mg, 150); await tikla(t, '#sheet [data-alarm-sec="b|g:M"]', 150); await tikla(t, "#sheet [data-alarm-kur]", 500);
      const al2 = t.w.DIPBU_TEST.hak.alarmlar(), push = JSON.parse(t.w.localStorage.getItem("ir-push") || "{}");
      bak("uygulama: özel alarm kuruldu, konusuna abone olundu", al2.length === 1 && al2[0].b === "g:M" && (push.t || []).includes(t.w.DIPBU_TEST.hak.alarmKonu(al2[0])), JSON.stringify(al2) + " " + JSON.stringify(push.t || []));
      bak("uygulama: uygulamada indirme penceresi açılmıyor", !t.d.querySelector(".uyg-s"));
      bak("uygulama: haklar JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    // Android, giriş açık: üye olmayan Mankende gör'e basınca üye ol ekranı; Google girişi tarayıcı penceresinde, belge istekle alınıp girilir
    await (async () => { {
      const acilan = [], MU2 = [{ img: "https://img-lcwaikiki.mncdn.com/u1a.jpg", ad: "Bluz", k: "bluz", rol: "ust" }, { img: "https://img-lcwaikiki.mncdn.com/u1b.jpg", ad: "Pantolon", k: "pantolon", rol: "alt" }];
      const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = sahteFetch(w);
        let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "web-istemci.apps.googleusercontent.com", apple: "app.dipbu.web" } }); } });
        w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { Browser: { open: async o => { acilan.push(o.url); }, close: async () => {}, addListener: () => {} } } }; });
      const n0 = istek.filter(i => i.yol === "/manken").length;
      await t.w.DIPBU_TEST.hak.manken({ cins: "kadin" }, MU2); await bekle(400);
      const sh = t.d.getElementById("sheet");
      bak("android (girişsiz): Mankende gör üye ol ekranını açıyor (istek gitmiyor), Apple ve Google ile giriş", !!sh && !!sh.querySelector(".uyeol-s") && !/pazartesi/i.test(sh.textContent) &&
        !!sh.querySelector('[data-uye-giris="apple"]') && !!sh.querySelector('[data-uye-giris="google"]') && istek.filter(i => i.yol === "/manken").length === n0, sh ? sh.textContent.slice(0, 160) : "ekran yok");
      await tikla(t, '#sheet [data-uye-giris="google"]', 2600);
      const u = acilan[0] ? new URL(acilan[0]) : null, st = u ? u.searchParams.get("istek") || "" : "";
      bak("android: Google girişi tarayıcı penceresinde (sayfayı sunucu açar; istek + uygulama işareti)", !!u && u.origin + u.pathname === "https://dipbu.app/api/uye/basla/google" && /^[A-Za-z0-9_-]{32}$/.test(st) && u.searchParams.get("k") === "a", acilan[0] || "açılmadı");
      const so = istek.filter(i => i.yol === "/uye/donus/sonuc"), gi = istek.filter(i => i.yol === "/uye/giris").slice(-1)[0];
      bak("android: belge istekle alındı, girişe gönderildi; üye ol ekranı kapandı, hesap açık", so.length >= 1 && !!gi && gi.g.token === "sahte-belge" && gi.g.saglayici === "google" && !t.d.querySelector("#sheet.open .uyeol-s") &&
        JSON.parse(t.w.localStorage.getItem("ir-uye") || "{}").oturum === "oturum.y", JSON.stringify({ so: so.length, gi: gi && gi.g }));
      t.w.location.hash = "#/profil"; await bekle(700);
      bak("android: girişli profilde Hesabım", /Hesabım/.test(t.d.getElementById("app").textContent) && /Ayşe Kaya/.test(t.d.getElementById("app").textContent));
      bak("android giriş JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    // iPhone, Google girişi: sistemin giriş penceresi bitince kendisi kapanır, belge ancak o zaman istenir; vazgeçme, hata ve açılamama
    await (async () => { {
      const acilan = [], tarayici = []; let bitir = null, hazir = false;
      const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); const sf = sahteFetch(w); w.fetch = async (u, o) => { const r = await sf(u, o); return hazir || !/donus\/sonuc/.test(String(u && u.url || u)) ? r : { ok: true, status: 200, json: async () => ({ bekliyor: true }) }; };
        let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "web-istemci.apps.googleusercontent.com", apple: "app.dipbu.web" } }); } });
        w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuGiris: { pencere: o => { acilan.push(o.url); return new Promise((ol, ret) => { bitir = { ol, ret }; }); } }, Browser: { open: async o => { tarayici.push(o.url); }, close: async () => {}, addListener: () => {} } } }; });
      const sonuc = () => istek.filter(i => i.yol === "/uye/donus/sonuc").length, bek = () => t.w.localStorage.getItem("ir-giris-bek"), tost = () => (t.d.getElementById("toast") || {}).textContent || "";
      t.w.location.hash = "#/profil"; await bekle(700);
      const G = '[data-uye-giris="google"]', n0 = sonuc(); await tikla(t, G, 200); await tikla(t, G, 2400);
      bak("iphone: Google sistemin giriş penceresinde bir kez açılır, pencere açıkken belge istenmez", acilan.length === 1 && /^https:\/\/dipbu\.app\/api\/uye\/basla\/google\?istek=[A-Za-z0-9_-]{32}&k=i$/.test(acilan[0]) && !tarayici.length && sonuc() === n0 && !!bek(), JSON.stringify([acilan, tarayici, sonuc() - n0]));
      bitir.ret(Object.assign(new Error("iptal"), { code: "cancel" })); await bekle(300);
      bak("iphone: vazgeçince uyarı çıkmaz, bekleyen giriş kalmaz (bir kez sorulur)", !bek() && sonuc() === n0 + 1 && !/Giriş/.test(tost()) && !tarayici.length, tost());
      await tikla(t, G, 200); bitir.ol({ hata: true }); await bekle(300);
      bak("iphone: giriş yarıda kalırsa söylenir", /tamamlanamadı/.test(tost()) && !bek() && sonuc() === n0 + 1, tost());
      await tikla(t, G, 200); bitir.ret(new Error("açılamadı")); await bekle(300);
      bak("iphone: sistem penceresi açılamazsa tarayıcı penceresi açılır", tarayici.length === 1 && /&k=a$/.test(tarayici[0]), JSON.stringify(tarayici));
      await tikla(t, G, 200); hazir = true; bitir.ol({ hata: false }); await bekle(900);
      bak("iphone: pencere kapanınca 1 sn içinde girişli, kaldığı ekranda", sonuc() > n0 + 1 && JSON.parse(t.w.localStorage.getItem("ir-uye") || "{}").oturum === "oturum.y" && /profil/.test(t.w.location.href) && /Ayşe Kaya/.test(t.d.getElementById("app").textContent), t.w.location.href);
      bak("iphone giriş JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    // Android uygulaması (giriş ve satın alma yok): profilde kalan haklar ve kod alanı; mağaza inceleme kodu girişsiz Plus açar
    await (async () => { {
      const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} }; w.fetch = sahteFetch(w); });
      t.w.location.hash = "#/profil"; await bekle(900);
      const app = () => t.d.getElementById("app").textContent, tost = () => (t.d.getElementById("toast") || {}).textContent || "";
      const f = t.d.querySelector("[data-davet-form]");
      bak("android: profilde kalan haklar ve “Dipbu kuponun var mı?” alanı; giriş düğmesi yok", !!f && /Dipbu kuponun var mı\?/.test(app()) && !/Davet|20 Mankende/.test(app()) && /Jetonlarım: 2/.test(app()) && !/Kalan hak/.test(app()) && !t.d.querySelector("[data-uye-giris]"), app().slice(0, 220));
      if (f) { f.querySelector("input").value = " inceleme-test "; f.dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(700); }
      const di = istek.filter(i => i.yol === "/hak/davet").slice(-1)[0];
      bak("android: inceleme kodu cihaz kimliğiyle gidiyor, Dipbu Plus açılıyor ve profilde görünüyor", !!di && di.g.kod === "INCELEME-TEST" && /^[A-Za-z0-9_-]{16,64}$/.test(di.h["x-dipbu-cihaz"] || "") && !di.h.authorization &&
        /Dipbu Plus açıldı: 30 gün/.test(tost()) && /Jetonlarım: 100 Plus/.test(app()), tost() + " | " + app().slice(0, 200));
      const f2 = t.d.querySelector("[data-davet-form]");
      if (f2) { f2.querySelector("input").value = "AYSE"; f2.dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(600); }
      bak("android (girişsiz uygulama): kupon üye olmadan kullanılamıyor, saklanmıyor", /Kupon için üye olmalısın/.test(tost()) && !t.w.localStorage.getItem("ir-davet"), tost());
      t.w.location.hash = "#/gizlilik"; await bekle(500);
      bak("android: gizlilikte hesap gerekmez (uygulamada), fiyat bildirimi metni yok, hesap silme bağlantısı var", /Uygulamada hesap ya da giriş yoktur/.test(app()) && !/Sitede hesap/.test(app()) && !/Firebase/.test(app()) && !!t.d.querySelector('#app a[href="https://dipbu.app/hesap-silme.html"]'), app().slice(0, 160));
      bak("android: profil ve kod JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    // Girişin olduğu sitede girişsiz: davet kodu sunucuya sorulur, giriş gerekince saklanır (girişte uygulanır); inceleme kodu hemen Plus açar
    await (async () => { {
      const t = await ac("/profil", w => {
        w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.fetch = sahteFetch(w);
        let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "", apple: "app.dipbu.web" } }); } });
      });
      await bekle(500);
      const tost = () => (t.d.getElementById("toast") || {}).textContent || "", gonder = async v => { const f = t.d.querySelector("[data-davet-form]"); if (!f) return false; f.querySelector("input").value = v; f.dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(600); return true; };
      const v1 = await gonder("ayse");
      const sh1 = t.d.getElementById("sheet");
      bak("site (girişsiz): kupon alanı görünüyor; kullanınca saklanıyor ve üye ol ekranı açılıyor", v1 && /"AYSE"/.test(t.w.localStorage.getItem("ir-davet") || "") && !!sh1 && !!sh1.querySelector(".uyeol-s"), tost() + " " + (sh1 ? sh1.textContent.slice(0, 80) : ""));
      const kn = t.d.getElementById("app").textContent;
      bak("site (girişsiz): profilde kupon notu, 20 hak vaadi yok", /Kuponun: AYSE/.test(kn) && !/20 Mankende|Davet kodu/.test(kn), kn.slice(0, 300));
      await tikla(t, "#sheet [data-close-sheet]", 400);
      { const v = await gonder("HEDIYE-ABCD"), k1 = t.w.localStorage.getItem("ir-davet"), k2 = t.w.localStorage.getItem("ir-davet2"), n = istek.length; await t.w.DIPBU_TEST.uye.giris("apple", "belge"); await bekle(600);
        const son = istek.slice(n), g = son.find(i => i.yol === "/uye/giris"), d = son.filter(i => i.yol === "/hak/davet").map(i => i.g.kod);
        bak("kupon: saklı kupon varken hediye kodu da yazılır; girişte ikisi de birer kez gider", v && k1 === '"AYSE"' && k2 === '"HEDIYE-ABCD"' && !!g && g.g.davet === "AYSE" && d.join() === "HEDIYE-ABCD" && !t.w.localStorage.getItem("ir-davet") && !t.w.localStorage.getItem("ir-davet2") && !!t.d.querySelector("#app [data-davet-form]"), JSON.stringify([v, k1, k2, g && g.g, d]));
        t.w.localStorage.removeItem("ir-uye"); t.w.close(); }
    } })();
    await (async () => { {
      const t = await ac("/profil", w => {
        w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.fetch = sahteFetch(w);
        let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "", apple: "app.dipbu.web" } }); } });
      });
      await bekle(500);
      const tost = () => (t.d.getElementById("toast") || {}).textContent || "", gonder = async v => { const f = t.d.querySelector("[data-davet-form]"); if (!f) return false; f.querySelector("input").value = v; f.dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(600); return true; };
      t.w.localStorage.removeItem("ir-davet"); t.w.history.pushState(null, "", "/"); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(300); t.w.history.pushState(null, "", "/profil"); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(500);
      const v2 = await gonder("INCELEME-TEST");
      bak("site (girişsiz): inceleme kodu hemen Dipbu Plus açıyor, saklanmıyor", v2 && /Dipbu Plus açıldı: 30 gün/.test(tost()) && !t.w.localStorage.getItem("ir-davet"), tost());
      bak("site (girişsiz) kod JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
    // Statik gizlilik ve hesap silme sayfaları
    {
      const gz = fs.readFileSync(path.join(ROOT, "gizlilik.html"), "utf8"), hs = fs.existsSync(path.join(ROOT, "hesap-silme.html")) ? fs.readFileSync(path.join(ROOT, "hesap-silme.html"), "utf8") : "";
      bak("gizlilik.html: çelişkili cümleler yok, giriş verileri ve yeri yazıyor, hesap silme sayfasına bağlı", !/Kişisel veri toplamadığımız|hesap açtırmaz|uygulamada Apple ile giriş isteğe bağlıdır|Dipbu’da hesap, kullanıcı listesi|tüm tercihlerimi sil/.test(gz) &&
        /Giriş yaparsan \(isteğe bağlı üyelik\)/.test(gz) && /Nerede tutulur:<\/strong> sunucumuzda/.test(gz) && /href="hesap-silme\.html"/.test(gz) && /reklam kimliği/i.test(gz));
      bak("hesap-silme.html: adımlar, e-postayla istek, silinen/kalan veri ve süreler", /Hesabımı sil/.test(hs) && /mailto:info@dipbu\.app/.test(hs) && /<h2>Silinenler<\/h2>/.test(hs) && /<h2>Kalanlar ve saklama süreleri<\/h2>/.test(hs) && /400 günden eskiler silinir/.test(hs) && /Dipbu/.test(hs));
      // Sayfalardaki adımlar uygulamadaki düğmelerle aynı adı taşır; "hesap yok" denmez (üyelik var)
      const ds = fs.readFileSync(path.join(ROOT, "destek.html"), "utf8"), kod = fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8"), adlar = ["Bu cihazdaki tüm bilgilerimi sil", "Hesabımı sil", "Hesabımı kalıcı olarak sil"];
      bak("destek ve hesap silme sayfaları: silme adımları uygulamadaki düğme adlarıyla aynı, “hesap yok” yazmıyor", !/Hesap yok|tercihlerimi sil/.test(ds) && adlar.every(a => ds.includes(a) && hs.includes(a) && kod.includes(a)));
    }
    // Siteye gelince uygulamayı indir penceresi: günde bir kez, çerez sorusu yanıtlandıktan sonra; mağaza adresi varsa karekod
    await (async () => { {
      const t = await ac("/", w => { w.DIPBU_TEST = {}; w.DIPBU_TEST_UYG = 1; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.fetch = sahteFetch(w); });
      await bekle(1600);
      const sh = t.d.getElementById("sheet");
      bak("site: açılışta uygulamayı indir penceresi (adres yokken çok yakında)", !!sh && !!sh.querySelector(".uyg-s") && /Dipbu uygulamasını indir/.test(sh.textContent) && /çok yakında/.test(sh.textContent) && +t.w.localStorage.getItem("ir-uyg") > 0, sh ? sh.textContent.slice(0, 120) : "pencere yok");
      bak("site: kendiliğinden açılan pencerede odak pencerenin kendisinde (düğmede odak halkası yok)", !!sh && t.d.activeElement === sh.querySelector(".sheet"), t.d.activeElement ? t.d.activeElement.outerHTML.slice(0, 60) : "");
      const ls = {}; for (let i = 0; i < t.w.localStorage.length; i++) { const k = t.w.localStorage.key(i); ls[k] = t.w.localStorage.getItem(k); }
      t.w.close();
      const t2 = await ac("/", w => { w.DIPBU_TEST = {}; w.DIPBU_TEST_UYG = 1; w.localStorage.clear(); Object.keys(ls).forEach(k => w.localStorage.setItem(k, ls[k])); w.fetch = sahteFetch(w); });
      await bekle(1600);
      bak("site: pencere aynı gün yeniden açılmıyor", !t2.d.querySelector(".uyg-s"));
      t2.w.close();
      const t3 = await ac("/", w => { w.DIPBU_TEST = {}; w.DIPBU_TEST_UYG = 1; w.localStorage.clear(); w.fetch = sahteFetch(w); w.DIPBU_UYGULAMA = { ios: "https://apps.apple.com/tr/app/dipbu/id1", android: "https://play.google.com/store/apps/details?id=app.dipbu" }; });
      await bekle(1600);
      bak("site: çerez sorusu bekliyorken pencere açılmıyor", !!t3.d.getElementById("consent") && !t3.d.querySelector(".uyg-s"));
      await tikla(t3, '[data-consent="no"]', 1000);
      const sh3 = t3.d.getElementById("sheet");
      bak("site: çerez sorusu yanıtlanınca pencere; bilgisayarda karekod ve mağaza bağlantıları", !!sh3 && !!sh3.querySelector('.uyg-qr img[src="/assets/indir-qr.svg"]') && !!sh3.querySelector('a[data-uyg-indir="ios"][href^="https://apps.apple.com"]') && !!sh3.querySelector('a[data-uyg-indir="android"]'), sh3 ? sh3.textContent.slice(0, 160) : "pencere yok");
      bak("site: uygulama penceresi JS hatası yok", t3.hatalar.length === 0, t3.hatalar.join(" · "));
      t3.w.close();
    } })();
    // Telefonda sitede (iPhone Safari) giriş aynı sekmede: Apple sayfasına gidilir, dönüşte giriş tamamlanır ve kaldığı sayfaya dönülür
    await (async () => { {
      const IPH = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
      const hazir = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.fetch = sahteFetch(w); Object.defineProperty(w.navigator, "userAgent", { configurable: true, get: () => IPH });
        let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "web-istemci.apps.googleusercontent.com", apple: "app.dipbu.web" } }); } }); };
      const t = await ac("/ai", w => { hazir(w); w.open = () => { throw new Error("telefonda açılır pencere kullanılmamalı"); }; });
      await bekle(400);
      t.w.DIPBU_TEST.uyeGir("apple"); await bekle(300);
      const ist = t.w.sessionStorage.getItem("ir-giris") || "", yol = t.w.sessionStorage.getItem("ir-giris-yol") || "";
      bak("telefon sitesi: Apple girişi aynı sekmede (açılır pencere yok), istek ve dönüş sayfası saklandı", /^[A-Za-z0-9_-]{32}$/.test(ist) && yol === "#/ai" && t.hatalar.length === 0, ist + " · " + yol + " · " + t.hatalar.join(" · "));
      t.w.close();
      const t2 = await ac("/profil?giris=" + ist, w => { hazir(w); w.sessionStorage.setItem("ir-giris", ist); w.sessionStorage.setItem("ir-giris-yol", "#/ai"); });
      await bekle(1500);
      const gi = istek.filter(i => i.yol === "/uye/giris").slice(-1)[0];
      bak("telefon sitesi: dönüşte giriş tamamlandı ve kaldığı sayfaya (Dipbu AI) dönüldü", !!gi && JSON.parse(t2.w.localStorage.getItem("ir-uye") || "{}").oturum === "oturum.y" && /\/ai$/.test(t2.w.location.pathname), t2.w.location.pathname + " " + (gi ? "giriş var" : "giriş yok"));
      t2.w.close();
    } })();
    // Profil: girişliyken davet kodu (yeni hesapta) ve kalan haklar
    await (async () => { {
      const t = await ac("/profil", w => {
        w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = sahteFetch(w);
        let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "", apple: "app.dipbu.web" } }); } });
        w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "oturum.imza", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() }));
      });
      await bekle(600);
      const jsat = t.d.querySelector("#app .jt-satir[data-jeton]");
      bak("profil: en üstte tek satır “Jetonlarım: 2”, ayrı jeton bölümü yok; kupon Hesabım altında", !!jsat && /Jetonlarım: 2/.test(jsat.textContent) && !t.d.querySelector("#app [data-satin-geri]") && !!t.d.querySelector("#app .pr-kupon details.jt-kupon [data-davet-form]"), t.d.getElementById("app").textContent.slice(0, 200));
      await tikla(t, jsat, 300);
      bak("profil: “Jetonlarım”a dokununca jeton ekranı açılıyor, içinde kupon yok", !!t.d.querySelector("#sheet .jt-s") && !t.d.querySelector("#sheet [data-davet-form]"));
      await tikla(t, "#sheet [data-close-sheet]", 300);
      const f = t.d.querySelector("#app .pr-kupon [data-davet-form]");
      if (f) { f.querySelector("input").value = "ayse"; f.dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(500); }
      const di = istek.filter(i => i.yol === "/hak/davet").slice(-1)[0];
      bak("profil: kupon gönderildi (büyük harfle, oturumla), 20 jeton hediye", !!di && di.g.kod === "AYSE" && /^Bearer oturum\.imza$/.test(di.h.authorization || "") && /Kupon eklendi: 20 jeton hediye/.test(t.d.getElementById("toast").textContent), (di ? JSON.stringify(di.g) : "istek yok") + " " + t.d.getElementById("toast").textContent);
      await bekle(300);
      const sk = t.d.querySelector("#app .pr-kupon") || t.d.createElement("div");
      bak("profil: kupon girildikten sonra alan duruyor (hediye kodu için), girilen kupon yazıyor", !!sk.querySelector("[data-davet-form]") && /Kuponun: AYSE/.test(sk.textContent), sk.textContent.slice(0, 240));
      bak("profil: haklar JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
      t.w.close();
    } })();
  } });
  // Kişilerim: her satırda kişinin kendi avatarının yüzü; avatar yoksa ya da görsel inmezse baş harf. Hesap dairesi hep baş harf
  bolum(8, async () => { {
    const A = "a".repeat(32), B = "b".repeat(32), av = (t, c) => ({ t, at: 1, cins: c });
    const t = await ac("/profil", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => "" });
      w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "oturum.imza", ad: "Ali Can", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() }));
      w.localStorage.setItem("ir-kisiler", JSON.stringify([{ id: "k1", ad: "Ben", k: "erkek", av: av(A, "erkek") }, { id: "k2", ad: "Eşim", k: "kadin", av: av(B, "kadin") }, { id: "k3", ad: "ilker", k: "erkek" }, { id: "k4", ad: "Kızım", k: "cocuk" }])); });
    const y = id => t.d.querySelector('#app a.p-row[href$="kisi/' + id + '"] .kisi-yuz'), src = id => { const im = y(id) && y(id).querySelector("img"); return im ? im.getAttribute("src") : ""; };
    bak("Kişilerim: her kişide kendi avatarı", src("k1").endsWith("/avatar/" + A + ".jpg") && src("k2").endsWith("/avatar/" + B + ".jpg"), src("k1") + " " + src("k2"));
    bak("Kişilerim: avatarı olmayanda baş harf (Türkçe büyük harfle), yeni kişide artı", !src("k3") && y("k3").textContent === "İ" && !src("k4") && y("k4").textContent === "K" && !!y("yeni").querySelector("svg"));
    bak("Kişilerim: kişi varken ekleme satırı durur, altında açıklama yok", /Yeni kişi ekle/.test(y("yeni").parentNode.textContent), y("yeni").parentNode.textContent);
    y("k1").querySelector("img").dispatchEvent(new t.w.Event("error"));
    bak("Kişilerim: avatar görseli inmezse baş harf kalır", !src("k1") && y("k1").textContent === "B");
    bak("Kişilerim: hesap dairesi baş harf, JS hatası yok", t.d.querySelector("#app .pr-bas").textContent === "A" && !t.d.querySelector("#app .pr-bas img") && !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
    const b = await ac("/profil", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); }), bs = (b.d.querySelector('#app a.p-row[href$="kisi/yeni"]') || {}).textContent;
    bak("Kişilerim: liste boşken “Kendini ekle”", /Kendini ekle.*Beden, ölçü ve avatar/.test(bs), bs); b.w.close();
  } });
  // 5i) 19 Aralık: mağazadan kombin, mağaza tercihi, beden profili, günün kombini kartı, kupon bölümü yok, tek kaynaktan mağaza sayısı, eski veri
  bolum(79, async () => { {
    const yazi = d => ((d.getElementById("app") || {}).textContent || "").replace(/\s+/g, " ");
    const tk = async (t, sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 300); await t.durul(); return true; };
    // Mağaza sayfası: "Bu mağazadan kombin oluştur" → kombinin giysileri o mağazadan
    const t = await ac("/marka/gap", w => { w.DIPBU_TEST = {}; w.localStorage.setItem("ir-ai-tercih", JSON.stringify({ mag: "", beden: { kadin: { t: [] }, erkek: { t: [] } } })); });
    await bekle(800); await t.durul();
    const mk = t.d.querySelector("[data-magkombin]");
    bak("mağaza: kombin çıkabilecek mağazada “Bu mağazadan kombin oluştur”", !!mk && mk.getAttribute("data-magkombin") === "gap", mk ? mk.textContent : "düğme yok");
    await tk(t, "[data-magkombin]", 600);
    if (t.d.querySelector('[data-kurkim="kadin"]')) await tk(t, '[data-kurkim="kadin"]', 600);
    await bekle(1500); await t.durul();
    const pano = t.w.DIPBU_TEST.ai.pano(), kb = t.w.DIPBU_TEST.ai.durum().kb;
    const secS = [...t.d.querySelectorAll(".pano .ks .pcard")].map(c => (c.textContent || "").replace(/\s+/g, " "));
    const giysi = [...t.d.querySelectorAll(".pano .ks")].filter((k, i) => kb && kb.slotlar[i] && /^(ust|alt|tek|takim|ceket|dis)$/.test(t.w.DIPBU_TEST.ai.rol(kb.slotlar[i].pc)));
    bak("mağazadan kombin: AI'da kombin kuruldu, mağaza GAP", !!kb && kb.magS === "gap" && pano.length >= 2, kb ? kb.magS + " · " + pano.length : "kombin yok");
    bak("mağazadan kombin: giysiler GAP'ten", giysi.length >= 2 && kb.slotlar.filter(sl => /^(ust|alt|tek|takim|ceket|dis)$/.test(t.w.DIPBU_TEST.ai.rol(sl.pc))).every(sl => sl.s === "gap"), kb ? kb.slotlar.map(sl => sl.s).join(",") : "");
    bak("mağazadan kombin: panoda beden, mağaza modu ve seçili mağaza (GAP)", !!t.d.querySelector(".pano [data-kbbeden]") && !!t.d.querySelector('.pano [data-kbmags="gap"].on') && !!t.d.querySelector('.pano [data-kbmag=""]') && !!t.d.querySelector(".pano [data-kbmag].on:not([data-kbmag=''])"));
    // Karışık → Giysiler tek mağaza: tercih saklanır, giysiler aynı mağazadan
    await tk(t, '.pano [data-kbmag=""]', 900);
    bak("mağaza tercihi: karışığa dönünce mağaza sınırı kalktı", !t.w.DIPBU_TEST.ai.durum().kb.magS && !t.w.DIPBU_TEST.ai.durum().kb.mag);
    await tk(t, '.pano [data-kbmag="altust"]', 1200);
    const kb2 = t.w.DIPBU_TEST.ai.durum().kb, gm = new Set(kb2.slotlar.filter(sl => sl.s && /^(ust|alt|tek|takim|ceket|dis)$/.test(t.w.DIPBU_TEST.ai.rol(sl.pc))).map(sl => sl.s));
    bak("mağaza tercihi: “Giysiler tek mağaza” seçilince giysiler tek mağazadan, tercih cihazda", gm.size === 1 && JSON.parse(t.w.localStorage.getItem("ir-ai-tercih")).mag === "altust", [...gm].join(",") + " " + t.w.localStorage.getItem("ir-ai-tercih"));
    // Beden: panodan değiştir → hızlı beden → kombin bu bedenden yeniden seçilir
    await tk(t, ".pano [data-kbbeden]", 400);
    bak("beden: panodan beden seçenekleri alttan açılır (hızlı beden ve karışık)", !!t.d.querySelector('#sheet [data-kbsec="beden|g:S"]') && !!t.d.querySelector('#sheet [data-kbsec="beden|karisik"]'));
    await tk(t, '#sheet [data-kbsec="beden|g:S"]', 1500); await bekle(1200); await t.durul();
    const kb3 = t.w.DIPBU_TEST.ai.durum().kb;
    { const pn = t.w.DIPBU_TEST.ai.pano(); bak("beden (21 Aralık): S seçiliyken hiçbir parçanın adaylarında bedeni bilinmeyen ürün yok (Ayakkabı Dünyası, Fitmoda gibi)", pn.length > 0 && pn.every(p => p.bilinmez === 0), pn.map(p => p.pc.kategori + ":" + p.bilinmez).join(",")); }
    bak("beden: kombin S bedende yerinde yeniden seçildi, panoda yazıyor", kb3.beden.join() === "g:S" && /Beden S/.test((t.d.querySelector(".pano [data-kbbeden]") || {}).textContent || ""), (kb3.beden || []).join() + " · " + ((t.d.querySelector(".pano [data-kbbeden]") || {}).textContent || ""));
    bak("AI: yeni sohbet düğmesi yazılı, yalnızca üst çubukta (sade sayfa)", /Yeni sohbet/.test((t.d.querySelector(".ai-bar [data-aiyeni]") || {}).textContent || "") && !t.d.querySelector(".ai-yeni-alt [data-aiyeni]"));
    bak("mağazadan kombin: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
    // 30 Aralık: "Bu mağazadan" denince başka mağazaya geçilmez. Hatemoğlu'nda kız çocuk ürünü yok: neden yazar, erkek tek dokunuşla; kayıtlı kişi değişmez
    { const m = await ac("/marka/hatemoglu", w => { w.DIPBU_TEST = {}; w.localStorage.setItem("ir-ai-tercih", JSON.stringify({ mag: "", kim: "cocuk-kiz", sec: 1, beden: {} })); });
      const D = () => m.w.DIPBU_TEST.ai.durum(), kim = () => JSON.parse(m.w.localStorage.getItem("ir-ai-tercih")).kim;
      await bekle(800); await m.durul(); await tk(m, "[data-magkombin]", 600); await bekle(1500); await m.durul();
      const y = yazi(m.d), c = [...m.d.querySelectorAll("#app [data-magkim]")];
      bak("yalnız mağazadan: kişiye uygun ürün yoksa neden yazar, ürün gösterilmez", /Hatemoğlu mağazasında kız çocuk (giyim ürünü yok|için uygun kombin yok)\./.test(y) && !m.d.querySelector(".pano .ks .pcard"), y.slice(-250));
      bak("yalnız mağazadan: kurulabilen kişi tek dokunuşla (Erkek)", c.some(b => b.dataset.magkim === "erkek" && b.textContent === "Erkek kombini oluştur"), c.map(b => b.textContent).join(","));
      await tk(m, '#app [data-magkim="erkek"]', 1500); await bekle(1200); await m.durul();
      const kb = D().kb, L = kb ? kb.slotlar.filter(sl => sl.s) : [];
      bak("yalnız mağazadan: dokununca erkek kombini, bütün parçalar Hatemoğlu'ndan", !!kb && kb.cins === "erkek" && L.length >= 2 && L.every(sl => sl.s === "hatemoglu"), kb ? kb.cins + " " + kb.slotlar.map(sl => sl.s).join(",") : "kombin yok");
      bak("yalnız mağazadan: kayıtlı kişi tercihi değişmedi, JS hatası yok", kim() === "cocuk-kiz" && !m.hatalar.length, kim() + " " + m.hatalar.join(" · ")); m.w.close(); }
    // Mağazada ayakkabı yoksa sessizce eklenmez; kişi isterse başka mağazadan gelir (Koton ayakkabı satmıyor)
    { const m = await ac("/marka/koton", w => { w.DIPBU_TEST = {}; w.localStorage.setItem("ir-ai-tercih", JSON.stringify({ mag: "", kim: "kadin", sec: 1, beden: {} })); });
      await bekle(800); await m.durul(); await tk(m, "[data-magkombin]", 600); await bekle(1500); await m.durul();
      const L = () => m.w.DIPBU_TEST.ai.durum().kb.slotlar.filter(sl => sl.s), ayak = () => L().filter(sl => m.w.DIPBU_TEST.ai.rol(sl.pc) === "ayak");
      bak("yalnız mağazadan: bütün parçalar Koton'dan, olmayan ayakkabı eklenmez", L().length >= 1 && L().every(sl => sl.s === "koton") && (ayak().length > 0 || /Koton mağazasında uygun ayakkabı yok\./.test(yazi(m.d))), L().map(sl => sl.pc.kategori + ":" + sl.s).join(","));
      if (!ayak().length) { const once = L().map(sl => sl.u); await tk(m, ".pano [data-magdis]", 1500); await bekle(1200); await m.durul();
        // Görünen ürün aday listesinin dışında kalsa da değişmez (8 denemenin 1'inde jean değişiyordu): seçili ürün parçaya sabitlenir
        bak("yalnız mağazadan: ayakkabı eklenince öteki parçalar aynı kalır", once.length > 0 && once.every(u => L().some(sl => sl.u === u && sl.uX)), L().map(sl => sl.pc.kategori + ":" + !!sl.uX).join(","));
        bak("yalnız mağazadan: yazıda yalnız ayakkabı varsa yalnız ayakkabı eklenir", L().length === once.length + 1, once.length + " → " + L().map(sl => sl.pc.kategori).join(","));
        bak("yalnız mağazadan: “Başka mağazadan ekle” deyince ayakkabı gelir, giysiler Koton'da kalır", ayak().length === 1 && L().filter(sl => /^(ust|alt|tek|takim)$/.test(m.w.DIPBU_TEST.ai.rol(sl.pc))).every(sl => sl.s === "koton"), L().map(sl => sl.pc.kategori + ":" + sl.s).join(",")); }
      bak("yalnız mağazadan (ayakkabı): JS hatası yok", !m.hatalar.length, m.hatalar.join(" · ")); m.w.close(); }
    // Çıkarma düğmesi parçayı cevap cümlesiyle aynı adlandırır (cümlede "siyah jean", düğmede "Mavi jean" yazıyordu: düğme ürün seçilmeden, istenen renkle yazılıyordu)
    { const m = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.setItem("ir-ai-tercih", JSON.stringify({ mag: "", kim: "erkek", sec: 1, beden: {} })); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) }); }), kotu = []; let n = 0;
      const tr = x => x.toLocaleLowerCase("tr-TR"), oku = ad => { [...m.d.querySelectorAll(".pano .ks")].forEach(k => { const b = k.querySelector(".ks-cik .sr"), u = k.querySelector(".ks-ust b"), x = b && tr(b.textContent.replace(/ parçasını çıkar$/, "")); if (!x) return; n++; if (u && tr(u.textContent) !== x) kotu.push(ad + ": " + u.textContent + " / " + x); }); };
      for (const q of ["Koton'dan günlük kombin", "erkek ofis kombini", "kadın için renkli kombin"]) { const y = m.d.querySelector("[data-aiyeni]"); if (y) await tk(m, y, 200); const a = m.d.getElementById("aiq"); a.value = q; a.closest("form").dispatchEvent(new m.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(1200); await m.durul(); oku(q); 
        // Ürün istenen renkte değilse ilk çizimde de ürünün kendi rengi yazar ("mor jean" istenmiş, siyah jean gelmiş)
        { const k = m.w.DIPBU_TEST.ai.durum().kb; k.slotlar.forEach(s => { if (s._x) { s.uX = s._x; s.sec = 0; s._x = undefined; s.pc = Object.assign({}, s.pc, { renk: "mor", arama: "mor " + s.pc.arama.split(" ").pop() }); } }); m.w.DIPBU_TEST.bil.ciz(); oku(q + " istenen renkte değil"); }
        for (let i = 0; i < 6; i++) { m.d.querySelector("[data-kskaristir]").dispatchEvent(new m.w.MouseEvent("click", { bubbles: true, cancelable: true })); oku(q + " Karıştır (ilk çizim)"); await bekle(400); oku(q + " Karıştır"); } }
      bak("kombin: çıkarma düğmesindeki ad (renk, tür) parçanın başlığıyla aynı", n >= 12 && !kotu.length, n + " · " + kotu.slice(0, 5).join(" | ")); m.w.close(); }
    // Giyim satmayan mağazada düğme yok
    { const m = await ac("/marka/hotic", w => { w.DIPBU_TEST = {}; }); await bekle(800); await m.durul();
      bak("giyim olmayan mağazada (Hotiç) kombin düğmesi yok", !!m.d.querySelector(".store-head") && !m.d.querySelector("[data-magkombin]")); m.w.close(); }
    // Kayıtlı beden profili "Kimin için"de seçenek; seçilince bedenleri kombine gelir
    const t2 = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.setItem("ir-kisiler", JSON.stringify([{ id: "p1", ad: "Ayşe", k: "kadin", g: ["g:M"], a: ["a:38"] }])); });
    await tk(t2, '[data-aigonder="Sade bir mezuniyet kombini"]', 300);
    await t2.durul(); const pb = t2.d.querySelector('.pano [data-kurkim="kisi-p1"]');
    bak("beden profili: tek kayıtlı kişi varsa sorulmadan onun için kurulur, Düzenle'de seçili", !!pb && /Ayşe/.test(pb.textContent) && pb.classList.contains("on"), yazi(t2.d).slice(-160));
    bak("beden profili: profil seçilince kadın ve bedenleri (M, 38) alındı", t2.w.DIPBU_TEST.ai.durum().bil.cins === "kadin" && t2.w.DIPBU_TEST.ai.durum().bil.beden.join() === "g:M,a:38", JSON.stringify(t2.w.DIPBU_TEST.ai.durum().bil));
    await bekle(1200); await t2.durul();
    { const pn = t2.w.DIPBU_TEST.ai.pano(); bak("beden profili (21 Aralık): profilden gelen M ve 38 ile kombinde bedeni bilinmeyen ürün aday değil", pn.length > 0 && pn.every(p => p.bilinmez === 0), pn.map(p => p.pc.kategori + ":" + p.bilinmez + ":" + p.n).join(",")); }
    t2.w.close();
    // Günün kombini kartının tamamı bağlantı (görsele dokununca da açılır); kupon bölümü yok; mağaza sayısı tek kaynaktan
    const t3 = await ac("/");
    await bekle(800); await t3.durul();
    const kart = t3.d.querySelector('a.gk-kart[data-gkac]');
    bak("günün kombini: kartın tamamı bağlantı", !!kart && !!kart.querySelector(".kk-bilgi h3") && !kart.querySelector("a"), kart ? kart.outerHTML.slice(0, 80) : "kart yok");
    if (kart) await tk(t3, kart.querySelector("h3"), 700);
    bak("günün kombini: başlığa dokununca kombin sayfası açılıyor", /gunun-kombini\//.test(t3.w.location.pathname), t3.w.location.pathname);
    t3.w.history.pushState(null, "", "/kuponlar"); t3.w.dispatchEvent(new t3.w.PopStateEvent("popstate")); await bekle(600);
    bak("mağaza kampanyaları ve kuponları bölümü yok: /kuponlar mağazalara gidiyor, kupon kodu yok", !!t3.d.querySelector(".mc-ozet") && !t3.d.querySelector(".copy-btn, .cp-code, .cccode, #camp-list"), yazi(t3.d).slice(0, 160));
    t3.w.history.pushState(null, "", "/kampanyalar"); t3.w.dispatchEvent(new t3.w.PopStateEvent("popstate")); await bekle(600);
    bak("mağaza kampanyaları ve kuponları bölümü yok: /kampanyalar mağazalara gidiyor", !!t3.d.querySelector(".mc-ozet") && !t3.d.querySelector("#camp-list"));
    t3.w.history.pushState(null, "", "/profil"); t3.w.dispatchEvent(new t3.w.PopStateEvent("popstate")); await bekle(600);
    bak("profil: “Mağaza kampanyaları” satırı yok, influencer kuponu alanı duruyor", !t3.d.querySelector('#app a[href$="/kampanyalar"]') && /Dipbu kuponun var mı\?/.test(yazi(t3.d)), yazi(t3.d).slice(0, 200));
    t3.w.history.pushState(null, "", "/magazalar"); t3.w.dispatchEvent(new t3.w.PopStateEvent("popstate")); await bekle(600);
    const nMag = (t3.w.MAGAZALAR || []).length;
    bak("mağaza sayısı tek kaynaktan (MAGAZALAR)", nMag > 0 && new RegExp("^" + nMag + " mağaza").test(((t3.d.querySelector(".mc-ozet") || {}).textContent || "").trim()), nMag + " · " + ((t3.d.querySelector(".mc-ozet") || {}).textContent || ""));
    t3.w.history.pushState(null, "", "/markalar"); t3.w.dispatchEvent(new t3.w.PopStateEvent("popstate")); await bekle(1500); await t3.durul();
    const nk = [...t3.d.querySelectorAll("#brand-list a.store")].find(a => /\/indirim\/nike$/.test(a.getAttribute("href") || ""));
    bak("markalar: bilinen markada logo (Nike → nike.com simgesi)", !!nk && /favicons\?domain=nike\.com/.test((nk.querySelector("img.br-logo") || {}).src || ""), nk ? nk.innerHTML.slice(0, 160) : "Nike yok");
    bak("19 Aralık değişiklikleri: JS hatası yok", t3.hatalar.length === 0, t3.hatalar.join(" · "));
    t3.w.close();
    // Süzgeç çipindeki sayı seçiliyken ve değilken aynı (Son 24 saat seçiliyken Dipbu onaylı'ya geçince de)
    const t5 = await ac("/");
    await bekle(800); await t5.durul();
    const cip = ad => [...t5.d.querySelectorAll(".lbar .lb.tg")].find(a => a.textContent.includes(ad));
    const say = ad => { const c = cip(ad); return c ? c.textContent.replace(/\D+/g, "") : ""; };
    const d0 = say("Dipbu onaylı");
    if (cip("Son 24 saat")) { await tk(t5, cip("Son 24 saat"), 600); }
    const d1 = say("Dipbu onaylı");
    if (cip("Dipbu onaylı")) { await tk(t5, cip("Dipbu onaylı"), 600); }
    const d2 = say("Dipbu onaylı");
    bak("süzgeç çipi: Dipbu onaylı sayısı seçili ve seçili değilken aynı", !!d0 && d0 === d1 && d1 === d2, [d0, d1, d2].join(" / "));
    t5.w.close();
    // Çıkış yapınca ilk hâl: jeton sayacı, "Jetonlarım" ve jeton ekranı yok
    const t6 = await ac("/profil", w => { w.DIPBU_TEST = {}; w.localStorage.setItem("ir-consent", '"no"');
      w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "o.i", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() }));
      w.localStorage.setItem("ir-hak", JSON.stringify({ plus: false, uye: true, odeme: false, jeton: 0, hediye: 20, kod: "GIZEM20", manken: { kalan: 23, sinir: 3, ek: 20, yenilenme: 0 }, foto: { kalan: 25, sinir: 25, yenilenme: 0 }, at: Date.now() })); });
    await bekle(600);
    const once6 = /Jetonlarım: 23/.test(yazi(t6.d));
    await tk(t6, "[data-uye-cikis]", 500);
    const sonra6 = yazi(t6.d);
    t6.w.history.pushState(null, "", "/ai"); t6.w.dispatchEvent(new t6.w.PopStateEvent("popstate")); await bekle(500);
    bak("çıkış: jeton gösterimi kalkıyor (profilde Jetonlarım yok, AI'da sayaç yok, üye ol daveti var)", once6 && !/Jetonlarım/.test(sonra6) && !t6.d.querySelector(".jt-pill") && !!t6.d.querySelector(".ai-hak[data-uye-ol]") && !t6.w.localStorage.getItem("ir-hak"), once6 + " · " + sonra6.slice(0, 120));
    t6.w.close();
    // Veri yenilemesi gecikse de liste boşalmıyor: son okumadan 3 gün sonra açılınca ürünler yine görünüyor
    const t4 = await ac("/", w => { const D = w.Date, ileri = 3 * 864e5; w.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + ileri); } static now() { return D.now() + ileri; } }; });
    await bekle(800); await t4.durul();
    bak("eski veri: yenileme gecikince liste boş kalmıyor (son geçerli veri)", t4.kart() >= 20, t4.kart() + " kart");
    t4.w.close();
    // Mağaza sayısı HTML sayfalarında da aynı kaynaktan
    const aiHtml = fs.readFileSync(path.join(ROOT, "ai.html"), "utf8"), idx = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const W0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(W0);
    const n0 = (W0.MAGAZALAR || []).length;
    bak("sayfalarda mağaza sayısı MAGAZALAR ile aynı (ai.html, index.html)", n0 > 0 && new RegExp(" " + n0 + " mağazanın ürünlerinden").test(aiHtml) && new RegExp(", " + n0 + " mağaza:").test(idx) && !fs.existsSync(path.join(ROOT, "kuponlar.html")), String(n0));
  } });
  // 5j) 20 Aralık: tek adım soru (A1), tek mağaza ve mağaza seçici (A2), bütçe hiçbir yolda aşılmaz (A3), stil ve marka (A5),
  // Mankende gör'de "Kombini kaydet", kayıtlı kombin kartında manken kapağı ve kartın tamamı (B4)
  bolum(56, async () => { if (katVar) {
    const once = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"');
      w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "o.i", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() }));
      w.localStorage.setItem("ir-hak", JSON.stringify({ plus: false, uye: true, odeme: false, jeton: 0, hediye: 0, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: 0 }, foto: { kalan: 25, sinir: 25, yenilenme: 0 }, at: Date.now() }));
      w.fetch = async (u, o) => /\/manken$/.test(String(u))
        ? { ok: true, status: 200, json: async () => { const g = JSON.parse((o && o.body) || "{}"); return g.varsa ? { yok: 1 } : { resim: "https://dipbu.app/assets/og-image.png", yeni: true, kullanilan: (g.urunler || []).map(x => x.img) }; } }
        : { ok: false, status: 503, json: async () => ({ hata: "Dipbu AI bugünlük doldu." }) };   // AI'a ulaşılamıyor: yerel kurallar
      w.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } }; };   // jsdom görsel indirmez: manken görseli "yüklendi" sayılır
    const t = await ac("/ai", once), A = t.w.DIPBU_TEST.ai;
    const tk = async (sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 250); return true; };
    const yaz = async q => { const ta = t.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(300); };
    const yeni = async () => { await tk("[data-aiyeni]", 150); };
    const toplam = () => A.pano().reduce((s, p) => s + (p.n ? p.f || 0 : 0), 0);
    const kur = async (q, cins) => { await yeni(); await yaz(q); await tk('[data-kurkim="' + cins + '"]', 700); await t.durul(); };
    // A1: tek adım soru; kimin için seçilmeden "Kombini kur" kapalı; bütçe, beden ve tür sorulmaz
    await yeni(); await yaz("Kış düğünü kombini");
    bak("A1: kombin isteğinde yalnız kimin için sorulur, bütçe/beden/tür/mağaza sorusu yok", t.d.querySelectorAll(".aim .kur [data-kurkim]").length === 4 && !t.d.querySelector("[data-kurmag],[data-aicev]"), String(t.d.querySelectorAll("[data-kurkim]").length));
    await tk('[data-kurkim="kadin"]', 700); await t.durul();
    bak("A1: kimin için seçilince kombin kuruldu (bütçesiz)", !!A.durum().kb && A.durum().kb.cins === "kadin" && A.pano().filter(p => p.n).length >= 3, String(A.pano().length));
    // A3: 5.000 TL bütçe üç modda: ilk kombin, 10 Karıştır ve öneri çipleri bütçeyi aşmaz
    const asim = []; let olcum = 0;
    for (const [q, cins] of [["Kış düğünü kombini", "kadin"], ["İş görüşmesi kombini", "erkek"]]) {
      await kur(q, cins);
      await tk(".pano [data-kbbutce]", 300); await tk('#sheet [data-kbsec="butce|5000"]', 900); await t.durul();
      for (const mod of ["", "altust", "tek"]) {
        const mb = t.d.querySelector('.pano [data-kbmag="' + mod + '"]'); if (!mb || mb.getAttribute("aria-disabled") === "true") continue;
        await tk(mb, 900); await t.durul();
        const olc = ne => { const tp = toplam(); olcum++; if (tp > 5000) asim.push(q + " · " + (mod || "karışık") + " · " + ne + ": " + Math.round(tp)); };
        olc("ilk");
        for (let i = 0; i < 10; i++) { await tk(".pano [data-kskaristir]", 120); olc("karıştır " + (i + 1)); }
        const cipler = [...t.d.querySelectorAll(".aim:last-of-type [data-aigonder]")].map(b => b.getAttribute("data-aigonder")).slice(0, 4);
        for (const c of cipler) { await tk('.aim:last-of-type [data-aigonder="' + c.replace(/"/g, '\\"') + '"]', 500); await t.durul(); if (A.durum().kb && A.durum().kb.butce === 5000) olc("çip " + c); }
      }
    }
    bak("A3: 5.000 TL bütçe üç modda ilk kombinde, 10 Karıştır'da ve çiplerde aşılmıyor", asim.length === 0 && olcum >= 44, olcum + " ölçüm " + asim.slice(0, 5).join(" | "));
    // A2: Hepsi tek mağaza: bütün parçalar tek mağazadan, mağaza seçicide yalnız kurabilen mağazalar; kuramıyorsa mod kapalı ve nedeni yazılı
    await kur("Kış düğünü kombini", "kadin");
    await tk('.pano [data-kbmag="tek"]', 1200); await t.durul();
    const tekS = new Set(A.pano().filter(p => p.n && p.s).map(p => p.s)), tekB = t.d.querySelector('.pano [data-kbmag="tek"]');
    bak("A2: Hepsi tek mağaza: parçaların hepsi tek mağazadan ya da mod kapalı ve neden yazılı",
      (tekB && tekB.classList.contains("on") && tekS.size === 1 && !!t.d.querySelector(".pano .kb-magl [data-kbmags].on")) || (tekB && tekB.getAttribute("aria-disabled") === "true"), [...tekS].join(",") + " " + (tekB ? tekB.className : ""));
    // A5: stil sadakati: "sade", "Zara tarzı" → sade kombin; markanın adı cevapta yok; parçalar stile uyar
    await kur("Zara tarzı sade kombin", "kadin");
    const son = ((t.d.querySelectorAll(".aim") || []).length ? [...t.d.querySelectorAll(".aim")].pop().textContent : "").replace(/\s+/g, " ");
    const stilH = A.durum().kb ? A.durum().kb.slotlar.map((sl, i) => A.stilDenet(i)).filter(x => x && x.ok === false).map(x => x.turAd + ":" + ["renk", "desen", "kesim", "tur", "stil"].filter(k => x[k] === false).join("/")) : ["kombin yok"];
    bak("A5: marka tarzı → en yakın stil (Sade), markanın adı cevapta yok, parçalar stile uyuyor", A.durum().kb && A.durum().kb.st === "sade" && !/zara/i.test(son) && stilH.length === 0, (A.durum().kb || {}).st + " · " + son.slice(0, 80) + " · " + stilH.slice(0, 3).join(" | "));
    // B4: Mankende gör'de "Kombini kaydet" pencerenin tek dolu düğmesi, kaydedince "Kaydedildi" ve kayıt görseli taşır
    await kur("Kış düğünü kombini", "kadin");
    await tk(".pano [data-ksmanken]", 1500);
    const dolu = [...t.d.querySelectorAll("#sheet .btn.accent")].map(b => b.textContent.trim());
    bak("B4: Mankende gör: görsel gelince tek dolu düğme “Kombini kaydet”", dolu.length === 1 && /Kombini kaydet/.test(dolu[0]), dolu.join(" | "));
    // "Bildir" (App Store ve Google Play: yapay zekâ sonucu uygulamadan çıkmadan bildirilir): yalnız yer, neden ve ürün adları gider
    { const f0 = t.w.fetch, giden = []; t.w.fetch = async (u, o) => { if (!/\/hak\/bildir$/.test(String(u))) return f0(u, o); giden.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
      const kut = () => t.d.querySelector('#sheet [data-bildir="mankende"]'), y0 = kut() && kut().textContent; await tk('#sheet [data-bildir-ac]', 200); const n = kut().querySelectorAll("[data-bildir-neden]").length;
      await tk('#sheet [data-bildir-neden="uygunsuz"]', 300); const g = giden[0] || {}, d1 = kut().textContent;
      bak("Bildir (Mankende gör): neden seçilir, pencere açık kalır, görsel ve istek gitmez", y0 === "Bildir" && n === 3 && giden.length === 1 && Object.keys(g).join() === "yer,neden,urunler" && g.yer === "mankende" && g.neden === "uygunsuz" && g.urunler.length >= 2 && !/https?:|data:|düğün/i.test(JSON.stringify(g)) && /Bildirildi/.test(d1) && !!t.d.querySelector("#sheet .mnk-f img"), JSON.stringify([y0, n, giden, d1]));
      await tk("#sheet button[data-close-sheet]", 400); const ai = () => t.d.querySelector('#app .aim:last-child [data-bildir="ai"]'), a0 = ai() && ai().textContent; await tk("#app [data-bildir-ac]", 200); await tk('#app [data-bildir-neden="yanlis"]', 300);
      bak("Bildir (Dipbu AI): son cevabın altında aynı satır, bir kez; kombinin ürünleri gider", a0 === "Bildir" && t.d.querySelectorAll('#app [data-bildir="ai"]').length === 1 && giden.length === 2 && giden[1].yer === "ai" && giden[1].urunler.length >= 2 && !/düğün/i.test(JSON.stringify(giden[1])) && /Bildirildi/.test(ai().textContent), JSON.stringify([a0, giden[1]]));
      t.w.fetch = f0; await tk(".pano [data-ksmanken]", 1500); bak("Bildir: aynı görsel yeniden açılınca bildirildiği yazar", /Bildirildi/.test((kut() || {}).textContent || ""), (kut() || {}).textContent); }
    await tk("#sheet [data-mnkkaydet]", 500);
    const kb4 = (t.d.querySelector("#sheet [data-mnkkaydet]") || {}), kay = JSON.parse(t.w.localStorage.getItem("ir-kombinler") || "[]");
    bak("B4: kaydedince “Kaydedildi”, kayıtta manken görseli", /Kaydedildi/.test(kb4.textContent || "") && kay.length === 1 && !!(kay[0].mnk && kay[0].mnk.resim), (kb4.textContent || "") + " " + JSON.stringify(kay.map(k => !!k.mnk)));
    await tk("#sheet button[data-close-sheet]", 400);
    t.w.history.pushState(null, "", "/favoriler?s=kombin"); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(600);
    const kart = t.d.querySelector(".kk-kart");
    bak("B4: kayıtlı kombin kartında kapak manken görseli, kartı kaplayan “Kombini aç”, Paylaş ve Sil ayrı", !!kart && !!kart.querySelector(".kk-mnk img") && kart.classList.contains("kk-tik") && !!kart.querySelector(".kk-ac[data-kmbac]") && !!kart.querySelector("[data-kmbpaylas]") && !!kart.querySelector("[data-kmbsil]"),
      kart ? kart.outerHTML.slice(0, 120) : "kart yok");
    /* Kartın her yeri açar (26 Aralık): dokunma ::after ile yayılmaz, kartın kendisinde olur (basılınca küçülen düğme alanı daraltıyordu) */
    bak("kombin kartı: dokunma kartın kendisinde, düğmenin yayılan alanına bağlı değil", kart.dataset.kmbac && !/\.kk-ac::after/.test(fs.readFileSync(path.join(ROOT, "assets/style.css"), "utf8")));
    const onceSil = JSON.parse(t.w.localStorage.getItem("ir-kombinler")).length; await tk(".kk-kart [data-kmbpaylas]", 300);
    bak("kombin kartı: Paylaş kombini açmaz", /favoriler/.test(t.w.location.pathname) && onceSil === 1, t.w.location.pathname);
    t.w.document.querySelector("#sheet button[data-close-sheet]") && await tk("#sheet button[data-close-sheet]", 400);
    await tk(".kk-kart .kk-mnk img", 700);
    bak("B4: kayıtlı kombin açılıyor (AI, pano)", /\/ai$/.test(t.w.location.pathname) && !!t.d.querySelector(".pano"), t.w.location.pathname);
    bak("20 Aralık değişiklikleri: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  } });
  // 5k) v163: yuva gevşetme ve etiket (a), satıştan kalkan ürün kararlı (3), paylaşılan bağlantıda katalogdaki ürün korunur (8),
  // fotoğrafı alınamayan parça panoda işaretli, istekte deneme bayrağı yok, marka gidiyor (5, 6, 7)
  bolum(22, async () => { if (katVar) {
    let pay = null, mnk = null, mnkG = null;
    const nr = x => String(x || "").toLocaleLowerCase("tr-TR").replace(/[ışğüöç]/g, c => ({ ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c" })[c]);
    const once = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.navigator.share = async o => { pay = o; };
      w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "o.i", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() }));
      w.localStorage.setItem("ir-hak", JSON.stringify({ plus: false, uye: true, odeme: false, jeton: 0, hediye: 0, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: 0 }, foto: { kalan: 25, sinir: 25, yenilenme: 0 }, at: Date.now() }));
      w.fetch = async (u, o) => { if (/\/manken$/.test(String(u))) { const g = JSON.parse((o && o.body) || "{}"); if (g.varsa) return { ok: true, status: 200, json: async () => ({ yok: 1 }) }; mnkG = g; return mnk(g); }
        return { ok: false, status: 503, json: async () => ({ hata: "Dipbu AI bugünlük doldu." }) }; };
      w.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } }; };
    const t = await ac("/ai", once), A = t.w.DIPBU_TEST.ai;
    const tk = async (w, sec, ms) => { const el = typeof sec === "string" ? w.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new w.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 250); return true; };
    const ta = t.d.getElementById("aiq"); ta.value = "İş görüşmesi kombini"; ta.closest("form").dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(300);
    await tk(t, '[data-kurkim="erkek"]', 700); await t.durul();
    // 7: fotoğrafı alınamayan parça: mesaj parçayı söyler, panoda o parça işaretli; istekte deneme yok, marka (m) var
    const p0 = A.pano().filter(p => p.n);
    mnk = g => ({ ok: false, status: 503, json: async () => ({ hata: "Gömleğin fotoğrafı mağazadan alınamadı. O parçayı “Değiştir”le başka bir ürünle dene.", img: g.urunler[0].img }) });
    await tk(t, ".pano [data-ksmanken]", 1200);
    const shm = t.d.getElementById("sheet");
    bak("v163 (7): fotoğraf alınamadı: mesaj parçayı söylüyor, panoda o parça işaretli (tek)", !!shm && /Gömleğin fotoğrafı mağazadan alınamadı/.test(shm.textContent) && t.d.querySelectorAll(".pano .ks.foto-yok").length === 1 && /Fotoğrafı mağazadan alınamadı/.test((t.d.querySelector(".pano .ks.foto-yok .ks-uyari") || {}).textContent || ""),
      t.d.querySelectorAll(".pano .ks.foto-yok").length + " işaret · " + (shm ? shm.textContent.slice(0, 80) : "sayfa yok"));
    bak("v163 (5, 6): Mankende gör isteğinde deneme bayrağı yok, her ürünle marka (m) gidiyor", !!mnkG && !("deneme" in mnkG) && mnkG.urunler.every(u => typeof u.m === "string") && mnkG.urunler.some(u => u.m), JSON.stringify(mnkG && mnkG.urunler.map(u => u.m)));
    await tk(t, "#sheet [data-close-sheet]", 300);
    const isaretli = t.d.querySelector(".pano .ks.foto-yok"), ix = [...t.d.querySelectorAll(".pano .ks")].indexOf(isaretli);
    const gec = isaretli && isaretli.querySelector('[data-ksgec$="|1"]'); if (gec) await tk(t, gec, 400);
    bak("v163 (7): parça değişince işaret kalkıyor", !!gec && !t.d.querySelector(".pano .ks.foto-yok"), "kart " + ix);
    // Paylaşım bağlantısı
    await tk(t, "[data-kspaylas]", 300);
    const url = (pay && pay.url) || "", kod = url.split("kombin=")[1] || "";
    const o = kod ? JSON.parse(Buffer.from(kod.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")) : null;
    const yap = ob => "/ai?kombin=" + Buffer.from(JSON.stringify(ob), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const kartlar = w => [...w.d.querySelectorAll(".pano .ks")].map(k => ({ ad: (k.querySelector(".ks-ust b") || {}).textContent || "", h: (k.querySelector(".pcard") || { getAttribute: () => "" }).getAttribute("href") || "" }));
    bak("v163: paylaşım bağlantısı çözülüyor", !!o && Array.isArray(o.s) && o.s.length >= 3, url.slice(0, 60));
    if (o) {
      const asil = kartlar(t);
      // 8: katalogdaki ürün yuvanın süzgeçlerine uymasa da korunur (rengi ve adı bilerek başka yazılmış yuva)
      const i8 = o.s.findIndex(a => /^(gomlek|pantolon|ayakkabi)$/.test(a[0]) && /^https:/.test(a[3] || ""));
      const o8 = JSON.parse(JSON.stringify(o)); const renk8 = o8.s[i8][2] === "yesil" ? "mor" : "yesil";
      o8.s[i8][1] = (renk8 === "yesil" ? "yeşil " : "mor ") + o8.s[i8][0].replace("gomlek", "gömlek").replace("ayakkabi", "ayakkabı"); o8.s[i8][2] = renk8;
      const b8 = await ac(yap(o8), w => { once(w); });
      const k8 = kartlar(b8), hedef = o.s[i8][3].replace(/^https?:\/\/(www\.)?/, "");
      bak("v163 (8): paylaşılan kombinde katalogdaki ürün, yuvanın rengi/adı uymasa da değişmiyor", k8.some(k => k.h && decodeURIComponent(k.h).includes(hedef.slice(0, 40)) || k.h === asil[i8].h), "yuva " + i8 + ": " + (k8[i8] || {}).ad + " · " + (k8[i8] || {}).h.slice(0, 80) + " · beklenen " + asil[i8].h.slice(0, 80));
      b8.w.close();
      // 3: ürün artık katalogda yok: iki ayrı açılışta (oturum tohumu farklı) aynı yerine ürün, panoda tek satır
      const o3 = JSON.parse(JSON.stringify(o)); const i3 = o3.s.findIndex(a => /^https:/.test(a[3] || ""));
      o3.s[i3][3] = o3.s[i3][3].replace(/[^/]+\/?$/, "olmayan-urun-v163-p-99999999");
      const ac3 = async () => { const w = await ac(yap(o3), x => { once(x); }); const k = kartlar(w), n = (w.d.querySelector(".pano") || {}).textContent || ""; w.w.close(); return { k, n }; };
      const r1 = await ac3(), r2 = await ac3();
      bak("v163 (3): satıştan kalkan ürünün yerine iki açılışta aynı ürün", !!r1.k[i3] && !!r1.k[i3].h && r1.k[i3].h === (r2.k[i3] || {}).h, (r1.k[i3] || {}).h + " | " + (r2.k[i3] || {}).h);
      bak("v163 (3): panoda “1 ürün artık satışta değil, benzeriyle değiştirildi.”", /1 ürün artık satışta değil, benzeriyle değiştirildi\./.test(r1.n) && /1 ürün artık satışta değil/.test(r2.n), r1.n.slice(0, 160));
      bak("v163 (3): öteki parçalar bağlantıdaki ürünler", r1.k.every((k, i) => i === i3 || k.h === asil[i].h), r1.k.map(k => k.h.slice(-30)).join(" | "));
      // (a): "beyaz şişme mont" yuvası: ürün bulunur (tür gevşemez), etiket seçilen ürüne göre (nitelik ve renk üründe doğrulanır)
      const oa = JSON.parse(JSON.stringify(o)); oa.s.push(["mont", "beyaz şişme mont", "beyaz", "", "", "kis", 0, oa.s[0][7] || ""]);
      const wa = await ac(yap(oa), w => { once(w); }); const ka = kartlar(wa), pa = wa.w.DIPBU_TEST.ai.pano(), ja = pa.findIndex(p => p.pc.kategori === "mont");
      const etiket = ja >= 0 ? nr(ka[ja] && ka[ja].ad) : "", urunAd = ja >= 0 ? nr(pa[ja].ad) : "";
      bak("v163 (a): beyaz şişme mont yuvası gösteriliyor; etiketteki “şişme” ve tür (mont/kaban) seçilen üründe doğrulanıyor", ja >= 0 && pa[ja].n > 0 && /mont|kaban/.test(etiket) &&
        (!/sisme/.test(etiket) || /sisme|puffer/.test(urunAd)) && /kaban/.test(etiket) === /\b(kaban|palto|trenckot|trench|kase|caban|coat)\b/.test(urunAd),
        ja >= 0 ? (ka[ja] || {}).ad + " → " + pa[ja].ad : "mont yuvası yok");
      bak("v163: JS hatası yok", t.hatalar.length === 0 && wa.hatalar.length === 0, t.hatalar.concat(wa.hatalar).join(" · "));
      wa.w.close();
    }
    t.w.close();
  } });
  // 5l) v164 (ve v165 madde 4): mevsim (tatil artık kendiliğinden yaz değil; yer + ay), cümledeki beden, kombin mesajı yalnızca panodaki parçalar,
  // manken penceresinde gerçek ürün fotoğrafları şeridi
  bolum(34, async () => { if (katVar) {
    const once = w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"');
      w.localStorage.setItem("ir-uye", JSON.stringify({ oturum: "o.i", ad: "Ali", eposta: "", saglayici: "apple", surum: 1, taban: {}, at: Date.now() }));
      w.localStorage.setItem("ir-hak", JSON.stringify({ plus: false, uye: true, odeme: false, jeton: 0, hediye: 0, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: 0 }, foto: { kalan: 25, sinir: 25, yenilenme: 0 }, at: Date.now() }));
      w.fetch = async (u, o) => /\/manken$/.test(String(u))
        ? { ok: true, status: 200, json: async () => { const g = JSON.parse((o && o.body) || "{}"); return g.varsa ? { yok: 1 } : { resim: "https://dipbu.app/assets/og-image.png", yeni: true, kullanilan: (g.urunler || []).filter(x => !/^(sapka|saat|kolye|kupe)$/.test(x.rol)).slice(0, 3).map(x => x.img) }; } }
        : { ok: false, status: 503, json: async () => ({ hata: "Dipbu AI bugünlük doldu." }) };
      w.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } }; };
    const t = await ac("/ai", once), A = t.w.DIPBU_TEST.ai;
    const tk = async (sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 250); return true; };
    const yaz = async q => { const ta = t.d.getElementById("aiq"); ta.value = q; ta.closest("form").dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(300); };
    const yeni = async () => { await tk("[data-aiyeni]", 150); };
    const kur = async (q, cins) => { await yeni(); await yaz(q); await tk('[data-kurkim="' + cins + '"]', 700); await t.durul(); };
    // 5) Mevsim tablosu: cümle × ay (aralık = 11, temmuz = 6) → beklenen mevsim
    const TABLO = [["New York tatili kombini", "kis", "yaz"], ["Dubai tatili kombini", "yaz", "yaz"], ["tatil kombini", "kis", "yaz"], ["yaz tatili kombini", "yaz", "yaz"],
      ["kayak tatili kombini", "kis", "kis"], ["Sydney tatili kombini", "yaz", "kis"], ["şubatta Antalya tatili", "kis", "kis"], ["Bodrum tatili kombini", "kis", "yaz"],
      ["Londra gezisi için kombin", "kis", "yaz"], ["Maldivler balayı kombini", "yaz", "yaz"], ["temmuzda Paris tatili", "yaz", "yaz"], ["aralıkta Roma tatili", "kis", "kis"],
      ["Bali tatili kombini", "yaz", "yaz"], ["Arjantin seyahati kombini", "yaz", "kis"], ["Çeşme tatili kombini", "kis", "yaz"], ["kış tatili kombini", "kis", "kis"],
      ["plaj tatili kombini", "yaz", "yaz"], ["baharda Amsterdam tatili", "ilkbahar", "ilkbahar"], ["Tayland tatili kombini", "yaz", "yaz"], ["Cape Town tatili kombini", "yaz", "kis"],
      ["Uludağ kayak kombini", "kis", "kis"], ["New York tatili yapacagim ona uygun bir kombin yap M beden 42 numara ayak", "kis", "yaz"], ["sıcak bir yerde tatil kombini", "yaz", "yaz"],
      ["soğuk bir şehirde tatil kombini", "kis", "kis"], ["eylülde İstanbul tatili", "sonbahar", "sonbahar"], ["Mısır tatili kombini", "yaz", "yaz"]];
    const hata5 = [], satir5 = [];
    for (const [ay, sut] of [[11, 1], [6, 2]]) { A.ayAyarla(ay);
      for (const r of TABLO) for (const cins of ["erkek", "kadin"]) { const p = A.yerelPlan(r[0], cins), ms = p ? p.mevsim : "?", pm = p ? [...new Set(p.parcalar.map(x => x.m))] : [];
        const yazlik = p && p.parcalar.some(x => /sort|bermuda|sandalet|hasir/.test(x.arama.toLocaleLowerCase("tr-TR").replace(/ş/g, "s"))), kislik = p && p.parcalar.some(x => /kaban|mont|cizme|kazak|atki/.test(x.arama.toLocaleLowerCase("tr-TR").replace(/ç/g, "c")));
        const tatil = /tatil|gezi|seyahat|balay/.test(r[0].toLocaleLowerCase("tr-TR")) && !/kayak/.test(r[0].toLocaleLowerCase("tr-TR"));
        const ok = ms === r[sut] && pm.length === 1 && pm[0] === r[sut] && !(r[sut] === "kis" && yazlik) && !(r[sut] === "yaz" && kislik) && (!tatil || (p.baslik.startsWith({ yaz: "Yaz", kis: "Kış", ilkbahar: "İlkbahar", sonbahar: "Sonbahar" }[r[sut]]) && /tatili kombini/.test(p.baslik)));
        if (cins === "erkek") satir5.push((ay === 11 ? "aralık" : "temmuz") + " · " + r[0] + " → " + ms + " · " + (p && p.baslik));
        if (!ok) hata5.push((ay === 11 ? "aralık" : "temmuz") + " " + cins + " “" + r[0] + "”: " + ms + " / " + pm.join(",") + " / " + (p && p.baslik) + (yazlik ? " yazlık" : "") + (kislik ? " kışlık" : "")); } }
    A.ayAyarla(null);
    bak("v164 (5): mevsim tablosu " + TABLO.length + " cümle × 2 ay × 2 cins: mevsim, parçaların mevsimi ve tatil başlığı doğru", hata5.length === 0, hata5.slice(0, 4).join(" | "));
    if (process.env.MEVSIM_TABLO) console.log(satir5.join("\n"));
    // 6) Cümledeki beden: "M beden 42 numara ayak" → çip "Beden: M · 42", kombinde g:M ve a:42; kalıcı tercihe yazılmaz
    const B = [["M beden 42 numara ayak", "g:M,a:42"], ["bedenim L, ayakkabı numaram 43", "g:L,a:43"], ["38 beden elbise", "g:38"], ["40,5 numara bot", "a:40,5"], ["2XL beden mont", "g:XXL"], ["iş görüşmesi kombini", ""], ["1500 TL altı mont", ""]];
    const bH = B.filter(([c, e]) => A.bedenOku(c).join(",") !== e).map(([c, e]) => c + " → " + A.bedenOku(c).join(",") + " (beklenen " + e + ")");
    bak("v164 (6): cümleden beden ve numara okunuyor (7 örnek)", bH.length === 0, bH.join(" | "));
    A.ayAyarla(11);
    await kur("New York tatili yapacagim ona uygun bir kombin yap M beden 42 numara ayak", "erkek");
    const kb6 = A.durum().kb, cip6 = [...t.d.querySelectorAll(".pano .kb-bd")].map(b => b.textContent.trim());
    bak("v164 (6): kullanıcının cümlesi: Düzenle'de “Beden M · 42”, kombinde M ve 42; kalıcı tercihe yazılmadı", !!kb6 && (kb6.beden || []).join(",") === "g:M,a:42" && cip6.includes("Beden M · 42") && !/g:M|a:42/.test(t.w.localStorage.getItem("ir-ai-tercih") || ""), cip6.join(" | ") + " · " + JSON.stringify(kb6 && kb6.beden));
    bak("v164 (5): aynı cümle aralıkta: “Kış tatili kombini”, “Mevsim Kış”, şort/sandalet yok", !!kb6 && kb6.baslik === "Kış tatili kombini" && cip6.includes("Mevsim Kış") && !kb6.slotlar.some(s => /sort|bermuda|sandalet/.test(s.pc.arama.replace(/ş/g, "s"))), (kb6 && kb6.baslik) + " · " + (kb6 ? kb6.slotlar.map(s => s.pc.arama).join(", ") : ""));
    // Beden seçili parçalar: bedeni bilinen ürünler o bedende stokta
    const pano6 = A.pano().filter(p => p.n), uymayan = t.w.DIPBU_TEST.ai.durum().kb.slotlar.length ? [] : ["kombin yok"];
    // 5) Mevsim çipi: dokununca seçenekler; Yaz seçilince kombin yaz tatili olarak yeniden kurulur
    await tk(".pano [data-kbmevsim]", 300);
    const secM = [...t.d.querySelectorAll('#sheet [data-kbsec^="mevsim|"]')].map(b => b.textContent.trim());
    await tk('#sheet [data-kbsec="mevsim|yaz"]', 900); await t.durul();
    const kb5 = A.durum().kb, cip5 = [...t.d.querySelectorAll(".pano .kb-bd")].map(b => b.textContent.trim());
    bak("v164 (5): Mevsim çipi: dört mevsim; Yaz seçilince “Yaz tatili kombini”, “Mevsim Yaz”, beden korunur", secM.join(",") === "İlkbahar,Yaz,Sonbahar,Kış" && kb5.baslik === "Yaz tatili kombini" && cip5.includes("Mevsim Yaz") && cip5.includes("Beden M · 42") && kb5.slotlar.every(s => s.pc.m === "yaz"),
      secM.join(",") + " · " + kb5.baslik + " · " + cip5.join(" | "));
    A.ayAyarla(null);
    // 2) Kombin mesajı yalnızca panoda görünen parçaları sayar
    const mesajH = [];
    for (const [q, c] of [["İş görüşmesi kombini", "kadin"], ["Kış düğünü kombini", "kadin"], ["İş görüşmesi kombini", "erkek"], ["Mezuniyet kombini", "kadin"], ["Hafta sonu günlük kombin", "erkek"]]) {
      await kur(q, c);
      const msj = [...t.d.querySelectorAll(".aim.a p")].map(e => e.textContent).filter(x => /seçtim|bulamadım/.test(x)).pop() || "", lab = [...t.d.querySelectorAll(".pano .ks .ks-ust b")].filter(b => b.closest(".ks").querySelector(".pcard")).map(b => b.textContent.toLocaleLowerCase("tr-TR"));
      const liste = (msj.split(": ")[1] || "").split(" seçtim")[0].split(/, | ve /).map(x => x.trim()).filter(Boolean);
      if (!(lab.length && liste.length === lab.length && lab.every(l => liste.includes(l)))) mesajH.push(q + " " + c + ": mesaj [" + liste.join("; ") + "] pano [" + lab.join("; ") + "]"); }
    bak("v164 (2): kombin mesajı yalnızca panodaki parçaları sayıyor (5 kombin)", mesajH.length === 0, mesajH.join(" | "));
    // 4) Manken penceresi: ürün adı çipleri ve "Mankende gösterilmeyen" satırı yok; her parça için mağaza fotoğrafı (panodaki kartla aynı adres), marka, Dipbu ürün sayfası
    await kur("İş görüşmesi kombini", "erkek");
    const kartImg = [...t.d.querySelectorAll(".pano .ks .pcard")].map(a => { const i = a.querySelector(".pimg > img, .pimg .cgal img"); return i ? i.getAttribute("src") : ""; });
    await tk(".pano [data-ksmanken]", 1500);
    const sh = t.d.getElementById("sheet"), li = sh ? [...sh.querySelectorAll(".mnk-sr li")] : [];
    const srImg = li.map(l => { const i = l.querySelector("img"); return i ? i.getAttribute("src") : ""; }), href = li.map(l => (l.querySelector("a") || { getAttribute: () => "" }).getAttribute("href") || "");
    bak("v164 (4): manken penceresinde her parça için mağaza fotoğrafı ve marka; adres panodaki kartla aynı (ek istek yok); dokununca Dipbu ürün sayfası",
      li.length === kartImg.length && li.length >= 3 && srImg.every(s => s && kartImg.includes(s)) && href.every(h => /^\/dipbu\?p=/.test(h)) && li.every(l => (l.querySelector("b") || {}).textContent),
      li.length + "/" + kartImg.length + " · " + href.slice(0, 2).join(" ") + " · " + srImg.filter(x => !kartImg.includes(x)).join(" ").slice(0, 160));
    const yok = li.filter(l => l.classList.contains("yok"));
    bak("v164 (4): mankende gösterilmeyen parça şeritte soluk ve “mankende yok”; ayrı “Mankende gösterilmeyen” satırı ve eski çipler yok; Kombini kaydet ve temsili görsel notu yerinde",
      yok.length >= 1 && yok.every(l => /mankende yok/.test(l.textContent)) && !/Mankende gösterilmeyen/.test(sh.textContent) && !sh.querySelector(".mnk-l") && !!sh.querySelector("[data-mnkkaydet]") && /temsili görsel/.test(sh.textContent) && /farklı olabilir/.test(sh.textContent),
      yok.length + " yok · " + (sh ? sh.textContent.slice(0, 80) : ""));
    // v165 (4): şeritte her küçük resmin altında önce parçanın türü (panodaki yuva adının renksiz kısa hâli), altında marka
    const kartB = [...t.d.querySelectorAll(".pano .ks")].map(k => { const a = k.querySelector(".pcard"), i = a && a.querySelector(".pimg > img, .pimg .cgal img");
      return a && i ? { src: i.getAttribute("src"), lab: ((k.querySelector(".ks-ust b") || {}).textContent || "").toLocaleLowerCase("tr-TR"), mk: ((a.querySelector(".pb .nm") || {}).textContent || "").trim() } : null; }).filter(Boolean);
    const turH = li.map(l => { const i = l.querySelector("img"), k = kartB.find(x => i && x.src === i.getAttribute("src")), tur = ((l.querySelector("b") || {}).textContent || "").trim(), mk = ((l.querySelector("small.mnk-m") || {}).textContent || "").trim();
      return k && tur && mk && tur !== mk && !/\s/.test(tur) && k.lab.includes(tur.toLocaleLowerCase("tr-TR").slice(0, -1)) && mk === k.mk && tur.charAt(0) === tur.charAt(0).toLocaleUpperCase("tr-TR") ? "" : tur + "/" + mk + " ↔ " + (k ? k.lab + "/" + k.mk : "kart yok"); }).filter(Boolean);
    bak("v165 (4): şeritte önce tür (Mont, Gömlek…; panodaki yuva adının kısa hâli), altında marka; erişilebilir ad tür · marka · ürün",
      li.length >= 3 && turH.length === 0 && li.every(l => { const a = l.querySelector("a"); return a && /^[^·]+ · [^·]+ · /.test(a.getAttribute("aria-label") || ""); }),
      li.map(l => ((l.querySelector("b") || {}).textContent || "") + "/" + ((l.querySelector("small.mnk-m") || {}).textContent || "")).join(", ") + (turH.length ? " · uymayan: " + turH.join(" | ") : ""));
    { const y = await sonucYakin(t); bak("Mankende gör: görsel iki parmakla büyür, bırakınca eski hâline döner", y === "1111", y); }
    const ilk = li[0] && li[0].querySelector("a"); if (ilk) { ilk.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(500); }
    bak("v164 (4): şeritteki ürüne dokununca pencere kapanıp Dipbu ürün sayfası açılıyor", /\/dipbu$/.test(t.w.location.pathname) && /p=/.test(t.w.location.search) && !t.d.querySelector("#sheet .mnk-sr"), t.w.location.pathname + t.w.location.search);
    // Üründen geri gelince Mankende gör yeniden açık (görsel yeniden istenmez), bir geri daha AI sayfası; Kapat'tan sonra geri pencereyi açmaz
    { const mnk = () => !!t.d.querySelector("#sheet.open .mnk-f img"), yer = () => t.w.location.pathname, geri = async () => { t.w.history.back(); await bekle(700); };
      await tk("[data-back]", 900); const g1 = [mnk(), yer()], kaydet = !!t.d.querySelector("#sheet [data-mnkkaydet]"); await tk("#sheet .mnk-sr li:nth-child(2) a", 600); const u2 = [mnk(), yer()]; await geri(); const g2 = [mnk(), yer()]; await geri(); const g3 = [mnk(), yer()];
      bak("geri: Mankende gör'den açılan üründen (geri oku ve telefonun gerisi) Mankende gör'e, sonra AI sayfasına", g1.join() === "true,/ai" && kaydet && u2.join() === "false,/dipbu" && g2.join() === "true,/ai" && g3.join() === "false,/ai" && !!t.d.querySelector(".pano"), [g1, u2, g2, g3].join(" → "));
      await tk(".pano [data-ksmanken]", 900); await tk("#sheet .mnk-sr a", 600); await geri(); await tk("#sheet .btn[data-close-sheet]", 900); const k1 = [!!t.d.getElementById("sheet"), yer()]; await tk('#tabbar [data-tab="kategoriler"]', 700); await geri();
      bak("geri: geri açılan Mankende gör kapatılınca kapalı kalır", k1.join() === "false,/ai" && !t.d.getElementById("sheet") && yer() === "/ai", k1.join() + " → " + yer()); }
    bak("v164: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  } });
  /* Bildirimler (api/bildirim.js; sunucu tarafı tools/bildirim-testi.mjs): tek giriş ve tek işaret, liste, iki izin anahtarı, kampanya onayı,
     cihaz kaydı, bildirime dokununca doğru sayfa. iOS ve Android aynı sonucu vermeli. */
  bolum(40, async () => {
    // "Fiyat düştü" kutusu (site): tek üründe o ürün açılır, geri Favoriler'e, bir daha geri ana sayfaya; birden çok üründe yalnız düşenler, en çok düşen başta
    const once = ek => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); if (ek) ek(w); };
    const tikla = async (t, sec, ms) => { const el = t.d.querySelector(sec); if (!el) return; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms); };
    { const k0 = await ac("/", once()), ids = [...k0.d.querySelectorAll('.pcard[href*="p="]')].slice(0, 4).map(c => new URLSearchParams(c.getAttribute("href").split("?")[1]).get("p")), xs = ids.map(i => k0.w.DIPBU_TEST.bil.urun(i)); k0.w.close();
      const kur = async (yol, oran) => { const f = await ac(yol, once(w => { w.localStorage.setItem("ir-like", JSON.stringify(xs.map(x => x.u))); w.localStorage.setItem("ir-likep", JSON.stringify(Object.fromEntries(xs.map((x, i) => [x.u, x.eff * oran[i]])))); }));
        f.kutu = () => f.d.querySelector(".favdrop"); f.yer = () => f.w.location.pathname + f.w.location.search; f.adlar = () => [...f.d.querySelectorAll("#app .pcard")].map(c => c.dataset.pu); f.metin = () => f.d.getElementById("app").textContent; return f; };
      let f = await kur("/", [2, 1, 1, 0.9]); const ana = f.yer(), yazi = (f.kutu() || {}).textContent || "";
      await tikla(f, ".favdrop", 500); const u1 = f.yer(), acik = !!f.d.querySelector(".it") && f.d.querySelector(".it").textContent.includes(xs[0].n);
      await tikla(f, ".appbar [data-back]", 500); const g1 = f.yer(), hep = f.adlar().length; f.w.history.back(); await bekle(500); const g2 = f.yer();
      bak("fiyat düştü kutusu, tek ürün: o ürün açılır, geri Favoriler'e, sonra ana sayfaya", /1 üründe fiyat düştü/.test(yazi) && yazi.includes(xs[0].n.slice(0, 20)) && u1 === "/dipbu?p=" + ids[0] && acik && g1 === "/favoriler" && hep === 4 && g2 === ana, [yazi, u1, g1, hep, g2].join(" · "));
      const x = f.w.DIPBU_TEST.bil.urun(ids[0]); x.tuk = 1; await tikla(f, ".favdrop", 500); bak("fiyat düştü kutusu: ürün tükendiyse doğrudan Favoriler", f.yer() === "/favoriler", f.yer()); delete x.tuk;
      bak("fiyat düştü kutusu, tek ürün: JS hatası yok", !f.hatalar.length, f.hatalar.join(" · ")); f.w.close();
      f = await kur("/", [1.2, 1, 2, 0.9]); const y2 = f.kutu().textContent, son = [xs[2].u, xs[0].u].join();
      await tikla(f, ".favdrop", 500); const a1 = f.yer(), l1 = f.adlar().join(), s1 = f.metin();
      bak("fiyat düştü kutusu, çok ürün: yalnız düşenler, sayı kutudakiyle aynı, en çok düşen başta", /2 üründe fiyat düştü/.test(y2) && y2.includes(xs[2].n.slice(0, 20)) && a1 === "/favoriler?f=dusen" && l1 === son && /2 ürünün fiyatı düştü/.test(s1), [y2, a1, l1].join(" · "));
      await tikla(f, "#app .pcard", 500); const p1 = f.yer(); f.w.history.back(); await bekle(500); const p2 = f.yer(); f.w.history.back(); await bekle(500);
      bak("fiyatı düşenler: üründen geri süzülmüş listeye, sonra ana sayfaya", p1.includes("p=" + ids[2]) && p2 === "/favoriler?f=dusen" && f.yer() === ana, [p1, p2, f.yer()].join(" · "));
      await tikla(f, '#tabbar a[href$="/favoriler"]', 500); const c1 = f.adlar().length, say = (f.d.querySelector(".fsay .chip .n") || {}).textContent; await tikla(f, ".fsay .chip", 500); const c2 = f.adlar().length; await tikla(f, ".fsay .chip", 500);
      bak("Favoriler: süzgeç açılır ve kapanır, sayısı doğru", c1 === 4 && say === "2" && c2 === 2 && f.yer() === "/favoriler" && f.adlar().length === 4, [c1, say, c2, f.yer()].join(" · "));
      // Fiyat yeniden yükseldi: kutudan ve listeden çıkar, liste boşsa nedeni yazar
      const X = [ids[0], ids[2]].map(i => f.w.DIPBU_TEST.bil.urun(i)), e0 = X.map(x => x.eff); X[0].eff = 1e6; await tikla(f, ".fsay .chip", 500); const d1 = f.adlar().join();
      X[1].eff = 1e6; f.w.DIPBU_TEST.bil.ciz(); const d2 = f.metin(), d2n = f.adlar().length; f.w.history.back(); await bekle(400);
      bak("fiyatı yeniden yükselen ürün listeden çıkar, boş listede açıklama ve bütün favoriler", d1 === xs[2].u && !d2n && /Şu an fiyatı düşen favorin yok/.test(d2) && /Bütün favorilerim/.test(d2) && f.adlar().length === 4 && !f.d.querySelector(".fsay"), [d1, d2.slice(0, 160)].join(" · ")); X.forEach((x, i) => { x.eff = e0[i]; });
      bak("fiyat düştü kutusu, çok ürün: JS hatası yok", !f.hatalar.length, f.hatalar.join(" · ")); f.w.close();
      // Favori yalnız katalogdaysa (ana listede yok) dosyası inince kutuda ve listede birlikte sayılır
      const anaU = new Set(new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8") + ";return JSON.stringify(window.DEALS)")({}).match(/https:[^"]+/g) || []), W0 = {}; new Function("window", fs.readFileSync(path.join(KAT, "koton-triko.js"), "utf8"))(W0);
      const kd = W0.KATALOG["koton|triko"], ks = kd.r.find(a => !anaU.has(kd.ub + a[3]) && (a[6] || []).length), ku = kd.ub + ks[3];
      const g = await ac("/", once(w => { w.localStorage.setItem("ir-like", JSON.stringify([xs[0].u, ku])); w.localStorage.setItem("ir-likep", JSON.stringify({ [xs[0].u]: xs[0].eff * 2, [ku]: ks[1] * 3 })); w.localStorage.setItem("ir-katsnap", JSON.stringify({ [ku]: { s: "koton", b: "Koton", n: ks[0], now: ks[1], old: ks[1], p: "triko", g: ["kadin"], sz: [], kat: 1 } })); }));
      for (let i = 0; i < 80 && !g.d.querySelector(".favdrop"); i++) await bekle(100); const ky = (g.d.querySelector(".favdrop") || {}).textContent || ""; await tikla(g, ".favdrop", 600);
      bak("fiyat düştü kutusu: yalnız katalogda olan favori de sayılır, liste aynı", /2 üründe/.test(ky) && g.d.querySelectorAll("#app .pcard").length === 2 && !!g.d.querySelector('[data-pu="' + ku + '"]'), ky + " · " + g.d.querySelectorAll("#app .pcard").length); g.w.close(); }
  });
  bolum(40, async () => { {
    const urun = "https://www.koton.com/bildirim-testi-urunu", KB = { id: "kbt1", t: "Ofis kombini", cins: "kadin", ortam: "gunluk", at: 5, slotlar: [{ pc: { kategori: "gomlek", arama: "beyaz gömlek", renk: "beyaz" }, u: urun, s: "koton", n: "Gömlek", b: "Koton", f: 900 }] };
    const istek = [], LISTE = () => ({ okundu: 0, l: [
      { id: 3, tur: "kampanya", t: Date.now() - 36e5, b: "Hafta sonu", m: "Botlarda indirim", v: { yol: "#/urun/bot?k=kadin" } },
      { id: 2, tur: "kombin", t: Date.now() - 864e5, b: "Favorindeki kombinin fiyatı düştü", m: "Ofis kombini: 900 TL → 700 TL (%22)", v: { kb: "kbt1" } },
      { id: 1, tur: "urun", t: Date.now() - 5 * 864e5, b: "Favorindeki ürünün fiyatı düştü", m: "Koton Kazak: 1.000 TL → 800 TL (%20)", v: { p: "abc12", u: urun, s: "koton", kt: "triko" } }] });
    const fet = w => async (u, o) => { const y = String(u).replace(/^https?:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], g = o && o.body ? JSON.parse(o.body) : null, J = j => ({ ok: true, status: 200, json: async () => j, text: async () => JSON.stringify(j) });
      if (/^\/bildirim\//.test(y)) { istek.push({ y, g, h: o.headers }); return J(y === "/bildirim/liste" ? LISTE() : { ok: true }); }
      if (/dipbu\.app\/api\/|dipbu-api\./.test(String(u))) return { ok: false, status: 404, json: async () => ({}) };
      const p = path.join(ROOT, y.replace(/^\//, "")), v = fs.existsSync(p) && !fs.statSync(p).isDirectory(); return { ok: v, status: v ? 200 : 404, text: async () => v ? fs.readFileSync(p, "utf8") : "", json: async () => ({}) }; };
    const once = ek => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-like", JSON.stringify([urun])); w.localStorage.setItem("ir-kombinler", JSON.stringify([KB])); w.fetch = fet(w); if (ek) ek(w); };
    const tikla = async (t, sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 300); return true; };
    // Site
    const t = await ac("/", once());
    bak("bildirim (site): okunmamış yokken işaret yok", !t.d.querySelector(".prof-btn.yeni") && !!t.d.querySelector(".prof-btn"));
    await t.w.DIPBU_TEST.bil.cek(true); await bekle(100);
    const li = istek.find(i => i.y === "/bildirim/liste");
    bak("bildirim (site): liste isteği favorinin konusuyla; adres ya da kombin gönderilmiyor", !!li && li.g.konular.length === 1 && li.g.konular[0][0] === "u_" + t.w.DIPBU_TEST.bil.pidOf(urun) && !/koton\.com/.test(JSON.stringify(li.g)), JSON.stringify(li && li.g));
    bak("bildirim (site): okunmamış varken profil düğmesinde tek işaret, sayfa yeniden çizilmeden", t.d.querySelectorAll(".prof-btn.yeni").length === 1 && /okunmamış/.test(t.d.querySelector(".prof-btn").getAttribute("aria-label")));
    await tikla(t, ".prof-btn", 500);
    bak("bildirim (site): Profil'de tek giriş satırı, sitede anahtar yok, yeni sekme yok", t.d.querySelectorAll('#app a[href$="/bildirimler"]').length === 1 && !!t.d.querySelector(".bil-bolum .p-row.yeni") && !t.d.querySelector("[data-bil-anahtar]") && !t.d.querySelector('#tabbar a[href*="bildirim"]'));
    await tikla(t, '#app a[href$="/bildirimler"]', 500);
    const sat = [...t.d.querySelectorAll(".bil-r")];
    bak("bildirim (site): listede ürün, kombin ve kampanya; adres /bildirimler", sat.length === 3 && t.w.location.pathname === "/bildirimler" && sat.every(x => x.classList.contains("yeni")) && /^Bugün|^Dün/.test(sat[0].querySelector("small").textContent) && /Bildirimler/.test(t.d.title), sat.map(x => x.textContent).join(" | "));
    bak("bildirim (site): liste açılınca okundu sunucuya yazılır", istek.some(i => i.y === "/bildirim/okundu" && i.g.t > 0));
    bak("bildirim (site): ürün satırı katalog ürününü de açacak adreste", /\/dipbu\?p=abc12&mz=koton&kt=triko$/.test(sat[2].getAttribute("href")), sat[2].getAttribute("href"));
    await tikla(t, sat[0], 500); bak("bildirim (site): kampanya satırı kendi sayfasını açar", t.w.location.pathname === "/urun/bot", t.w.location.href);
    bak("bildirim (site): okununca işaret kalkar", !t.d.querySelector(".prof-btn.yeni"));
    t.w.history.pushState(null, "", "/bildirimler"); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(400);
    await tikla(t, '.bil-r[data-bil="2"]', 700); bak("bildirim (site): kombin satırı o kombini açar", t.w.location.pathname === "/ai" && t.w.DIPBU_TEST.ai.durum().kb.kid === "kbt1", t.w.location.pathname);
    bak("bildirim (site): JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · ")); t.w.close();
    // Fiyat bildirimine dokununca: ürün, altında Favoriler (iOS'ta kenardan geri eklentisi varken Favoriler bir an çizilir, sonuç aynı)
    const fiyatBil = async (a, dokun) => {
      const W = a.w, h = () => W.location.hash, r = {}, kadar = async f => { for (let i = 0; i < 40 && !f(); i++) await bekle(100); return !!f(); };
      W.location.hash = "#/"; await kadar(() => a.d.querySelector('.pcard[href*="p="]')); const id = new URLSearchParams(a.d.querySelector('.pcard[href*="p="]').getAttribute("href").split("?")[1]).get("p");
      W.location.hash = "#/kategoriler"; await kadar(() => a.d.querySelector("a.kt"));
      dokun({ p: id, u: "https://x", n: "7" }); r.urun = await kadar(() => h().includes("p=" + id) && a.d.querySelector(".it"));
      a.d.querySelector(".appbar [data-back]").click(); r.geri = await kadar(() => h() === "#/favoriler" && !a.d.querySelector(".it"));
      W.history.back(); r.once = await kadar(() => h() === "#/kategoriler");
      W.location.hash = "#/"; await kadar(() => a.d.querySelector("[data-fsrt]")); a.d.querySelector("[data-fsrt]").click(); await kadar(() => a.d.getElementById("sheet"));
      dokun({ p: id, u: "https://x", f: "1" }); r.pencere = await kadar(() => h().includes("p=" + id) && a.d.querySelector(".it") && !a.d.getElementById("sheet"));
      await bekle(100); r.yuksel = /Fiyatı yeniden yükseldi, şu an [\d.,]+ TL/.test((a.d.getElementById("toast") || {}).textContent || "");
      W.history.back(); r.pencere = r.pencere && await kadar(() => h() === "#/favoriler"); W.history.back(); r.pencere = r.pencere && await kadar(() => /^#\/(\?|$)/.test(h()));
      dokun({ p: "abc12", s: "koton", u: urun }); await bekle(1500); r.kalkan = await kadar(() => h() === "#/favoriler" && !/artık listede yok/.test(a.d.getElementById("app").textContent));
      W.location.hash = "#/kategoriler"; await bekle(300); const x = W.DIPBU_TEST.bil.urun(id); x.tuk = 1; dokun({ p: id, u: "https://x" }); await bekle(500); r.tukendi = h() === "#/favoriler"; delete x.tuk;
      return r;
    };
    // Uygulama: iOS ve Android
    const ozet = {};
    for (const plat of ["ios", "android"]) {
      istek.length = 0; const cagri = [], din = {}; let izin = "granted";
      const FM = { addListener: (ad, f) => { din[ad] = f; return { remove() {} }; }, requestPermissions: async () => { cagri.push("izin"); return { receive: izin }; }, checkPermissions: async () => ({ receive: izin }), getToken: async () => ({ token: "tok" }),
        deleteToken: async () => { cagri.push("adresSil"); }, subscribeToTopic: async o => { cagri.push("+" + o.topic); }, unsubscribeFromTopic: async o => { cagri.push("-" + o.topic); } };
      const a = await ac("/", once(w => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, Plugins: Object.assign({ FirebaseMessaging: FM }, plat === "ios" ? { DipbuGeri: { izin: async () => {} } } : {}) }; }));
      const kay = () => istek.filter(i => i.y === "/bildirim/kayit").map(i => i.g), an = tur => a.d.querySelector('[data-bil-anahtar="' + tur + '"]'), konu = "u_" + a.w.DIPBU_TEST.bil.pidOf(urun);
      a.w.location.hash = "#/profil"; await bekle(400);
      const r = {}; r.kapali = an("fiyat").getAttribute("aria-checked") + an("kampanya").getAttribute("aria-checked"); r.izinsiz = cagri.length + kay().length;
      await tikla(a, an("kampanya"), 300); const on = (a.d.querySelector("#sheet") || {}).textContent || "";
      r.onay = /Tanıtım amaçlıdır, Profil'den kapatabilirsin/.test(on) && !/Sayı sınırı|tutulur/.test(on) && /Kabul ediyorum, aç/.test(on) && !cagri.length && an("kampanya").getAttribute("aria-checked") === "false";
      await tikla(a, "#sheet [data-close-sheet].btn", 300); r.vazgec = !cagri.length && !kay().length;
      await tikla(a, an("kampanya"), 300); await tikla(a, "#sheet [data-bil-onay]", 500);
      const k1 = kay().slice(-1)[0] || {}; r.kampanya = an("kampanya").getAttribute("aria-checked") === "true" && an("fiyat").getAttribute("aria-checked") === "false" && k1.kampanya === true && k1.fiyat === false && !!k1.ilgi && !k1.kombinler && !cagri.includes("+" + konu); r.plat = k1.platform;
      await tikla(a, an("fiyat"), 500); const k2 = kay().slice(-1)[0] || {};
      r.fiyat = k2.fiyat === true && cagri.includes("+" + konu) && k2.kombinler.length === 1 && k2.kombinler[0].id === "kbt1" && k2.kombinler[0].slotlar[0].f === 900;
      await tikla(a, an("fiyat"), 500); await tikla(a, an("kampanya"), 500); const k3 = kay().slice(-1)[0] || {};
      r.kapat = k3.fiyat === false && k3.kampanya === false && !k3.token && cagri.includes("-" + konu) && cagri.includes("adresSil") && an("kampanya").getAttribute("aria-checked") === "false";
      izin = "denied"; await tikla(a, an("fiyat"), 400); r.red = an("fiyat").getAttribute("aria-checked") === "false" && /Ayarlar/.test(a.d.getElementById("toast").textContent);
      din.notificationActionPerformed({ notification: { data: { yol: "#/urun/bot?k=kadin", n: "3" } } }); await bekle(500); r.acKampanya = /^#\/urun\/bot/.test(a.w.location.hash);
      let kyt = 0; const H0 = a.w.history, ps0 = H0.pushState; H0.pushState = function (d, b, u) { if (/p=/.test(String(u))) kyt++; return ps0.apply(this, arguments); };
      const fy = await fiyatBil(a, d => din.notificationActionPerformed({ notification: { data: d } })); H0.pushState = ps0; r.acUrun = fy.urun && (plat !== "ios" || kyt > 0); r.fiyat2 = fy;   // iPhone: ürün kaydı pushState ile eklenir, yoksa geri Favoriler'i atlar
      din.notificationActionPerformed({ notification: { data: { s: "koton", b: "g:M", k: "kadin" } } }); await bekle(400); r.acAlarm = /^#\/marka\/koton\?b=g%3AM&k=kadin/.test(a.w.location.hash);
      din.notificationActionPerformed({ notification: { data: { kb: "kbt1", n: "2" } } }); await bekle(700); r.acKombin = a.w.location.hash === "#/ai" && a.w.DIPBU_TEST.ai.durum().kb.kid === "kbt1";
      r.hata = a.hatalar.join(" · "); ozet[plat] = r; a.w.close();
    }
    const i = ozet.ios;
    for (const pl of ["ios", "android"]) { const f = ozet[pl].fiyat2; bak("fiyat bildirimi (" + pl + "): ürün açılır, geri Favoriler'e, sonra önceki sayfaya; açık pencerede de; kalkan üründe doğrudan Favoriler; fiyatı yeniden yükseldiyse söyler", f.urun && f.geri && f.once && f.pencere && f.kalkan && f.tukendi && f.yuksel, JSON.stringify(f)); }
    bak("bildirim (uygulama): iki anahtar da kapalı gelir, açılışta izin istenmez, kayıt gitmez", i.kapali === "falsefalse" && i.izinsiz === 0, JSON.stringify(i));
    bak("bildirim (uygulama): kampanya anahtarı önce açık onay metnini gösterir; Vazgeç hiçbir şey açmaz", i.onay && i.vazgec);
    bak("bildirim (uygulama): onaylayınca yalnızca kampanya açılır, fiyat alarmı kapalı kalır", i.kampanya);
    bak("bildirim (uygulama): fiyat alarmı açılınca ürün konusuna abone olur, kombin ve kayıt anındaki fiyatı yazılır", i.fiyat);
    bak("bildirim (uygulama): aynı yerden kapanır; ikisi de kapanınca sunucudaki kayıt ve bildirim adresi silinir", i.kapat);
    bak("bildirim (uygulama): telefon izni kapalıysa anahtar açılmaz, ayarların yeri yazar", i.red);
    bak("bildirim (uygulama): dokununca ürün, kombin, kampanya sayfası ve özel alarm açılır", i.acKampanya && i.acUrun && i.acAlarm && i.acKombin, JSON.stringify(i));
    /* "Kombin ucuzladı" bildirimi (Bahadır, 27 Aralık 2026): açılan kombinde yalnız kaydedildiğindekinden ucuz olan parça işaretli */
    {
      const D0 = new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8") + ";return window.DEALS")({}), sec = p => D0.find(x => x.s === "koton" && x.p === p && (x.g || []).includes("kadin") && x.now > 200 && !x.kd);
      const L = ["gomlek", "pantolon", "canta"].map(p => sec(p) || D0.find(x => x.p === p && (x.g || []).includes("kadin") && x.now > 200)), eff = L.map(x => x.eff || x.now);
      const dene = async f => { const a = await ac("/bildirimler", once(w => w.localStorage.setItem("ir-kombinler", JSON.stringify([{ id: "kbt1", t: "Ofis kombini", cins: "kadin", ortam: "gunluk", at: 5, slotlar: L.map((x, i) => ({ pc: { kategori: x.p, arama: "", renk: "", ana: true }, u: x.u, s: x.s, n: x.n, b: x.b, f: f[i] })) }]))));
        for (let i = 0; i < 40 && !a.d.querySelector('[data-bil="2"]'); i++) await bekle(100); await tikla(a, '[data-bil="2"]', 900); await a.durul(); for (let i = 0; i < 80 && (a.d.querySelectorAll(".pano .ks:not(.bek) .pcard").length < 3 || a.d.querySelector(".pano .ks.bek")); i++) await bekle(100);
        const ks = [...a.d.querySelectorAll(".pano .ks")], r = { u: ks.map(k => (k.querySelector(".pcard") || {}).dataset ? k.querySelector(".pcard").getAttribute("href") : ""), isaret: ks.map(k => (k.querySelector(".ks-ucuz") || {}).textContent || ""), once: ks.map(k => [...k.querySelectorAll(".ks-once")].map(x => x.textContent).join()), pct: ks.map(k => [...k.querySelectorAll(".pct")].map(x => x.textContent).join()), not: /Şu an fiyatı düşen parça yok/.test((a.d.querySelector(".pano") || {}).textContent || ""), hata: a.hatalar.join(" · ") };
        return { r, a }; };
      const gercek = async () => { const t = await dene([1, 1, 1]), e = L.map(x => { const y = t.a.w.DEALS.find(z => z.u === x.u); return y.eff || y.now; }); return { t, e }; }, G = await gercek(), e = G.e;
      bak("kombin ucuzladı bildirimi: ucuzlayan parça kalmadıysa işaret yok, tek satırla söyler", G.t.r.isaret.length === 3 && G.t.r.isaret.every(x => !x) && G.t.r.not && !G.t.r.hata, JSON.stringify([eff, e, G.t.r])); G.t.a.w.close();
      const { r, a } = await dene([e[0] + 250, e[1], e[2] - 50]);
      const say = x => +String(x).replace(/[^\d,]/g, "").replace(",", ".");
      bak("kombin ucuzladı bildirimi: yalnız fiyatı düşen parçada kaydettiği fiyat üstü çizili, altında ne zamandan beri düştüğü", r.isaret.join("|") === "Kaydettiğinden beri düştü||" && Math.abs(say(r.once[0]) - (e[0] + 250)) < 0.01 && !r.once[1] && !r.once[2] && !r.not && !r.hata, JSON.stringify(r));
      bak("kombin ucuzladı bildirimi: yüzde rozeti üstü çizili fiyatla tutar", say(r.pct[0]) === Math.max(1, Math.round(250 / (e[0] + 250) * 100)), JSON.stringify([r.pct, e]));
      // Ucuzlayan parça başka ürünle değiştirilince işaret kalkar
      await tikla(a, '.pano [data-ksgec="0|1"]', 900); await a.durul(); bak("kombin: yerine başka ürün konan parçada düştü işareti kalkar", !a.d.querySelector(".pano .ks-ucuz, .pano .ks-once") && !/Şu an fiyatı düşen parça yok/.test(a.d.querySelector(".pano").textContent), (a.d.querySelector(".pano") || {}).textContent.slice(0, 200)); a.w.close();
    }
    /* İlk açılış: önce kendi ekranımız, telefonun izin sorusu ancak düğmeden sonra. "Şimdi değil" diyene ilk favoride aynı pencere bir kez daha
       çıkar. Kampanya yalnız adını taşıyan düğmeyle açılır; daha önce kampanyayı kapatmış kişiye sorulmaz, kapalı kalır. */
    const metin = a => (a.d.querySelector("#sheet") || {}).textContent || "", dg = a => [...a.d.querySelectorAll("#sheet .fs-foot .btn")].map(e => e.textContent).join("|"), ac_ = ne => a => tikla(a, '#sheet [data-push-ok="' + ne + '"]', 700);
    const IKI = "Fiyat ve kampanya bildirimlerini aç|Yalnız fiyat düşünce haber ver|Şimdi değil", TEK = "Haber ver|Şimdi değil";
    const ilk = async (izin, yap, yol, st) => {
      istek.length = 0; const cagri = [];
      const FM = { addListener: () => ({ remove() {} }), requestPermissions: async () => { cagri.push("izin"); return { receive: izin === "prompt" ? "granted" : "denied" }; }, checkPermissions: async () => ({ receive: izin === "ret" ? "prompt" : izin }), getToken: async () => ({ token: "tok" }), deleteToken: async () => {}, subscribeToTopic: async o => { cagri.push("+" + o.topic); }, unsubscribeFromTopic: async () => {} };
      const a = await ac(yol || "/", once(w => { w.DIPBU_TEST_BILILK = true; if (st) w.localStorage.setItem("ir-push", JSON.stringify(st)); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { FirebaseMessaging: FM } }; }));
      for (let n = 0; n < 40 && !a.d.querySelector("#bil-ilk"); n++) await bekle(100);
      const r = { var_: !!a.d.querySelector("#bil-ilk"), once: cagri.length, an: dg(a), tan: /tanıtım amaçlı/i.test(metin(a)) };
      if (yap) await yap(a, r, cagri);
      r.cagri = cagri.join(); r.st = JSON.parse(a.w.localStorage.getItem("ir-push") || "{}"); r.kay = istek.filter(i => i.y === "/bildirim/kayit").map(i => i.g).slice(-1)[0] || null; r.hata = a.hatalar.join(" · "); a.w.close(); return r;
    };
    const i1 = await ilk("prompt", ac_("fiyat"));
    bak("bildirim penceresi: telefonun sorusu ancak düğmeden sonra; 'Yalnız fiyat' kampanyayı kapalı bırakır", i1.var_ && i1.once === 0 && i1.an === IKI && i1.tan && /^izin,\+u_/.test(i1.cagri) && i1.st.ok === 1 && !i1.st.kam && !!i1.kay && i1.kay.fiyat === true && i1.kay.kampanya === false && !i1.kay.onay && !i1.st.kamO && !i1.hata, JSON.stringify(i1));
    const i2 = await ilk("prompt", ac_("hepsi"));
    bak("bildirim penceresi: büyük düğme ikisini birden açar, tanıtım olduğu basmadan önce yazar", i2.tan && i2.once === 0 && i2.st.ok === 1 && i2.st.kam === 1 && !!i2.kay && i2.kay.fiyat === true && i2.kay.kampanya === true && /pencere$/.test((i2.kay.onay || {}).m) && Math.abs(Date.now() - i2.kay.onay.t) < 6e4 && !i2.hata, JSON.stringify(i2));
    const favori = async (a, r) => { await tikla(a, a.d.querySelector('.pcard [data-like][aria-pressed="false"], .pcard [data-like]:not(.on)'), 400); r.an2 = dg(a); await ac_("fiyat")(a); };
    const i8 = await ilk("prompt", favori, "/", { ilk: 5, kap: 1, kam: 0 }), i9 = await ilk("prompt", favori, "/", { ilk: 5, kap: 1, kam: 1 });
    bak("bildirim penceresi: kampanyayı kapatmış kişiye sorulmaz, kapalı kalır; açık olanınki açık kalır", i8.an2 === TEK && i8.st.ok === 1 && !i8.st.kam && i9.an2 === TEK && i9.st.ok === 1 && i9.st.kam === 1 && !i8.hata && !i9.hata, JSON.stringify([i8, i9]));
    const i3 = await ilk("prompt", async (a, r, c) => { await tikla(a, "#sheet .btn[data-close-sheet]", 400); r.sessiz = !c.length; const b = () => a.d.querySelector('.pcard [data-like][aria-pressed="false"], .pcard [data-like]:not(.on)'); await tikla(a, b(), 400); r.hatirlat = dg(a) === IKI; await tikla(a, "#sheet .btn[data-close-sheet]", 400); await tikla(a, b(), 400); r.ucuncu = !!a.d.querySelector("[data-push-ok]"); });
    bak("ilk açılış izni: Şimdi değil telefon iznini harcamaz, ilk favoride bir kez daha sorulur, üçüncüsü yok", i3.sessiz && i3.hatirlat && !i3.ucuncu && !i3.cagri && !i3.hata, JSON.stringify(i3));
    const i4 = await ilk("ret", ac_("hepsi"));
    bak("ilk açılış izni: telefon izni reddedilirse açık görünmez ve yeniden sorulmaz", !i4.st.ok && !i4.st.kam && !!i4.st.sor && !i4.kay && !i4.hata, JSON.stringify(i4));
    const i5 = await ilk("denied"), i6 = await ilk("prompt", null, "/#/profil"), i7 = await ilk("prompt", null, "/", { ilk: 5 });
    bak("ilk açılış izni: izin kapalıyken, ana sayfa dışında ve ikinci açılışta çıkmaz", !i5.var_ && !i6.var_ && !i7.var_ && !i5.cagri && !i6.cagri, JSON.stringify([i5, i6, i7]));
    /* Karşılama: uygulamanın ilk açılışında bir kez, izin sorusundan önce; eski kullanıcıya, siteye ve bağlantıyla açılışa çıkmaz */
    const kars = async (plat, ls, yol, yap) => {
      const cagri = [], FM = { addListener: () => ({ remove() {} }), requestPermissions: async () => { cagri.push("izin"); return { receive: "granted" }; }, checkPermissions: async () => ({ receive: "prompt" }), getToken: async () => ({ token: "tok" }), deleteToken: async () => {}, subscribeToTopic: async () => {}, unsubscribeFromTopic: async () => {} };
      const a = await ac(yol, w => { w.DIPBU_TEST = {}; w.DIPBU_TEST_ONB = w.DIPBU_TEST_BILILK = true; w.localStorage.clear(); Object.keys(ls).forEach(k => w.localStorage.setItem(k, ls[k])); if (plat) w.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, Plugins: { FirebaseMessaging: FM } }; w.fetch = async () => { throw new Error("yok"); }; });
      const v = () => !!a.d.querySelector("[data-onb-gender]"), b = () => !!a.d.querySelector("#bil-ilk"), r = { var_: v() }; await bekle(2600); r.izinOnce = b();
      if (yap) { await tikla(a, yap, 500); r.sonra = v(); for (let n = 0; n < 40 && !b(); n++) await bekle(100); r.izin = b(); r.yol = a.w.location.hash; r.g = a.w.localStorage.getItem("ir-gender"); r.geri = a.w.history.length; }
      r.onb = a.w.localStorage.getItem("ir-onb"); r.hata = a.hatalar.join(" · "); a.w.close(); return r;
    };
    for (const pl of ["ios", "android"]) {
      const k = await kars(pl, { "ir-remote-data": "" }, "/", '[data-onb-gender="kadin"]');
      bak("karşılama (" + pl + "): önce karşılama, seçimden sonra ana sayfa, izin sorusu ondan sonra", k.var_ && !k.izinOnce && !k.sonra && k.izin && /k=kadin/.test(k.yol) && k.g === '"kadin"' && k.onb === "true" && !k.hata, JSON.stringify(k));
    }
    const kg = await kars("ios", {}, "/", '[data-finish="skip"]'), kb = await kars("ios", { "ir-onb": '"bek"', "ir-cihaz": '"c"' }, "/");
    bak("karşılama: Geç ile de geçilir; seçim yapılmadan kapatılırsa yeniden çıkar", kg.var_ && !kg.sonra && kg.izin && kg.onb === "true" && kb.var_ && kb.onb === '"bek"', JSON.stringify([kg, kb]));
    const ky = [await kars("ios", { "ir-like": "[]" }, "/"), await kars("android", { "ir-cihaz": '"c"' }, "/"), await kars("ios", { "ir-onb": "true" }, "/"), await kars("", {}, "/"), await kars("ios", {}, "/#/profil")];
    bak("karşılama: eski kullanıcıya, ikinci açılışta, sitede ve başka sayfayla açılışta çıkmaz", ky.every(x => !x.var_ && x.onb !== '"bek"' && !x.hata), JSON.stringify(ky));
    bak("bildirim (uygulama): Android iOS ile aynı", JSON.stringify(Object.assign({}, ozet.android, { plat: 0 })) === JSON.stringify(Object.assign({}, i, { plat: 0 })) && ozet.android.plat === "android" && i.plat === "ios" && !i.hata, JSON.stringify(ozet.android));
  } });
  /* Açık pencerede geri: önce yalnızca pencere kapanır, sayfa yerinde kalır (site: yol adresleri, uygulama: # adresleri).
     Kendinde gör: girişten önce ve sonra ne gerektiğini söyler (Plus ve avatar), ücretsiz jetondan söz etmez; giriş Mankende gör'ü başlatmaz. */
  bolum(45, async () => { {
    const tikla = async (t, sec, ms) => { const el = typeof sec === "string" ? t.d.querySelector(sec) : sec; if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 300); return true; };
    for (const uyg of [false, true]) {
      const ad = uyg ? "uygulama" : "site", sf = t => uyg ? t.w.location.hash.slice(1) : t.w.location.pathname + t.w.location.search;
      const t = await ac(uyg ? "/" : "/sepet", w => { w.localStorage.clear(); if (uyg) { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuGeri: { izin: async o => { w.__geri.push(o.acik); } } } }; w.__geri = []; w.__gor = []; w.webkit = { messageHandlers: { dipbuGeri: { postMessage: o => { w.__gor.push([o.y, o.h]); } } } };
        w.fetch = async u => { const p = path.join(ROOT, String(u).replace(/^https?:\/\/[^/]+\//, "").split("?")[0]), v = !/dipbu\.app\/api\/|dipbu-api\./.test(u) && fs.existsSync(p); return { ok: v, status: v ? 200 : 404, text: async () => v ? fs.readFileSync(p, "utf8") : "", json: async () => ({}) }; }; } });
      const pencere = () => !!t.d.getElementById("sheet"), geri = async () => { t.w.history.back(); await bekle(600); };
      if (uyg) { t.w.location.hash = "#/sepet"; await bekle(500); }
      await tikla(t, '#tabbar [data-tab="dipbu"]', 900); await t.durul();
      const liste = sf(t), n0 = t.w.history.length;
      // Yavaş makinede sabit süre yetmiyordu (2 Ocak 2027): pencerenin açılması ve kapanması beklenir, en çok 5 sn
      const olsun = async f => { for (let i = 0; i < 50 && !f(); i++) await bekle(100); return !!f(); };
      await tikla(t, "#app [data-fopen]", 400); const acik = await olsun(pencere); await geri(); await olsun(() => !pencere());
      bak("geri (" + ad + "): açık pencerede önce yalnızca pencere kapanır, sayfa aynı kalır", acik && !pencere() && sf(t) === liste && t.kart() > 0, sf(t));
      await tikla(t, "#app [data-fopen]", 400); await tikla(t, "#sheet [data-close-sheet]", 700);
      const kapandi = !pencere() && sf(t) === liste; await geri();
      bak("geri (" + ad + "): pencere düğmeyle kapanınca geri tek basışta önceki sayfaya", kapandi && sf(t) === "/sepet", sf(t));
      await tikla(t, '#tabbar [data-tab="dipbu"]', 900); await t.durul();
      const l2 = sf(t); await tikla(t, "#app [data-fopen]", 400); await tikla(t, "#sheet [data-close-sheet]", 5); await tikla(t, '#tabbar [data-tab="kategoriler"]', 900);
      const g1 = sf(t); await geri();
      bak("geri (" + ad + "): pencere kapanır kapanmaz sekme değişince sekme açılır, geri tek basışta listeye", /^\/kategoriler/.test(g1) && sf(t) === l2, g1 + " → " + sf(t));
      bak("geri (" + ad + "): JS hatası yok, geçmiş büyümüyor", t.hatalar.length === 0 && t.w.history.length <= n0 + 2, t.hatalar.join(" · ") + " " + n0 + " → " + t.w.history.length);
      if (uyg) {   // iPhone'da kenardan kaydırarak geri (DipbuGeri): yalnız gidilecek sayfa varken ve üstte pencere yokken açık
        const gor = t.w.__gor.filter(o => o[0] !== "hazir").map(o => o[0] + " " + o[1].split("?")[0]);
        bak("kenardan geri: sayfa görüntüsü ayrılınan sayfanın adresiyle istenir, geri gelinen sayfa çizilince haber verilir", gor[0] === "geri #/" && gor.every(x => /^(geri|simdi) #\//.test(x)) && gor.includes("simdi #/") && t.w.__gor.some(o => o[0] === "hazir"), gor.join(" · "));
        const izin = t.w.__geri; bak("kenardan geri: uygulama açılınca kapalı, gidilecek sayfa olunca açık", izin[0] === false && izin[1] === true, izin.join());
        t.w.location.hash = "#/marka/koton"; await bekle(700); await t.durul(); izin.length = 0; await tikla(t, "#app [data-fopen]", 400);
        const a1 = pencere() && izin.join(); await tikla(t, "#sheet [data-close-sheet]", 700); const a2 = izin.join();
        const tr = t.d.createElement("div"); tr.className = "tr"; t.d.body.appendChild(tr); await bekle(50); tr.remove(); await bekle(50);
        bak("kenardan geri: alt pencere ve yüz tarama açıkken kapalı, kapanınca yeniden açık", a1 === "false" && a2 === "false,true" && izin.join() === "false,true,false,true", a1 + " | " + a2 + " | " + izin.join());
      }
      t.w.close();
    }
    if (!katVar) return;
    const istek = [], HAKU = { plus: false, plusBitis: 0, odeme: true, jeton: 0, hediye: 0, uye: true, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: 0 }, foto: { kalan: 3, sinir: 3, yenilenme: 0 } };
    const hazir = depo => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); Object.entries(depo || {}).forEach(([k, v]) => w.localStorage.setItem(k, v)); w.localStorage.setItem("ir-consent", '"no"');
      let site; Object.defineProperty(w, "SITE", { configurable: true, get: () => site, set: v => { site = Object.assign(v, { uye: { google: "web-istemci.apps.googleusercontent.com", apple: "app.dipbu.web" } }); } });
      w.fetch = async (u, o) => { const y = String(u).replace(/^https?:\/\/[^/]+(\/api(?=\/))?/, "").split("?")[0], J = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
        if (y === "/manken") istek.push(y);
        if (y === "/uye/donus/sonuc") return J(200, { saglayici: "google", token: "sahte-belge", ad: "" });
        if (y === "/uye/giris") return J(200, { oturum: "oturum.y", uye: { ad: "Deneme", eposta: "deneme@example.com", saglayici: "google" }, yeni: true, hak: { hediye: 0, durum: HAKU } });
        if (y === "/uye/veri") return J(200, { veri: {}, surum: 0, uye: { ad: "Deneme", eposta: "deneme@example.com", saglayici: "google" } });
        return y === "/hak/durum" ? J(200, HAKU) : J(404, { hata: "yok" }); }; };
    const yazi = t => (t.d.getElementById("sheet") || {}).textContent || "";
    const t = await ac("/ai", hazir());
    await tikla(t, '[data-aigonder="Sade bir mezuniyet kombini"]', 200); await tikla(t, '[data-kurkim="kadin"]', 900); await t.durul();
    const dg = t.d.querySelector("[data-av-kendinde]");
    bak("Kendinde gör: herkese 2 jeton yazar, Plus yazmaz", !!dg && /Kendinde gör2 jeton/.test(dg.textContent) && !/Plus/.test(dg.textContent), dg && dg.textContent);
    await tikla(t, dg, 900);
    bak("Kendinde gör (girişsiz): yalnız kısa indirme ekranı, ücretsiz jeton vaat etmez", /^Dipbu'yu indirÇok yakında App Store ve Google Play'deTamam/.test(yazi(t)) && !/jeton/.test(yazi(t)) && !t.d.querySelector("#sheet [data-uye-giris]"), yazi(t));
    await tikla(t, "#sheet [data-av-giris]", 400);
    bak("Kendinde gör (girişsiz): giriş ekranı kısa: Plus istemez, haftalık jeton yazmaz", !!t.d.querySelector('#sheet [data-uye-giris="google"]') && /^Üye ol, ücretsiz jetonunu al/.test(yazi(t)) && !/pazartesi/i.test(yazi(t)) && !/Plus/.test(yazi(t)), yazi(t));
    { const H = t.w.DIPBU_TEST.hak, h = n => H.kaydet(Object.assign({}, HAKU, { hafta: { simdi: n, sonra: n } })), ac2 = async () => { await tikla(t, "#sheet [data-close-sheet]", 400); H.uyeOl(); await bekle(100); return yazi(t); };
      h(0); const y0 = await ac2(), a0 = H.uyeOlSatir(); h(4); const y4 = await ac2(), a4 = H.uyeOlSatir();
      bak("Pazartesi hediyesi 0 iken üye olmayana ücretsiz jeton vaat edilmez", /^Üye olApple|^Üye olGoogle/.test(y0) && !/ücretsiz/.test(y0 + a0) && /mankende gör/.test(a0) && /^Üye ol, ücretsiz jetonunu al/.test(y4) && /mankende ücretsiz gör/.test(a4), [y0, a0, y4, a4].join(" / ")); }
    const depo = {}; for (let i = 0; i < t.w.localStorage.length; i++) { const k = t.w.localStorage.key(i); depo[k] = t.w.localStorage.getItem(k); }
    const oturum = {}; for (let i = 0; i < t.w.sessionStorage.length; i++) { const k = t.w.sessionStorage.key(i); oturum[k] = t.w.sessionStorage.getItem(k); } t.w.close();   // aynı sekme: açık sohbet oturumda durur
    const e = await ac("/profil?giris=kendinde-testi", w => { hazir(depo)(w); Object.entries(oturum).forEach(([k, v]) => w.sessionStorage.setItem(k, v)); w.sessionStorage.setItem("ir-giris", "kendinde-testi"); w.sessionStorage.setItem("ir-giris-yol", "#/ai"); w.sessionStorage.setItem("ir-giris-is", "kendinde"); });
    for (let i = 0; i < 30 && !yazi(e); i++) await bekle(300);
    bak("Kendinde gör: girişten sonra Mankende gör başlamaz (jeton harcanmaz), avatarı yoksa indirme ekranı gelir", !!JSON.parse(e.w.localStorage.getItem("ir-uye") || "null") && istek.length === 0 && /^Dipbu'yu indirÇok yakında App Store ve Google Play'deTamam/.test(yazi(e)) && !e.d.querySelector("#sheet [data-av-giris]"), istek.length + " istek · " + yazi(e));
    bak("Kendinde gör: JS hatası yok", t.hatalar.concat(e.hatalar).length === 0, t.hatalar.concat(e.hatalar).join(" · ")); e.w.close();
    // Günün kombini sayfasında Kendinde gör (26 Aralık): Dipbu AI'daki kombine dokunmaz; girişten sonra aynı sayfada sürer
    const gk = await ac("/gunun-kombini/kadin", hazir()), gd = () => gk.d.querySelector(".gkp [data-av-kendinde]"); await tikla(gk, gd(), 900);
    bak("günün kombini, Kendinde gör (girişsiz): kısa indirme ekranı, istek gitmez", /Kendinde gör2 jeton/.test((gd() || {}).textContent || "") && /^Dipbu'yu indirÇok yakında App Store ve Google Play'deTamam/.test(yazi(gk)) && istek.length === 0, yazi(gk));
    await tikla(gk, "#sheet [data-av-giris]", 400); bak("günün kombini, Kendinde gör: giriş ekranı Plus istemez", !!gk.d.querySelector('#sheet [data-uye-giris="google"]') && /^Üye ol, ücretsiz jetonunu al/.test(yazi(gk)) && !/Plus/.test(yazi(gk)), yazi(gk)); gk.w.close();
    const g2 = await ac("/profil?giris=gk-testi", w => { hazir()(w); w.sessionStorage.setItem("ir-giris", "gk-testi"); w.sessionStorage.setItem("ir-giris-yol", "#/gunun-kombini/kadin"); w.sessionStorage.setItem("ir-giris-is", "gk:kadin"); });
    for (let i = 0; i < 30 && !yazi(g2); i++) await bekle(300);
    bak("günün kombini, Kendinde gör: girişten sonra aynı sayfada kaldığı yerden sürer", /gunun-kombini\/kadin/.test(g2.w.location.pathname + g2.w.location.hash) && /^Dipbu'yu indirÇok yakında App Store ve Google Play'deTamam/.test(yazi(g2)) && !g2.d.querySelector("#sheet [data-av-giris]"), g2.w.location.pathname + " " + yazi(g2)); g2.w.close();
  } });
  /* Açık pencere aşağı çekilince kapanır; az çekince, yana ya da yukarı kaydırınca ve içeriği aşağı kaydırılmışken kapanmaz.
     Pencere çekilirken arkadaki liste yenilenmez. */
  bolum(10, async () => { {
    const t = await ac("/", w => { w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); });
    const dk = (el, tur, n) => { const e = new t.w.Event(tur, { bubbles: true, cancelable: true }); e.touches = n ? [{ clientX: n[0], clientY: n[1] }] : []; el.dispatchEvent(e); return e.defaultPrevented; };
    const acP = async () => { if (!t.d.getElementById("sheet")) { t.d.querySelector("#app [data-fopen]").dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(300); }
      const s = t.d.querySelector("#sheet .sheet"); Object.defineProperty(s, "offsetHeight", { configurable: true, get: () => 700 }); return s; };
    const cek = async (el, yol, ms) => { dk(el, "touchstart", yol[0]); let tuttu = false; for (const n of yol.slice(1)) { tuttu = dk(el, "touchmove", n) || tuttu; await bekle(ms); } dk(el, "touchend"); await bekle(700); return (t.d.getElementById("sheet") ? "açık" : "kapalı") + (tuttu ? "+" : ""); };
    const n0 = t.w.history.length, asagi = (y, k) => Array.from({ length: k + 1 }, (_, i) => [100, 100 + y * i / k]);
    let s = await acP(); const az = await cek(s.querySelector("h2"), asagi(70, 4), 120), yerinde = s.style.transform === "" && t.d.querySelector("#sheet .sheet-back").style.opacity === "";
    const yana = await cek(s.querySelector("h2"), [[100, 100], [140, 110], [260, 300]], 20), yukari = await cek(s.querySelector("h2"), [[100, 300], [100, 280], [100, 500]], 20);
    const ic = s.querySelector(".fs-body") || s; ic.scrollTop = 80; const kaymis = await cek(ic.querySelector("button") || ic, asagi(300, 6), 20); ic.scrollTop = 0;
    bak("aşağı çekme: az çekince yerine döner; yana, yukarı ve kaydırılmış içerikte pencere oynamaz", az === "açık+" && yerinde && yana === "açık" && yukari === "açık" && kaymis === "açık", [az, yerinde, yana, yukari, kaymis].join(" "));
    const hizli = await cek(s.querySelector("h2"), asagi(160, 5), 16); s = await acP(); const uzun = await cek(s.querySelector("h2"), asagi(420, 6), 120);
    bak("aşağı çekme: hızlı çekince ve uzun çekince kapanır, geçmişte kayıt kalmaz", hizli === "kapalı+" && uzun === "kapalı+" && !t.d.body.classList.contains("sheet-open") && t.w.history.length <= n0 + 1 && !(t.w.history.state && t.w.history.state.pencere), hizli + " " + uzun + " " + n0 + "→" + t.w.history.length);
    bak("aşağı çekme: arkadaki liste yenilenmez, JS hatası yok", !/yenilendi/.test((t.d.getElementById("toast") || {}).textContent || "") && t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  } });
  // Ürün sayfasında kullanıcı dokunmadan hiçbir beden seçili görünmez; ekranda seçili olan beden ile sepete giren aynıdır
  /* Yönetim → Test (assets/denetim.js): sitenin kuralıyla denetimin kuralı aynı ürünleri bulur; bozulan her şey yakalanır.
     Günün verisindeki bir kusur yayını durdurmasın diye verinin kendisi değil, denetimin davranışı denenir. */
  bolum(20, async () => { {
    const x = await ac("/dipbu?k=all"), w = x.w; w.eval(fs.readFileSync(path.join(ROOT, "assets/denetim.js"), "utf8")); const D = w.DENETIM, an = () => Date.now();
    const yaz = l => l.map(r => r.ad + ": " + r.bul.map(b => b.yazi + " " + b.n + " " + b.ornek.map(o => o.ad).slice(0, 2).join(" ; ")).join(", ")).join(" | ");
    const s1 = await D.sayfa(w, an); bak("site testi: onaylı, son 24 saat ve bütün kategori sayfaları denetimin kuralıyla aynı", s1.length === 2 && s1.every(r => r.durum === "iyi"), yaz(s1));
    await (async () => { const a = w.document.createElement("a"); a.href = "#/dipbu?k=all&d=1"; w.document.body.appendChild(a); a.click(); a.remove(); await bekle(800); })();
    const [k1, k2] = [...w.document.querySelectorAll(".pcard[data-pu]")].map(k => w.DEALS.find(d => d.u === k.dataset.pu)); bak("site testi: onaylı sayfada kart var", k1 && k2);
    if (k1 && k2) { const e1 = Object.assign({}, k1), e2 = Object.assign({}, k2); k1.now += 700; k1.bp = 0; k1.r30 = k1.now * 2; k1.tk = 9; k2.r30 = k2.onc = 0;
      const s2 = await D.sayfa(w, an), t = yaz(s2); Object.assign(k1, e1); Object.assign(k2, e2); bak("site testi: ekranda yanlış fiyat ve onaysız ürün yakalanır", /Kartta yazan fiyat/.test(t) && /olmaması gereken ürün/.test(t), t); }
    if (katVar) {
      const yukle = f => { const y = path.join(KAT, f); if (fs.existsSync(y)) w.eval(fs.readFileSync(y, "utf8")); return fs.existsSync(y); };
      if (yukle("index.js") && yukle("suzgec.js") && yukle("adlar.js")) {
        const A = ["DEALS", "PRODUCT_SEEN", "PRODUCTS_SEEN_AT", "BRANDS", "PRODUCTS", "IMG_OK", "KATSUZ", "KATINDEX", "KATAD"], HAM = {}; A.forEach(k => { HAM[k] = JSON.stringify(w[k]); });
        const kop = (...k) => { const o = {}; A.forEach(a => { o[a] = k.includes(a) ? JSON.parse(HAM[a]) : w[a]; }); return o; }, son = Math.max(...Object.values(w.PRODUCT_SEEN).map(v => Date.parse(v + ":00+03:00"))), t0 = son + 36e5;
        const say = (l, yazi) => l.reduce((n, r) => n + r.bul.filter(b => b.yazi.startsWith(yazi)).reduce((a, b) => a + (b.n || 1), 0), 0), temel = D.veri(kop(), t0);
        bak("site testi: sekiz başlık, hepsinde özet var", temel.length === 8 && temel.every(r => r.ozet && r.ad), temel.map(r => r.ad + ": " + r.ozet).join(" | "));
        const dene = (ad, yazi, k, boz, t) => { const o = kop(...k); boz(o); const l = D.veri(o, t || t0), a = say(temel, yazi), b = say(l, yazi); bak("site testi yakalar: " + ad, b > a, a + " → " + b + " · " + yaz(l).slice(0, 300)); };
        const ES = o => { for (const s in o.KATSUZ.m) for (const r of o.KATSUZ.m[s].r) if (r[5] >= 0 && r[3]) return [o.DEALS[r[5]], r, s]; }, ON = o => o.DEALS.find(d => D.onayli(d)), S0 = Object.keys(w.PRODUCT_SEEN)[0];
        dene("mağaza 14 saattir okunmadı", "Mağaza okunamıyor", ["PRODUCT_SEEN"], o => { o.PRODUCT_SEEN[S0] = "2026-01-01T10:00"; });
        dene("hiçbir şey okunmadı", "Hiçbir mağaza", [], () => {}, son + 40 * 36e5);
        dene("dip fiyat bugünküden yüksek", "Ölçtüğümüz en düşük", ["DEALS"], o => { ON(o).dip = 1e6; });
        dene("onaylı ürün kalmadı", "Onaylı ürün kalmamış", ["DEALS"], o => { o.DEALS.forEach(d => { d.r30 = d.onc = 0; }); });
        dene("eski düşüş bugün düştü sanılır", "24 saat içinde yazıyor", ["DEALS"], o => { const d = ON(o); d.dz = t0 / 6e4 - 60; d.dd = 9; });
        dene("düşüş saati gelecekte", "Düşüş saati gelecekte", ["DEALS"], o => { ON(o).dz = t0 / 6e4 + 600; });
        dene("fiyat iki listede farklı", "Fiyat iki listede", ["DEALS"], o => { ES(o)[0].now += 100; });
        { const SP = (o, ek) => { const [d, r] = ES(o); d.et = d.now + 100; r[9] = d.now; r[0] = d.et; r[1] = 0; if (ek) ek(d, r); };
          const o = kop("DEALS", "KATSUZ"); SP(o); const f = l => say(l, "Fiyat iki listede") + say(l, "Sepetten önceki"); bak("site testi: 'Sepette' fiyatı iki listede aynıysa sorun sayılmaz", f(D.veri(o, t0)) <= f(temel), f(temel) + " → " + f(D.veri(o, t0)));
          dene("sepetteki fiyat iki listede farklı", "Fiyat iki listede", ["DEALS", "KATSUZ"], o => SP(o, (d, r) => { r[9] += 5; }));
          dene("sepetten önceki fiyat farklı", "Sepetten önceki", ["DEALS", "KATSUZ"], o => SP(o, (d, r) => { r[0] += 5; })); }
        dene("eski fiyat düşük", "Eski fiyat", ["KATSUZ"], o => { const r = ES(o)[1]; r[1] = r[0] - 1; });
        dene("aynı ürün iki kez", "Aynı ürün listede", ["DEALS"], o => { o.DEALS[1] = Object.assign({}, o.DEALS[0]); });
        dene("stokta olmayan ürün indirimde", "Mağazanın listesinde artık yok", ["KATSUZ"], o => { ES(o)[1][5] = -1; });
        dene("tükenmiş beden", "Tükenmiş beden", ["KATSUZ", "DEALS"], o => { const [d, r] = ES(o); r[3] = "M"; d.sz = ["M", "L"]; });
        dene("bedeni olmayan giyim", w.BRANDS.koton.name + ", bedeni", ["KATSUZ"], o => { const m = o.KATSUZ.m.koton; let i = 0; for (const e of m.p) { if (e[0] === "elbise") { m.r[i][3] = "STD"; return; } i += e[2]; } });
        dene("kategori sayısı tutmuyor", "Kategoride yazan sayı", ["KATINDEX"], o => { o.KATINDEX.m.koton.elbise++; });
        dene("sitede olmayan kategori", "Sitede karşılığı olmayan", ["KATINDEX"], o => { o.KATINDEX.m.koton.uzay = 5; });
        dene("ürün iki listede farklı kategoride", "Ürün iki listede farklı", ["DEALS"], o => { const d = ES(o)[0]; d.p = d.p === "taki" ? "elbise" : "taki"; });
        dene("adı başka kategoriyi söylüyor", "Adı başka", ["KATAD"], o => { const m = w.KATSUZ.m.koton; let i = 0; for (const e of m.p) { if (e[0] === "elbise") { o.KATAD.m.koton[i] = "Siyah Kadın Sneaker"; return; } i += e[2]; } });
        dene("kazanç bağlantısı yok", "Satıştan kazanç", ["DEALS"], o => { delete o.DEALS[0].aff; });
        const ds = await D.dosya(w, async u => fs.existsSync(path.join(KAT, u.slice(13)))), eks = await D.dosya(w, async u => !/koton-elbise\.js/.test(u)); bak("site testi: ürün dosyaları bulunur, eksik dosya yakalanır", ds[0].durum === "iyi" && eks[0].durum === "sorun" && eks[0].bul[0].n === 1, yaz(ds) + yaz(eks));
      } else bak("site testi: süzgeç dizini hazır", !process.env.CI, "suzgec.js ya da adlar.js yok");
    }
    { let n = 0; const k = await D.dosya({ KATINDEX: { m: { a: { b: 1 } } } }, async () => ++n > 2); bak("site testi: kopan istek yeniden denenir, dosya eksik sayılmaz", k[0].durum === "iyi" && n === 3, n); }
    bak("site testi: ev terliği, takım elbise, cüzdan yanlış kategori sayılmaz; kazak pantolonda sayılır", !D.yanlisKategori("Gri Ev Terliği", "pijama") && !D.yanlisKategori("Slim Takım Elbise", "takim") && !D.yanlisKategori("Deri Cüzdan", "aksesuar") && !D.yanlisKategori("Örme Pantolon", "pijama") && !D.yanlisKategori("Tül Babet", "corap") && D.yanlisKategori("Kadın Kazak", "pantolon") === "triko");
    { const h = x.hatalar.filter(m => !/Could not load/.test(m)); bak("site testi: sayfa hatası yok", !h.length, h.join(" | ")); }; w.close();
  } });
  bolum(12, async () => { {
    const w0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(w0);
    const u = (w0.DEALS || []).find(x => x.c !== "evtekstil" && (x.sz || []).length >= 3 && x.sz.includes("M") && x.sz.includes("L"));
    bak("beden seçimi: denenecek ürün var", !!u); if (!u) return;
    const t = await ac("/", w => { w.localStorage.clear(); w.localStorage.setItem("ir-taste", JSON.stringify({ c: {}, b: {}, z: { "g:M": 5 }, f: [], t: Date.now() })); w.DIPBU_TEST = {}; w.Element.prototype.scrollIntoView = () => {}; });
    const tik = async e => { if (e) e.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(300); };
    t.w.history.pushState(null, "", "/dipbu?p=" + t.w.DIPBU_TEST.bil.pidOf(u.u)); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); await bekle(900);
    const on = () => [...t.d.querySelectorAll("#it-sz [data-item-sz].on")].map(b => b.dataset.itemSz).join(), dug = () => (t.d.querySelector("#app [data-item-add]") || {}).textContent, sep = () => JSON.parse(t.w.localStorage.getItem("ir-cart") || "[]").map(c => c.sz).join();
    bak("beden seçimi: sık seçilen beden seçili görünmez, yalnızca adı yazar; düğme Beden seç", !!t.d.getElementById("it-sz") && on() === "" && /Sık seçtiğin: M/.test(t.d.getElementById("it-sz").textContent) && /seç/.test(dug()), on() + " · " + dug());
    await tik(t.d.querySelector("#app [data-item-add]"));
    bak("beden seçimi: seçmeden sepete girmez", sep() === "");
    await tik(t.d.querySelector('[data-item-sz="L"]')); const o1 = on(), d1 = dug(); await tik(t.d.querySelector("#app [data-item-add]"));
    bak("beden seçimi: dokunulan beden seçili görünür ve sepete aynısı girer", o1 === "L" && d1 === "Sepete ekle" && sep() === "L", [o1, d1, sep()].join(" · "));
    await tik(t.d.querySelector('[data-item-sz="L"]'));
    bak("beden seçimi: seçili bedene yeniden dokununca seçim kalkar", on() === "" && /seç/.test(dug()), on() + " · " + dug());
    bak("beden seçimi: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · ")); t.w.close();
  } });
  /* Aynı ürünün daha ucuzu başka mağazadaysa (tools/feed/ayni.js) pahalısı listelerde görünmez; favoride, sepette, kombinde ve
     bağlantıda çalışır. Katalogdan bir ürün gizlenmiş gibi yapılır: dosyasından, sayımdan ve süzgeç dizininden çıkar, gizli.js'e girer. */
  bolum(25, async () => { if (katVar) {
    const oku = f => { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(w); return w; }, I = oku("index.js").KATINDEX, dw = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(dw);
    const dipte = new Set((dw.DEALS || []).map(x => x.u)); let S = "", P = "", D = null, no = -1;
    for (const s of Object.keys(I.m).filter(k => fs.existsSync(path.join(ROOT, "data/detay", k + ".js")))) for (const p of ["gomlek", "bluz", "triko"]) { if (no >= 0 || !(I.m[s][p] > 20) || ((I.k || {})[s] || {})[p] > 1) continue;
      const d = oku(s + "-" + p + ".js").KATALOG[s + "|" + p], j = d.r.findIndex(a => a[4] && a[5] === "k" && (a[6] || []).includes("M") && !a[10] && !dipte.has(d.ub + a[3])); if (j >= 0) { S = s; P = p; D = d; no = j; } }
    bak("gizlenen ürün: denenecek ürün var", no >= 0); if (no < 0) return;
    const X = D.r[no], U = D.ub + X[3], ad = X[0], K = S + "|" + P, ayni = o => JSON.parse(JSON.stringify(o));
    const I2 = ayni(I), D2 = ayni(D); D2.r.splice(no, 1); I2.m[S][P]--; I2.gz = 1; if (I2.t && I2.t[S] && I2.t[S][P]) I2.t[S][P]--;
    SAHTE.set("index.js", "window.KATINDEX = " + JSON.stringify(I2) + ";"); SAHTE.set(S + "-" + P + ".js", "(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(K) + "] = " + JSON.stringify(D2) + ";");
    SAHTE.set("gizli.js", "window.KATGIZLI = " + JSON.stringify({ [K]: Object.assign({}, D, { r: [X] }) }) + ";");
    if (fs.existsSync(path.join(KAT, "suzgec.js"))) { const Z = oku("suzgec.js").KATSUZ, m = Z.m[S]; let b = 0; for (const e of m.p) { if (e[0] === P) { m.r.splice(b + no, 1); e[2]--; break; } b += e[2]; } Z.n--; SAHTE.set("suzgec.js", "window.KATSUZ = " + JSON.stringify(Z) + ";"); }
    const snap = { [U]: { s: S, b: X[7], n: ad, now: X[1], old: X[2] || X[1], p: P, g: ["kadin"], img: D.ib + X[4], sz: X[6], aff: "", seen: "", kat: 1 } };
    const kur = ek => w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); Object.entries(ek || {}).forEach(([k, v]) => w.localStorage.setItem(k, JSON.stringify(v))); w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) }); };
    const var_ = t => [...t.d.querySelectorAll(".pcard")].some(a => a.dataset.pu === U), hata = [];
    try {
      const m = await ac("/marka/" + S + "?u=" + P, kur()); bak("gizlenen ürün: mağaza sayfasında yok, dosyası istenmiyor", !var_(m) && !m.istenen.includes("gizli.js"), m.kart() + " kart"); hata.push(...m.hatalar); m.w.close();
      const f = await ac("/favoriler", kur({ "ir-like": [U], "ir-katsnap": snap })); bak("gizlenen ürün: favorilerde güncel fiyatıyla duruyor", var_(f) && !/artık listede değil/.test(f.d.getElementById("app").textContent), f.d.getElementById("app").textContent.slice(0, 120)); hata.push(...f.hatalar); f.w.close();
      const f2 = await ac("/favoriler", kur({ "ir-like": [U] })); bak("gizlenen ürün: küçük kopyası olmayan favori de bulunuyor", var_(f2)); hata.push(...f2.hatalar); f2.w.close();
      const c = await ac("/sepet", kur({ "ir-cart": [{ u: U, sz: "M", n: ad }] })), ct = c.d.getElementById("app").textContent; bak("gizlenen ürün: sepette satın alınabilir", ct.includes(ad) && !/stokta (değil|görünmüyor)|artık listede/i.test(ct), ct.slice(0, 200)); hata.push(...c.hatalar);
      const id = c.w.DIPBU_TEST.bil.pidOf(U); c.w.close();
      const b = await ac("/dipbu?p=" + id + "&mz=" + S + "&kt=" + P, kur()); bak("gizlenen ürün: paylaşılan bağlantısı açılıyor", (b.d.querySelector(".it-name") || {}).textContent === ad, b.d.getElementById("app").textContent.slice(0, 100)); hata.push(...b.hatalar); b.w.close();
      const b2 = await ac("/dipbu?p=" + id, kur()); bak("gizlenen ürün: yalnız kimlikli eski bağlantı da açılıyor", (b2.d.querySelector(".it-name") || {}).textContent === ad); hata.push(...b2.hatalar); b2.w.close();
      const y = await ac("/dipbu?p=olmayan123", kur()); bak("gizlenen ürün: gerçekten olmayan ürün \"artık listede yok\" der, yüklenirken kalmaz", /artık listede yok/.test(y.d.getElementById("app").textContent)); hata.push(...y.hatalar); y.w.close();
      const kod = Buffer.from(JSON.stringify({ c: "kadin", s: [[P, ad.toLocaleLowerCase("tr-TR"), "", U, S]] }), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const a = await ac("/ai?kombin=" + kod, kur()); bak("gizlenen ürün: kombindeki parça aynı ürün kalıyor", [...a.d.querySelectorAll(".pano .pcard")].some(k => k.dataset.pu === U) && !/satışta değil/.test(a.d.getElementById("app").textContent), (a.d.querySelector(".pano") || a.d.getElementById("app")).textContent.slice(0, 160)); hata.push(...a.hatalar); a.w.close();
      bak("gizlenen ürün: JS hatası yok", !hata.length, hata.join(" · "));
    } finally { SAHTE.clear(); }
  } });
  /* Açık kalan uygulama ya da sekme (veriBak): ekrana dönülünce yeni okuma varsa fiyat değişir, tükenen ürün ve beden favoriden ve sepetten düşer */
  bolum(6, async () => {
    const ham = fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"), W0 = {}; new Function("window", ham)(W0); const say = {}; W0.DEALS.forEach(x => { say[x.n] = (say[x.n] || 0) + 1; });
    const uyg = W0.DEALS.filter(x => x.sz && x.sz.length > 1 && x.now > 300 && !x.bp && !/["\\&'<]/.test(x.n) && say[x.n] === 1).slice(0, 3), [A, B, C] = uyg; bak("açık kalan ekran: denenecek ürün var", uyg.length === 3); if (uyg.length < 3) return;
    const iso = d => new Date(d + 108e5).toISOString().slice(0, 16), an = Date.parse(W0.PRODUCTS_SEEN_AT + ":00+03:00") + 12 * 36e5, yeniF = B.now - 101;
    const satir = x => { const i = ham.indexOf(', n:' + JSON.stringify(x.n) + ','), a = ham.lastIndexOf("\n", i) + 1; return ham.slice(a, ham.indexOf("\n", i)); };
    const yeni = ham.replace(satir(A) + "\n", "").replace(satir(B), satir(B).replace("now:" + B.now + ",", "now:" + yeniF + ",")).replace(satir(C), satir(C).replace("sz:" + JSON.stringify(C.sz), "sz:" + JSON.stringify(C.sz.slice(1)))).replace(/PRODUCTS_SEEN_AT = "[^"]+"/, 'PRODUCTS_SEEN_AT = "' + iso(an) + '"');
    let ileri = 0, istek = 0;
    const t = await ac("/favoriler", w => { w.localStorage.clear(); w.localStorage.setItem("ir-like", JSON.stringify([A.u, B.u, C.u])); w.localStorage.setItem("ir-cart", JSON.stringify([{ u: A.u, sz: A.sz[0], n: A.n }, { u: B.u, sz: B.sz[0] }, { u: C.u, sz: C.sz[0] }]));
      const D = w.Date; w.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + ileri); } static now() { return D.now() + ileri; } };
      w.fetch = async u => { if (/yenileme\.json/.test(String(u))) { istek++; return { ok: true, status: 200, json: async () => ({ at: new Date(an).toISOString() }) }; } throw new Error("yok"); }; });
    const pu = () => [...t.d.querySelectorAll(".pcard")].map(e => e.dataset.pu), don = () => t.d.dispatchEvent(new t.w.Event("visibilitychange")), rozet = () => (t.d.getElementById("cart-badge") || {}).textContent;
    const once = pu(), r0 = rozet(); don(); await bekle(300); const erken = istek; SAHTE.set("/data/products.js", yeni);
    // Yeni yayında tükenen ürün mağazanın dosyasında da yoktur (ana listede olmayan ürün artık orada aranıyor)
    if (katVar) fs.readdirSync(KAT).filter(f => f.startsWith(A.s + "-")).forEach(f => { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(w); Object.entries(w.KATALOG || {}).forEach(([k, d]) => { const r = (d.r || []).filter(e => d.ub + e[3] !== A.u); if (r.length !== (d.r || []).length) SAHTE.set(f, "(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(k) + "] = " + JSON.stringify(Object.assign({}, d, { r })) + ";"); }); });
    try { ileri = 11 * 6e4; don(); for (let i = 0; i < 40 && t.w.PRODUCTS_SEEN_AT !== iso(an); i++) await bekle(250); await t.durul(); for (let i = 0; i < 80 && !/artık listede değil/.test(t.d.getElementById("app").textContent); i++) await bekle(250); } finally { SAHTE.clear(); }
    const kart = u => t.d.querySelector('.pcard[data-pu="' + u + '"]'), rakam = s => String(s).replace(/[^\d,]/g, "");
    bak("açık kalan ekran: ilk 10 dakikada yeniden sorulmaz, sonra bir kez sorulur", erken === 0 && istek === 1, erken + " " + istek);
    bak("açık kalan ekran: tükenen ürün favoriden düşer, öbürleri kalır", once.length === 3 && pu().length === 2 && !kart(A.u) && /artık listede değil/.test(t.d.getElementById("app").textContent), once.length + " → " + pu().length);
    bak("açık kalan ekran: fiyat yerinde değişir", !!kart(B.u) && rakam(kart(B.u).textContent).includes(rakam(yeniF.toLocaleString("tr-TR"))), kart(B.u) && kart(B.u).textContent.slice(0, 120) + " beklenen " + yeniF);
    bak("açık kalan ekran: tükenen ürün ve tükenen beden sepette satılmaz sayılır", r0 === "3" && rozet() === "1", r0 + " → " + rozet());
    bak("açık kalan ekran: JS hatası yok", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
  });
  /* Anlık fiyat ve stok (anlSor): ürün açılınca mağazanın sayfasındaki fiyat, beden ve tükenmişlik her yerde geçerli olur; okunamazsa hiçbir şey değişmez */
  bolum(8, async () => {
    const W0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(W0); const olcu = /^((1[6-9]|[2-5]\d)|x{0,2}[sl]|m)$/i;
    const uyg = W0.DEALS.filter(x => /^(koton|gap|hatemoglu|hotic|jeanslab|slazenger|sportive|columbia)$/.test(x.s) && x.sz && x.sz.length > 2 && x.sz.every(b => olcu.test(b)) && x.now > 300 && x.old > x.now + 300 && !x.bp).slice(0, 5), [A, B, C, D, E] = uyg;
    bak("anlık fiyat: denenecek ürün var", uyg.length === 5); if (uyg.length < 5) return;
    const yeni = A.now + 137, istek = [], cvp = u => u === A.u ? { t: Date.now(), now: yeni, old: 0, stok: true, sz: A.sz.slice(1) } : u === B.u ? { t: Date.now(), now: B.now, stok: false, sz: [] } : u === C.u ? { t: Date.now(), yok: 1 } : u === E.u ? { t: Date.now(), now: E.now + 200, bp: E.now, old: 0, stok: true, sz: [] } : { bos: "veri" };
    const t = await ac("/favoriler", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-like", JSON.stringify([A.u, B.u, C.u, D.u])); w.localStorage.setItem("ir-cart", JSON.stringify([A, B, C, D].map(x => ({ u: x.u, sz: x.sz[0], n: x.n }))));
      w.fetch = async u => { const m = /\/anlik\?m=([a-z]+)&u=(.+)$/.exec(String(u)); if (!m) throw new Error("yok"); const a = decodeURIComponent(m[2]); istek.push(a); return { ok: true, status: 200, json: async () => cvp(a) }; }; });
    const yol = y => { t.w.history.pushState(null, "", y); t.w.dispatchEvent(new t.w.PopStateEvent("popstate")); }, git = async x => { yol("/dipbu?p=" + t.w.DIPBU_TEST.bil.pidOf(x.u)); await bekle(300); await t.durul(); }, M = () => t.d.getElementById("app").textContent, rozet = () => (t.d.getElementById("cart-badge") || {}).textContent, rakam = s => String(s).replace(/[^\d,]/g, ""), dug = () => t.d.querySelector(".it-bar .it-sep");
    const r0 = rozet(), bos0 = istek.length;
    await git(D); const dF = rakam((t.d.querySelector(".it-price b") || {}).textContent), dMetin = M();
    bak("anlık fiyat: yalnızca ürün açılınca sorulur", bos0 === 0 && istek.length === 1, bos0 + " " + istek.length);
    bak("anlık fiyat: okunamayan üründe fiyat ve listenin saati aynı kalır", dF === rakam(D.now.toLocaleString("tr-TR")) && !/mağazanın sayfasından/.test(dMetin) && !dug().disabled, dF + " beklenen " + D.now);
    await git(A); bak("anlık fiyat: ürün sayfasında mağazanın fiyatı ve okuma saati yazar", rakam((t.d.querySelector(".it-price b") || {}).textContent) === rakam(yeni.toLocaleString("tr-TR")) && /\d\d:\d\d, mağazanın sayfasından/.test(M()), (t.d.querySelector(".it-price") || {}).textContent + " beklenen " + yeni);
    bak("anlık fiyat: tükenen beden düşer, kalan bedenler durur", [...t.d.querySelectorAll("[data-item-sz]")].map(b => b.dataset.itemSz).sort().join() === A.sz.slice(1).sort().join());
    await git(B); bak("anlık fiyat: tükenen ürün sepete eklenemez", !!dug() && dug().disabled && /tükendi/.test(dug().textContent), dug() && dug().outerHTML);
    await git(C); bak("anlık fiyat: mağazadan kalkan ürün sepete eklenemez", !!dug() && dug().disabled);
    await git(E); bak("anlık fiyat: yalnız sepette geçerli tutar \"Sepette\" diye yazar, ödenecek tutar değişmez", /Sepette/.test((t.d.querySelector(".it-bk") || {}).textContent) && rakam((t.d.querySelector(".it-bk b") || {}).textContent) === rakam(E.now.toLocaleString("tr-TR")) && rakam((t.d.querySelector(".it-price .pl") || {}).textContent) === rakam((E.now + 200).toLocaleString("tr-TR")), (t.d.querySelector(".it-main") || {}).textContent.slice(0, 200));
    { const takip = () => (t.d.querySelector(".it-track") || {}).textContent || "";   // takip kutusu: fiyat az önce değiştiyse eskisi en düşük olarak kalır, "gündür aynı" yazmaz
      await git(A); bak("anlık fiyat: zamlanan üründe \"en düşüğü\" ve \"gündür aynı\" yazmaz", !/şu anki fiyat en düşüğü|gündür aynı/.test(takip()) && (!(A.tk >= 1) || /en düşük: /.test(takip())), takip().slice(0, 200)); }
    const n1 = istek.length; await git(A); bak("anlık fiyat: aynı ürün hemen yeniden sorulmaz", istek.length === n1);
    yol("/favoriler"); await bekle(300); await t.durul(); const pu = [...t.d.querySelectorAll(".pcard")].map(e => e.dataset.pu);
    bak("anlık fiyat: tükenen ve kalkan ürün favoriden düşer, yeni fiyat orada da yazar", !pu.includes(B.u) && !pu.includes(C.u) && pu.includes(D.u) && rakam((t.d.querySelector('.pcard[data-pu="' + A.u + '"]') || {}).textContent).includes(rakam(yeni.toLocaleString("tr-TR"))), pu.length + " kart");
    bak("anlık fiyat: tükenen ürün ve beden sepette satılmaz sayılır", r0 === "4" && rozet() === "1", r0 + " → " + rozet());
    bak("anlık fiyat: JS hatası yok", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
  });
  /* Mağazada tükendiği görülen ürün (Worker /anlik?tuk=1) kimsede listelenmez; mağazanın listesi daha yeniyse sayılmaz */
  bolum(6, async () => {
    const W0 = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))(W0); const L = W0.DEALS.filter(x => /^(koton|gap|hatemoglu|slazenger)$/.test(x.s) && x.sz && x.sz.length > 1 && x.now > 300 && x.old > x.now + 300 && !x.bp).slice(0, 3), [A, B, C] = L;
    bak("tükenenler: denenecek ürün var", L.length === 3); if (L.length < 3) return; let sor = 0;
    const t = await ac("/favoriler", w => { w.localStorage.clear(); w.localStorage.setItem("ir-like", JSON.stringify(L.map(x => x.u)));
      w.fetch = async u => { if (!/\/anlik\?tuk=1$/.test(String(u))) throw new Error("yok"); sor++; return { ok: true, status: 200, json: async () => ({ l: [[A.u, Date.now()], [B.u, 1e12], ["https://baska", Date.now()]] }) }; }; });
    await bekle(3200); await t.durul(); const pu = [...t.d.querySelectorAll(".pcard")].map(e => e.dataset.pu);
    bak("tükenenler: açılışta bir kez alınır", sor === 1, sor); bak("tükenenler: tükenen ürün düşer; listeden eski okuma ve öbür ürünler etkilenmez", !pu.includes(A.u) && pu.includes(B.u) && pu.includes(C.u), pu.length + " kart");
    bak("tükenenler: JS hatası yok", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
  });
  /* Yalnız sepette geçerli fiyat (et; tools/feed/sepette.js): listedeki kartta da "Sepette" yazar, ödenecek tutar ve yüzde değişmez */
  bolum(4, async () => {
    const ham = fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"), W0 = {}; new Function("window", ham)(W0);
    const A = W0.DEALS.find(x => x.s === "ms" && !x.et && !(x.r30 > x.now) && !(x.onc > x.now) && x.old > x.now + 300); bak("sepette geçerli fiyat: denenecek ürün var", !!A); if (!A) return;
    const i = ham.indexOf(", u:" + JSON.stringify(A.u)), b = ham.lastIndexOf("\n", i) + 1, satir = ham.slice(b, ham.indexOf("\n", i)), et = A.now + 120, kart = async veri => { SAHTE.set("/data/products.js", veri); try { const t = await ac("/favoriler", w => { w.localStorage.clear(); w.localStorage.setItem("ir-like", JSON.stringify([A.u])); }); const k = t.d.querySelector(".pcard"), o = { m: k ? k.textContent : "", s: k && k.querySelector(".pbk b") ? k.querySelector(".pbk b").textContent : "", l: k && k.querySelector(".pl") ? k.querySelector(".pl").textContent : "", y: k && k.querySelector(".pct") ? k.querySelector(".pct").textContent : "", h: t.hatalar }; t.w.close(); return o; } finally { SAHTE.delete("/data/products.js"); } };
    const once = await kart(ham), son = await kart(ham.replace(satir, satir.replace("now:" + A.now + ",", "now:" + A.now + ", et:" + et + ","))), rakam = s => String(s).replace(/[^\d,]/g, ""), tr = v => rakam(v.toLocaleString("tr-TR", { maximumFractionDigits: 2 })).replace(/,(\d)$/, ",$10");
    bak("sepette geçerli fiyat: işaretsiz ürünün kartında \"Sepette\" yazmaz", !!once.m && !once.s, once.m);
    bak("sepette geçerli fiyat: kartta \"Sepette\" ödenecek tutar, yanında etiket fiyatı; yüzde aynı", /Sepette/.test(son.m) && rakam(son.s) === tr(A.now) && rakam(son.l) === tr(et) && son.y === once.y, JSON.stringify(son) + " beklenen " + A.now + " " + et);
    const esit = await kart(ham.replace(satir, satir.replace("now:" + A.now + ",", "now:" + A.now + ", et:" + A.old + ",")));   // Hatemoğlu, Sportive: etiket, üstü çizili fiyatın kendisi
    bak("sepette geçerli fiyat: etiket eski fiyatla aynıysa iki kez yazılmaz", rakam(esit.l) === tr(A.old) && esit.m.split(esit.l).length === 2 && esit.y === once.y, esit.m);
    bak("sepette geçerli fiyat: JS hatası yok", !once.h.concat(son.h).length, once.h.concat(son.h).join(" · "));
  });
  /* "/urun/mont/kadin" (arama motorundan gelinen sayfa): süzgeç, sıralama ve arama cinsiyeti korur. Eskiden beden seçince "Hepsi"ye dönüyordu */
  bolum(15, async () => { if (katVar) {
    const hata = [];
    for (const k of ["kadin", "erkek", "cocuk"]) {
      const t = await ac("/urun/tisort/" + k), tik = e => { if (e) e.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); }, kNe = () => new t.w.URLSearchParams(t.w.location.search).get("k");
      const bag = [...t.d.querySelectorAll(".lbar a.lb.tg, .falt a")].map(a => a.getAttribute("href"));
      bak("cinsiyet sayfası " + k + ": hazır süzgeç bağlantıları cinsiyeti taşır", bag.length > 0 && bag.every(h => h.includes("k=" + k)), bag.slice(0, 3).join(" "));
      tik(t.d.querySelector('.lbar [data-fopen="i"]')); for (let i = 0; i < 100 && !t.d.querySelector('#fs-body [data-f="i"][data-v]:not([disabled])'); i++) await bekle(100);
      tik([...t.d.querySelectorAll('#fs-body [data-f="i"][data-v]:not([disabled])')].find(e => +e.dataset.v > 0)); await bekle(100); tik(t.d.querySelector("#fs-apply"));
      for (let i = 0; i < 40 && !/[?&]i=\d/.test(t.w.location.search); i++) await bekle(100); await t.durul();
      bak("cinsiyet sayfası " + k + ": süzgeç seçilince cinsiyet korunur", kNe() === k && /[?&]i=\d/.test(t.w.location.search), t.w.location.pathname + t.w.location.search);
      const l = [...t.d.querySelectorAll(".pcard .pn")].map(e => e.textContent), ters = k === "kadin" ? /(^| )erkek( |$)/i : k === "erkek" ? /(^| )kadın( |$)/i : /^$/;
      bak("cinsiyet sayfası " + k + ": listede öbür cinsiyetin ürünü yok", l.length > 0 && !l.some(n => ters.test(n)), l.filter(n => ters.test(n)).slice(0, 3).join(" | ") || l.length + " kart"); hata.push(...t.hatalar); t.w.close();
    }
    bak("cinsiyet sayfası: JS hatası yok", !hata.length, hata.join(" · "));
  } });
  /* sw.js: ürün listesi her yenilemede başka ?v= ile iner. Bağlantı kopunca en son kaydedilen açılır, eskisi önbellekte kalmaz */
  bolum(2, async () => {
    const D = new Map(), dinle = {}, yolu = u => u.split("?")[0], adr = r => typeof r === "string" ? new URL(r, "https://dipbu.app/").href : r.url;
    const bul = (r, o) => [...D.keys()].filter(k => k === adr(r) || (o && o.ignoreSearch && yolu(k) === yolu(adr(r))));   // gerçek önbellek gibi: kayıt sırasıyla
    const c = { put: async (r, v) => { D.set(adr(r), v); }, keys: async (r, o) => (r ? bul(r, o) : [...D.keys()]).map(url => ({ url })), delete: async r => D.delete(adr(r)), addAll: async () => {} };
    const caches = { open: async () => c, keys: async () => [], match: async (r, o) => { const k = bul(r, o)[0]; return k ? D.get(k).clone() : undefined; } }; let kopuk = 0;
    new Function("self", "caches", "fetch", "location", fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"))({ addEventListener: (a, f) => { dinle[a] = f; } }, caches, async r => { if (kopuk === 1) throw new Error("ağ yok"); return kopuk === 2 ? new Response("x", { status: 503 }) : new Response("liste " + r.url); }, { origin: "https://dipbu.app" });
    const iste = async u => { const is = []; let y; dinle.fetch({ request: { url: "https://dipbu.app" + u, method: "GET", mode: "no-cors" }, respondWith: p => { y = p; }, waitUntil: p => is.push(p) }); const m = await (await y).text(); await Promise.all(is); return m; };
    for (const v of [1, 2, 3]) await iste("/data/products.js?v=" + v); await iste("/data/campaigns.js?v=1");
    bak("çevrimdışı kopya: aynı dosyanın yalnız son hâli durur, başka dosyaya dokunulmaz", [...D.keys()].map(k => k.slice(17)).join() === "/data/products.js?v=3,/data/campaigns.js?v=1", [...D.keys()].join());
    kopuk = 1; const a = await iste("/data/products.js?v=4"); kopuk = 2; const b = await iste("/data/products.js?v=4");
    bak("çevrimdışı kopya: ağ yokken ve sunucu hatasında en son liste açılır", /v=3$/.test(a) && /v=3$/.test(b), a + " · " + b);
  });
  /* Aramada yazım hatası, yazılan beden ve boş kategori (genel kontrol 21, 22, 28) */
  bolum(30, async () => { if (!katVar) return;
    const hata = [], ara = async q => { const t = await ac("/ara?q=" + encodeURIComponent(q)), o = { n: 0, oz: "", m: "" }; for (let i = 0; i < 40; i++) { o.n = t.adet(); o.oz = (t.d.querySelector(".qsaw") || {}).textContent || ""; o.m = t.d.getElementById("app").textContent; if (o.n > 0 && !t.d.querySelector(".pcard.sk, .skel")) break; await bekle(250); } await t.durul(); o.n = t.adet(); o.oz = (t.d.querySelector(".qsaw") || {}).textContent || ""; o.m = t.d.getElementById("app").textContent; o.ad = [...t.d.querySelectorAll(".pcard")].map(e => e.textContent.toLocaleLowerCase("tr-TR")); hata.push(...t.hatalar); t.w.close(); return o; };
    const dogru = await ara("ayakkabı"), yanlis = await ara("ayakabı");
    bak("arama: \"ayakabı\" düzeltilip aranır ve söylenir", yanlis.n > 1000 && yanlis.n >= dogru.n * 0.9 && /“ayakabı” yerine “ayakkabı” aradık/.test(yanlis.m), yanlis.n + " / " + dogru.n);
    // Liste sırası her açılışta değişir: adını Türkçe harfsiz yazan ürün başa denk gelince de doğru yazım gösterilir
    const KOD = fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8"), gb = KOD.indexOf("  function qGoster("), goster = new Function("norm", "qAdHam", KOD.slice(gb, KOD.indexOf("\n  }\n", gb) + 4) + " return qGoster;")(s => s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i"), x => x);
    bak("arama: düzeltilen sözcük en çok geçen yazımıyla gösterilir", goster("ayakkabi", "", ["Erkek Ayakkabi", "Kadın Ayakkabı", "Koşu Ayakkabısı", "Deri Ayakkabı"]) === "ayakkabı" && goster("ayakabi", "ayakabı", []) === "ayakabı" && goster("xyz", "", ["Mont"]) === "xyz");
    bak("arama: doğru yazılan sözcük düzeltilmez", !/yerine “/.test(dogru.m));
    const elise = await ara("elise nevresim"); bak("arama: ürün adında geçen \"Elise\" elbiseye çevrilmez", !/yerine “elbise”/.test(elise.m), elise.n + " ürün");
    const bedensiz = await ara("kırmızı elbise"), b38 = await ara("kırmızı elbise 38");
    bak("arama: yazılan beden okunur, yalnız o beden listelenir", /38 beden/.test(b38.oz) && b38.n > 0 && b38.n < bedensiz.n && !b38.ad.some(x => /çocuk|bebek/.test(x)), b38.n + " / " + bedensiz.n + " " + b38.oz);
    const jean = await ara("jean 32 34"); bak("arama: bel ve boy birlikte okunur", /32-34 beden/.test(jean.oz) && jean.n > 0, jean.n + " " + jean.oz);
    const air = await ara("nike air max 42"); bak("arama: \"air max 42\" fiyat sınırı sanılmaz", air.n > 0 && !/ TL/.test(air.oz), air.oz);
    for (const q of ["nike pegasus 41", "40 denye çorap", "5 cepli pantolon"]) { const o = await ara(q); bak("arama: \"" + q + "\" içindeki sayı beden sanılmaz", !/\d beden/.test(o.oz), o.n + " " + o.oz); }
    // Ürünü olmayan kategori önerilerde çıkmaz, ürünü olan çıkar; hangisinin boş olduğu katalog dizininden okunur
    const W0 = {}; new Function("window", fs.readFileSync(path.join(KAT, "index.js"), "utf8"))(W0); const M0 = Object.values(W0.KATINDEX.m), dolu = k => M0.some(o => o[k] > 0);
    const s = await ac("/ara"), oneri = async v => { const el = s.d.getElementById("pq"); el.focus(); el.value = v; el.dispatchEvent(new s.w.Event("input", { bubbles: true })); return [...s.d.querySelectorAll("#qoner a")].map(a => a.getAttribute("href")); };
    const te = await oneri("tesettür"), mo = await oneri("mont"); bak("boş kategori: Tesettür yalnız ürünü varsa önerilir, dolu kategori önerilir", te.some(h => /urun\/tesettur/.test(h)) === dolu("tesettur") && mo.some(h => /urun\/mont/.test(h)), te.join() + " | " + mo.join()); hata.push(...s.hatalar); s.w.close();
    bak("arama düzeltmesi ve beden: JS hatası yok", !hata.length, hata.join(" · "));
  });
  /* 24 Aralık 2026: listeye girmeyen türler (alt üst takım, moda mağazasının oda kokusu). Ürünü yoksa kategori görünmez, varsa açılır ve aranır */
  await bolum(20, async () => {
    const W0 = {}; new Function("window", fs.readFileSync(path.join(KAT, "index.js"), "utf8"))(W0); const M0 = W0.KATINDEX.m, var_ = Object.values(M0).some(o => o.altust > 0);
    bak("alt üst takım: kategori görseli var", ["assets/kat/altust.webp", "assets/kat/k/altust.webp"].every(f => fs.existsSync(path.join(ROOT, f))));
    if (var_) {
      const t = await ac("/urun/altust"); await t.durul(); const ad = [...t.d.querySelectorAll(".pcard")].map(x => x.textContent);
      bak("alt üst takım: kategori açılır, takım elbise karışmaz", ad.length > 0 && !ad.some(x => /takım elbise|smokin/i.test(x)) && !t.hatalar.length, ad.length + " " + t.hatalar.join()); t.w.close();
      const q = await ac("/?q=" + encodeURIComponent("alt üst takım")); await q.durul(); bak("alt üst takım: arama bulur", q.d.querySelectorAll(".pcard").length > 0 && !q.hatalar.length, q.hatalar.join()); q.w.close();
    }
    if ((M0.hatemoglu || {}).evdekor) { const t = await ac("/marka/hatemoglu?u=evdekor"); await t.durul(); const ad = [...t.d.querySelectorAll(".pcard")].map(x => x.textContent);
      bak("moda mağazasının oda kokusu kendi sayfasında görünür", ad.length > 0 && ad.every(x => /koku|mum|sprey|difüzör/i.test(x)) && !t.hatalar.length, ad.length + " " + t.hatalar.join()); t.w.close(); }
  });
  /* 23 Aralık 2026: listeye ilk kez "Sepette" fiyatlı ürün girince süzgeç dizini güvenilmez sayıldı, süzgeç ve arama bütün listeyi gösterdi */
  bolum(8, async () => {
    if (!katVar) return; const oku = f => { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(w); return w; }, Z = oku("suzgec.js").KATSUZ, tur = (Z.t.kozmetik || [])[0]; let n = 0, et = 0; const ters = [];
    /* Telefondaki eski sürümler listeyi siteden alır: dizinin ilk alanı etiket fiyatı (222-225 onunla karşılaştırır), sonuncusu ödenecek tutar */
    Object.keys(Z.m).forEach(s => { let b = 0; Z.m[s].p.forEach(([p, i, k]) => { const d = oku(s + "-" + p + (i > 1 ? "-" + i : "") + ".js").KATALOG[s + "|" + p + (i > 1 ? "|" + i : "")]; for (let j = 0; j < k; j++) { const a = d.r[j], r = Z.m[s].r[b + j], e = a[12] > a[1]; if (e) et++; if (r[0] !== (e ? a[12] : a[1]) || (e ? r[9] !== a[1] : r[9])) ters.push(a[3]); } b += k; }); });
    bak("süzgeç dizini: ilk alan etiket fiyatı, sepette geçerli tutar ayrı alanda (eski uygulama sürümleri de okuyabilir)", !ters.length, et + " ürün sepette geçerli" + (ters.length ? ", tutmayan " + ters.length + ": " + ters[0] : ""));
    fs.readdirSync(KAT).filter(f => /^[a-z]+-kozmetik(-\d+)?\.js$/.test(f)).forEach(f => { const K = oku(f).KATALOG, k = Object.keys(K)[0]; K[k].r.forEach(a => { while (a.length < 12) a.push(a.length === 11 ? 0 : ""); a[12] = a[1] + 100; n++; }); SAHTE.set(f, "(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(k) + "] = " + JSON.stringify(K[k]) + ";"); });
    if (!tur) { SAHTE.clear(); bak("sepette geçerli fiyat, süzgeç: denenecek tür var", false); return; }
    try {
      const t = await ac("/urun/kozmetik?k=all&t=" + tur[0]), yazan = +((t.d.querySelector(".falt a.ac.on .n") || {}).textContent || "").replace(/\D/g, ""), kart = [...t.d.querySelectorAll(".pcard")];
      bak("sepette geçerli fiyat: süzülen liste süzülmüş kalır, kartlar \"Sepette\" yazar", n > 0 && yazan > 0 && t.adet() === yazan && kart.length === Math.min(60, yazan) && kart.every(k => /Sepette/.test(k.textContent)), tur[1] + " " + yazan + " / " + t.adet() + " · " + kart.length + " kart, " + n + " ürün");
      bak("sepette geçerli fiyat, süzgeç: JS hatası yok", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
    } finally { SAHTE.clear(); }
  });
  /* 25 Aralık 2026 (Bahadır): çocuk listesinde kız / erkek ayrımı. Yalnız kesin bilinen ürün Kız'a ya da Erkek'e girer, bilinmeyen Hepsi'nde kalır */
  bolum(45, async () => {
    if (!katVar) return; const bos = w => w.localStorage.clear(), cins = t => [...t.d.querySelectorAll("#app .fcc .ac")], ad = t => cins(t).map(x => x.textContent.replace(/[\d.\s]/g, "")).join(), sayi = x => +((x.querySelector(".n") || {}).textContent || "").replace(/\D/g, "");
    const tik = async (t, e) => { e.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await t.durul(); }, hata = [], yol = t => t.w.location.pathname + t.w.location.search;
    if (!/, cc:"/.test(fs.readFileSync(path.join(ROOT, "data/products.js"), "utf8"))) { const t = await ac("/urun/tisort?k=cocuk", bos); bak("kız / erkek: veride bilgi yokken seçim görünmez", !cins(t).length && t.kart() > 0); hata.push(...t.hatalar); t.w.close(); }
    try {
      const V = kizErkekVeri(), harf = { kiz: "q", erkek: "r" };
      const t = await ac("/urun/tisort?k=cocuk", bos), hepsi = t.adet(); bak("kız / erkek: Çocuk seçiliyken Hepsi, Kız, Erkek", ad(t) === "Hepsi,Kız,Erkek", ad(t));
      for (const [i, c] of [[1, "kiz"], [2, "erkek"]]) { const n = sayi(cins(t)[i]); await tik(t, cins(t)[i]); const k = [...t.d.querySelectorAll(".pcard")].map(x => x.dataset.pu), ters = k.filter(u => V.urun[u] && !V.urun[u].includes(harf[c]));
        bak("kız / erkek: " + c + " yalnız kesin bilinen ürünler, sayı tutar", n > 0 && n < hepsi && t.adet() === n && k.length > 0 && !ters.length && yol(t).includes("cc=" + c), n + " / " + hepsi + " · " + t.adet() + " · ters " + ters.length + " · " + yol(t)); }
      const tur = t.d.querySelector("a.kb[data-kgec]"); bak("kız / erkek: başka kategoriye geçince seçim kalır", !!tur && /cc=erkek/.test(tur.getAttribute("href")), tur && tur.getAttribute("href"));
      await tik(t, cins(t)[0]); bak("kız / erkek: Hepsi'nde bilinmeyenler de var", t.adet() === hepsi && !yol(t).includes("cc="), t.adet() + " / " + hepsi);
      await tik(t, cins(t)[1]); await tik(t, t.d.querySelector('[data-gtab="kadin"]')); bak("kız / erkek: Kadın'a geçince satır da seçim de kalkar", !cins(t).length && !yol(t).includes("cc="), yol(t)); hata.push(...t.hatalar); t.w.close();
      const a = await ac("/?k=cocuk&cc=kiz", bos), ak = [...a.d.querySelectorAll("#pres .pcard")].map(x => x.dataset.pu); bak("kız / erkek: ana sayfa akışı da ayrılır", ak.length > 0 && ak.every(u => kizErkek(u).includes("k")) && ad(a) === "Hepsi,Kız,Erkek", ak.length + " kart"); hata.push(...a.hatalar); a.w.close();
      const q = await ac("/ara?q=" + encodeURIComponent("kız çocuk tişört"), bos), qk = [...q.d.querySelectorAll(".pcard")].map(x => x.dataset.pu); bak("kız / erkek: aramada erkek olduğu bilinen ürün çıkmaz", qk.length > 0 && !qk.some(u => V.urun[u] === "cr") && !cins(q).length, qk.length + " kart"); hata.push(...q.hatalar); q.w.close();
      const g = await ac("/kategoriler", w => { w.localStorage.clear(); w.localStorage.setItem("ir-gender", '"cocuk"'); }), once = ad(g); await tik(g, cins(g)[1]); const sec = (g.d.querySelector("#app .fcc .ac.on") || {}).textContent, kt = g.d.querySelector("#app a.kt"); await tik(g, kt);
      bak("kız / erkek: Kategoriler'de seçilir, açılan kategoriye taşınır", once === "Hepsi,Kız,Erkek" && sec === "Kız" && /k=cocuk&cc=kiz/.test(yol(g)), [once, sec, yol(g)].join(" · ")); hata.push(...g.hatalar); g.w.close();
      const y = await ac("/kategoriler", bos); bak("Kategoriler'de \"Bütün ürünler, en iyi indirimler önce\" satırı yok", y.d.querySelectorAll("a.kt").length > 5 && !/En iyi indirimler önce/.test(y.d.getElementById("app").textContent) && !cins(y).length); hata.push(...y.hatalar); y.w.close();
      const D = path.join(__dirname, "eski"); for (const f of fs.existsSync(D) ? fs.readdirSync(D).filter(x => /\.js$/.test(x)) : []) { SAHTE.set("/assets/app.js", fs.readFileSync(path.join(D, f), "utf8"));
        const e = await ac("/urun/tisort?k=cocuk", bos), n = e.adet(), kart = [...e.d.querySelectorAll(".pcard")].map(x => x.dataset.pu); bak("eski uygulama " + f.slice(0, -3) + ": kız / erkek harfi çocuk listesini değiştirmez", n === hepsi && kart.length > 0 && !e.hatalar.length, n + " / " + hepsi + " " + e.hatalar.join()); e.w.close();
        const k = await ac("/urun/tisort?k=erkek", bos), kk = [...k.d.querySelectorAll(".pcard")].map(x => x.dataset.pu); bak("eski uygulama " + f.slice(0, -3) + ": çocuk ürünü erkek listesine girmez", kk.length > 0 && !kk.some(u => V.urun[u]), kk.length + " kart"); k.w.close(); }
      bak("kız / erkek: JS hatası yok", !hata.length, hata.join(" · "));
    } finally { SAHTE.clear(); }
  });
  /* Telefondaki eski paketler bugünün listesini eski kodla okur (tools/eski-surum.js): süzgeç, arama ve sepet fiyatlı kart onlarda da çalışır */
  bolum(40, async () => {
    const D = path.join(__dirname, "eski"), L = katVar && fs.existsSync(D) ? fs.readdirSync(D).filter(f => /\.js$/.test(f)) : [];
    if (!L.length) { console.log("NOT: eski sürüm yok, eski uygulama testleri atlandı"); return; }
    for (const f of L) { const ad = "eski uygulama " + f.slice(0, -3) + ": "; SAHTE.set("/assets/app.js", fs.readFileSync(path.join(D, f), "utf8"));
      try {
        for (const kat of ["taki", "gomlek"]) { const t = await ac("/urun/" + kat), c = [...t.d.querySelectorAll(".falt a.ac")].filter(x => x.querySelector(".n")).pop(), n = c ? +c.querySelector(".n").textContent.replace(/\D/g, "") : 0, hepsi = t.adet(), tur = c ? c.textContent : "";
          if (c) { c.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await t.durul(); }
          bak(ad + kat + " kategorisinde tür süzgeci çalışır", n > 0 && n < hepsi && t.adet() === n && t.kart() === Math.min(60, n) && !t.hatalar.length, tur + " → " + t.adet() + " / " + hepsi + " · " + t.kart() + " kart " + t.hatalar.join(" · ")); t.w.close(); }
        const t = await ac("/ara?q=" + encodeURIComponent("siyah gömlek")); bak(ad + "yazıyla arama tek dizinden sonuç verir", t.kart() > 0 && t.istenen.length < 80 && !t.hatalar.length, t.adet() + " ürün, " + t.istenen.length + " dosya " + t.hatalar.join(" · ")); t.w.close();
        const s = await ac("/urun/gomlek?k=all&s=ucuz"), fiyat = [...s.d.querySelectorAll(".pcard")].filter(k => !/Sepette/.test(k.textContent)).map(k => +((k.querySelector(".price b, .pprice b, b") || {}).textContent || "").replace(/[^\d,]/g, "").replace(",", ".")).filter(Boolean);
        bak(ad + "en düşük fiyat sıralaması çalışır", s.kart() === 60 && fiyat.every((v, i) => !i || v >= fiyat[i - 1] - 0.01) && !s.hatalar.length, fiyat.slice(0, 6).join(" ") + " … " + fiyat.slice(-2).join(" ") + " " + s.hatalar.join(" · ")); s.w.close();
      } finally { SAHTE.clear(); } }
  });
  /* 24 Aralık 2026 gezinme: geri gelinen kayıt adresinden değil numarasından anlaşılır; Filtrele'nin alt listesi ve arama geri ile kapanır; açılıp bakılan kombin sohbet sayılmaz */
  bolum(40, async () => {
    for (const uyg of [false, true]) {
      const ad = "gezinme (" + (uyg ? "uygulama" : "site") + "): ", now = Date.now();
      const soh = Array.from({ length: 30 }, (_, i) => ({ id: "s" + i, t: "Sohbet " + i, at: now - (i + 1) * 36e5, g: 1, m: [{ r: "k", t: "soru " + i }, { r: "a", t: "cevap" }], bil: {}, kb: null, ist: "" }));
      const kmb = [{ id: "kk1", t: "Deneme kombini", cins: "erkek", at: now, slotlar: [{ pc: { kategori: "ayakkabi", arama: "", renk: "", ana: true, o: "" }, u: "", n: "x", b: "y", f: 100, img: "" }, { pc: { kategori: "tisort", arama: "", renk: "", ana: true, o: "" }, u: "", n: "x", b: "y", f: 100, img: "" }] }];
      const t = await ac("/", w => { let y = 0; w.localStorage.clear(); w.DIPBU_TEST = {}; w.scrollTo = (a, b) => { y = typeof a === "object" ? a.top || 0 : b || 0; }; ["scrollY", "pageYOffset"].forEach(k => Object.defineProperty(w, k, { configurable: true, get: () => y }));
        w.localStorage.setItem("ir-sohbet", JSON.stringify(soh)); w.localStorage.setItem("ir-kombinler", JSON.stringify(kmb)); w.localStorage.setItem("ir-bil", JSON.stringify({ l: [{ id: 5, t: now - 1e6, b: "Kombin ucuzladı", m: "Deneme", v: { kb: "kk1" } }], okundu: 0, ac: [] }));
        if (uyg) { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} };
          w.fetch = async u => { const p = path.join(ROOT, String(u).replace(/^https?:\/\/[^/]+\//, "").split("?")[0]), v = !/dipbu\.app\/api\/|dipbu-api\./.test(u) && fs.existsSync(p); return { ok: v, status: v ? 200 : 404, text: async () => v ? fs.readFileSync(p, "utf8") : "", json: async () => ({}) }; }; } });
      const yer = () => uyg ? t.w.location.hash.slice(1) : t.w.location.pathname + t.w.location.search, geri = async () => { t.w.history.back(); await bekle(700); }, bas = () => (t.d.querySelector("#sheet h2") || {}).textContent || "";
      const tik = async (s, ms) => { let e = t.d.querySelector(s); for (let i = 0; i < 50 && !e; i++) { await bekle(100); e = t.d.querySelector(s); } if (!e) return false; e.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(ms || 500); return true; };
      const yaz = async v => { const e = t.d.getElementById("pq"); if (!e) return; e.value = v; e.dispatchEvent(new t.w.Event("input", { bubbles: true })); await bekle(500); };
      // Alt menüyle aynı sayfaya dönülünce araya giren kayıt geri sanılmaz
      await tik('#tabbar [data-tab="kategoriler"]', 700); const kt = yer(); t.w.scrollTo(0, 900); await tik('#tabbar [data-tab="dipbu"]', 700); await geri();
      bak(ad + "alt menüden Dipbu'ya geçip geri gelince önceki sayfa bırakılan yerinde", yer() === kt && t.w.scrollY === 900, yer() + " y" + t.w.scrollY);
      await geri(); const ilk = yer(); await t.durul();
      await tik('[data-fopen=""]', 700); await tik('[data-fview="i"]'); await tik('.fo2[data-f="i"][data-v="50"]'); const alt = bas(); await geri(); const b1 = bas(), sec = /50/.test((t.d.querySelector('[data-fview="i"]') || {}).textContent || "");
      bak(ad + "Filtrele'nin alt listesinde geri önce Filtrele'ye döner, seçim durur", alt === "İndirim" && b1 === "Filtrele" && sec && yer() === ilk, alt + " → " + b1);
      await geri(); bak(ad + "ikinci geri pencereyi kapatır, sayfa aynı", !t.d.getElementById("sheet") && yer() === ilk, bas() + " " + yer());
      await tik('[data-fopen=""]', 700); await tik('[data-fview="i"]'); await tik('.fo2[data-f="i"][data-v="50"]'); await tik("[data-fapply]", 1200); const suz = yer(); await geri();
      bak(ad + "alt listeden uygulanan süzgeçten tek geri ile önceki listeye dönülür", /i=50/.test(suz) && yer() === ilk && !t.d.getElementById("sheet"), suz + " → " + yer());
      await yaz("mo"); await yaz("mont"); const ar = yer(); await geri();
      bak(ad + "arama yazınca geri aramayı kapatır, uygulamadan çıkmaz", /q=mont/.test(ar) && yer() === ilk && (t.d.getElementById("pq") || {}).value === "", ar + " → " + yer());
      const H = () => JSON.parse(t.w.localStorage.getItem("ir-sohbet") || "[]"), eski = () => H().length === 30 && H().some(s => s.id === "s29");
      if (uyg) t.w.location.hash = "#/bildirimler"; else await tik('a[href$="/profil"]', 700); if (!uyg) await tik('a[href$="/bildirimler"]', 700); await bekle(700);
      await tik("[data-bil]", 1200); const acildi = /\/ai/.test(yer()) && /Deneme kombini/.test(t.d.getElementById("app").textContent), d1 = eski(), dug = !!t.d.querySelector(".ai-bar [data-back]");
      bak(ad + "bildirimden açılan kombin 30 sohbetin en eskisini silmez, Geri düğmesi vardır", acildi && d1 && dug, acildi + " " + d1 + " " + dug);
      // Arkadaki uygulama bildirimle açılınca "görünür oldu" olayı sonra gelir; AI'a yarım saattir bakılmamışsa açılan kombin siliniyordu (Android denemesi, 27 Aralık)
      await tik(".ai-bar [data-back]", 700); await bekle(200); t.w.sessionStorage.removeItem("ir-ai-ot"); { const b = t.d.querySelector("[data-bil]"); if (b) b.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); t.d.dispatchEvent(new t.w.Event("visibilitychange")); await bekle(1200); t.d.dispatchEvent(new t.w.Event("visibilitychange")); await bekle(300); }
      bak(ad + "bildirimden açılan kombin, AI'a uzun süredir bakılmamışsa da panoda kalır", /\/ai/.test(yer()) && !!t.d.querySelector(".pano") && /Deneme kombini/.test(t.d.getElementById("app").textContent), yer() + " " + !!t.d.querySelector(".pano"));
      await tik(".ai-bar [data-back]", 700); bak(ad + "Geri düğmesi Bildirimler'e döner", /bildirimler/.test(yer()), yer());
      await tik('#tabbar [data-tab="ai"]', 700); bak(ad + "alt menüden açılan AI'da Geri düğmesi yoktur, sohbetler durur", /\/ai/.test(yer()) && !t.d.querySelector(".ai-bar [data-back]") && eski(), yer());
      await tik("[data-kskilit]", 500); bak(ad + "kombin değiştirilince sohbet olarak saklanır", H().length === 30 && H().some(s => s.kb && s.kb.kid === "kk1"), H().length + "");
      // Yazarken arkadan inen veri ekranı yeniden çizmez (iPhone'da klavye kapanıyordu); yazma bitince çizilir, yarım yazı durur
      const kut = async (yol2, sec) => { if (uyg) t.w.location.hash = "#" + yol2; else await tik('#tabbar [data-tab="ai"]', 700); await bekle(700); return t.d.querySelector(sec); };
      for (const [yol2, sec, ne] of uyg ? [["/ai", "#aiq", "AI kutusu"], ["/kisi/yeni", "#kisi-ad", "kişi adı"]] : [["/ai", "#aiq", "AI kutusu"]]) {
        const e = await kut(yol2, sec); if (!e) { bak(ad + ne + " bulundu", false, yer()); continue; }
        e.focus(); e.value = "Deneme"; e.dispatchEvent(new t.w.Event("input", { bubbles: true })); t.w.DIPBU_VERI(false); await bekle(100);
        const ayni = t.d.activeElement === e && t.d.contains(e); e.blur(); await bekle(800); const y = t.d.querySelector(sec);
        bak(ad + ne + ": yazarken ekran yeniden çizilmez, bitince çizilir ve yazı durur", ayni && y && y !== e && y.value === "Deneme", ayni + " " + (y !== e) + " " + (y && y.value));
      }
      bak(ad + "JS hatası yok", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
    }
    if (katVar) { const t = await ac("/ara?q=" + encodeURIComponent("lacivert mont öner misin")); bak("arama: \"öner\", \"misin\" gibi istek sözleri ürün sözcüğü sanılmaz", t.adet() > 0 && !/yerine “|geçmiyor/.test((t.d.querySelector(".qnot") || {}).textContent || ""), t.adet() + " " + ((t.d.querySelector(".qnot") || {}).textContent || "")); t.w.close(); }
  });
  /* Kombinin tamamını sepete ekle (24 Aralık 2026): yanlış beden girmez, tükenen ve sepetteki eklenmez, beden bilinmiyorsa sorulur */
  bolum(40, async () => {
    const kisi = [{ id: "a1", ad: "Ayşe", k: "kadin", g: ["g:M"], a: ["a:38"], c: [], m: [] }]; let tuk = "";
    const kur = async kisiler => { const t = await ac("/ai", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.localStorage.setItem("ir-consent", '"no"'); w.localStorage.setItem("ir-kisiler", JSON.stringify(kisiler));
        w.fetch = async u => { const s = String(u); return /\/anlik\?m=/.test(s) && tuk && s.includes(encodeURIComponent(tuk)) ? { ok: true, json: async () => ({ t: Date.now(), stok: false }) } : { ok: false, status: 503, json: async () => ({}) }; }; });
      t.tik = async (sec, ms) => { const el = t.d.querySelector(sec); if (!el) return false; el.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await bekle(ms || 150); return true; };
      const q = t.d.getElementById("aiq"); q.value = "kadın günlük kombin"; q.closest("form").dispatchEvent(new t.w.Event("submit", { bubbles: true, cancelable: true })); await bekle(600);
      await t.tik(kisiler.length ? '[data-kurkim="kisi-a1"]' : '[data-kurkim="kadin"]', 900); await t.durul();
      t.sepet = () => JSON.parse(t.w.localStorage.getItem("ir-cart") || "[]"); t.urun = () => t.w.DIPBU_TEST.ai.durum().kb.slotlar.map(s => s.u);
      t.ekle = async () => { await t.tik("[data-kssepet]", 200); for (let i = 0; i < 25 && !t.d.querySelector("#sheet .ksb") && /Ekleniyor/.test((t.d.querySelector(".pano-sepet") || {}).textContent || ""); i++) await bekle(200); await bekle(200); };
      t.yazi = () => t.d.getElementById("toast").textContent; return t; };
    // Beden bilinmiyor: bedenli her ürün sorulur, seçilmeden sepete girmez
    let t = await kur([]); const u0 = t.urun();
    bak("kombin sepet: düğme panoda", /Tümünü sepete ekle/.test((t.d.querySelector(".pano-sepet") || {}).textContent || ""));
    await t.ekle(); const satir = [...t.d.querySelectorAll("#sheet .ksb")];
    bak("kombin sepet: beden bilinmiyorsa sorulur, seçilmeden sepete girmez, hiçbiri seçili gelmez", satir.length >= 2 && !t.sepet().length && !t.d.querySelector("#sheet .fo.on"), satir.length + " soru");
    const sec = satir.map(s => { const b = s.querySelector(".fo"); b.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); return b.dataset.sz; });
    await t.tik("[data-ksbitir]", 500);
    bak("kombin sepet: bütün parçalar bir kez, bedenliler seçilen bedenle girer", t.sepet().length === new Set(u0).size && u0.every(u => t.sepet().some(c => c.u === u)) && t.sepet().filter(c => c.sz).map(c => c.sz).sort().join() === sec.slice().sort().join(), JSON.stringify(t.sepet().map(c => c.sz || "")));
    bak("kombin sepet: eklenince düğme Sepette olur, kombin değişmez", !t.d.querySelector("[data-kssepet]") && /Sepette/.test((t.d.querySelector(".pano-sepet") || {}).textContent || "") && t.urun().join() === u0.join());
    // Beden kuralı: yalnızca birebir ve tek anlamlı eşleşme
    const K = (p, g, sz, bd) => JSON.stringify(t.w.DIPBU_TEST.kesinBeden({ p, g: [g], sz }, bd));
    [["harf birebir", K("triko", "kadin", ["S", "M"], ["g:M"]), '{"v":"M"}'], ["mağazanın yazımı", K("triko", "kadin", ["2XL"], ["g:XXL"]), '{"v":"2XL"}'], ["stokta yok", K("triko", "kadin", ["S", "L"], ["g:M"]), '{"yok":"M"}'],
      ["iki bedenli kişi", K("triko", "kadin", ["S", "M"], ["g:M", "g:S"]), "{}"], ["kadın jean 34", K("pantolon", "kadin", ["34", "36"], ["g:34"]), "{}"], ["erkek pantolon 32", K("pantolon", "erkek", ["32", "34"], ["g:32", "g:M"]), '{"v":"32"}'],
      ["erkek gömlek yakası", K("gomlek", "erkek", ["40", "41"], ["g:40"]), "{}"], ["numara", K("ayakkabi", "kadin", ["37", "38"], ["g:M", "a:38"]), '{"v":"38"}'], ["ayakkabıda giysi bedeni", K("ayakkabi", "erkek", ["42"], ["g:42"]), "{}"],
      ["kemer", K("aksesuar", "erkek", ["M"], ["g:M"]), "{}"], ["tek beden kalmış, kişi bilinmiyor", K("triko", "kadin", ["M"], []), "{}"], ["bedensiz", K("canta", "kadin", [], []), '{"v":""}']
    ].forEach(([ad, v, b]) => bak("kombin sepet bedeni: " + ad, v === b, v));
    bak("kombin sepet: JS hatası yok", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
    // Kayıtlı kişi: bilinen beden sorulmaz; o arada mağazada tükendiği görülen parça eklenmez ve söylenir
    t = await kur(kisi); const u1 = t.urun(), an = "ms sportive puma hatemoglu koton gap saatsaat slazenger columbia hotic jeanslab tac linens".split(" ");
    const s1 = t.w.DIPBU_TEST.ai.durum().kb.slotlar.find(s => an.includes(s.s)); tuk = s1 ? s1.u : "";
    await t.ekle(); const sorulan = t.d.querySelectorAll("#sheet .ksb").length; if (sorulan) await t.tik("[data-ksbitir]", 500);
    bak("kombin sepet: kayıtlı bedenle girer, yanlış beden yok", t.sepet().every(c => !c.sz || /^(M|M REG|38)$/i.test(c.sz)), JSON.stringify(t.sepet().map(c => c.sz || "")) + ", sorulan " + sorulan);
    if (tuk) bak("kombin sepet: mağazada tükenen eklenmez ve söylenir", !t.sepet().some(c => c.u === tuk) && /tükendi, eklenmedi/.test(t.yazi()), t.yazi());
    const n1 = t.sepet().length; await t.durul(); await t.ekle(); if (t.d.querySelector("#sheet .ksb")) await t.tik("[data-ksbitir]", 500);
    bak("kombin sepet: sepetteki ikinci kez eklenmez", new Set(t.sepet().map(c => c.u)).size === t.sepet().length && t.sepet().length >= n1, n1 + " → " + t.sepet().length + " / " + u1.length);
    bak("kombin sepet: JS hatası yok (kayıtlı kişi)", !t.hatalar.length, t.hatalar.join(" · ")); t.w.close();
  });
  // Uygulama yüklenirken gezinme: iPhone'da sayfa tam yüklenmeden location.hash yeni geçmiş kaydı açmıyor, Geri takılıyordu (simülatörde görüldü; jsdom'da hata kendiliğinden çıkmaz, kaydın nasıl açıldığına bakılır)
  bolum(14, async () => { for (const plat of ["ios", "android"]) {
    const t = await ac("/", w => { w.DIPBU_TEST = {}; w.localStorage.clear(); w.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, Plugins: {} }; w.fetch = async () => { throw new Error("yok"); }; }), H = t.w.history, yer = () => t.w.location.hash.split("?")[0], itilen = [];
    const git = async h => { const b = t.d.createElement("button"); b.dataset.go = h; t.d.getElementById("app").appendChild(b); b.click(); await bekle(300); }, geri = async ms => { t.d.querySelector(".appbar [data-back]").click(); await bekle(ms); }, it = H.pushState; let hazir = "interactive";
    H.pushState = function (a, b, c) { itilen.push(c); return it.apply(this, arguments); }; Object.defineProperty(t.d, "readyState", { configurable: true, get: () => hazir });
    const n0 = H.length; await git("#/hakkinda"); const y1 = yer(), n1 = H.length; await geri(400);
    bak(plat + ": sayfa yüklenmeden açılan sayfanın geçmiş kaydı var, Geri çalışır", itilen.join() === "#/hakkinda" && y1 === "#/hakkinda" && n1 === n0 + 1 && /^(#\/)?$/.test(yer()), JSON.stringify([itilen, y1, n0, n1, yer()]));
    hazir = "complete"; itilen.length = 0; await git("#/hakkinda"); const y2 = yer(); await geri(1000);
    bak(plat + ": sayfa yüklendikten sonra eskisi gibi, Geri bir adım gider", !itilen.length && y2 === "#/hakkinda" && /^(#\/)?$/.test(yer()), JSON.stringify([itilen, y2, yer()]));
    await git("#/kategoriler"); await git("#/hakkinda"); H.back = () => {}; await geri(1000); const y3 = yer(), c3 = !!t.d.querySelector("#app a.kt"); delete H.back; await git("#/hakkinda"); await geri(400);
    bak(plat + ": geçmişte kayıt yoksa da Geri önceki sayfayı açar, sonraki gezinme bozulmaz", y3 === "#/kategoriler" && c3 && yer() === "#/kategoriler" && !t.hatalar.some(m => !/^Could not load script/.test(m)), JSON.stringify([y3, c3, yer(), t.hatalar])); t.w.close();
  } });
  const benim = parcala(PARCA[1])[PARCA[0] - 1];
  console.log("parça " + PARCA.join("/") + ": " + BOLUM.length + " bölümden " + benim.length + " tanesi (" + benim.map(b => b.no).join(", ") + ")");
  for (const b of benim) { const t0 = Date.now(), n0 = sonuc.length; await b.is(); console.log("bölüm " + b.no + ": " + (sonuc.length - n0) + " test, " + Math.round((Date.now() - t0) / 1000) + " sn (yazılan " + b.sure + ")"); }
  if (!sonuc.length) { console.log("Bu parçada hiç test çalışmadı — yayın durduruldu"); process.exit(1); }
  let kalan = 0; const { uyariMi } = require("./yayin-kapisi.js"), veri = process.env.VERI === "1", uyari = [];   // VERI=1: yalnız ürün verisi değişti (yayin-kapisi.js)
  sonuc.forEach(([ok, ad, ay]) => { const u = !ok && veri && uyariMi(ad); if (u) uyari.push(ad); else if (!ok) kalan++; console.log((ok ? "  geçti  " : u ? "  UYARI  " : "  KALDI  ") + ad + (ay ? "  (" + ay + ")" : "")); });
  if (uyari.length > 5) { console.log(uyari.length + " uyarı birden: tek bir ilgisiz test değil, yayın durduruldu"); kalan += uyari.length; }   // topluca bozulma veri bozulmasıdır
  if (uyari.length && process.env.UYARI_DOSYA) fs.writeFileSync(process.env.UYARI_DOSYA, JSON.stringify(uyari));
  console.log(kalan ? "SONUÇ: " + kalan + " test kaldı — yayın durduruldu" : "SONUÇ: " + sonuc.length + " testin " + (uyari.length ? uyari.length + " tanesi uyarı, kalanı geçti" : "hepsi geçti"));
  process.exit(kalan ? 1 : 0);
})().catch(e => { console.log("TEST ÇALIŞTIRILAMADI: " + (e && e.stack || e)); process.exit(1); });
