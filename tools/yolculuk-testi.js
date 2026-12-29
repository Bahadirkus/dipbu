/* Kullanıcı yolculukları gerçek tarayıcıda, baştan sona (Bahadır, 29 Aralık 2026: "tekrardan bir kullanıcı gibi test et"). Biri kırılırsa yayın durur.
   Hesap, jeton ve görsel sunucusu burada taklit edilir; gerçek hesaba, mağazaya ve yapay zekâya istek gitmez.
   node tools/yolculuk-testi.js   (KAT: katalog klasörü, yoksa data/katalog · KROM: tarayıcı) */
const http = require("http"), fs = require("fs"), path = require("path"), KOK = path.join(__dirname, ".."), KAT = path.resolve(process.env.KAT || path.join(KOK, "data/katalog"));
let P; try { P = require("playwright"); } catch (e) { try { P = require("playwright-core"); } catch (e2) {} }
if (!P) { console.log("ATLANDI: playwright yok"); process.exit(process.env.CI ? 1 : 0); }
const TUR = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", AD = { ali: "Ali Yılmaz", ece: "Ece Kaya" };
const dosya = u => { const p = decodeURIComponent(u.split("?")[0]); return /^\/data\/katalog\//.test(p) ? path.join(KAT, path.basename(p)) : path.join(KOK, p); };
const oku = u => { const f = dosya(u); return (f.startsWith(KOK) || f.startsWith(KAT)) && fs.existsSync(f) && !fs.statSync(f).isDirectory() ? f : ""; };
let gecen = 0; const kalan = [], bak = (ad, tamam, ek) => { if (tamam) gecen++; else kalan.push(ad); console.log((tamam ? "  geçti  " : "  KALDI  ") + ad + (tamam || ek === undefined ? "" : "  (" + String(typeof ek === "string" ? ek : JSON.stringify(ek)).slice(0, 400) + ")")); };
(async () => {
  const srv = http.createServer((q, r) => { const f = oku(q.url) || (/\.\w+$/.test(q.url.split("?")[0]) ? "" : path.join(KOK, "index.html")); if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TUR[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
  await new Promise(t => srv.listen(0, "127.0.0.1", t));
  const KON = "http://127.0.0.1:" + srv.address().port, br = await P.chromium.launch(process.env.KROM ? { executablePath: process.env.KROM, args: ["--no-sandbox"] } : process.env.CI ? { channel: "chrome" } : {});
  /* Sunucu taklidi: hesap verisi birleştirme numarasıyla, jeton düşümüyle */
  const S = { H: {}, kim: "ali", ag: true, dusuk: false, manken: "tamam", uretim: 0 };
  const cevapla = async (y, yol, g, kim) => {
    const H = S.H[kim], hak = () => ({ plus: false, plusBitis: 0, odeme: true, uye: !!H, hediye: 0, kod: "", davet: false, hafta: { simdi: 3, sonra: 3 }, manken: { kalan: H ? H.jeton : 0, sinir: 3, ek: 0, yenilenme: Date.now() + 3 * 864e5 }, foto: { kalan: 25, sinir: 25, yenilenme: Date.now() + 864e5 } });
    if (yol === "/uye/donus/sonuc") return [{ token: S.kim, saglayici: "google", ad: "", kod: "x" }];
    if (yol === "/uye/giris") { S.H[g.token] = S.H[g.token] || { veri: {}, surum: 0, soh: [], jeton: g.token === "ali" ? 17 : 5 }; return [{ oturum: g.token, uye: { ad: AD[g.token], eposta: g.token + "@ornek.com", saglayici: "google" } }]; }
    if (yol === "/hak/hafta") return [{ simdi: 3, sonra: 3 }];
    if (yol === "/hak/durum") return [hak()];
    if (/^\/uye\//.test(yol) && (S.dusuk || !H)) return [{ oturum: false }, 401];
    if (yol === "/uye/veri") { if (y === "GET") return [{ veri: H.veri, surum: H.surum, uye: { ad: AD[kim], eposta: kim + "@ornek.com" } }]; if (g.taban !== H.surum) return [{ cakisma: true, veri: H.veri, surum: H.surum }, 409]; H.veri = g.veri; H.surum++; return [{ surum: H.surum, sepet: 1, siparis: 1 }]; }
    if (yol === "/uye/sohbet") { (g.yaz || []).forEach(s => { H.soh = H.soh.filter(x => x.id !== s.id).concat(s); }); return [{ surum: 1, yaz: g.surum ? [] : H.soh.filter(s => !(g.yaz || []).some(x => x.id === s.id)), sil: [] }]; }
    if (yol === "/bildirim/liste") return [{ l: H ? [{ id: 5, t: Date.now() - 1e5, b: AD[kim] + " bildirimi", m: "x" }] : [] }];
    if (yol === "/bildirim/kayit") return [{ ok: true }];
    if (yol === "/manken" && y === "POST" && !g.varsa) { const n = g.avatar ? 2 : 1; await new Promise(r => setTimeout(r, 400)); if (S.manken === "hata") return [{ hata: "Görsel oluşturulamadı. Biraz sonra yeniden dene." }, 500]; if (H.jeton < n) return [{ limit: true, tur: "manken", hata: "Jetonun bitti.", odeme: true }, 429]; H.jeton -= n; S.uretim++; return [{ resim: "data:image/png;base64," + PNG, yeni: true, kullanilan: (g.urunler || []).map(u => u.img), hak: hak() }]; }
    return [{}, 404]; };
  const ac = async (yol, depo, en, boy) => {
    const c = await br.newContext({ viewport: { width: en || 390, height: boy || 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" }), p = await c.newPage(), hata = []; p.setDefaultTimeout(15000); p.on("pageerror", e => hata.push(String(e)));
    await c.route("**/*", async r => {
      const u = new URL(r.request().url()), H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      if (u.origin === KON) return r.continue(); if (!S.ag) return r.abort();
      if (/^\/data\//.test(u.pathname) && u.hostname === "dipbu.app") { const f = oku(u.pathname); return f ? r.fulfill({ status: 200, headers: Object.assign({ "content-type": "text/javascript" }, H), body: fs.readFileSync(f) }) : r.fulfill({ status: 404, headers: H, body: "" }); }
      if (!/^dipbu-api\./.test(u.hostname) && !(u.hostname === "dipbu.app" && /^\/api\//.test(u.pathname))) return r.abort();
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 200, headers: H, body: "" });
      let g = null; try { g = JSON.parse(r.request().postData()); } catch (e) {} const [j, st] = await cevapla(r.request().method(), u.pathname.replace(/^\/api(?=\/)/, ""), g || {}, (r.request().headers().authorization || "").replace(/^Bearer /, ""));
      return r.fulfill({ status: st || 200, headers: Object.assign({ "content-type": "application/json" }, H), body: JSON.stringify(j) }).catch(() => {}); });
    await p.addInitScript(l => { const D = window.__D = {}; window.__acik = []; window.DIPBU_KABUK = 99;
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { StoreCart: { open: async x => { window.__acik.push(x.title); }, addListener: (a, f) => { (D[a] = D[a] || []).push(f); }, temizle: async () => {} }, DipbuGiris: { pencere: async () => ({}) }, Browser: { addListener() {}, open: async () => {} } } };
      if (!localStorage.getItem("__k")) { localStorage.setItem("__k", "1"); Object.entries(l).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); } }, Object.assign({ "ir-onb": true, "ir-consent": "no" }, depo));
    const t = { p, c, hata, w: ms => p.waitForTimeout(ms), ls: k => p.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), k),
      yazi: () => p.evaluate(() => document.getElementById("app").innerText), pen: () => p.evaluate(() => (document.querySelector("#sheet .sheet") || {}).innerText || ""),
      git: async h => { await p.evaluate(h => { location.hash = "#" + h; }, h); await t.w(500); await t.hazir(); },
      hazir: () => p.waitForFunction(() => !/yükleniyor/i.test((document.querySelector("#app .lsay") || {}).textContent || ""), null, { timeout: 20000 }).catch(() => {}),
      olay: (a, e) => p.evaluate(([a, e]) => (window.__D[a] || []).forEach(f => f(e)), [a, e]),
      kapat: async () => { for (let i = 0; i < 3 && await t.pen(); i++) { await p.locator("#sheet [data-close-sheet]").last().click(); await t.w(500); } },
      gir: async k => { S.kim = k; await t.git("/profil"); await p.locator('#app [data-uye-giris="google"]').click(); await p.waitForFunction(ad => document.getElementById("app").innerText.includes(ad), AD[k]); await t.w(1200); },
      cik: async () => { await t.git("/profil"); await p.locator("#app [data-uye-cikis]").click(); await t.w(900); const y = await t.pen(); if (y) { await p.locator("#sheet [data-uye-cikis]").click(); await t.w(900); } return y; },
      ekle: async (id, i) => { await t.git("/dipbu?p=" + id); const b = p.locator("#app [data-item-sz]").nth(i || 0); await p.waitForSelector(".it-sep"); if (await b.count() && await b.getAttribute("aria-pressed") !== "true") await b.click(); await t.w(250); const e = p.locator("[data-item-add]"); if (await e.count()) await e.click(); await t.w(400); },
      sepet: async () => (await t.ls("ir-cart") || []).map(c => c.u + "|" + c.sz).join() };
    await p.goto(KON + yol); await p.waitForSelector("#app .appbar"); await t.w(1500); await t.hazir(); return t; };
  const bolum = async (ad, is) => { if (process.env.BOLUM && !ad.includes(process.env.BOLUM)) return; try { await is(); } catch (e) { bak(ad + ": yarıda kaldı", false, e.message); } };
  const ADRES = { s: 2, on: 1, v: "a1", ep: ["d@example.com"], l: [{ id: "a1", ad: "Deneme", soyad: "Test", eposta: "d@example.com", tel: "5000000000", il: "İzmir", ilce: "Konak", mahalle: "Alsancak", adres: "Deneme Sokak No 1 Daire 1", pk: "", izin: 1 }] };
  const KISI = { id: "ka", ad: "Deniz", k: "erkek", g: ["g:L"], a: ["a:43"], c: [], m: [], boy: 180, kilo: 80, av: { t: "a".repeat(32), at: 1, cins: "erkek" } }, SIP = [{ id: "s1", s: "koton", no: "77123", t: Date.now() - 1e6, l: [{ u: "https://www.koton.com/product/1/", sz: "M", n: "Yolculuk Gömlek", img: "" }] }];
  // Bugünün listesinden iki mağazada, iki bedeni olan erkek pantolonu
  const w = {}; new Function("window", fs.readFileSync(path.join(KOK, "data/products.js"), "utf8"))(w);
  const adres = s => (w.DEALS.find(x => x.s === s && x.p === "pantolon" && (x.g || []).join() === "erkek" && (x.sz || []).length > 1 && w.DEALS.filter(y => y.u === x.u).length === 1) || {}).u;

  await bolum("hesap", async () => {
    const t = await ac("/", { "ir-addr": ADRES, "ir-kisiler": [KISI], "ir-siparis": SIP }), ids = [];
    for (const s of ["koton", "jeanslab"]) { const u = adres(s); if (!u) continue; await t.git("/marka/" + s + "?k=erkek&u=pantolon&i=1"); const id = await t.p.evaluate(u => { for (const a of document.querySelectorAll("#app .pcard")) if (a.dataset.pu === u) return /p=([^&]+)/.exec(a.getAttribute("href"))[1]; const a = document.querySelector("#app .pcard"); return a ? /p=([^&]+)/.exec(a.getAttribute("href"))[1] : ""; }, u); if (id) ids.push(id); }
    bak("hesap: denenecek iki mağazanın ürünü var", ids.length === 2, ids); for (const id of ids) await t.ekle(id);
    await t.p.locator("[data-like]").first().click(); await t.w(300); const s0 = await t.sepet(); bak("girişsiz: ürünler sepete, kalp favorilere girer", s0.split(",").length === 2 && (await t.ls("ir-like")).length === 1, s0);
    const durum = async () => ({ sepet: await t.sepet(), fav: (await t.ls("ir-like") || []).length, kisi: (await t.ls("ir-kisiler") || []).length, sip: (await t.ls("ir-siparis") || []).length, adres: ((await t.ls("ir-addr") || {}).l || []).length, jeton: ((await t.ls("ir-hak") || {}).manken || {}).kalan }), es = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    await t.gir("ali"); const d1 = await durum(); bak("girişsiz eklenenler girişte kalır: sepet, favori, kişi, sipariş, adres", es(d1, { sepet: s0, fav: 1, kisi: 1, sip: 1, adres: 1, jeton: 17 }), d1);
    await t.p.reload(); await t.w(2500); bak("uygulama kapatılıp açılınca hepsi durur", es(await durum(), d1), await durum());
    const y = await t.cik(), d2 = await durum(); bak("çıkışta yalnız adresin silineceği söylenir", /adresin silinir/.test(y) && !/sepet|sipariş/.test(y), y); bak("çıkınca cihazda hiçbir şey kalmaz", !d2.sepet && !d2.fav && !d2.kisi && !d2.sip && !d2.adres && !d2.jeton, d2);
    await t.gir("ece"); const d3 = await durum(); bak("başka hesapta öncekinden hiçbir şey görünmez, ona yazılmaz", !d3.sepet && !d3.fav && !d3.kisi && !d3.sip && d3.jeton === 5 && !/koton|Deniz/.test(JSON.stringify(S.H.ece.veri)), [d3, S.H.ece.veri]); await t.cik();
    await t.gir("ali"); const d4 = await durum(); bak("aynı hesapla girince sepet, favori, kişi, sipariş ve jeton geri gelir", es(d4, Object.assign({}, d1, { adres: 0 })), d4);
    await t.git("/sepet"); await t.p.waitForSelector(".cgroup .cprice"); bak("geri gelen sepet ekranda da iki mağazayla görünür", await t.p.locator("#app .cgroup [data-cart-del]").count() === 2);
    await t.git("/siparisler"); bak("geri gelen sipariş ekranda görünür", /Yolculuk Gömlek/.test(await t.yazi()));
    S.dusuk = true; await t.git("/profil"); await t.p.locator("[data-uye-esitle]").click(); await t.w(900); S.dusuk = false; const d5 = await durum(); bak("oturum kendiliğinden düşünce sepet ve favori kaybolmaz", !(await t.ls("ir-uye")) && d5.sepet === s0 && d5.fav === 1, d5);
    await t.gir("ali"); bak("oturum düşünce yeniden giriş: sepet aynen durur", await t.sepet() === s0); bak("hesap yolculuğu: JS hatası yok", !t.hata.length, t.hata); await t.c.close();
  });

  await bolum("sepet", async () => {
    S.H = {}; const t = await ac("/", { "ir-addr": ADRES }), ids = [];
    for (const s of ["koton", "jeanslab"]) { await t.git("/marka/" + s + "?k=erkek&u=pantolon&i=1"); ids.push(await t.p.evaluate(() => { const D = window.DEALS || []; for (const a of document.querySelectorAll("#app .pcard")) { const x = D.find(y => y.u === a.dataset.pu); if (x && (x.sz || []).length > 1) return /p=([^&]+)/.exec(a.getAttribute("href"))[1]; } return ""; })); }
    bak("sepet: iki mağazada iki bedenli ürün var", ids.every(Boolean), ids); await t.ekle(ids[0], 0); await t.ekle(ids[0], 1); await t.git("/sepet"); await t.w(600);
    bak("aynı ürünün iki bedeni iki satırdır", (await t.sepet()).split(",").length === 2, await t.sepet());
    { const bir = (await t.ls("ir-cart"))[0].sz; await t.p.locator("[data-cart-beden]").first().click(); await t.w(400); await t.p.locator("#sheet button").getByText(bir, { exact: true }).click(); await t.w(500); bak("sepette olan bedene geçince satırlar birleşir", (await t.sepet()).split(",").length === 1 && (await t.ls("ir-cart"))[0].sz === bir, await t.sepet()); }
    { const s = await t.sepet(); await t.p.locator("[data-cart-del]").click(); await t.w(300); bak("silinen ürün çıkar", !await t.sepet()); await t.p.locator("#toast .toast-geri").click(); await t.w(300); bak("Geri al ürünü bedeniyle geri koyar", await t.sepet() === s); await t.p.locator("[data-cart-del]").click(); await t.w(300); await t.ekle(ids[0], 0); bak("silinen ürün yeniden eklenir", (await t.sepet()).split(",").length === 1); }
    await t.ekle(ids[1], 0); await t.git("/sepet"); await t.w(600); const s2 = await t.sepet(); await t.p.locator("[data-sira-basla]").click(); await t.w(700);
    if (await t.p.locator('#sheet [data-kutu="0"]').count()) { await t.p.locator('#sheet [data-kutu="0"]').click(); await t.w(700); }
    const acik = () => t.p.evaluate(() => window.__acik.join()); bak("sırayla ödeme: önce ilk mağaza açılır", await acik() === "JeansLab", await acik());
    await t.olay("closed", {}); await t.w(500); await t.p.locator("[data-sira-sonraki]").click(); await t.w(700); bak("vazgeçince sıradaki mağaza açılabilir, sepet durur", await acik() === "JeansLab,Koton" && await t.sepet() === s2, await acik());
    await t.olay("siparis", { json: JSON.stringify({ d: "odeme" }) }); await t.olay("closed", {}); await t.w(500); const y = await t.pen() + await t.yazi();
    bak("ödeme ekranından vazgeçip dönünce soru çıkmaz, ürünler sepette kalır", !/tamamladın mı|vermedim/.test(y) && await t.sepet() === s2 && !(await t.ls("ir-siparis") || []).length, y.slice(0, 300)); await t.kapat();
    await t.git("/sepet"); await t.p.locator('[data-cart-auto="koton"]').click(); await t.w(700); if (await t.p.locator('#sheet [data-kutu="0"]').count()) { await t.p.locator('#sheet [data-kutu="0"]').click(); await t.w(700); } const k = (await t.ls("ir-cart")).find(c => /koton/.test(c.u));
    await t.olay("cart", { json: JSON.stringify({ items: [{ u: k.u, sz: k.sz, ok: true }], count: 1, total: 100 }) }); await t.olay("siparis", { json: JSON.stringify({ d: "odeme" }) }); await t.olay("siparis", { json: JSON.stringify({ d: "tamam", no: "12345" }) }); await t.olay("closed", {}); await t.w(600);
    bak("sipariş onayı görülünce yalnız o mağazanın ürünü geçmişe geçer", (await t.ls("ir-siparis")).length === 1 && !/koton/.test(await t.sepet()) && /jeanslab/.test(await t.sepet()), await t.sepet()); bak("sepet yolculuğu: JS hatası yok", !t.hata.length, t.hata); await t.c.close();
  });

  await bolum("gezinme", async () => {
    S.H = {}; const t = await ac("/", {}), p = t.p, ilkY = () => p.evaluate(() => { const e = document.querySelector("#pres .pcard"); return e ? Math.round(e.getBoundingClientRect().top) : -1; }), yaz = async v => { await p.evaluate(() => document.getElementById("pq").focus({ preventScroll: true })); await p.keyboard.type(v, { delay: 25 }); await t.w(900); await t.hazir(); };
    await yaz("siyah bot"); bak("ana sayfada arama: ilk sonuç ekranın üst yarısında", await ilkY() > 0 && await ilkY() < 420, await ilkY()); await p.keyboard.press("Enter"); await t.w(300);
    { const a = await p.evaluate(() => [...document.querySelectorAll("#pres .pcard")].slice(0, 20).filter(c => !/siyah|black/i.test(c.innerText)).length); bak("siyah bot araması siyah ürün getirir", a <= 4, a); }
    await p.goBack(); await t.w(700); bak("geri aramayı kapatır, ana sayfa döner", !/q=/.test(p.url()) && await p.locator("#app .kbub:not(.kbs)").count() === 1, p.url());
    for (const y of ["/", "/ev", "/urun/elbise?k=kadin", "/marka/koton"]) { await t.git("/favoriler"); await t.git(y); await t.w(800); await p.evaluate(() => window.scrollTo(0, 4000)); await t.w(300); await yaz("siyah"); const i = await ilkY(); await p.goBack(); await t.w(900); const s = await p.evaluate(() => Math.round(scrollY)); bak("kaymış listede arama baştan başlar, geri eski yere döner: " + y, i > 0 && i < 560 && Math.abs(s - 4000) < 90, [i, s]); }
    // Kısa sözcük tam sözcük ya da ekiyle aranır: "bot" Botanik ve Botneck'i, "takı" takımı getirmez; yarım yazılan uzun sözcük bulunur
    for (const [y, q, yanlis, olmali] of [["/marka/koton", "siyah bot", /botan|botneck/i], ["/urun/elbise?k=all", "siyah bot", /botneck|botan/i], ["/", "takı", /takım/i], ["/", "bot", /botan|botneck|bottle/i, /bot/i], ["/", "botlar", /botan|botneck|bottle/i, /bot/i], ["/", "botu", /botan|botneck|bottle/i, /bot/i], ["/", "pantol", null, /pantolon|jean|chino/i], ["/", "mont", /montana|montauk|montaire/i, /mont/i]]) {
      await t.git("/favoriler"); await t.git(y + (y.includes("?") ? "&" : "?k=all&") + "q=" + encodeURIComponent(q)); await t.w(900); await t.hazir(); for (let i = 0; i < 3 && await p.locator("#pres [data-more]").count(); i++) { await p.locator("#pres [data-more]").click(); await t.w(400); }
      const ad = await p.evaluate(() => [...document.querySelectorAll("#pres .pcard .pn")].map(e => e.textContent)), kotu = yanlis ? ad.filter(a => yanlis.test(a) && !/\bbot(u|lar|ları)?\b|\bmont(u|lar|ları)?\b|\btakı(sı|lar)?\b/i.test(a)) : [];
      bak("arama \"" + q + "\" (" + y + "): benzer başlayan başka sözcük gelmez", ad.length > 5 && !kotu.length && (!olmali || ad.slice(0, 10).filter(a => olmali.test(a)).length >= 6), [ad.length, kotu.slice(0, 4), ad.slice(0, 4)]); }
    // Uzun liste: devamı, ürüne girip dönünce aynı yer; sıralama; taşan yazı
    for (const y of ["/?k=all", "/?k=kadin", "/?k=erkek", "/?k=cocuk", "/ev", "/urun/ayakkabi?k=kadin", "/urun/pantolon?k=erkek", "/urun/tisort?k=cocuk", "/marka/flo", "/indirim/nike"]) {
      await t.git("/favoriler"); await t.git(y); await t.w(700); const kart = () => p.locator("#pres .pcard").count(), n0 = await kart(); const dv = p.locator("#pres [data-more]"); if (await dv.count()) { await dv.click(); await t.w(500); } const n1 = await kart();
      await p.evaluate(() => { const l = document.querySelectorAll("#pres .pcard"), a = l[Math.floor(l.length * .7)]; a.scrollIntoView({ block: "center" }); }); await t.w(500);
      const once = await p.evaluate(() => { const l = [...document.querySelectorAll("#pres .pcard")], a = l[Math.floor(l.length * .7)]; return [a.getAttribute("href"), Math.round(a.getBoundingClientRect().top)]; }); await p.evaluate(h => document.querySelector('#pres .pcard[href="' + h + '"]').click(), once[0]); await t.w(900); const urun = await p.locator("#app .it-name, #app .it h2").count(); await p.locator("#app [data-back]").first().click(); await t.w(1000);
      const son = await p.evaluate(h => { const e = document.querySelector('#pres .pcard[href="' + h + '"]'); return e ? Math.round(e.getBoundingClientRect().top) : null; }, once[0]), tasan = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      bak("liste " + y + ": dolu, devamı gelir, üründen dönünce aynı yer, yana taşma yok", n0 >= 20 && n1 > n0 && urun > 0 && son !== null && Math.abs(son - once[1]) < 90 && tasan <= 0, [n0, n1, urun, once[1], son, tasan]);
      await p.evaluate(() => window.scrollTo(0, 0)); await t.w(200); await p.locator("#pres .lbar button").first().click(); await t.w(400); await p.locator('[data-fsort="ucuz"]').click(); await t.w(500); if (await p.locator("[data-fapply]").isVisible().catch(() => false)) await p.locator("[data-fapply]").click(); await t.w(500); await t.hazir(); await t.w(400);
      const f = await p.evaluate(() => [...document.querySelectorAll("#pres .pcard")].map(c => Math.min(...(c.innerText.match(/([\d.]+(?:,\d+)?) TL/g) || []).map(x => +x.replace(/[. TL]/g, "").replace(",", "."))))); bak("liste " + y + ": en düşük fiyat sırası doğru", f.length > 10 && f.every((x, i) => !i || x >= f[i - 1] - .01), f.slice(0, 8)); }
    // Süzgeç: düğmedeki sayı ile liste aynı
    await t.git("/favoriler"); await t.git("/urun/ayakkabi?k=erkek"); await t.w(700); await p.locator('#pres .lbar [data-fopen=""]').first().click(); await t.w(500); await p.locator('#fs [data-fview="b"]').first().click(); await t.w(400); await p.locator("#fs [data-f]").filter({ hasText: /^43/ }).first().click(); await t.w(500); const d = (await p.locator("#fs-apply").innerText()).replace(/\D/g, ""); await p.locator("[data-fapply]").click(); await t.w(800); await t.hazir(); const l = ((await p.locator("#app .lsay").first().innerText()).match(/^[\d.]+/) || [""])[0].replace(/\D/g, ""); bak("süzgeç: 43 numara, düğmedeki sayı listedekiyle aynı", +d > 100 && d === l, [d, l]);
    // İnternet kesilir, gelir
    S.ag = false; await p.context().setOffline(true); await t.w(400); await t.git("/favoriler"); await t.git("/profil"); bak("internetsiz: açık uygulama çalışır, uyarı yazar", /Giriş yap/.test(await t.yazi()) && /İnternet yok/.test(await p.evaluate(() => document.body.innerText + ((document.getElementById("toast") || {}).textContent || "")))); S.ag = true; await p.context().setOffline(false); await t.w(1200); await t.git("/urun/elbise?k=kadin"); await t.w(800); bak("internet gelince liste dolar", await p.locator("#pres .pcard").count() >= 20);
    bak("gezinme yolculuğu: JS hatası yok", !t.hata.length, t.hata); await t.c.close();
  });

  await bolum("küçük telefon", async () => {
    S.H = {}; const t = await ac("/", {}, 375, 667), p = t.p; await p.locator("#pq").tap(); await p.keyboard.type("siyah bot", { delay: 25 }); await t.w(900); await t.hazir();
    const o = await p.evaluate(() => { const q = document.getElementById("pq"), c = getComputedStyle(q), s = document.createElement("span"); s.style.cssText = "position:absolute;white-space:pre;font:" + c.font; s.textContent = q.value; document.body.appendChild(s); const w = s.getBoundingClientRect().width; s.remove(); const k = document.querySelector("#pres .pcard"); return { yazi: Math.ceil(w), kutu: q.clientWidth, ilk: k ? Math.round(k.getBoundingClientRect().top) : -1, tasan: document.documentElement.scrollWidth - 375 }; });
    bak("küçük telefonda aranan yazı kutuya sığar, ilk ürün ekranın üst yarısında başlar", o.kutu > o.yazi + 20 && o.ilk > 0 && o.ilk < 334 && o.tasan <= 0, o); await p.keyboard.press("Enter"); await t.w(500);
    bak("arama bitince de yazı kutuya sığar", await p.evaluate(() => document.getElementById("pq").clientWidth) > o.yazi + 20); await p.goBack(); await t.w(700); await t.git("/kategoriler"); const kt = await p.evaluate(() => [...document.querySelectorAll(".kt:not(.uzun)")].filter(k => { const r = document.createRange(); r.selectNodeContents(k.querySelector(".kt-ad")); const a = r.getBoundingClientRect(), b = k.getBoundingClientRect(); return / /.test(k.innerText.trim()) && a.right > b.left + b.width * .68; }).map(k => k.innerText)); bak("kategori kutularında ad sağdaki ürünün üstüne binmez", !kt.length, kt);
    { const tek = Object.fromEntries(w.DEALS.filter(x => (x.sz || []).length === 1 && x.sz[0].length < 6 && x.now > 0).map(x => [x.u, x.sz[0]])); let h = null; for (const y of ["/marka/flo?k=kadin&u=ayakkabi", "/marka/koton?k=kadin&u=elbise", "/marka/jeanslab?k=erkek", "/marka/sportive?k=erkek"]) { await t.git(y); await t.w(500); h = await p.evaluate(tek => { const a = [...document.querySelectorAll("#pres .pcard")].find(c => tek[c.dataset.pu]); return a ? [a.getAttribute("href").replace(/^#/, ""), tek[a.dataset.pu]] : null; }, tek); if (h) break; }
      bak("tek bedeni kalan ürün bulundu", !!h); if (h) { await t.git(h[0]); await p.waitForSelector(".it-sep"); const b = await p.evaluate(() => { const e = document.querySelector(".it-sep"); return [e.innerText.replace(/\s+/g, " "), e.scrollWidth <= e.clientWidth]; }); bak("tek bedeni kalan üründe beden düğmede yazar, düğmeye sığar", b[0] === "Sepete ekle Beden " + h[1] && b[1], b); if (process.env.RESIM) await p.screenshot({ path: process.env.RESIM }); } }
    for (const y of ["/marka/koton", "/indirim/nike", "/ev", "/urun/elbise?k=kadin"]) { await t.git(y); await t.w(600); await p.evaluate(() => { window.scrollTo(0, 2000); document.getElementById("pq").focus({ preventScroll: true }); }); await p.keyboard.type("siyah", { delay: 25 }); await t.w(900); await t.hazir(); const i = await p.evaluate(() => { const e = document.querySelector("#pres .pcard"); return e ? Math.round(e.getBoundingClientRect().top) : -1; }); bak("klavye açıkken ilk sonuç görünür: " + y, i > 0 && i < 360, i); }
    await t.git("/"); await p.waitForSelector("#pres .pcard"); await t.w(800); { const u = await p.evaluate(() => [...document.querySelectorAll("#pres .pcard")].map(c => c.dataset.pu)); const m = u.filter(k => (w.DEALS.find(x => x.u === k) || {}).p === "malzeme"); bak("ana sayfanın başında spor malzemesi (top, kaleci eldiveni) yok", u.length > 20 && !m.length, m); }
    bak("aramadan çıkınca logo geri gelir", await p.locator(".appbar .brandmark").isVisible()); bak("küçük telefon: JS hatası yok", !t.hata.length, t.hata); await t.c.close();
  });

  await bolum("görsel", async () => {
    S.H = { ali: { veri: { kisiler: [KISI] }, surum: 1, soh: [], jeton: 4 } }; S.uretim = 0; const t = await ac("/", {}), p = t.p; await t.gir("ali"); await t.git("/ai");
    await p.locator("[data-aiform] textarea").first().fill("erkek günlük kombin"); await p.keyboard.press("Enter"); await p.waitForSelector(".pano [data-ksmanken]", { timeout: 30000 }); await t.w(1500);
    await p.locator(".pano [data-ksmanken]").click(); await p.waitForSelector("#sheet .mnk-f img"); bak("Mankende gör: 1 jeton düşer, görsel gelir", S.H.ali.jeton === 3 && S.uretim === 1, S.H.ali.jeton); await t.kapat();
    await p.locator(".pano [data-ksmanken]").click(); await p.waitForSelector("#sheet .mnk-f img"); await t.w(700); bak("aynı kombinin mankeni yeniden açılınca jeton düşmez", S.H.ali.jeton === 3 && S.uretim === 1, S.uretim); await t.kapat();
    await p.locator(".pano [data-av-kendinde]").click(); await p.waitForSelector("#sheet .mnk-f img"); bak("Kendinde gör: 2 jeton düşer, kişi adıyla gelir", S.H.ali.jeton === 1 && /Deniz üstünde/.test(await t.pen()), S.H.ali.jeton); await t.kapat();
    await p.locator(".pano [data-av-kendinde]").click(); await t.w(2500); bak("jeton yetmeyince kaç jeton olduğu yazar, görsel üretilmez", /sende 1 jeton var/.test(await t.pen()) && S.uretim === 2, await t.pen()); await t.kapat();
    S.manken = "hata"; S.H.ali.jeton = 5; await p.locator(".pano [data-av-kendinde]").click(); await t.w(1500); bak("görsel hatasında Yeniden dene çıkar, jeton düşmez", /Yeniden dene/.test(await t.pen()) && S.H.ali.jeton === 5, await t.pen()); S.manken = "tamam"; await t.kapat();
    const m = await p.evaluate(() => document.querySelectorAll(".pano .ks").length); await p.reload(); await p.waitForSelector(".pano .ks"); await t.w(1200); bak("uygulama kapanıp açılınca kombin durur", await p.locator(".pano .ks").count() === m && m > 2, m);
    await t.git("/bildirimler"); await t.w(500); bak("bildirimler hesabınkini gösterir", /Ali Yılmaz bildirimi/.test(await t.yazi())); await t.git("/profil"); await p.locator("[data-jeton]").first().click(); await t.w(500); bak("jeton ekranı açılır, geri kapatır", /5 jeton/.test(await t.pen()), await t.pen()); await p.goBack(); await t.w(600); bak("jeton ekranından geri profilde kalır", !await t.pen() && /Profilim/.test(await t.yazi()));
    bak("görsel yolculuğu: JS hatası yok", !t.hata.length, t.hata); await t.c.close();
  });

  await br.close(); srv.close(); console.log(kalan.length ? "SONUÇ: " + kalan.length + " yolculuk kırık:\n  " + kalan.join("\n  ") : "Yolculuklar tamam: " + gecen + " kontrol"); process.exit(kalan.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
