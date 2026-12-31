/* Bildirim sunucusunun testi: gerçek Worker kodu (api/), sahte Firebase ve sahte Google. Ağa çıkmaz, kimseye bildirim gitmez.
   Ürün yenileme tarafı da gerçektir: tools/feed/bildir.js sahte bir katalogla bu sunucuya aktarır.
       npm i --no-save miniflare@4 && node tools/bildirim-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const { AYAR, trAn, trHaftaGunu, etkinAn, sessizMi } = await import("../api/bildirim-ayar.js");

const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + (typeof ay === "string" ? ay : JSON.stringify(ay)) + ")")); };
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const SA = { client_email: "test@ornek.iam", project_id: "sahte", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };
const SAAT = 3600e3, GUN = 24 * SAAT, PAROLA = "Test-parola-yalnizca-deneme-1", KOKEN = "https://dipbu.app";

// --- sahte dış dünya ---
const yoklanan = [];   // yalnızca adres denetimi (validate_only): telefona gitmez
let giden = [], fcmHata = null, oauthHata = 0; const yanitlar = [];   // giden: FCM'e gelen iletiler; fcmHata(ileti) → durum kodu
const disari = async req => {
  const u = req.url;
  if (u.includes("/oauth2/v3/certs")) return Response.json({ keys: [Object.assign(publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] });
  if (u.includes("oauth2.googleapis.com/token") && oauthHata) return new Response("hata", { status: oauthHata });
  if (u.includes("oauth2.googleapis.com/token")) return Response.json({ access_token: "erisim" });
  if (u.includes("messages:send")) {
    const b = await req.json(), m = b.message, h = fcmHata && fcmHata(m);
    if (h) return Response.json({ error: { status: h === 404 ? "UNREGISTERED" : "INTERNAL" } }, { status: h });
    (b.validate_only ? yoklanan : giden).push(m); return Response.json({ name: "x" });
  }
  return new Response("beklenmeyen istek: " + u, { status: 599 });
};
const dosya = ad => ({ type: "ESModule", path: path.join(KOK, "api", ad), contents: fs.readFileSync(path.join(KOK, "api", ad), "utf8") });
// tik: nesnenin kendi alarmı o sırada gönderiyorsa bitmesi beklenir (beklemezse hemen döner, test yarım gönderimi sayar)
const giris = { type: "ESModule", path: path.join(KOK, "api", "__test.js"), contents: `
const KAYIT = []; for (const m of ["log", "error", "warn", "info"]) { const e = console[m]; console[m] = (...a) => { KAYIT.push(a.map(String).join(" ")); }; }
import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Uye, Manken, Defter, Avatar };
export class BildirimT extends Bildirim { kay(ms) { this._kay = ms; return this._simdi(); } sql(s, b) { return this._q(s, ...(b || [])); } async an() { return this.ctx.storage.getAlarm(); } kayitlar() { return KAYIT; } async tik() { while (this._calisiyor) await new Promise(r => setTimeout(r, 5)); return super.tik(); } async alarmDene() { await this.alarm(); return true; } }
export default { async fetch(r, env, ctx) { if (new URL(r.url).pathname === "/__t") { const g = await r.json(); return Response.json({ r: (await env.BILDIRIM.get(env.BILDIRIM.idFromName("merkez"))[g.m](...(g.a || []))) ?? null }); } return W.fetch(r, env, ctx); }, scheduled: W.scheduled };` };
// Parola özeti, sahibin kullandığı sayfanın kendi koduyla üretilir (tools/yonetim-parola.html): sayfa ile sunucu uyumlu mu da sınanır
const PS = fs.readFileSync(path.join(KOK, "tools", "yonetim-parola.html"), "utf8"), SAYFA = new Function(PS.slice(PS.indexOf("/*ozet*/"), PS.indexOf("/*son*/")) + ";return { ozetUret, parolaHata, kodHata };")();
const OZET = await SAYFA.ozetUret(PAROLA), ESKI_OZET = crypto.createHash("sha256").update(PAROLA).digest("hex");
const secenek = ek => ({ modules: [giris, ...fs.readdirSync(path.join(KOK, "api")).filter(f => f.endsWith(".js")).map(dosya)], modulesRoot: path.join(KOK, "api"), compatibilityDate: "2026-08-01", outboundService: disari,
  durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "Manken"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "BildirimT"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { FCM_SERVICE_ACCOUNT: JSON.stringify(SA), GOOGLE_AUD: "gaud", APPLE_AUD: "", INCELEME_EPOSTA: "test@dipbu.app", GIRISSIZ_HAFTA: "0", ...ek } });
const mf = new MF.Miniflare(secenek({ YONETIM_PAROLA_OZETI: OZET })), URL_ = String(await mf.ready).replace(/\/$/, "");
const T = async (m, ...a) => (await (await fetch(URL_ + "/__t", { method: "POST", body: JSON.stringify({ m, a }) })).json()).r;
const cihazAd = ad => (ad + "-cihaz-0000000000").slice(0, 24);
const api = async (y, yol, govde, kim, ek) => { const r = await fetch(URL_ + yol, { method: y, headers: Object.assign({ origin: KOKEN, "content-type": "application/json" }, kim ? { "x-dipbu-cihaz": cihazAd(kim.c || kim.ad) } : {}, kim && kim.oturum ? { authorization: "Bearer " + kim.oturum } : {}, ek || {}), body: govde ? JSON.stringify(govde) : undefined }); const ham = await r.text(); yanitlar.push(ham); let j = {}; try { j = JSON.parse(ham); } catch (e) {} return { st: r.status, j }; };
const yonet = (yol, g) => api(g ? "POST" : "GET", "/bildirim/yonetim/" + yol, g, null, { "x-dipbu-yonetim": PAROLA });
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
async function uye(ad, eposta) {
  const g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: "https://accounts.google.com", aud: "gaud", sub: ad, email: eposta, email_verified: true, name: ad, iat: Date.now() / 1000 | 0, exp: (Date.now() / 1000 | 0) + 3000 });
  const r = await api("POST", "/uye/giris", { saglayici: "google", token: g + "." + crypto.createSign("RSA-SHA256").update(g).sign(privateKey, "base64url") }, { ad });
  return { ad, oturum: r.j.oturum, surum: 0 };
}
async function yaz(k, veri) { const r = await api("PUT", "/uye/veri", { veri, taban: k.surum }, k); k.surum = r.j.surum; return r; }
const kayit = (k, o) => api("PUT", "/bildirim/kayit", Object.assign({ token: "tok-" + (k.c || k.ad), platform: "ios", fiyat: true, kampanya: false }, o || {}), k);
const liste = async (k, konular) => (await api("POST", "/bildirim/liste", { konular: konular || [] }, k)).j;

// --- saat: her adım bir öncekinden ileride (t0: gelecek Pazartesi) ---
let t0 = trAn(Date.now(), 0, 1); while (trHaftaGunu(t0 + 12 * SAAT) !== 1) t0 += GUN;
const an = (gun, saat) => t0 + gun * GUN + saat * SAAT;
const git = async (gun, saat) => { await T("kay", an(gun, saat) - Date.now()); };
const calis = async () => { for (let i = 0; i < 30; i++) { await T("tik"); const k = await T("sql", "SELECT (SELECT COUNT(*) FROM kuyruk) + (SELECT COUNT(*) FROM kampanya WHERE durum = 'gidiyor') n"); if (!k[0].n) break; if (i > 3) break; } const g = giden; giden = []; return g; };

