/* Uçtan uca: gerçek Worker kodu (api/) miniflare'de, gerçek görsel dönüşümleriyle; yapay zekâ çağrıları Cloudflare'e gider (SAHTE=<jpg> ise gitmez).
   node gercek.mjs <işler.json> <çıktı klasörü>   işler: [{ ad, cins, boy, kilo, kareler: [jpg yolu ×3-4], kombinler: [[ürün, …], …] }] */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { createRequire } from "node:module";
const gerek = createRequire(import.meta.url), { Miniflare } = gerek("miniflare"), sharp = gerek("sharp"), API = path.join(import.meta.dirname, "../../api"), [, , IS, CIKTI] = process.argv, { CF_HESAP, CF_TOKEN, SAHTE } = process.env;
fs.mkdirSync(CIKTI, { recursive: true });
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"); let no = 0, usd = 0;
const disari = async req => {
  const u = new URL(req.url);
  if (u.pathname.includes("/oauth2/v3/certs")) return Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] });
  if (u.pathname === "/_ciz") { const g = await req.json(); return new Response(await sharp(Buffer.from(g.z, "base64")).composite(g.l.map(x => ({ input: Buffer.from(x.v, "base64"), left: x.left, top: x.top }))).jpeg({ quality: 88 }).toBuffer()); }
  if (u.pathname === "/_kirp") { const g = await req.json(), b = Buffer.from(g.v, "base64"), m = await sharp(b).metadata(), t = { top: 0, bottom: 0, left: 0, right: 0, ...g.t };
    return new Response(await sharp(b).extract({ left: t.left, top: t.top, width: m.width - t.left - t.right, height: m.height - t.top - t.bottom }).flop(!!g.f).png().toBuffer()); }
  if (u.hostname === "ai.yerel") {
    const veri = Buffer.from(await req.arrayBuffer()), ct = req.headers.get("content-type"), model = u.pathname.slice(1);
    if (SAHTE) { const f = await new Response(veri, { headers: { "content-type": ct } }).formData(), n = no++; fs.writeFileSync(`${CIKTI}/i${n}.txt`, model + "\n" + f.get("width") + "x" + f.get("height") + "\n" + f.get("prompt"));
      for (let i = 0; f.get("input_image_" + i); i++) fs.writeFileSync(`${CIKTI}/i${n}_${i}.jpg`, Buffer.from(await f.get("input_image_" + i).arrayBuffer())); return Response.json({ image: fs.readFileSync(SAHTE).toString("base64") }); }
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_HESAP}/ai/run/${model}`, { method: "POST", headers: { authorization: "Bearer " + CF_TOKEN, "content-type": ct }, body: veri }), j = await r.json().catch(() => ({}));
    return j.result ? Response.json(j.result) : new Response(JSON.stringify(j.errors || r.status), { status: 500 });
  }
  if (SAHTE && /cdn|gorsel|puma|hatemoglu/.test(u.href)) return new Response(fs.readFileSync(SAHTE), { headers: { "content-type": "image/jpeg" } });
  const h = {}; for (const k of ["user-agent", "accept", "accept-language", "referer"]) if (req.headers.get(k)) h[k] = req.headers.get(k);
  const r = await fetch(req.url, { headers: h }); return new Response(await r.arrayBuffer(), { status: r.status, headers: { "content-type": r.headers.get("content-type") || "" } });
};
const giris = { type: "ESModule", path: path.join(API, "__g.js"), contents: `
import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Uye, Defter, Bildirim };
const AI = { async run(m, o) { const r = await fetch("https://ai.yerel/" + m, { method: "POST", headers: { "content-type": o.multipart.contentType }, body: await new Response(o.multipart.body).arrayBuffer() }); if (!r.ok) throw new Error(await r.text()); return r.json(); } };
/* miniflare'in yerel görsel dönüşümünde draw, flip ve trim çalışmıyor (sessizce atlanıyor): ikisi burada tamamlanır (Cloudflare'de gerek yok) */
const b6 = u => { let t = ""; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); }, bayt = async r => new Uint8Array(await r.arrayBuffer());
const IM = I => ({ info: x => I.info(x), input: x => { let L = [], K = []; const o = { transform: k => { K.push(k); return o; },
  draw: (y, k) => { L.push([y, k]); return o; }, output: async k => {
    let v0 = x; for (const { trim, flip } of K) if (trim) v0 = await bayt(await fetch("https://ai.yerel/_kirp", { method: "POST", body: JSON.stringify({ v: b6(await bayt(new Response(v0))), t: trim, f: flip === "h" }) }));
    let h = I.input(v0 instanceof Uint8Array ? new Response(v0).body : v0); for (const { trim, flip, ...q } of K) h = h.transform(q);
    if (!L.length) return h.output(k); const z = b6(await bayt((await h.output({ format: "image/png" })).response())), l = [];
    for (const [y, q] of L) l.push({ v: b6(await bayt((await y.output({ format: "image/png" })).response())), ...q });
    const v = await bayt(await fetch("https://ai.yerel/_ciz", { method: "POST", body: JSON.stringify({ z, l }) })); return { response: () => new Response(v) }; } }; return o; } });
