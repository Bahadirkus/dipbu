/* Uygulamanın siteden güncellenmesi (mobile/acilis.js) gerçek tarayıcıda: telefon paketi localhost'tan açılır, dipbu.app taklit edilir.
   Gerekli: playwright-core ve Chrome (sepet-duzen-testi.js gibi; başka tarayıcı: TARAYICI=<yol>). Senaryolar ayrı oturumlarda, dördü aynı anda döner. */
const fs = require("fs"), path = require("path"), http = require("http"), crypto = require("crypto"), ROOT = path.join(__dirname, "..");
const { icerik, paketSayfasi } = require("./uygulama-paketi.js");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("playwright"); }
const oku = f => fs.readFileSync(path.join(ROOT, f), "utf8"), T = icerik(oku), V = T.v;
// Yalnız bekleme süreleri kısalır; kural aynı kalır
const hizli = s => [["setTimeout(bak, 6000)", "setTimeout(bak, 300)"], ["setTimeout(saglam, 5000)", "setTimeout(saglam, 600)"], ["++sn >= 60", "++sn >= 8"]].reduce((x, [a, b]) => { if (!x.includes(a)) throw new Error("acilis.js değişmiş: " + a); return x.replace(a, b); }, s);
const SAYFA = paketSayfasi(f => f === "mobile/acilis.js" ? hizli(oku(f)) : oku(f));
const TUR = { ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png" };
const sunucu = http.createServer((q, r) => {
  const y = decodeURIComponent(q.url.split("?")[0]), f = path.join(ROOT, y);
  if (y === "/") { r.setHeader("content-type", "text/html; charset=utf-8"); return r.end(SAYFA); }
  if (!/^\/(assets|data)\//.test(y) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", (TUR[path.extname(f)] || "application/octet-stream") + "; charset=utf-8"); fs.createReadStream(f).pipe(r);
});
const paket = (v, d) => {
  const p = Object.assign({}, T, { v, app: T.app.replace("  if (window.DIPBU_ACILDI)", "  window.DENEME_V = " + v + ";\n  if (window.DIPBU_ACILDI)") }, d || {}), b = Buffer.from(JSON.stringify(p));
  return { b, son: { v, enAz: p.enAz, sha: crypto.createHash("sha256").update(b).digest("hex"), boy: b.length } };
};
const bekle = ms => new Promise(r => setTimeout(r, ms));
let kalan = 0; const bak = (ad, ok, ek) => { if (!ok) kalan++; console.log((ok ? "GEÇTİ  " : "KALDI  ") + ad + (ok ? "" : "  → " + JSON.stringify(ek))); };
(async () => {
  await new Promise(r => sunucu.listen(0, r)); const KOK = "http://localhost:" + sunucu.address().port + "/";
  const br = await pw.chromium.launch(process.env.TARAYICI ? { executablePath: process.env.TARAYICI } : { channel: "chrome" });
  const ac = async site => {   // site: { son, dosya: {özet: Buffer}, kapali, ag }
    const c = await br.newContext({ viewport: { width: 390, height: 800 } }); let istek = [];
    await c.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; });
    await c.route(u => u.hostname !== "localhost", async r => {
      const u = new URL(r.request().url()), h = { "access-control-allow-origin": "*" }, js = x => r.fulfill({ status: 200, headers: h, contentType: "application/json", body: JSON.stringify(x) }); istek.push(u.pathname);
      if (site.ag === false || u.hostname !== "dipbu.app") return r.abort("internetdisconnected");
      if (u.pathname === "/api/uygulama") return js({ kapali: site.kapali || 0 });
      if (u.pathname === "/data/uyg/son.json") return js(site.son);
      const m = /^\/data\/uyg\/(\w+)\.json$/.exec(u.pathname);
      if (m && site.dosya[m[1]]) return r.fulfill({ status: 200, headers: h, body: site.dosya[m[1]] });
      if (/^\/data\/(products|campaigns)\.js$/.test(u.pathname)) return r.fulfill({ status: 200, headers: h, body: fs.readFileSync(path.join(ROOT, u.pathname)) });
      return r.fulfill({ status: 404, headers: h });
    });
    const p = await c.newPage(); await p.goto(KOK);
    const hazir = () => p.waitForFunction(() => !!document.querySelector("#app > :not(.iskelet):not(.seo)"), null, { timeout: 30000 });
    const S = { p, site, hazir, istek: () => istek, sil: () => { istek = []; }, kodIndi: () => istek.some(x => /uyg\/\w{64}/.test(x)),
      koy: x => { site.son = x.son; site.dosya = Object.assign({}, site.dosya, { [x.son.sha]: x.b }); },
      yeniden: async () => { istek = []; await p.goto("about:blank"); await p.goto(KOK); await hazir(); await bekle(900); },
      surum: () => p.evaluate(v => window.DENEME_V || (window.DIPBU_PAKET ? "p" + window.DIPBU_PAKET.v : v), V),
      kayitli: () => p.evaluate(() => new Promise(ok => { const r = indexedDB.open("dipbu-uyg", 1); r.onsuccess = () => { const o = r.result.transaction("k").objectStore("k"), a = o.get("a"), b = o.get("b"); b.onsuccess = () => { r.result.close(); ok([a.result && a.result.v, b.result && b.result.v]); }; }; })),
      indi: async v => { for (let i = 0; i < 80; i++) { if ((await S.kayitli())[0] === v) return; await bekle(250); } throw new Error("sürüm " + v + " inmedi"); },
      durum: () => p.evaluate(() => JSON.parse(localStorage.getItem("dipbu-uyg") || "{}")) };
    await hazir(); return S;
  };
  const iyi = paket(V + 1), bozuk = paket(V + 3, { app: "throw new Error('bozuk');" }), S0 = x => ({ son: x.son, dosya: { [x.son.sha]: x.b } });
  const is = {
    "yeni kod": async () => {
      const s = await ac(S0(paket(V + 1, { css: T.css + "\n#tabbar{outline:3px solid rgb(1,2,3)}", govde: T.govde.replace("<span>Sepet</span>", "<span>Sepetim</span>") })));
      bak("ilk açılış paketteki kodla", await s.surum() === V, await s.surum());
      await s.p.evaluate(() => { localStorage.setItem("ir-deneme-sepet", "2 ürün"); localStorage.setItem("ir-deneme-oturum", "ali"); });
      await s.indi(V + 1); bak("inerken açık ekran değişmez", await s.surum() === V); await s.yeniden();
      const g = await s.p.evaluate(() => [getComputedStyle(document.getElementById("tabbar")).outlineColor, document.querySelector('[data-tab="sepet"] span').textContent, document.querySelectorAll("#tabbar,#toast").length, localStorage.getItem("ir-deneme-sepet"), localStorage.getItem("ir-deneme-oturum"), document.querySelectorAll('link[rel="stylesheet"]').length]);
      bak("ikinci açılış siteden gelen kod, görünüm ve menüyle", await s.surum() === V + 1 && g[0] === "rgb(1, 2, 3)" && g[1] === "Sepetim" && g[2] === 2 && g[5] === 0, g);
      bak("sepet, oturum, favori kaydı yerinde", g[3] === "2 ürün" && g[4] === "ali", g);
      bak("yazı tipi yüklenir", await s.p.evaluate(() => document.fonts.load("16px Outfit").then(l => l.length > 0 && l.every(f => f.status === "loaded"))));
      s.site.ag = false; await s.yeniden(); bak("internetsiz açılış son kodladır", await s.surum() === V + 1);
      const d = await s.durum(); bak("sağlam diye işaretlendi", d.iyi === s.site.son.sha && d.n === 0, d);
      s.site.ag = true; await s.yeniden(); await bekle(800); bak("aynı kod ikinci kez inmez", !s.kodIndi(), s.istek());
    },
    "internet yok": async () => { const s = await ac(Object.assign(S0(iyi), { ag: false })); await bekle(900); bak("internetsiz ilk açılış paketteki kodla", await s.surum() === V && (await s.kayitli())[0] === undefined); },
    "yarım indirme": async () => {
      const s = await ac({ son: iyi.son, dosya: { [iyi.son.sha]: iyi.b.subarray(0, 700000) } }); await bekle(2500); const k = await s.kayitli(); await s.yeniden();
      bak("yarım inen dosya saklanmaz, uygulama paketteki kodla açılır", k[0] === undefined && await s.surum() === V, k);
      const b = Buffer.from(iyi.b); b[5000] ^= 1; s.site.dosya[iyi.son.sha] = b; await s.yeniden(); await bekle(2000); bak("içi değişmiş dosya saklanmaz", (await s.kayitli())[0] === undefined);
      s.site.dosya[iyi.son.sha] = iyi.b; await s.yeniden(); await s.indi(V + 1); await s.yeniden(); bak("sonra tamamı inince geçilir", await s.surum() === V + 1);
    },
    "bozuk kod": async () => {
      const s = await ac(S0(bozuk)); await s.indi(V + 3); await s.yeniden(); await s.hazir();
      bak("açılmayan kod: aynı açılışta paketteki koda döner", await s.surum() === V, await s.surum());
      s.sil(); await s.yeniden(); await bekle(1200); bak("bozuk kod bir daha inmez ve denenmez", await s.surum() === V && !s.kodIndi(), s.istek());
      s.koy(paket(V + 4)); await s.yeniden(); await s.indi(V + 4); await s.yeniden(); bak("düzeltilmişi gelince ona geçer", await s.surum() === V + 4, await s.surum());
    },
    "önceki sağlam": async () => {
      const s = await ac(S0(iyi)); await s.indi(V + 1); await s.yeniden(); await s.p.waitForFunction(() => !!JSON.parse(localStorage.getItem("dipbu-uyg")).iyi);
      s.koy(bozuk); await s.yeniden(); await s.indi(V + 3); bak("önceki sağlam kod saklanır", (await s.kayitli())[1] === V + 1); await s.yeniden(); await s.hazir();
      bak("bozuk koddan önceki sağlam koda döner", await s.surum() === V + 1, await s.surum());
      s.koy(paket(V + 4)); await s.yeniden(); await s.indi(V + 4); bak("yenisi inince sağlam olan yine yedekte", (await s.kayitli())[1] === V + 1, await s.kayitli());
    },
    "çizim hatası": async () => {
      const s = await ac(S0(paket(V + 1, { app: T.app.replace("function renderHam(", "function renderHam() { throw new Error('çizim'); }\n  function renderHamEski(") })));
      await s.indi(V + 1); await s.yeniden(); await s.hazir(); bak("ekran çizilemezse geri döner", await s.surum() === V && !(await s.p.$(".hata-ekrani")), await s.surum());
    },
    "yükleyici bozuk": async () => {
      const s = await ac(S0(paket(V + 1, { yukleyici: "var x = 1;" }))); await s.indi(V + 1); await s.p.goto("about:blank"); await s.p.goto(KOK);
      await s.p.waitForFunction(() => !!window.DEALS, null, { timeout: 30000 }); await s.hazir(); bak("veri yükleyici hiç başlatmazsa geri döner", await s.surum() === V);
    },
    "çöküş": async () => {   // hiçbir açılış sağlam işareti alamıyor (n: 4, çünkü bu sayfadan çıkmak sayacı bir düşürür)
      const s = await ac(S0(iyi)), say = n => s.p.evaluate(([sha, n]) => localStorage.setItem("dipbu-uyg", JSON.stringify({ kotu: [], d: sha, n })), [iyi.son.sha, n]);
      await s.indi(V + 1); await say(2); await s.yeniden(); const a = await s.surum(); await say(4); await s.yeniden();
      bak("üç açılış yarıda kalınca bırakılır", a === V + 1 && await s.surum() === V, [a, await s.surum()]);
    },
    "eski paket": async () => { const s = await ac(S0(paket(V + 1, { enAz: 2 }))); await bekle(1800); bak("yeni paket isteyen kod eski pakete inmez", !s.kodIndi() && await s.surum() === V); },
    "kapatma": async () => {
      const s = await ac(S0(iyi)); await s.indi(V + 1); await s.yeniden(); const a = await s.surum(); s.site.kapali = 1; await s.yeniden(); await s.indi(undefined); await s.yeniden();
      bak("yönetimden kapatınca paketteki koda döner", a === V + 1 && await s.surum() === V, [a, await s.surum()]);
      s.site.ag = false; await s.yeniden(); bak("kapalıyken internetsiz de paketteki", await s.surum() === V);
      s.site.ag = true; s.site.kapali = 0; await s.yeniden(); await s.indi(V + 1); await s.yeniden(); bak("açılınca yeniden güncellenir", await s.surum() === V + 1);
    },
    "uzun ara": async () => {
      const git = (s, dk) => s.p.evaluate(dk => { const g = Date.now, y = v => { Object.defineProperty(document, "visibilityState", { value: v, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }; y("hidden"); Date.now = () => g() + dk * 6e4; y("visible"); }, dk);
      const sayfa = h => s.p.evaluate(h => { location.hash = h; }, h).then(() => bekle(500)), s = await ac(S0(iyi)); await sayfa("#/kategoriler"); await s.indi(V + 1); await bekle(300);
      await git(s, 5); await bekle(1500); bak("kısa aradan dönünce ekran değişmez", await s.surum() === V);
      await sayfa("#/adres"); await git(s, 40); await bekle(1500); bak("form açıkken uzun aradan sonra da değişmez", await s.surum() === V);
      await sayfa("#/kategoriler"); await git(s, 90).catch(() => {}); await bekle(2500); await s.hazir();
      bak("uzun aradan sonra aynı sayfada yeni kodla açılır", await s.surum() === V + 1 && /#\/kategoriler/.test(s.p.url()), [await s.surum(), s.p.url()]);
    },
    "görsel": async () => {
      const s = await ac(S0(iyi)); s.sil(); await s.p.evaluate(() => { const i = new Image(); i.src = "/assets/kat/yeni-gorsel.webp"; document.body.appendChild(i); }); await bekle(800);
      bak("pakette olmayan görsel siteden istenir", s.istek().includes("/assets/kat/yeni-gorsel.webp"), s.istek());
    }
  };
  const l = Object.entries(is), t0 = Date.now();
  await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = l.shift());) try { await x[1](); } catch (e) { bak(x[0], false, String(e.message).split("\n")[0]); } }));
  await br.close(); sunucu.close(); console.log((kalan ? kalan + " deneme kaldı" : "hepsi geçti") + " · " + Math.round((Date.now() - t0) / 1000) + " sn"); process.exit(kalan ? 1 : 0);
})();
