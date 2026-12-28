/* Sunucunun zamanlanmış işleri (ağa çıkmaz): ürün güncellemesini, gece ve gündüz okumasını, paylaşımı başlatma kararı; yayın durdu mu. */
import fs from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url), P = require("./feed/pencere.js");
const W = await import("data:text/javascript;base64," + fs.readFileSync(new URL("../api/guncelleme.js", import.meta.url)).toString("base64"));
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "geçti " : "HATA  ") + ad + (ok ? "" : " " + JSON.stringify(ay))); };
const T = s => Date.parse(s + "+03:00"), GUN = "2026-12-22T", D0 = T(GUN + "12:00:00");
const lm = s => new Date(T(GUN + s)).toUTCString(), rap = (at, t, s, c) => ({ at: new Date(T(GUN + at)).toISOString(), stores: [{ store: "tac", items: 5, lm: t }, { store: "sp", items: 5, lm: s }, { store: "a", items: 5, lm: c || s }] });
const tamam = { donem: new Date(D0).toISOString() };
for (const [s, b] of [["12:00:00", "12:00:00"], ["11:59:59", "00:00:00"], ["23:59:00", "12:00:00"], ["00:00:00", "00:00:00"]])
  bak("dönem, araçlarla aynı " + s, W.donem(T(GUN + s)) === P.donem(T(GUN + s)));
// --- Worker ---
const kur = () => { const A = {}, S = { yen: null, isler: [], kod: 204, istek: [] };
  const D = { ayarOku: async k => A[k] || "", ayarYaz: async (k, v) => { A[k] = v; } };
  const cek = async (u, i) => { S.istek.push([u, i]); if (S.kopuk) throw 0; if (/raw\.github|\/contents\//.test(u)) return S.yen ? Response.json(S.yen) : new Response("", { status: 404 });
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
// --- Günün kombin videoları yönetim sayfasında (api/kombin-video.js) ---
{ const V = await import("../api/kombin-video.js"), { deflateRawSync } = await import("node:zlib"), ham = Buffer.from("video ".repeat(50)), env = { GITHUB_ANAHTAR: "x" };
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

// --- Depo okuması (depo gizliyken anahtarla) ve yönetimdeki iş durumları ---
{ const l = [], ag = kod => async (u, i) => { l.push([u, (i.headers || {}).authorization || ""]); return u.includes("/contents/") ? (kod === 200 ? Response.json({ yol: "anahtar" }) : new Response("", { status: kod })) : Response.json({ yol: "acik" }); }, env = { GITHUB_ANAHTAR: " gizli-deger\n" };
  let j = await W.depoOku(env, "sosyal", "durum.json", 1, ag(200)); bak("depo: anahtarla, doğru daldan okunur", j.yol === "anahtar" && l.length === 1 && l[0][0].endsWith("/contents/durum.json?ref=sosyal") && l[0][1] === "Bearer gizli-deger", l);
  l.length = 0; j = await W.depoOku(env, "main", "a.json", 1, ag(403)); bak("depo: anahtarın yetkisi yoksa eski yol, anahtar oraya gönderilmez", j.yol === "acik" && l.length === 2 && !l[1][1], l);
  l.length = 0; j = await W.depoOku({}, "main", "a.json", 1, ag(200)); bak("depo: anahtar yoksa eski yol", j.yol === "acik" && l.length === 1);
  bak("depo: ulaşılamazsa boş döner", (await W.depoOku(env, "main", "a.json", 1, async () => { throw 0; })) === null);
  const is = await W.islerOku(env, async u => u.includes("feed.yml") ? new Response("", { status: 500 }) : Response.json({ workflow_runs: [{ status: u.includes("api.yml") ? "queued" : "completed", conclusion: "success", created_at: "2026-12-28T00:00:00Z", html_url: "u" }] }));
  bak("işler: durum, süren iş ve alınamayan ayrılır", is["yayin.yml"].s === "success" && is["api.yml"].s === "suruyor" && is["feed.yml"] === null && Object.keys(await W.islerOku({})).length === 0, is); }

// --- Yayın durdu mu (api/yayin-bak.js) ---
const YB = await import("data:text/javascript;base64," + Buffer.from(fs.readFileSync(new URL("../api/yayin-bak.js", import.meta.url), "utf8").replace(/import \{ donem, depoOku \}[^\n]*/, "const donem = " + W.donem.toString().replace(/SAAT/g, "3600e3") + "; " + W.depoOku.toString())).toString("base64"));
const yb = () => { const A = {}, S = { ana: { donem: new Date(D0).toISOString(), at: new Date(T(GUN + "12:26:00")).toISOString() }, isler: [], jobs: [], gitti: [], n: 0 }; S.canli = S.ana;
  const D = { ayarOku: async x => A[x] || "", ayarYaz: async (x, v) => { A[x] = v; } };
  const cek = async (u, i) => { S.n++; if (S.kopuk) throw 0; if (i && i.method === "POST") { if (u.includes("yayin.yml/dispatches") && JSON.parse(i.body).ref === "main") S.bas = (S.bas || 0) + 1; return new Response(null, { status: 204 }); } return Response.json(/raw\.github|\/contents\//.test(u) ? S.ana : u.includes("dipbu.app") ? S.canli : u.includes("/jobs") ? { jobs: S.jobs } : { workflow_runs: S.isler }); };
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

// --- Bir mağazanın ürünleri birden azaldı: haber ---
{ const oz = (n, onceki, saat = 0) => P.ozet({ at: new Date(T(GUN + "00:26:00") + saat * 36e5).toISOString(), stores: [{ store: "jeanslab", items: 9, lm: "", kat: n, beden: { neden: { "okuma-eski": 3300 } } }] }, onceki, []), b = oz(927, oz(4247, null), 12);
  const y = yb(); y.S.ana = y.S.canli = Object.assign({}, y.S.ana, { azalan: b.azalan }); await y.bak("14:37:00"); await y.bak("15:37:00"); bak("azalan: yöneticiye tek bildirim", y.S.gitti.length === 1 && /4247 üründen 927/.test(y.S.gitti[0].metin), y.S.gitti); }
console.log(kaldi ? kaldi + " test başarısız" : "hepsi geçti"); process.exit(kaldi ? 1 : 0);
