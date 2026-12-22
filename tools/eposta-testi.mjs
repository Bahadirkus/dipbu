/* Teslimat e-postasını doğrulamanın sunucu testi (api/eposta.js): gerçek Worker kodu, sahte posta; kimseye e-posta gitmez.
       npm i --no-save miniflare@4 && node tools/eposta-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), API = path.join(path.dirname(fileURLToPath(import.meta.url)), "../api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
// Giriş modülü: Worker'ın aynısı, yalnızca EMAIL sahte; /__posta giden iletileri verir, "hata-<kod>@" adresi o hatayı üretir
const GIRIS = `import w from "./worker.js"; export * from "./worker.js"; const P = [];
export default { async fetch(q, env, ctx) { if (new URL(q.url).pathname === "/__posta") return Response.json(P);
  return w.fetch(q, q.headers.get("x-postasiz") ? env : Object.assign({}, env, { EMAIL: { send: async m => { const h = /^hata-(.+)@/.exec(m.to); if (h) throw Object.assign(new Error("x"), { code: h[1].toUpperCase() }); P.push(m); return { messageId: "1" }; } } }), ctx); } };`;
const mf = new MF.Miniflare({ modules: [{ type: "ESModule", path: path.join(API, "__giris.js"), contents: GIRIS }].concat(fs.readdirSync(API).filter(f => f.endsWith(".js")).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") }))),
  modulesRoot: API, compatibilityDate: "2026-08-01", port: 0, outboundService: async () => new Response("{}", { status: 599 }),
  durableObjects: { DOGRULA: { className: "Dogrula", useSQLite: true } } });
const U = String(await mf.ready).replace(/\/$/, "");
const api = async (yol, g, b) => { const r = await fetch(U + "/eposta/" + yol, { method: "POST", headers: Object.assign({ origin: "https://dipbu.app", "content-type": "application/json", "x-dipbu-cihaz": "cihaz-0123456789abcdef" }, b), body: JSON.stringify(g) }); return { st: r.status, j: await r.json().catch(() => ({})) }; };
const posta = async () => (await fetch(U + "/__posta")).json(), kodu = m => (/(\d{6})/.exec(m.subject) || [])[1];
try {
  const e = "ali@ornek.com", r1 = await api("kod", { eposta: " Ali@Ornek.com " }), p1 = await posta(), k = kodu(p1[0]);
  bak("kod yazılan adrese gider", r1.st === 200 && r1.j.ok && p1.length === 1 && p1[0].to === e && /^\d{6}$/.test(k) && p1[0].text.includes(k), [r1, p1]);
  bak("yanıtta kod yazmaz", !JSON.stringify(r1.j).includes(k));
  const r2 = await api("kod", { eposta: e }); bak("bir dakika dolmadan ikinci kod gitmez, eskisi geçerlidir", r2.st === 200 && r2.j.onceki && r2.j.bekle > 0 && (await posta()).length === 1, r2);
  const yan = k === "000000" ? "111111" : "000000";
  bak("yanlış kod kabul edilmez", (await api("dogrula", { eposta: e, kod: yan })).st === 400);
  bak("kod başka adres için geçmez", (await api("dogrula", { eposta: "veli@ornek.com", kod: k })).st === 400);
  bak("doğru kod doğrular", (await api("dogrula", { eposta: e, kod: k })).j.ok === true);
  bak("kod ikinci kez kullanılamaz", (await api("dogrula", { eposta: e, kod: k })).st === 400);
  await api("kod", { eposta: "bes@ornek.com" }); const k5 = kodu((await posta())[1]), y5 = k5 === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) await api("dogrula", { eposta: "bes@ornek.com", kod: y5 });
  bak("5 yanlış denemeden sonra doğru kod da geçmez", /süresi doldu/.test((await api("dogrula", { eposta: "bes@ornek.com", kod: k5 })).j.hata));
  bak("Apple'ın gizli adresine kod gitmez", (await api("kod", { eposta: "x7@privaterelay.appleid.com" })).st === 400 && (await posta()).length === 2);
  bak("bozuk adres ve bozuk istek reddedilir", (await api("kod", { eposta: "ali@ornek" })).st === 400 && (await api("kod", null)).st === 400);
  bak("izinsiz kaynak 403", (await api("kod", { eposta: e }, { origin: "https://ornek.com" })).st === 403);
  bak("posta hizmeti hazır değilse kapali döner", (await api("kod", { eposta: "hata-e_sender_domain_not_available@ornek.com" })).j.kapali === true);
  bak("posta bağlı değilse kapali döner", (await api("kod", { eposta: "a1@ornek.com" }, { "x-postasiz": "1" })).j.kapali === true);
  bak("ulaşılamayan adreste adres denetletilir", /Adresi kontrol et/.test((await api("kod", { eposta: "hata-e_delivery_failed@ornek.com" })).j.hata));
  { const g = "hata-e_internal_server_error@ornek.com", a = await api("kod", { eposta: g }), b = await api("kod", { eposta: g }); bak("gönderilemeyen kod 'gönderildi' sayılmaz, hemen yeniden denenir", a.st === 502 && b.st === 502, [a, b]); }
  let son; for (let i = 0; i < 9; i++) son = await api("kod", { eposta: "cok" + i + "@ornek.com" });
  bak("aynı cihaz günde en çok 10 kod ister", son.st === 429 && (await posta()).length < 11, [son, (await posta()).length]);
} finally { await mf.dispose(); }
console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
