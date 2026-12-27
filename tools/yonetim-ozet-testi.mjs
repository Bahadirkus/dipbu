/* Yönetim sayfasının testi (yonetim.html ve /hak/yonetim/ uçları): gerçek Worker kodu; sahte yapay zekâ, Google girişi, App Store
   ve Google Play. Ağa çıkmaz. Yönetim uçlarının HEPSİ (hak.js ve bildirim.js kaynağından okunur) kimliksiz denenir: 403.
       npm i --no-save miniflare@4 && node tools/yonetim-ozet-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { execFileSync } from "node:child_process"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const oku = (...p) => fs.readFileSync(path.join(KOK, ...p), "utf8");
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const yakin = (a, b) => Math.abs(a - b) < 1e-6, KOKEN = "https://dipbu.app", PAROLA = "Test-parola-yalnizca-deneme-1", GUN = 864e5;
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), ec = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const pem = k => k.privateKey.export({ type: "pkcs8", format: "pem" }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const PNG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

// --- sahte dış dünya ---
const APPLE = {}, GOOGLE = {};   // işlem → { sandbox, ...signedTransactionInfo } / belirteç → Google cevabı
const disari = async req => {
  const u = new URL(req.url);
  if (u.pathname.includes("/oauth2/v3/certs")) return Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] });
  if (u.hostname === "oauth2.googleapis.com") return Response.json({ access_token: "e", expires_in: 3600 });
  if (u.hostname.startsWith("api.storekit")) { const x = APPLE[u.pathname.split("/").pop()]; if (!x || !!x.sandbox !== u.hostname.includes("sandbox")) return new Response("{}", { status: 404 });
    return Response.json({ signedTransactionInfo: "a." + b64(Object.assign({ bundleId: "app.dipbu", currency: "TRY" }, x)) + ".b" }); }
  if (u.hostname === "androidpublisher.googleapis.com") { if (u.pathname.endsWith(":acknowledge")) return Response.json({}); const x = GOOGLE[u.pathname.split("/").pop() + (u.searchParams.get("token") ? ":" + u.searchParams.get("token") : "")]; return x ? Response.json(x) : new Response("{}", { status: 404 }); }
  if (u.hostname === "www.tcmb.gov.tr") return new Response('<Tarih_Date Tarih="22.12.2026" Date="12/22/2026"><Currency Kod="USD"><Unit>1</Unit><ForexSelling>51.4670</ForexSelling></Currency></Tarih_Date>');
  if (u.hostname.endsWith("mncdn.com")) return new Response(PNG, { headers: { "content-type": "image/jpeg" } });
  return new Response("beklenmeyen istek: " + u, { status: 599 });
};
const dosya = ad => ({ type: "ESModule", path: path.join(KOK, "api", ad), contents: oku("api", ad) });
/* Sahte yapay zekâ: istemde HATAUC → üç çıktı da işaretli (3030); HATABIR → ilk çıktı işaretli (yeniden deneme amblemsiz istemle gelir, aynı istek sayılır). Yazı modelleri kullanım bildirir (metin "olcusuz" ise bildirmez). */
const giris = { type: "ESModule", path: path.join(KOK, "api", "__test.js"), contents: `
import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Uye, Bildirim };
const G = new Uint8Array([255, 216, 255, 224, 9, 9, 9, 9]); let son = "", n = 0;
const IM = () => { const o = { transform: () => o, draw: () => o, output: async () => ({ response: () => new Response(G) }) }; return o; };
const AI = { async run(m, o) {
  if (o.multipart) { const p = (await new Response(o.multipart.body, { headers: { "content-type": o.multipart.contentType } }).formData()).get("prompt"); n = p === son || /Leave out every brand logo/.test(p) ? n + 1 : 1; son = p;
    if (/HATAUC/i.test(p) || (/HATABIR/i.test(p) && n === 1)) throw new Error("3030: flagged"); return { image: btoa(String.fromCharCode(...G)) }; }
  if (/YEDEKDENE/.test(JSON.stringify(o.messages)) && /mistral/.test(m)) throw new Error("5028: model was deprecated");
  if (JSON.stringify(o.messages).includes("base64,/9j/") && /gemma/.test(m)) return { choices: [{ message: { content: 'Tamam: {"parcalar":[{"a":"kırmızı tişört","k":"tisort","r":"kirmizi","x":50,"y":40}],"cinsiyet":"belirsiz","stil":"günlük"}' } }], usage: { prompt_tokens: 1000000, completion_tokens: 100000 } };
  if (/Son mesaj: /.test(JSON.stringify(o.messages))) return { choices: [{ message: { content: /UYDURMA/.test(JSON.stringify(o.messages)) ? "anlamadım" : '{"is":"degistir","kisi":"uzayli","yer":"","renk":"Kahverengi","ucuz":"evet","butce":-5,"beden":["42 numara"],"parcalar":[{"parca":"<b>çanta</b>","islem":"yoket","renk":"mor ötesi","ton":"açık","istenmeyen":["büyük"]}],"yabanci":1}' } }], usage: { prompt_tokens: 1000000, completion_tokens: 100000 } };
  if (/stilistsin/.test(JSON.stringify(o.messages))) return { choices: [{ message: { content: /UYDURMA/.test(JSON.stringify(o.messages)) ? '{"urunler":[1,9]}' : '{"neden":"uyumlu","urunler":[1,3,3]}' } }], usage: { prompt_tokens: 1000000, completion_tokens: 100000 } };
  const j = JSON.stringify(o.messages), r = { response: { parcalar: [], niyet: "urun", arama: "bot", cevap: "ok" } }; if (!/olcusuz/.test(j)) r.usage = { prompt_tokens: 1000000, completion_tokens: 100000 }; return r; } };
const E = env => new Proxy(env, { get: (t, k) => k === "AI" ? AI : k === "IMAGES" ? { input: IM, info: async () => ({ width: 1, height: 1 }) } : t[k] });
export class MankenT extends Manken { constructor(c, e) { super(c, E(e)); } }
export class AvatarT extends Avatar { constructor(c, e) { super(c, E(e)); } }
export class DefterT extends Defter { sql(s, b) { return this._q(s, ...(b || [])); } temizleT() { return this.temizle(); } }
export default { async scheduled(e, env, ctx) { return W.scheduled(e, E(env), ctx); }, async fetch(r, env, ctx) { if (new URL(r.url).pathname === "/__t") { const g = await r.json(), N = g.n ? env.MANKEN.get(env.MANKEN.idFromName(g.n)) : env.DEFTER.get(env.DEFTER.idFromName("defter")); return Response.json({ r: (await N[g.m](...(g.a || []))) ?? null }); } return W.fetch(r, E(env), ctx); } };` };
const PS = oku("tools", "yonetim-parola.html"), OZET = await new Function(PS.slice(PS.indexOf("/*ozet*/"), PS.indexOf("/*son*/")) + ";return ozetUret;")()(PAROLA);
const secenek = ek => ({ modules: [giris, ...fs.readdirSync(path.join(KOK, "api")).filter(f => f.endsWith(".js")).map(dosya)], modulesRoot: path.join(KOK, "api"), compatibilityDate: "2026-08-01", outboundService: disari,
  durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "MankenT"], ["DEFTER", "DefterT"], ["AVATAR", "AvatarT"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { GOOGLE_AUD: "gaud", APPLE_AUD: "", INCELEME_EPOSTA: "test@dipbu.app", GIRISSIZ_HAFTA: "0", MANKEN_GUNLUK: "150", APPLE_IAP_KEY: pem(ec), APPLE_IAP_KEY_ID: "k", APPLE_IAP_ISSUER: "i", GOOGLE_PLAY_SA: JSON.stringify({ client_email: "a@b", private_key: pem(rsa) }), ...ek } });
