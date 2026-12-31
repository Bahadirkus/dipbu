/* Bağlantıyla açılan video (api/dosya.js): adresi bilmeyen açamaz, anahtarsız yazılamaz, Range doğru. Gerçek Worker kodu, ağa çıkmaz.
       npm i --no-save miniflare@4 && node tools/dosya-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), API = path.join(path.dirname(fileURLToPath(import.meta.url)), "../api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = [], bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const r = () => crypto.randomBytes(16).toString("hex"), oz = x => crypto.createHash("sha256").update(x).digest("hex"), A = r(), Y = r();
const mf = new MF.Miniflare({ modules: fs.readdirSync(API).filter(f => f.endsWith(".js")).sort((a, b) => (b === "worker.js") - (a === "worker.js")).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") })),
  modulesRoot: API, compatibilityDate: "2026-08-01", port: 0, outboundService: () => new Response("", { status: 503 }),
  durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "Manken"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { GOOGLE_AUD: "g", APPLE_AUD: "", DOSYA_ADRES: oz(A), DOSYA_YAZ: oz(Y) } });
try {
  const U = String(await mf.ready).replace(/\/$/, ""), V = crypto.randomBytes(5154728), yol = U + "/dosya/" + A + ".mp4";
  const al = async (h, y = yol, method = "GET") => { const c = await fetch(y, { method, headers: h || {} }); return { st: c.status, h: c.headers, v: Buffer.from(await c.arrayBuffer()) }; }, yaz = (v, k, y = yol) => fetch(y, { method: "PUT", body: v, headers: k ? { "x-dipbu-dosya": k } : {} }).then(c => c.status);
  bak("yüklenmeden 404", (await al()).st === 404);
  bak("anahtarsız ve yanlış anahtarla yazılamaz", await yaz("deneme") === 404 && await yaz("deneme", r()) === 404 && (await al()).st === 404);
  bak("anahtarla yazılır", await yaz(V, Y) === 204);
  const t = await al(); bak("bütünü aynen gelir, video/mp4, dizine alınmaz", t.st === 200 && t.v.equals(V) && t.h.get("content-type") === "video/mp4" && /noindex/.test(t.h.get("x-robots-tag")) && t.h.get("accept-ranges") === "bytes", t.st);
  bak("yanlış ve eksik adres 404", (await al(0, U + "/dosya/" + r() + ".mp4")).st === 404 && (await al(0, U + "/dosya/" + A)).st === 404 && (await al(0, U + "/dosya/")).st === 404);
  for (const [h, a, b] of [["0-1", 0, 1], ["1048570-2097160", 1048570, 2097160], ["5154000-", 5154000, V.length - 1], ["-500", V.length - 500, V.length - 1], ["0-99999999", 0, V.length - 1]]) { const c = await al({ range: "bytes=" + h }); bak("parça " + h, c.st === 206 && c.v.equals(V.subarray(a, b + 1)) && c.h.get("content-range") === `bytes ${a}-${b}/${V.length}`, [c.st, c.v.length, c.h.get("content-range")]); }
  bak("boyu aşan parça 416", (await al({ range: "bytes=99999999-" })).st === 416);
  const hd = await al(0, yol, "HEAD"); bak("HEAD boyu söyler", hd.st === 200 && hd.h.get("content-length") === String(V.length));
  const K = crypto.randomBytes(3000); bak("yenisi eskisinin yerine geçer", await yaz(K, Y) === 204 && (await al()).v.equals(K));
  bak("boş yükleme siler", await yaz(Buffer.alloc(0), Y) === 204 && (await al()).st === 404);
  bak("30 MB üstü alınmaz", await yaz(Buffer.alloc((30 << 20) + 1), Y) === 413);
} catch (e) { bak("beklenmeyen hata: " + ((e && e.stack) || e), false); } finally { await mf.dispose(); }
console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
