/* Giriş süresi ve Apple girişinin iptali (api/uye.js): gerçek Worker kodu, sahte Google/Apple, ağa çıkmaz.
       npm i --no-save miniflare@4 && node tools/giris-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), API = path.join(path.dirname(fileURLToPath(import.meta.url)), "../api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), ec = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), GUN = 864e5;
const ist = []; let iptalDurum = 200, baskasi = false;   // Apple'a giden istekler
const sirDogru = s => { const [a, b, c] = s.split("."), bas = JSON.parse(Buffer.from(a, "base64url")), ic = JSON.parse(Buffer.from(b, "base64url"));
  return crypto.verify("sha256", Buffer.from(a + "." + b), { key: ec.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(c, "base64url")) && bas.alg === "ES256" && bas.kid === "ANAHTAR123" && ic.iss === "TAKIM12345" && ic.aud === "https://appleid.apple.com" && ic.exp - ic.iat <= 600 ? ic.sub : ""; };
const disari = async req => {
  if (/oauth2\/v3\/certs|auth\/keys/.test(req.url)) return Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] });
  if (/appleid\.apple\.com\/auth\/(token|revoke)/.test(req.url)) {
    const g = Object.fromEntries(new URLSearchParams(await req.text())); g.yol = req.url.split("/").pop(); g.sir = sirDogru(g.client_secret); delete g.client_secret; ist.push(g);
    if (!g.sir) return Response.json({ error: "invalid_client" }, { status: 400 });
    if (g.yol === "revoke") return new Response("", { status: iptalDurum });
    return /^kod-/.test(g.code) ? Response.json({ refresh_token: "yenile-" + g.code, id_token: "a." + b64({ sub: baskasi ? "baska" : g.code.slice(4) }) + ".b" }) : Response.json({ error: "invalid_grant" }, { status: 400 });
  }
  return new Response("{}", { status: 599 });
};
const kur = ek => new MF.Miniflare({ modules: [{ type: "ESModule", path: path.join(API, "__t.js"), contents: `import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Manken, Defter, Avatar, Bildirim };
export class UyeT extends Uye { alarmT() { return this.alarm(); } async depoT() { return Object.fromEntries(await this.ctx.storage.list()); } }
export default { async fetch(r, env, ctx) { if (new URL(r.url).pathname === "/__tik") { await W.scheduled({ scheduledTime: Date.UTC(2026, 11, 23, 6, 7) }, env, ctx); return new Response("ok"); } if (new URL(r.url).pathname !== "/__t") return W.fetch(r, env, ctx); const g = await r.json(), N = env.UYE.get(env.UYE.idFromName(g.n)); return Response.json({ r: (await N[g.m]()) ?? null }); } };` },
  ...fs.readdirSync(API).filter(f => f.endsWith(".js")).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") }))], modulesRoot: API, compatibilityDate: "2026-08-01", outboundService: disari,
  durableObjects: Object.fromEntries([["UYE", "UyeT"], ["MANKEN", "Manken"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: Object.assign({ GOOGLE_AUD: "gaud", APPLE_AUD: "app.dipbu,app.dipbu.web", GIRISSIZ_HAFTA: "0" }, ek) });
const ANAHTAR = { APPLE_TEAM_ID: "TAKIM12345", APPLE_GIRIS_KEY_ID: "ANAHTAR123", APPLE_GIRIS_KEY: ec.privateKey.export({ type: "pkcs8", format: "pem" }) };
async function dene(ek, is) {
  const mf = kur(ek), U = String(await mf.ready).replace(/\/$/, "");
  const api = async (yol, g, o, y) => { const r = await fetch(U + yol, { method: y || "POST", headers: Object.assign({ origin: "https://dipbu.app", "content-type": "application/json" }, o ? { authorization: "Bearer " + o } : {}), body: g ? JSON.stringify(g) : undefined }); return { st: r.status, j: await r.json().catch(() => null) }; };
  const D = async (n, m) => (await (await fetch(U + "/__t", { method: "POST", body: JSON.stringify({ n, m }) })).json()).r;
  const belge = (s, sub, aud) => { const t = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: s === "apple" ? "https://appleid.apple.com" : "https://accounts.google.com", aud: aud || "gaud", sub, email: sub + "@ornek.com", email_verified: true, iat: t, exp: t + 3000 }); return g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url"); };
  const depo = async (sub, f) => { let d; for (let i = 0; i < 40; i++) { d = await D("apple:" + sub, "depoT"); if (f(d)) break; await new Promise(r => setTimeout(r, 50)); } return d; };
  try { await is({ U, api, D, belge, depo }); } finally { await mf.dispose(); }
}
await dene(ANAHTAR, async ({ U, api, D, belge, depo }) => {
  // --- Giriş süresi ---
  const g = (await api("/uye/giris", { saglayici: "google", token: belge("google", "ayse") })).j.oturum, ham = await D("__ayar__", "anahtar");
  const yaz = (e, t) => { const y = b64({ k: "google:ayse", t: t || 1, e }); return y + "." + crypto.createHmac("sha256", Buffer.from(ham, "base64url")).update(y).digest("base64url"); }, bitis = o => JSON.parse(Buffer.from(o.split(".")[0], "base64url")).e, oku = o => api("/uye/veri", null, o, "GET");
  const r1 = await oku(g); bak("yeni girişte oturum yenilenmez", r1.st === 200 && !r1.j.oturum);
  const r2 = await oku(yaz(Date.now() + 100 * GUN)); bak("80 gün önceki giriş: açılışta 180 günlük yeni oturum gelir ve çalışır", r2.j.oturum && bitis(r2.j.oturum) > Date.now() + 179 * GUN && (await oku(r2.j.oturum)).st === 200, r2.j);
  bak("eski oturum bitişine kadar geçerli kalır (öteki istekler kesilmez)", (await oku(yaz(Date.now() + 100 * GUN))).st === 200);
  const r3 = await oku(yaz(Date.now() - 1000)), r4 = await oku(yaz(Date.now() + 100 * GUN, 2)), r5 = await oku(g.slice(0, -4) + "AAAA"); bak("bitmiş, başka sürüm ve imzası bozuk oturum yenilenmez", [r3, r4, r5].every(r => r.st === 401 && !r.j.oturum), [r3, r4, r5]);
  await api("/uye/sil", {}, g); bak("silinen hesabın eski oturumu yenilenmez", (await oku(yaz(Date.now() + 100 * GUN))).st === 401 && !ist.length);

  // --- Apple: telefon ---
  const gir = (sub, aud, kod) => api("/uye/giris", { saglayici: "apple", token: belge("apple", sub, aud), kod }), a = await gir("ali", "app.dipbu", "kod-ali"), d1 = await depo("ali", d => d.apple);
  bak("Apple girişi (telefon): kod belirtece çevrilir, imza ve istemci doğru, dönüş adresi gitmez", a.st === 200 && d1.apple.b === "yenile-kod-ali" && ist[0].sir === "app.dipbu" && ist[0].client_id === "app.dipbu" && ist[0].grant_type === "authorization_code" && !("redirect_uri" in ist[0]), [d1, ist[0]]);
  bak("belirteç istemciye verilmez", !/yenile-kod/.test(JSON.stringify([a.j, (await oku(a.j.oturum)).j])));
  ist.length = 0; const s1 = await api("/uye/sil", {}, a.j.oturum);
  bak("hesap silinince Apple'a iptal gider, sunucuda bir şey kalmaz", s1.j.ok && s1.j.apple === "iptal" && ist.length === 1 && ist[0].yol === "revoke" && ist[0].token === "yenile-kod-ali" && ist[0].token_type_hint === "refresh_token" && ist[0].sir === "app.dipbu" && !Object.keys(await D("apple:ali", "depoT")).length, [s1.j, ist]);

  // --- Apple: site (kod dönüş sayfasından gelir) ---
  const istek = "w".repeat(32), f = new FormData(); f.set("state", istek + ".w"); f.set("id_token", belge("apple", "wed", "app.dipbu.web")); f.set("code", "kod-wed"); await fetch(U + "/uye/donus/apple", { method: "POST", body: f });
  const don = (await api("/uye/donus/sonuc?istek=" + istek, null, null, "GET")).j; ist.length = 0; await gir("wed", "app.dipbu.web", don.kod); const d2 = await depo("wed", d => d.apple);
  bak("Apple girişi (site): kod dönüşten gelir, dönüş adresi girişteki ile aynı", don.kod === U + "/uye/donus/apple|kod-wed" && d2.apple.c === "app.dipbu.web" && ist[0].redirect_uri === U + "/uye/donus/apple" && ist[0].sir === "app.dipbu.web", [don.kod, d2, ist]);

  // --- İki adres: dipbu.app/api ve eski workers.dev (api/adres.js) ---
  const isAp = "p".repeat(32), fa = new FormData(); fa.set("state", isAp + ".w"); fa.set("id_token", belge("apple", "api", "app.dipbu.web")); fa.set("code", "kod-api"); await fetch(U + "/api/uye/donus/apple", { method: "POST", body: fa });
  const da = (await api("/api/uye/donus/sonuc?istek=" + isAp, null, null, "GET")).j; ist.length = 0; const ga = await api("/api/uye/giris", { saglayici: "apple", token: belge("apple", "api", "app.dipbu.web"), kod: da.kod }); await depo("api", d => d.apple);
  bak("yeni adresten giriş: dönüş adresi /api'li, oturum iki adreste de geçerli", ga.st === 200 && ist[0].redirect_uri === U + "/api/uye/donus/apple" && ist[0].code === "kod-api" && (await oku(ga.j.oturum)).st === 200 && (await api("/api/uye/veri", null, ga.j.oturum, "GET")).st === 200, [da, ga.st, ist]);
  const ham2 = (yol, h) => fetch(U + yol, { headers: Object.assign({ authorization: "Bearer " + ga.j.oturum }, h), redirect: "manual" }).then(r => r.status);
  bak("aynı adresten GET (Origin yazılmaz) çalışır; başka siteden ve eski adresten Origin'siz istek geçmez", (await ham2("/api/uye/veri", { referer: U + "/profil" })) === 200 && (await ham2("/api/uye/veri", { "sec-fetch-site": "same-origin" })) === 200 && (await ham2("/api/uye/veri", { "sec-fetch-site": "cross-site", referer: "https://ornek.com/" })) === 403 && (await ham2("/uye/veri", { referer: U + "/profil" })) === 403 && (await ham2("/api/uye/veri", { origin: "https://ornek.com" })) === 403);
  const on = await fetch(U + "/api/hak/durum", { method: "OPTIONS", headers: { origin: "capacitor://localhost" } }); bak("uygulamanın ön isteği yeni adreste izinli", on.status === 204 && on.headers.get("access-control-allow-origin") === "capacitor://localhost");
  const bas = async (s, q) => { const r = await fetch(U + "/api/uye/basla/" + s + q, { redirect: "manual" }), l = r.headers.get("location"); return { st: r.status, u: l && new URL(l), p: l ? Object.fromEntries(new URL(l).searchParams) : {} }; }, Q = "?istek=" + isAp + "&k=a", bg = await bas("google", Q), ba = await bas("apple", Q);
  bak("giriş sayfasını sunucu açar; panelde kayıtlı eski dönüş adresiyle", bg.st === 302 && bg.u.origin === "https://accounts.google.com" && bg.p.client_id === "gaud" && bg.p.redirect_uri === "https://dipbu-api.dipbu-app.workers.dev/uye/donus/google" && bg.p.response_type === "id_token" && bg.p.response_mode === "form_post" && bg.p.state === isAp + ".a" && bg.p.nonce === isAp &&
    ba.u.origin === "https://appleid.apple.com" && ba.p.client_id === "app.dipbu.web" && ba.p.redirect_uri === "https://dipbu-api.dipbu-app.workers.dev/uye/donus/apple" && ba.p.response_type === "code id_token", [bg, ba]);
  bak("eksik ya da başka giriş isteği yönlendirilmez", (await bas("google", "?istek=kisa&k=a")).st === 400 && (await bas("baska", Q)).st === 400 && (await bas("apple", "?istek=" + isAp + "&k=x")).st === 400);
  // --- Giriş bitince uygulamaya dönüş ---
  const donus = async (kay, belgesiz) => { const x = "d".repeat(31) + kay, g = new FormData(); g.set("state", x + "." + kay); if (belgesiz) g.set("error", "access_denied"); else g.set("id_token", belge("apple", "don" + kay, "app.dipbu.web")); const r = await fetch(U + "/api/uye/donus/apple", { method: "POST", body: g, redirect: "manual" }); return { st: r.status, l: r.headers.get("location"), m: await r.text(), s: (await api("/api/uye/donus/sonuc?istek=" + x, null, null, "GET")).j }; };
  const di = await donus("i"), dh = await donus("i", true), dn = await donus("a"), dw = await donus("w");
  bak("iPhone: giriş bitince sayfa hemen uygulamaya döner, takılırsa düğme çıkar, belge istekle alınır", di.st === 200 && /a=true;.*location\.href="app\.dipbu:\/\/giris"/.test(di.m) && /href="app\.dipbu:\/\/giris">Dipbu'ya dön/.test(di.m) && !!di.s.token && (await bas("google", "?istek=" + isAp + "&k=i")).p.state === isAp + ".i", di);
  bak("iPhone: giriş yarıda kalırsa pencere yine kapanır, belge olmaz", /location\.href="app\.dipbu:\/\/giris\?hata=1"/.test(dh.m) && dh.s.bekliyor === true, dh);
  bak("Android: sayfa hemen uygulamayı açar; açıklama yazısı yok, site penceresi değişmedi", dn.st === 200 && /location\.href="app\.dipbu:\/\/giris"/.test(dn.m) && !/dönüyorsun/.test(dn.m) && !!dn.s.token && /window\.close/.test(dw.m) && !/app\.dipbu/.test(dw.m), [dn, dw]);
  // Telefonlarda kurulu eski paketler: sunucudan açan (k=a, dipbu.app/api) ve sağlayıcıyı kendisi açan (266 öncesi, workers.dev), Google ve Apple
  const eski = []; for (const [i, [kok, s]] of [["/api", "google"], ["/api", "apple"], ["", "google"], ["", "apple"]].entries()) {
    const x = "e".repeat(31) + i, g = new FormData(); g.set("state", x + ".a"); g.set("id_token", belge(s, "eski" + i, s === "apple" ? "app.dipbu.web" : undefined)); if (s === "apple") g.set("code", "kod-eski" + i);
    const r = await fetch(U + kok + "/uye/donus/" + s, { method: "POST", body: g }), m = await r.text(), v = (await api(kok + "/uye/donus/sonuc?istek=" + x, null, null, "GET")).j, y = await api(kok + "/uye/giris", { saglayici: v.saglayici, token: v.token, kod: v.kod });
    eski.push(r.status === 200 && /app\.dipbu:\/\/giris/.test(m) && v.saglayici === s && y.st === 200 && !!y.j.oturum); }
  bak("eski paketler (266 öncesi ve 266-282): Google ve Apple girişi baştan sona çalışır", eski.length === 4 && eski.every(Boolean) && (await bas("google", Q)).p.state === isAp + ".a" && (await bas("apple", Q)).p.state === isAp + ".a", eski);
  const SW = (await import("./site/worker.js")).default, gel = []; await SW.fetch(new Request("https://dipbu.app/api/uye/veri?a=1", { method: "PUT", body: "x" }), { API: { fetch: async r => { gel.push(r.method + " " + r.url + " " + await r.text()); return new Response(""); } } });
  bak("site Worker'ı /api isteğini olduğu gibi aktarır", gel[0] === "PUT https://dipbu.app/api/uye/veri?a=1 x", gel);

  // --- Aksaklıklar ---
  baskasi = true; await gir("baska1", "app.dipbu", "kod-baska1"); await new Promise(r => setTimeout(r, 300)); bak("belirteç başka kimliğe aitse saklanmaz", !(await D("apple:baska1", "depoT")).apple); baskasi = false;
  const k = await gir("kotu", "app.dipbu", "gecersiz"); ist.length = 0; const s2 = await api("/uye/sil", {}, k.j.oturum); bak("kod kabul edilmese de giriş ve silme çalışır; kişiye elle kaldırma söylenir", k.st === 200 && s2.j.ok && s2.j.apple === "elle" && !ist.length, s2.j);
  const b = await gir("bir", "app.dipbu", "kod-bir"); await depo("bir", d => d.apple); iptalDurum = 503; const s3 = await api("/uye/sil", {}, b.j.oturum), d3 = await D("apple:bir", "depoT"); await D("apple:bir", "alarmT"); const d4 = await D("apple:bir", "depoT"); iptalDurum = 200; await D("apple:bir", "alarmT");
  bak("Apple'a ulaşılamazsa hesap yine silinir, yalnız iptal bekler ve yeniden denenince biter", s3.j.ok && s3.j.apple === "iptal" && Object.keys(d3).join() === "iptal" && d4.iptal.n === 1 && !Object.keys(await D("apple:bir", "depoT")).length, [s3.j, d3, d4]);
  const c = await gir("cem", "app.dipbu", "kod-cem"); await depo("cem", d => d.apple); iptalDurum = 503; await api("/uye/sil", {}, c.j.oturum); for (let i = 0; i < 5; i++) await D("apple:cem", "alarmT"); bak("5 denemeden sonra belirteç silinir", !Object.keys(await D("apple:cem", "depoT")).length);
  const e = await gir("ece", "app.dipbu", "kod-ece"); await depo("ece", d => d.apple); await api("/uye/sil", {}, e.j.oturum); await gir("ece", "app.dipbu", ""); ist.length = 0; iptalDurum = 200; await D("apple:ece", "alarmT");
  bak("silip hemen yeniden üye olanın girişi bekleyen iptalle düşmez", !ist.length && !!(await D("apple:ece", "depoT")).profil);
});
await dene({}, async ({ api, belge }) => { ist.length = 0; const a = await api("/uye/giris", { saglayici: "apple", token: belge("apple", "ali", "app.dipbu"), kod: "kod-ali" }), s = await api("/uye/sil", {}, a.j.oturum);
  bak("anahtar girilmeden giriş ve hesap silme eskisi gibi çalışır", a.st === 200 && s.st === 200 && s.j.ok && s.j.apple === "elle" && !ist.length, s.j); });
await dene({ GIRIS_DONUS: "google" }, async ({ U }) => { const d = async s => new URL((await fetch(U + "/api/uye/basla/" + s + "?istek=" + "g".repeat(32) + "&k=w", { redirect: "manual" })).headers.get("location")).searchParams.get("redirect_uri");
  bak("dönüş adresi yalnız GIRIS_DONUS'ta yazan sağlayıcıda yenidir", (await d("google")) === "https://dipbu.app/api/uye/donus/google" && (await d("apple")) === "https://dipbu-api.dipbu-app.workers.dev/uye/donus/apple"); });
const saglik = async (U, f) => { let s; await fetch(U + "/__tik"); for (let i = 0; i < 60; i++) { s = (await (await fetch(U + "/saglik")).json()).uye.appleIptal; if (f(s)) break; await new Promise(r => setTimeout(r, 50)); } return s; };
await dene(ANAHTAR, async ({ U }) => { ist.length = 0; const s = await saglik(U, x => x.t), n = ist.length; await saglik(U, () => false);
  bak("anahtar kontrolü: Apple anahtarı tanıyınca geçerli yazar, iki istemciyle, haftada bir; anahtar görünmez", s.gecerli && s.anahtar && s.no && !s.hata && n === 2 && ist.length === 2 && ist.map(i => i.sir).join() === "app.dipbu,app.dipbu.web" && !/PRIVATE|ANAHTAR123/.test(JSON.stringify(s)), [s, ist]); });
await dene(Object.assign({}, ANAHTAR, { APPLE_GIRIS_KEY: ANAHTAR.APPLE_GIRIS_KEY.replace(/\n/g, " ") }), async ({ U }) => { const s = await saglik(U, x => x.t); bak("anahtar kontrolü: tek satıra yapıştırılmış anahtar da okunur", s.gecerli, s); });
await dene(Object.assign({}, ANAHTAR, { APPLE_GIRIS_KEY_ID: "BASKA12345" }), async ({ U }) => { const s = await saglik(U, x => x.t); bak("anahtar kontrolü: Apple tanımazsa geçersiz", !s.gecerli && /invalid_client/.test(s.hata), s); });
await dene(Object.assign({}, ANAHTAR, { APPLE_GIRIS_KEY: "bozuk" }), async ({ U }) => { const s = await saglik(U, x => x.t); bak("anahtar kontrolü: okunamayan anahtar geçersiz", !s.gecerli && s.hata === "anahtar-okunamadi" && !/bozuk/.test(JSON.stringify(s)), s); });
await dene({}, async ({ U }) => { ist.length = 0; const s = await saglik(U, () => false); bak("anahtar kontrolü: anahtar yoksa Apple'a istek gitmez", !s.anahtar && !s.no && !s.gecerli && !s.t && !ist.length, s); });
console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