const mf = new MF.Miniflare(secenek({ YONETIM_PAROLA_OZETI: OZET })), URL_ = String(await mf.ready).replace(/\/$/, "");
const sayacIs = async (m, ...a) => (await (await fetch(URL_ + "/__t", { method: "POST", body: JSON.stringify({ n: "sayac|" + new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), m, a }) })).json()).r;
const D = async (m, ...a) => (await (await fetch(URL_ + "/__t", { method: "POST", body: JSON.stringify({ m, a }) })).json()).r, sql = (s, ...b) => D("sql", s, b);
const api = async (y, yol, g, kim, ek) => { const r = await fetch(URL_ + yol, { method: y, headers: Object.assign({ origin: KOKEN, "content-type": "application/json" }, kim && kim.c ? { "x-dipbu-cihaz": kim.c } : {}, kim && kim.o ? { authorization: "Bearer " + kim.o } : {}, ek || {}), body: g ? JSON.stringify(g) : undefined }); const ham = await r.text(); let j = {}; try { j = JSON.parse(ham); } catch (e) {} return { st: r.status, j, ham }; };
const yon = (yol, g) => api(g ? "POST" : "GET", "/hak/yonetim/" + yol, g, null, { "x-dipbu-yonetim": PAROLA });
async function uye(ad, eposta) {
  const s = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: "https://accounts.google.com", aud: "gaud", sub: ad, email: eposta, email_verified: true, name: ad, iat: s, exp: s + 3000 }), c = (ad + "-cihaz-0000000000").slice(0, 24);
  const r = await api("POST", "/uye/giris", { saglayici: "google", token: g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url") }, { c }); return { o: r.j.oturum, c, kim: "u:google:" + ad };
}
let no = 0; const urunler = ad => [["gomlek", "ust"], ["pantolon", "alt"]].map(([k, rol]) => ({ img: "https://x.mncdn.com/" + ++no + ".jpg", ad: ad || "Beyaz", k, rol }));
const manken = (kim, ad, ek) => api("POST", "/manken", Object.assign({ cins: "kadin", urunler: urunler(ad) }, ek || {}), kim);
const satis = (kim, platform, urun, x) => api("POST", "/hak/satin", platform === "ios" ? { platform, urun, islem: x } : { platform, urun, belirtec: x }, kim);
const genel = async () => (await yon("genel")).j, uyeBul = (V, e) => V.uyeler.find(u => u.eposta === e);
const gunS0 = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const BIRIM = 4 * 0.000287 + 3 * 0.000059;   // iki pano + manken

try {
  // === Yetki: bütün yönetim uçları ===
  const uc = (d, on) => [...new Set([...oku("api", d).matchAll(new RegExp('yol === "(' + on + '[a-z]+)" && req\\.method === "(GET|POST)"', "g"))].map(m => m[2] + " " + m[1]))];
  const uclar = uc("hak.js", "/hak/yonetim/"), sayfa = [...new Set([...oku("yonetim.html").matchAll(/(?:cagir\(|yap\(t, )"\/([a-z]+)"/g)].map(m => m[1]))].sort();
  bak("uçlar kaynaktan okundu: " + uclar.join(", "), uclar.length === 21 && sayfa.length === 19 && sayfa.every(s => uclar.some(u => u.endsWith("/" + s))), [uclar, sayfa]);
  bak("kombin videosu: parolasız 403, video yoksa 404", (await api("GET", "/hak/yonetim/kombinvideo/kadin.mp4")).st === 403 && (await yon("kombinvideo/kadin.mp4")).st === 404);
  const A = await uye("ayse", "ayse@ornek.com"), B = await uye("bora", "bora@ornek.com"), T = await uye("inceleme", "test@dipbu.app");
  bak("giriş: üç üye", A.o && B.o && T.o);
  const once = JSON.stringify([await sql("SELECT * FROM ayar"), await sql("SELECT * FROM kod"), await sql("SELECT * FROM fiyat")]);
  for (const u of uclar) {
    const [y, yol] = u.split(" "), g = y === "POST" ? { kur: 99, odeme: true, kod: "KOTU", adet: 1, jeton: 5, no: "0".repeat(20), gun: 5, kapali: true, urun: "jeton_20", islem: "basla" } : null;
    const st = (await api(y, yol, g)).st; bak("kimliksiz istek 403: " + u, st === 403, st);
    const d = {}; d.yanlis = await api(y, yol, g, null, { "x-dipbu-yonetim": "yanlis" }); d.uye = await api(y, yol, g, A); d.test = await api(y, yol, g, T); d.adres = await api(y, yol + "?x-dipbu-yonetim=" + PAROLA, g);
    d.ozet = await api(y, yol, g, null, { "x-dipbu-yonetim": OZET }); d.site = await api(y, yol, g, null, { "x-dipbu-yonetim": PAROLA, origin: "https://kotu.com" });
    bak("yetkisiz istek 403 ve veri yok (yanlış parola, üye, test hesabı, adreste parola, özet, başka site): " + u, Object.values(d).every(r => r.st === 403 && !/ornek\.com|uyeler|donem/.test(r.ham)), Object.fromEntries(Object.entries(d).map(([k, r]) => [k, r.st])));
  }
  bak("reddedilen isteklerden sonra ayarlar ve kodlar aynı", JSON.stringify([await sql("SELECT * FROM ayar"), await sql("SELECT * FROM kod"), await sql("SELECT * FROM fiyat")]) === once);
  { const m2 = new MF.Miniflare(secenek({})), k = String(await m2.ready).replace(/\/$/, ""), l = []; for (const u of uclar) { const [y, yol] = u.split(" "); l.push((await fetch(k + yol, { method: y, headers: { origin: KOKEN, "x-dipbu-yonetim": PAROLA }, body: y === "POST" ? "{}" : undefined })).status); } await m2.dispose(); bak("gizli değişken yoksa doğru parolayla da hepsi 403", l.every(x => x === 403), l); }

  // === Boş durum ===
  let V = await genel();
  bak("boş: üç üye, sıfır gelir ve gider; kur yokken TL ve net fark hesaplanmaz", V.uye === 3 && V.donem.tumu.brut === 0 && V.donem.tumu.usd === 0 && V.donem.tumu.aiTL === null && V.donem.tumu.fark === null && V.ayar.kur === 0 && V.ayar.apple === 30, V.donem);
  bak("Plus: inceleme hesabı ödemesiz sayılır", V.plus === 1 && V.plusBedelsiz === 1 && uyeBul(V, "test@dipbu.app").bedelsiz === true);

  // === Geçmiş (sayaçtan önceki kayıtlar) ===
  const BAS = +(await sql("SELECT deger FROM ayar WHERE ad = 'tuketim_bas'"))[0].deger, gunAd = t => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
  const eskiOlay = (t, kim, ad) => sql("INSERT INTO olay (t, gun, kim, ad) VALUES (?, ?, ?, ?)", t, gunAd(t), kim, ad);
  await eskiOlay(BAS - 10 * GUN, A.kim, "manken"); await eskiOlay(BAS - 10 * GUN, A.kim, "manken"); await eskiOlay(BAS - 40 * GUN, null, "manken"); await eskiOlay(BAS - 10 * GUN, A.kim, "foto");
  const eskiSatis = (id, kim, urun, pl, tutar, t, bitis) => sql("INSERT INTO satin (id, kim, urun, platform, asil, tutar, para, t, bitis) VALUES (?, ?, ?, ?, ?, ?, 'TRY', ?, ?)", id, kim, urun, pl, id, tutar, t, bitis || 0);
  await eskiSatis("510001111111111", B.kim, "jeton_20", "ios", 49, BAS - 10 * GUN); await eskiSatis("2000000999999999", B.kim, "jeton_60", "ios", 119, BAS - 10 * GUN); await eskiSatis("GPA.1", B.kim, "jeton_40", "android", 89, BAS - 40 * GUN);
  const it = BAS - 5 * GUN; await eskiSatis("510002222222222", B.kim, "plus_aylik", "ios", 99, BAS - 6 * GUN, it); await eskiOlay(it, B.kim, "iade");
  const uyeOnce = JSON.stringify(await sql("SELECT * FROM hesap ORDER BY kim")); V = await genel(); let t = V.donem.tumu;
  bak("geçmiş görsel: 30 günde 2, tümünde 3; maliyet tahmini ve ayrı bildirilir; fotoğraf maliyeti uydurulmaz", V.donem.hafta.mankende === 0 && V.donem.ay.mankende === 2 && t.mankende === 3 && t.jeton === 3 && t.gecmis.gorsel === 3 && t.gecmis.foto === 1 && yakin(t.usd, 3 * 0.001384), t);
  bak("geçmiş gelir: test (sandbox) ve iade gelire girmez; eski Google satışı belirsiz diye bildirilir", V.donem.ay.brut === 49 && t.brut === 138 && t.test === 1 && t.iade === 1 && t.belirsiz === 1 && t.satis === 2, t);
  bak("net: Apple %30, Google %15, KDV %20", yakin(t.net, Math.round((49 * 0.7 + 89 * 0.85) / 1.2 * 100) / 100), t.net);
  bak("üye satırı: ödediği, jeton, görsel, maliyet", uyeBul(V, "bora@ornek.com").odenen === 138 && uyeBul(V, "ayse@ornek.com").mankende === 2 && uyeBul(V, "ayse@ornek.com").jeton === 2 && yakin(uyeBul(V, "ayse@ornek.com").usd, 2 * 0.001384));
  bak("özet yalnızca okur: hesap kayıtları değişmedi", JSON.stringify(await sql("SELECT * FROM hesap ORDER BY kim")) === uyeOnce);
  await sql("DELETE FROM olay WHERE t < ?", BAS); await sql("DELETE FROM satin");

  // === Yeni sayaçlar ===
  const m1 = await manken(A); V = await genel(); let a = uyeBul(V, "ayse@ornek.com");
  bak("Mankende gör: 1 görsel, 1 jeton, maliyet yazılır; kullanıcıya dönen yanıtta maliyet yok", m1.st === 200 && m1.j.yeni && a.mankende === 1 && a.jeton === 1 && yakin(a.usd, BIRIM) && !/usd|maliyet/.test(m1.ham) && m1.j.hak.manken.kalan === 2, [m1.j, a]);
  const m2 = await manken(A, "Hatabir"); V = await genel(); a = uyeBul(V, "ayse@ornek.com");
  bak("işaretlenip yeniden denenen görsel: iki deneme maliyeti, bir görsel, bir jeton", m2.st === 200 && a.mankende === 2 && a.jeton === 2 && yakin(a.usd, 3 * BIRIM), [m2.st, a]);
  const m3 = await manken(A, "Hatauc"); V = await genel(); a = uyeBul(V, "ayse@ornek.com");
  bak("görsel çıkmazsa: jeton geri verilir ve sayılmaz, harcanan maliyet yazılır", m3.st === 503 && a.mankende === 2 && a.jeton === 2 && yakin(a.usd, 6 * BIRIM) && (await api("GET", "/hak/durum", null, A)).j.manken.kalan === 1, [m3.j, a]);
  const u1 = urunler(), ayni = await Promise.all([A, T].map(k => api("POST", "/manken", { cins: "kadin", urunler: u1 }, k))); V = await genel();
  bak("aynı anda aynı kombin: bir görsel ve bir maliyet", ayni.every(r => r.st === 200) && V.donem.bugun.mankende === 3 && yakin(V.donem.bugun.usd, 7 * BIRIM), V.donem.bugun);
  const onb = await api("POST", "/manken", { cins: "kadin", urunler: u1 }, A); V = await genel(); bak("önbellekten gelen görsel sayılmaz", onb.j.yeni === false && V.donem.bugun.mankende === 3);
  // Avatar ve Kendinde gör (Plus: inceleme hesabı)
  const kare = "data:image/jpeg;base64," + PNG.toString("base64"), av = await api("POST", "/avatar", { kisi: "ben", cins: "kadin", boy: 170, kilo: 60, kareler: [kare, kare, kare] }, T); V = await genel(); let r = uyeBul(V, "test@dipbu.app"), once2 = r;
  const adayUsd = girMP => Math.round((0.015 + girMP * 0.002) * 1e5) / 1e5, avUsd = 2 * adayUsd((504 * 504 + 2 * 378 * 378) / 1e6);   // A önceki, B yeni ayar (geniş kare yok)
  bak("avatar: görseller ayrı sayılır, jeton harcamaz, model fiyatıyla maliyet", av.st === 200 && V.donem.bugun.avatar === 2 && V.donem.bugun.avatarAdet === 1 && yakin(V.donem.bugun.usdTur.avatar, avUsd), [av.j, V.donem.bugun.usdTur, avUsd]);
  const sec = await api("POST", "/avatar/sec", { kisi: "ben", aday: 1 }, T), k1 = await manken(T, "", { avatar: "ben" }); V = await genel(); r = uyeBul(V, "test@dipbu.app");
  bak("Kendinde gör: ayrı sayılır, 2 jeton", sec.st === 200 && k1.st === 200 && V.donem.bugun.kendinde === 1 && r.kendinde === 1 && r.jeton - once2.jeton === 2 && yakin(r.usd - once2.usd, BIRIM), [k1.j, r, once2]);
  // Avatar tarifi ve Kendinde gör'de yüzün yeri (22 Aralık 2026; ölçüm: tools/avatar-olcum)
  const U = (...l) => l.map(rol => ({ rol })), ist = JSON.parse(execFileSync("node", [path.join(KOK, "tools/avatar-olcum/istem.mjs")], { input: JSON.stringify([["avatarIstem", "kadin", 168, 63, true], ["avatarIstem", "erkek", 180, 115, false],
    ["yuzYeri", [U("ust"), U("alt"), U("ayak")]], ["yuzYeri", [U("dis", "ust"), U("alt"), U("ayak", "canta")]], ["yuzYeri", [U("tek", "dis"), U("ayak", "canta")]], ["yuzYeri", [U("ust")]]].map(([f, ...a]) => ({ f, a }))) }));
  bak("avatar tarifi: gözlük ve başörtüsü adı geçmez, kilo ve boy sayı olarak yazılmaz; geniş kare varsa 4. görsel, omuzlar örnek alınmaz; gövde oranı yazar", ist.slice(0, 2).every(t => !/glasses|scarf|hijab|\bkg\b|168|180|115/i.test(t)) && /Image 4/.test(ist[0]) && !/[Ii]mage 4/.test(ist[1]) && /heavier/.test(ist[1]) && /slim/.test(ist[0]) && !/match the neck and shoulders/.test(ist[0]) && ist.slice(0, 2).every(t => /seven and a half heads tall/.test(t)), ist.slice(0, 2));
  bak("Kendinde gör: yüz ayakkabı, yoksa alt giyim panosuna; başı kırpılan tek üst panosuna girmez", ist[2].i === 2 && ist[2].yer === "The right half of image 3" && ist[3].i === 1 && ist[3].yer === "The right half of image 2" && ist[4].i === 1 && ist[4].yer === "The bottom left of image 2" && ist[5] === null, ist.slice(2));
  const f1 = await api("POST", "/kombin", { resim: kare }, B), as = await api("POST", "/asistan", { metin: "siyah bot" }, B), as2 = await api("POST", "/asistan", { metin: "olcusuz istek" }, { c: "misafir-cihaz-000000000" }); await new Promise(x => setTimeout(x, 200)); V = await genel();
  bak("fotoğraf ve Dipbu AI: modelin bildirdiği kullanımdan maliyet; jeton ve görsel sayılmaz; bildirmezse “ölçülemedi”", f1.st === 200 && as.st === 200 && as2.st === 200 && yakin(V.donem.bugun.usdTur.foto, 0.13) && yakin(V.donem.bugun.usdTur.asistan, 0.4065) && V.donem.bugun.olcusuz === 1 && yakin(uyeBul(V, "bora@ornek.com").usd, 0.5365) && uyeBul(V, "bora@ornek.com").jeton === 0, V.donem.bugun);
  bak("sayaçta istek içeriği, görsel adresi ve cihaz kimliği yok", !/mncdn|\.jpg|"c:|bot/.test(JSON.stringify(await sql("SELECT * FROM tuketim"))));
  const ham = (await yon("genel")).ham; bak("yanıtta avatar ya da görsel adresi, hesap kimliği yok", !/\.jpg|\/avatar\/|"kim"|u:google/.test(ham));

  // === Satın alma: test/canlı ayrımı ===
  const son = Date.now() + 30 * GUN;
  APPLE["710001"] = { transactionId: "710001", productId: "jeton_40", price: 89990, environment: "Production" }; APPLE["2000000123456789"] = { sandbox: 1, transactionId: "2000000123456789", productId: "jeton_60", price: 119990, environment: "Sandbox" };
  APPLE["710002"] = { transactionId: "710002", productId: "jeton_20", price: 1990, currency: "USD" }; APPLE["710003"] = { transactionId: "710003", productId: "plus_aylik", price: 0, expiresDate: son };
  GOOGLE.g1 = { subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", latestOrderId: "GPA.a", lineItems: [{ productId: "plus_yillik", expiryTime: new Date(son).toISOString() }] }; GOOGLE.g2 = { purchaseState: 0, orderId: "GPA.b", purchaseType: 0 };
  const sl = [await satis(B, "ios", "jeton_40", "710001"), await satis(B, "ios", "jeton_60", "2000000123456789"), await satis(B, "ios", "jeton_20", "710002"), await satis(B, "ios", "plus_aylik", "710003"), await satis(A, "android", "plus_yillik", "g1"), await satis(A, "android", "jeton_20", "g2")]; V = await genel(); t = V.donem.bugun;
  bak("satış: canlı TL satışları toplanır; test, ücretsiz dönem ve yabancı para TL toplamına girmez", sl.every(x => x.st === 200) && yakin(t.brut, 789.98) && t.apple === 89.99 && t.google === 699.99 && t.satis === 3 && t.test === 2 && t.belirsiz === 0 && t.diger.USD === 1.99, [sl.map(x => x.st), t]);
  bak("satış: jeton ve Plus eskisi gibi verildi", (await api("GET", "/hak/durum", null, B)).j.jeton === 120 && (await api("GET", "/hak/durum", null, A)).j.plus === true);
  bak("Plus: ödeyen üye ödemesiz görünmez, ücretsiz dönemdeki görünür", !uyeBul(V, "ayse@ornek.com").bedelsiz && uyeBul(V, "bora@ornek.com").bedelsiz && V.plus === 3 && V.plusBedelsiz === 2);
  await satis(B, "ios", "jeton_40", "710001"); APPLE["710001"].revocationDate = Date.now(); await api("POST", "/hak/bildirim/apple", { signedPayload: "a." + b64({ data: { signedTransactionInfo: "a." + b64({ transactionId: "710001" }) + ".b" } }) + ".b" }); V = await genel();
  bak("iade: aynı işlem iki kez sayılmaz, iade gelirden düşer", V.donem.bugun.apple === 0 && V.donem.bugun.iade === 1 && uyeBul(V, "bora@ornek.com").odenen === 0, V.donem.bugun);

  // === Aynı iade yeniden bildirilirse (mağaza tekrarlar, geri yükleme de getirir) ===
  {
    const iadeBildir = id => api("POST", "/hak/bildirim/apple", { signedPayload: "a." + b64({ data: { signedTransactionInfo: "a." + b64({ transactionId: id }) + ".b" } }) + ".b" }), jeton = async () => (await sql("SELECT jeton FROM hesap WHERE kim = ?", B.kim))[0].jeton, plusB = async k => (await sql("SELECT plus_bitis FROM hesap WHERE kim = ?", k.kim))[0].plus_bitis;
    const iadeSay = async () => (await sql("SELECT COUNT(*) n FROM olay WHERE ad = 'iade'"))[0].n, j0 = await jeton(), n0 = await iadeSay(); await iadeBildir("710001"); await iadeBildir("710001"); const g = await satis(B, "ios", "jeton_40", "710001");
    bak("iade: tekrar bildirilince ve yeniden gönderilince jeton bir daha düşmez, olay bir kez yazılır", j0 > 0 && (await jeton()) === j0 && n0 === 1 && (await iadeSay()) === 1, [j0, await jeton(), n0, g.j]);
    await sql("DELETE FROM satin_ek WHERE id = '710001'"); await iadeBildir("710001"); bak("iade: iade bilgisi ayrı yazılmadan önceki kayıtta da jeton bir daha düşmez", (await jeton()) === j0, await jeton());
    const p0 = await plusB(T), son1 = Date.now() + 20 * GUN, son2 = Date.now() + 400 * GUN; await sql("UPDATE hesap SET plus_bitis = 0 WHERE kim = ?", T.kim);
    APPLE["720001"] = { transactionId: "720001", originalTransactionId: "720001", productId: "plus_aylik", price: 129990, expiresDate: son1 }; APPLE["720002"] = { transactionId: "720002", originalTransactionId: "720002", productId: "plus_yillik", price: 699000, expiresDate: son2 };
    await satis(T, "ios", "plus_aylik", "720001"); const p1 = await plusB(T); APPLE["720001"].revocationDate = Date.now(); await iadeBildir("720001"); const p2 = await plusB(T);
    await satis(T, "ios", "plus_yillik", "720002"); await iadeBildir("720001"); const p3 = await plusB(T);
    bak("iade: Plus iadede biter; eski iadenin tekrarı sonradan alınan Plus'ı bitirmez", p1 === son1 && p2 <= Date.now() && p3 === son2, [p1, p2, p3]);
    await sql("DELETE FROM satin WHERE id LIKE '72000%'"); await sql("DELETE FROM satin_ek WHERE id LIKE '72000%'"); await sql("DELETE FROM olay WHERE kim = ? AND ad IN ('iade','satin_alma')", T.kim); await sql("UPDATE hesap SET plus_bitis = ? WHERE kim = ?", p0, T.kim);
  }

  // === Dipbu AI: üye olmayanın günlük sınırı ===
  {
    const M = { c: "misafir-cihaz-111111111" }, M2 = { c: "misafir-cihaz-222222222" }, gun = "g:" + gunS0(), sor = (k, ek) => api("POST", "/asistan", { metin: "olcusuz deneme" }, k, ek), koy = (kim, n) => sql("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, 'asistan', ?, ?) ON CONFLICT (kim, tur, donem) DO UPDATE SET sayi = excluded.sayi", kim, gun, n);
    const T0 = await sql("SELECT * FROM tuketim"), say = async kim => ((await sql("SELECT sayi FROM kullanim WHERE kim = ? AND tur = 'asistan' AND donem = ?", kim, gun))[0] || { sayi: 0 }).sayi;
    await koy("c:" + M.c, 119); const s1 = await sor(M), s2 = await sor(M), s3 = await sor(M2), s4 = await sor(A), s5 = await sor({ c: A.c });
    bak("Dipbu AI: üye olmayan cihaz 120. istekte cevap alır, 121.'de üyelik önerilir; başka cihaz etkilenmez", s1.st === 200 && s2.st === 429 && s2.j.uyelik && /Üye ol/.test(s2.j.hata) && s3.st === 200, [s1.st, s2.st, s2.j, s3.st]);
    const ip = (await sql("SELECT kim, sayi FROM kullanim WHERE kim LIKE 'i:ai:%'"))[0]; await koy(ip.kim, 1000); const s6 = await sor(M2), s7 = await sor(A), s8 = await sor({ c: A.c }); await koy(ip.kim, 1);
    bak("Dipbu AI: adres sınırı yalnızca üye olmayanı durdurur; üye ve üyenin oturumu kapalı cihazı sayılmaz", s4.st === 200 && s5.st === 200 && s6.st === 429 && s7.st === 200 && s8.st === 200 && (await say("c:" + A.c)) === 0 && (await say(A.kim)) === 0 && /^i:ai:[0-9a-f]{24}$/.test(ip.kim), [s4.st, s5.st, s6.st, s7.st, s8.st, ip]);
    await koy("i:ai", 20000); const s9 = await sor(M2), s10 = await sor(A), n9 = await say("c:" + M2.c); await koy("i:ai", 1); await sor(M2);
    bak("Dipbu AI: toplam tavan üyeyi durdurmaz; geri çevrilen soru sayılmaz", s9.st === 429 && s10.st === 200 && (await say("c:" + M2.c)) === n9 + 1, [s9.st, s10.st, n9]);
    await sql("UPDATE kullanim SET donem = 'g:2026-01-01' WHERE tur = 'asistan'"); await sql("DELETE FROM ayar WHERE ad = 'temizlik'"); await D("temizleT"); bak("Dipbu AI: eski günün sayaçları kendiliğinden silinir", (await sql("SELECT COUNT(*) n FROM kullanim WHERE tur = 'asistan'"))[0].n === 0);
    await new Promise(x => setTimeout(x, 300)); await sql("DELETE FROM tuketim"); await sql("DELETE FROM ayar WHERE ad = 'temizlik'"); for (const r of T0) await sql("INSERT INTO tuketim (" + Object.keys(r).join() + ") VALUES (" + Object.keys(r).map(() => "?").join() + ")", ...Object.values(r));
  }

  // === Kur ve kesintiler ===
  const k2 = await yon("genelayar", { kur: 40.5, apple: 15 }); V = await genel(); t = V.donem.bugun;
  bak("kur: gider TL'ye çevrilir, net fark hesaplanır; diğer ayarlar korunur", k2.st === 200 && V.ayar.google === 15 && V.ayar.kdv === 20 && V.ayar.kurAt > 0 && yakin(t.aiTL, Math.round(t.usd * 40.5 * 100) / 100) && yakin(t.fark, Math.round((t.net - t.aiTL) * 100) / 100) && t.net === 495.83, [k2.j, t]);
  bak("kur: geçersiz değer kabul edilmez", (await yon("genelayar", { kur: -1 })).st === 400 && (await yon("genelayar", { kur: "42" })).st === 400 && (await yon("genelayar", { apple: 80 })).st === 400 && (await yon("genelayar", { baska: 1 })).st === 400 && (await genel()).ayar.kur === 40.5);
  // Saatlik izleme gerçek Worker'da (api/izleme.js): resmî kur elle girilen kuru ezmez, "resmî kura dön" çalışır
  const uyan = async () => { const w = await mf.getWorker(), t = new Date(Date.now()); t.setUTCHours(14, 37, 0, 0); await w.scheduled({ scheduledTime: t, cron: "7,24,37 * * * *" }); await new Promise(x => setTimeout(x, 300)); };
  await uyan(); V = await genel(); const kz = V.ayar;
  bak("kur: elle girilen kur günlük kurla ezilmez, resmî kur yanında durur", kz.kur === 40.5 && kz.kurElle === true && kz.kurResmi === 51.467 && kz.kurTarih === "22.12.2026", kz);
  await yon("genelayar", { kurOto: true }); const kr = (await genel()).ayar; bak("kur: resmî kura dönülür; öbür ayarlar korunur", kr.kur === 51.467 && kr.kurElle === false && kr.apple === 15, kr);
  bak("izleme: yönetim özetinde; ilk uyanışta fotoğraf modelleri sınandı, kırmızı üstü bulan geçti", V.izleme.sinav.length === 2 && V.izleme.sinav.some(x => /gemma/.test(x.model) && !x.yedek && x.ok) && V.izleme.sinav.some(x => /scout/.test(x.model) && x.yedek && !x.ok) && !V.izleme.bozuk.length, V.izleme);
  await uyan(); await uyan(); const yz = (await genel()).izleme.sinav; bak("izleme: yazı modelleri de gerçek istemle sınandı", yz.filter(x => x.is === "yazi").length === 3 && yz.filter(x => x.is === "yazi").every(x => x.ok), yz);
  await yon("genelayar", { kur: 40.5 });
  bak("eski yönetim uçları aynı çalışır", (await yon("ozet")).st === 200 && (await yon("uyeler")).j.uyeler.length === 3 && Object.keys((await yon("uyeler")).j.uyeler[0]).join() === "eposta,ad,saglayici,olusturma,son,kupon,plus,plusBitis,jeton,sinirsiz,inceleme");

  // === Plus ve jeton fiyatları ===
  {
    const f = async (urun, islem, ek) => yon("fiyat", { urun, islem, ...ek }), bul = async u => (await genel()).fiyatlar.find(x => x.urun === u), gunS = n => new Date(Date.now() + n * GUN + 108e5).toISOString().slice(0, 10), durum = async () => (await api("GET", "/hak/durum", null, B)).j.fiyat;
    const j0 = await bul("jeton_20"); bak("fiyat: başta eski fiyatlar; ödeme ekranı kapalıyken uygulamaya gitmez", j0.fiyat === 49.99 && !j0.bas && j0.esas.hazir === 0 && (await durum()) === undefined, j0);
    await yon("ayar", { odeme: true }); const i0 = await f("jeton_20", "kaydet", { normal: 100, fiyat: 50, bitis: gunS(5) });
    bak("fiyat: hiç uygulanmamış fiyattan indirim yapılamaz", i0.st === 400 && (await durum()).jeton_20.fiyat === 49.99, i0.j);
    const kotu = []; for (const [u, i, e] of [["yok", "kaydet", { normal: 5, fiyat: 5 }], ["constructor", "basla"], ["jeton_20", "kaydet", { normal: "60", fiyat: 60 }], ["jeton_20", "kaydet", { normal: 60, fiyat: 70 }], ["jeton_20", "kaydet", { normal: 60.123, fiyat: 60.123 }], ["jeton_20", "kaydet", { normal: 0, fiyat: 0 }], ["jeton_20", "kaydet", { normal: 49.99, fiyat: 49.99 }], ["jeton_20", "uygula"], ["jeton_20", "sil"]]) kotu.push((await f(u, i, e)).st);
    bak("fiyat: geçersiz değer, ürün ve işlem kabul edilmez", kotu.every(x => x === 400), kotu);
    const k1 = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 59.99 }), d1 = (await durum()).jeton_20, b1 = (await bul("jeton_20")).bekleyen, u1 = await f("jeton_20", "uygula"), d2 = (await durum()).jeton_20;
    bak("fiyat: kaydedilen bekler, mağaza onaylanınca yürürlüğe girer", k1.st === 200 && d1.fiyat === 49.99 && b1.fiyat === 59.99 && u1.st === 200 && d2.fiyat === 59.99 && !d2.eski && !(await bul("jeton_20")).bekleyen, [k1.j, d1, b1, d2]);
    const erken = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99, bitis: gunS(5) }); await f("jeton_20", "basla"); await sql("UPDATE fiyat SET bas = bas - ?", 12 * GUN);
    const yalan = await f("jeton_20", "kaydet", { normal: 100, fiyat: 29.99, bitis: gunS(5) }), tarihsiz = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99 }), uzun = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99, bitis: gunS(40) }), gecmis = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99, bitis: gunS(-1) }), iyi = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99, bitis: gunS(5) });
    await f("jeton_20", "uygula"); const d3 = (await durum()).jeton_20;
    bak("indirim: 10 gün uygulanmadan, uygulanmamış fiyattan, tarihsiz, geçmiş ya da 30 günden uzun olmaz; doğrusu eski fiyat ve tarihle gider", [erken, yalan, tarihsiz, uzun, gecmis].every(x => x.st === 400) && iyi.st === 200 && d3.fiyat === 29.99 && d3.eski === 59.99 && d3.bitis > Date.now(), [erken.j, yalan.j, tarihsiz.j, uzun.j, gecmis.j, iyi.j, d3]);
    await sql("UPDATE fiyat SET bitis = ? WHERE bitis > 0", Date.now() - 1000); const d4 = (await durum()).jeton_20; await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 59.99 }); await f("jeton_20", "uygula"); const yine = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99, bitis: gunS(5) });
    bak("indirim: süresi dolunca eski fiyat gitmez; hemen ardından yeniden indirim yapılamaz (sürekli indirim olmaz)", d4.fiyat === 29.99 && !d4.eski && yine.st === 400 && /29,99/.test(yine.j.hata), [d4, yine.j]);
    // Google tek seferlik üründe tutar bildirmez: yürürlükteki fiyat yazılır; abonelikte Google'ın bildirdiği
    GOOGLE.f1 = { purchaseState: 0, orderId: "GPA.f1" }; GOOGLE.f2 = { subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", latestOrderId: "GPA.f2", lineItems: [{ productId: "plus_aylik", expiryTime: new Date(son).toISOString(), autoRenewingPlan: { recurringPrice: { currencyCode: "TRY", units: "129", nanos: 990000000 } } }] };
    await satis(B, "android", "jeton_20", "f1"); await satis(B, "android", "plus_aylik", "f2"); const sf = await sql("SELECT id, tutar FROM satin WHERE id LIKE 'GPA.f%' ORDER BY id"); bak("satış tutarı yürürlükteki fiyattan", sf[0].tutar === 59.99 && sf[1].tutar === 129.99, sf);
    await f("jeton_40", "basla"); bak("fiyat: satış başlangıcı bir kez kaydedilir; değişiklikler işlem kaydında", (await bul("jeton_40")).bas > 0 && (await f("jeton_40", "basla")).st === 400 && (await yon("ozet")).j.islemler.some(i => i.tur === "fiyat" && /59,99 → 29,99|59,99 TL → 29,99 TL/.test(i.ayrinti)));
    await sql("DELETE FROM satin WHERE id LIKE 'GPA.f%'"); await sql("DELETE FROM satin_ek WHERE id LIKE 'GPA.f%'"); await sql("UPDATE hesap SET jeton = jeton - 20 WHERE kim = ?", B.kim); await yon("ayar", { odeme: false }); V = await genel();
  }

  // === Üye ayrıntısı, destek jetonu, hediye Plus, kod durdurma, mağaza sayacı, işlem kaydı ===
  {
    const no = e => uyeBul(V, e).no, C = await uye("cem", "cem@ornek.com"), durum = async k => (await api("GET", "/hak/durum", null, k)).j; V = await genel();
    const c = no("cem@ornek.com"), ilk = (await durum(C)).jeton;
    bak("üye numarası kimliği açığa vermez ve herkeste farklı", /^[0-9a-f]{20}$/.test(c) && new Set(V.uyeler.map(u => u.no)).size === V.uyeler.length);
    const j1 = await yon("uyejeton", { no: c, adet: 10, neden: "görsel çıkmadı" }), d1 = await durum(C), j2 = await yon("uyejeton", { no: c, adet: -4 }), d2 = await durum(C), j3 = await yon("uyejeton", { no: c, adet: -100 }), d3 = await durum(C);
    bak("destek jetonu: eklenir, geri alınır, sıfırın altına inmez; gerçek fark yazılır", j1.st === 200 && d1.jeton === ilk + 10 && d2.jeton === ilk + 6 && d3.jeton === 0 && j3.j.fark === -(ilk + 6), [j1.j, j2.j, j3.j, d3.jeton]);
    const kotu = []; for (const g of [{ no: c, adet: 0 }, { no: c, adet: 201 }, { no: c, adet: 1.5 }, { no: c, adet: "5" }, { no: "0".repeat(20), adet: 5 }, { adet: 5 }, { no: "u:google:cem", adet: 5 }]) kotu.push((await yon("uyejeton", g)).st);
    bak("destek jetonu: geçersiz sayı ve bilinmeyen üye kabul edilmez", kotu.every(x => x === 400) && (await durum(C)).jeton === 0, kotu);
    const p1 = await yon("uyeplus", { no: c, gun: 30 }), e1 = await durum(C), x1 = (await yon("uye", { no: c })).j, p2 = await yon("uyeplus", { no: c, gun: 30 }), p3 = await yon("uyeplus", { no: c, gun: 0 }), e2 = await durum(C);
    bak("hediye Plus: açılır, üstüne eklenmez, bitirilir", p1.st === 200 && e1.plus === true && Math.abs(e1.plusBitis - Date.now() - 30 * GUN) < 6e4 && x1.plusHediye && p2.st === 400 && p3.st === 200 && e2.plus === false, [p1.j, p2.j, p3.j]);
    const od = await yon("uyeplus", { no: no("ayse@ornek.com"), gun: 0 }), od2 = await yon("uyeplus", { no: no("ayse@ornek.com"), gun: 5 }); bak("hediye Plus: ödenmiş aboneliğe dokunmaz", od.st === 400 && od2.st === 400 && (await durum(A)).plus === true);
    const ay = await yon("uye", { no: no("bora@ornek.com") }); bak("üye ayrıntısı: satın almalar durumuyla, tüketim; kimlik ve işlem numarası yok; bilinmeyen üye 404", ay.st === 200 && ay.j.satin.length === 4 && ay.j.satin.some(s => s.test) && ay.j.satin.some(s => s.iade) && ay.j.gun30 >= 1 && ay.j.tuketim.length === 2 && !/u:google|710001/.test(ay.ham) && (await yon("uye", { no: "f".repeat(20) })).st === 404, ay.j);
    // Kuponlar: durdurulan yeni kayıt almaz; pay yalnızca gerçek gelirden
    await yon("kod", { ad: "Ayşe", jeton: 35, oran: 20 }); await yon("koddurum", { kod: "ayse", kapali: true }); const k0 = await api("POST", "/hak/davet", { kod: "AYSE" }, C); await yon("koddurum", { kod: "AYSE", kapali: false }); const k1 = await api("POST", "/hak/davet", { kod: "AYSE" }, C);
    bak("kupon: durdurulunca kullanılamaz, yeniden açılınca kullanılır", k0.st === 400 && /artık geçerli değil/.test(k0.j.hata) && k1.st === 200, [k0.j, k1.j]);
    { const D1 = await uye("deniz", "deniz@ornek.com"), D2 = await uye("eski", "eski@ornek.com"), once2 = (await durum(D1)).hediye, ur = async (ad, jeton) => (await yon("kod", { ad, jeton, oran: "12,5" })).j;
      const u = [await ur("Ayşe", 40), await ur("  Işıl Çiğdem Öz İnan ", "75"), await ur("ayse", 5)].map(x => x.kod + ":" + x.jeton).join(), kotu = []; for (const [a, j] of [["", 20], ["12", 20], ["A", 20], ["Can", 0], ["Can", 501], ["Can", 2000000], ["Can", "2,5"], ["Can", ""], ["Can"]]) kotu.push((await yon("kod", { ad: a, jeton: j, oran: 20 })).st); for (const o of ["", undefined, "x", -1, 101, "12,55", "1e1"]) kotu.push((await yon("kod", { ad: "Can", jeton: 20, oran: o })).st);
      bak("kupon: kod addan üretilir, aynı adda sayı eklenir; hatalı ad, 1-500 dışı jeton ve yazılmamış ya da hatalı komisyon eklenmez", u === "AYSE2:40,ISILCIGDEMOZINAN:75,AYSE3:5" && kotu.every(s => s === 400) && !(await sql("SELECT kod FROM kod WHERE kod LIKE 'CAN%'")).length, [u, kotu]);
      await sql("INSERT INTO kod (kod, ad, olusturma, tur) VALUES ('ESKIKUPON', 'eski', 1, 'davet')");
      const g = await api("POST", "/hak/davet", { kod: "isilcigdemozinan" }, D1), e = await api("POST", "/hak/davet", { kod: "ESKIKUPON" }, D2), L = (await yon("ozet")).j.kodlar, bul = k => L.find(x => x.kod === k);
      bak("kupon: yazılan jeton üyeye aynen yazılır, listede görünür; sayısız eski kupon 20 verir", once2 === 0 && g.j.hediye === 75 && (await durum(D1)).hediye === 75 && e.j.hediye === 20 && (await durum(D2)).hediye === 20 && k1.j.hediye === 35 && bul("ISILCIGDEMOZINAN").jeton === 75 && bul("ISILCIGDEMOZINAN").kayit === 1 && bul("ESKIKUPON").jeton === 20, [once2, g.j, e.j, k1.j, L]); const y1 = await api("POST", "/hak/davet", { kod: "ISILCIGDEMOZINAN" }, D1), y2 = await api("POST", "/hak/davet", { kod: "AYSE2" }, D1);
      bak("kupon: aynı kupon ya da ikinci influencer kuponu aynı hesaba yeniden yazılmaz", y1.st === 400 && /zaten kullandın/.test(y1.j.hata) && y2.st === 400 && (await durum(D1)).hediye === 75 && (await yon("ozet")).j.kodlar.find(x => x.kod === "ISILCIGDEMOZINAN").kayit === 1, [y1.j, y2.j]);
      for (const k of [D1, D2]) await api("POST", "/uye/sil", {}, k); }
    const hk = (await yon("hediye", { adet: 1, jeton: 5 })).j.kodlar[0]; await yon("koddurum", { kod: hk, kapali: true }); const h0 = await api("POST", "/hak/davet", { kod: hk }, C); await yon("koddurum", { kod: hk, kapali: false }); const h1 = await api("POST", "/hak/davet", { kod: hk }, C);
    bak("hediye kodu: durdurulunca kullanılamaz; kullanılmış kod durdurulamaz; olmayan kod 400", h0.st === 400 && h1.st === 200 && (await yon("koddurum", { kod: hk, kapali: true })).st === 400 && (await yon("koddurum", { kod: "YOKBOYLE", kapali: true })).st === 400);
    APPLE["710010"] = { transactionId: "710010", productId: "plus_aylik", price: 99990, expiresDate: son }; APPLE["2000000123456799"] = { sandbox: 1, transactionId: "2000000123456799", productId: "plus_yillik", price: 699990, expiresDate: son };
    await satis(C, "ios", "plus_yillik", "2000000123456799"); await satis(C, "ios", "plus_aylik", "710010"); const kd = (await yon("ozet")).j.kodlar.find(k => k.kod === "AYSE");
    bak("influencer payı: test satın alması paya girmez", kd.harcama === 99.99 && kd.gelir === 20 && kd.oran === 20, kd);
    { const tt = (await api("POST", "/hak/takip", { a: kd.takip })).j; bak("Kodlar: test ödemesi yönetimde ayrı görünür, influencer sayfasına gitmez", kd.test && kd.test.n >= 1 && !("test" in tt) && tt.harcama === 99.99, [kd.test, tt]); }
    { // Pay süresiz (27 Aralık 2026) ve influencer'ın takip bağlantısı: iki sayı, başka hiçbir şey; kapatılınca açılmaz
      await sql("UPDATE hesap SET kod_at = kod_at - ? WHERE kim = ?", 400 * GUN, C.kim); const L = (await yon("ozet")).j.kodlar, K = k => L.find(x => x.kod === k), uz = K("AYSE");
      bak("influencer payı: süre sınırı yok, kuponu 400 gün önce kullananın bugünkü ödemesi de girer", uz.gelir === 20 && uz.alan === 1, uz);
      const tk = a => api("POST", "/hak/takip", { a }), t1 = await tk(uz.takip), t2 = await tk(K("AYSE2").takip), T = L.map(k => k.takip);
      bak("takip: her kuponda kendiliğinden, tahmin edilemeyen ayrı anahtar; ikinci okumada değişmez; durdurulmuş ya da eski kupon dahil", T.every(x => /^[0-9a-f]{32}$/.test(x)) && new Set(T).size === L.length && (await yon("ozet")).j.kodlar.every(k => k.takip === K(k.kod).takip), T);
      bak("takip: yalnız kupon ve toplamlar döner; başka kuponun sayısı karışmaz", t1.st === 200 && t1.ham === JSON.stringify({ kod: "AYSE", kisi: uz.kayit, alan: 1, harcama: 99.99, gelir: 20, oran: 20, degisti: false }) && t2.ham === '{"kod":"AYSE2","kisi":0,"alan":0,"harcama":0,"gelir":0,"oran":12.5,"degisti":false}', [t1.ham, t2.ham]);
      await sql("UPDATE satin_ek SET iade = 1 WHERE id = '710010'"); const t3 = await tk(uz.takip); await sql("UPDATE satin_ek SET iade = 0 WHERE id = '710010'"); bak("takip: iade edilen satın alma sayılmaz", t3.j.alan === 0 && t3.j.harcama === 0 && t3.j.gelir === 0 && t3.j.kisi === uz.kayit, t3.j);
      { // Komisyon: kuponla gelen herkesin bütün uygulama içi satın almasından; yüzde değişince eski kazanç kalır
        const E2 = await uye("ece", "ece@ornek.com"), al = (kim, id, urun, tutar, ek) => D("satinUygula", kim, Object.assign({ id, asil: id, urun, platform: "ios", tutar, para: "TRY", ortam: "canli", bitis: urun.startsWith("plus") ? Date.now() + 30 * GUN : 0 }, ek || {}));
        await api("POST", "/hak/davet", { kod: "AYSE" }, E2); await al(E2.kim, "e1", "jeton_40", 89.99); const a1 = (await tk(uz.takip)).j; await D("satinUygula", E2.kim, { id: "e1", asil: "e1", urun: "jeton_40", platform: "ios", iade: true, ortam: "canli" }); const a0 = (await tk(uz.takip)).j; await al(C.kim, "c1", "jeton_20", 49.99); const a2 = (await tk(uz.takip)).j;
        bak("komisyon: yalnız jeton alan da sayılır, iadesi düşer; Plus alanın jetonu da sayılır", a1.kisi === uz.kayit + 1 && a1.harcama === 189.98 && a1.alan === 2 && a1.gelir === 38 && a0.harcama === 99.99 && a0.alan === 1 && a2.harcama === 149.98 && a2.gelir === 30 && a2.alan === 1, [a1, a2]);
        { // Eski üye de kupon girer: komisyon girdiği andan sonraki satın almadan; hediye bir kez; ilk kupon kalır
          const E3 = await uye("eskiuye", "eskiuye@ornek.com"), E4 = await uye("baglanti", "baglanti@ornek.com"); for (const e of [E3, E4]) await sql("UPDATE hesap SET olusturma = ? WHERE kim = ?", Date.now() - 200 * GUN, e.kim);
          await al(E3.kim, "e3a", "jeton_60", 119.99); await sql("UPDATE satin SET t = t - 60000 WHERE id = 'e3a'"); const d0 = await durum(E3), r1 = await api("POST", "/hak/davet", { kod: "AYSE" }, E3), b1 = (await tk(uz.takip)).j; await al(E3.kim, "e3b", "jeton_20", 50); const b2 = (await tk(uz.takip)).j, r2 = await api("POST", "/hak/davet", { kod: "AYSE" }, E3), r3 = await api("POST", "/hak/davet", { kod: "AYSE2" }, E3), d3 = await durum(E3);
          bak("kupon: 200 günlük üyede geçerli; yalnız sonraki satın alma sayılır; hediye bir kez, ilk kupon kalır", d0.davet === true && r1.st === 200 && r1.j.hediye === 35 && b1.kisi === a2.kisi + 1 && b1.harcama === a2.harcama && b1.alan === a2.alan && b2.harcama === a2.harcama + 50 && b2.alan === a2.alan + 1 && r2.st === 400 && r3.st === 400 && d3.kod === "AYSE" && d3.hediye === 35 && !d3.davet, [d0, r1.j, b1, b2, r2.j, r3.j, d3]);
          const g4 = await D("kayit", E4.kim, "", "AYSE", false, Date.now() - 200 * GUN); await sql("DELETE FROM hesap WHERE kim = ?", E4.kim); const s4 = await durum(E4), r4 = await api("POST", "/hak/davet", { kod: "AYSE" }, E4); bak("kupon: bağlantıyla gelip giriş yapan eski üyede ve defterde satırı olmayan eski üyede de geçerli", g4.hediye === 35 && !g4.davet && s4.davet === true && r4.j.hediye === 35, [g4, s4, r4.j]);
          // Bağlantıyla gelip üye olmadan satın alan: o ödeme sayılır, bağlantıdan önceki sayılmaz; başka kodun bağlantısı başlangıç olmaz
          const E5 = await uye("sonra", "sonra@ornek.com"), ci = "c:" + E5.c, G5 = { c: E5.c }, alC = async (id, x) => { await al(ci, id, "jeton_20", 50); await sql("UPDATE satin SET t = t + ? WHERE id = ?", x, id); }, c0 = (await tk(uz.takip)).j; await sql("DELETE FROM cihaz WHERE cihaz = ?", ci); await sql("DELETE FROM hesap WHERE kim = ?", E5.kim);
          await alC("e5a", -120000); await api("POST", "/hak/olay", { ad: "davet_tik", kod: "AYSE2" }, G5); await sql("UPDATE davet_iz SET t = t - 600000"); await api("POST", "/hak/olay", { ad: "davet_tik", kod: "AYSE" }, G5); await sql("UPDATE davet_iz SET t = t - 60000 WHERE kod = 'AYSE'"); await api("POST", "/hak/davet", { kod: "AYSE" }, G5); await api("POST", "/hak/olay", { ad: "davet_tik", kod: "YOKBOYLE" }, G5); const z5 = await sql("SELECT kod FROM davet_iz WHERE cihaz = ? ORDER BY kod", ci);
          await alC("e5b", -30000); await D("kayit", E5.kim, ci, "AYSE", true, Date.now()); const c1 = (await tk(uz.takip)).j, z6 = await sql("SELECT * FROM davet_iz WHERE cihaz = ?", ci);
          bak("komisyon: bağlantıyla gelip üye olmadan yapılan ilk ödeme sayılır, bağlantıdan önceki sayılmaz; iz üye olunca silinir", z5.map(x => x.kod).join() === "AYSE,AYSE2" && c1.kisi === c0.kisi + 1 && c1.alan === c0.alan + 1 && Math.abs(c1.harcama - c0.harcama - 50) < .01 && !z6.length, [z5, c0, c1, z6]);
          await sql("UPDATE hesap SET kod_bas = NULL WHERE kim = ?", E5.kim); const c2x = (await tk(uz.takip)).j; bak("komisyon: bu düzenden önce bağlanmış üyede sayılan hiçbir ödeme düşmez", Math.abs(c2x.harcama - c0.harcama - 100) < .01, c2x);
          for (const i of ["e5a", "e5b"]) { await sql("DELETE FROM satin WHERE id = ?", i); await sql("DELETE FROM satin_ek WHERE id = ?", i); } await sql("UPDATE hesap SET kod = NULL, kod_at = NULL WHERE kim = ?", E5.kim); await api("POST", "/uye/sil", {}, E5);
          for (const i of ["e3a", "e3b"]) { await sql("DELETE FROM satin WHERE id = ?", i); await sql("DELETE FROM satin_ek WHERE id = ?", i); } for (const e of [E3, E4]) await sql("UPDATE hesap SET kod = NULL, kod_at = NULL WHERE kim = ?", e.kim); await api("POST", "/uye/sil", {}, E3); await api("POST", "/uye/sil", {}, E4); }
        const h1 = []; for (const o of ["", "x", 101, -5, null]) h1.push((await yon("kodoran", { kod: "AYSE", oran: o })).st); h1.push((await yon("kodoran", { kod: "YOKBOYLE", oran: 10 })).st);
        await yon("kodoran", { kod: "ayse", oran: "50" }); const a3 = (await tk(uz.takip)).j; await new Promise(x => setTimeout(x, 5)); await al(C.kim, "c2", "jeton_60", 100); const a4 = (await tk(uz.takip)).j, y4 = (await yon("ozet")).j.kodlar.find(k => k.kod === "AYSE");
        bak("komisyon: yeni yüzde yalnız sonraki harcamaya uygulanır; hatalı yüzde yazılmaz; yönetim ve influencer aynı sayıyı görür", h1.every(x => x === 400) && a3.gelir === 30 && a3.oran === 50 && a3.degisti && a4.harcama === 249.98 && a4.gelir === 80 && ["harcama", "gelir", "oran", "alan"].every(k => y4[k] === a4[k]) && y4.kayit === a4.kisi, [h1, a3, a4, y4]);
        const o0 = (await yon("ozet")).j.kodlar.find(k => k.kod === "ESKIKUPON").oran; await yon("kodoran", { kod: "ESKIKUPON", oran: 10 }); const o1 = await sql("SELECT t, oran FROM kod_oran WHERE kod = 'ESKIKUPON' ORDER BY t"); bak("komisyon: eski kupon %20; değişince o güne kadarki harcaması %20 ile kalır", o0 === 20 && o1.length === 2 && o1[0].t === 0 && o1[0].oran === 20 && o1[1].oran === 10, o1);
        GOOGLE.tokj = { purchaseState: 0, acknowledgementState: 1, orderId: "GPA.J" }; await api("POST", "/hak/satin", { platform: "android", urun: "jeton_20", belirtec: "tokj" }, C); const g1 = (await tk(uz.takip)).j; GOOGLE.voidedpurchases = { voidedPurchases: [{ orderId: "GPA.J", purchaseToken: "tokj" }] };
        await fetch(URL_ + "/hak/bildirim/google", { method: "POST", body: JSON.stringify({ message: { data: Buffer.from(JSON.stringify({ voidedPurchaseNotification: { purchaseToken: "tokj", orderId: "GPA.J", productType: 2 } })).toString("base64") } }) }); const g2 = (await tk(uz.takip)).j;
        bak("komisyon: Google'ın iade bildirimiyle harcama kendiliğinden düşer", g1.harcama > a4.harcama && g2.harcama === a4.harcama && g2.gelir === a4.gelir, [a4, g1, g2]);
        for (const i of ["e1", "c1", "c2", "GPA.J"]) { await sql("DELETE FROM satin WHERE id = ?", i); await sql("DELETE FROM satin_ek WHERE id = ?", i); } await api("POST", "/uye/sil", {}, E2); }
      const kotu = []; for (const a of ["", "AYSE", "f".repeat(32), uz.takip.toUpperCase() + "x", null, { a: 1 }, "%"]) kotu.push(await tk(a));
      await yon("kodtakip", { kod: "ayse", kapali: true }); const kp = await tk(uz.takip), kp2 = await tk(""), ks = (await yon("ozet")).j.kodlar.find(k => k.kod === "AYSE").takip; await yon("kodtakip", { kod: "AYSE", kapali: false }); const yeni = (await yon("ozet")).j.kodlar.find(k => k.kod === "AYSE").takip, y1 = await tk(yeni), y0 = await tk(uz.takip);
      bak("takip: yanlış ve kapatılmış bağlantı aynı cevabı alır; yeniden açılınca yeni anahtar, eskisi ölü", [...kotu, kp, kp2, y0].every(x => x.st === 404 && x.ham === kotu[0].ham) && ks === "" && yeni !== uz.takip && y1.st === 200, [kotu.map(x => x.ham), kp.ham, ks, y1.ham]);
      bak("takip: hediye kodunda ve olmayan kuponda bağlantı yok; anahtar işlem kaydına yazılmaz", (await yon("kodtakip", { kod: "YOKBOYLE" })).st === 400 && !(await sql("SELECT kod FROM kod WHERE tur = 'hediye' AND takip IS NOT NULL")).length && !(await sql("SELECT * FROM islem")).some(i => [...T, yeni].some(x => String(i.ayrinti).includes(x))));
      let JT = null; try { JT = require("jsdom"); } catch (e) {}
      if (JT) { const say = async (hash, cevap) => { const gon = [], w = new JT.JSDOM(oku("takip.html"), { url: "https://dipbu.app/takip#" + hash, runScripts: "dangerously", beforeParse(w) { w.fetch = async (u, o) => { gon.push([u, JSON.parse(o.body)]); return cevap; }; } }).window; await new Promise(x => setTimeout(x, 60)); const r = [w.document.querySelector("main").textContent.replace(/\s+/g, " "), w.document.getElementById("sayilar").hidden, gon]; w.close(); return r; };
        const s1 = await say(yeni, { ok: true, json: async () => ({ kod: "AYSE", kisi: 1234, alan: 5, harcama: 2500.5, gelir: 500.1, oran: 20, degisti: false }) }), s2 = await say("yanlis", { ok: false, json: async () => ({ hata: "Bu bağlantı geçerli değil." }) });
        bak("takip sayfası: anahtar adrese değil gövdeye yazılır, toplamlar görünür; geçersiz bağlantıda sayı yok", s1[2].length === 1 && !s1[2][0][0].includes(yeni) && s1[2][0][1].a === yeni && /AYSE/.test(s1[0]) && /Toplam kişi1\.234satın alan: 5 Toplam harcanan2\.500,50 TL Gelirin500,10 TLkomisyon %20/.test(s1[0]) && !s1[1] && s2[1] && /geçerli değil/.test(s2[0]), [s1, s2]); }
    }
    // Mağaza sayacı
    for (const m of ["koton", "koton", "gap", "<b>", "KOTON", undefined]) await api("POST", "/hak/olay", { ad: "magaza_git", magaza: m }, C); await api("POST", "/hak/olay", { ad: "odeme_ekrani", magaza: "gap" }, C); let O = (await yon("ozet")).j;
    bak("mağaza sayacı: gün ve mağaza toplamı, kimliksiz; geçersiz ad yazılmaz, tıklama yine sayılır", JSON.stringify(O.magaza.bugun) === '[{"magaza":"koton","n":2},{"magaza":"gap","n":1}]' && O.bugun.magaza_git === 6 && Object.keys((await sql("SELECT * FROM magaza_tik"))[0]).join() === "gun,magaza,n", O.magaza);
    // Yapay zekâ sonucu bildirimi: herkes (girişsiz de) gönderir, kimlik yazılmaz, günde kişi başına en çok 20 kayıt, 180 gün sonra silinir
    { const kotu = await api("POST", "/hak/bildir", { yer: "x", neden: "uygunsuz" }, C), b1 = await api("POST", "/hak/bildir", { yer: "mankende", neden: "uygunsuz", urunler: ["Koton · Gömlek", { a: 1 }, "x".repeat(500)], resim: "data:image/png;base64,AA", metin: "gizli" }, { c: "misafir-cihaz-000000001" });
      const ham = await sql("SELECT * FROM yz_bildir"), G1 = (await yon("genel")).j.bildir; for (let i = 0; i < 24; i++) await api("POST", "/hak/bildir", { yer: "ai", neden: "diger" }, C); const n = (await sql("SELECT COUNT(*) n FROM yz_bildir"))[0].n;
      bak("bildir: yalnız yer, neden ve ürün adı yazılır; kimlik, görsel, istek yazılmaz; günlük sınır; yönetimde görünür", kotu.st === 400 && b1.st === 200 && ham.length === 1 && Object.keys(ham[0]).join() === "t,yer,neden,urunler" && JSON.parse(ham[0].urunler).length === 2 && JSON.parse(ham[0].urunler)[1].length === 120 && !/gizli|base64/.test(JSON.stringify(ham)) && G1.hafta === 1 && G1.l[0].urunler[0] === "Koton · Gömlek" && n === 21, [kotu, b1, ham, G1, n]);
      await sql("UPDATE yz_bildir SET t = ? WHERE yer = 'ai'", Date.now() - 181 * GUN); await sql("UPDATE kullanim SET donem = 'g:2026-01-01' WHERE tur = 'bildir'"); await sql("DELETE FROM ayar WHERE ad = 'temizlik'"); await D("temizleT");
      bak("bildir: 180 günü geçen kayıt ve eski günün sayacı kendiliğinden silinir", (await sql("SELECT COUNT(*) n FROM yz_bildir"))[0].n === 1 && (await sql("SELECT COUNT(*) n FROM kullanim WHERE tur = 'bildir'"))[0].n === 0); }
    // Haftalık geri dönüş
    await sql("INSERT INTO hesap (kim, olusturma, uye) VALUES ('u:t:k1', ?, 1), ('u:t:k2', ?, 1)", Date.now() - 28 * GUN, Date.now() - 28 * GUN); await sql("INSERT INTO aktif (kim, gun) VALUES ('u:t:k1', ?)", gunAd(Date.now() - 19 * GUN)); O = (await yon("ozet")).j; const kh = O.kohort.find(k => k.uye === 2);
    bak("geri dönüş: 9 gün sonra gelen 1. haftada sayılır; süresi dolmayan hafta boş; önceki 30 gün ve 30 günlük döküm var", kh && kh.donen[0] === 1 && kh.donen[1] === 0 && kh.donen[3] === null && O.gecenAy && O.gunler.length === 30, O.kohort); await sql("DELETE FROM hesap WHERE kim LIKE 'u:t:%'"); await sql("DELETE FROM aktif WHERE kim LIKE 'u:t:%'");
    await yon("ayar", { odeme: true }); await yon("ayar", { odeme: false }); O = (await yon("ozet")).j; const isl = O.islemler.map(i => i.tur + ":" + i.ayrinti);
    bak("işlem kaydı: yapılan her değişiklik yazılır, e-posta yazılmaz", O.odeme === false && ["odeme:Açıldı", "jeton:+10 jeton · görsel çıkmadı", "plus:30 gün Plus", "kod:AYSE durduruldu", "hesap:Kur 0 → 40,5, Apple payı 30 → 15"].every(x => isl.includes(x)) && !/@|u:google/.test(JSON.stringify(await sql("SELECT * FROM islem"))), isl);
    bak("yeni görsel sayısı, ücretsiz çıktı (atılan denemeler dahil, ücretliler hariç) ve acil durum freni", V.kapasite && V.kapasite.sinir === 150 && V.kapasite.n === 4 && [6, 7].includes(V.kapasite.ucretsiz) && V.kapasite.kotaDolu === false, V.kapasite);
    await api("POST", "/uye/sil", {}, C); bak("hesap silinince numarası bulunamaz", (await yon("uye", { no: c })).st === 404); V = await genel();
  }

  // === Acil durum freni: yalnızca ücretsiz haftalık hakkı durdurur ===
  { const F = await uye("fren", "fren@ornek.com"), P = await uye("arti", "arti@ornek.com"), J = await uye("jetonlu", "jetonlu@ornek.com"), S = await uye("deneme", "deneme@ornek.com"), kalan = async k => (await api("GET", "/hak/durum", null, k)).j;
    await sql("UPDATE hesap SET plus_bitis = ? WHERE kim = ?", Date.now() + 20 * GUN, P.kim); await sql("UPDATE hesap SET jeton = 5 WHERE kim = ?", J.kim); await sql("UPDATE hesap SET sinirsiz = 1 WHERE kim = ?", S.kim);
    const ilk = await manken(F); for (let i = 0; i < 3; i++) await manken(J);   // J'nin ücretsiz hakkı bitti, sırada jeton
    await sayacIs("say", { ucretsiz: 150 }); const s0 = await sayacIs("kac");
    const f = await manken(F), kf = await kalan(F); bak("fren dolunca: ücretsiz üretim durur, hakkı geri verilir", ilk.st === 200 && f.st === 429 && /bugünlük doldu/.test(f.j.hata) && kf.manken.kalan === 2, [f.j, kf]);
    const l = []; for (const k of [P, J, S]) l.push((await manken(k)).st); const s1 = await sayacIs("kac");
    bak("fren dolu olsa da: Plus, jeton ve deneme hesabı üretir; ücretsiz sayacını artırmaz", l.join() === "200,200,200" && (await kalan(J)).jeton === 4 && s1.ucretsiz === s0.ucretsiz && s1.n === s0.n + 3, [l, s0, s1]);
    await sayacIs("say", { ucretsiz: -150 }); const b0 = await sayacIs("kac"); await manken(F, "Hatauc"); const b1 = await sayacIs("kac");
    bak("görsel çıkmayan ücretsiz deneme de frene yazılır (hakkı geri verilse bile)", b1.ucretsiz === b0.ucretsiz + 3 && b1.n === b0.n && (await kalan(F)).manken.kalan === 2, [b0, b1]);
    for (const k of [F, P, J, S]) await api("POST", "/uye/sil", {}, k); V = await genel(); }

  // === Saklama ve silme ===
  const tb = V.donem.tumu; await api("POST", "/uye/sil", {}, A); V = await genel();
  bak("hesap silinince: üye listeden çıkar, tüketimi kişiden ayrılır, toplam değişmez", V.uye === 2 && !uyeBul(V, "ayse@ornek.com") && !(await sql("SELECT 1 x FROM tuketim WHERE kim = ?", A.kim)).length && V.donem.tumu.mankende === tb.mankende && V.donem.tumu.jeton === tb.jeton && yakin(V.donem.tumu.usd, tb.usd) && V.donem.tumu.brut === tb.brut, [V.donem.tumu, tb]);
  await sql("INSERT INTO tuketim (gun, kim, tur, adet, gorsel, jeton, usd) VALUES (?, ?, 'mankende', 4, 4, 4, 0.01)", gunAd(Date.now() - 500 * GUN), B.kim); (await sql("DELETE FROM ayar WHERE ad = 'temizlik'"), await D("temizleT")); V = await genel();
  bak("saklama: 400 günden eski tüketim kişiden ayrılır, toplamda kalır", !(await sql("SELECT 1 x FROM tuketim WHERE kim <> '' AND gun < ?", gunAd(Date.now() - 400 * GUN))).length && uyeBul(V, "bora@ornek.com").mankende === 0 && V.donem.tumu.mankende === tb.mankende + 4);

  // === Sayfa ===
  { const y = oku("yonetim.html"), b = oku("yonetim-bildirim.html"), o = oku("yonetim-ozet.html"), sekme = s => [...s.matchAll(/yonetim(?:-bildirim)?\.html(?:#[a-z]+)?"[^>]*>([^<]+)</g)].map(m => m[1]).join();
    bak("sayfa: hepsi arama motoruna kapalı; kimsenin görselini göstermez (yalnızca logo ve günün kombinleri); eski adres yeni sayfaya gider", [y, b, o].every(s => /noindex,nofollow/.test(s)) && (y.match(/<img/g) || []).length === 3 && /url=yonetim\.html#gelir/.test(o));
    bak("sayfa: iki yönetim sayfası aynı stil ve aynı sekmelerle", [y, b].every(s => s.includes('href="assets/yonetim.css?v=')) && sekme(b) === [...y.match(/SEKMELER = \[(.+)\];/)[1].matchAll(/\["[a-z]+", "([^"]+)"\]/g)].map(m => m[1]).join(), sekme(b)); }
  { const U = [{ r: "ust", ad: "siyah kazak", rk: "siyah", f: 500 }, { r: "alt", ad: "jean", rk: "mavi", f: 700 }, { r: "ayak", ad: "bot", rk: "siyah", f: 900 }], kur = ek => api("POST", "/asistan/kur", Object.assign({ metin: "günlük kombin", cinsiyet: "kadin", mevsim: "kis", urunler: U }, ek), B), once = uyeBul(await genel(), "bora@ornek.com").usd;
    const k1 = await kur({}), k2 = await kur({ metin: "UYDURMA" }), bozuk = [await kur({ metin: "" }), await kur({ urunler: [] }), await kur({ cinsiyet: "x" }), await kur({ urunler: Array(121).fill(U[0]) }), await kur({ urunler: [U[0], { r: "ust", ad: "fiyatsız" }] })]; await new Promise(x => setTimeout(x, 200)); const sonra = uyeBul(await genel(), "bora@ornek.com").usd;
    bak("karma kombin: yalnızca listedeki numaralar döner (yinelemesiz); uydurma numara 502; eksik istek modele gitmeden 400", k1.st === 200 && JSON.stringify(k1.j) === '{"urunler":[1,3]}' && k2.st === 502 && bozuk.every(x => x.st === 400), [k1, k2.st, bozuk.map(x => x.st)]);
    bak("karma kombin: maliyet üyenin kaydına modelin bildirdiği kullanımdan yazılır (0,35 + 0,075 $)", yakin(sonra - once, 0.85), [once, sonra]); }
  { const anla = g => api("POST", "/asistan/anla", g, B), once = uyeBul(await genel(), "bora@ornek.com").usd, a1 = await anla({ metin: "çanta çok büyük olmasın", kombin: { kisi: "kadin", parcalar: [{ yer: "çanta", ad: "omuz çantası" }] } }), a2 = await anla({ metin: "UYDURMA" }), a3 = await anla({ metin: " " }); await new Promise(x => setTimeout(x, 200)); const sonra = uyeBul(await genel(), "bora@ornek.com").usd, p = a1.j.parcalar && a1.j.parcalar[0];
    bak("mesaj okuma: yalnızca bilinen alanlar ve değerler döner; bozuk cevap 502; boş mesaj modele gitmeden 400", a1.st === 200 && a1.j.is === "degistir" && a1.j.kisi === "belirsiz" && a1.j.renk === "kahve" && a1.j.ucuz === false && a1.j.butce === 0 && !("yabanci" in a1.j) && p.parca === "b çanta /b" && p.islem === "degistir" && p.renk === "" && p.ton === "acik" && p.istenmeyen[0] === "büyük" && a2.st === 502 && a3.st === 400, [a1, a2.st, a3.st]);
    bak("mesaj okuma: maliyet modelin bildirdiği kullanımdan yazılır (0,30 + 0,12 $)", yakin(sonra - once, 0.84), [once, sonra]); }
  { const s = await api("POST", "/asistan", { metin: "YEDEKDENE siyah bot" }, B), W = (await genel()).izleme; bak("yedek: yazı modeli kapanınca Dipbu AI yedek modelle cevap verir, kapanma kaydedilir", s.st === 200 && s.j.cevap === "ok" && W.kapali.length === 1 && /mistral/.test(W.kapali[0]), [s, W.kapali]); }
  let J; try { J = require("jsdom"); } catch (e) { console.log("  atlandı  sayfa testi (jsdom yok)"); }
  if (J) {
    const O = (await yon("ozet")).j, UY = (await yon("uye", { no: V.uyeler[0].no })).j; O.kodlar[0].ad = "<b id=kotu>x</b>"; V = await genel(); V.izleme.bozuk = [{ s: "koton", ne: "azaldi", t: new Date().toISOString(), n: 9000, once: 22000 }]; V.izleme.duyuru = [{ model: "@cf/black-forest-labs/flux-2-klein-4b", tarih: "2027-02-01", bag: "" }]; V.izleme.tur = { n: 7, l: [["ms", "Kadın > <i id=kotu2>Üst</i>", 6, "Zıbın", "mont"]] }; O.magaza.hafta = [{ magaza: "koton", n: 3 }];
    V.uyeler[0].ad = "=HYPERLINK(1)"; V.uyeler[0].eposta = "<b id=kotu>x</b>@ornek.com";
    const istek = [], d = new J.JSDOM(oku("yonetim.html"), { url: "https://dipbu.app/yonetim.html", runScripts: "dangerously", beforeParse(w) { w.scrollTo = () => {}; w.confirm = () => true;
      w.fetch = async (u, o) => { if (!o) throw new Error("ağ yok"); istek.push([u, o]); const ok = o.headers["x-dipbu-yonetim"] === PAROLA; if (ok && /kombinvideo\/erkek\.mp4$/.test(u)) return { ok, status: 200, blob: async () => new w.Blob(["v"]) }; if (ok && /kombinvideo$/.test(u)) { const dur = !!o.body && JSON.parse(o.body).dur; return { ok, status: 200, json: async () => ({ gun: "2026-12-27", acik: true, l: [{ yuva: "erkek", saat: "18:30", kalan: 60, video: 5, t: 1, dur, hazir: true }, { yuva: "kadin", saat: "20:30", kalan: 180, video: 0, t: 0, dur: false, hazir: false }] }) }; } if (ok && /magazalar$/.test(u)) return { ok, status: 200, json: async () => ({ suren: null, son: null, denemeler: [{ slug: "yeni-moda", store: "yenimoda", ad: "Yeni Moda", at: new Date().toISOString(), uygun: true, urun: 40, sonuc: [["Fiyat", "uyari", "elle bak <i id=kotu3>x</i>"]], ornek: [["Tişört", 700, "https://www.yenimoda.com.tr/urun-1"], ["Kötü", 1, "javascript:alert(1)"]] }, { slug: "b", store: "b", ad: "B", at: new Date().toISOString(), uygun: false, sonuc: [["Beden", "sorun", "yok"]], ornek: [] }] }) }; return { ok, status: ok ? 200 : 403, json: async () => !ok ? { hata: "Yönetim parolası yanlış." } : /ozet$/.test(u) ? O : /genel$/.test(u) ? V : /uye$/.test(u) ? UY : /uyegeri$/.test(u) ? { onay: "o1", ne: "hak", gun: "2026-12-20", simdi: { jeton: 12, hediye: 0, plus: 0 }, olacak: { jeton: 40, hediye: 5, plus: 0 }, alim: 1, iade: 0 } : { ok: true } }; };
      w.URL.createObjectURL = b => { w.__csv = b; return "blob:x"; }; w.URL.revokeObjectURL = () => {}; w.HTMLAnchorElement.prototype.click = () => {}; } }).window;
    const $ = i => d.document.getElementById(i), bekle = () => new Promise(x => setTimeout(x, 40)), git = async s => { d.location.hash = s; await bekle(); }, yaz = $ => $("ozet").textContent, son = r => istek.filter(([u]) => r.test(u)).map(([, o]) => o.body && JSON.parse(o.body)).pop(), sec = (i, v) => { $(i).value = v; $(i).dispatchEvent(new d.Event("change", { bubbles: true })); }, satir = () => [...d.document.querySelectorAll("#uyeTablo tbody tr")];
    $("parola").value = "yanlis"; $("gir").click(); await bekle(); bak("sayfa: yanlış parolada veri yok, hata görünür, tek deneme harcanır", $("ozet").hidden && /yanlış/.test($("hata").textContent) && istek.length === 1);
    $("parola").value = PAROLA; $("gir").click(); await bekle(); bak("sayfa: doğru parolada özet; dış bilgi gelmese de açılır", !$("ozet").hidden && /Net fark/.test(yaz($)) && /koton/i.test(yaz($)) && d.document.querySelectorAll("[data-gun]").length === 30);
    d.document.querySelector('[data-donem="bugun"]').click(); bak("sayfa: dönem seçimi", d.document.querySelector('[data-donem="bugun"]').classList.contains("on") && /dün /.test(yaz($)));
    const bos = []; for (const s of ["uyeler", "gelir", "fiyatlar", "kodlar", "kombin", "urunler", "test", "ayarlar", "ozet"]) { await git(s); if (!d.document.querySelector("h1") || /undefined|NaN|null|\[object/.test(yaz($)) || $("kotu")) bos.push(s); } bak("sayfa: bütün sekmeler açılır; boş ya da bozuk değer yok; ad, e-posta ve kod notu HTML olarak çalışmaz", !bos.length, bos);
    await git("uyeler"); const hepsi = satir().length; sec("usira", "usd"); bak("üyeler: maliyete göre sıralama", hepsi === V.uyeler.length && satir()[0].dataset.uye === [...V.uyeler].sort((a, b) => b.usd - a.usd)[0].no);
    $("uara").value = "TEST@"; $("uara").dispatchEvent(new d.Event("input", { bubbles: true })); const ns = satir().length; $("uara").value = ""; $("uara").dispatchEvent(new d.Event("input", { bubbles: true })); sec("usuz", "plus"); const np = satir().length; sec("usuz", "hepsi"); bak("üyeler: arama ve süzme", ns === 1 && np === V.plus && satir().length === hepsi, [ns, np]);
    $("ucsv").click(); const csv = await new Promise(x => { const f = new d.FileReader(); f.onload = () => x(f.result); f.readAsText(d.__csv); }); bak("CSV: başlık ve bütün satırlar; formülle başlayan ad etkisiz", csv.replace(/^\ufeff/, "").startsWith("eposta;ad;giris") && csv.split("\r\n").length === hepsi + 1 && csv.includes("'=HYPERLINK"), csv);
    satir()[0].click(); await bekle(); $("uj").value = "7"; $("ujver").click(); await bekle(); const g7 = son(/uyejeton$/); bak("üye penceresi: jeton doğru üyeye, sayı olarak gider; pencere açık kalır", g7 && g7.adet === 7 && g7.no === son(/\/uye$/).no && $("uye").hasAttribute("open"), g7); 
    $("gne").value = "hak"; $("gbak").click(); await bekle(); const ilkG = son(/uyegeri$/), yaziG = $("gsonuc").textContent, dugme = !!$("gonay"); $("gonay").click(); await bekle(); const ikiG = son(/uyegeri$/);
    bak("üye penceresi: geri yükleme önce gösterir, onaylanınca yalnız onayı yollar", ilkG.ne === "hak" && ilkG.no === g7.no && /^\d{4}-\d\d-\d\d$/.test(ilkG.gun) && dugme && /12 jeton, Plus yok/.test(yaziG) && /45 jeton/.test(yaziG) && /1 satın alma korunur/.test(yaziG) && ikiG.onay === "o1" && Object.keys(ikiG).length === 1, [ilkG, yaziG, ikiG]); $("uyeKapat").click();
    await git("kodlar"); { let pano = ""; Object.defineProperty(d.navigator, "clipboard", { configurable: true, value: { writeText: async s => { pano = s; } } }); const kd = d.document.querySelector("[data-kopya]"); kd.click(); await bekle();
      const kop = kd.textContent; $("kad").value = "Mert"; $("kjeton").value = "30"; $("koran").value = "15"; $("kekle").click(); await bekle(); const g = son(/\/kod$/); bak("kodlar: bağlantı kopyalanır; ad ve jeton sunucuya gider", /^https:\/\/dipbu\.app\/k\/[A-Z0-9]+$/.test(pano) && kop === "Kopyalandı" && g.ad === "Mert" && String(g.jeton) === "30" && g.oran === "15" && !("kod" in g), [pano, kop, g]); }
    { const tb = d.document.querySelector("[data-takip]"), kp = tb.previousElementSibling; tb.click(); await bekle(); bak("kodlar: takip bağlantısı kopyalanır ve kapatılır; pay süresiz yazar", /^https:\/\/dipbu\.app\/takip#[0-9a-f]{32}$/.test(kp.dataset.kopya) && son(/kodtakip$/).kod === "AYSE3" && son(/kodtakip$/).kapali === true && /sonraki bütün satın almalarından/.test(yaz($)) && !/ilk 6 ay/.test(yaz($)), [kp.outerHTML, son(/kodtakip$/)]); }
    { const b = d.document.querySelector("[data-oran]"); $("oran_" + b.dataset.oran).value = "17,5"; b.click(); await bekle(); const g = son(/kodoran$/); bak("kodlar: komisyon kart üstünden değişir", g.kod === b.dataset.oran && g.oran === "17,5", g);
      d.document.querySelector('[data-kodsec="hediye"]').click(); await bekle(); bak("kodlar: hediye kodları ayrı görünümde; influencer kuponu orada yok", !!$("hekle") && !$("kekle") && !d.document.querySelector(".infl") && !/undefined|NaN/.test(yaz($)) && !$("kotu"), yaz($).slice(0, 200)); d.document.querySelector('[data-kodsec="infl"]').click(); await bekle(); }
    const ilkK = d.document.querySelector("[data-kod]"); ilkK.click(); await bekle(); bak("kodlar: durdur düğmesi; en yeni kupon üstte", ilkK.dataset.kod === "AYSE3" && son(/koddurum$/).kod === "AYSE3" && son(/koddurum$/).kapali === true, son(/koddurum$/));
    await git("ozet"); await git("kombin"); d.document.head.querySelector('script[src*="gunun-kombini"]').onerror(); await bekle(); { const izle = d.document.querySelector("[data-kvizle]"); izle.click(); await bekle(); const vid = d.document.querySelector("#kvideo video"), b = d.document.querySelector('[data-kvdur="erkek"]'); b.click(); await bekle(); const g = son(/kombinvideo$/);
      bak("kombin videosu: parolayla okunup sayfada oynar, bugün için durdurulur; hazırlanmayanın saati yazar", vid && vid.getAttribute("src") === "blob:x" && g.yuva === "erkek" && g.dur === true && /Bugün paylaşılmayacak/.test(yaz($)) && /20:30'dan yaklaşık/.test(yaz($)), [yaz($).slice(0, 400), g]); }
    await git("fiyatlar"); d.document.querySelector('[data-fac="jeton_60"]').click(); $("fn").value = "150"; $("fn").dispatchEvent(new d.Event("input", { bubbles: true })); const o1 = $("fs").value; $("fs").value = "129,99"; $("fs").dispatchEvent(new d.Event("input", { bubbles: true })); const o2 = $("fy").value; d.document.querySelector('[data-fis="kaydet"]').click(); await bekle();
    bak("fiyatlar: alanlar birbirini hesaplar, virgüllü sayı doğru gider", o1 === "150" && o2 === "13,34" && son(/fiyat$/).fiyat === 129.99 && son(/fiyat$/).normal === 150 && son(/fiyat$/).urun === "jeton_60", [o1, o2, son(/fiyat$/)]);
    await git("ozet"); bak("özet: bozulan mağaza, kapanan ve kapanacak model Dikkat listesinde", /ürün sayısı birden düştü22\.000 yerine 9\.000/.test(yaz($)) && /modeli kapandıDipbu AI yedek modelle çalışıyor/.test(yaz($)) && /modeli kapanacakflux-2-klein-4b, /.test(yaz($)), yaz($).slice(0, 500));
    await git("urunler"); bak("ürünler: türü tanınmayanlar listesi, öneri yalnız varsa, mağaza verisi etkisiz yazılır", /Türü tanınmayan ürünler/.test(yaz($)) && /Son okumada 7 ürünün/.test(yaz($)) && !$("kotu2"));
    V.ayar.kurElle = true; await git("ayarlar"); $("kuroto").click(); await bekle(); bak("ayarlar: resmî kura dön düğmesi", son(/genelayar$/).kurOto === true);
    await git("urunler"); await bekle(); bak("mağaza ekle: denemenin sonucu, örnek ürünler ve ekleme düğmesi; geçmeyen denemede düğme yok; mağaza verisi etkisiz", /Yeni Moda/.test(yaz($)) && d.document.querySelectorAll('[data-mis="ekle"]').length === 1 && /Bu hâliyle eklenemez/.test(yaz($)) && !$("kotu3") && !d.document.querySelector('a[href^="javascript"]'), yaz($).slice(-900));
    $("madres").value = "https://feed.reklamaction.com/1/a/yeni.xml"; $("mad").value = "Yeni"; $("mdene").click(); await bekle(); const md = son(/magaza$/); bak("mağaza ekle: dene düğmesi adres ve adı gönderir, sürdüğü yazar", md.is === "dene" && md.ad === "Yeni" && /yeni\.xml$/.test(md.adres) && /Deneme sürüyor/.test(yaz($)), md);
    await git("ayarlar"); $("a_kur").value = "41,25"; $("kaydet").click(); await bekle(); bak("ayarlar: kur virgülle yazılınca sayı olarak gider", son(/genelayar$/).kur === 41.25); d.close();
  }

  // === Aynı Apple/Google hesabıyla başka Dipbu hesabı: abonelik tek hesapta açık olur, üye takılmaz ===
  {
    const P = await uye("ilkhesap", "eski@ornek.com"), Y = await uye("yeni", "yeni@ornek.com"), Z = await uye("ucuncu", "ucuncu@ornek.com"), AY = Date.now() + 30 * GUN;
    const drm = async k => (await api("GET", "/hak/durum", null, k)).j, geri = (k, platform, urun, x, sor) => api("POST", "/hak/geriyukle", { sor, islemler: [platform === "ios" ? { platform, urun, islem: x } : { platform, urun, belirtec: x }] }, k);
    const bildir = id => api("POST", "/hak/bildirim/apple", { signedPayload: "a." + b64({ data: { signedTransactionInfo: "a." + b64({ transactionId: id }) + ".b" } }) + ".b" });
    const ap = (id, asil, urun, bitis, neden) => { APPLE[id] = { transactionId: id, originalTransactionId: asil, productId: urun, price: 99990, expiresDate: bitis, transactionReason: neden }; };
    ap("9001", "9001", "plus_aylik", AY, "PURCHASE"); await satis(P, "ios", "plus_aylik", "9001"); const d0 = await drm(P);
    bak("abonelik: paket ve mağazası durumda yazar", d0.plus && d0.plusUrun === "plus_aylik" && d0.plusYer === "ios", d0);
    await sql("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, 'manken', ?, 40)", P.kim, "p:" + d0.manken.yenilenme);
    const y1 = await satis(Y, "ios", "plus_aylik", "9001"), y2 = await geri(Y, "ios", "plus_aylik", "9001", true), y3 = await geri({ c: "girissiz-cihaz-000000001" }, "ios", "plus_aylik", "9001");
    bak("abonelik başka hesapta: kendiliğinden taşınmaz, nedeni ve yolu yazar, e-posta gizli", y1.st === 400 && y2.st === 400 && y2.j.baska === true && y2.j.hesap === "e•••@ornek.com" && /Satın alımları geri yükle/.test(y1.j.hata) && y3.st === 400 && /Giriş yap/.test(y3.j.hata) && !y3.j.baska && (await drm(P)).plus && !(await drm(Y)).plus, [y1.j, y2.j, y3.j]);
    ap("9002", "9001", "plus_aylik", AY + 5 * GUN, "RENEWAL"); const y4 = await satis(Y, "ios", "plus_aylik", "9002");
    bak("abonelik: yenileme başka hesaptan bildirilse de bağlı olduğu hesaba yazılır", y4.st === 400 && !(await drm(Y)).plus && (await drm(P)).plusBitis === AY + 5 * GUN, y4.j);
    await sql("UPDATE kullanim SET donem = ? WHERE kim = ? AND tur = 'manken'", "p:" + (await drm(P)).manken.yenilenme, P.kim); await sql("UPDATE hesap SET jeton = 7 WHERE kim = ?", P.kim);
    const y5 = await geri(Y, "ios", "plus_aylik", "9002"), dp = await drm(P), dy = await drm(Y);
    bak("geri yükle: abonelik yeni hesaba taşınır, eskisinde kapanır; harcanan jeton da geçer, satın alınan jeton eskide kalır", y5.st === 200 && y5.j.durum.plus && dy.plus && dy.plusBitis === AY + 5 * GUN && dy.manken.kalan === 60 && !dp.plus && dp.jeton === 7, [y5.j, dp, dy]);
    await geri(P, "ios", "plus_aylik", "9002"); const g1 = await drm(P); await geri(Y, "ios", "plus_aylik", "9002");
    bak("geri yükle: hesaplar arasında gidip gelince jeton çoğalmaz", g1.manken.kalan === 67 && (await drm(Y)).manken.kalan === 60 && !(await drm(P)).plus, g1.manken);
    ap("9003", "9001", "plus_aylik", AY + 35 * GUN, "RENEWAL"); await bildir("9003"); bak("yenileme bildirimi taşınan aboneliğin yeni hesabına yazılır", (await drm(Y)).plusBitis === AY + 35 * GUN && !(await drm(P)).plus);
    ap("9004", "9001", "plus_yillik", AY + 365 * GUN, "PURCHASE"); await satis(Y, "ios", "plus_yillik", "9004"); await bildir("9003"); const dyy = await drm(Y);
    bak("paket değişimi: yıllığa geçince paket yıllık olur, eski dönemin bildirimi geri çevirmez", dyy.plusUrun === "plus_yillik" && dyy.plusBitis === AY + 365 * GUN, dyy);
    // Süresi bitmiş eski abonelik; yeni hesapta yeniden satın alındı ama Apple'ın bildirimi uygulamadan önce geldi
    ap("9101", "9101", "plus_aylik", Date.now() + 5 * GUN, "PURCHASE"); await satis(P, "ios", "plus_aylik", "9101"); await sql("UPDATE satin SET bitis = 1000 WHERE id = '9101'"); await sql("UPDATE hesap SET plus_bitis = 1000 WHERE kim = ?", P.kim);
    ap("9102", "9101", "plus_aylik", AY, "PURCHASE"); await bildir("9102"); const b1 = (await drm(P)).plus, z1 = await satis(Z, "ios", "plus_aylik", "9102"), z2 = await satis(P, "ios", "plus_aylik", "9102");
    bak("yeni satın alma, bildirim önce gelse de satın alan hesapta açılır; sonra kendiliğinden geri dönmez", b1 && z1.st === 200 && z1.j.durum.plus && z2.st === 400 && (await drm(Z)).plus && !(await drm(P)).plus, [b1, z1.j, z2.j]);
    // Başka hesaptaki abonelik bitmiş: o hesaba yönlendirmek yerine bittiği söylenir, yeni alım bu hesapta açılır
    const E1 = await uye("bitmis", "bitmis@ornek.com"), E2 = await uye("bitmis2", "bitmis2@ornek.com"); ap("9701", "9701", "plus_aylik", AY, "PURCHASE"); await satis(E1, "ios", "plus_aylik", "9701"); ap("9701", "9701", "plus_aylik", Date.now() - 1000, "PURCHASE"); await sql("UPDATE satin SET bitis = 1000 WHERE id = '9701'"); await sql("UPDATE hesap SET plus_bitis = 1000 WHERE kim = ?", E1.kim);
    const k1 = await geri(E2, "ios", "plus_aylik", "9701", true); ap("9702", "9701", "plus_aylik", AY, "PURCHASE"); const k2 = await satis(E2, "ios", "plus_aylik", "9702");
    bak("başka hesapta bitmiş abonelik: bittiği yazılır, yeniden alınınca bu hesapta açılır", k1.st === 400 && k1.j.bitti === true && !k1.j.baska && /süresi bitmiş/.test(k1.j.hata) && k2.st === 200 && k2.j.durum.plus && !(await drm(E1)).plus, [k1.j, k2.j]);
    // Hesabını silip başka girişle dönen üye
    await D("hesapSil", Z.kim); const s1 = await geri(P, "ios", "plus_aylik", "9102", true), s2 = await geri(P, "ios", "plus_aylik", "9102");
    bak("silinen hesaptaki abonelik de geri yüklenir", s1.j.baska === true && s1.j.hesap === "" && s2.st === 200 && (await drm(P)).plus, [s1.j, s2.j]);
    // Hediye Plus'ı olan eski hesap taşımadan etkilenmez; Android aynı yoldan geçer
    GOOGLE.t1 = { subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", latestOrderId: "GPA.t1", lineItems: [{ productId: "plus_yillik", expiryTime: new Date(AY).toISOString() }] };
    const Q = await uye("dort", "dort@ornek.com"), R = await uye("bes", "bes@ornek.com"); await satis(Q, "android", "plus_yillik", "t1"); const a1 = await geri(R, "android", "plus_yillik", "t1", true); await sql("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, 'manken', ?, 25)", Q.kim, "p:" + (await drm(Q)).manken.yenilenme); await sql("UPDATE hesap SET plus_urun = 'hediye' WHERE kim = ?", Q.kim); const a2 = await geri(R, "android", "plus_yillik", "t1"), dr = await drm(R), dq = await drm(Q);
    bak("Android: aynı kural; eski hesabın hediye Plus'ı kapanmaz ve paket gibi yazılmaz", a1.j.baska === true && a2.st === 200 && dr.manken.kalan === 75 && dr.plusUrun === "plus_yillik" && dr.plusYer === "android" && dq.plus && dq.plusUrun === "", [a1.j, a2.j, dq]);
    // Google: yenilemesi kapatılmış ama süresi süren abonelik; süresi bitmiş olan; paket değişince yeni belirteç
    const gg = (tok, urun, bitis, durum, onceki) => { GOOGLE[tok] = { subscriptionState: "SUBSCRIPTION_STATE_" + durum, latestOrderId: "GPA." + tok, linkedPurchaseToken: onceki, lineItems: [{ productId: urun, expiryTime: new Date(bitis).toISOString() }] }; };
    const S = await uye("alti", "alti@ornek.com"), U2 = await uye("yedi", "yedi@ornek.com"); gg("t2", "plus_aylik", AY, "CANCELED"); const c1 = await geri(S, "android", "plus_aylik", "t2"); gg("t3", "plus_aylik", Date.now() - GUN, "EXPIRED"); await geri(U2, "android", "plus_aylik", "t3"); gg("t3p", "plus_aylik", AY, "PENDING_PURCHASE_CANCELED"); await geri(U2, "android", "plus_aylik", "t3p");
    bak("Android: iptal edilmiş ama süresi süren abonelik açılır; bitmiş ya da ödenmemiş olan açılmaz", c1.st === 200 && (await drm(S)).plusBitis === AY && !(await drm(U2)).plus, c1.j);
    gg("t4", "plus_yillik", AY + 300 * GUN, "ACTIVE", "t2"); const c2 = await geri(U2, "android", "plus_yillik", "t4", true); await satis(S, "android", "plus_yillik", "t4"); const c3 = await drm(S); await geri(U2, "android", "plus_yillik", "t4");
    bak("Android paket değişimi: yeni belirteç eski aboneliğin hesabına bağlı; taşınınca eski hesapta hiçbir parça kalmaz", c2.j.baska === true && c3.plusUrun === "plus_yillik" && !(await drm(S)).plus && (await drm(U2)).plusBitis === AY + 300 * GUN, [c2.j, c3]);
    await sql("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, 'manken', ?, 30)", U2.kim, "p:" + (await drm(U2)).manken.yenilenme);
    await geri(S, "android", "plus_yillik", "t4"); const c4 = [await drm(S), await drm(U2)]; await geri(U2, "android", "plus_yillik", "t4"); const c6 = [await drm(S), await drm(U2)];
    bak("Android: hesaplar arasında gidip gelince Plus hep tek hesapta, harcanan 30 jeton geri gelmez", c4[0].plus && !c4[1].plus && c4[0].manken.kalan === 70 && !c6[0].plus && c6[1].plus && c6[1].manken.kalan === 70, [c4, c6]);
    gg("t5", "plus_aylik", AY + 67 * GUN, "ACTIVE", "t4"); await satis(U2, "android", "plus_aylik", "t5"); const c5 = await drm(U2);
    bak("Android paket değişimi: yıllıktan aylığa geçince paket ve bitiş aylığın olur, harcanan jeton yeniden açılmaz", c5.plusUrun === "plus_aylik" && c5.plusBitis === AY + 67 * GUN && c5.manken.kalan === 70, c5);
    { /* Google Play'den kendiliğinden okuma (api/google-satis.js): bildirim gelmeden yenileme, askıda kalan ödeme, iade */
      const tik = async (dk = 37) => { const w = await mf.getWorker(), t = new Date(Date.now()); t.setUTCHours(14, dk, 0, 0); await w.scheduled({ scheduledTime: t, cron: "7,24,37 * * * *" }); await new Promise(x => setTimeout(x, 400)); };
      const H1 = await uye("yenile", "yenile@ornek.com"), sip = id => { GOOGLE.y1.latestOrderId = "GPA.bekleyen"; GOOGLE.y1.lineItems[0].latestSuccessfulOrderId = id; GOOGLE.y1.lineItems[0].autoRenewingPlan = { recurringPrice: { units: "99", nanos: 990000000, currencyCode: "TRY" } }; },
        bit = async b => { await sql("UPDATE satin SET bitis = ? WHERE asil = 'y1' AND bitis = (SELECT MAX(bitis) FROM satin WHERE asil = 'y1')", b); await sql("UPDATE hesap SET plus_bitis = ? WHERE kim = ?", b, H1.kim); await sql("DELETE FROM google_bak"); }, kac = async () => (await sql("SELECT id FROM satin WHERE asil = 'y1' ORDER BY id")).map(x => x.id).join();
      gg("y1", "plus_aylik", AY, "ACTIVE"); sip("GPA.y1"); GOOGLE.voidedpurchases = {}; await satis(H1, "android", "plus_aylik", "y1"); await tik(); const n0 = await kac(), sor0 = await sql("SELECT * FROM google_bak WHERE asil = 'y1'");
      const dun = Date.now() - 60e3; await bit(dun); gg("y1", "plus_aylik", dun + 30 * GUN, "ACTIVE"); sip("GPA.y1..0"); await tik(7); const h1 = await drm(H1), n1 = await kac(), sp = (await sql("SELECT tutar, para FROM satin WHERE id = 'GPA.y1..0'"))[0]; await tik(7); await tik();
      bak("Google yenileme: bitişi gelen abonelik kendiliğinden sorulur; Plus uzar, ödeme bir kez yazılır; süresi sürerken sorulmaz", n0 === "GPA.y1" && !sor0.length && h1.plus && h1.plusBitis === dun + 30 * GUN && n1 === "GPA.y1,GPA.y1..0" && sp.tutar === 99.99 && await kac() === n1, [n0, sor0, h1, n1, sp, await kac()]);
      // Ödeme alınamıyor: Google bitişi uzatır, yeni sipariş yok; harcanan jeton yeniden açılmaz; sonra askıya alınır
      const b2 = Date.now() - 60e3; await bit(b2); await sql("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, 'manken', ?, 60)", H1.kim, "p:" + b2); gg("y1", "plus_aylik", b2 + 3 * GUN, "IN_GRACE_PERIOD"); sip("GPA.y1..0"); await tik(7); const h2 = await drm(H1), n2 = await kac();
      await bit(b2); gg("y1", "plus_aylik", b2, "ON_HOLD"); sip("GPA.y1..0"); await tik(7); const h3 = await drm(H1);
      bak("Google ödeme beklerken: Plus sürer ama ödeme yazılmaz, harcanan jeton geri gelmez; askıda Plus kapalı", h2.plus && h2.manken.kalan === 40 && n2 === n1 && !h3.plus && await kac() === n1, [h2, n2, h3]);
      // Ödeme sonra alındı: üye uygulamayı açınca sıradaki tur beklenmeden açılır
      await sql("DELETE FROM google_bak"); gg("y1", "plus_aylik", b2 + 30 * GUN, "ACTIVE"); sip("GPA.y1..1"); const h4 = (await api("GET", "/hak/durum", null, H1)).j; bak("Google yenileme: Plus'ı biten üye uygulamayı açınca hemen sorulur", h4.plus && h4.plusBitis === b2 + 30 * GUN && await kac() === n1 + ",GPA.y1..1", h4);
      // İade listesi: iki sayfa; bizde olmayan sipariş etkisiz; aynı iade bir kez; sonraki sorguda geri açılmaz
      GOOGLE.jt9 = { purchaseState: 0, acknowledgementState: 1, orderId: "GPA.jt9" }; await satis(H1, "android", "jeton_20", "jt9"); const j0 = (await drm(H1)).jeton;
      GOOGLE.voidedpurchases = { voidedPurchases: [{ orderId: "GPA.y1..1" }, { orderId: "GPA.bizdeyok" }, {}], tokenPagination: { nextPageToken: "s2" } }; GOOGLE["voidedpurchases:s2"] = { voidedPurchases: [{ orderId: "GPA.jt9" }] };
      gg("y1", "plus_aylik", b2 + 30 * GUN, "EXPIRED"); sip("GPA.y1..1"); await tik(); const h5 = await drm(H1); await sql("DELETE FROM google_bak"); await tik(7); await tik(); const h6 = await drm(H1), ia = await sql("SELECT id FROM satin_ek WHERE iade = 1 AND id IN ('GPA.y1', 'GPA.y1..0', 'GPA.y1..1', 'GPA.jt9') ORDER BY id"), iol = (await sql("SELECT COUNT(*) n FROM olay WHERE ad = 'iade' AND kim = ?", H1.kim))[0].n, sg = (await (await fetch(URL_ + "/saglik")).json()).googleSatis;
      bak("Google iade: listedeki siparişin Plus'ı kapanır, jetonu düşer; tekrar okununca yeniden düşmez, geri açılmaz", !h5.plus && h5.jeton === j0 - 20 && !h6.plus && h6.jeton === h5.jeton && ia.map(x => x.id).join() === "GPA.jt9,GPA.y1..1" && iol === 2 && sg.gecerli && !sg.hata, [h5, h6, ia, iol, sg]);
      delete GOOGLE.voidedpurchases; await tik(); const sh = (await (await fetch(URL_ + "/saglik")).json()).googleSatis; bak("Google iade: liste okunamazsa sağlıkta ve yönetimde yazar", !sh.gecerli && /404/.test(sh.hata) && /404/.test((await yon("genel")).j.googleSatis.hata), sh); GOOGLE.voidedpurchases = {}; await tik(); }
    // Eski dönemin iadesi süren aboneliği bitirmez; sürenin iadesi bitirir
    const V2 = await uye("sekiz", "sekiz@ornek.com"); ap("9201", "9201", "plus_aylik", AY, "PURCHASE"); await satis(V2, "ios", "plus_aylik", "9201"); ap("9202", "9201", "plus_yillik", AY + 300 * GUN, "PURCHASE"); await satis(V2, "ios", "plus_yillik", "9202"); APPLE["9201"].revocationDate = Date.now(); await bildir("9201"); const i1 = await drm(V2); APPLE["9202"].revocationDate = Date.now(); await bildir("9202"); const i2 = await drm(V2);
    bak("iade: eski paketin ilk iadesi süren yıllığı bitirmez, yıllığın iadesi bitirir", i1.plus && i1.plusUrun === "plus_yillik" && i1.plusBitis === AY + 300 * GUN && !i2.plus, [i1, i2]);
    // Girişsiz cihazda bitmiş aylık ve jeton: giriş yapınca jeton geçer, üyenin yıllık paketi aylık görünmez
    await sql("INSERT INTO hesap (kim, olusturma, son, uye, plus_bitis, plus_urun, jeton) VALUES ('c:bitmis-aylik-cihaz-0001', 1, 1, 0, 1000, 'plus_aylik', 20)"); const e0 = await drm(Y); await D("durum", Y.kim, "c:bitmis-aylik-cihaz-0001"); const e1 = await drm(Y);
    bak("giriş: cihazdaki bitmiş paket üyenin yıllık paketinin adını değiştirmez", e0.plusUrun === "plus_yillik" && e1.plusUrun === "plus_yillik" && e1.plusBitis === e0.plusBitis && e1.jeton === e0.jeton + 20, [e0, e1]);
    // Hesaptan çıkmış cihazda satın alma hesaba yazılır; önceki sürümde cihaz kaydında kalmış alım girişte hesaba geçer; abonelik görünmeyen hesaba taşınmaz
    APPLE["9301"] = { transactionId: "9301", productId: "jeton_20", price: 49990 }; const f0 = await drm(Y), f1 = await satis({ c: Y.c }, "ios", "jeton_20", "9301"), f2 = await drm(Y);
    await sql("INSERT INTO hesap (kim, olusturma, son, uye, jeton) VALUES (?, 1, 1, 0, 40)", "c:" + Y.c); await sql("INSERT INTO satin (id, kim, urun, platform, asil, t, bitis) VALUES ('9302', ?, 'jeton_40', 'ios', '9302', 1, 0)", "c:" + Y.c); const f3 = await drm(Y), f4 = await drm(Y), f5 = await geri({ c: Y.c }, "android", "plus_yillik", "t1");
    bak("çıkış yapmış cihaz: alım hesaba yazılır, cihazda kalmış alım bir kez hesaba geçer; abonelik girişsiz taşınmaz", f1.j.durum.uye && f2.jeton === f0.jeton + 20 && f3.jeton === f2.jeton + 40 && f4.jeton === f3.jeton && (await sql("SELECT kim FROM satin WHERE id = '9302'"))[0].kim === Y.kim && f5.st === 400 && /Giriş yap/.test(f5.j.hata) && (await drm(R)).plus, [f1.j, f0.jeton, f2.jeton, f3.jeton, f4.jeton, f5.j]);
    const jt = await geri(Y, "ios", "jeton_20", "710002"); bak("jeton paketi hesaplar arasında taşınmaz", jt.st === 400 && !jt.j.baska, jt.j);
  }
} catch (e) { bak("test çalıştı", false, String(e && e.stack || e)); }
await mf.dispose();
const kalan = sonuc.filter(x => !x).length; console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + sonuc.length + ")"); process.exit(kalan ? 1 : 0);
