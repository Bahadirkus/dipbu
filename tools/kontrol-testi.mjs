/* Mankende gör / Kendinde gör'de çizim sonrası kontrol (api/kontrol.js, api/manken.js olustur): uymayan görsel yeniden çizilir, son deneme üst
   modelle; o da uymazsa görsel gösterilmez, hak düşmez. Sahte modelle; ağa çıkmaz, ücret yok.
       npm i --no-save miniflare@4 && node tools/kontrol-testi.mjs      (miniflare yoksa yalnız kurallar denenir) */
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
import * as K from "../api/kontrol.js";  import { encode } from "../api/jpeg.js";
const require = createRequire(import.meta.url), KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), oku = (...p) => fs.readFileSync(path.join(KOK, ...p), "utf8");
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const sw = { rol: "ust", k: "sweat", ad: "Sweatshirt" }, T = o => ({ collar: "green", shoulder_top: "white", upper_arm: "green", forearm: "white", cuffs: "white", chest: "white", belly: "white", hem: "white", sleeve: "long", front: "closed pullover", pattern: "color blocks", graphic: "small logo", ...o });
const f = (b, u = sw, r = ["ust"], a = T()) => (K.fark(u, r, a, T(b)) || ["?"]).join();
bak("kontrol: aynı parça ve yakın renk uyar", !f({}) && !f({ chest: "cream", collar: "olive" }));
bak("kontrol: yanlış yere taşan renk yakalanır (Koton: yeşil omza ya da eteğe taşar)", f({ shoulder_top: "green" }) === "shoulder_top" && f({ hem: "green", cuffs: "green" }) === "cuffs,hem");
bak("kontrol: kapama, kol boyu ve büyük baskı farkı yakalanır, görünmeyen alan sayılmaz", f({ front: "full zip" }) === "front" && f({ sleeve: "short" }) === "sleeve" && !f({ graphic: "large graphic" }) && f({ graphic: "none", pattern: "plain" }, sw, ["ust"], T({ graphic: "large graphic", pattern: "plain" })) === "graphic" && !f({ cuffs: "none", front: "not visible" }));
const cek = { rol: "ceket", k: "ceket", ad: "Ceket" };
bak("kontrol: iki renkli ya da listede olmayan cevap, desenli kumaşın rengi, astar ve gömlek manşeti yanlış saymaz", !f({ chest: "white, green" }) && !f({ chest: "color blocks" }) && !f({ chest: "red", pattern: "floral" }) && !f({ collar: "black" }, cek, ["ceket"]) && !f({ cuffs: "black" }, cek, ["ceket"]) && f({ collar: "black", hem: "black" }, cek, ["ceket"]) === "collar,hem");
bak("kontrol: dik yakalı mont kapüşonlu sanılırsa görsel elenmez", !f({ hood: "no" }, { rol: "dis", k: "mont", ad: "Bej Outdoor Mont" }, ["dis"], T({ hood: "yes" })) && !f({ hood: "yes" }, { rol: "dis", k: "mont", ad: "Kapüşonlu Mont" }, ["dis"], T({ hood: "no" })));
{ const A = kind => ({ waistband: "blue", thigh: "blue", side: "none", lower_leg: "blue", hem: "blue", kind, length: "ankle", pattern: "plain" }), g = (ad, x, y) => (K.fark({ rol: "alt", k: "pantolon", ad }, ["ust", "alt"], A(x), A(y)) || ["?"]).join();
  bak("kontrol: yakın çekim jean şort sanılırsa görsel elenmez; jean şort çizilirse ya da şort uzun çizilirse yakalanır", !g("501 Erkek Mavi Jean", "shorts", "jeans") && g("501 Erkek Mavi Jean", "jeans", "shorts") === "kind" && g("Jean Şort", "shorts", "jeans") === "kind"); }