// --- ürün yenileme: gerçek bildir.js, sahte katalog ---
const G = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-bil-")); fs.mkdirSync(path.join(G, "data", "katalog"), { recursive: true });
fs.writeFileSync(path.join(G, "data", "campaigns.js"), 'window.BRANDS={koton:{name:"Koton"},hotic:{name:"Hotiç"},puma:{name:"Puma"}};window.IMG_OK={koton:true};window.PRODUCTS=[{k:"bot",name:"Bot ve çizme"},{k:"triko",name:"Triko"}];');
Object.assign(process.env, { ALARM_DENEME: "1", DIPBU_KOK: G, FCM_SERVICE_ACCOUNT: JSON.stringify(SA), BILDIRIM_API: URL_ + "/bildirim/besleme", BILDIRIM_BEKLE: "10" });
const F = require("./feed/bildir.js");
const U = ad => "https://www.koton.com/" + ad, isoTR = () => new Date(Date.now() + 3 * SAAT).toISOString().slice(0, 16);
let DEALS = [];
async function yenile(gun, saat, fiyatlar, dusenler, eski) {
  const log = console.log; console.log = () => {};
  try {
    fs.writeFileSync(path.join(G, "data", "katalog", "koton-triko.js"), '(window.KATALOG=window.KATALOG||{})["koton|triko"]=' + JSON.stringify({ ub: "https://www.koton.com/", ib: "https://ktnimg2.mncdn.com/products/", ab: "", at: eski || isoTR(), r: Object.entries(fiyatlar).map(([a, f]) => ["Ürün " + a, f, 0, a, a + ".jpg", "k", ["M"], "Koton", ""]) }));
    fs.writeFileSync(path.join(G, "data", "products.js"), "window.PRODUCT_SEEN={koton:'" + isoTR() + "',hotic:'" + isoTR() + "',puma:'" + isoTR() + "'};window.DEALS=" + JSON.stringify(DEALS));
    await git(gun, saat);
    const d = (dusenler || []).map(x => Object.assign({ s: "koton", n: "Koton Kazak" }, x, { u: U(x.a) }));
    await F.aktar({ at: new Date(an(gun, saat)).toISOString(), d }, d.filter(x => (1 - x.simdi / x.once) * 100 >= 5));
  } finally { console.log = log; }
}
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]).toString("base64"), FOTO = ad => "https://ktnimg2.mncdn.com/mnresize/600/780/products/" + ad + ".jpg";
const gorselli = (m, u) => m.data.g === u && m.android.notification.image === u && m.apns.payload.aps["mutable-content"] === 1;
const gorselsiz = m => !("g" in m.data) && !m.android.notification && !m.apns.payload;
const kombin = (id, parca) => ({ id, t: "Kombin " + id, at: 1, cins: "kadin", slotlar: parca.map(([a, f]) => ({ pc: {}, u: U(a), s: "koton", f })) });