const E = env => new Proxy(env, { get: (t, k) => k === "AI" ? AI : k === "IMAGES" ? IM(t.IMAGES) : t[k] });
export class MankenT extends Manken { constructor(c, e) { super(c, E(e)); } }
export class AvatarT extends Avatar { constructor(c, e) { super(c, E(e)); } }
export default { fetch: (r, env, ctx) => W.fetch(r, E(env), ctx) };` };
const mf = new Miniflare({ modules: [giris, ...fs.readdirSync(API).filter(f => f.endsWith(".js")).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") }))], modulesRoot: API, compatibilityDate: "2026-08-01", outboundService: disari, images: { binding: "IMAGES" },
  durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "MankenT"], ["DEFTER", "Defter"], ["AVATAR", "AvatarT"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { GOOGLE_AUD: "gaud", APPLE_AUD: "", INCELEME_EPOSTA: "test@dipbu.app", GIRISSIZ_HAFTA: "0", MANKEN_GUNLUK: "500", MANKEN_AKSESUAR: "", MANKEN_AKS_EN_COK: "0" } });
const KOK = String(await mf.ready).replace(/\/$/, "");
const api = async (yol, g, o, c) => { const r = await fetch(KOK + yol, { method: "POST", headers: { origin: "https://dipbu.app", "content-type": "application/json", "x-dipbu-cihaz": c, ...(o ? { authorization: "Bearer " + o } : {}) }, body: JSON.stringify(g) }); return r.json(); };
const al = async (u, y) => fs.writeFileSync(y, Buffer.from(await (await fetch(KOK + new URL(u).pathname)).arrayBuffer()));
const bir = async x => {
  const s = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: "https://accounts.google.com", aud: "gaud", sub: x.ad, email: "test@dipbu.app", email_verified: true, name: x.ad, iat: s, exp: s + 3000 }), c = (x.ad + "-cihaz-0000000000000000").slice(0, 24);
  const o = (await api("/uye/giris", { saglayici: "google", token: g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url") }, null, c)).oturum;
  const av = await api("/avatar", { kisi: "ben", cins: x.cins, boy: x.boy, kilo: x.kilo, kareler: x.kareler.map(y => "data:image/jpeg;base64," + fs.readFileSync(y).toString("base64")) }, o, c);
  if (!av.adaylar) { console.log(x.ad, "avatar yok", JSON.stringify(av)); return; }
  await Promise.all(av.adaylar.map((u, i) => al(u, `${CIKTI}/${x.ad}_${"AB"[i]}.jpg`)));
  // manken: aynı kombinler uygulamanın kendi mankeninde de çizilir (Mankende gör)
  if (x.manken) for (const [i, urunler] of x.kombinler.entries()) { const r = await api("/manken", { cins: x.cins, urunler }, o, c); if (r.resim) await al(r.resim, `${CIKTI}/${x.ad}_M${i}.jpg`); else console.log(x.ad, "manken", i, JSON.stringify(r).slice(0, 200)); }
  await api("/avatar/sec", { kisi: "ben", aday: x.aday ?? 1 }, o, c);
  for (const [i, urunler] of x.kombinler.entries()) { const r = await api("/manken", { cins: x.cins, avatar: "ben", urunler }, o, c); if (r.resim) await al(r.resim, `${CIKTI}/${x.ad}_K${i}.jpg`); else console.log(x.ad, "kombin", i, JSON.stringify(r).slice(0, 200)); }
};
await Promise.all(JSON.parse(fs.readFileSync(IS, "utf8")).map(x => bir(x).catch(e => console.log(x.ad, String(e))))); await mf.dispose(); process.exit(0);
