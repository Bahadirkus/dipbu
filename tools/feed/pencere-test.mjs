/* Güncelleme zamanlaması testi (ağa çıkmaz): dönem hesabı, "feed'ler hazır mı" kararı, Worker'ın başlatma kararı. */
import fs from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url), P = require("./pencere.js"), { karar } = require("./hazir.js");
const W = await import("data:text/javascript;base64," + fs.readFileSync(new URL("../../api/guncelleme.js", import.meta.url)).toString("base64"));
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "geçti " : "HATA  ") + ad + (ok ? "" : " " + JSON.stringify(ay))); };
const T = s => Date.parse(s + "+03:00"), GUN = "2026-12-22T", D0 = T(GUN + "12:00:00");
const M = [{ store: "a", slug: "a" }, { store: "tac", slug: "tac" }, { store: "sp", slug: "sportive" }, { store: "z", slug: "z", kapali: "x" }];

for (const [s, b] of [["12:00:00", "12:00:00"], ["11:59:59", "00:00:00"], ["23:59:00", "12:00:00"], ["00:00:00", "00:00:00"]])
  bak("dönem " + s, P.donem(T(GUN + s)) === T(GUN + b) && W.donem(T(GUN + s)) === P.donem(T(GUN + s)));
bak("nöbetçi: sıradaki son iki açık mağaza", P.nobetciler(M).map(x => x.store).join() === "tac,sp");
bak("gerçek listede nöbetçi tac, sonra sportive", P.nobetciler().map(x => x.store).join() === "tac,sportive", P.nobetciler());

const lm = s => new Date(T(GUN + s)).toUTCString(), rap = (at, t, s, c) => ({ at: new Date(T(GUN + at)).toISOString(), stores: [{ store: "tac", items: 5, lm: t }, { store: "sp", items: 5, lm: s }, { store: "a", items: 5, lm: c || s }] });
let o = P.ozet(rap("12:25:00", lm("12:23:00"), lm("12:22:00"), "Wed, 16 Dec 2026 00:05:00 GMT"), null, M);
bak("özet: dönem tamam, eski dosya yazılır", Date.parse(o.donem) === D0 && Object.keys(o.eski).join() === "a", o);
o = P.ozet(rap("12:10:00", lm("00:22:00"), lm("00:21:00")), { donem: "2026-12-21T21:00:00.000Z" }, M);
bak("özet: erken okuma dönemi tamamlamaz", o.donem === "2026-12-21T21:00:00.000Z", o);

const dene = async (kaynak, saat, ek = {}) => { let t = T(GUN + saat), n = {}; const r = await karar(Object.assign({ kaynak, deneme: 1, sayi: 3, son: null, stores: M, simdi: () => t, bekle: async ms => { t += ms; }, yokla: async s => { n[s.store] = (n[s.store] || 0) + 1; return ek.lm ? ek.lm(s.store, t) : ""; } }, ek)); return { ...r, n, t }; };
const uret = (s, t) => t >= D0 + (s === "tac" ? 23 : 22) * 6e4 ? lm("12:22:30") : lm("00:22:00"), hic = () => lm("00:22:00"), tamam = { donem: new Date(D0).toISOString() };
let r = await dene("sunucu", "12:24:30", { lm: uret }); bak("hazırsa tek yoklamayla okur", r.oku === 1 && r.n.tac === 1 && !r.n.sp, r);
r = await dene("sunucu", "12:20:00", { lm: uret }); bak("üretim sürüyorsa bekler, sonra okur", r.oku === 1 && r.n.tac === 3, r);
r = await dene("sunucu", "12:24:30", { lm: hic }); bak("yenilenmediyse okumaz; en çok 3+1 yoklama", r.oku === 0 && r.n.tac === 3 && r.n.sp === 1, r);
r = await dene("sunucu", "12:37:30", { lm: hic, deneme: 2 }); bak("ikinci deneme tek yoklama", r.oku === 0 && r.n.tac === 1, r);
r = await dene("sunucu", "12:24:30", { lm: (s, t) => s === "tac" ? hic() : uret(s, t) }); bak("son mağaza hiç üretilmediyse ikinci nöbetçi yeter", r.oku === 1, r);
r = await dene("sunucu", "13:07:30", { lm: hic, deneme: 3 }); bak("son deneme eldekini okur, yoklamaz", r.oku === 1 && !r.n.tac, r);
r = await dene("sunucu", "12:24:30"); bak("yoklama cevapsızsa üretim saati beklenip okunur", r.oku === 1 && r.t >= D0 + 27 * 6e4, r);
r = await dene("sunucu", "12:24:30", { lm: hic, son: tamam }); bak("dönem okunduysa istek atmaz", r.oku === 0 && !r.n.tac, r);
r = await dene("schedule", "14:40:00", { son: tamam }); bak("yedek: dönem okunduysa durur", r.oku === 0 && !r.n.tac, r);
r = await dene("schedule", "14:40:00"); bak("yedek: okunmadıysa okur", r.oku === 1, r);
r = await dene("elle", "12:01:00", { son: tamam }); bak("elle başlatma her zaman okur", r.oku === 1, r);
r = await dene("sunucu", "12:24:30", { lm: hic, sayi: 10 }); bak("çok çalışma: yoklama yapılmaz", r.oku === 1 && !r.n.tac, r);
r = await dene("elle", "12:24:30", { sayi: 15 }); bak("günlük sınır: elle de okunmaz", r.oku === 0, r);

