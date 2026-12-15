/* Yayın öncesi duman testi: site gerçek bir tarayıcı motorunda (jsdom) açılır, temel ekranlar denenir.
   Biri bile geçmezse çıkış kodu 1 olur ve yayın durur; böylece bozuk sürüm kullanıcıya ulaşmaz.
   Gerekli: npm i --no-save jsdom  ·  KAT=<katalog klasörü> (varsayılan data/katalog; yoksa katalog testleri atlanır) */
const fs = require("fs"), path = require("path");
let J; try { J = require("jsdom"); } catch (e) { console.log("ATLANDI: jsdom kurulu değil (" + e.code + ")"); process.exit(0); }
const { JSDOM, requestInterceptor, VirtualConsole } = J;
const ROOT = path.join(__dirname, ".."), KAT = process.env.KAT || path.join(ROOT, "data/katalog");
const katVar = fs.existsSync(path.join(KAT, "index.js"));
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function ac(yol) {
  const istenen = [], hatalar = [];
  const yakala = requestInterceptor(req => {
    const u = String(req.url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    let p;
    if (u.startsWith("/data/katalog/")) { istenen.push(u.slice(14)); p = path.join(KAT, u.slice(14)); }
    else p = path.join(ROOT, u.replace(/^\//, ""));
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return new Response("", { status: 404 });
    return new Response(fs.readFileSync(p), { headers: { "Content-Type": /\.css$/.test(u) ? "text/css" : "application/javascript" } });
  });
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => { const m = String(e && e.message || e); if (!/Not implemented/.test(m)) hatalar.push(m.slice(0, 200)); });
  // Yayındaki gibi: adresin kendi üretilmiş sayfası açılır (marka/koton → marka/koton.html), yoksa 404 sayfası
  const yalin = yol.split("?")[0].replace(/^\//, ""), dosya = !yalin ? "index.html" : fs.existsSync(path.join(ROOT, yalin + ".html")) ? yalin + ".html" : "404.html";
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, dosya), "utf8"), { url: "https://dipbu.app" + yol, runScripts: "dangerously", resources: { interceptors: [yakala] }, pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, d = w.document;
  await new Promise(r => w.addEventListener("load", r, { once: true }));
  // durulana kadar bekle: dosya sayısı, kart sayısı ve bekleyen iskelet 1,5 sn değişmesin (en çok 40 sn)
  const durul = async () => { let son = "", sabit = 0; for (let i = 0; i < 80 && sabit < 3; i++) { await bekle(500); const s = istenen.length + "|" + d.querySelectorAll(".pcard").length + "|" + d.querySelectorAll(".isk-k").length; if (s === son) sabit++; else { sabit = 0; son = s; } } };
  await durul();
  if (d.querySelector(".hata-ekrani")) hatalar.push("çizim hatası ekranı göründü");
  return { w, d, istenen, hatalar, durul,
    kart: () => d.querySelectorAll(".pcard").length,
    adet: () => +(((d.querySelector(".fcount") || {}).textContent || "").replace(/[^\d]/g, "")) || 0 };
}
const sonuc = [];
const bak = (ad, kosul, ayrinti) => { sonuc.push([!!kosul, ad, ayrinti || ""]); };
(async () => {
  // 1) Dip fiyatlar listesi
  {
    const t = await ac("/?tum=0");
    bak("dip listesi: kartlar çiziliyor", t.kart() >= 20, t.kart() + " kart");
    bak("dip listesi: açılış iskeleti kalkmış", !t.d.querySelector(".iskelet"));
    bak("dip listesi: ürün sayısı yazıyor", t.adet() > 0, t.adet() + " ürün");
    bak("dip listesi: katalog dosyası istenmiyor", t.istenen.filter(f => f !== "index.js").length === 0, t.istenen.length + " dosya");
    bak("dip listesi: alt menüde 5 sekme", t.d.querySelectorAll("#tabbar a").length === 5);
    // 2) Ürün sayfası
    const ilk = t.d.querySelector(".pcard"); const ad = ilk ? ilk.textContent : "";
    if (ilk) { ilk.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(800); }
    bak("ürün sayfası açılıyor", /[?&]p=/.test(t.w.location.search) && !!t.d.querySelector(".it, #it-gal, .it-media"), t.w.location.pathname + t.w.location.search);
    bak("ürün sayfası: fiyat yazıyor", / TL/.test((t.d.getElementById("app") || {}).textContent || ""));
    t.w.history.back(); await bekle(900);
    bak("geri dönüş: liste yeniden geliyor", t.kart() >= 20, t.kart() + " kart");
    bak("dip listesi ve ürün sayfası: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  }
  // 3) Diğer ekranlar
  for (const [ad, yol, sec] of [["kategoriler", "/kategoriler", ".tile, .cgrid a"], ["arama", "/ara", "input"], ["sepet", "/sepet", ".appbar"], ["profil", "/profil", ".appbar"], ["favoriler", "/favoriler", ".appbar"], ["mağaza sayfası", "/marka/koton", ".appbar"], ["kategori sayfası", "/urun/ayakkabi", ".appbar"]]) {
    const t = await ac(yol);
    bak(ad + " ekranı çiziliyor", !!t.d.querySelector("#app " + sec) && !t.d.querySelector(".iskelet") && !t.d.querySelector("#app-fail") && t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
  }
  // Çizim hatası olursa ekran boş kalmamalı: fiyat yazımı bilerek bozulur, kurtarma ekranı beklenir
  {
    const t = await ac("/?tum=0");
    Object.defineProperty(t.w.Intl.NumberFormat.prototype, "format", { configurable: true, get() { return () => { throw new Error("deneme hatası"); }; } });
    const sekme = t.d.querySelector('#tabbar [data-tab="kategoriler"]'); sekme.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(300);
    t.w.history.back(); await bekle(600);
    bak("çizim hatasında kurtarma ekranı çıkıyor", !!t.d.querySelector(".hata-ekrani") && /Yeniden dene/.test(t.d.getElementById("app").textContent));
    t.w.close();
  }
  if (!katVar) console.log("NOT: katalog klasörü yok (" + KAT + "), katalog testleri atlandı");
  else {
    // 4) Tüm ürünler: yalnızca gereken dosyalar, sabit ve doğru sayı
    const toplam = (() => { const w = {}; new Function("window", fs.readFileSync(path.join(KAT, "index.js"), "utf8"))(w); return w.KATINDEX; })();
    const t = await ac("/?tum=1");
    bak("tüm ürünler: 60 kart", t.kart() === 60, t.kart() + " kart");
    bak("tüm ürünler: en çok 20 dosya indi", t.istenen.length <= 20, t.istenen.length + " dosya");
    const a1 = t.adet(), d1 = t.istenen.length; await bekle(2500);
    bak("tüm ürünler: sayı ve dosya sayısı sabit", t.adet() === a1 && t.istenen.length === d1 && a1 > 1000, a1 + " ürün");
    const once = [...t.d.querySelectorAll(".pcard")].map(a => a.getAttribute("href"));
    const b = t.d.querySelector("[data-more]"); if (b) { b.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true })); await t.durul(); }
    const sonra = [...t.d.querySelectorAll(".pcard")].map(a => a.getAttribute("href"));
    bak("tüm ürünler: daha fazla göster 120 kart, sıra bozulmuyor", sonra.length === 120 && once.every((h, i) => h === sonra[i]), sonra.length + " kart");
    bak("tüm ürünler: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
    t.w.close();
    // 5) Süzgeç dizini
    if (fs.existsSync(path.join(KAT, "suzgec.js"))) {
      const s = await ac("/?tum=1&f=500");
      bak("süzgeç (500 TL altı): dizin kullanılıyor", s.istenen.includes("suzgec.js") && s.istenen.length <= 70, s.istenen.length + " dosya");
      bak("süzgeç: 60 kart, bekleyen boş kart yok", s.kart() === 60 && s.d.querySelectorAll("#pres .isk-k").length === 0, s.kart() + " kart");
      // ödenecek tutar: "Sepette" fiyatı varsa o, yoksa kartın kalın yazılan fiyatı (ürün adıyla bitişmesin diye kendi öğesinden okunur)
      const fiyatlar = [...s.d.querySelectorAll(".pcard")].map(a => { const el = a.querySelector(".pbk b") || a.querySelector(".p-price b"), m = el && el.textContent.match(/^([\d.]+)(?:,(\d+))? TL$/); return m ? +(m[1].replace(/\./g, "") + "." + (m[2] || "0")) : NaN; });
      bak("süzgeç: gösterilen her ürün 500 TL ya da altında", fiyatlar.length === 60 && fiyatlar.every(f => f <= 500), "en yüksek " + Math.max.apply(null, fiyatlar));
      const a2 = s.adet(); await bekle(2000);
      bak("süzgeç: sayı sabit", s.adet() === a2 && a2 > 0 && a2 < a1, a2 + " ürün");
      bak("süzgeç: JS hatası yok", s.hatalar.length === 0, s.hatalar.join(" · "));
      s.w.close();
      // Cinsiyet de süzgeçtir: sayı toplamdan küçük olmalı (eskiden toplam yazıyor, liste kısa kalıyordu)
      const e = await ac("/?tum=1&k=erkek");
      bak("cinsiyet süzgeci: sayı doğru, 60 kart", e.adet() > 0 && e.adet() < a1 && e.kart() === 60 && e.d.querySelectorAll("#pres .isk-k").length === 0, e.adet() + " ürün, " + e.kart() + " kart, " + e.istenen.length + " dosya");
      e.w.close();
    } else console.log("NOT: suzgec.js yok, dizin testleri atlandı");
  }
  let kalan = 0;
  sonuc.forEach(([ok, ad, ay]) => { if (!ok) kalan++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ay ? "  (" + ay + ")" : "")); });
  console.log(kalan ? "SONUÇ: " + kalan + " test kaldı — yayın durduruldu" : "SONUÇ: " + sonuc.length + " testin hepsi geçti");
  process.exit(kalan ? 1 : 0);
})().catch(e => { console.log("TEST ÇALIŞTIRILAMADI: " + (e && e.stack || e)); process.exit(1); });
