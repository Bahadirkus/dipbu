/* Görsellerim'in sunucu testi (api/galeri.js, Uye.galeri*): kendiliğinden kayıt, tekrar, hesaplar arası ayrılık, tek ve toplu silme, avatar ve hesap silinince
   temizlik, 300 sınırı. Gerçek Worker kodu, sahte Google girişi, sahte model ve görsel hizmeti; ağa çıkmaz, ücret yok.
       npm i --no-save miniflare@4 && node tools/galeri-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), API = path.join(path.dirname(fileURLToPath(import.meta.url)), "../api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay).slice(0, 400) + ")")); };
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), JPG = Buffer.from([255, 216, 255, 224, 1, 2, 3, 4]);
// Gerçek worker, yalnız model ve görsel hizmeti sahte. /__: nesnelere doğrudan bakış (yalnız testte)
const giris_ = { type: "ESModule", path: path.join(API, "__galeri.js"), contents: `
import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Uye, Defter, Avatar, Bildirim };
const G = new Uint8Array([255, 216, 255, 224, 9, 9, 9, 9]), IM = () => { const o = { transform: () => o, draw: () => o, output: async () => ({ response: () => new Response(G) }) }; return o; };
const AI = { async run(m, o) { if (o.multipart) await new Response(o.multipart.body).arrayBuffer(); return { image: btoa(String.fromCharCode(...G)) }; } };
const E = env => new Proxy(env, { get: (t, k) => k === "AI" ? AI : k === "IMAGES" ? { input: IM, info: async () => ({ width: 768, height: 1024 }) } : t[k] });
export class MankenT extends Manken { constructor(c, e) { super(c, E(e)); } }
export default { async fetch(r, env, ctx) { const u = new URL(r.url); if (!u.pathname.startsWith("/__")) return W.fetch(r, E(env), ctx); const g = await r.json(), n = env[g.ns].get(env[g.ns].idFromName(g.ad)); if (g.veri) g.arg = [new Uint8Array(g.veri), true];
  return Response.json({ v: await n[g.is](...(g.arg || [])) ?? null }); } };` };
const mf = new MF.Miniflare({ modules: [giris_].concat(fs.readdirSync(API).filter(f => f.endsWith(".js")).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") }))),
  modulesRoot: API, compatibilityDate: "2026-08-01", port: 0,
  outboundService: async req => /oauth2\/v3\/certs/.test(req.url) ? Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] }) : /mncdn\.com/.test(req.url) ? new Response(JPG, { headers: { "content-type": "image/jpeg" } }) : new Response("", { status: 404 }),
  durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "MankenT"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { GOOGLE_AUD: "gaud", APPLE_AUD: "", GIRISSIZ_HAFTA: "0", MANKEN_GUNLUK: "150", INCELEME_EPOSTA: "ayse@ornek.com" } });
const U = String(await mf.ready).replace(/\/$/, "");
const api = async (yol, g, o, y) => { const r = await fetch(U + yol, { method: y || "POST", headers: Object.assign({ origin: "https://dipbu.app", "content-type": "application/json" }, o ? { authorization: "Bearer " + o } : {}), body: g ? JSON.stringify(g) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { st: r.status, j }; };
const giris = async ad => { const s = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: "https://accounts.google.com", aud: "gaud", sub: ad, email: ad + "@ornek.com", email_verified: true, name: ad, iat: s, exp: s + 3000 });
  return (await api("/uye/giris", { saglayici: "google", token: g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url") })).j.oturum; };
const ic = async (ns, ad, is, ...arg) => (await api("/__", { ns, ad, is, arg })).j.v, dolu = id => ic("MANKEN", "k|" + id, "var_");
const P = n => [["ust", "gomlek"], ["alt", "pantolon"]].map(([rol, k]) => ({ img: "https://ktnimg2.mncdn.com/" + n + rol + ".jpg", ad: "Kadın " + k, k, rol, o: "https://www.koton.com" }));
const gal = (n, ek) => Object.assign({ k: { t: "Kombin " + n, cins: "kadin", ortam: "gunluk", slotlar: P(n).map(u => ({ pc: { kategori: u.k, arama: u.k }, u: "https://www.koton.com/" + n + u.rol + "/", s: "koton", img: u.img, n: u.ad, b: "Koton", f: 999 })) } }, ek);
const uret = (o, n, ek) => api("/manken", Object.assign({ cins: "kadin", urunler: P(n), gal: gal(n) }, ek), o), no = r => r.j.resim.match(/([0-9a-f]{32})\.jpg/)[1], liste = async o => ((await api("/uye/galeri", null, o, "GET")).j || {}).l;
const avatar = async (kisi, t) => { await api("/__", { ns: "AVATAR", ad: "t|" + t, is: "gorselYaz", veri: [255, 216, 1] }); await ic("AVATAR", "h|u:google:ayse", "adayYaz", kisi, [t], "kadin"); return api("/avatar/sec", { kisi, aday: 0 }, A); };
let A; try {
  A = await giris("ayse"); const B = await giris("bora");
  bak("oturumsuz 401, yeni hesapta liste boş", (await api("/uye/galeri", null, null, "GET")).st === 401 && (await liste(A)).length === 0);
  const m1 = await uret(A, "a"), i1 = no(m1), l1 = await liste(A);
  bak("Mankende gör sonucu kendiliğinden kaydolur: kombin, çizilen ürünler, adresler", l1.length === 1 && l1[0].id === i1 && l1[0].tur === "manken" && l1[0].k.slotlar.length === 2 && l1[0].kul.length === 2 && l1[0].k.slotlar[0].u === "https://www.koton.com/aust/", l1);
  bak("kayıtta fiyat yok", !/[:"]999(\.\d+)?[",}]|"f"/.test(JSON.stringify(l1)));      // değer olarak aranır: saat damgasında ya da kimlikte rastlantıyla 999 geçebilir
  const m2 = await uret(B, "a"); bak("hazır görsel başka hesapta da kaydolur (jeton harcamaz); hesaplar birbirini görmez", m2.j.yeni === false && (await liste(B)).length === 1 && (await uret(B, "b")).j.yeni === true && (await liste(B)).length === 2 && (await liste(A)).length === 1, m2);
  await uret(A, "c"); await uret(A, "a"); const l2 = await liste(A); bak("aynı görsel iki kez yazılmaz, öne gelir", l2.length === 2 && l2[0].id === i1, l2.map(x => x.k.t));
  await uret(A, "d", { gal: { k: { slotlar: "bozuk" } } }); await uret(A, "e", { gal: undefined }); await uret(A, "a", { varsa: 1 }); const buyuk = gal("f"); buyuk.k.slotlar[0].pc.x = "x".repeat(20000); const mf_ = await uret(A, "f", { gal: buyuk });
  bak("bozuk, aşırı büyük ya da eski uygulamadan gelen istekte görsel çıkar, kayıt yazılmaz", mf_.st === 200 && (await liste(A)).length === 2, [mf_, (await liste(A)).length]);
  await avatar("ben", "1".repeat(32)); await avatar("es", "2".repeat(32));
  const k1 = await uret(A, "a", { avatar: "ben" }), k2 = await uret(A, "c", { avatar: "ben" }), k3 = await uret(A, "a", { avatar: "es" }), l3 = await liste(A);
  bak("Kendinde gör sonucu kişisiyle kaydolur", k1.st === 200 && k3.st === 200 && l3.length === 5 && l3[0].tur === "kendinde" && l3[0].kisi === "es" && l3[1].kisi === "ben", [k1, l3]);
  bak("başkasının kaydı silinemez", (await api("/uye/galeri/sil", { idler: [no(k1)] }, B)).st === 200 && await dolu(no(k1)) && (await liste(A)).length === 5);
  const s1 = await api("/uye/galeri/sil", { idler: [no(k1), i1] }, A); bak("silinen Kendinde gör görselinin kendisi de silinir, ortak manken görseli durur", s1.st === 200 && !(await dolu(no(k1))) && await dolu(i1) && (await liste(A)).length === 3, s1);
  bak("bozuk silme isteği 400", (await api("/uye/galeri/sil", { idler: ["'; DROP TABLE galeri", 5] }, A)).st === 400 && (await api("/uye/galeri/sil", {}, A)).st === 400 && (await liste(A)).length === 3);
  await avatar("ben", "3".repeat(32)); bak("avatar yenilenince galerideki eski görsel durur", await dolu(no(k2)) && (await liste(A)).length === 3);
  await api("/avatar/sil", { kisi: "ben" }, A); const l4 = await liste(A); bak("avatar silinince o kişinin görselleri ve satırları gider, ötekiler kalır", !(await dolu(no(k2))) && await dolu(no(k3)) && l4.length === 2 && l4.some(x => x.kisi === "es"), l4.map(x => x.tur));
  // Sınır: en eskiler düşer; yüzü görünen düşen görsel silinir, kayıtlı kombinin kapağıysa kalır
  await api("/uye/veri", { veri: { kombinler: [{ id: "k1", slotlar: [], mnk: { resim: "https://x/manken/" + no(k3) + ".jpg" } }] }, taban: 0 }, A, "PUT");
  const N = i => i.toString(16).padStart(32, "0"), ekle = (i, tur) => ic("UYE", "google:ayse", "galeriEkle", { id: N(i), at: Date.now() + i, tur, u: { u: "https://x" } }); let dus = []; for (let i = 1; i <= 303; i++) dus.push(...((await ekle(i, i < 3 ? "kendinde" : "manken")) || []));
  bak("en çok 300 kayıt; düşen Kendinde gör görseli silinecekler arasında, kayıtlı kombinin kapağı değil", (await liste(A)).length === 300 && dus.join() === [N(1), N(2)].join(), [(await liste(A)).length, dus]);
  bak("Tümünü sil", (await api("/uye/galeri/sil", { hepsi: true }, A)).st === 200 && (await liste(A)).length === 0 && (await liste(B)).length === 2);
  const k4 = await uret(A, "g", { avatar: "es" }); bak("hesap silinince galeri ve Kendinde gör görselleri silinir", await dolu(no(k4)) && (await api("/uye/sil", {}, A)).st === 200 && !(await dolu(no(k4))) && (await api("/uye/galeri", null, A, "GET")).st === 401);
  bak("silinen hesaba sonradan biten üretim yazılmaz, görseli silinir", (await ic("UYE", "google:ayse", "galeriEkle", { id: N(9), at: 1, tur: "kendinde" })).join() === N(9)); A = await giris("ayse"); bak("yeniden açılan hesap boş başlar", (await liste(A)).length === 0);
} catch (e) { bak("beklenmeyen hata: " + ((e && e.stack) || e), false); } finally { await mf.dispose(); }
console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
