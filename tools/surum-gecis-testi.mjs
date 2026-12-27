/* Sürüm geçişi: üye, jeton ve Plus kayıtları API sürümü değişince aynen okunuyor mu (ileri ve geri).
   Önceki sürümün gerçek kodu kayıtları yazar, yeni kod aynı dosyaları açar; sonra yeni kodun yazdıkları önceki sürümle açılır
   (geri dönüş: .github/workflows/api-geri.yml). Ağa çıkmaz; mağaza ve Google/Apple sahtedir.
       npm i --no-save miniflare@4 && node tools/surum-gecis-testi.mjs [önceki commit]     (verilmezse HEAD^1: main'de bir önceki yayın) */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto"; import { execFileSync } from "node:child_process";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), API = path.join(KOK, "api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "\n" + JSON.stringify(ay))); };
const G = fs.mkdtempSync(path.join(os.tmpdir(), "surum-")), ESKI = path.join(G, "api"), DEPO = path.join(G, "depo"), ref = process.argv[2] || "HEAD^1", GUN = 864e5;
const git = (...a) => execFileSync("git", ["-C", KOK, ...a], { maxBuffer: 1e8 });
fs.mkdirSync(ESKI); for (const f of git("ls-tree", "--name-only", ref, "api/").toString().trim().split("\n").filter(f => f.endsWith(".js"))) fs.writeFileSync(path.join(G, f), git("show", ref + ":" + f));
console.log("önceki sürüm: " + git("log", "-1", "--format=%h %s", ref).toString().trim());

