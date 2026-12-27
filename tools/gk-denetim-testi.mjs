/* Günün kombini görselinin denetimi (api/denetim.js, api/manken.js gkMankenUret): kıyas kuralları, sınırlı yeniden üretim, uymayan kombinin görselinin
   verilmemesi, masraf sınırı, yönetimden kaldırma. Sahte model ve sahte siteyle; ağa çıkmaz, ücret yok.
       npm i --no-save miniflare@4 && node tools/gk-denetim-testi.mjs      (miniflare yoksa yalnız kurallar denenir) */
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
import * as D from "../api/denetim.js";
const require = createRequire(import.meta.url), KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), oku = (...p) => fs.readFileSync(path.join(KOK, ...p), "utf8");
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const dis = { rol: "dis", k: "mont", tur: "coat", ad: "Kaşe Kaban" }, K = o => ({ color: "black", color2: "none", pattern: "plain", collar: "notched lapel", length: "hip", closure: "double-breasted buttons", sleeve: "long", ...o });
const f = (a, b, u = dis, p) => D.kiyas(u, a, b, p).join();
bak("kıyas: aynı parça uyar; yakın renk ve bir basamak boy uyar", !f(K(), K()) && !f(K({ color: "navy" }), K()) && !f(K({ length: "mid-thigh" }), K()));
bak("kıyas: yaka, boy, kapama, kol, renk, desen farkı yakalanır", f(K({ collar: "stand collar" }), K()) === "yaka" && f(K({ length: "knee" }), K()) === "boy" && f(K({ closure: "single-breasted buttons" }), K()) === "kapama" && f(K({ sleeve: "short" }), K()) === "kol" && f(K({ color: "camel" }), K()) === "renk" && f(K({ pattern: "checked" }), K()) === "desen");
bak("kıyas: okunamayan tarif uymuyor sayılır", f(null, K()) === "okunamadı" && D.tarifCoz(dis, "anlamadım") === null && D.tarifCoz(dis, JSON.stringify(K({ collar: "bilmem" }))) === null);
const DS = (color, color2) => K({ color, color2, pattern: "checked" }); bak("kıyas: desenli parçada iki renk de tutmalı (gri kareli gömlek yerine renkli kareli yakalanır)", f(DS("red", "blue"), DS("white", "light grey")) === "renk" && f(DS("white", "red"), DS("white", "light grey")) === "renk" && !f(DS("light grey", "white"), DS("white", "dark grey")));
const ay = { rol: "ayak", k: "bot" }, A = o => ({ color: "black", color2: "none", pattern: "plain", kind: "ankle boot", laces: "no", heel: "flat", ...o });
bak("kıyas: botun boyu yalnız pantolon altında önemsizdir; bağcık her zaman önemlidir", !f(A(), A({ kind: "tall boot" }), ay, true) && f(A(), A({ kind: "tall boot" }), ay, false) === "tür" && f(A(), A({ laces: "yes" }), ay, true) === "bağcık");
bak("ürün adı tarifi düzeltir", D.adDuzelt({ rol: "dis", ad: "Kadın Kruvaze Şal Yaka Kısa Kaşe Kaban" }, K({ closure: "zip", length: "knee" })).collar === "shawl collar" && D.adDuzelt({ rol: "dis", ad: "Kadın Dik Yaka Kaban" }, K()).collar === "stand collar" && D.adDuzelt({ rol: "dis", ad: "Kadın Kısa Kaban" }, K({ length: "knee" })).length === "hip" && D.adDuzelt({ rol: "dis", ad: "Kısa Kollu Ceket" }, K({ length: "knee" })).length === "knee");
const YOK = { "bag or bag strap": "no", scarf: "no", hat: "no", gloves: "no", "wristband or watch": "no", sunglasses: "no", necklace: "no", bags: 0 };
bak("fazla aksesuar yakalanır, kombindeki çanta sayılmaz", D.ekCoz({ ...YOK }, []).length === 0 && D.ekCoz({ ...YOK, "bag or bag strap": "yes" }, []).length === 1 && D.ekCoz({ ...YOK, "bag or bag strap": "yes" }, ["canta"]).length === 0 && D.ekCoz("bozuk", []) === null);
bak("çift çanta yakalanır; eski sürümün onayı yalnız çantalı kombinde geçersizdir", D.ekCoz({ ...YOK, "bag or bag strap": "yes", bags: 1 }, ["canta"]).length === 0 && D.ekCoz({ ...YOK, "bag or bag strap": "yes", bags: 2 }, ["canta"]).join() === "ikinci çanta" && !D.gecerli(1, ["ust", "canta"]) && D.gecerli(1, ["ust"]) && D.gecerli(undefined, ["ust"]) && D.gecerli(2, ["canta"]));
const B = { GK_DENETIM_USD: "0.15", GK_DENETIM_BAS: "2026-12-23", GK_DENETIM_BIT: "2027-01-23" };
bak("bütçe: dönem dışında ve sınır dolunca sıfır, güne yayılır, toplam sınırı aşmaz", D.butce(B, 0, "2026-12-22") === 0 && D.butce(B, 0, "2027-01-23") === 0 && D.butce(B, .15, "2027-01-20") === 0 && D.butce(B, 0, "2026-12-23") < .03 && D.butce(B, 0, "2026-12-23") > .02 && D.butce(B, 0, "2027-01-22") <= .15 && D.butce({}, 0, "2026-12-24") === 0);
bak("bütçe: bugün ve yarın güne yayma beklenmez ama toplam sınır ve dönem aşılmaz", D.butce(B, .1, "2026-12-24") === 0 && D.butce(B, .1, "2026-12-24", true) > .049 && D.butce(B, .15, "2026-12-24", true) === 0 && D.butce(B, 0, "2027-01-23", true) === 0);
bak("küçük fark: kapama, kol saati; renk, yaka, fazla çanta ya da iki parçada fark küçük değildir", D.kucuk([{ ne: ["kapama"] }]) && D.kucuk([{ ne: ["wristband or watch"] }]) && !D.kucuk([{ ne: ["kapama", "renk"] }]) && !D.kucuk([{ ne: ["yaka"] }]) && !D.kucuk([{ ne: ["bag or bag strap"] }]) && !D.kucuk([{ ne: ["ikinci çanta"] }]) && !D.kucuk([{ ne: ["kapama"] }, { ne: ["topuk"] }]) && !D.kucuk([]));

