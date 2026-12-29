/* Sepet ekranının düzeni gerçek tarayıcıda: taşan, üst üste binen ya da çubuğun arkasından görünen yazı yok (Bahadır, 28 Aralık 2026).
   jsdom yerleşim hesaplamadığı için ayrı. Pull request'te koşar; ürün verisi yayınını durdurmaz. Yazı tipi sabit (Inter, iPhone'unkine yakın). Ağ kapalı: ürün fotoğrafı ve canlı fiyat istenmez.
   node tools/sepet-duzen-testi.js [görüntü klasörü] */
const http = require("http"), fs = require("fs"), path = require("path"), KOK = path.join(__dirname, "..");
let P; try { P = require("playwright"); } catch (e) { try { P = require("playwright-core"); } catch (e2) {}  }
if (!P) { console.log("ATLANDI: playwright yok"); process.exit(process.env.CI ? 1 : 0); }
const GORUNTU = process.argv[2] || "", TUR = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const EKRAN = [["320x568", 320, 568, 20, 0], ["360x582", 360, 582, 0, 0], ["360x740", 360, 740, 24, 0], ["375x667", 375, 667, 20, 0], ["390x844", 390, 844, 47, 34], ["412x915", 412, 915, 24, 0], ["768x1024", 768, 1024, 24, 20]];
const UZUN = "Kadın Çıkarılabilir Suni Kürk Yakalı Fermuarlı Cepli Oversize Kapitone Kışlık Uzun Mont";
// Sepet: [mağaza, ürün sayısı]; ek: gerçek satırların üstüne yazılan uç değerler
const DURUM = {
  "tek ürün": { l: [["koton", 1]] },
  "iki ürün": { l: [["koton", 2]] },
  "iki ürün, iki mağaza": { l: [["dagi", 1], ["koton", 2]], okunan: 1 },
  "üç ürün, uzun ad ve beden, 5 haneli fiyat": { l: [["hotic", 1], ["koton", 3]], uzun: 1 },
  "beş ürün, biri stokta yok, kargo bilinmiyor": { l: [["dagi", 1], ["slazenger", 1], ["koton", 5]], yok: 1, okunan: 1 },
  "beş mağaza": { l: [["puma", 1], ["ms", 2], ["jeanslab", 1], ["dagi", 1], ["koton", 3]] },
  "sekiz mağaza, uzun adlar": { l: [["kutahyaporselen", 1], ["ms", 1], ["madamecoco", 1], ["konyalisaat", 1], ["hotic", 1], ["flo", 2], ["gap", 1], ["koton", 1]] }
};
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(KOK, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); fs.readFile(f, (e, b) => { if (e || !f.startsWith(KOK)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TUR[path.extname(f)] || "application/octet-stream" }); r.end(b); }); });
  await new Promise(t => srv.listen(0, "127.0.0.1", t));
  const adres = "http://127.0.0.1:" + srv.address().port, w = {}; new Function("window", fs.readFileSync(path.join(KOK, "data/products.js"), "utf8"))(w);
  const urun = (s, n) => w.DEALS.filter(x => x.s === s && ((x.sz || []).length > 1 || /kutahya|madame|saat/.test(s))).slice(0, n);
  const br = await P.chromium.launch(process.env.KROM ? { executablePath: process.env.KROM, args: ["--no-sandbox"] } : process.env.CI ? { channel: "chrome" } : {}); let gecen = 0; const kalan = [];
  const bak = (ad, l) => { if (l.length) kalan.push(ad + ": " + l.slice(0, 4).join(" | ")); else gecen++; };
  const dene = async ([ekran, en, boy, ust, alt], [durum, D], olcek) => {
    const sec = D.l.flatMap(([s, n]) => urun(s, n)), ad = ekran + (olcek > 1 ? ", yazı ×" + olcek : "") + ", " + durum;
    if (sec.length !== D.l.reduce((q, e) => q + e[1], 0)) { console.log("atlandı (bugün yeterli ürün yok): " + ad); return; }
    const c = await br.newContext({ viewport: { width: en, height: boy }, deviceScaleFactor: GORUNTU ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: "block" }), pg = await c.newPage(), hata = [];
    pg.on("pageerror", e => hata.push(String(e)));
    await pg.route("**/*", r => r.request().url().startsWith(adres) || (GORUNTU && r.request().resourceType() === "image") ? r.continue() : r.abort());
    await pg.addInitScript(([l, a]) => { window.DIPBU_TEST = {}; const y = (k, v) => localStorage.setItem(k, JSON.stringify(v)); y("ir-onb", true); y("ir-cart", l); y("ir-addr", a); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { StoreCart: { open: async () => {}, addListener() {} } } }; },
      [sec.map(x => ({ u: x.u, sz: (x.sz || [])[0] || "", n: x.n, img: x.img })), { s: 2, on: 1, v: "a1", ep: ["d@example.com"], l: [{ id: "a1", ad: "Deneme", soyad: "Test", eposta: "d@example.com", tel: "5000000000", il: "Afyonkarahisar", ilce: "Sinanpaşa", mahalle: "Merkez", adres: "Deneme Sokak No 1 Daire 1", pk: "", izin: 1 }] }]);
    await pg.goto(adres + "/#/sepet"); await pg.waitForSelector(".cgroup .cprice");
    await pg.waitForFunction(n => DIPBU_TEST.sepetSatir().filter(r => r.x).length === n && !document.querySelector(".cbar b").textContent.includes("Yükleniyor"), sec.length);
    await pg.addStyleTag({ content: `:root{--font:Inter,Roboto,sans-serif!important;--display:Inter,Roboto,sans-serif!important;--safe-t:${ust}px!important;--safe-b:${alt}px!important}` });
    await pg.evaluate(([D, UZUN]) => {
      const R = DIPBU_TEST.sepetSatir(), K = R.filter(r => r.x.s === "koton");
      if (D.uzun) K.forEach((r, i) => { r.x.n = UZUN; r.x.now = r.x.eff = 12999.99 + i; r.x.old = 24999.99; r.x.ref = 0; r.x.sz = ["11/12 Yaş", "24/36 Ay"]; r.c.sz = "11/12 Yaş"; });
      if (D.yok) K[0].x.sz = [];
      if (D.okunan) { const ok = K.filter(r => !(D.yok && r === K[0])), t = ok.reduce((q, r) => q + r.x.eff, 0); localStorage.setItem("ir-mgt", JSON.stringify({ koton: { k: ok.map(r => r.x.u + "|" + (r.c.sz || "") + "|" + r.x.eff).sort().join("\n"), t: Math.round(t * 90) / 100, z: Date.now() } })); }
      location.hash = "#/favoriler";
    }, [D, UZUN]);
    await pg.waitForFunction(() => !document.querySelector(".cgroup")); await pg.evaluate(() => { location.hash = "#/sepet"; }); await pg.waitForSelector(".cgroup .cprice"); await pg.waitForTimeout(350);
    if (D.uzun) await pg.evaluate(() => document.querySelectorAll("summary.csum b").forEach(b => { if (!b.querySelector("small")) b.insertAdjacentHTML("beforeend", " <small>+ kargo</small>"); }));   // en uzun toplam
    if (olcek > 1) await pg.evaluate(k => { const l = [...document.querySelectorAll("#app *,.cbar *,.tabbar *")].map(e => [e, parseFloat(getComputedStyle(e).fontSize)]); l.forEach(([e, f]) => { e.style.fontSize = f * k + "px"; }); }, olcek);
    const tara = () => pg.evaluate(() => {
      const H = [], sabit = e => !!e.closest(".cbar,.tabbar,.appbar"), en = document.documentElement.clientWidth, kes = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
      if (document.documentElement.scrollWidth > en) H.push("sayfa yana taşıyor " + document.documentElement.scrollWidth);
      const Y = [], g = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (g.nextNode()) {
        const n = g.currentNode, e = n.parentElement; if (!n.textContent.trim() || !e.closest("#app,.cbar,.tabbar") || !e.checkVisibility({ visibilityProperty: true })) continue;
        const r = document.createRange(); r.selectNodeContents(n); const kutu = e.closest(".crow,.calt,.cust,.cbar,.cadres,.appbar,.tabbar a"), kr = kutu && kutu.getBoundingClientRect(), b = e.closest(".cbody b"), br = b && b.getBoundingClientRect();
        let kk = e; while (kk && kk !== document.body && !/hidden|clip/.test(getComputedStyle(kk).overflowX)) kk = kk.parentElement;
        const K = kk && kk !== document.body && !kk.matches(".cserit") && kk.getBoundingClientRect();      // "…" ile kesilen yazının görünen kısmı
        [...r.getClientRects()].forEach(q => {
          if (K) q = { left: Math.max(q.left, K.left), right: Math.min(q.right, K.right), top: q.top, bottom: q.bottom, width: Math.min(q.right, K.right) - Math.max(q.left, K.left) };
          if (q.width < 1 || br && q.top > br.bottom - 4) return;      // iki satırdan sonrası "…" ile kesilir
          const t = n.textContent.trim().slice(0, 28);
          if (kr && !e.closest("h1") && (q.right > kr.right + 1 || q.left < kr.left - 1 || q.bottom > kr.bottom + 1.5)) H.push("kutudan taşıyor: " + t);
          Y.push({ t, q, e, n, s: sabit(e) });
        });
      }
      document.querySelectorAll(".clear-btn,.cimg").forEach(e => { const q = e.getBoundingClientRect(), b = e.matches(".clear-btn") ? 9 : 0; Y.push({ t: e.className, q: { left: q.left + b, right: q.right - b, top: q.top + b, bottom: q.bottom - b }, e, s: false, k: 1 }); });
      Y.forEach((a, i) => Y.slice(i + 1).forEach(b => { if (a.s !== b.s || a.k && b.k || a.n && a.n === b.n) return; const [x, y] = kes(a.q, b.q); if (x > 1 && y > 4) H.push("üst üste: " + a.t + " / " + b.t); }));
      const ust = e => e.getBoundingClientRect(); document.querySelectorAll("summary.csum").forEach(e => { if (ust(e).height < 48) H.push("toplam satırı dokunmak için alçak " + ust(e).height); const d = ust(e.querySelector(".cdetay")), t = ust(e); if (d.left < t.left + 60) H.push("Detay alt satıra iniyor"); });
      document.querySelectorAll(".cserit .cprice i").forEach(e => { const i = ust(e), c = ust(e.parentElement); if (i.top > c.top + 12 && i.left > c.left + 1) H.push("fiyatın altındaki yazı içeride: " + e.textContent); });
      // Çok mağazada: düğmeler mağazanın adını yazar, kartların arası kart içindeki aralıklardan belirgin geniştir
      const G = [...document.querySelectorAll(".cgroup.ayri")]; if (G.length > 1) G.forEach((e, i) => { const c = e.querySelector(".cstore"), ad = c ? BRANDS[c.getAttribute("href").split("/").pop()].name : ""; e.querySelectorAll(".calt .cbtn").forEach(b => { if (!b.textContent.includes(ad)) H.push("düğmede mağaza adı yok: " + b.textContent); if (ust(b).height > 48) H.push("düğme yazısı alt satıra iniyor: " + b.textContent); }); if (i && ust(e).top - ust(G[i - 1]).bottom < 28) H.push("mağazaların arası dar " + ad); });
      const cb = document.querySelector(".cbar .btn"), ct = document.querySelector(".cbar-t"); { const [x, y] = kes(cb.getBoundingClientRect(), ct.getBoundingClientRect()); if (x > 0 && y > 0) H.push("alt çubukta tutar düğmeye giriyor"); }
      document.querySelectorAll(".appbar,.cbar,.tabbar").forEach(e => { const s = getComputedStyle(e); if (/rgba\(.*, 0?\.\d+\)/.test(s.backgroundColor) || s.backgroundColor === "rgba(0, 0, 0, 0)") H.push(e.className + " saydam"); });
      return [...new Set(H)];
    });
    const cek = async k => { if (GORUNTU) await pg.screenshot({ path: path.join(GORUNTU, (ekran + "-" + durum + "-" + k + (olcek > 1 ? "-yazi" : "")).replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, "_") + ".png") }); };
    const serit = async o => pg.evaluate(o => document.querySelectorAll(".cserit").forEach(e => { e.scrollLeft = (e.scrollWidth - e.clientWidth) * o; }), o);
    for (const acik of [0, 1]) {
      if (acik) {
        await pg.evaluate(() => scrollTo(0, 0)); const s = pg.locator(".cgroup summary").first(); 
        // Kayma aynı anda açık pencerelerde duraklayabiliyor: süreye değil sonuca bakılır, en çok 6 sn. Kalırsa kaydırma çağrıları yazılır.
        await pg.evaluate(() => { window.KAY = []; const t0 = performance.now(), yaz = (a, x) => KAY.push(a + " " + JSON.stringify(x) + " " + Math.round(performance.now() - t0) + "ms y" + Math.round(scrollY)); ["scrollBy", "scrollTo"].forEach(k => { const o = window[k]; window[k] = function (...x) { yaz(k, x); return o.apply(this, x); }; }); ["touchstart", "wheel", "click"].forEach(k => document.addEventListener(k, () => yaz(k, 0), true)); });
        await s.tap(); let sorun; const bas = Date.now();
        do { await pg.waitForTimeout(250); sorun = await pg.evaluate(() => { const d = document.querySelector("[data-odeme]"), a = (d.parentNode.querySelector(".cbtn") || d).getBoundingClientRect(), c = document.querySelector(".cbar").getBoundingClientRect().top, u = document.querySelector(".appbar").getBoundingClientRect().bottom, t = d.getBoundingClientRect().top; return !d.open ? ["açılmadı"] : t < u ? ["toplam başlığın arkasında"] : a.bottom > c && t > u + 12 ? ["düğme çubuğun arkasında " + Math.round(a.bottom - c) + ", y" + Math.round(scrollY) + " [" + KAY.join("; ") + "]"] : []; }); } while (sorun.length && Date.now() - bas < 6000);
        bak(ad + ", detay açılınca düğme ve toplam görünür", sorun);
        await cek("acik"); await pg.evaluate(() => document.querySelectorAll("[data-odeme]").forEach(d => { d.open = true; }));
      } else {
        await cek("kapali");
        // İlk bakışta toplam ve düğme görünür; çok kısa ekranda (582) yalnız toplam, 320x568 dışında
        if (boy >= 582 && olcek === 1) bak(ad + (boy < 660 ? ", toplam" : ", toplam ve düğme") + " kaydırmadan görünür", await pg.evaluate(yalniz => { const d = document.querySelector("[data-odeme]"), a = (!yalniz && d.parentNode.querySelector(".cbtn") || d).getBoundingClientRect(), c = document.querySelector(".cbar").getBoundingClientRect().top, n = document.querySelector(".eski-not"), k = a.bottom - (n ? d.closest(".cgroup").getBoundingClientRect().top - n.getBoundingClientRect().top - (n.style.display = "none", d.closest(".cgroup").getBoundingClientRect().top - document.querySelector(".appbar").getBoundingClientRect().bottom) : 0) - c; if (n) n.style.display = ""; return k > 0 ? ["çubuğun arkasında " + Math.round(k)] : []; }, boy < 660));
      }
      for (const [k, o] of [["başta", 0], ["ortada", .5], ["sonda", 1]]) {
        await serit(o); await pg.evaluate(o => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * o), o); await pg.waitForTimeout(120);
        bak(ad + (acik ? ", detay açık" : "") + ", sayfa " + k, await tara()); if (k === "ortada") await cek(acik ? "orta-acik" : "orta");
      }
      bak(ad + (acik ? ", detay açık" : "") + ", sayfa sonunda her şey çubuğun üstünde", await pg.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(".cdip")); const n = r.getBoundingClientRect().bottom, c = document.querySelector(".cbar").getBoundingClientRect().top; return n > c ? ["son satır çubuğun arkasında " + Math.round(n - c)] : []; }));
      if (acik) await cek("son");
    }
    // Sağ üstteki düğme ve paneli: düğme profilin yanında, satırlar pencereye sığar, yazı düğmeye girmez
    await pg.locator("[data-sip-panel]").tap(); await pg.waitForTimeout(700);
    bak(ad + ", sipariş paneli", await pg.evaluate(n => { const H = [], q = e => e.getBoundingClientRect(), d = q(document.querySelector("[data-sip-panel]")), p = q(document.querySelector(".prof-btn")), S = q(document.querySelector("#sheet .sheet")), L = [...document.querySelectorAll(".sip-mag>div")];
      if (d.width < 44 || d.right > p.left + 1 || Math.abs(d.top - p.top) > 1) H.push("düğme profilin yanında değil"); if (L.length !== n) H.push("satır sayısı " + L.length); if (S.top < 0 || S.right > innerWidth + 1) H.push("panel ekrana sığmıyor");
      L.forEach(e => { const b = q(e.querySelector(".cbtn")), y = q(e.children[1]); if (b.right > S.right - 8 || y.right > b.left || b.height > 48 || y.width < 40) H.push("satır sığmıyor: " + e.textContent); }); return H; }, D.l.length)); await cek("panel");
    bak(ad + ", hata yok", hata); await c.close();
  };
  const is = EKRAN.flatMap(e => Object.entries(DURUM).map(d => [e, d, 1])).concat(EKRAN.slice(2, 5).flatMap(e => Object.entries(DURUM).slice(3).map(d => [e, d, 1.15])));
  await Promise.all([0, 1, 2].map(async () => { for (let j; (j = is.shift());) try { await dene(...j); } catch (e) { kalan.push(j[0][0] + ", " + j[1][0] + ": " + String(e).slice(0, 300)); } }));
  await br.close(); srv.close(); kalan.forEach(k => console.log("  KALDI  " + k)); console.log(kalan.length ? "SONUÇ: " + kalan.length + " kaldı, " + gecen + " geçti" : "sepet düzeni: hepsi geçti (" + gecen + ")"); process.exit(kalan.length || !gecen ? 1 : 0);
})();