// --- Worker ---
const kur = () => { const A = {}, S = { yen: null, isler: [], kod: 204, istek: [] };
  const D = { ayarOku: async k => A[k] || "", ayarYaz: async (k, v) => { A[k] = v; } };
  const cek = async (u, i) => { S.istek.push([u, i]); if (S.kopuk) throw 0; if (u.includes("raw.github")) return S.yen ? Response.json(S.yen) : new Response("", { status: 404 });
    if (u.includes("/runs")) return Response.json({ workflow_runs: S.isler }); return new Response(null, { status: S.kod, headers: { "github-authentication-token-expiration": "2027-12-20 10:00:00 UTC" } }); };
  return { S, A, tik: (s, env = { GITHUB_ANAHTAR: "gizli-deger" }) => W.guncellemeTik(env, D, T(GUN + s), cek), n: () => S.istek.filter(x => x[0].endsWith("/dispatches")) }; };
let k = kur(); await k.tik("12:07:05"); bak("12:07'de iş başlatmaz (yalnız anahtar sınavı, olmayan dal)", k.n().every(x => JSON.parse(x[1].body).ref.includes("dal-yok"))); k = kur();
await k.tik("12:24:05"); bak("12:24'te başlatır", k.n().length === 1 && JSON.parse(k.n()[0][1].body).inputs.kaynak === "sunucu", k.n());
k.S.isler = [{ status: "in_progress", created_at: new Date(T(GUN + "12:24:06")).toISOString() }]; await k.tik("12:37:05"); bak("süren iş varken ikincisi başlamaz", k.n().length === 1);
k.S.isler = []; let s = await k.tik("13:07:05"); bak("bittiyse ve dönem eksikse yeniden, deneme 2", k.n().length === 2 && JSON.parse(k.n()[1][1].body).inputs.deneme === "2");
await k.tik("13:24:05"); await k.tik("13:37:05"); await k.tik("14:07:05"); bak("dönem başına en çok 3", k.n().length === 3, k.n().length);
bak("anahtarın bitişi okunur, anahtar kaydedilmez", s.bitis === Date.parse("2027-12-20T10:00:00Z") && !JSON.stringify(k.A).includes("gizli-deger"), s);
k = kur(); await k.tik("12:24:05"); k.S.yen = tamam; s = await k.tik("12:37:05"); const m = k.S.istek.length; await k.tik("13:07:05"); bak("dönem okununca durur", s.tamam && k.n().length === 1 && k.S.istek.length === m);
k = kur(); s = await k.tik("12:24:05", {}); bak("anahtar yoksa istek atmaz, durumu yazar", s.hata === "anahtar yok" && !k.S.istek.length, s);
k = kur(); k.S.kod = 401; s = await k.tik("12:24:05"); bak("geçersiz anahtar yazılır, deneme sayılmaz", s.hata === "anahtar geçersiz" && s.n === 0, s);
k = kur(); k.S.kopuk = 1; s = await k.tik("00:24:05"); bak("GitHub'a ulaşılamazsa sonraki uyanışta dener", s.hata && s.n === 0, s);
k = kur(); k.S.kod = 422; s = await k.tik("18:07:05"); await k.tik("18:37:05"); bak("anahtar sınavı: 422 geçerli demektir, günde bir", s.sinav && !s.hata && k.n().length === 1 && JSON.parse(k.n()[0][1].body).ref !== "main", s);
k = kur(); k.S.kod = 403; s = await k.tik("18:07:05"); bak("anahtar sınavı: yetkisiz anahtar yazılır", s.hata === "anahtar geçersiz", s);
k = kur(); await k.tik("18:07:05", {}); bak("anahtar yoksa sınav da yok", !k.S.istek.length);

// --- Gündüz "Sepette" okuması (gunduzTik) ---
{ const A = {}, S = { bas: 0, kod: 204 }, D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; } }, tik = (s, env = { GITHUB_ANAHTAR: "x" }) => W.gunduzTik(env, D, T(GUN + s), async (u, i) => { if (S.kopuk) throw 0; if (u.endsWith("beden.yml/dispatches") && JSON.parse(i.body).inputs.tazele === "1") S.bas++; return new Response(null, { status: S.kod }); });
  await tik("09:37:00"); await tik("11:07:00"); await tik("12:24:00"); await tik("20:07:00"); await tik("10:07:00", {}); bak("gündüz: saat dışında, 12:24 yenilemesine yakın ve anahtarsız başlatmaz", S.bas === 0, S.bas);
  await tik("10:07:00"); await tik("10:24:00"); await tik("10:37:00"); await tik("17:07:00"); await tik("18:07:00"); bak("gündüz: 10:07 ve 17:07'de birer kez başlatır", S.bas === 2, S.bas);
  A.gunduz = ""; S.kopuk = 1; await tik("10:07:00"); S.kopuk = 0; await tik("10:24:00"); bak("gündüz: GitHub'a ulaşılamazsa sonraki uyanışta başlatır", S.bas === 3, S.bas); }
