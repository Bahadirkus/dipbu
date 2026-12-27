/* Mağaza oyunu düğmesi, ekranı ve mesajları: gerçek tarayıcıda, uygulama paketinin kendisiyle (mobile/build-www.js), yer tutucu oyunla.
     cd mobile && npm ci && cd .. && node tools/oyun-testi.mjs [ekran görüntüsü klasörü]     (playwright gerekir; katalog: data/katalog)
   mobile/oyun/ varsa ona dokunulmaz, denemede de o kullanılmaz. */
import fs from "node:fs"; import path from "node:path"; import http from "node:http"; import os from "node:os"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import { execFileSync } from "node:child_process";
const { chromium } = createRequire(import.meta.url)("playwright");
const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), RES = process.argv[2] || "", M = path.join(KOK, "mobile");
const gec = fs.mkdtempSync(path.join(os.tmpdir(), "oyun-")); let kalan = 0;
const bak = (ad, ok, ay) => { if (!ok) kalan++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  " + JSON.stringify(ay))); };
// Paket iki kez kurulur: oyunsuz ve oyunlu. build-www.js kendi klasörüne göre çalıştığı için geçici bir ağaçta koşar
for (const [ad, oyun] of [["yok", 0], ["var", 1]]) {
  const k = path.join(gec, ad); fs.mkdirSync(path.join(k, "mobile"), { recursive: true });
  for (const f of ["index.html", "manifest.webmanifest", "gizlilik.html", "destek.html"]) fs.symlinkSync(path.join(KOK, f), path.join(k, f));
  fs.cpSync(path.join(KOK, "assets"), path.join(k, "assets"), { recursive: true });
  fs.mkdirSync(path.join(k, "data")); for (const f of ["products.js", "campaigns.js"]) fs.symlinkSync(path.join(KOK, "data", f), path.join(k, "data", f));
  for (const f of ["node_modules", "mp"]) fs.symlinkSync(path.join(M, f), path.join(k, "mobile", f));
  fs.copyFileSync(path.join(M, "build-www.js"), path.join(k, "mobile/build-www.js"));
  if (oyun) { fs.mkdirSync(path.join(k, "mobile/oyun")); fs.copyFileSync(path.join(KOK, "tools/oyun-deneme/index.html"), path.join(k, "mobile/oyun/index.html")); fs.writeFileSync(path.join(k, "mobile/oyun/.DS_Store"), "x"); }
  execFileSync(process.execPath, [path.join(k, "mobile/build-www.js")], { stdio: "ignore" });
}
const W = ad => path.join(gec, ad, "mobile/www");
bak("paket: oyun yoksa klasör ve işaret yok, varsa ikisi de var, gizli dosya girmez", !fs.existsSync(path.join(W("yok"), "assets/oyun")) && !/DIPBU_OYUN/.test(fs.readFileSync(path.join(W("yok"), "index.html"), "utf8")) && fs.readdirSync(path.join(W("var"), "assets/oyun")).join() === "index.html" && /DIPBU_OYUN = 1/.test(fs.readFileSync(path.join(W("var"), "index.html"), "utf8")));
const TUR = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", png: "image/png", woff2: "font/woff2", jpg: "image/jpeg" };
const sun = kok => new Promise(ok => { const s = http.createServer((q, r) => { const p = path.join(kok, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html")); fs.readFile(p, (h, v) => { r.writeHead(h ? 404 : 200, { "content-type": TUR[p.split(".").pop()] || "application/octet-stream" }); r.end(h ? "" : v); }); }).listen(0, "127.0.0.1", () => ok(s)); });
const S = { yok: await sun(W("yok")), var: await sun(W("var")) }, B = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const AV = fs.readFileSync(path.join(KOK, "assets/icon-512.png")), kisi = (id, ad, k, h) => ({ id, ad, k, g: [], a: [], c: [], m: [], av: { t: h.repeat(32), at: 1, cins: k } });
const UYE = JSON.stringify({ oturum: "oturum.ali", ad: "Ali", eposta: "ali@example.com", saglayici: "google" });
const HAK = { plus: false, plusBitis: 0, odeme: false, jeton: 0, hediye: 0, uye: true, manken: { kalan: 3, sinir: 3, ek: 0, yenilenme: Date.now() + 2e8 }, foto: { kalan: 25, sinir: 25, yenilenme: 0 } };
async function ac(o = {}) {
  const c = await B.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: RES ? 2 : 1, hasTouch: true, isMobile: true }), p = await c.newPage(), hata = [], istek = []; p.on("pageerror", e => hata.push(String(e)));
  await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const u = new URL(r.request().url()), H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: H });
    if (u.hostname === "dipbu.app" && u.pathname.startsWith("/data/")) { const d = path.join(KOK, u.pathname); if (u.pathname.endsWith("ilk.js") || !fs.existsSync(d) || o.veriYok) return r.fulfill({ status: 404, headers: H, body: "" }); return r.fulfill({ status: 200, headers: Object.assign({ "content-type": "text/javascript" }, H), body: fs.readFileSync(d) }); }
    if (u.pathname.startsWith("/api/")) istek.push(u.pathname);
    if (/^\/api\/avatar\/\w+\.jpg$/.test(u.pathname)) return o.avYok ? r.fulfill({ status: 404, headers: H }) : r.fulfill({ status: 200, headers: Object.assign({ "content-type": "image/jpeg" }, H), body: AV });
    if (u.pathname === "/api/hak/durum") return r.fulfill({ status: 200, headers: H, json: Object.assign({}, HAK, o.hak) });
    if (u.pathname === "/api/uye/veri") return r.fulfill({ status: 200, headers: H, json: { veri: {}, surum: 0, uye: { ad: "Ali", eposta: "ali@example.com", saglayici: "google" } } });
    return r.abort();
  });
  await p.addInitScript(([ks, uye, hy]) => { if (top !== window) { if (hy) window.HAZIR_YOK = 1; window.SOR = JSON.parse(localStorage.getItem("test-sor") || "null"); return; }
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { DipbuGeri: { izin: a => { (window.IZIN = window.IZIN || []).push(a.acik); return Promise.resolve(); } }, DipbuGiris: {} } };
    if (localStorage.getItem("test-kur")) return; localStorage.setItem("test-kur", "1"); localStorage.setItem("ir-onb", "true"); localStorage.setItem("ir-consent", '"no"'); if (ks) localStorage.setItem("ir-kisiler", JSON.stringify(ks)); if (uye) localStorage.setItem("ir-uye", uye);
  }, [o.kisiler || null, o.uye ? UYE : null, !!o.hazirYok]);
  await p.goto("http://127.0.0.1:" + S[o.paket || "var"].address().port + "/"); await p.waitForSelector(".kbub .kb", { timeout: 30000 }); await p.waitForTimeout(600);
  const oyun = () => p.frames().find(f => /\/oyun\//.test(f.url())), gelen = async () => { for (let i = 0; i < 60; i++) { const f = oyun(), g = f ? await f.evaluate(() => window.GELEN).catch(() => null) : null; if (g && g.length) return g; await p.waitForTimeout(100); } return []; };
  const foto = async ad => { if (RES) await p.screenshot({ path: path.join(RES, ad + ".png") }); };
  return { c, p, hata, istek, oyun, gelen, foto, dug: () => p.locator('[data-oyun="ac"]'), yol: () => p.evaluate(() => location.hash) };
}
{ const t = await ac({ paket: "yok" }); bak("oyun pakette yoksa düğme yok, adresi de açılmaz", await t.dug().count() === 0 && await t.p.evaluate(async () => { location.hash = "#/oyun"; await new Promise(r => setTimeout(r, 300)); return !document.querySelector(".oyn") && /bulunamadı/.test(document.getElementById("app").textContent); })); await t.c.close(); }
{ // Tek avatar: soru sorulmaz, avatar görseli gider, adres ve kişisel bilgi gitmez; ürüne git, geri, kapat
  const t = await ac({ uye: 1, kisiler: [Object.assign(kisi("k1", "Ali", "erkek", "a"), { boy: 181, kilo: 77, g: ["h:M", "h:38"], a: ["a:42"] }), { id: "k9", ad: "Can", k: "cocuk", g: [], a: [], c: [], m: [] }] }), p = t.p; await t.foto("1-ana-sayfa"); bak("düğmenin adı Prova, ekranda \"oyun\" yazmaz", (await t.dug().innerText()).trim() === "Prova" && !/oyun/i.test(await p.locator("#app").innerText()));
  const urun = await p.evaluate(() => { const D = window.DEALS; const a = D[3], b = D.find(x => x.bp > 0 && x.bp < x.now) || D[9]; const l = [a, b].map(x => ({ u: x.u, s: x.s, p: x.p })); l.push({ u: a.u + "yok", s: a.s, p: a.p }, { u: "javascript:1", s: a.s, p: a.p }, { u: a.u, s: "constructor", p: a.p }); localStorage.setItem("test-sor", JSON.stringify(l)); return l; });
  const y0 = await p.evaluate(() => { scrollTo(0, 260); return scrollY; }); await p.evaluate(() => scrollTo(0, 0)); await t.dug().tap(); let g = await t.gelen();
  bak("tek avatarla doğrudan açılır, avatar görsel metni olarak gider", await t.yol() === "#/oyun" && g[0].tip === "basla" && /^data:image\/jpeg;base64,/.test(g[0].avatar.resim) && g[0].avatar.cins === "erkek" && g[0].cins === "erkek", g[0] && Object.keys(g[0]));
  bak("oyuna avatarın adresi, ad, boy, kilo ve hesap gitmez", Object.keys(g[0]).sort().join() === "avatar,beden,cins,dipbu,guvenli,mp,tip" && Object.keys(g[0].avatar).sort().join() === "cins,resim");
  bak("kayıtlı bedenler olduğu gibi gider, yüz tanıma dosyaları gösterilen yerde", JSON.stringify(g[0].beden) === '{"giyim":["M","38"],"ayakkabi":["42"]}' && await t.oyun().evaluate(async y => (await Promise.all(["vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm", "face_landmarker.task"].map(d => fetch(y + d, { method: "HEAD" })))).every(r => r.ok), g[0].mp), g[0].beden);
  await t.oyun().waitForSelector("#l li", { timeout: 15000 }); g = await t.gelen(); const c = g.find(m => m.tip === "urunler").l, ek = await p.evaluate(u => { const x = window.DEALS.find(y => y.u === u); return x.bp > 0 && x.bp < x.now ? x.bp : x.now; }, urun[1].u);
  bak("fiyat o anki listeden: var, yok; bozuk soru atlanır", c.length === 3 && c[0].durum === "var" && c[1].fiyat === ek && / TL$/.test(c[1].yazi) && c[2].durum === "yok", c); await t.foto("2-oyun");
  bak("oyun açıkken iPhone'da kenardan geri kapalı", (await p.evaluate(() => window.IZIN)).at(-1) === false);
  await t.oyun().evaluate(() => { window.IZ = 1; }); await t.oyun().locator("#l button").first().tap(); await p.waitForSelector(".it-name"); await p.waitForTimeout(300);
  const g2 = (await t.gelen()).at(-1); bak("ürüne gidince ürün açılır, oyun gizlenir ve durur", /^#\/dipbu\?p=/.test(await t.yol()) && !(await p.locator(".oyn").isVisible()) && g2.tip === "dur" && (await p.evaluate(() => window.IZIN)).at(-1) === true, g2);
  await p.locator("[data-back]").first().tap(); await p.waitForTimeout(500); const g3 = (await t.gelen()).at(-1); bak("geri gelince oyun kaldığı yerden sürer", await p.locator(".oyn").isVisible() && await t.oyun().evaluate(() => window.IZ) === 1 && g3.tip === "devam" && await p.locator(".oyn").count() === 1, g3);
  await p.locator(".oyn-x").tap(); await p.waitForTimeout(500); bak("çarpı ana sayfaya döner, oyun bellekten çıkar", await t.yol() === "#/" && await p.locator(".oyn").count() === 0 && await t.dug().isVisible() && !(await p.evaluate(() => document.body.classList.contains("oyn-acik"))));
  await t.dug().tap(); await t.gelen(); await p.goBack(); await p.waitForTimeout(500); bak("telefonun geri tuşu da kapatır", await t.yol() === "#/" && await p.locator(".oyn").count() === 0);
  await t.dug().tap(); await t.gelen(); await t.oyun().locator("#k").tap(); await p.waitForTimeout(500); bak("oyunun kendi çıkışı kapatır", await t.yol() === "#/" && await p.locator(".oyn").count() === 0);
  bak("hata yok; avatar dışında üretim isteği yok", !t.hata.length && !t.istek.some(y => /manken|kombin|\/avatar(\/sec)?$/.test(y)), [t.hata, t.istek]); await t.c.close(); }
{ const t = await ac({ uye: 1, kisiler: [kisi("k1", "Ali", "erkek", "a"), kisi("k2", "Ece", "kadin", "b")] }); await t.dug().tap(); await t.p.waitForTimeout(400); await t.foto("3-kim"); const s = await t.p.locator("#sheet").innerText(); await t.p.locator('[data-oyun="k:k2"]').tap(); const g = await t.gelen();
  bak("iki avatarda kim diye sorar, seçilenle açılır; kapatınca ana sayfa", /Kim denesin/.test(s) && /Ali[\s\S]*Ece/.test(s) && g[0].avatar.cins === "kadin"); await t.p.locator(".oyn-x").tap(); await t.p.waitForTimeout(700); bak("seçim penceresinin kaydı geçmişte kalmaz", await t.yol() === "#/" && await t.p.locator("#sheet, .oyn").count() === 0, await t.yol()); await t.c.close(); }
{ const t = await ac(); await t.dug().tap(); await t.p.waitForTimeout(400); await t.foto("4-girissiz"); const s = await t.p.locator("#sheet").innerText(); await t.p.locator('[data-oyun="manken"]').tap(); const g = await t.gelen(); bak("girişsiz: giriş ya da manken; mankenle avatar boş gider", /Giriş yap/.test(s) && /Mankenle dene/.test(s) && g[0].avatar === null && !("beden" in g[0]) && g[0].cins === "kadin", s); await t.p.locator(".oyn-x").tap(); await t.p.waitForTimeout(500);
  await t.dug().tap(); await t.p.waitForTimeout(300); await t.p.locator('[data-oyun="avatar"]').tap(); await t.p.waitForTimeout(300); bak("girişsiz: Giriş yap üye ol ekranını açar", await t.p.locator(".uyeol-s").count() === 1 && !t.hata.length, t.hata); await t.c.close(); }
{ const t = await ac({ uye: 1, kisiler: [{ id: "k1", ad: "Ali", k: "erkek", g: [], a: [], c: [], m: [] }] }); await t.dug().tap(); await t.p.waitForTimeout(400); await t.foto("5-avatarsiz"); await t.p.locator('[data-oyun="avatar"]').tap(); await t.p.waitForTimeout(500); bak("avatarsız üye: Avatar oluştur kişinin sayfasını açar", await t.yol() === "#/kisi/k1" && await t.p.locator("[data-av-olustur]").count() === 1, await t.yol()); await t.c.close(); }
{ const t = await ac({ uye: 1, hak: { avatarDolu: true } }); await t.p.waitForTimeout(800); await t.p.evaluate(() => { location.hash = "#/profil"; }); await t.p.waitForTimeout(700); await t.p.evaluate(() => { location.hash = "#/"; }); await t.p.waitForTimeout(500); await t.dug().tap(); const g = await t.gelen(); bak("avatar hakkı bitmiş üyeye sorulmaz, mankenle açılır", g.length && g[0].avatar === null && await t.p.locator("#sheet").count() === 0); await t.c.close(); }
{ const t = await ac({ uye: 1, avYok: 1, kisiler: [kisi("k1", "Ali", "erkek", "a")] }); await t.dug().tap(); const g = await t.gelen(); bak("avatar inmezse haber verir, mankenle açılır", g[0].avatar === null && /mankenle açıldı/.test(await t.p.locator("#toast").innerText())); await t.c.close(); }
{ const t = await ac({ uye: 1, hazirYok: 1, kisiler: [kisi("k1", "Ali", "erkek", "a")] }); await t.p.clock.install(); await t.dug().tap(); await t.p.waitForTimeout(300); await t.foto("6-aciliyor"); const s0 = await t.p.locator(".oyn").innerText(); await t.p.clock.runFor(31000); const s1 = await t.p.locator(".oyn").innerText(); await t.foto("7-acilamadi"); await t.p.locator('[data-oyun="yeniden"]').tap(); const s2 = await t.p.locator(".oyn").innerText();
  bak("oyun cevap vermezse 30 sn'de Yeniden dene çıkar", /açılıyor/.test(s0) && /açılamadı/.test(s1) && /açılıyor/.test(s2), [s0, s1, s2]); await t.p.locator(".oyn-x").tap(); await t.p.clock.runFor(1000); bak("açılamayan oyun kapatılabilir", await t.p.locator(".oyn").count() === 0); await t.c.close(); }
await B.close(); Object.values(S).forEach(s => s.close()); fs.rmSync(gec, { recursive: true, force: true });
console.log(kalan ? kalan + " test kaldı" : "hepsi geçti"); process.exit(kalan ? 1 : 0);