bak("kontrol: desenli kazağın deseni büyük baskı sanılırsa görsel elenmez, düz tişörtte kaybolan baskı yakalanır", !f({ pattern: "other all-over print", graphic: "none" }, sw, ["ust"], T({ pattern: "other all-over print", graphic: "large graphic" })) && f({ pattern: "plain", graphic: "none" }, sw, ["ust"], T({ pattern: "plain", graphic: "large graphic" })) === "graphic");
bak("kontrol: montun kapüşonu ve boyu bakılır", f({ hood: "no", length: "hip" }, { rol: "dis", k: "mont", ad: "Kapüşonlu Mont" }, ["dis"], T({ hood: "yes", length: "knee" })) === "hood,length" && !f({ length: "hip" }, { rol: "dis", k: "mont" }, ["dis"], T({ length: "mid-thigh" })));
bak("kontrol: açık ceketin altındaki üst yalnız göğsünden okunur", !f({ shoulder_top: "green", sleeve: "short" }, sw, ["dis", "ust"]) && f({ chest: "red" }, sw, ["dis", "ust"]) === "chest" && /UNDER the open coat/.test(K.soru(sw, ["dis", "ust"], false)));
bak("kontrol: okunamayan cevap karar vermez", K.fark(sw, ["ust"], null, T()) === null && K.coz("anlamadım") === null && K.coz("```json\n{\"chest\":\"White\"}\n```").chest === "white");
bak("kontrol: hiçbir rolde görselin üst bölümü (yüz) modele gitmez", ["dis", "ceket", "ust", "alt", "tek", "takim", "ayak", "canta", "atki", "kemer", "bilinmeyen"].every(r => K.yer(r)[0] >= 0.17));

const { renkOlc, kaydi, acikKoyu } = await import("../api/renk.js");
const duz = (r, g, b) => { const d = new Uint8Array(200 * 240 * 4).fill(255); for (let y = 20; y < 220; y++) for (let x = 20; x < 180; x++) d.set([r, g, b, 255], (y * 200 + x) * 4); return { data: d, width: 200, height: 240 }; };
bak("renk: gri ceket kahve, kırmızı sweatshirt turuncu çizilirse yakalanır; aynı renk ve biraz açık ton yakalanmaz", kaydi(renkOlc(duz(98, 92, 95), duz(90, 65, 48), "ceket")) && kaydi(renkOlc(duz(190, 45, 35), duz(200, 95, 40), "ust")) && !kaydi(renkOlc(duz(30, 40, 80), duz(30, 40, 80), "ust")) && !kaydi(renkOlc(duz(90, 90, 92), duz(120, 120, 122), "ust")) && renkOlc(duz(1, 1, 1), duz(1, 1, 1), "canta") === null);
{ const f = (a, b, rol) => { const r = renkOlc(duz(...a), duz(...b), rol); return [kaydi(r), acikKoyu(r)].map(Number).join(""); };
  bak("renk: açık gri pantolon koyu gri çizilirse günün kombininde yakalanır, biraz koyusu yakalanmaz; kişinin görselinin kuralı aynı", f([124, 114, 115], [58, 57, 63], "alt") === "01" && f([124, 114, 115], [104, 98, 100], "alt") === "00", f([124, 114, 115], [58, 57, 63], "alt") + " " + f([124, 114, 115], [104, 98, 100], "alt")); }
const yalnizRenk = await K.kontrolEt([sw], async () => "u", async () => "g", async () => JSON.stringify(T()), 0, async () => true);
bak("renk: yalnız ton farkı ayrı yazılır (üst model de düzeltemezse görsel gösterilir)", JSON.stringify(yalnizRenk) === '[{"rol":"ust","ne":["renk"]}]', yalnizRenk);