// --- Saatlik yoklama (yoklaTik) ---
{ const A = {}, S = { isler: [], gon: [], kod: 204 }, D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; }, anlikSon: async t => { S.t = t; return [["https://www.linens.com.tr/a", 4795]]; } };
  const tik = (s, env = { GITHUB_ANAHTAR: "x" }) => W.yoklaTik(env, D, T(GUN + s), async (u, i) => { if (S.kopuk) throw 0; if (u.includes("/runs")) return Response.json({ workflow_runs: S.isler }); S.gon.push(JSON.parse(i.body).inputs); return new Response(null, { status: S.kod }); });
  for (const s of ["00:24:00", "03:07:00", "07:37:00", "10:07:00", "11:37:00", "12:24:00", "13:07:00", "17:07:00", "23:07:00"]) await tik(s); await tik("13:24:00", {}); bak("yoklama: gece, 12:24 ve toplu okuma saatlerinde ve anahtarsız başlatmaz", !S.gon.length, S.gon);
  S.isler = [{ status: "in_progress", created_at: new Date(T(GUN + "13:00:00")).toISOString() }]; await tik("13:24:00"); bak("yoklama: süren okuma varken başlatmaz", !S.gon.length);
  S.isler = []; await tik("13:24:00"); await tik("13:37:00"); await tik("14:07:00"); await tik("14:24:00"); bak("yoklama: saatte bir başlatır, canlı okunan ürünleri gönderir", S.gon.length === 2 && S.gon[0].yokla === "1" && JSON.parse(S.gon[0].canli)[0][1] === 4795 && S.t === T(GUN + "13:24:00"), S.gon);
  S.kopuk = 1; await tik("15:24:00"); S.kopuk = 0; await tik("15:37:00"); bak("yoklama: GitHub'a ulaşılamazsa sonraki uyanışta başlatır", S.gon.length === 3); }
// --- Günün kombini paylaşımı (sosyalTik) ---
{ const kr = () => { const A = {}, S = { isler: [], gon: [], haber: [], kod: 204 }, D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; } };
    const cek = async (u, i) => { if (S.kopuk) throw 0; if (u.includes("/runs")) return Response.json({ workflow_runs: S.isler }); if (u.includes("sosyal.yml/dispatches")) S.gon.push(JSON.parse(i.body)); if (u.includes("/artifacts")) return Response.json({ artifacts: S.video ? [{ id: 1, created_at: "2026-01-01", workflow_run: { head_branch: "main", repository_id: 1, head_repository_id: 1 } }] : [] }); return new Response(null, { status: S.kod }); };
    return { S, tik: (s, env = { GITHUB_ANAHTAR: "x" }, acik = true) => W.sosyalTik(env, D, async o => { S.haber.push(o); }, T(GUN + s), cek, acik) }; }, is = (s, conclusion, o) => ({ created_at: new Date(T(GUN + s)).toISOString(), status: conclusion ? "completed" : "in_progress", conclusion, event: "workflow_dispatch", display_title: "Sosyal medya", ...o });
  let g = kr(); for (const s of ["13:24:00", "16:37:00", "18:24:00", "18:37:00", "21:07:00"]) await g.tik(s); await g.tik("17:07:00", {}); bak("paylaşım: saatinden uzakken, son 15 dakikada ve anahtarsız başlatmaz", !g.S.gon.length, g.S.gon);
  g = kr(); await g.tik("17:07:05"); bak("paylaşım: 17:07'de erkek için ana dalda başlatır", g.S.gon.length === 1 && g.S.gon[0].inputs.is === "paylas" && g.S.gon[0].ref === "main");
  g.S.isler = [is("17:07:06", null)]; await g.tik("17:24:05"); bak("paylaşım: süren iş varken başlatmaz", g.S.gon.length === 1); g.S.isler = [is("17:07:06", "failure")]; await g.tik("17:24:05"); await g.tik("17:37:05"); await g.tik("17:47:05"); bak("paylaşım: kalan iş en çok 3 kez denenir", g.S.gon.length === 3, g.S.gon.length);
  await g.tik("18:37:05"); await g.tik("18:47:05"); bak("paylaşım: saat geçti ve başarı yoksa bir kez haber verilir", g.S.haber.length === 1 && /Erkek/.test(g.S.haber[0].metin), g.S.haber);
  await g.tik("19:07:05"); bak("paylaşım: kadın yuvası ayrıca başlar", g.S.gon.length === 4);
  g = kr(); await g.tik("17:07:05"); g.S.isler = [is("17:07:06", "success")]; await g.tik("17:24:05"); await g.tik("17:37:05"); bak("paylaşım: başarıyla bitince durur", g.S.gon.length === 1); await g.tik("18:07:05"); bak("paylaşım: yarım saat kala bir kez daha bakılır", g.S.gon.length === 2);
  g.S.isler.unshift(is("18:07:06", "success")); await g.tik("18:10:05"); await g.tik("18:37:05"); await g.tik("18:47:05"); bak("paylaşım: son bakış da başarılıysa haber yok, yinelenmez", g.S.gon.length === 2 && !g.S.haber.length);
  g = kr(); await g.tik("17:07:05"); g.S.isler = [is("17:07:06", "success")]; await g.tik("17:24:05"); await g.tik("18:07:05"); g.S.isler.unshift(is("18:07:06", "failure")); await g.tik("18:37:05"); await g.tik("18:47:05"); bak("paylaşım: son bakışta kombin geri çekildiyse bir kez haber verilir", g.S.haber.length === 1, g.S.haber);
  g = kr(); g.S.isler = [is("13:40:00", "success"), is("17:10:00", "success", { event: "pull_request" }), is("17:10:00", "success", { display_title: "Sosyal medya (deneme)" })]; await g.tik("17:24:05"); bak("paylaşım: önceki, deneme ve pull request çalışmaları sayılmaz", g.S.gon.length === 1);
  g = kr(); g.S.isler = [is("17:07:06", "failure")]; await g.tik("18:37:05", undefined, false); bak("paylaşım: kapalıyken haber verilmez", !g.S.haber.length);
  g = kr(); g.S.video = 1; g.S.isler = [is("17:07:06", "success")]; for (const s of ["17:24:05", "17:37:05", "18:07:05"]) await g.tik(s, undefined, false); g.S.isler.unshift(is("18:07:06", "success")); await g.tik("18:10:05", undefined, false); bak("paylaşım: video hazır olunca kapalıyken de bir kez haber verilir", g.S.haber.length === 1 && /hazır/.test(g.S.haber[0].baslik), g.S.haber);
  g = kr(); g.S.kopuk = 1; await g.tik("17:07:05"); g.S.kopuk = 0; await g.tik("17:24:05"); bak("paylaşım: GitHub'a ulaşılamazsa sonraki uyanışta başlatır", g.S.gon.length === 1); }
