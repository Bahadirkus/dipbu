/* Güncelleme zamanlaması testi (ağa çıkmaz): dönem hesabı, "feed'ler hazır mı" kararı. */
import fs from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url), P = require("./pencere.js"), { karar } = require("./hazir.js");
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "geçti " : "HATA  ") + ad + (ok ? "" : " " + JSON.stringify(ay))); };
const T = s => Date.parse(s + "+03:00"), GUN = "2026-12-22T", D0 = T(GUN + "12:00:00");
const M = [{ store: "a", slug: "a" }, { store: "tac", slug: "tac" }, { store: "sp", slug: "sportive" }, { store: "z", slug: "z", kapali: "x" }];

for (const [s, b] of [["12:00:00", "12:00:00"], ["11:59:59", "00:00:00"], ["23:59:00", "12:00:00"], ["00:00:00", "00:00:00"]])
  bak("dönem " + s, P.donem(T(GUN + s)) === T(GUN + b));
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

// --- Bir mağazanın ürünleri birden azaldı (pencere.js azalan) ---
{ const t0 = T(GUN + "00:26:00"), oz = (n, onceki, saat = 0, ek = {}) => P.ozet({ at: new Date(t0 + saat * 36e5).toISOString(), stores: [Object.assign({ store: "jeanslab", items: 9, lm: "", kat: n, beden: { neden: { "okuma-eski": 3300 } } }, ek)] }, onceki, []);
  const a = oz(4247, null), b = oz(927, a, 12), c = oz(930, b, 24), d = oz(4100, c, 36), e = oz(935, c, 90), f = oz(undefined, a, 12, { error: "HTTP 500" });
  bak("azalan: ilk okumada ve küçük değişimde uyarı yok", !Object.keys(a.azalan).length && !Object.keys(oz(3500, a, 12).azalan).length);
  bak("azalan: 4.247'den 927'ye inince yazılır, sürerken aynı olay kalır", b.azalan.jeanslab.join() === ["4247", "927", b.at, "okunmamis"].join() && c.azalan.jeanslab[0] === 4247 && c.azalan.jeanslab[2] === b.at, [b, c]);
  bak("azalan: ürünler dönünce ya da 3 gün sonra kalkar", !d.azalan.jeanslab && !e.azalan.jeanslab, [d, e]); bak("azalan: okunamayan mağazada eski sayı durur, uyarı yok", f.say.jeanslab === 4247 && !f.azalan.jeanslab && !oz(0, a, 12, { gizli: 1 }).azalan.jeanslab, f); }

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