let MF; try { MF = require("miniflare"); } catch (e) { console.log("  atlandı  sunucu akışı (miniflare yok)"); }
if (MF) {
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]), duz = (w, h) => Buffer.from(encode({ width: w, height: h, data: new Uint8Array(w * h * 4).fill(200) }, 80).data).toString("base64"), disari = async r => new URL(r.url).hostname.endsWith("mncdn.com") ? new Response(JPG, { headers: { "content-type": "image/jpeg" } }) : new Response("yok", { status: 599 });
  /* Sahte model. Ürün adı: IYI → ilk görsel uyar · IKI → ikincisi · UST → yalnız üst model · HIC → hiçbiri · BOZUK → kontrol modeli cevap vermez */
  const giris = { type: "ESModule", path: path.join(KOK, "api", "__k.js"), contents: `
import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Uye, Defter, Avatar, Bildirim };
const ac = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), G = ac("${duz(504, 504)}"), C = ac("${duz(576, 768)}"), S = { cizim: [], tohum: [], soru: 0, mod: "", donusum: 0 }, T = ${JSON.stringify({ ...T(), body: "clothed" })};
const IM = () => { const o = { transform: () => o, draw: () => o, output: async () => (S.donusum++, { response: () => new Response(G) }) }; return o; };
const AI = { async run(m, o) {
  if (o.multipart) { const F = await new Response(o.multipart.body, { headers: { "content-type": o.multipart.contentType } }).formData(); S.cizim.push(/9b/.test(m) ? "9" : "4"); S.tohum.push(F.get("seed")); return { image: btoa(C.reduce((a, x) => a + String.fromCharCode(x), "")) }; }
  S.soru++; const t = o.messages[0].content[0].text, usage = { prompt_tokens: 500, completion_tokens: 100 }; if (S.mod === "BOZUK") throw new Error("model yok");
  if (S.mod === "TAKILI" || S.mod === "YAVAS" && S.soru <= 4) await new Promise(k => setTimeout(k, 15000));
  const n = S.cizim.length, uyar = S.mod === "IYI" || S.mod === "YAVAS" || S.mod === "IKI" && n >= 2 || S.mod === "UST" && n >= 3;
  return { response: JSON.stringify(S.mod === "ACIK" && !/Shop photo/.test(t) ? { ...T, body: "naked" } : /Shop photo/.test(t) || uyar || S.mod === "ACIK" ? T : { ...T, shoulder_top: "green" }), usage }; } };
const E = env => new Proxy(env, { get: (t, k) => k === "AI" ? AI : k === "KONTROL" ? S.kip : k === "IMAGES" ? { input: IM, info: async () => ({ width: 768, height: 1024 }) } : t[k] });
export class MankenT extends Manken { constructor(c, e) { super(c, E(e)); } }
export default { async fetch(r, env, ctx) { const u = new URL(r.url); if (u.pathname === "/__k") { S.mod = u.searchParams.get("m"); S.kip = u.searchParams.get("kip"); S.cizim = []; S.tohum = []; S.soru = 0; S.donusum = 0; return new Response("{}"); } if (u.pathname === "/__s") return Response.json(S); return W.fetch(r, E(env), ctx); } };` };
  const mf = new MF.Miniflare({ modules: [giris, ...fs.readdirSync(path.join(KOK, "api")).filter(x => x.endsWith(".js")).map(ad => ({ type: "ESModule", path: path.join(KOK, "api", ad), contents: oku("api", ad) }))], modulesRoot: path.join(KOK, "api"), compatibilityDate: "2026-08-01", outboundService: disari,
    durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "MankenT"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])), bindings: { GIRISSIZ_HAFTA: "3", MANKEN_GUNLUK: "150", KONTROL_YEDEK_MS: "300", KONTROL_SURE_MS: "1200" } });
  try {
    const U = String(await mf.ready).replace(/\/$/, ""); let no = 0;
    const dene = async (m, kip = "1", ayni) => { await (await fetch(U + "/__k?m=" + m + "&kip=" + kip)).text(); if (!ayni) no += 2; const H = { origin: "https://dipbu.app", "content-type": "application/json", "x-dipbu-cihaz": "cihaz-0000000000000000" + String(100 + no) };
      const r = await fetch(U + "/manken", { method: "POST", headers: H, body: JSON.stringify({ cins: "erkek", urunler: [["Sweatshirt", "sweat", "ust"], ["Kot", "pantolon", "alt"]].map(([ad, k, rol], i) => ({ img: "https://x.mncdn.com/" + (no + i) + ".jpg", ad, k, rol })) }) }), j = await r.json(), s = await (await fetch(U + "/__s")).json(), h = await (await fetch(U + "/hak/durum", { headers: H })).json().catch(() => ({}));
      return { st: r.status, j, s, c: s.cizim.join(""), kalan: h.manken && h.manken.kalan }; };
    const isit = await dene("IYI"), a = await dene("IYI"); bak("uyan görsel tek çizimle verilir", a.st === 200 && a.j.resim && a.c === "4" && a.s.soru === 4, a);
    const b = await dene("IKI"); bak("uymayan görsel gösterilmeden yeniden çizilir, uyan verilir", b.st === 200 && b.j.resim && b.c === "44" && b.s.tohum[0] !== b.s.tohum[1], b);
    const c = await dene("UST"); bak("iki kez uymazsa son deneme üst modelle yapılır", c.st === 200 && c.c === "449", c);
    const d = await dene("HIC"); bak("hiçbiri uymazsa görsel gösterilmez, nedeni yazılır, hak düşmez", d.st === 503 && !d.j.resim && /doğru çizemedik\. Jetonun düşmedi/.test(d.j.hata) && d.c === "449" && d.kalan === a.kalan + 1, [d, a.kalan]);
    const e = await dene("HIC", "1", 1); bak("uymayan kombin hemen yeniden istenince baştan üç kez çizilmez", e.st === 503 && e.c === "" && e.kalan === d.kalan, e);
    const g = await dene("BOZUK"); bak("kontrol modeli cevap vermezse görsel bir kez daha sorulur, sonra gösterilmez; yeniden çizilmez, hak düşmez, yeniden denenebilir", g.st === 503 && !g.j.resim && g.c === "4" && /kontrol edemedik/.test(g.j.hata) && g.kalan === 3, g);
    let t0 = Date.now(); const y = await dene("YAVAS"), ys = Date.now() - t0; bak("kontrol modeli takılırsa aynı soru yeniden gönderilir, ilk gelen cevap kullanılır", y.st === 200 && y.c === "4" && y.s.soru === 8 && ys < 5000, [y, ys]);
    t0 = Date.now(); const z = await dene("TAKILI"), zs = Date.now() - t0; bak("kontrol modeli takılırsa en çok iki süre beklenir, görsel gösterilmez", z.st === 503 && z.c === "4" && zs < 9000, [z, zs]);
    const ac = await dene("ACIK"); bak("görselde açık vücut görülürse ürün uysa da hiçbir denemede gösterilmez", ac.st === 503 && !ac.j.resim && ac.c === "449" && /Jetonun düşmedi/.test(ac.j.hata), ac);
    { const H = { origin: "https://dipbu.app", "content-type": "application/json", "x-dipbu-cihaz": "cihaz-0000000000000000999" }, u = (ad, k, rol, n) => ({ img: "https://x.mncdn.com/i" + n + ".jpg", ad, k, rol }), r = await fetch(U + "/manken", { method: "POST", headers: H, body: JSON.stringify({ cins: "kadin", urunler: [u("Bikini Üstü", "bluz", "ust", 1), u("Bikini Altı", "pantolon", "alt", 2), u("Sütyen", "icgiyim", "ust", 3)] }) }); bak("bikini ve sütyen başka kategoriyle gönderilse de mankende çizilmez", r.status === 400, r.status); }
    const h = await dene("HIC", ""); bak("kontrol kapalıyken bugünkü akış: tek çizim, model sorusu yok", h.st === 200 && h.c === "4" && h.s.soru === 0, h);
    bak("kontrol yeni görsel küçültmesi harcamaz (Cloudflare aylık sınırı)", a.s.donusum === h.s.donusum && b.s.donusum === h.s.donusum, [a.s.donusum, b.s.donusum, h.s.donusum]);
    const i = await dene("HIC", "olc"); bak("yalnız ölçüm kipinde görsel verilir, yeniden çizilmez", i.st === 200 && i.c === "4" && i.s.soru === 4, i);
  } finally { await mf.dispose(); }
}
const kaldi = sonuc.filter(x => !x).length; console.log(kaldi ? kaldi + " test kaldı" : "hepsi geçti (" + sonuc.length + ")"); process.exit(kaldi ? 1 : 0);