// --- Video kombin belli olunca hazırlanır (hazirTik) ---
{ const kr = () => { const A = {}, S = { isler: [], gon: [], haber: [], f: 700, uyan: ["erkek", "kadin"], video: {} }, D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; } }, P = c => ({ parcalar: ["a", "b", "c"].map(k => ({ u: c + k, f: S.f })) }), gun = GUN.slice(0, 10);
    const cek = async (u, i) => { if (u.includes("/runs")) return Response.json({ workflow_runs: S.isler }); if (u.includes("gunun-kombini")) return new Response("/* */ window.GUNUN_KOMBINI = " + JSON.stringify({ gunler: { [gun]: { erkek: P("e"), kadin: P("k") } } }) + ";"); if (u.includes("/artifacts")) { const y = u.split("-").pop(); return Response.json({ artifacts: S.video[y] ? [{ id: 1, created_at: new Date(S.video[y]).toISOString(), workflow_run: { head_branch: "main", repository_id: 1, head_repository_id: 1 } }] : [] }); } S.gon.push(JSON.parse(i.body).inputs); return new Response(null, { status: 204 }); };
    return { S, D, cek, tik: (s, env = { GITHUB_ANAHTAR: "x" }) => W.hazirTik(env, D, async o => { S.haber.push(o); }, async () => S.uyan.map(c => ({ gun, cins: c, u: ["a", "b", "c"].map(k => c[0] + k) })), T(GUN + s), cek, true) }; }, t = s => T(GUN + s);
  let g = kr(); g.S.uyan = []; await g.tik("01:07:00"); bak("hazırlık: manken görseli uymadan başlamaz", !g.S.gon.length); g.S.uyan = ["erkek"]; await g.tik("01:24:00", {}); await g.tik("01:24:00"); bak("hazırlık: görsel uyunca o kombin için hemen başlar", g.S.gon.length === 1 && g.S.gon[0].is === "hazirla" && g.S.gon[0].yuva === "erkek", g.S.gon);
  g.S.uyan.push("kadin"); g.S.isler = [{ status: "in_progress", event: "workflow_dispatch" }]; await g.tik("01:37:00"); bak("hazırlık: süren iş varken başlamaz", g.S.gon.length === 1); g.S.isler = []; g.S.video.erkek = t("01:35:00"); await g.tik("02:07:00"); bak("hazırlık: hazır olan yinelenmez, haber gece gitmez", g.S.gon.length === 2 && g.S.gon[1].yuva === "kadin" && !g.S.haber.length, g.S);
  g.S.video.kadin = t("02:15:00"); await g.tik("09:07:00"); await g.tik("09:24:00"); bak("hazırlık: sabah iki video için birer haber", g.S.haber.length === 2 && g.S.gon.length === 2 && /18:30/.test(g.S.haber[0].metin), g.S.haber);
  g.S.f = 750; await g.tik("13:07:00"); bak("hazırlık: fiyat değişince ikisi yeniden üretilir", g.S.gon.length === 3 && g.S.gon[2].yuva === ""); for (const s of ["13:24:00", "13:37:00", "14:07:00", "14:37:00", "15:07:00"]) await g.tik(s); bak("hazırlık: olmayan video en çok 3 kez denenir, haber yinelenmez", g.S.gon.length === 5 && g.S.haber.length === 2, g.S.gon.length);
  g.S.f = 800; for (const s of ["16:57:00", "17:07:00", "18:37:00", "19:07:00", "20:37:00"]) await g.tik(s); bak("hazırlık: paylaşım penceresinde başlamaz", g.S.gon.length === 5, g.S.gon.length);
  { g.S.isler = [{ created_at: new Date(t("17:07:06")).toISOString(), status: "completed", conclusion: "success", event: "workflow_dispatch", display_title: "Sosyal medya (hazırlık)" }]; await W.sosyalTik({ GITHUB_ANAHTAR: "x" }, g.D, async o => { g.S.haber.push(o); }, t("17:24:00"), g.cek, true); bak("hazırlık: paylaşım işi sayılmaz", g.S.gon.at(-1).is === "paylas", g.S.gon.at(-1));
    g.S.isler[0].display_title = "Sosyal medya"; await W.sosyalTik({ GITHUB_ANAHTAR: "x" }, g.D, async o => { g.S.haber.push(o); }, t("17:37:00"), g.cek, true); bak("hazırlık: aynı gün ikinci kez 'video hazır' haberi gitmez", g.S.haber.length === 2, g.S.haber); } }
