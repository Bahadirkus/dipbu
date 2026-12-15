/* Yayın öncesi duman testi: site gerçek bir tarayıcı motorunda (jsdom) açılır, temel ekranlar denenir.
   Biri bile geçmezse çıkış kodu 1 olur ve yayın durur; böylece bozuk sürüm kullanıcıya ulaşmaz.
   Gerekli: npm i --no-save jsdom  ·  KAT=<katalog klasörü> (varsayılan data/katalog; yoksa katalog testleri atlanır) */
const fs = require("fs"), path = require("path");
let J; try { J = require("jsdom"); } catch (e) { console.log("ATLANDI: jsdom kurulu değil (" + e.code + ")"); process.exit(0); }
const { JSDOM, requestInterceptor, VirtualConsole } = J;
const ROOT = path.join(__dirname, ".."), KAT = process.env.KAT || path.join(ROOT, "data/katalog");
const katVar = fs.existsSync(path.join(KAT, "index.js"));
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function ac(yol, once) {   // once(window): betikler çalışmadan önce pencereyi hazırlar (ör. uygulama ortamı taklidi)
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
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, dosya), "utf8"), { url: "https://dipbu.app" + yol, runScripts: "dangerously", resources: { interceptors: [yakala] }, pretendToBeVisual: true, virtualConsole: vc, beforeParse: once || undefined });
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
  // Kullanım ölçümü: izin verilmeden hiçbir Google betiği yüklenmemeli; "Kabul" denince yüklenmeli, "Reddet" denince asla
  {
    const t = await ac("/?tum=0");
    const gt = () => t.d.querySelectorAll('script[src*="googletagmanager"]').length;
    const bar = t.d.getElementById("consent");
    bak("ölçüm: izin sorusu çıkıyor, izin verilmeden Google betiği yok", !!bar && gt() === 0 && typeof t.w.gtag !== "function");
    const red = bar && bar.querySelector('[data-consent="no"]'); if (red) red.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(300);
    bak("ölçüm: Reddet → soru kalkıyor, Google betiği yüklenmiyor", !t.d.getElementById("consent") && gt() === 0 && typeof t.w.gtag !== "function");
    t.w.close();
    const k = await ac("/?tum=0");
    const kabul = (k.d.getElementById("consent") || { querySelector: () => null }).querySelector('[data-consent="yes"]');
    if (kabul) kabul.dispatchEvent(new k.w.MouseEvent("click", { bubbles: true, cancelable: true })); await bekle(300);
    bak("ölçüm: Kabul → Google betiği doğru kimlikle yükleniyor", k.d.querySelectorAll('script[src*="googletagmanager.com/gtag/js?id=G-"]').length === 1 && typeof k.w.gtag === "function");
    k.w.close();
  }
  // Uygulama (iPhone/Android) ortamı: ölçüm asla yüklenmez; favori bildirimi yalnızca gerçekten kurulursa "tamam" der
  {
    const uyg = (sahte) => w => {
      w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { FirebaseMessaging: sahte } };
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
      const t = await ac("/?tum=0", uyg(sahte));
      const olcumYok = !t.d.getElementById("consent") && t.d.querySelectorAll('script[src*="googletagmanager"]').length === 0 && typeof t.w.gtag !== "function";
      const acilista = cagri.length;                       // açılışta izin/adres istenmemeli
      tik(t, t.d.querySelector(".pcard [data-like]")); await bekle(300);
      const soru = t.d.querySelector("[data-push-ok]");
      tik(t, soru); await bekle(500);
      const durum = JSON.parse(t.w.localStorage.getItem("ir-push") || "{}"), yazi = (t.d.getElementById("toast") || {}).textContent || "";
      const r = { olcumYok, acilista, soru: !!soru, cagri, durum, yazi, hatalar: t.hatalar };
      t.w.close(); return r;
    };
    const iyi = await dene(true), kotu = await dene(false);
    bak("uygulama: ölçüm sorusu ve Google betiği hiç yok", iyi.olcumYok && iyi.hatalar.length === 0, iyi.hatalar.join(" · "));
    bak("uygulama bildirimi: açılışta izin/adres istenmiyor, ilk favoride soruluyor", iyi.acilista === 0 && iyi.soru);
    bak("uygulama bildirimi: izin → adres → ürünün konusuna abonelik, sonra “Tamam”",
      iyi.cagri[0] === "izin" && iyi.cagri[1] === "adres" && /^abone:u_[a-z0-9]+$/.test(iyi.cagri[2] || "") && iyi.durum.ok === 1 && iyi.durum.t.length === 1 && /Tamam/.test(iyi.yazi), iyi.cagri.join(",") + " · " + iyi.yazi);
    bak("uygulama bildirimi: adres alınamazsa “Tamam” denmiyor, abonelik yok, sonra yeniden sorulur",
      !kotu.cagri.some(c => c.startsWith("abone")) && !kotu.durum.ok && !kotu.durum.sor && /açılamadı/.test(kotu.yazi), kotu.cagri.join(",") + " · " + kotu.yazi);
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
    // Kategori çiplerindeki sayılar: toplamları ürün sayısına eşit olmalı; çipe dokununca çıkan sayı çipte yazanla aynı olmalı
    {
      const c = await ac("/?tum=1");
      const cipler = [...c.d.querySelectorAll(".fcats a.chip")].filter(x => x.querySelector(".n"));
      const sayilar = cipler.map(x => +x.querySelector(".n").textContent.replace(/\D/g, ""));
      const top = sayilar.reduce((x, y) => x + y, 0);
      bak("kategori çipleri: sayıların toplamı ürün sayısına eşit", cipler.length > 5 && top === c.adet(), cipler.length + " çip, toplam " + top + " / " + c.adet());
      const ilk = cipler[0], yazan = sayilar[0], ad = ilk.textContent.trim();
      ilk.dispatchEvent(new c.w.MouseEvent("click", { bubbles: true, cancelable: true })); await c.durul();
      bak("kategori çipi: dokununca çıkan sayı çipte yazanla aynı", c.adet() === yazan, ad + " → " + c.adet() + " ürün");
      bak("kategori çipleri: JS hatası yok", c.hatalar.length === 0, c.hatalar.join(" · "));
      // HER çip: kendi listesinde çıkan sayı çipte yazanla aynı olmalı (yalnızca ilki değil)
      const hepsi = cipler.map((x, i) => [((x.getAttribute("href") || "").match(/[?&]u=([^&]+)/) || [])[1], sayilar[i], x.textContent.trim()]).filter(e => e[0]);
      c.w.close();
      const tutmayan = [];
      for (const [anahtar, yazan2, ad2] of hepsi) {
        const k = await ac("/?tum=1&u=" + anahtar);
        if (k.adet() !== yazan2 || k.kart() !== Math.min(60, yazan2) || k.hatalar.length) tutmayan.push(ad2 + " → " + k.adet() + " ürün, " + k.kart() + " kart");
        k.w.close();
      }
      bak("kategori çipleri: " + hepsi.length + " kategorinin hepsinde liste sayısı çiple aynı", hepsi.length > 5 && !tutmayan.length, tutmayan.join(" · "));
      // Kategori sayfasının "Tüm ürünler" sekmesi de aynı sayıyı vermeli
      const tutmayan2 = [];
      for (const [anahtar, yazan2, ad2] of hepsi.slice(0, 4)) {
        const k = await ac("/urun/" + decodeURIComponent(anahtar) + "?tum=1");
        if (k.adet() !== yazan2 || k.hatalar.length) tutmayan2.push(ad2 + " → " + k.adet());
        k.w.close();
      }
      bak("kategori sayfası (tüm ürünler): sayı çiple aynı", !tutmayan2.length, tutmayan2.join(" · "));
    }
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
      // Alt türler (Saat, Kolye, Küpe…): sayılar tutarlı, dokununca çıkan liste yalnızca o türden
      {
        const t = await ac("/?tum=1&u=taki");
        const cipler = [...t.d.querySelectorAll(".falt a.chip")].filter(x => x.querySelector(".n"));
        const top = cipler.reduce((x, y) => x + +y.querySelector(".n").textContent.replace(/\D/g, ""), 0);
        bak("alt türler: takıda çipler var, toplamları kategoriyi aşmıyor", cipler.length >= 3 && top > 0 && top <= t.adet(), cipler.length + " tür, " + top + " / " + t.adet());
        const kupe = cipler.find(x => /Küpe/.test(x.textContent));
        if (kupe) {
          const yazan = +kupe.querySelector(".n").textContent.replace(/\D/g, "");
          kupe.dispatchEvent(new t.w.MouseEvent("click", { bubbles: true, cancelable: true })); await t.durul();
          const adlar = [...t.d.querySelectorAll(".pcard")].map(x => x.textContent.toLocaleLowerCase("tr-TR"));
          bak("alt tür Küpe: sayı çiple aynı", t.adet() === yazan, yazan + " / " + t.adet());
          bak("alt tür Küpe: gösterilen her ürünün adında küpe geçiyor", adlar.length === Math.min(60, yazan) && adlar.every(x => /küpe/.test(x)), adlar.length + " kart");
        } else bak("alt tür Küpe çipi var", false);
        bak("alt türler: JS hatası yok", t.hatalar.length === 0, t.hatalar.join(" · "));
        t.w.close();
      }
      // Filtrele sayfası (süzgeçsiz tüm ürünlerde): seçenek sayıları dizinden gelmeli, listede çıkanla aynı olmalı
      {
        const f = await ac("/?tum=1");
        f.d.querySelector("[data-fopen]").dispatchEvent(new f.w.MouseEvent("click", { bubbles: true, cancelable: true }));
        let n500 = -1; for (let i = 0; i < 24 && n500 < 0; i++) { await bekle(500); const o = f.d.querySelector('#fs-body [data-f="f"][data-v="500"] .n'); if (o) n500 = +o.textContent.replace(/\D/g, ""); }
        bak("filtrele sayfası: \"500 TL ve altı\" sayısı listedekiyle aynı", n500 === a2, n500 + " / " + a2);
        const cta = (f.d.getElementById("fs-apply") || {}).textContent || "";
        bak("filtrele sayfası: düğmede toplam ürün sayısı", +cta.replace(/\D/g, "") === a1, cta);
        // Renk bölümü: seçenek sayısı, o rengin listesindeki sayıyla aynı olmalı
        const renkler = [...f.d.querySelectorAll('#fs-body [data-f="r"]')].map(x => [x.getAttribute("data-v"), +x.querySelector(".n").textContent.replace(/\D/g, "")]);
        bak("filtrele sayfası: renk seçenekleri var", renkler.length >= 8, renkler.length + " renk");
        bak("filtrele sayfası: JS hatası yok", f.hatalar.length === 0, f.hatalar.join(" · "));
        f.w.close();
        if (renkler.length >= 2) {
          const [r1, n1] = renkler[0], [r2, n2] = renkler[1];
          const a = await ac("/?tum=1&r=" + r1), b = await ac("/?tum=1&r=" + r1 + "~" + r2);
          bak("renk süzgeci: listedeki sayı Filtrele'de yazanla aynı", a.adet() === n1 && a.kart() === 60 && a.d.querySelectorAll("#pres .isk-k").length === 0 && a.hatalar.length === 0, r1 + ": " + a.adet() + " / " + n1);
          bak("renk süzgeci: iki renk birlikte, tek tek sayılardan az değil toplamdan çok değil", b.adet() >= Math.max(n1, n2) && b.adet() <= n1 + n2, r1 + "+" + r2 + ": " + b.adet());
          a.w.close(); b.w.close();
        }
      }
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
