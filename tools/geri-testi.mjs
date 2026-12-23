/* Yönetimden üye kaydını geri yükleme (api/geri.js, hak.js, uye.js): gerçek Worker kodu, ağa çıkmaz. Cloudflare'in 30 günlük geçmişi yerelde
   yoktur; burada aynı davranan bir taklidi kullanılır (nesne kapanıp açılınca eski hâl gelir). Gerçeği canlıda haftada bir deneme kaydında sınanır.
       npm i --no-save miniflare@4 && node tools/geri-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), API = path.join(KOK, "api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), GUN = 864e5, PAROLA = "Test-parola-yalnizca-deneme-1", gun = n => new Date(Date.now() + 108e5 - n * GUN).toISOString().slice(0, 10), bas = n => Date.parse(gun(n) + "T00:00:00+03:00");
const PS = fs.readFileSync(path.join(KOK, "tools/yonetim-parola.html"), "utf8"), OZET = await new Function(PS.slice(PS.indexOf("/*ozet*/"), PS.indexOf("/*son*/")) + ";return ozetUret;")()(PAROLA);
const mf = new MF.Miniflare({ modules: [{ type: "ESModule", path: path.join(API, "__t.js"), contents: `import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; import { geriDene, geriTik } from "./geri.js"; export { Manken, Avatar, Bildirim };
const GECMIS = new Map(), BEKLE = new Map(); let bozuk = 0, KAY = 0;   // nesne → [{ yer, t, kv, sohbet }] ; dönülecek hâl
export class UyeT extends Uye {
  constructor(c, e) { super(c, e); const b = BEKLE.get(c.id.toString()); if (b) { BEKLE.delete(c.id.toString()); c.blockConcurrencyWhile(async () => { await c.storage.deleteAll(); if (b.kv.length) await c.storage.put(Object.fromEntries(b.kv));
    if (b.sohbet) { c.storage.sql.exec("CREATE TABLE IF NOT EXISTS sohbet (id TEXT PRIMARY KEY, v INTEGER, g INTEGER, at INTEGER, d TEXT)"); for (const r of b.sohbet) c.storage.sql.exec("INSERT INTO sohbet (id, v, g, at, d) VALUES (?, ?, ?, ?, ?)", r.id, r.v, r.g, r.at, r.d); } }); } }
  async an(t) { const l = GECMIS.get(this.ctx.id.toString()) || []; let sohbet = null; try { sohbet = this.ctx.storage.sql.exec("SELECT * FROM sohbet").toArray(); } catch (e) {} const k = { yer: "y" + l.length, t: t || Date.now() + KAY, kv: structuredClone([...(await this.ctx.storage.list())]), sohbet }; l.push(k); GECMIS.set(this.ctx.id.toString(), l); return k.yer; }
  async _yer(t) { const l = (GECMIS.get(this.ctx.id.toString()) || []).filter(k => k.t <= t); return l.length ? l[l.length - 1].yer : "bos"; }
  async _don(yer) { const once = await this.an(); BEKLE.set(this.ctx.id.toString(), (GECMIS.get(this.ctx.id.toString()) || []).find(k => k.yer === yer) || { kv: [], sohbet: null }); if (bozuk) BEKLE.delete(this.ctx.id.toString()); return once; }
  async denemeYaz(v) { await super.denemeYaz(v); await this.an(); }
}
export class DefterT extends Defter { sql(s, b) { return this._q(s, ...(b || [])); } yedekT(t) { this._yedekle(t); } }
export default { async fetch(r, env, ctx) { if (new URL(r.url).pathname !== "/__t") return W.fetch(r, env, ctx); const g = await r.json(), D = env.DEFTER.get(env.DEFTER.idFromName("defter"));
  if (g.m === "bozuk") { bozuk = g.a[0]; return Response.json({}); } if (g.m === "tik") { KAY = g.a[0] - Date.now(); }  if (g.m === "tik") return Response.json({ r: await geriTik(env, D, g.a && g.a[0]) });
  const N = g.n ? env.UYE.get(env.UYE.idFromName(g.n)) : D; return Response.json({ r: (await N[g.m](...(g.a || []))) ?? null }); } };` },
  ...fs.readdirSync(API).filter(f => f.endsWith(".js")).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") }))], modulesRoot: API, compatibilityDate: "2026-08-01",
  outboundService: async req => /oauth2\/v3\/certs/.test(req.url) ? Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] }) : new Response("{}", { status: 599 }),
  durableObjects: Object.fromEntries([["UYE", "UyeT"], ["MANKEN", "Manken"], ["DEFTER", "DefterT"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { GOOGLE_AUD: "gaud", APPLE_AUD: "", GIRISSIZ_HAFTA: "0", YONETIM_PAROLA_OZETI: OZET } });
const U = String(await mf.ready).replace(/\/$/, "");
const D = async (m, a, n) => (await (await fetch(U + "/__t", { method: "POST", body: JSON.stringify({ m, a, n }) })).json()).r, sql = (s, ...b) => D("sql", [s, b]);
const api = async (yol, g, o, y, ek) => { const r = await fetch(U + yol, { method: y || "POST", headers: Object.assign({ origin: "https://dipbu.app", "content-type": "application/json" }, o ? { authorization: "Bearer " + o } : {}, ek || {}), body: g ? JSON.stringify(g) : undefined }); return { st: r.status, j: await r.json().catch(() => null) }; };
const yon = (yol, g) => api("/hak/yonetim/" + yol, g, null, g ? "POST" : "GET", { "x-dipbu-yonetim": PAROLA }), geri = g => yon("uyegeri", g);
const giris = async ad => { const s = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: "https://accounts.google.com", aud: "gaud", sub: ad, email: ad + "@ornek.com", email_verified: true, name: ad, iat: s, exp: s + 3000 });
  return { o: (await api("/uye/giris", { saglayici: "google", token: g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url") })).j.oturum, kim: "u:google:" + ad, n: "google:" + ad, no: crypto.createHash("sha256").update("yonetim|u:google:" + ad).digest("hex").slice(0, 20) }; };
try {
  const A = await giris("ayse"), B = await giris("bora"), hak = async k => (await sql("SELECT jeton, hediye, plus_bitis, plus_urun FROM hesap WHERE kim = ?", k.kim))[0], kur = (k, o) => sql("UPDATE hesap SET jeton = ?, hediye = ?, plus_bitis = ?, plus_urun = ? WHERE kim = ?", o[0], o[1], o[2], o[3], k.kim);
  await sql("UPDATE hesap SET olusturma = ?", Date.now() - 60 * GUN);
  bak("parolasız 403", (await api("/hak/yonetim/uyegeri", { no: A.no, gun: gun(1), ne: "hak" })).st === 403);
  bak("kayıt başlamadan: açık mesaj", /yarın başlar/.test((await geri({ no: A.no, gun: gun(1), ne: "hak" })).j.hata));

  // --- Jeton ve Plus ---
  const P = Date.now() + 100 * GUN; await kur(A, [60, 5, P, "plus_yillik"]); await kur(B, [7, 0, 0, null]); await D("yedekT", [bas(5) + 60e3]); await kur(A, [55, 5, P, "plus_yillik"]); await D("yedekT", [bas(4) + 60e3]); await D("yedekT", [bas(3) + 60e3]);
  bak("günlük kayıt: yalnız değişen üye yazılır", (await sql("SELECT COUNT(*) n FROM hesap_gun WHERE kim = ?", A.kim))[0].n === 2 && (await sql("SELECT COUNT(*) n FROM hesap_gun WHERE kim = ?", B.kim))[0].n === 1);
  await kur(A, [0, 0, 0, null]);   // kayıt bozuldu
  const g1 = await geri({ no: A.no, gun: gun(3), ne: "hak" }), h1 = await hak(A); bak("1. adım yalnız gösterir, hiçbir şey değişmez; değişmeyen günde önceki kayıt geçerli", g1.st === 200 && g1.j.olacak.jeton === 55 && g1.j.olacak.plus === P && g1.j.simdi.jeton === 0 && h1.jeton === 0, g1.j);
  bak("onaysız ya da yanlış onayla uygulanmaz", (await geri({ onay: "x" })).st === 400 && (await hak(A)).jeton === 0 && (await geri({ onay: g1.j.onay })).st === 400);
  const g2 = await geri({ no: A.no, gun: gun(5), ne: "hak" }), u2 = await geri({ onay: g2.j.onay }), h2 = await hak(A); bak("2. adım o günün başındaki jeton ve Plus'ı getirir; öteki üye değişmez", u2.st === 200 && h2.jeton === 60 && h2.hediye === 5 && h2.plus_bitis === P && h2.plus_urun === "plus_yillik" && (await hak(B)).jeton === 7, [u2.j, h2]);
  bak("aynı onay ikinci kez geçmez", (await geri({ onay: g2.j.onay })).st === 400);
  const x = (await yon("uye", { no: A.no })).j; bak("üye penceresinde geri alma ve destek kaydı", x.geri.length === 1 && x.geri[0].ne === "hak" && x.islemler.some(i => i.tur === "geri"), x.geri);
  const al = await geri({ al: x.geri[0].id }); bak("geri yükleme geri alınır, bir kez", al.st === 200 && (await hak(A)).jeton === 0 && (await geri({ al: x.geri[0].id })).st === 400, al.j);
  const satin = (id, urun, t, bitis, iade) => sql("INSERT INTO satin (id, kim, urun, platform, asil, tutar, para, t, bitis) VALUES (?, ?, ?, 'ios', ?, 1, 'TRY', ?, ?)", id, A.kim, urun, id, t, bitis).then(() => sql("INSERT INTO satin_ek (id, ortam, ucretsiz, iade) VALUES (?, 'canli', 0, ?)", id, iade ? 1 : 0));
  await satin("s1", "jeton_40", bas(2), 0, 0); await satin("s2", "jeton_20", bas(9), bas(1), 1); await satin("s3", "plus_yillik", bas(9), bas(1), 1);
  const g3 = await geri({ no: A.no, gun: gun(5), ne: "hak" }); bak("sonradan satın alınan jeton korunur; iade edilen jeton ve Plus geri gelmez", g3.j.olacak.jeton === 60 + 40 - 20 && g3.j.olacak.plus === 0 && g3.j.alim === 1 && g3.j.iade === 2, g3.j);
  await sql("UPDATE hesap SET jeton = 3 WHERE kim = ?", A.kim); bak("bakıldıktan sonra jeton değiştiyse uygulanmaz", (await geri({ onay: g3.j.onay })).st === 400 && (await hak(A)).jeton === 3);
  const g4 = await geri({ no: A.no, gun: gun(5), ne: "hak" }); await geri({ onay: g4.j.onay }); await sql("UPDATE hesap SET jeton = jeton - 1 WHERE kim = ?", A.kim); bak("geri yüklemeden sonra jeton harcandıysa geri alma durur", (await geri({ al: g4.j.onay })).st === 400);
  const g5 = await geri({ no: A.no, gun: gun(3), ne: "hak" }); await sql("UPDATE ayar SET deger = replace(deger, '\"t\":', '\"t\":1,\"eski\":') WHERE ad = 'geri_onay'"); bak("onay 10 dakika sonra geçmez", /süresi/.test((await geri({ onay: g5.j.onay })).j.hata));
  const kotu = []; for (const g of [{ no: A.no, gun: gun(40), ne: "hak" }, { no: A.no, gun: "2026-13-45", ne: "hak" }, { no: A.no, gun: gun(-2), ne: "hak" }, { no: "0".repeat(20), gun: gun(1), ne: "hak" }, { no: A.no, gun: gun(1), ne: "hepsi" }, {}]) kotu.push((await geri(g)).st); bak("geçersiz istek kabul edilmez", kotu.every(s => s === 400), kotu);

  // --- Favoriler, kombinler, sohbetler ---
  const veri = async k => (await api("/uye/veri", null, k.o, "GET")).j, yaz = async (k, v) => { const s = await veri(k); return api("/uye/veri", { veri: v, taban: s.surum }, k.o, "PUT"); }, S = (id, g) => ({ id: "sohbet-" + id, t: id, at: g, g, m: [{ r: "k", t: id }], bil: {}, kb: null, ist: "" }), es = async (k, g) => (await api("/uye/sohbet", Object.assign({ surum: 0, yaz: [], sil: [], hepsi: 0 }, g), k.o)).j;
  await yaz(A, { like: ["u1", "u2"], kombinler: [{ id: "k1", slotlar: [] }] }); await es(A, { yaz: [S("bir", 1)] }); await D("an", [bas(2) - 1000], A.n);
  await yaz(A, { like: [] }); await yaz(A, { like: ["u9"] }); const e2 = await es(A, { surum: 1, sil: ["sohbet-bir"], yaz: [S("iki", 2)] }), v0 = await veri(A);
  const f1 = await geri({ no: A.no, gun: gun(2), ne: "veri" }); bak("favoriler: 1. adım şimdiki sayıları gösterir, değiştirmez", f1.j.simdi.urun === 1 && f1.j.simdi.sohbet === 1 && (await veri(A)).veri.like.join() === "u9", f1.j);
  const f2 = await geri({ onay: f1.j.onay }), v1 = await veri(A), e3 = await es(A, { surum: e2.surum }); bak("favoriler, kombinler ve sohbetler o güne döner; oturum sürer; telefonlar yeni sayar", f2.st === 200 && v1.veri.like.join() === "u1,u2" && v1.veri.kombinler.length === 1 && v1.surum > v0.surum && e3.surum > e2.surum && e3.yaz.map(s => s.id).join() === "sohbet-bir", [f2.j, v1, e3]);
  bak("eski sürümle yazan telefon ezemez, önce birleştirir", (await api("/uye/veri", { veri: { like: ["u9"] }, taban: v0.surum }, A.o, "PUT")).st === 409);
  const f3 = await geri({ al: f1.j.onay }), v2 = await veri(A); bak("geri alınca önceki hâl gelir", f3.st === 200 && v2.veri.like.join() === "u9" && v2.surum > v1.surum, [f3.j, v2]);
  await yaz(B, { like: ["b1"] }); const f4 = await geri({ no: B.no, gun: gun(2), ne: "veri" }), f5 = await geri({ onay: f4.j.onay }), v3 = await veri(B); bak("o tarihte kaydı olmayan üyede hiçbir şey değişmez", f5.st === 400 && v3.veri.like.join() === "b1", [f5.j, v3]);
  await api("/uye/sil", {}, A.o); bak("hesap silinince günlük kayıtları silinir, geri yüklenemez", !(await sql("SELECT 1 x FROM hesap_gun WHERE kim = ?", A.kim)).length && !(await sql("SELECT 1 x FROM geri WHERE kim = ?", A.kim)).length && (await geri({ no: A.no, gun: gun(2), ne: "veri" })).st === 400);

  // --- Saklama ve kendiliğinden deneme ---
  for (const n of [50, 40, 35, 10]) { await sql("UPDATE hesap SET jeton = ? WHERE kim = ?", n, B.kim); await D("yedekT", [bas(n) + 60e3]); } await D("yedekT", [Date.now()]); const k = (await sql("SELECT gun FROM hesap_gun WHERE kim = ? ORDER BY gun", B.kim)).map(r => r.gun); bak("30 günden eskilerin yalnız sonuncusu kalır", k.includes(gun(35)) && k.includes(gun(10)) && !k.includes(gun(40)) && !k.includes(gun(50)), k);
  const DK = 6e4, t0 = Date.now(), genel = async () => (await yon("genel")).j.geri, acik = async () => (await (await fetch(U + "/saglik")).json()).geri;
  const a1 = await D("tik", [t0]), a2 = await D("tik", [t0 + 5 * DK]), G0 = await genel(), a3 = await D("tik", [t0 + 30 * DK]), a4 = await D("tik", [t0 + 60 * DK]), G = await genel();
  bak("kendi denemesi: iki uyanışta; eski hâl gelir, geri alınır; sonucu yönetimde ve sağlık adresinde; hafta dolmadan yinelenmez", a1 === null && a2 === null && !G0 && a3 && a3.ok && a4 === null && G.ok && (await acik()).ok, [a1, a2, G0, a3, a4, G]);
  await D("tik", [t0 + 8 * GUN]); await D("bozuk", [1]); const d3 = await D("tik", [t0 + 8 * GUN + 30 * DK]); await D("bozuk", [0]);
  bak("deneme tutmazsa nedeni yazılır", d3 && !d3.ok && /^dönüş: eski hâl gelmedi \(son hâl duruyor\)/.test(d3.hata) && (await genel()).ok === false && /son hâl/.test((await acik()).hata), d3);
} catch (e) { bak("test çalıştı", false, String(e && e.stack || e)); }
await mf.dispose(); console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