// --- Günün kombin videoları yönetim sayfasında (api/kombin-video.js) ---
{ const V = await import("../../api/kombin-video.js"), { deflateRawSync } = await import("node:zlib"), ham = Buffer.from("video ".repeat(50)), env = { GITHUB_ANAHTAR: "x" };
  const zip = tur => { const ad = Buffer.from("erkek.mp4"), ic = tur ? deflateRawSync(ham) : ham, y = Buffer.alloc(30), m = Buffer.alloc(46), s = Buffer.alloc(22); y.writeUInt32LE(0x04034b50); y.writeUInt16LE(tur, 8); y.writeUInt16LE(9, 26);
    m.writeUInt32LE(0x02014b50); m.writeUInt16LE(tur, 10); m.writeUInt32LE(ic.length, 20); m.writeUInt32LE(ham.length, 24); m.writeUInt16LE(9, 28); s.writeUInt32LE(0x06054b50); s.writeUInt16LE(1, 10); s.writeUInt32LE(30 + 9 + ic.length, 16); return Buffer.concat([y, ad, ic, m, ad, s]); };
  const A = {}, S = { bas: 0, kod: 204, tur: 0, gizli: 0, kayit: {} }, D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; } }, w = (b, h = 1) => ({ head_branch: b, repository_id: 1, head_repository_id: h });
  const cek = async (u, i = {}) => { if (u.includes("/dispatches")) { S.bas++; return new Response(null, { status: S.kod }); } if (u.includes("durum.json")) return Response.json(S.kayit); if (u === "https://depo/zip") { if ((i.headers || {}).authorization) S.gizli = 1; return new Response(zip(S.tur)); }
    if (u.endsWith("/7/zip")) return new Response(null, { status: 302, headers: { location: "https://depo/zip" } }); if (u.includes("name=kombin-" + GUN.slice(0, 10) + "-erkek")) return Response.json({ artifacts: [{ id: 9, created_at: "2099-01-01", workflow_run: w("main", 2) }, { id: 8, created_at: "2099-01-01", workflow_run: w("deneme") }, { id: 6, created_at: "2026-01-01", workflow_run: w("main") }, { id: 7, created_at: "2026-01-02", workflow_run: w("main") }] }); return Response.json({ artifacts: [] }); };
  const t = s => T(GUN + s); let L = await V.kombinVideoListe(env, D, t("17:20:00"), cek, true); bak("video: yalnız ana dalda üretilen son dosya gösterilir", L.l[0].video === 7 && !L.l[1].video && L.l[0].kalan === 70, L);
  const oku = async () => Buffer.from(await V.kombinVideoIzle(env, "erkek", t("17:20:00"), cek)).equals(ham); let iyi = await oku(); S.tur = 8; iyi = iyi && await oku(); bak("video: zip içinden aynen çıkar, anahtar dosya deposuna gitmez", iyi && !S.gizli); bak("video: olmayan video boş döner", await V.kombinVideoIzle(env, "kadin", t("17:20:00"), cek) === null);
  let r = await V.kombinVideoDur(env, D, { yuva: "kadin", dur: true }, t("12:00:00"), cek, true); bak("video: önceden durdurulur, iş başlatılmaz", r.l[1].dur && !r.l[0].dur && !S.bas && (await V.durOku(D, t("12:00:00"))).length === 1, r);
  r = await V.kombinVideoDur(env, D, { yuva: "erkek", dur: true }, t("17:30:00"), cek, true); bak("video: zamanlanmış olabilecek video için iş hemen başlar", S.bas === 1 && r.l[0].dur); r = await V.kombinVideoDur(env, D, { yuva: "erkek", dur: false }, t("17:40:00"), cek, true); bak("video: yeniden açılınca zamanlanır", S.bas === 2 && !r.l[0].dur && r.l[1].dur);
  S.kod = 500; r = await V.kombinVideoDur(env, D, { yuva: "erkek", dur: true }, t("17:50:00"), cek, true); bak("video: geri çekme başlatılamazsa söylenir", /geri çekilemedi/.test(r.hata)); bak("video: son dakikalarda ve saatinden sonra durdurulamaz", /yetişmez/.test((await V.kombinVideoDur(env, D, { yuva: "erkek", dur: true }, t("18:25:00"), cek, true)).hata) && /geçti/.test((await V.kombinVideoDur(env, D, { yuva: "erkek", dur: true }, t("18:31:00"), cek, true)).hata));
  { const G = [], B = { denemeGonder: async o => { G.push(o); return S.yok ? { hata: "telefon yok" } : { ok: true }; } }, D2 = { ...D, epostaKim: async e => e === "a@b.c" ? ["u:g:1"] : [] }; await V.videoHaber(env, D2, { baslik: "x" }, B); const ilk = G.pop();
    const yok = await V.kombinVideoKime(env, D2, "z@z.z", B); S.yok = 1; const tel = await V.kombinVideoKime(env, D2, "a@b.c", B); S.yok = 0; bak("video haberi: üye ya da telefon yoksa kaydedilmez, haber test hesabına gider", !ilk.kim && yok.hata && tel.hata && !A.sosyalKime);
    G.length = 0; await V.kombinVideoKime(env, D2, "a@b.c", B, cek); await V.videoHaber(env, D2, { baslik: "x" }, B); bak("video haberi: seçilen hesabın telefonuna gider, önce deneme gönderilir; e-posta saklanmaz", G.length === 2 && G.every(o => o.kim[0] === "u:g:1") && !/@/.test(A.sosyalKime), G);
    S.yok = 1; G.length = 0; await V.videoHaber(env, D2, { baslik: "x" }, B); bak("video haberi: hesabın telefonu kalmadıysa test hesabına gider", G.length === 2 && !G[1].kim); }
  bak("video: geçersiz istek reddedilir, ertesi gün liste boşalır", !!(await V.kombinVideoDur(env, D, { yuva: "x" }, t("12:00:00"), cek, true)).hata && !(await V.durOku(D, t("12:00:00") + 864e5)).length); }