try {
  bak("ayar: sessiz saat yok, günün her saati açık ve hiçbir an ertelenmez", Array.from({ length: 24 }, (_, s) => trAn(t0, s) + 40 * 60e3).every(x => !sessizMi(x) && etkinAn(x) === x));
  { const S = { SESSIZ_BAS: 22, SESSIZ_BIT: 9 }; bak("ayar: dosyaya saat yazılırsa geri gelir (22:00-09:00: 00:40 ve 23:00 sabah 09:00'a)", !sessizMi(trAn(t0, 21) + 59 * 60e3, S) && sessizMi(trAn(t0, 22), S) && !sessizMi(trAn(t0, 9), S) && etkinAn(trAn(t0, 0) + 40 * 60e3, S) === trAn(t0, 9) && etkinAn(trAn(t0, 23), S) === trAn(t0, 9, 1)); }
  bak("yazılar: sessiz saat kapalıyken uygulama, gizlilik ve yönetim sayfası gece gönderilmez demez", AYAR.SESSIZ_BAS !== AYAR.SESSIZ_BIT || ["assets/app.js", "gizlilik.html", "yonetim-bildirim.html"].every(d => !/22:00 ile 09:00|Gece gönderilmez|SESSIZ_/.test(fs.readFileSync(path.join(KOK, d), "utf8"))));
  bak("ürün kimliği üç yerde aynı (uygulama, ürün yenileme, sunucu)", (() => { const src = fs.readFileSync(path.join(KOK, "assets", "app.js"), "utf8"), i = src.indexOf("function pidOf("), g = src.slice(i, src.indexOf("\n  }", i) + 4); return i > 0 && [U("a"), "https://x.com/ş?y=1"].every(u => new Function(g + ";return pidOf(" + JSON.stringify(u) + ")")() === F.pidOf(u)); })());
  bak("uygulamadaki onay metni sınırlarla aynı", [["assets", "app.js"], ["gizlilik.html"]].every(y => new RegExp((AYAR.KAMPANYA_GUN || AYAR.KAMPANYA_HAFTA ? "Günde en çok " + AYAR.KAMPANYA_GUN + ", haftada en çok " + AYAR.KAMPANYA_HAFTA + " bildirim" : "Sayı sınırı yoktur, aynı gün birden çok bildirim gelebilir"), "i").test(fs.readFileSync(path.join(KOK, ...y), "utf8"))));

  const D = await uye("deneme", "test@dipbu.app"), A = await uye("ayse", "ayse@ornek.com"), B = await uye("web", "web@ornek.com"), M = { ad: "misafir" };
  bak("giriş: üç üye", D.oturum && A.oturum && B.oturum);

  // === İzinsiz erişim ===
  bak("güvenlik: imzasız ve yanlış imzalı besleme reddedilir", (await fetch(URL_ + "/bildirim/besleme")).status === 403 && (await fetch(URL_ + "/bildirim/besleme", { method: "POST", body: "{}", headers: { "x-dipbu-besleme": Date.now() + "." + "0".repeat(64) } })).status === 403);
  bak("güvenlik: yanlış parolayla yönetim kapalı; başka siteden istek kapalı", (await api("GET", "/bildirim/yonetim/ozet", null, null, { "x-dipbu-yonetim": "x" })).st === 403 && (await api("POST", "/bildirim/liste", {}, A, { origin: "https://kotu.com" })).st === 403);

  /* Yönetim uçları: sayfanın çağırdığı HER uç (liste sayfanın kaynağından okunur; yeni uç eklenirse kendiliğinden sınanır) parolasız,
     yanlış parolayla, üye ya da test hesabı oturumuyla ve parola başka yerde gönderilerek denenir: hepsi 403, hiçbir şey değişmez. */
  {
    const uclar = [...new Set([...fs.readFileSync(path.join(KOK, "yonetim-bildirim.html"), "utf8").matchAll(/cagir\("([a-z]+)"/g)].map(m => m[1]))].sort();
    bak("yönetim: sayfanın kullandığı uçlar: " + uclar.join(", "), uclar.join() === "ayar,deneme,gonder,gorsel,iptal,ozet,say", uclar);
    await kayit(D, { kampanya: true });
    const bekleyen = (await yonet("gonder", { baslik: "Bekleyen", metin: "x", yol: "/", hedef: { tur: "herkes" }, zaman: Date.now() + 5 * GUN })).j.id;
    const hal = async () => JSON.stringify([await T("sql", "SELECT * FROM kampanya"), await T("sql", "SELECT * FROM ayar WHERE ad = 'hedef'"), await T("sql", "SELECT COUNT(*) n FROM gonderi"), await T("sql", "SELECT COUNT(*) n FROM gorsel")]);
    const G2 = { ayar: { hedef: "herkes" }, iptal: { id: bekleyen }, say: { hedef: { tur: "herkes" } }, deneme: { baslik: "a", metin: "b", yol: "/" }, gonder: { baslik: "a", metin: "b", yol: "/", hedef: { tur: "herkes" }, zaman: 0 }, gorsel: { veri: JPEG }, ozet: null };
    const AD = { ayar: "Herkese aç", iptal: "iptal", say: "kişi sayısı", deneme: "test hesabına gönder", gonder: "gönder ve zamanla", gorsel: "görsel yükle", ozet: "kayıt listesi" };
    const once = await hal(); giden = [];
    for (const u of uclar) {
      const y = G2[u] ? "POST" : "GET", yol = "/bildirim/yonetim/" + u, st = {};
      st.kimliksiz = (await api(y, yol, G2[u])).st;
      st.yanlisParola = (await api(y, yol, G2[u], null, { "x-dipbu-yonetim": "yanlis" })).st;
      st.uyeOturumu = (await api(y, yol, G2[u], A)).st;
      st.testHesabi = (await api(y, yol, G2[u], D)).st;
      st.parolaAdreste = (await api(y, yol + "?x-dipbu-yonetim=" + PAROLA + "&parola=" + PAROLA, G2[u] && Object.assign({ parola: PAROLA }, G2[u]))).st;
      st.parolaOzeti = (await api(y, yol, G2[u], null, { "x-dipbu-yonetim": OZET })).st;
      st.eskiOzet = (await api(y, yol, G2[u], null, { "x-dipbu-yonetim": ESKI_OZET })).st;
      st.baskaSite = (await api(y, yol, G2[u], null, { "x-dipbu-yonetim": PAROLA, origin: "https://kotu.com" })).st;
      bak("yönetim: " + AD[u] + " (" + y + " " + yol + ") kimliksiz ve yetkisiz istek 403", Object.values(st).every(x => x === 403), st);
    }
    bak("yönetim: reddedilen isteklerden sonra kayıtlar, “herkese aç” ve bekleyen gönderim aynı, bildirim gitmedi", (await hal()) === once && !giden.length && (await yonet("ozet")).j.hedef === "deneme");
    const dogru = {}; for (const u of ["ozet", "say", "iptal"]) dogru[u] = (await yonet(u, G2[u])).st;
    bak("yönetim: doğru parolayla aynı uçlar çalışır", Object.values(dogru).every(x => x === 200), dogru);
    /* Gizli değişken boş, bozuk ya da eski biçimdeyse (eski YONETIM_OZETI hâlâ dursa bile) doğru parola da dahil her şey 403.
       /hak/yonetim/ uçları aynı kapıdan geçer (liste yonetim.html kaynağından). */
    const hakUc = [...new Set([...fs.readFileSync(path.join(KOK, "yonetim.html"), "utf8").matchAll(/(?:cagir\(|yap\(t, )"\/([a-z]+)"/g)].map(m => m[1]))].sort(), hepsi = hakUc.map(u => ["/hak/yonetim/" + u, /^(ozet|genel|gk|magazalar)$/.test(u) ? null : {}]).concat(uclar.map(u => ["/bildirim/yonetim/" + u, G2[u]]));
    const dene = async (kok, parola) => { const o = {}; for (const [yol, g] of hepsi) { const r = await fetch(kok + yol, { method: g ? "POST" : "GET", headers: Object.assign({ origin: KOKEN, "content-type": "application/json" }, parola ? { "x-dipbu-yonetim": parola } : {}), body: g ? JSON.stringify(g) : undefined }); o[yol] = r.status; await r.text(); } return o; };
    const hep403 = o => Object.keys(o).length === hepsi.length && Object.values(o).every(x => x === 403);
    const hk = [await dene(URL_, ""), await dene(URL_, "Eski-parola-artik-gecersiz-1")];
    bak("parola: " + hakUc.map(u => "/hak/yonetim/" + u).join(", ") + " da kimliksiz ve eski parolayla 403", hakUc.join() === "ayar,fiyat,genel,genelayar,gk,gkred,hediye,kod,koddurum,kodoran,kodtakip,kombinvideo,magaza,magazalar,metin,ozet,uye,uyegeri,uyejeton,uyeplus,uyeyz" && hk.every(hep403), hk);
    for (const [ad, ek] of [["gizli değişken yok", {}], ["gizli değişken boş", { YONETIM_PAROLA_OZETI: "" }], ["gizli değişken yok, eski YONETIM_OZETI duruyor", { YONETIM_OZETI: ESKI_OZET }], ["gizli değişkene eski biçimde özet yazılmış", { YONETIM_PAROLA_OZETI: ESKI_OZET }], ["gizli değişkene özet yerine parola yazılmış", { YONETIM_PAROLA_OZETI: PAROLA }]]) {
      const m2 = new MF.Miniflare(secenek(ek)), k = String(await m2.ready).replace(/\/$/, ""), s1 = await dene(k, PAROLA), s2 = await dene(k, ""), sg = await (await fetch(k + "/saglik")).json(); await m2.dispose();
      bak("parola: " + ad + " → doğru parolayla da kimliksiz de " + hepsi.length + " ucun hepsi 403, /saglik kapalı der", hep403(s1) && hep403(s2) && sg.yonetim.acik === false, [s1, sg.yonetim]);
    }
    { const m3 = new MF.Miniflare(Object.assign(secenek({ YONETIM_PAROLA_OZETI: OZET }), { ratelimits: { RL: { namespace_id: "1001", simple: { limit: 8, period: 60 } } } })), k = String(await m3.ready).replace(/\/$/, "");
      const is = async p => { const r = await fetch(k + "/hak/yonetim/ozet", { headers: { origin: KOKEN, "x-dipbu-yonetim": p } }), j = await r.json(); return r.status + (/Çok sık/.test(j.hata || "") ? " sınır" : ""); };
      const l = [await is(PAROLA)]; for (let i = 0; i < 20; i++) l.push(await is("yanlis-" + i)); const sonra = []; for (let i = 0; i < 12; i++) sonra.push(await is(PAROLA)); await m3.dispose();
      bak("parola: yanlış deneme dakikada 8 ile sınırlı; girmiş yönetici sınıra takılmaz", l[0] === "200" && l.slice(1).every(x => x.startsWith("403")) && l.includes("403 sınır") && sonra.every(x => x === "200"), [l, sonra]); }
    bak("parola: tanımlıyken /saglik açık der, özeti vermez", await (async () => { const h = await (await fetch(URL_ + "/saglik")).text(); return JSON.parse(h).yonetim.acik === true && !h.includes(OZET.slice(-64)) && !h.includes("pbkdf2"); })());
    bak("parola: aynı parola her seferinde başka özet verir (tuz)", OZET !== await SAYFA.ozetUret(PAROLA) && /^pbkdf2-sha256\$100000x6\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(OZET));
    bak("parola sayfası: kısa, Türkçe harfli, boşluklu ve eşleşmeyen parolayı kabul etmez", ["kisa", "Çok-uzun-türkçe-parola-1234", "bosluklu parola 1234567890"].every(x => SAYFA.parolaHata(x, x)) && !!SAYFA.parolaHata(PAROLA, PAROLA + "x") && !SAYFA.parolaHata(PAROLA, PAROLA));
    /* Mağaza inceleme kodu ve deneme kodu: yalnızca gizli değişkendeki tuzlu özetle; haklar kodla değil hesapla durur */
    {
      const INC = "INCELEME-DENEME-0001", TST = "SINIRSIZ-DENEME-0002", I = await SAYFA.ozetUret(INC), S = await SAYFA.ozetUret(TST), sha = x => crypto.createHash("sha256").update(x).digest("hex"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-kod-"));
      const kur = async ek => { const m = new MF.Miniflare(Object.assign(secenek(ek), { durableObjectsPersist: dir })), k = String(await m.ready).replace(/\/$/, ""); let n = 0;
        const is = async (y, yol, g, c) => { const q = await fetch(k + yol, { method: y, headers: { origin: KOKEN, "content-type": "application/json", "x-dipbu-cihaz": cihazAd(c || "yeni-" + ek.no + "-" + n++), "x-dipbu-yonetim": PAROLA }, body: g ? JSON.stringify(g) : undefined }); return { st: q.status, j: await q.json() }; };
        return { m, is, gir: (kod, c) => is("POST", "/hak/davet", { kod }, c), durum: c => is("GET", "/hak/durum", null, c), sag: async () => (await (await fetch(k + "/saglik")).json()).kod }; };
      const x = await kur({ no: 1, YONETIM_PAROLA_OZETI: OZET, INCELEME_KOD_OZETI: I, TEST_KOD_OZETI: S });
      const i1 = await x.gir(INC.toLowerCase(), "incelemeci"), s1 = await x.gir(" " + TST + " ", "testci"), y1 = await x.gir("YANLIS-KOD-1234567890"), k1 = await x.gir("AYSE");
      await x.is("POST", "/hak/yonetim/kod", { ad: "Ayşe", jeton: 20, oran: 20 }); const kay = (await x.is("GET", "/hak/yonetim/ozet")).j.kodlar.some(e => e.kod === "AYSE");
      bak("kod: yeni inceleme kodu 30 gün Plus, yeni deneme kodu sınırsız jeton açar (küçük harf ve boşluk sorun değil)", i1.st === 200 && i1.j.plus && i1.j.gun === 30 && s1.st === 200 && s1.j.sinirsiz === true && (await x.sag()).inceleme && (await x.sag()).deneme, [i1, s1]);
      bak("kod: yanlış uzun kod ve sıradan kupon hak açmaz, kupon akışı değişmedi (üye ol)", y1.st === 401 && y1.j.giris && k1.st === 401 && k1.j.giris && kay, [y1, k1]);
      const once = [(await x.durum("incelemeci")).j, (await x.durum("testci")).j]; await x.m.dispose(); let no = 2;
      for (const [ad, ek] of [["yok", {}], ["boş", { INCELEME_KOD_OZETI: "", TEST_KOD_OZETI: "" }], ["yok, eski INCELEME_OZETI ve TEST_OZETI duruyor", { INCELEME_OZETI: sha(INC), TEST_OZETI: sha(TST) }], ["eski biçimde", { INCELEME_KOD_OZETI: sha(INC), TEST_KOD_OZETI: sha(TST) }], ["özet yerine kodun kendisi", { INCELEME_KOD_OZETI: INC, TEST_KOD_OZETI: TST }]]) {
        const z = await kur(Object.assign({ no: no++ }, ek)), a = await z.gir(INC), b = await z.gir(TST), d1 = (await z.durum("incelemeci")).j, d2 = (await z.durum("testci")).j, sg = await z.sag(); await z.m.dispose();
        bak("kod: gizli değişken " + ad + " → iki kod da çalışmaz; önceden açılmış Plus ve sınırsız jeton aynen durur", a.st === 401 && b.st === 401 && !a.j.plus && !b.j.sinirsiz && !sg.inceleme && !sg.deneme && d1.plus && d1.plusBitis === once[0].plusBitis && d1.manken.kalan === once[0].manken.kalan && d2.sinirsiz === true, [a, b, d1, d2]);
      }
      const v = await kur({ no: 9, INCELEME_KOD_OZETI: await SAYFA.ozetUret("YENILENMIS-KOD-0003") }), e = await v.gir(INC), w = await v.gir("YENILENMIS-KOD-0003"); await v.m.dispose(); fs.rmSync(dir, { recursive: true, force: true });
      bak("kod: kod değişince eskisi çalışmaz, yenisi çalışır", e.st === 401 && w.st === 200 && w.j.plus, [e, w]);
      const m4 = new MF.Miniflare(Object.assign(secenek({ TEST_KOD_OZETI: S }), { ratelimits: { RL: { namespace_id: "1001", simple: { limit: 8, period: 60 } } } })), k4 = String(await m4.ready).replace(/\/$/, ""), l = [], kisaL = [];
      const at = async kod => (await fetch(k4 + "/hak/davet", { method: "POST", headers: { origin: KOKEN, "content-type": "application/json", "x-dipbu-cihaz": cihazAd("deneyen") }, body: JSON.stringify({ kod }) })).status;
      for (let q = 0; q < 20; q++) l.push(await at("YANLIS-KOD-1234567-" + q)); for (let q = 0; q < 12; q++) kisaL.push(await at("KUPON" + q)); await m4.dispose();
      bak("kod: uzun kod denemesi dakikada 8 ile sınırlı (429); sıradan kupon bu sınıra girmez", l.includes(429) && l.every(q => q === 401 || q === 429) && kisaL.every(q => q === 401), [l, kisaL]);
      bak("parola sayfası: kısa, uzun, Türkçe harfli ve eşleşmeyen kodu kabul etmez", ["KISA-KOD", "COK-UZUN-BIR-KOD-1234567890", "İNCELEME-KODU-ŞİFRE-1", "BOSLUK VAR KODDA 123"].every(q => SAYFA.kodHata(q, q)) && !!SAYFA.kodHata(INC, TST) && !SAYFA.kodHata(INC, INC));
    }
    bak("depo: yayınlanan ayarda ve kodda parola ve kod özeti yok", !/^\s*\w*OZETI\s*=/m.test(fs.readFileSync(path.join(KOK, "api", "wrangler.toml"), "utf8")) && !fs.readdirSync(path.join(KOK, "api")).some(f => /env\.(INCELEME|TEST)_OZETI/.test(fs.readFileSync(path.join(KOK, "api", f), "utf8"))) && !/^\s*YONETIM/m.test(fs.readFileSync(path.join(KOK, "api", "wrangler.toml"), "utf8")) && !fs.readdirSync(path.join(KOK, "api")).some(f => /env\.YONETIM_OZETI/.test(fs.readFileSync(path.join(KOK, "api", f), "utf8"))));
    await T("sql", "DELETE FROM kampanya"); await T("sql", "DELETE FROM cihaz"); await T("sql", "UPDATE kisi SET cins = NULL, ilgi = NULL");
  }

  // === 1. Favori kombin ===
  const K1 = kombin("k1", [["a", 600], ["b", 400]]);                       // 1000 TL: eşik 100 TL ve %5
  const K2 = kombin("k2", [["c", 1000], ["d", 2000]]);                     // 3000 TL: %5 = 150 TL
  const K3 = kombin("k3", [["a", 600], ["yok", 900]]);                     // bir parça stokta değil
  const K4 = { id: "k4", t: "Eksik", slotlar: [{ u: U("a"), f: 600 }, { u: U("b") }] };   // kayıt anındaki fiyatı bilinmeyen parça
  for (const k of [D, A, B]) await yaz(k, { like: [U("a")], kombinler: [K1, K2, K3, K4] });
  await kayit(D); await kayit(A); await kayit(M, { platform: "android", kombinler: [K1] });
  await yenile(0, 12, { a: 600, b: 400, c: 1000, d: 2000 }); bak("kombin: fiyat değişmediyse bildirim yok", (await calis()).length === 0);
  await yenile(0, 13, { a: 600, b: 310, c: 880, d: 2000 });
  bak("kombin: 90 TL (%9) düşüş yetmez (en az 100 TL); 120 TL (%4) düşüş yetmez (en az %5)", (await calis()).length === 0);
  await yenile(0, 14, { a: 550, b: 350, c: 850, d: 2000 });
  let g = await calis();
  bak("güvenlik anahtarı kapalıyken yalnızca test hesabının cihazına gider", g.length === 2 && g.every(m => m.token === "tok-deneme"), g.map(m => m.token));
  bak("kombin: 1000 → 900 (tam 100 TL ve %10) ve 3000 → 2850 (tam %5) gider; içerik ve kombin kimliği", g.some(m => m.data.kb === "k1" && m.notification.title === "Favorindeki kombinin fiyatı düştü" && m.notification.body === "Kombin k1: 1.000 TL → 900 TL (%10)") && g.some(m => m.data.kb === "k2"), g.map(m => m.notification.body));
  bak("kombin: stokta olmayan parça ve fiyatı bilinmeyen parça varsa gitmez", !g.some(m => /k3|k4/.test(m.data.kb)));
  bak("yönetim: herkese aç", (await yonet("ayar", { hedef: "herkes" })).j.hedef === "herkes");
  await yenile(0, 15, { a: 550, b: 350, c: 850, d: 2000 }); g = await calis();
  bak("kombin: açılınca diğer izinliler alır (üye ve üye olmayan), test hesabı ikinci kez almaz", g.length === 3 && g.filter(m => m.token === "tok-ayse").length === 2 && g.filter(m => m.token === "tok-misafir").length === 1, g.map(m => m.token + m.data.kb));
  bak("kombin: iOS ve Android iletisi aynı içerikte", (() => { const i = g.find(m => m.token === "tok-ayse" && m.data.kb === "k1"), n = g.find(m => m.token === "tok-misafir"); return i && n && JSON.stringify(i.notification) === JSON.stringify(n.notification) && Object.keys(i.data).join() === Object.keys(n.data).join() && !!i.apns && !!n.android; })());
  bak("görsel: kombinde ucuzlayan parçanın küçük boy fotoğrafı gider (iPhone ve Android)", g.filter(m => m.data.kb === "k1").every(m => gorselli(m, FOTO("a"))) && g.filter(m => m.data.kb === "k2").every(m => gorselli(m, FOTO("c"))), g.map(m => [m.data, m.android, m.apns]));
  bak("kombin: yalnızca siteyi kullanan üyeye anlık bildirim yok, listede var", (await liste(B)).l.filter(n => n.tur === "kombin").length === 2);
  await yenile(0, 16, { a: 400, b: 300, c: 850, d: 2000 }); bak("kombin: aynı gün daha da düşse ikinci bildirim yok (günde en çok 1)", (await calis()).length === 0);
  await yenile(1, 12, { a: 400, b: 300, c: 850, d: 2000 }); g = await calis();
  bak("kombin: ertesi gün yeni belirgin düşüş gider, değişmeyen kombin tekrarlanmaz", g.length === 3 && g.every(m => m.data.kb === "k1" && /1\.000 TL → 700 TL/.test(m.notification.body)), g.map(m => m.notification.body));
  bak("görsel: birden çok parça ucuzladıysa en çok ucuzlayanınki", g.every(m => gorselli(m, FOTO("a"))));
  await yenile(2, 12, { a: 400, b: 300, c: 850, d: 2000 }); bak("kombin: fiyat aynı kaldıkça her gün tekrarlanmaz", (await calis()).length === 0);
  await yenile(2, 14, { a: 600, b: 400, c: 850, d: 2000 }); await calis(); await yenile(3, 12, { a: 500, b: 400, c: 850, d: 2000 });
  bak("kombin: fiyat geri çıkıp yeniden düşünce yeniden haber", (await calis()).filter(m => m.data.kb === "k1").length === 3);
  // Gece okunan fiyat hemen gider, sabah yinelenmez
  await yenile(4, 0.7, { a: 580, b: 400, c: 850, d: 2000 }); await calis(); await T("sql", "UPDATE kombin SET pf = NULL WHERE kim = 'u:x' OR kim LIKE 'c:%'");   // misafir: önceki sürümün kaydı, parça fiyatı yok
  await yenile(5, 0.7, { a: 300, b: 300, c: 850, d: 2000 }); g = await calis();
  bak("gece: 00:40'ta düşen kombin hemen gider", g.length === 3 && g.every(m => /→ 600 TL/.test(m.notification.body)), g.map(m => m.notification.body));
  bak("görsel: parça fiyatı bilinmeyen eski kayıtta bildirim yazıyla gider", g.filter(gorselsiz).length === 1 && g.filter(m => gorselli(m, FOTO("a"))).length === 2, g.map(m => m.token + " " + m.data.g));
  await kayit(M, { platform: "android", kombinler: [K1] }); bak("görsel: eski kayda parça fiyatı sonraki eşitlemede yazılır", !(await T("sql", "SELECT 1 x FROM kombin WHERE pf IS NULL")).length);
  await yenile(5, 2.7, { a: 300, b: 300, c: 850, d: 2000 }); await git(5, 9.02); bak("gece: giden kombin sabah yinelenmez", (await calis()).length === 0);
  // Sepet indirimini yalnız bir ürüne yapan mağaza (data/campaigns.js TEK_INDIRIM: Hatemoğlu): iki indirimli ürün etiket fiyatıyla sayılır, bildirimdeki tutar mağazanınkinden düşük olmaz
  { const N = { ad: "tekind" }, HU = x => "https://www.hatemoglu.com/" + x, hk = (id, l) => ({ id, t: "Kombin " + id, at: 1, slotlar: l.map(([u, f]) => ({ u, f })) }), HF = path.join(G, "data", "katalog", "hatemoglu-triko.js");
    const hyaz = l => fs.writeFileSync(HF, '(window.KATALOG=window.KATALOG||{})["hatemoglu|triko"]=' + JSON.stringify({ ub: "https://www.hatemoglu.com/", ib: "", ab: "", at: isoTR(), r: Object.entries(l).map(([a, [f, et]]) => ["Ürün " + a, f, 0, a, "", "e", ["M"], "Hatemoğlu", "", "", "", 0, et]) })), F5 = { a: 300, b: 300, c: 850, d: 2000 };
    await kayit(N, { kombinler: [hk("h1", [[HU("x"), 1000], [HU("y"), 1000]]), hk("h2", [[HU("x"), 1000], [U("d"), 2300]])] });
    hyaz({ x: [800, 1000], y: [800, 1000] }); await yenile(5, 10, F5); g = (await calis()).filter(m => m.token === "tok-tekind");
    bak("kombin: indirimi tek ürüne yapan mağazadan iki üründe sepet tutarı düştü sayılmaz, tek üründe sayılır", g.length === 1 && g[0].data.kb === "h2" && /3\.300 TL → 2\.800 TL/.test(g[0].notification.body), g.map(m => m.notification.body));
    hyaz({ x: [640, 800], y: [640, 800] }); await yenile(5, 11, F5); g = (await calis()).filter(m => m.token === "tok-tekind" && m.data.kb === "h1");
    bak("kombin: etiket fiyatı düşünce bildirimdeki tutar etiketle yazılır", g.length === 1 && /2\.000 TL → 1\.600 TL/.test(g[0].notification.body), g.map(m => m.notification.body));
    fs.unlinkSync(HF); await kayit(N, { fiyat: false }); }
  await yenile(6, 12, { a: 100, b: 100 }, [], "2026-01-01T00:00"); bak("doğrulama: mağazası bu okumada okunamamışsa gitmez", (await calis()).length === 0);

  // === Favori ürün (konu) ===
  await yenile(7, 12, { a: 800, z: 95 }, [{ a: "a", once: 1000, simdi: 800 }, { a: "z", once: 98, simdi: 95 }, { a: "bitti", once: 500, simdi: 200 }]);
  g = (await calis()).filter(m => m.topic);
  bak("ürün: konuya gider; %3 düşüş ve stokta olmayan gitmez", g.length === 1 && g[0].topic === "u_" + F.pidOf(U("a")) && g[0].notification.body === "Koton Kazak: 1.000 TL → 800 TL (%20)" && g[0].data.kt === "triko" && g[0].data.f === "800" && g[0].data.p === F.pidOf(U("a")), g);
  bak("görsel: favori ürün bildiriminde ürünün fotoğrafı", gorselli(g[0], FOTO("a")), g[0]);
  const urunler = async () => (await calis()).filter(m => m.topic).map(m => m.notification.body);
  await yenile(8, 0.7, { a: 600 }, [{ a: "a", once: 800, simdi: 600 }]); g = await urunler();
  bak("ürün: gece 00:40'ta düşen fiyat hemen gider", g.length === 1 && /800 TL → 600 TL \(%25\)/.test(g[0]), g);
  await yenile(8, 2.7, { a: 600 }, [{ a: "a", once: 800, simdi: 600 }]); g = await urunler(); await git(8, 9.05);
  bak("ürün: aynı düşüş ikinci okumada ve sabah yinelenmez", !g.length && !(await urunler()).length, g);
  await yenile(8, 10, { a: 800 }); await yenile(8, 12.7, { a: 590 }, [{ a: "a", once: 800, simdi: 590 }]); g = await urunler();
  bak("ürün: aynı gün geri çıkıp aynı fiyata dönen ürün yeniden bildirilmez", !g.length, g);
  await yenile(8, 15, { a: 500 }, [{ a: "a", once: 590, simdi: 500 }]); g = await urunler();
  bak("ürün: aynı gün belirgin biçimde daha da düşerse yeniden haber", g.length === 1 && /→ 500 TL/.test(g[0]), g);
  // Önceki sürümün sabah 09:00'a ertelediği kayıt: yeni sürümde kaybolmaz, bir kez gider
  await git(9, 5); await T("sql", "INSERT INTO kuyruk (konu, tur, veri, zaman) VALUES ('" + "u_" + F.pidOf(U("w")) + "', 'urun', '" + JSON.stringify({ p: F.pidOf(U("w")), u: U("w"), s: "koton", n: "Bekleyen", once: 200, simdi: 100 }) + "', " + an(9, 9) + ")");
  await yenile(9, 6, { w: 100 }); g = await urunler(); await git(9, 9.05); const g9 = await urunler(); await git(9, 10);
  bak("geçiş: 09:00'u bekleyen bildirim kaybolmaz, tam bir kez gider", !g.length && g9.length === 1 && /200 TL → 100 TL/.test(g9[0]) && !(await urunler()).length, [g, g9]);
  // Özel alarm
  await yenile(9, 12, { q: 300 }, [{ a: "q", once: 400, simdi: 300, dip: 1, szt: ["g:M"], gs: ["k"] }]); g = (await calis()).filter(m => /^a_/.test(m.topic || ""));
  await yenile(9, 13, { q: 300 }, [{ a: "q", once: 400, simdi: 300, dip: 1, szt: ["g:M"], gs: ["k"] }]); const q2 = await calis(); bak("özel alarm: aynı düşüş ikinci kez bildirilmez", !q2.length, q2);
  bak("özel alarm: aynı konu adı ve metinle gider", g.length === 1 && g[0].topic === F.alarmKonu("koton", "g:M", "k") && g[0].notification.title === "Özel alarm: Koton M beden" && /en düşük fiyat/.test(g[0].notification.body) && g[0].data.b === "g:M", g);

  // === 2. Liste ===
  let L = await liste(A); const ur = L.l.filter(n => n.tur === "urun");
  bak("liste: üyede favori ürün ve kombin bildirimleri birlikte, yeniden eskiye", ur.length === 3 && L.l.some(n => n.tur === "kombin") && L.l.every((n, i) => !i || n.t <= L.l[i - 1].t) && ur[0].v.kt === "triko", L.l.map(n => n.tur));
  bak("liste: site ve uygulama aynı hesapta aynı listeyi görür", JSON.stringify((await liste(Object.assign({}, A, { c: "bilgisayar" }))).l) === JSON.stringify(L.l));
  L = await liste(M, [["u_" + F.pidOf(U("a")), 0], [F.alarmKonu("koton", "g:M", "k"), 0]]);
  bak("liste: üye olmayanda kendi sorduğu favoriler ve özel alarm; sorulan konular saklanmaz", L.l.some(n => n.tur === "urun") && L.l.some(n => n.tur === "alarm") && L.l.some(n => n.tur === "kombin") && !(await T("sql", "SELECT name FROM sqlite_master WHERE name LIKE '%begen%'")).length);
  bak("liste: favoriye eklenmeden önceki düşüş görünmez", !(await liste(M, [["u_" + F.pidOf(U("a")), an(9, 0)]])).l.some(n => n.tur === "urun"));
  bak("liste: başkasının bildirimi görünmez", !(await liste({ ad: "yabanci" })).l.length);
  const son = (await liste(A)).l[0].t; await api("POST", "/bildirim/okundu", { t: son }, A);
  bak("liste: okundu bilgisi hesapta; diğer cihazda da okunmuş", (await liste(Object.assign({}, A, { c: "bilgisayar" }))).okundu === son && (await liste(D)).okundu === 0);

  // === 3. Kampanya ===
  const kam = (o) => Object.assign({ baslik: "Hafta sonu", metin: "Botlarda indirim", yol: "https://dipbu.app/urun/bot?k=kadin", hedef: { tur: "herkes" }, zaman: 0 }, o || {});
  await git(10, 10); await yonet("gonder", kam()); bak("kampanya: izin vermeyene gitmez (varsayılan kapalı)", (await calis()).length === 0);
  await kayit(A, { kampanya: true, cins: "kadin", ilgi: { mag: ["koton"], mar: ["Nike"], kat: ["bot"] } }); await kayit(Object.assign({}, A, { c: "ayse-2" }), { platform: "android", kampanya: true, cins: "kadin", ilgi: { mag: ["koton"], mar: ["Nike"], kat: ["bot"] } });
  await kayit(D, { kampanya: true, cins: "erkek", ilgi: { mag: ["hotic"] } }); await kayit(M, { platform: "android", fiyat: false, kampanya: true, cins: "erkek", ilgi: { mag: ["koton"] } });
  const say = async h => (await yonet("say", { hedef: h })).j;
  const s1 = await say({ tur: "herkes" });
  bak("kampanya: gönderimden önce kişi sayısı (iki cihazlı üye bir kişi)", s1.kisi === 3 && s1.cihaz === 4 && s1.sinir === 0, s1);
  bak("kampanya: cinsiyet ve mağaza hedefi", (await say({ tur: "cins", v: "kadin" })).kisi === 1 && (await say({ tur: "cins", v: "erkek" })).kisi === 2 && (await say({ tur: "magaza", v: "koton" })).kisi === 2 && (await say({ tur: "magaza", v: "hotic" })).kisi === 1);
  bak("kampanya: dış adres ve boş metin kabul edilmez", (await yonet("gonder", kam({ yol: "https://kotu.com/x" }))).st === 400 && (await yonet("gonder", kam({ yol: "//kotu.com" }))).st === 400 && (await yonet("gonder", kam({ metin: " " }))).st === 400);
  await yonet("gonder", kam({ hedef: { tur: "cins", v: "kadin" } })); g = await calis();
  bak("kampanya: hedefteki kişinin iki cihazına, Dipbu sayfasıyla", g.length === 2 && g.every(m => m.data.yol === "#/urun/bot?k=kadin" && m.notification.title === "Hafta sonu"), g);
  await yonet("gonder", kam({ baslik: "İkinci" })); g = await calis(); let kp = (await yonet("ozet")).j.kampanyalar[0];
  bak("sınır yok: bugün almış kişiye aynı gün ikinci bildirim de gider", g.length === 4 && g.filter(m => /ayse/.test(m.token)).length === 2 && kp.kisi === 3 && kp.sinir === 0 && kp.durum === "gitti", kp);
  { const n = async (o) => { const r = await yonet("gonder", kam(Object.assign({ baslik: "İkinci" }, o))); return [r.st, (await calis()).length, r.j]; }, a = await n(), b = await n({ tekrar: "evet" }), c = await n({ tekrar: true }), d = await n({ metin: "Çizmelerde indirim" });
    bak("iki kez gönderme: aynı yazı aynı hedefe bir gün içinde onaysız gitmez, onaylanınca gider; farklı yazı serbest", a[0] === 409 && a[1] === 0 && a[2].ayni > 0 && b[0] === 409 && b[1] === 0 && c[0] === 200 && c[1] === 4 && d[0] === 200 && d[1] === 4, [a, b, c, d]); }
  for (const [gun, ad] of [[11, "G2"], [12, "G3"]]) { await git(gun, 10); await yonet("gonder", kam({ baslik: ad })); await calis(); }
  await git(13, 10); const s2 = await say({ tur: "herkes" }); await yonet("gonder", kam({ baslik: "G4" }));
  bak("sınır yok: 7 günde üçten çok bildirim de herkese gider", (await calis()).length === 4 && s2.kisi === 3 && s2.sinir === 0, s2);
  { const { sinirda } = await import("../api/bildirim-ayar.js"), A2 = { KAMPANYA_GUN: 1, KAMPANYA_HAFTA: 3 }; bak("sınır: ayar dosyasına sayı yazılırsa geri gelir", sinirda(1, 1, A2) && sinirda(0, 3, A2) && !sinirda(0, 2, A2) && !sinirda(9, 99)); }
  // === Kampanya görseli ===
  {
    const y = await yonet("gorsel", { veri: JPEG }), id = String(y.j.g || "").split("/").pop(), al = p => fetch(URL_ + "/bildirim/gorsel/" + p), r = await al(id), govde = Buffer.from(await r.arrayBuffer()).toString("base64");
    bak("görsel: yönetimde yüklenen görsel telefona açık adresten iner", y.st === 200 && y.j.g.startsWith("https://dipbu.app/api/bildirim/gorsel/") && r.status === 200 && r.headers.get("content-type") === "image/jpeg" && govde === JPEG, [y, r.status]);
    bak("görsel: olmayan kimlik 404, JPEG olmayan ve çok büyük dosya reddedilir", (await al("0".repeat(24) + ".jpg")).status === 404 && (await yonet("gorsel", { veri: Buffer.alloc(400, 1).toString("base64") })).st === 400 && (await yonet("gorsel", { veri: Buffer.concat([Buffer.from(JPEG, "base64"), Buffer.alloc(7e5)]).toString("base64") })).st === 413);
    const K = { baslik: "Görselli", metin: "x", yol: "/", hedef: { tur: "herkes" }, zaman: 0 };
    bak("görsel: başka adresteki görsel kabul edilmez", (await yonet("gonder", Object.assign({ g: "https://kotu.com/a.jpg" }, K))).st === 400);
    giden = []; await yonet("deneme", Object.assign({ g: y.j.g }, K)); const dn = giden; giden = [];
    await yonet("gonder", Object.assign({ g: y.j.g }, K)); const a1 = await calis(); await yonet("gonder", Object.assign({}, K, { baslik: "Görselsiz" })); const a2 = await calis();
    bak("görsel: kampanya ve test gönderimi görselle, görsel seçilmeyen yazıyla gider", dn.length > 0 && dn.every(m => gorselli(m, y.j.g)) && a1.some(m => m.notification.title === "Görselli") && a1.filter(m => m.notification.title === "Görselli").every(m => gorselli(m, y.j.g)) && a2.filter(m => m.notification.title === "Görselsiz").length > 0 && a2.filter(m => m.notification.title === "Görselsiz").every(gorselsiz), [dn.length, a1.length, a2.length]);
  }
  await yenile(13, 11, { a: 300 }, [{ a: "a", once: 600, simdi: 300 }]); bak("fiyat alarmı: çok kampanya alan kişiye de gider", (await calis()).some(m => m.topic));
  await git(20, 23); const z = (await yonet("gonder", kam({ baslik: "Gece" }))).j; g = await calis(); bak("kampanya: gece 23:00'te gönderilen hemen gider", g.length === 4 && g.every(m => m.notification.title === "Gece") && Math.abs(z.zaman - an(20, 23)) < 6e5, z);
  const zs = (await yonet("gonder", kam({ baslik: "Gece üç", zaman: an(21, 3) }))).j; await git(21, 2.9); const erken = (await calis()).length; await git(21, 3.01); bak("kampanya: yönetimde seçilen gece saatinde (03:00) gider", zs.zaman === an(21, 3) && !erken && (await calis()).filter(m => m.notification.title === "Gece üç").length === 4, zs);
  const ip = (await yonet("gonder", kam({ baslik: "İptal", zaman: an(22, 20) }))).j; await yonet("iptal", { id: ip.id }); await git(22, 20.01); bak("kampanya: zamanlanan iptal edilince gitmez", !(await calis()).length);
  await git(22, 21); await yonet("ayar", { hedef: "deneme" }); await yonet("gonder", kam({ baslik: "Prova" })); await yonet("ayar", { hedef: "herkes" }); g = await calis();
  bak("deneme: anahtar kapalıyken hazırlanan, sonra açılsa da yalnızca test hesabına", g.length === 1 && g[0].token === "tok-deneme", g.map(m => m.token));
  g = (await yonet("deneme", kam({ baslik: "Bana gönder" }))).j; bak("yönetim: “test hesabına gönder” yalnızca test hesabının cihazına", g.ok && giden.length === 1 && giden[0].token === "tok-deneme", g); giden = [];
  fcmHata = m => m.token === "tok-ayse-2" ? 404 : 0; await git(29, 10); await yonet("gonder", kam({ baslik: "Silinmiş" })); await calis(); fcmHata = null;
  bak("cihaz: uygulaması silinmiş telefonun adresi kayıttan düşer", !(await T("sql", "SELECT 1 x FROM cihaz WHERE token = 'tok-ayse-2'")).length);
  fcmHata = () => 500; await git(30, 10); await yonet("gonder", kam({ baslik: "Arıza" })); await calis(); fcmHata = null; kp = (await yonet("ozet")).j.kampanyalar[0];
  bak("kampanya: Firebase kabul etmediyse kayıtta hata; kişinin listesine ve sınırına yazılmaz", kp.kisi === 0 && kp.hata === 3 && !(await liste(A)).l.some(n => n.b === "Arıza"), kp);

  // === Firebase anahtarı hiçbir yanıtta ve kayıtta yok (Firebase ve Google hata verirken de) ===
  fcmHata = () => 401; await git(30, 11); await yonet("deneme", kam()); fcmHata = null; oauthHata = 500; await yonet("deneme", kam()); await T("alarmDene"); oauthHata = 0; await api("GET", "/saglik");
  { const gizli = SA.private_key.split("\n").filter(x => x && !x.startsWith("-----")).concat("PRIVATE KEY", "erisim\"", PAROLA, OZET.slice(-64)), log = await T("kayitlar"), tum = yanitlar.concat(log).join("\n");
    bak("anahtar: hata kaydı yazıldı ama Firebase anahtarı, erişim belgesi, yönetim parolası ve özeti hiçbir yanıtta ve sunucu kaydında yok", log.some(x => /HTTP 500/.test(x)) && yanitlar.length > 80 && !gizli.some(x => tum.includes(x)), log.slice(0, 3)); }

  // === Haftalık özet (Cuma 20:00) ===
  const dl = (s, b, p, gg, o) => Object.assign({ s, b, p, g: gg, dip: 100, tk: 20, now: 100, dd: 3 }, o || {});
  DEALS = [dl("koton", "Koton", "triko", ["kadin"]), dl("koton", "Koton", "bot", ["kadin"]), dl("hotic", "Hotiç", "bot", ["kadin"]), dl("puma", "Nike", "triko", ["kadin", "erkek"]),
    dl("koton", "Koton", "triko", ["erkek"]), dl("koton", "Koton", "triko", ["kadin"], { dd: 9 }), dl("koton", "Koton", "triko", ["kadin"], { tk: 5 }), dl("hotic", "Hotiç", "triko", ["erkek"])];
  const cuma = [40, 41, 42, 43, 44, 45, 46].find(x => trHaftaGunu(an(x, 12)) === 5);
  await yenile(cuma - 1, 14, { a: 1 }); await git(cuma - 1, 20.01); bak("özet: Perşembe 20:00'de gitmez", !(await calis()).length);
  await yenile(cuma, 14, { a: 1 }); bak("özet: Cuma 20:00'den önce gitmez", !(await calis()).length);
  await git(cuma, 20.01); g = await calis();
  bak("özet: izinli üyeye favorisi yazılır, açılan liste yazıyla aynı (Koton, Dipbu onaylı, bu hafta, kadın); sayı yazmaz", g.length === 1 && g[0].token === "tok-ayse" && g[0].notification.title === "Favorilerinde bu hafta fiyatı düşenler var" && g[0].notification.body === "Koton: Dipbu onaylı indirimleri gör." && g[0].data.yol === "#/marka/koton?d=1&z=h&k=kadin", g.map(m => [m.token, m.notification, m.data]));
  { const src = fs.readFileSync(path.join(KOK, "api/bildirim.js"), "utf8"), i = src.indexOf("export function ozetMetin"), oz = new Function("AYAR", src.slice(i, src.indexOf("\n}\n", i) + 2).replace("export ", "return "))(AYAR);
    const D = { s: ["koton", "tac"], b: ["Nike", "Puma", "Vans", "Taç"], p: ["bot", "mont", "evyatak", "evbanyo"], ad: { koton: "Koton" }, pad: { bot: "Bot ve çizme", mont: "Mont", evyatak: "Yatak", evbanyo: "Banyo" }, l: [[0, 0, 0, "ke"], [0, 0, 0, "ke"], [0, 1, 1, "k"], [0, 2, 1, "e"], [1, 3, 2, ""], [1, 3, 2, ""], [1, 3, 3, ""]] };
    const r = [oz(D, { mar: ["Nike", "Puma", "Vans"] }, "kadin"), oz(D, { kat: ["bot", "mont"] }, ""), oz(D, { mar: ["Taç"], kat: ["evyatak", "evbanyo", "bot"] }, "kadin"), oz(D, { mar: ["Nike"], kat: [] }, "")];
    bak("özet: çok markada ve kategoride yalnız adı geçenler süzülür; ev ürünleri kendi bölümünde açılır; az üründe gitmez", r[0].m.startsWith("Nike, Puma:") && r[0].yol === "#/dipbu?d=1&z=h&k=kadin&m=Nike~Puma" && r[1].m.startsWith("Bot ve çizme, Mont:") && r[1].yol === "#/dipbu?d=1&z=h&u=bot~mont" && r[2].m.startsWith("Yatak, Banyo:") && r[2].yol === "#/ev?d=1&z=h&k=kadin&u=evyatak~evbanyo" && r[3] === null, r); }
  bak("özet: kayda değer ürünü olmayana (1 ürün) ve üye olmayana gitmez", !g.some(m => /deneme|misafir/.test(m.token)));
  await git(cuma + 1, 20.01); await yenile(cuma + 1, 20.02, { a: 1 }); bak("özet: aynı hafta ikinci kez gitmez", !(await calis()).length);

  // === İzin kapatma ve silme ===
  await kayit(A, { fiyat: false, kampanya: true, cins: "kadin", ilgi: {} }); await yenile(50, 12, { a: 100, b: 100, c: 100, d: 100 }); g = await calis();
  bak("izin: fiyat alarmını kapatan üyeye kombin gitmez, listesine yazılmaz", !g.some(m => m.token === "tok-ayse"), g.map(m => m.token));
  { const O = { t: Date.now() - 5000, m: "2026-12-30-pencere" }, son = async () => ((await T("sql", "SELECT onay FROM cihaz WHERE token = 'tok-ayse'"))[0] || {}).onay, r = [];
    await kayit(A, { kampanya: true, onay: O }); r.push(await son()); await kayit(A, { kampanya: true }); r.push(await son()); await kayit(A, { kampanya: false, onay: O }); r.push(await son());
    await kayit(A, { kampanya: true, onay: { t: Date.now() + 9e8, m: "x" } }); r.push(await son()); await kayit(A, { kampanya: true, onay: { t: O.t, m: "<b>" } }); r.push(await son());
    bak("kampanya onayı: anı ve yazı sürümü kaydedilir, tazelemede durur, kapatınca silinir, bozuk olan yazılmaz", r[0] === O.t + "|" + O.m && r[1] === r[0] && !r[2] && !r[3] && !r[4], r); }
  await kayit(A, { fiyat: false, kampanya: false }); bak("izin: ikisi de kapanınca bildirim adresi, cinsiyet ve ilgi silinir", !(await T("sql", "SELECT 1 x FROM cihaz WHERE token = 'tok-ayse'")).length && (await T("sql", "SELECT cins, ilgi FROM kisi WHERE kim = 'u:google:ayse'")).every(r => r.cins === null && r.ilgi === null));
  await kayit({ ad: "misafir", oturum: B.oturum }, { fiyat: true }); bak("giriş: misafir cihaz üye olunca hesaba bağlanır, misafir kaydı kalmaz", (await T("sql", "SELECT kim FROM cihaz WHERE token = 'tok-misafir'"))[0].kim === "u:google:web" && !(await T("sql", "SELECT 1 x FROM kisi WHERE kim LIKE 'c:misafir%'")).length);
  await api("POST", "/uye/sil", {}, D); bak("hesap silme: cihaz, izlenen kombin ve bildirim listesi silinir", !(await T("sql", "SELECT 1 x FROM cihaz WHERE kim = 'u:google:deneme' UNION SELECT 1 FROM kombin WHERE kim = 'u:google:deneme' UNION SELECT 1 FROM gonderi WHERE kim = 'u:google:deneme' UNION SELECT 1 FROM kisi WHERE kim = 'u:google:deneme'")).length);
  await git(95, 12); await T("tik"); bak("saklama: 31 günden eski gönderim kaydı silinir", !(await T("sql", "SELECT 1 x FROM gonderi WHERE t < ?", [an(63, 0)])).length);
  // === Silinen uygulamanın kaydı ===
  await kayit({ ad: "yok1" }); await kayit({ ad: "yok2" }); await kayit({ ad: "yok3" });
  await git(96, 3.99); const varT = async ad => (await T("sql", "SELECT 1 x FROM cihaz WHERE token = ?", ["tok-" + ad])).length === 1;
  giden = []; yoklanan.length = 0; fcmHata = m => m.token === "tok-yok1" ? 404 : m.token === "tok-yok2" ? 500 : 0;
  await git(96, 4.01); await T("tik"); fcmHata = null;
  bak("yoklama: gece 04:00'te Firebase'in artık tanımadığı cihaz silinir, telefona bir şey gitmez", !await varT("yok1") && !giden.length && yoklanan.some(m => m.token === "tok-yok3"), [giden.length, yoklanan.length]);
  bak("yoklama: hata alınan ve geçerli cihazın kaydı durur", await varT("yok2") && await varT("yok3"));
  yoklanan.length = 0; await git(96, 5); await T("tik"); bak("yoklama: günde bir kez", !yoklanan.length);
  await T("sql", "WITH RECURSIVE s(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM s WHERE i < 650) INSERT INTO cihaz (cihaz, kim, token, platform, fiyat, kampanya, t) SELECT 'c:toplu' || i, 'c:toplu' || i, 'tok-toplu' || i, 'ios', 1, 0, 0 + ? FROM s", [an(96, 1)]);
  await kayit({ ad: "taze" }); await git(97, 4.01); await kayit({ ad: "taze" }); yoklanan.length = 0; await T("tik");
  const ara = await T("an"), simdi = Date.now(); for (let i = 0; i < 4; i++) await T("tik");
  bak("yoklama: çok cihaz parça parça ve gece sürer, her adres bir kez; yeni açılan uygulama sorulmaz", ara - simdi < 60e3 && yoklanan.filter(m => /toplu/.test(m.token)).length === 650 && new Set(yoklanan.map(m => m.token)).size === yoklanan.length && !yoklanan.some(m => m.token === "tok-taze"), [ara - simdi, yoklanan.length]);
  oauthHata = 500; await git(98, 4.01); await T("tik"); oauthHata = 0; bak("yoklama: Firebase'e ulaşılamazsa kayıt silinmez", await varT("yok3"));
  bak("üyelik: eşitleme yanıtı değişmedi", (await yaz(A, { like: [U("a")], kombinler: [K1] })).st === 200 && Object.keys((await api("GET", "/uye/veri", null, A)).j.veri).join() === "like,kombinler");
  { const { gorselAdres: ga } = await import("data:text/javascript," + encodeURIComponent(fs.readFileSync(path.join(KOK, "api", "bildirim.js"), "utf8").match(/export function gorselAdres[\s\S]*?\n}\n/)[0]));
    bak("görsel: mağaza adresleri küçük boya çevrilir, tanınmayan olduğu gibi kalır, https olmayan alınmaz", ga("https://a.mncdn.com/mnresize/1200/-/x/1.jpeg") === "https://a.mncdn.com/mnresize/600/780/x/1.jpeg" && ga("https://cdn.shopify.com/s/a.webp?v=1") === "https://cdn.shopify.com/s/a.webp?v=1&width=600" && /\/w\/600\/h\/600\/fmt/.test(ga("https://images.puma.com/image/upload/f_auto,q_auto/global/1/01/fnd/TUR/w/1000/h/1000/fmt/png")) && ga("https://x.akinoncloudcdn.com/a.jpg") === "https://x.akinoncloudcdn.com/a.jpg" && ga("http://a.com/x.jpg") === "" && ga("") === ""); }
} catch (e) { bak("test çalıştı", false, String(e && e.stack || e)); }
await mf.dispose(); fs.rmSync(G, { recursive: true, force: true });
const kalan = sonuc.filter(x => !x).length; console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + sonuc.length + ")"); process.exit(kalan ? 1 : 0);
