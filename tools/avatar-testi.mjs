/* Avatar ve Kendinde gör'ün herkese açık hâli (27 Aralık 2026): Plus olmayan toplam 1 avatar, 2 jeton; silince, hesap silip yeniden açınca, aynı anda gelen
   isteklerde sınır aşılmaz; çıkmayan deneme sayılmaz; günlük frenler Plus'a dokunmaz. Gerçek Worker kodu, sahte giriş ve model; ağa çıkmaz, ücret yok.
       npm i --no-save miniflare@4 && node tools/avatar-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), API = path.join(path.dirname(fileURLToPath(import.meta.url)), "../api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay).slice(0, 400) + ")")); };
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), JPG = Buffer.from([255, 216, 255, 224, 1, 2, 3, 4]);
// Gerçek worker, yalnız model ve görsel hizmeti sahte. /__: nesnelere doğrudan bakış (yalnız testte)
const giris_ = { type: "ESModule", path: path.join(API, "__avatar.js"), contents: `
import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Uye, Defter, Avatar, Bildirim };
const G = new Uint8Array([255, 216, 255, 224, 9, 9, 9, 9]), IM = () => { const o = { transform: () => o, draw: () => o, output: async () => ({ response: () => new Response(G) }) }; return o; };
const AI = { async run(m, o) { if (o.messages) { const u = o.messages[0].content[1].image_url.url; if (/COCUK$/.test(u)) return { response: '{"child":"yes"}' }; if (/BOZUK$/.test(u)) throw new Error("model yok"); return { response: { child: "no" } }; } if (o.multipart) { const t = new TextDecoder("latin1").decode(await new Response(o.multipart.body).arrayBuffer()); if (/heavier body/.test(t)) throw new Error("kapasite"); } return { image: btoa(String.fromCharCode(...G)) }; } };
const E = env => new Proxy(env, { get: (t, k) => k === "AI" ? AI : k === "IMAGES" ? { input: IM, info: async () => ({ width: 768, height: 1024 }) } : t[k] });
export class MankenT extends Manken { constructor(c, e) { super(c, E(e)); } }
export default { async fetch(r, env, ctx) { const u = new URL(r.url); if (!u.pathname.startsWith("/__")) return W.fetch(r, E(env), ctx); const g = await r.json(), n = env[g.ns].get(env[g.ns].idFromName(g.ad)); if (g.veri) g.arg = [new Uint8Array(g.veri), true];
  return Response.json({ v: await n[g.is](...(g.arg || [])) ?? null }); } };` };
const mf = new MF.Miniflare({ modules: [giris_].concat(fs.readdirSync(API).filter(f => f.endsWith(".js")).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") }))),
  modulesRoot: API, compatibilityDate: "2026-08-01", port: 0,
  outboundService: async req => /oauth2\/v3\/certs/.test(req.url) ? Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] }) : /mncdn\.com/.test(req.url) ? new Response(JPG, { headers: { "content-type": "image/jpeg" } }) : new Response("", { status: 404 }),
  durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "MankenT"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { GOOGLE_AUD: "gaud", APPLE_AUD: "", GIRISSIZ_HAFTA: "0", MANKEN_GUNLUK: "150", AVATAR_GUNLUK: "12", INCELEME_EPOSTA: "ayse@ornek.com" } });
const U = String(await mf.ready).replace(/\/$/, "");
const api = async (yol, g, o, y) => { const r = await fetch(U + yol, { method: y || "POST", headers: Object.assign({ origin: "https://dipbu.app", "content-type": "application/json" }, o ? { authorization: "Bearer " + o } : {}), body: g ? JSON.stringify(g) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { st: r.status, j }; };
const giris = async ad => { const s = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: "https://accounts.google.com", aud: "gaud", sub: ad, email: ad + "@ornek.com", email_verified: true, name: ad, iat: s, exp: s + 3000 });
  return (await api("/uye/giris", { saglayici: "google", token: g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url") })).j.oturum; };
const ic = async (ns, ad, is, ...arg) => (await api("/__", { ns, ad, is, arg })).j.v, dolu = id => ic("MANKEN", "k|" + id, "var_");
const P = n => [["ust", "gomlek"], ["alt", "pantolon"]].map(([rol, k]) => ({ img: "https://ktnimg2.mncdn.com/" + n + rol + ".jpg", ad: "Kadın " + k, k, rol, o: "https://www.koton.com" }));
const uret = (o, n, ek) => api("/manken", Object.assign({ cins: "kadin", urunler: P(n) }, ek), o);
const kare = "data:image/jpeg;base64," + JPG.toString("base64"), olustur = (o, kisi, kilo) => api("/avatar", { kisi, cins: "kadin", boy: 170, kilo: kilo || 60, kareler: [kare, kare, kare] }, o), sec = (o, kisi) => api("/avatar/sec", { kisi, aday: 0 }, o);
const durum = async o => (await api("/hak/durum", null, o, "GET")).j, dolu_ = r => r.st === 403 && r.j.plusGerek === true && /1 avatar/.test(r.j.hata), say = l => l.map(r => r.st).sort().join(), gun = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const kim = ad => "h|u:google:" + ad;
// Üstteki dikey iz (api/avatar-iz.js): gövde 120..., alt yarısında ortadan sağa koyulaşan basamak. Çizim: boya(x, y) → [r, g, b]
const IZ = await import("data:text/javascript;base64," + Buffer.from(fs.readFileSync(path.join(API, "avatar-iz.js"), "utf8").replace(/^import .*$/m, "const decode = 0, encode = 0;")).toString("base64"));
const jp = await import("data:text/javascript;base64," + fs.readFileSync(path.join(API, "jpeg.js")).toString("base64"));
const ciz = boya => { const width = 756, height = 1008, data = new Uint8ClampedArray(width * height * 4); for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) { const d = (x * 7 + y * 13) % 5 - 2, c = y > 500 ? [60, 60, 64] : boya(x, y); for (let k = 0; k < 3; k++) data[i + k] = c[k] + d; data[i + 3] = 255; } return { width, height, data }; };
const adim = (o, y) => { let l = 0, r = 0; for (let x = 1; x <= 6; x++) for (let j = 0; j < 10; j++) { l += o.data[((y + j) * o.width + 378 - x) * 4]; r += o.data[((y + j) * o.width + 377 + x) * 4]; } return Math.abs(l - r) / 60; }, ayni = b => { const o = ciz(b), e = o.data.slice(); return IZ.izSil(o) === 0 && Buffer.compare(Buffer.from(o.data), Buffer.from(e)) === 0; };
const izli = (x, y) => y > 440 && x >= 378 ? [140, 140, 142] : [170, 170, 172];
try {
  const o1 = ciz(izli), e1 = adim(o1, 470), n1 = IZ.izSil(o1), uz = ciz(izli); let dis = 0; for (let y = 0; y < 1008; y++) for (let x = 0; x < 756; x++) if (y < 420 || y > 502 || Math.abs(x - 378) > 60) dis += Math.abs(o1.data[(y * 756 + x) * 4] - uz.data[(y * 756 + x) * 4]);
  bak("dikey iz silinir, çevresine ve pantolona dokunulmaz", e1 > 25 && n1 > 40 && adim(o1, 470) < 6 && dis === 0, [e1, n1, adim(o1, 470), dis]);
  bak("düz kumaş, yukarıdan başlayan çizgi, iki renkli üst ve etek ucu görünmeyen elbise aynen kalır", ayni(() => [170, 170, 172]) && ayni((x) => x >= 378 ? [140, 140, 142] : [170, 170, 172]) && ayni((x, y) => y > 440 && x >= 378 ? [170, 60, 60] : [60, 70, 170]) && (() => { const o = ciz(izli); for (let y = 501; y < 1008; y++) o.data.copyWithin(y * 756 * 4, 480 * 756 * 4, 481 * 756 * 4); return IZ.izSil(o) === 0; })());
  const eski = "9".repeat(32), ham = jp.encode(ciz(izli), 92).data; await api("/__", { ns: "AVATAR", ad: "t|" + eski, is: "gorselYaz", veri: [...ham] });
  const al = async () => jp.decode(new Uint8Array(await (await fetch(U + "/avatar/" + eski + ".jpg")).arrayBuffer())), g1 = await al(), g2 = await al();
  bak("önceden oluşturulmuş avatar ilk okumada kendiliğinden düzelir, sonra aynı görsel gelir", adim(jp.decode(ham), 470) > 25 && adim(g1, 470) < 6 && Buffer.compare(Buffer.from(g1.data), Buffer.from(g2.data)) === 0, [adim(g1, 470)]);
  const P = await giris("ayse"), B = await giris("bora"), C = await giris("can"), D = await giris("derya"), E = await giris("elif");   // ayse: Plus, ötekiler ücretsiz üye
  bak("girişsiz: avatar ve Kendinde gör 401", (await olustur(null, "ben")).st === 401 && (await uret(null, "a", { avatar: "ben" })).st === 401);
  { const G = await giris("gonca"), kareli = son => api("/avatar", { kisi: "ben", cins: "kadin", boy: 170, kilo: 60, kareler: [kare + son, kare, kare] }, G), c1 = await kareli("COCUK"), c2 = await kareli("BOZUK"), c3 = await kareli("");
    bak("açıkça çocuk görünen kişinin avatarı oluşturulmaz; kontrol cevap vermezse de oluşturulmaz; ikisinde de hak düşmez, yeniden denenir", c1.st === 400 && /yalnızca yetişkinler/.test(c1.j.hata) && c2.st === 503 && /yeniden dene/.test(c2.j.hata) && c3.st === 200 && c3.j.kalan === 2, [c1, c2, c3]); }
  const a1 = await olustur(B, "ben"), d0 = await durum(B), a2 = await olustur(B, "ben"), s1 = await sec(B, "ben"), d1 = await durum(B);
  bak("ücretsiz üye avatar oluşturur; seçmeden yeniden deneyebilir, seçince hakkı biter, jeton düşmez", a1.st === 200 && a1.j.adaylar.length === 2 && a1.j.kalan === 2 && !d0.avatarDolu && a2.st === 200 && a2.j.kalan === 1 && s1.st === 200 && d1.avatarDolu === true && d1.manken.kalan === 3 && !d1.plus, [a1, d0, a2, s1, d1]);
  bak("ikinci avatar: başka kişi için de aynı kişi için de Plus ekranı", dolu_(await olustur(B, "ben")) && dolu_(await olustur(B, "es")));
  const k1 = await uret(B, "a", { avatar: "ben" }), k2 = await uret(B, "a", { avatar: "ben" }), k3 = await uret(B, "b", { avatar: "ben" });
  bak("Kendinde gör Plus olmadan: 2 jeton düşer, aynı görsel yeniden düşmez; 1 jeton yetmez, o jeton durur", k1.st === 200 && k1.j.hak.manken.kalan === 1 && k2.st === 200 && k2.j.yeni === false && k3.st === 429 && k3.j.limit && k3.j.gerek === 2 && !k3.j.plusGerek && (await durum(B)).manken.kalan === 1, [k1, k2, k3]);
  bak("avatarı silmek yeni hak vermez", (await api("/avatar/sil", { kisi: "ben" }, B)).st === 200 && dolu_(await olustur(B, "ben")) && (await durum(B)).avatarDolu === true);
  const sl = await api("/uye/sil", {}, B), B2 = await giris("bora"); bak("hesabı silip yeniden açmak yeni hak vermez", sl.st === 200 && dolu_(await olustur(B2, "ben")), sl);
  const h1 = await olustur(C, "ben", 110), l = await Promise.all([1, 2, 3, 4, 5].map(i => olustur(C, "k" + i + "x")));
  bak("çıkmayan deneme sayılmaz; seçilmeden ayda en çok 3 üretim, aynı anda istense de", h1.st === 503 && say(l) === "200,200,200,429,429" && l.some(r => r.j.kalan === 0), [h1, l.map(r => r.j)]);
  const ky = l.map((r, i) => r.st === 200 ? "k" + (i + 1) + "x" : "").filter(Boolean), s2 = await Promise.all(ky.map(k => sec(C, k))); bak("aynı anda üç kişi için seçim: yalnız biri olur", say(s2) === "200,403,403", s2);
  bak("adayın süresi dolduysa hak bitmez", (await sec(D, "yok")).st === 410 && !(await durum(D)).avatarDolu);
  await ic("AVATAR", kim("derya"), "adayYaz", "ben", ["d".repeat(32)], "kadin"); await ic("AVATAR", kim("derya"), "sec", "ben", 0); await api("/__", { ns: "AVATAR", ad: "t|" + "d".repeat(32), is: "gorselYaz", veri: [255, 216, 1] });
  bak("Plus'ı biten: eski avatarı durur ve çalışır, yenisini oluşturamaz", (await uret(D, "c", { avatar: "ben" })).st === 200 && dolu_(await olustur(D, "es")));
  const p = []; for (const k of ["ben", "es", "abi"]) { const o = await olustur(P, k); p.push(o.st, (await sec(P, k)).st, o.j.kalan === undefined); }
  bak("Plus: birden çok kişiye avatar", p.join() === "200,200,true,200,200,true,200,200,true" && !(await durum(P)).avatarDolu, p);
  let n = 0; for (const ad of ["f1", "f2", "f3", "f4", "f5"]) { const o = await giris(ad); for (let i = 0; i < 2; i++) { const r = await olustur(o, "ben"); if (r.st === 200) n++; else if (n) { bak("günlük fren dolunca ücretsiz avatar durur, Plus sürer", r.st === 429 && /bugünlük doldu/.test(r.j.hata) && (await olustur(P, "ben")).st === 200, r); n = -99; } } if (n < 0) break; }
  bak("günlük fren gerçekten doldu", n < 0, n);
  await ic("AVATAR", kim("elif"), "adayYaz", "ben", ["e".repeat(32)], "kadin"); await api("/__", { ns: "AVATAR", ad: "t|" + "e".repeat(32), is: "gorselYaz", veri: [255, 216, 1] }); await sec(E, "ben"); await ic("MANKEN", "sayac|" + gun(), "say", { ucretsiz: 150 });
  const f = await uret(E, "z", { avatar: "ben" }), fp = await uret(P, "z", { avatar: "ben" });
  bak("ücretsiz jetonla Kendinde gör günlük frene takılır, jeton geri gelir; Plus sürer", f.st === 429 && /Kendinde gör bugünlük doldu/.test(f.j.hata) && (await durum(E)).manken.kalan === 3 && fp.st === 200, [f, fp]);
} catch (e) { bak("beklenmeyen hata: " + (e && e.stack), false); }
await mf.dispose(); console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