// --- Gece sayfa okuması (geceTik) ---
{ const gk = () => { const A = {}, S = { isler: [], kod: 204, bas: 0 }, D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; } };
    const cek = async (u, i) => { if (S.kopuk) throw 0; if (u.includes("/runs")) return Response.json({ workflow_runs: S.isler }); if (i.method === "POST" && u.includes("beden.yml/dispatches") && !JSON.parse(i.body).inputs) S.bas++; return new Response(null, { status: S.kod }); };
    return { S, tik: (s, env = { GITHUB_ANAHTAR: "x" }) => W.geceTik(env, D, T(GUN + s), cek) }; }, is = (s, status, conclusion, display_title = "Beden okuma") => ({ created_at: new Date(T(GUN + s)).toISOString(), status, conclusion, display_title });
  let g = gk(); await g.tik("02:37:00"); await g.tik("09:07:00"); await g.tik("03:07:00", {}); bak("gece: saat dışında ve anahtarsız başlatmaz", g.S.bas === 0);
  g.S.isler = [is("00:40:00", "completed", "success", "Beden okuma (hızlı)")]; await g.tik("03:07:00"); bak("gece: 03:07'de başlatır, hızlı okuma tam okuma sayılmaz", g.S.bas === 1);
  g.S.isler = [is("03:07:05", "in_progress", null)]; await g.tik("03:24:00"); await g.tik("04:24:00"); bak("gece: süren okuma varken başlatmaz", g.S.bas === 1);
  g.S.isler = [is("03:07:05", "completed", "failure")]; await g.tik("04:37:00"); await g.tik("05:07:00"); await g.tik("05:24:00"); bak("gece: kalan okuma bir kez yeniden başlatılır", g.S.bas === 2, g.S.bas);
  g = gk(); g.S.isler = [is("03:07:05", "completed", "success")]; const s1 = await g.tik("04:37:00"); bak("gece: tam okuma bittiyse durur", s1.tamam && g.S.bas === 0);
  g = gk(); g.S.kopuk = 1; await g.tik("03:07:00"); g.S.kopuk = 0; await g.tik("03:24:00"); bak("gece: GitHub'a ulaşılamazsa sonraki uyanışta başlatır", g.S.bas === 1); }