let MF; try { MF = require("miniflare"); } catch (e) { console.log("  atlandı  sunucu akışı (miniflare yok)"); }
if (MF) {
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]), gunAd = i => new Date(Date.now() + 3 * 3600e3 + i * 864e5).toISOString().slice(0, 10); let SITE = { gunler: {} };
  const disari = async r => { const u = new URL(r.url); return u.pathname.endsWith("gunun-kombini.js") ? new Response("window.GUNUN_KOMBINI = " + JSON.stringify(SITE) + ";") : u.hostname.endsWith("mncdn.com") ? new Response(JPG, { headers: { "content-type": "image/jpeg" } }) : new Response("beklenmeyen", { status: 599 }); };
  /* Sahte model: görselde hep kruvaze klasik yaka çizer. Ürün adında "Dik Yaka" → hiç uymaz; "IKINCI" → ilk görsel kahverengi, ikincisi doğru; "BOZUK" → model cevap vermez; "KUCUK" → kapaması hep başka çizilir. */
  const giris = { type: "ESModule", path: path.join(KOK, "api", "__gk.js"), contents: `
import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; export { Uye, Defter, Avatar, Bildirim }; import { gkMankenUret } from "./manken.js";
const G = new Uint8Array([255, 216, 255, 224, 9, 9, 9, 9]), S = { gorsel: 0, soru: 0, istem: "", mod: "" };
const IM = () => { const o = { transform: () => o, draw: () => o, output: async () => ({ response: () => new Response(G) }) }; return o; };
const TAR = { color: "black", color2: "none", pattern: "plain", collar: "notched lapel", length: "mid-thigh", closure: "double-breasted buttons", sleeve: "long", neck: "crew neck", kind: "jeans", cut: "straight", ripped: "no" };
const AI = { async run(m, o) {
  if (o.multipart) { S.gorsel++; S.n = (S.n || 0) + 1; S.istem = (await new Response(o.multipart.body, { headers: { "content-type": o.multipart.contentType } }).formData()).get("prompt"); return { image: btoa(String.fromCharCode(...G)) }; }
  S.soru++; const t = o.messages[0].content[0].text, usage = { prompt_tokens: 400, completion_tokens: 60 }; let c = { ...TAR };
  if (/shop photo/.test(t)) { S.n = 0; S.mod = /IKINCI/.test(t) ? "ikinci" : /BOZUK/.test(t) ? "bozuk" : /KUCUK/.test(t) ? "kucuk" : S.mod && /named "(Kot|Kazak)/.test(t) ? S.mod : ""; }
  else if (/each item/.test(t)) c = ${JSON.stringify(YOK)};
  else if (/outermost/.test(t)) { if (S.mod === "ikinci" && S.n === 1) c.color = "camel"; if (S.mod === "kucuk") c.closure = "zip"; if (S.mod === "bozuk") throw new Error("model yok"); }
  return { response: JSON.stringify(c), usage }; } };
const E = env => new Proxy(env, { get: (t, k) => k === "AI" ? AI : k === "IMAGES" ? { input: IM, info: async () => ({ width: 768, height: 1024 }) } : t[k] });
export class MankenT extends Manken { constructor(c, e) { super(c, E(e)); } say_() { return S; } }
export default { async fetch(r, env, ctx) { const u = new URL(r.url); if (u.pathname === "/__uret") return Response.json(await gkMankenUret(E(env))); if (u.pathname === "/__s") return Response.json(S);
  if (u.pathname === "/__harca") return Response.json(await env.MANKEN.get(env.MANKEN.idFromName("gk-denetim")).gkHarca(+u.searchParams.get("n"))); return W.fetch(r, E(env), ctx); } };` };
  const PS = oku("tools", "yonetim-parola.html"), PAROLA = "Test-parola-yalnizca-deneme-1", OZET = await new Function(PS.slice(PS.indexOf("/*ozet*/"), PS.indexOf("/*son*/")) + ";return ozetUret;")()(PAROLA);
  const bas = new Date(Date.now() - 864e5).toISOString().slice(0, 10), bit = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
  const mf = new MF.Miniflare({ modules: [giris, ...fs.readdirSync(path.join(KOK, "api")).filter(x => x.endsWith(".js")).map(ad => ({ type: "ESModule", path: path.join(KOK, "api", ad), contents: oku("api", ad) }))], modulesRoot: path.join(KOK, "api"), compatibilityDate: "2026-08-01", outboundService: disari,
    durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "MankenT"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
    bindings: { YONETIM_PAROLA_OZETI: OZET, GIRISSIZ_HAFTA: "3", MANKEN_GUNLUK: "150", GK_DENETIM_USD: "0.15", GK_DENETIM_BAS: bas, GK_DENETIM_BIT: bit } });
  try {
    const U = String(await mf.ready).replace(/\/$/, ""), al = async y => (await fetch(U + y)).json(), H = { origin: "https://dipbu.app", "content-type": "application/json", "x-dipbu-yonetim": PAROLA, "x-dipbu-cihaz": "cihaz-000000000000000000" };
    let no = 0; const kombin = ad => { const mnk = [[ad, "mont", "dis"], ["Kazak", "triko", "ust"], ["Kot", "pantolon", "alt"]].map(([ad, k, rol]) => ({ img: "https://x.mncdn.com/" + ++no + ".jpg", ad, k, rol })); return { baslik: "Deneme", moda: "Bordo", modaCumle: "Cümle.", mnk, parcalar: mnk.map(m => ({ n: m.ad, b: "M", f: 100, u: "https://m.com/" + m.img.match(/\d+/)[0], img: m.img })) }; };
    const koy = (i, ad) => { const k = kombin(ad); SITE = { gunler: { [gunAd(i)]: { kadin: k } } }; return k; }, varsa = async (k, v = 1) => (await fetch(U + "/manken", { method: "POST", headers: H, body: JSON.stringify({ cins: "kadin", urunler: k.mnk, ...(v ? { varsa: 1 } : {}) }) })).json();
    const iyi = koy(0, "Kruvaze Yaka Kaban"), once = await varsa(iyi), r1 = await al("/__uret"), s1 = await al("/__s"), v1 = await varsa(iyi);
    bak("uyan kombin: tek görsel, denetimden sonra verilir; istemde yaka, boy ve kapama yazar", once.yok === 1 && r1.sonuc[0].durum === "ok" && r1.sonuc[0].deneme === 1 && /\/manken\/[0-9a-f]{32}\.jpg$/.test(v1.resim) && /double-breasted buttons in two vertical rows/.test(s1.istem) && /mid-thigh/.test(s1.istem), [once, r1, v1, s1.istem]);
    const t2 = await al("/__uret"), s2 = await al("/__s"); bak("aynı kombin yeniden üretilmez ve denetlenmez", t2.sonuc[0].var === "ok" && s2.gorsel === s1.gorsel && s2.soru === s1.soru, t2);
    const ki = await varsa(iyi, 0); bak("kişi hazır günün kombinini açınca denetlenmiş aynı görseli alır, yeniden üretilmez", ki.resim === v1.resim && ki.yeni === false && (await al("/__s")).gorsel === s1.gorsel, [ki, v1]);
    bak("istem sürümü artınca hazır günün kombini görselleri silinmez (GK_SURUM sabit)", /^const GK_SURUM = "13";$/m.test(oku("api", "manken.js")) && /mankenAnahtar\([^;]*GK_SURUM\), nes/.test(oku("api", "manken.js")));
    const iki = koy(1, "IKINCI Kaban"), r3 = await al("/__uret"); bak("ilk görsel uymazsa yenisi üretilir, uyan verilir", r3.sonuc[0].durum === "ok" && r3.sonuc[0].deneme === 2 && !!(await varsa(iki)).resim, r3);
    const kot = koy(2, "Dik Yaka Kaban"), r4 = await al("/__uret"), l4 = await al("/manken/gk.json"); bak("bütün denemelerde uymayan kombin: görsel verilmez, sorunlu parça listeye yazılır", r4.sonuc[0].durum === "red" && r4.sonuc[0].deneme === 2 && (await varsa(kot)).yok === 1 && l4.red.length === 1 && l4.red[0].kotu.join() === kot.parcalar[0].u && l4.red[0].u.length === 3, [r4, l4]);
    const el = await varsa(kot, 0); bak("kişi aynı kombini kendisi üretebilir, o görsel siteye ve sosyal medyaya verilmez", !!el.resim && (await varsa(kot)).yok === 1, el);
    koy(2, "Dik Yaka Kaban"); const r5 = await al("/__uret"), l5 = await al("/manken/gk.json"); bak("uymayan kombinden sonra sıradaki de denenir; son turun sonucu ve kalan pay görünür", r5.sonuc[0].durum === "red" && l5.red.length === 2 && l5.ok.length === 2 && l5.son.l[0].sonuc === "red" && l5.kalan > 80 && l5.kalan < 100, [r5, l5.son, l5.kalan]);
    const kck = koy(1, "KUCUK Kaban"), rk = await al("/__uret"); bak("hiçbiri tam uymazsa yalnız küçük farkı olan görsel kullanılır, farkı yazılır", rk.sonuc[0].durum === "ok" && rk.sonuc[0].deneme === 2 && !!(await varsa(kck)).resim, rk);
    SITE = { gunler: { [gunAd(0)]: { kadin: kck } } }; const g9 = (await al("/__s")).gorsel, rt = await al("/__uret"); bak("başka günden geçen hazır kombin yeniden üretilmez, bu güne de yazılır", rt.sonuc[0].var === "ok" && (await al("/__s")).gorsel === g9 && (await al("/manken/gk.json")).ok.filter(x => x.u.join() === kck.parcalar.map(p => p.u).join()).length === 2, rt);
    const y = await (await fetch(U + "/hak/yonetim/gk", { headers: H })).json(), ok1 = y.kayit.find(x => x.durum === "ok" && x.gun === gunAd(0) && !x.fark.length); bak("yönetim: kayıtlar, masraf ve sınır; masraf yazılır ama ilk görsel ek masraf sayılmaz", y.kayit.length === 6 && y.sinir === .15 && y.usd > .004 && y.usd < .02 && ok1.toplam === 300, [y.usd, y.kayit.length]);
    SITE = { gunler: {} }; const kr = await (await fetch(U + "/hak/yonetim/gkred", { method: "POST", headers: H, body: JSON.stringify({ gun: ok1.gun, cins: "kadin", anahtar: ok1.anahtar }) })).json(); bak("yönetimden kaldırılan görsel artık verilmez, kombin yeniden kurulacaklara yazılır", kr.kayit && (await varsa(iyi)).yok === 1 && (await al("/manken/gk.json")).red.some(x => x.gun === ok1.gun));
    koy(1, "BOZUK Kaban"); const r6 = await al("/__uret"); bak("model cevap vermezse karar yazılmaz, görsel verilmez", r6.sonuc[0].durum === "hata" && (await al("/manken/gk.json")).red.length === 3, r6);
    await al("/__harca?n=0.15"); const g0 = (await al("/__s")).gorsel; koy(0, "Kruvaze Yaka Palto"); const r7 = await al("/__uret"); bak("masraf sınırı dolunca üretim durur", r7.sonuc[0].sinir === "masraf" && (await al("/__s")).gorsel === g0, r7);
  } catch (e) { bak("sunucu akışı çalıştı", false, String(e && e.stack || e)); }
  await mf.dispose();
}
const kalan = sonuc.filter(x => !x).length; console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + sonuc.length + ")"); process.exit(kalan ? 1 : 0);