const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const belge = (s, sub) => { const t = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: s === "apple" ? "https://appleid.apple.com" : "https://accounts.google.com", aud: s === "apple" ? "app.dipbu" : "gaud", sub, email: sub + "@ornek.com", email_verified: true, iat: t, exp: t + 3000 }); return g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url"); };
const disari = req => /oauth2\/v3\/certs|auth\/keys/.test(req.url) ? Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] }) : new Response("{}", { status: 599 });
const SINIF = [["UYE", "UyeT"], ["MANKEN", "Manken"], ["DEFTER", "DefterT"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"], ["DOGRULA", "Dogrula"]];
async function ac(klasor, is) {
  const js = fs.readdirSync(klasor).filter(f => f.endsWith(".js"));
  const mf = new MF.Miniflare({ name: "dipbu", modules: [{ type: "ESModule", path: path.join(klasor, "__t.js"), contents: `import W, { Uye, Manken, Defter, Avatar, Bildirim, Dogrula } from "./worker.js"; export { Manken, Avatar, Bildirim, Dogrula };
export class UyeT extends Uye { async depoT() { return Object.fromEntries(await this.ctx.storage.list()); } }
export class DefterT extends Defter { sqlT(s) { return this.ctx.storage.sql.exec(s).toArray(); } }
export default { async fetch(r, env, ctx) { if (new URL(r.url).pathname !== "/__t") return W.fetch(r, env, ctx); const g = await r.json(), B = env[g.b], N = B.get(B.idFromName(g.n)); return Response.json({ r: (await N[g.m](...(g.a || []))) ?? null }); } };` },
    ...js.map(f => ({ type: "ESModule", path: path.join(klasor, f), contents: fs.readFileSync(path.join(klasor, f), "utf8") }))], modulesRoot: klasor, compatibilityDate: "2026-08-01", outboundService: disari, durableObjectsPersist: DEPO,
    durableObjects: Object.fromEntries(SINIF.map(([a, c]) => [a, { className: c, useSQLite: true }])), bindings: { GOOGLE_AUD: "gaud", APPLE_AUD: "app.dipbu", GIRISSIZ_HAFTA: "0" } });
  const U = String(await mf.ready).replace(/\/$/, "");
  const api = async (yol, g, o, y) => { const r = await fetch(U + yol, { method: y || "POST", headers: Object.assign({ origin: "https://dipbu.app", "content-type": "application/json" }, o ? { authorization: "Bearer " + o } : {}), body: g ? JSON.stringify(g) : undefined }); return { st: r.status, j: await r.json().catch(() => null) }; };
  const T = async (b, n, m, ...a) => { const r = await fetch(U + "/__t", { method: "POST", body: JSON.stringify({ b, n, m, a }) }); if (!r.ok) throw new Error(m + ": " + (await r.text()).slice(0, 300)); return (await r.json()).r; };
  try { return await is({ api, U: (k, m, ...a) => T("UYE", k, m, ...a), D: (m, ...a) => T("DEFTER", "defter", m, ...a) }); } finally { await mf.dispose(); }
}
const oturum = {}, KISI = ["google:ayse", "apple:ali", "google:eski", "google:bos"];
// Kayıtların bütünü: sunucudaki ham satırlar ve kişinin uygulamada gördüğü. Sonradan eklenen sütunlar karşılaştırılmaz (alan: ilk sürümün sütunları)
const TABLO = ["hesap", "satin", "satin_ek", "kullanim", "kod", "cihaz", "fiyat"]; let alan = null, hakAlan = null;   // hakAlan: ilk sürümün /hak/durum alanları (sonradan eklenen alan sayılmaz, kaybolan alan hatadır)
async function resim({ api, U, D }) {
  const o = { ham: {}, uye: {}, gorunen: {} };
  if (!alan) { alan = {}; for (const t of TABLO) alan[t] = (await D("sqlT", `SELECT name FROM pragma_table_info('${t}')`)).map(r => r.name).filter(a => a !== "son"); }
  for (const t of TABLO) o.ham[t] = await D("sqlT", `SELECT ${alan[t].join(", ")} FROM ${t} ORDER BY 1, 2, 3`);
  for (const k of KISI) { const d = await U(k, "depoT"); o.uye[k] = { profil: d.profil, veri: d.veri, surum: d.surum, sohbetV: d.sohbetV };
    if (!oturum[k]) continue; const v = await api("/uye/veri", null, oturum[k], "GET"), h = await api("/hak/durum", null, oturum[k], "GET"), s = await api("/uye/sohbet", { surum: 0, yaz: [], sil: [] }, oturum[k]); if (v.j) delete v.j.oturum; if (h.j) { hakAlan = hakAlan || Object.keys(h.j); h.j = Object.fromEntries(hakAlan.map(a => [a, h.j[a] === undefined ? "YOK" : h.j[a]])); } o.gorunen[k] = { veri: v, hak: h, sohbet: s }; }
  return o;
}
const ayni = (ad, a, b) => { const f = []; for (const u of Object.keys(a)) for (const k of new Set([...Object.keys(a[u]), ...Object.keys(b[u])])) if (JSON.stringify(a[u][k]) !== JSON.stringify(b[u][k])) f.push({ yer: u + "/" + k, once: a[u][k], sonra: b[u][k] }); bak(ad, !f.length, f); };
const satir = (r, kim) => r.ham.hesap.find(h => h.kim === "u:" + kim) || {};

let A, B; const t0 = Date.now(), yil = t0 + 300 * GUN;
try {
  await ac(ESKI, async o => { const { api, D } = o;
    for (const k of KISI) { const [s, sub] = k.split(":"), r = await api("/uye/giris", { saglayici: s, token: belge(s, sub), kod: "x" }); oturum[k] = r.j.oturum; }
    await api("/uye/veri", { veri: { like: ["a", "b"], fav: ["koton"], kombinler: [{ id: "k1", ad: "Kış" }], kisiler: [{ id: "p1", ad: "Ayşe", boy: 170 }] }, taban: 0 }, oturum["google:ayse"], "PUT");
    await api("/uye/sohbet", { surum: 0, yaz: [{ id: "sohbet-1", t: "mont", g: t0, at: t0, m: [{ r: "k", t: "mont" }], bil: {}, kb: null, ist: "" }], sil: [] }, oturum["google:ayse"]);
    const K = await D("sqlT", "SELECT kim FROM hesap WHERE kim LIKE 'u:%'"); bak("önceki sürümde 4 üye yazıldı", K.length === 4 && K.some(r => r.kim === "u:google:ayse"), K);
    const al = (kim, s) => D("satinUygula", "u:" + kim, Object.assign({ platform: "ios", ortam: "Production", para: "TRY" }, s));
    await al("google:ayse", { id: "p1", asil: "p1", urun: "plus_yillik", bitis: yil, tutar: 699 }); await al("google:ayse", { id: "j1", urun: "jeton_40", tutar: 89 }); await al("google:ayse", { id: "j2", urun: "jeton_20", tutar: 49 }); await al("google:ayse", { id: "j2", urun: "jeton_20", iade: true });
    await al("apple:ali", { id: "j3", urun: "jeton_60", tutar: 119 }); await al("apple:ali", { id: "p2", asil: "p2", urun: "plus_aylik", bitis: t0 + 20 * GUN, tutar: 99 }); await al("apple:ali", { id: "p2", asil: "p2", urun: "plus_aylik", iade: true });
    await D("kodEkle", "INFL", 20, 20); await D("davet", "u:google:eski", "INFL"); await D("sinirsizAc", "u:google:bos");
    for (let i = 0; i < 5; i++) await D("al", "u:apple:ali", "manken"); await D("al", "u:google:eski", "manken");
    A = await resim(o);
    bak("deneme verisi dolu: jeton, Plus, iade, kupon, kullanım, favori, sohbet", satir(A, "google:ayse").jeton === 40 && satir(A, "google:ayse").plus_bitis === yil && satir(A, "apple:ali").jeton > 0 && satir(A, "apple:ali").jeton < 60 && satir(A, "google:eski").hediye > 0 && satir(A, "google:bos").sinirsiz === 1 && A.ham.kullanim.length >= 2 && A.gorunen["google:ayse"].hak.j.plus === true && A.gorunen["google:ayse"].veri.j.veri.like.length === 2 && A.gorunen["google:ayse"].sohbet.j.yaz.length === 1, A);
  });
  await ac(API, async o => { const { D } = o;
    ayni("yeni sürüm: üye, jeton, Plus, satın alma ve sohbet kayıtları aynen okunur; eski oturum geçerli", A, await resim(o));
    await D("temizle"); ayni("yeni sürümün günlük bakımı üye kayıtlarını değiştirmez", A, await resim(o));
    await D("satinUygula", "u:google:ayse", { id: "j2", urun: "jeton_20", iade: true }); await D("satinUygula", "u:google:ayse", { id: "p1", asil: "p1", urun: "plus_yillik", bitis: yil, tutar: 699, platform: "ios", ortam: "Production", para: "TRY" });
    const r = await resim(o); bak("önceki sürümde işlenmiş iade ve satın alma yeniden bildirilince jeton ve Plus değişmez", satir(r, "google:ayse").jeton === 40 && satir(r, "google:ayse").plus_bitis === yil, satir(r, "google:ayse"));
    await D("satinUygula", "u:google:eski", { id: "j9", urun: "jeton_20", tutar: 49, platform: "ios", ortam: "Production", para: "TRY" }); await D("al", "u:apple:ali", "manken");
    KISI.push("google:yeni"); oturum["google:yeni"] = (await o.api("/uye/giris", { saglayici: "google", token: belge("google", "yeni") })).j.oturum;
    B = await resim(o); bak("yeni sürümde alınan 20 jeton eski üyeye eklenir", satir(B, "google:eski").jeton === satir(A, "google:eski").jeton + 20, satir(B, "google:eski"));
  });
  await ac(ESKI, async o => ayni("geri dönüş: önceki sürüm, yeni sürümün yazdığı kayıtları ve oturumu aynen okur", B, await resim(o)));
} finally { fs.rmSync(G, { recursive: true, force: true }); }
console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