// --- Yayın durdu mu (api/yayin-bak.js) ---
const YB = await import("data:text/javascript;base64," + Buffer.from(fs.readFileSync(new URL("../../api/yayin-bak.js", import.meta.url), "utf8").replace(/import \{ donem \}[^\n]*/, "const donem = " + W.donem.toString().replace(/SAAT/g, "3600e3") + ";")).toString("base64"));
const yb = () => { const A = {}, S = { ana: { donem: new Date(D0).toISOString(), at: new Date(T(GUN + "12:26:00")).toISOString() }, isler: [], jobs: [], gitti: [], n: 0 }; S.canli = S.ana;
  const D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; } };
  const cek = async (u, i) => { S.n++; if (S.kopuk) throw 0; if (i && i.method === "POST") { if (u.includes("yayin.yml/dispatches") && JSON.parse(i.body).ref === "main") S.bas = (S.bas || 0) + 1; return new Response(null, { status: 204 }); } return Response.json(u.includes("raw.github") ? S.ana : u.includes("dipbu.app") ? S.canli : u.includes("/jobs") ? { jobs: S.jobs } : { workflow_runs: S.isler }); };
  return { S, bak: (s, haber) => YB.yayinBak({ GITHUB_ANAHTAR: "gizli-deger" }, D, async o => { S.gitti.push(o); return { ok: true }; }, haber, T(GUN + s), cek) }; };
let y = yb(); y.S.isler = [{ id: 1, status: "completed", conclusion: "success" }]; await y.bak("14:37:00"); bak("yayın: her şey yolundaysa haber yok", !y.S.gitti.length, y.S.gitti);
y.S.isler.unshift({ id: 2, status: "completed", conclusion: "failure" }); await y.bak("15:07:00"); await y.bak("15:37:00"); bak("yayın: kalan yayın tek kez haber verilir", y.S.gitti.length === 1 && y.S.gitti[0].baslik === "Site yayını durdu", y.S.gitti);
y = yb(); y.S.isler = [{ id: 3, status: "in_progress", conclusion: null }]; await y.bak("12:36:00", true); bak("yayın: haber gelse de kalan parça yoksa bildirim yok", !y.S.gitti.length);
y.S.jobs = [{ conclusion: "failure" }]; await y.bak("12:37:00", true); bak("yayın: iş kapanmadan kalan parça görülür", y.S.gitti.length === 1); { const n = y.S.n; await y.bak("12:37:05", true); bak("yayın: art arda haber istek üretmez", y.S.n === n); }
y = yb(); y.S.canli = { at: new Date(D0 - 12 * 36e5).toISOString() }; await y.bak("12:50:00"); const erken = y.S.gitti.length; y.S.isler = [{ id: 4, status: "queued" }]; await y.bak("13:20:00"); const surerken = y.S.gitti.length; y.S.isler = []; await y.bak("13:20:30"); bak("yayın: fiyat 40 dk siteye çıkmazsa haber, süren yayın varken değil", !erken && !surerken && y.S.gitti.length === 1, y.S.gitti);
y = yb(); y.S.ana = y.S.canli = { donem: new Date(D0 - 12 * 36e5).toISOString(), at: new Date(D0 - 11 * 36e5).toISOString() }; await y.bak("13:37:00"); const e1 = y.S.gitti.length; await y.bak("13:45:00"); bak("yayın: dönem 100 dakikada okunmadıysa haber", !e1 && y.S.gitti.length === 1 && y.S.gitti[0].baslik === "Fiyatlar güncellenmedi", y.S.gitti);
y = yb(); y.S.kopuk = 1; await y.bak("14:37:00"); bak("yayın: ağ hatasında yanlış haber yok", !y.S.gitti.length);

{ const an = s => new Date(T(GUN + s)).toISOString(), is = (id, s, conclusion = "failure", event = "workflow_dispatch") => ({ id, status: "completed", conclusion, event, updated_at: an(s) });
  y = yb(); y.S.canli = { at: new Date(D0 - 12 * 36e5).toISOString() }; y.S.isler = [is(11, "12:50:00")];
  await y.bak("12:51:00", true); await y.bak("13:07:00"); bak("yayın yeniden: ilk 25 dakikada başlatmaz", !y.S.bas);
  await y.bak("13:37:00"); bak("yayın yeniden: bekleyen fiyat için kendiliğinden başlatır", y.S.bas === 1, y.S.bas);
  y.S.isler.unshift({ id: 12, status: "in_progress", event: "workflow_dispatch" }); await y.bak("13:39:00"); bak("yayın yeniden: süren yayın varken başlatmaz", y.S.bas === 1);
  y.S.isler[0] = is(12, "13:50:00"); await y.bak("14:37:00"); bak("yayın yeniden: yine kalırsa yeniden dener, haber tek kalır", y.S.bas === 2 && y.S.gitti.length === 1, [y.S.bas, y.S.gitti]);
  for (const s of ["15:07:00", "15:37:00", "16:07:00", "16:37:00", "17:07:00"]) await y.bak(s); bak("yayın yeniden: aynı fiyatlar için en çok 5", y.S.bas === 5, y.S.bas);
  y.S.canli = y.S.ana; await y.bak("17:37:00"); bak("yayın yeniden: fiyatlar canlıdaysa durur", y.S.bas === 5);
  y = yb(); y.S.isler = [is(13, "12:50:00", "failure", "push")]; await y.bak("14:37:00"); bak("yayın yeniden: yalnız kod yayını kaldıysa başlatmaz", !y.S.bas && y.S.gitti.length === 1); }

