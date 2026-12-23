/* Plus ve jeton fiyatlarının App Store'a yazılması ve geri okunması (api/magaza-fiyat.js, yonetim.html): gerçek Worker kodu, sahte App Store Connect. Ağa çıkmaz,
   gerçek fiyata dokunmaz.      npm i --no-save miniflare@4 && node tools/fiyat-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const oku = (...p) => fs.readFileSync(path.join(KOK, ...p), "utf8"), sonuc = [], bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const GUN = 864e5, KOKEN = "https://dipbu.app", PAROLA = "Test-parola-yalnizca-deneme-1", ec = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }), PEM = ec.privateKey.export({ type: "pkcs8", format: "pem" });
const PS = oku("tools", "yonetim-parola.html"), OZET = await new Function(PS.slice(PS.indexOf("/*ozet*/"), PS.indexOf("/*son*/")) + ";return ozetUret;")()(PAROLA), gunS = n => new Date(Date.now() + n * GUN + 108e5).toISOString().slice(0, 10);

// --- sahte App Store Connect: sayfa başına 2 kayıt, çizelge gönderimi eskisinin yerine geçer ---
const ASC = "https://api.appstoreconnect.apple.com", ABONE = { s1: "plus_aylik", s2: "plus_yillik" }, JETON = { i1: "jeton_20", i2: "jeton_40", i3: "jeton_60" }, BASAMAK = [29.99, 39.99, 49, 59.99, 69.99, 89, 99, 119, 129.99, 699, 799];
const A = { sub: { s1: [{ f: 79.99, d: null, korunan: true }, { f: 99, d: "2026-01-01" }], s2: [{ f: 699, d: null }] }, iap: { i1: [{ u: "TUR", f: 49 }, { u: "DEU", f: 1.99 }, { u: "FRA", f: 2.99, s: "2099-01-01" }], i2: [{ u: "USA", f: 2.99 }], i3: [{ u: "TUR", f: 119 }] }, temel: { i1: "TUR", i2: "USA", i3: "TUR" }, oto: { i2: 89 }, ist: [], yaz: [], mod: "" };
const PB = { TUR: "TRY", DEU: "EUR", FRA: "EUR", USA: "USD" }, ulke = u => ({ type: "territories", id: u, attributes: { currency: PB[u] } }), nokta = (t, u, f) => ({ type: t, id: u + "_" + f, attributes: { customerPrice: String(f) } });
const fiyatlar = (t, nt, l) => ({ data: l.map((x, i) => ({ type: t, id: "p" + i, attributes: { startDate: x.d || x.s || null, endDate: x.e || null, preserved: !!x.korunan }, relationships: { territory: { data: { type: "territories", id: x.u || "TUR" } }, [nt.replace(/s$/, "")]: { data: { type: nt, id: (x.u || "TUR") + "_" + x.f } } } })), included: l.flatMap(x => [ulke(x.u || "TUR"), nokta(nt, x.u || "TUR", x.f)]) });
const jwtTamam = r => { const [b, i, z] = String(r.headers.get("authorization")).replace("Bearer ", "").split("."), c = s => JSON.parse(Buffer.from(s, "base64url")), h = c(b), p = c(i);
  return h.alg === "ES256" && h.kid === "FIYAT12345" && h.typ === "JWT" && p.iss === "ekip-id" && p.aud === "appstoreconnect-v1" && p.exp - p.iat <= 1200 && crypto.verify("sha256", Buffer.from(b + "." + i), { key: ec.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(z, "base64url")); };
const apple = async req => {
  const u = new URL(req.url), y = u.pathname, q = k => u.searchParams.get(k); A.ist.push(req.method + " " + y); let m;
  if (!jwtTamam(req)) return Response.json({ errors: [{ code: "NOT_AUTHORIZED" }] }, { status: 401 });
  if (A.mod === "yetkisiz") return Response.json({ errors: [{ code: "FORBIDDEN_ERROR", detail: "no" }] }, { status: 403 });
  if (A.mod === "coktu") return new Response("x", { status: 503 });
  const ver = o => { const b = +(q("p") || 0), l = o.data, s = new URL(u); s.searchParams.set("p", b + 2); return Response.json({ data: l.slice(b, b + 2), included: o.included, links: l.length > b + 2 ? { next: String(s) } : {} }); };
  if (req.method === "POST") {
    const g = await req.json(); A.yaz.push([y, g]); if (A.mod === "red") return Response.json({ errors: [{ detail: "Price not allowed" }] }, { status: 409 });
    const uygula = () => {
      if (y === "/v1/subscriptionPrices") { const r = g.data.relationships, l = A.sub[r.subscription.data.id]; if (g.data.attributes.preserveCurrentPrice) l.forEach(x => { x.korunan = true; }); l.push({ f: +r.subscriptionPricePoint.data.id.split("_")[1], d: gunS(0) }); }
      if (y === "/v1/inAppPurchasePriceSchedules") { const r = g.data.relationships; A.temel[r.inAppPurchase.data.id] = r.baseTerritory.data.id; A.iap[r.inAppPurchase.data.id] = r.manualPrices.data.map(k => { const x = g.included.find(z => z.id === k.id), [ul, f] = x.relationships.inAppPurchasePricePoint.data.id.split("_"); return { u: ul, f: +f, s: x.attributes.startDate, e: x.attributes.endDate }; }); }
    };
    if (A.mod === "gec") return Response.json({ data: {} }, { status: 201 }); uygula(); return A.mod === "kesik" ? new Response("x", { status: 504 }) : Response.json({ data: {} }, { status: 201 });
  }
  if (y === "/v1/apps") return ver({ data: [{ id: "baska", attributes: { bundleId: "app.dipbu.deneme" } }, { id: "uyg", attributes: { bundleId: "app.dipbu" } }] });
  if (y === "/v1/apps/uyg/subscriptionGroups") return ver({ data: [{ type: "subscriptionGroups", id: "g" }], included: Object.entries(ABONE).map(([id, p]) => ({ type: "subscriptions", id, attributes: { productId: p } })) });
  if (y === "/v1/apps/uyg/inAppPurchasesV2") return ver({ data: Object.entries(JETON).map(([id, p]) => ({ type: "inAppPurchases", id, attributes: { productId: p } })) });
  if ((m = /^\/v1\/subscriptions\/(\w+)\/prices$/.exec(y))) return ver(fiyatlar("subscriptionPrices", "subscriptionPricePoints", A.sub[m[1]]));
  if ((m = /^\/v2\/inAppPurchases\/(\w+)\/iapPriceSchedule$/.exec(y))) return Response.json({ data: { type: "inAppPurchasePriceSchedules", id: m[1], relationships: { baseTerritory: { data: { type: "territories", id: A.temel[m[1]] } } } } });
  if ((m = /^\/v1\/inAppPurchasePriceSchedules\/(\w+)\/(manual|automatic)Prices$/.exec(y))) return ver(fiyatlar("inAppPurchasePrices", "inAppPurchasePricePoints", (m[2] === "manual" ? A.iap[m[1]] : A.oto[m[1]] ? [{ u: "TUR", f: A.oto[m[1]] }] : []).filter(x => !q("filter[territory]") || x.u === q("filter[territory]"))));
  if ((m = /^\/v[12]\/(subscriptions|inAppPurchases)\/\w+\/pricePoints$/.exec(y)) && q("filter[territory]") === "TUR") return ver({ data: BASAMAK.map(f => nokta(m[1] === "subscriptions" ? "subscriptionPricePoints" : "inAppPurchasePricePoints", "TUR", f)) });
  return Response.json({ errors: [{ detail: "yol " + y }] }, { status: 404 });
};
const giris = { type: "ESModule", path: path.join(KOK, "api", "__test.js"), contents: `import W, { Uye, Manken, Defter, Avatar, Bildirim } from "./worker.js"; import { fiyatTik } from "./magaza-fiyat.js"; export { Uye, Manken, Avatar, Bildirim };
export class DefterT extends Defter { sql(s, b) { return this._q(s, ...(b || [])); } }
export default { async fetch(r, env, ctx) { const y = new URL(r.url).pathname, D = env.DEFTER.get(env.DEFTER.idFromName("defter")); if (y === "/__tik") { await fiyatTik(env, D, true); return new Response("ok"); } if (y === "/__sql") { const g = await r.json(); return Response.json(await D.sql(g.s, g.b)); } return W.fetch(r, env, ctx); } };` };
const kur = async ek => { const mf = new MF.Miniflare({ modules: [giris, ...fs.readdirSync(path.join(KOK, "api")).filter(f => f.endsWith(".js")).map(f => ({ type: "ESModule", path: path.join(KOK, "api", f), contents: oku("api", f) }))], modulesRoot: path.join(KOK, "api"), compatibilityDate: "2026-08-01",
  outboundService: r => r.url.startsWith(ASC) ? apple(r) : new Response("yok", { status: 599 }), durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "Manken"], ["DEFTER", "DefterT"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: Object.assign({ YONETIM_PAROLA_OZETI: OZET, APPLE_IAP_ISSUER: "ekip-id" }, ek) }), U = String(await mf.ready).replace(/\/$/, "");
  const yon = async (yol, g) => { const r = await fetch(U + "/hak/yonetim/" + yol, { method: g ? "POST" : "GET", headers: { origin: KOKEN, "content-type": "application/json", "x-dipbu-yonetim": PAROLA }, body: g && JSON.stringify(g) }); return { st: r.status, j: await r.json() }; };
  return { mf, U, yon, f: async (urun, islem, ek) => { const r = await yon("fiyat", Object.assign({ urun, islem }, ek)); return Object.assign({ st: r.st }, r.j); }, bul: async u => (await yon("genel")).j.fiyatlar.find(x => x.urun === u), tik: () => fetch(U + "/__tik"), sql: async (s, ...b) => (await fetch(U + "/__sql", { method: "POST", body: JSON.stringify({ s, b }) })).json(), saglik: async () => (await (await fetch(U + "/saglik")).json()).fiyat }; };
const acik = [];
try {
  // === Anahtar yokken eskisi gibi ===
  { const K = await kur({}); acik.push(K.mf); await K.tik(); const k = await K.f("jeton_20", "kaydet", { normal: 60, fiyat: 60 }), g = await K.f("jeton_20", "gonder", { fiyat: 60, eski: 49 }), u = await K.f("jeton_20", "uygula"), s = await K.saglik();
    bak("anahtar yokken: Apple'a istek gitmez, elle onay çalışır", !A.ist.length && k.st === 200 && g.st === 400 && u.st === 200 && (await K.bul("jeton_20")).fiyat === 60 && !s.anahtar && !s.gecerli, [A.ist, k, g, u, s]); }
  // === Bozuk ve yetkisiz anahtar ===
  { const K = await kur({ APPLE_FIYAT_KEY: "bozuk", APPLE_FIYAT_KEY_ID: "FIYAT12345" }); acik.push(K.mf); await K.tik(); const s = await K.saglik(); bak("okunamayan anahtar: nedeni yazar, anahtar görünmez", s.anahtar && !s.gecerli && /okunamadı/.test(s.hata) && !/bozuk/.test(JSON.stringify(s)), s);
    const L = await kur({ APPLE_FIYAT_KEY: PEM, APPLE_FIYAT_KEY_ID: "YANLIS" }); acik.push(L.mf); await L.tik(); const l = await L.saglik(); bak("Apple'ın tanımadığı anahtar", !l.gecerli && /tanımadı/.test(l.hata), l); }

  const K = await kur({ APPLE_FIYAT_KEY: PEM.replace(/\n/g, " "), APPLE_FIYAT_KEY_ID: "FIYAT12345" }), { f, bul, yon } = K; acik.push(K.mf);
  A.mod = "yetkisiz"; await K.tik(); const y0 = await K.saglik(); A.mod = ""; bak("yetkisi yetmeyen anahtar: hangi rol gerektiği yazar", !y0.gecerli && /App Manager/.test(y0.hata), y0);
  await K.tik(); const G = (await yon("genel")).j.fiyatlar, s1 = await K.saglik();
  bak("okuma: beş ürünün Türkiye fiyatı; eski abonelere korunan fiyat sayılmaz, elle fiyat yoksa otomatik olan alınır", s1.gecerli && !s1.hata && G.map(x => x.magaza.fiyat).join() === "99,699,49,89,119", [s1, G.map(x => x.magaza)]);
  bak("okuma hiçbir şey yazmaz", !A.yaz.length);

  // === Kaydet, son onay, gönder, doğrula ===
  const k1 = await f("jeton_20", "kaydet", { normal: 60, fiyat: 60 }); bak("Apple'ın satmadığı fiyat kaydedilmez, en yakınları yazar", k1.st === 400 && /59,99 TL ya da 69,99 TL/.test(k1.hata) && !(await bul("jeton_20")).bekleyen, k1);
  const k2 = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 59.99 }); bak("kaydetmek Apple'a bir şey yazmaz", k2.st === 200 && !A.yaz.length && (await bul("jeton_20")).fiyat === 49);
  const e1 = await f("jeton_20", "gonder", { fiyat: 59.99, eski: 45 }), e2 = await f("jeton_20", "gonder", { fiyat: 69.99, eski: 49 }), e3 = await f("jeton_20", "uygula"), e4 = await f("jeton_40", "gonder", { fiyat: 99, eski: 89 });
  bak("ekranda görülen fiyatlar değiştiyse ya da kayıt yoksa gönderilmez; mağazada değişmeyen fiyat onaylanamaz", [e1, e2, e3, e4].every(x => x.st === 400) && /hâlâ 49 TL/.test(e3.hata) && !A.yaz.length, [e1, e2, e3, e4]);
  const g1 = await f("jeton_20", "gonder", { fiyat: 59.99, eski: 49 }), b1 = await bul("jeton_20");
  bak("gönder: Apple'dan geri okununca yürürlüğe girer", g1.uygulandi && b1.fiyat === 59.99 && b1.magaza.fiyat === 59.99 && !b1.bekleyen && A.yaz.length === 1, [g1, b1]);
  bak("jeton: öteki ülkelerin elle ve ileri tarihli fiyatları korunur", JSON.stringify(A.iap.i1.map(x => [x.u, x.f, x.s])) === '[["TUR",59.99,null],["DEU",1.99,null],["FRA",2.99,"2099-01-01"]]' && A.temel.i1 === "TUR", A.iap.i1);
  await f("jeton_40", "kaydet", { normal: 99, fiyat: 99 }); await f("jeton_40", "gonder", { fiyat: 99, eski: 89 }); bak("jeton: temel ülke başka olsa da yalnız Türkiye değişir", A.temel.i2 === "USA" && A.iap.i2.some(x => x.u === "USA" && x.f === 2.99) && (await bul("jeton_40")).fiyat === 99, A.iap.i2);
  bak("satış başlamadan değişen fiyat 10 gün sayımını başlatmaz", b1.bas === 0 && b1.esas.hazir === 0);

  // === Abonelik ===
  await f("plus_aylik", "kaydet", { normal: 119, fiyat: 119 }); const p1 = await f("plus_aylik", "gonder", { fiyat: 119, eski: 99, koru: true }), a1 = A.yaz.at(-1)[1].data.attributes;
  await f("plus_yillik", "kaydet", { normal: 799, fiyat: 799 }); await f("plus_yillik", "gonder", { fiyat: 799, eski: 699, koru: false }); const a2 = A.yaz.at(-1)[1].data.attributes;
  await f("plus_aylik", "kaydet", { normal: 89, fiyat: 89 }); A.sub.s1.at(-1).d = "2026-12-01"; await f("plus_aylik", "gonder", { fiyat: 89, eski: 119, koru: true }); const a3 = A.yaz.at(-1)[1].data.attributes;
  bak("abonelik: artışta seçim gider (kalsın / geçsin), inişte aboneler de düşük fiyata geçer", p1.uygulandi && a1.preserveCurrentPrice === true && a1.startDate === null && !("preserveCurrentPrice" in a2) && !("preserveCurrentPrice" in a3) && (await bul("plus_aylik")).fiyat === 89, [p1, a1, a2, a3]);

  // === Aksayan gönderimler ===
  A.mod = "red"; await f("jeton_60", "kaydet", { normal: 129.99, fiyat: 129.99 }); const r1 = await f("jeton_60", "gonder", { fiyat: 129.99, eski: 119 }), rb = await bul("jeton_60"); A.mod = "";
  bak("Apple reddederse: fiyat değişmez, nedeni yazar, yeniden denenebilir", r1.st === 400 && /Price not allowed/.test(r1.hata) && rb.fiyat === 119 && rb.bekleyen.gonder.durum === "hata", [r1, rb]);
  A.mod = "gec"; const g2 = await f("jeton_60", "gonder", { fiyat: 129.99, eski: 119 }), n = A.yaz.length, g3 = await f("jeton_60", "gonder", { fiyat: 129.99, eski: 119 }), v = await f("jeton_60", "vazgec"), k3 = await f("jeton_60", "kaydet", { normal: 99, fiyat: 99 }), c = await bul("jeton_60");
  bak("Apple aldı ama henüz görünmüyor: uygulandı denmez; ikinci kez gönderilmez, vazgeçilmez, üstüne yazılmaz", g2.st === 200 && !g2.uygulandi && c.fiyat === 119 && [g3, v, k3].every(x => x.st === 400) && A.yaz.length === n, [g2, g3, v, k3]);
  A.mod = ""; A.iap.i3 = [{ u: "TUR", f: 129.99 }]; await K.tik(); const c2 = await bul("jeton_60"); bak("sonraki okumada görününce kendiliğinden yürürlüğe girer", c2.fiyat === 129.99 && !c2.bekleyen, c2);
  await f("jeton_60", "kaydet", { normal: 119, fiyat: 119 }); A.mod = "kesik"; const g4 = await f("jeton_60", "gonder", { fiyat: 119, eski: 129.99 }); A.mod = ""; bak("cevap kaybolsa da sonucu okuma belirler", g4.uygulandi && (await bul("jeton_60")).fiyat === 119, g4);
  A.mod = "coktu"; const k4 = await f("jeton_60", "kaydet", { normal: 99, fiyat: 99 }); await K.tik(); const s2 = await K.saglik(), c3 = await bul("jeton_60"); A.mod = ""; bak("Apple'a ulaşılamazken kaydedilmez; bilinen fiyat silinmez", k4.st === 400 && !s2.gecerli && !!s2.hata && c3.magaza.fiyat === 119 && c3.fiyat === 119, [k4, s2]);
  A.iap.i3 = [{ u: "TUR", f: 119, e: "2099-01-01" }, { u: "TUR", f: 69.99, s: "2099-01-01" }]; await f("jeton_60", "kaydet", { normal: 99, fiyat: 99 }); const g5 = await f("jeton_60", "gonder", { fiyat: 99, eski: 119 }), c4 = await bul("jeton_60"); bak("mağazada ileri tarihli değişiklik varsa görünür, üstüne yazılmaz", g5.st === 400 && /ileri tarihli/.test(g5.hata) && c4.magaza.sonraki.fiyat === 69.99, [g5, c4.magaza]); await f("jeton_60", "vazgec"); A.iap.i3 = [{ u: "TUR", f: 119 }];

  // === Doğrudan App Store Connect'te değişen fiyat ve indirim kuralı ===
  await f("jeton_20", "basla"); await K.sql("UPDATE fiyat SET bas = bas - ?", 12 * GUN); A.iap.i1[0].f = 39.99; await K.tik(); const d1 = await bul("jeton_20"), i0 = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99, bitis: gunS(5) });
  bak("mağazada doğrudan değişen fiyat ilk okumada görünür, kayda geçmesi ikinci okumayı bekler; bu arada indirim yapılamaz", d1.fiyat === 59.99 && d1.magaza.fiyat === 39.99 && d1.magaza.aday && i0.st === 400 && /39,99/.test(i0.hata), [d1, i0]);
  const eskit = async () => { const m = JSON.parse((await K.sql("SELECT deger FROM ayar WHERE ad = 'fiyat_magaza'"))[0].deger); m.urun.jeton_20.aday.t -= 7e5; await K.sql("UPDATE ayar SET deger = ? WHERE ad = 'fiyat_magaza'", JSON.stringify(m)); };
  await eskit(); await K.tik(); const d2 = await bul("jeton_20"), oz = (await yon("ozet")).j; bak("ikinci okumada kayda geçer, ne olduğu ve işlem kaydı görünür, indirim esası da o fiyattır", d2.fiyat === 39.99 && d2.magaza.dis.eski === 59.99 && d2.magaza.dis.yeni === 39.99 && d2.esas.dusuk === 39.99 && oz.islemler.some(i => /App Store Connect'te değiştirilmiş/.test(i.ayrinti)), d2);
  const i1 = await f("jeton_20", "kaydet", { normal: 59.99, fiyat: 29.99, bitis: gunS(5) }), i2 = await f("jeton_20", "kaydet", { normal: 39.99, fiyat: 29.99, bitis: gunS(5) }), i3 = await f("jeton_20", "gonder", { fiyat: 29.99, eski: 39.99 }), d3 = await bul("jeton_20");
  bak("indirim: yalnızca son 10 günün en düşüğünden; gönderilince eski fiyat ve bitişle yürürlükte", i1.st === 400 && i2.st === 200 && i3.uygulandi && d3.normal === 39.99 && d3.fiyat === 29.99 && d3.bitis > Date.now(), [i1, i2, i3, d3]);
  A.iap.i1[0].f = 49; await K.tik(); A.iap.i1[0].f = 29.99; await K.tik(); const d4 = await bul("jeton_20"); bak("tek bir hatalı okuma kaydı bozmaz", d4.fiyat === 29.99 && d4.normal === 39.99 && !d4.magaza.aday, d4);

  // === Sayfa: gerçek uçlarla ===
  let J; try { J = require("jsdom"); } catch (e) { console.log("  atlandı  sayfa testi (jsdom yok)"); }
  if (J) {
    let soru = "", evet = false; const d = new J.JSDOM(oku("yonetim.html"), { url: "https://dipbu.app/yonetim.html#fiyatlar", runScripts: "dangerously", beforeParse(w) { w.scrollTo = () => {}; w.confirm = m => { soru = m; return evet; }; w.fetch = (u, o) => o ? fetch(K.U + new URL(u).pathname, { ...o, headers: { ...o.headers, origin: KOKEN } }) : Promise.reject(new Error("yok")); } }).window;
    const $ = i => d.document.getElementById(i), kutu = u => d.document.querySelector('[data-fiyat="' + u + '"]'), bekle = async k => { for (let i = 0; i < 100 && !k(); i++) await new Promise(x => setTimeout(x, 30)); return k(); };
    $("parola").value = PAROLA; $("gir").click(); await bekle(() => kutu("plus_aylik")); const ilk = $("ozet").textContent; kutu("plus_aylik").querySelector("[data-fac]").click(); $("fn").value = $("fs").value = "99"; kutu("plus_aylik").querySelector('[data-fis="kaydet"]').click();
    await bekle(() => kutu("plus_aylik").querySelector('[data-fis="gonder"]')); const t1 = kutu("plus_aylik").textContent, n1 = A.yaz.length; kutu("plus_aylik").querySelector('[data-fis="gonder"]').click(); await new Promise(x => setTimeout(x, 150));
    bak("sayfa: gönderimden önce eski fiyat, yeni fiyat ve aboneler sorulur; hayır denirse bir şey gitmez", /App Store'da 89/.test(ilk) && !/Mağazada değiştirdim/.test(t1) && /Şimdiki aboneler/.test(t1) && /Şimdi: 89[\s\S]*Yeni: 99[\s\S]*eski fiyatta kalır/.test(soru) && A.yaz.length === n1 && !/undefined|NaN|null/.test($("ozet").textContent), [t1, soru]);
    if (process.env.EKRAN) fs.writeFileSync(process.env.EKRAN, d.document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ""));
    A.sub.s1.at(-1).d = "2026-12-02"; $("fk_plus_aylik").value = ""; evet = true; kutu("plus_aylik").querySelector('[data-fis="gonder"]').click(); await bekle(() => !kutu("plus_aylik").querySelector(".fbek"));
    bak("sayfa: evet denince gider, doğrulanınca yeni fiyat görünür; seçilen abone kuralı yazılır", A.yaz.length === n1 + 1 && !("preserveCurrentPrice" in A.yaz.at(-1)[1].data.attributes) && /yeni fiyata geçer/.test(soru) && (await bul("plus_aylik")).fiyat === 99 && !kutu("plus_aylik").querySelector(".fbek"), kutu("plus_aylik").textContent);
    d.location.hash = "ozet"; await new Promise(x => setTimeout(x, 60)); d.close();
  }
} catch (e) { bak("test çalıştı", false, String(e && e.stack || e)); }
for (const m of acik) await m.dispose();
const kalan = sonuc.filter(x => !x).length; console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + sonuc.length + ")"); process.exit(kalan ? 1 : 0);