// --- Bir mağazanın ürünleri birden azaldı (pencere.js azalan) ---
{ const t0 = T(GUN + "00:26:00"), oz = (n, onceki, saat = 0, ek = {}) => P.ozet({ at: new Date(t0 + saat * 36e5).toISOString(), stores: [Object.assign({ store: "jeanslab", items: 9, lm: "", kat: n, beden: { neden: { "okuma-eski": 3300 } } }, ek)] }, onceki, []);
  const a = oz(4247, null), b = oz(927, a, 12), c = oz(930, b, 24), d = oz(4100, c, 36), e = oz(935, c, 90), f = oz(undefined, a, 12, { error: "HTTP 500" });
  bak("azalan: ilk okumada ve küçük değişimde uyarı yok", !Object.keys(a.azalan).length && !Object.keys(oz(3500, a, 12).azalan).length);
  bak("azalan: 4.247'den 927'ye inince yazılır, sürerken aynı olay kalır", b.azalan.jeanslab.join() === ["4247", "927", b.at, "okunmamis"].join() && c.azalan.jeanslab[0] === 4247 && c.azalan.jeanslab[2] === b.at, [b, c]);
  bak("azalan: ürünler dönünce ya da 3 gün sonra kalkar", !d.azalan.jeanslab && !e.azalan.jeanslab, [d, e]); bak("azalan: okunamayan mağazada eski sayı durur, uyarı yok", f.say.jeanslab === 4247 && !f.azalan.jeanslab && !oz(0, a, 12, { gizli: 1 }).azalan.jeanslab, f);
  const y = yb(); y.S.ana = y.S.canli = Object.assign({}, y.S.ana, { azalan: b.azalan }); await y.bak("14:37:00"); await y.bak("15:37:00"); bak("azalan: yöneticiye tek bildirim", y.S.gitti.length === 1 && /4247 üründen 927/.test(y.S.gitti[0].metin), y.S.gitti); }

// --- Eski feed dosyası (bayat.js) ---
{ const { bayatlar } = require("./bayat.js"), t = T(GUN + "12:26:00"), m = (s, saat, r = {}) => ({ cfg: { store: s }, r: Object.assign({ items: 5 }, r), tz: { lm: new Date(t - saat * 36e5).toUTCString() } }), g = (...x) => bayatlar([m("a", 0.2), m("b", 0.3), m("c", 12.2), ...x], t).gizle.join();
  bak("eski dosya: 36 saati geçen gizlenir, geçmeyen kalır", g(m("x", 35), m("y", 37)) === "y");
  bak("eski dosya: fiyatı sayfasından okunan gizlenmez; ilk okumayı bekleyen en çok 9 gün", g(m("x", 200, { sayfaFiyat: 1 })) === "" && g(m("x", 170, { ilkOkuma: true })) === "" && g(m("x", 220, { ilkOkuma: true })) === "x"); }

// --- Yayın kapısı (tools/yayin-kapisi.js) ---
const { veriMi, uyariMi } = require("../yayin-kapisi.js"), BOT = "dipbu-bot@users.noreply.github.com", VER = ["data/products.js", "data/detay/gap.js", "data/yenileme.json", "indirim/x-1.html", "index.html", "tools/feed/last-run.json", "sitemap.xml"];
bak("kapı: yalnız botun ürettiği dosyalar veri yayınıdır", veriMi([BOT, BOT], VER));
bak("kapı: araya kod girdiyse bütün testler zorunlu", !veriMi([BOT, "biri@x"], VER) && ["assets/app.js", "sw.js", "tools/feed/run.js", "api/worker.js", ".github/workflows/feed.yml", "data/uygulama.js", "assets/app.css"].every(d => !veriMi([BOT], VER.concat(d))) && !veriMi([], []));
bak("kapı: kombin önerisi uyarı olur", ["AI senaryo: doğa yürüyüşü kombini · kadin", "AI senaryo (hatalı model planı): koşu için kombin · erkek", "kampanya: mağaza sayfasında yalnız geçerli olanlar", "kampanya: gün içinde bitenin saati yazar, kapsamı “Seçili ürünler”", "günün kombini: sayfada toplam, Kaydet, Paylaş"].every(uyariMi));
bak("kapı: ürün, fiyat, stok, beden, sepet ve bilinmeyen test durdurur", ["kampanya: JS hatası yok", "kampanya: hiç kampanya yoksa bölüm yok, ürünler duruyor", "AI: toplam fiyat yazıyor", "AI: JS hatası yok", "günün kombini: bugün kadın ve erkek için en az 3 parça, her parça fotoğraflı, bağlantılı, fiyatlı", "gizlenen ürün: kombindeki parça aynı ürün kalıyor", "sepet: x", "arama: x", "yeni bir test", "AI (21 Aralık): beden M seçiliyken parça adaylarında bedeni bilinmeyen ürün yok", "fiyat takibi"].every(a => !uyariMi(a)));
console.log(kaldi ? kaldi + " test başarısız" : "hepsi geçti"); process.exit(kaldi ? 1 : 0);
