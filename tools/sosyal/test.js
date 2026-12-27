/* node tools/sosyal/test.js: seçim kuralları, yazılar ve paket (ağa çıkmaz, tarayıcı gerekmez) */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert");
const S = require("./sec"); let n = 0; const t = (ad, k) => { assert.ok(k, ad); n++; };
const GUN = "2026-12-22", SIMDI = Date.parse("2026-12-22T13:40:00+03:00");   // Salı: onaylı günü
const urun = (i, o = {}) => ({ s: "m" + i, b: "Marka" + i, n: "Kadın Kaban " + i, now: 1000, old: o.onc || 1500 + i * 100, p: ["mont", "bot", "triko", "ceket", "canta", "gomlek"][i % 6], g: ["kadin"], u: "https://x/" + i, img: "https://x/" + i + ".jpg", sz: ["S", "M", "L", "XL"], dip: 1000, tk: 8, dd: 1, onc: 1500 + i * 100, ...o });
const kur = l => ({ DEALS: l, BRANDS: {}, IMG_OK: Object.fromEntries(l.map(x => [x.s, true])), PRODUCT_SEEN: Object.fromEntries(l.map(x => [x.s, "2026-12-22T12:24"])) });
const G0 = l => { const g = {}; l.forEach(x => { (g[x.s] = g[x.s] || {})[x.u] = x.gec || [[1, x.onc], [9, x.now]]; }); return s => g[s]; };
const sec = (l, d = {}, simdi = SIMDI) => S.onayliSec(kur(l), GUN, d, G0(l), simdi).map(x => x.u.slice(10));
const dort = [0, 1, 2, 3].map(i => urun(i));
t("dört uygun ürün seçilir, en çok düşen başta", sec(dort).join() === "3,2,1,0");
const cik = (ad, o) => t(ad, !sec([...dort, urun(4, { onc: 4000, ...o })]).includes("4"));
cik("çocuk ürünü yok", { g: ["cocuk"] }); cik("iç giyim yok", { p: "icgiyim" }); cik("ev ürünü yok", { p: "evsofra" }); cik("üç bedenli giysi yok", { p: "gomlek", sz: ["S", "M", "L"] });
cik("eski düşüş yok", { dd: 3 }); cik("daha ucuzu ölçülmüşse yok", { dip: 800 }); cik("%20'den az düşüş yok", { onc: 1200 }); cik("mağazanın yazdığı eski fiyat düşüş sayılmaz", { onc: undefined, gec: [[1, 1000]] });
cik("mağazanın eski fiyatı kaydımızdan farklıysa yok", { old: 2000 });
cik("kısa süreli zam düşüş sayılmaz (önceki en düşük fiyat ölçüt)", { gec: [[1, 1050], [7, 4000], [9, 1000]] });
t("geçmişi okunamayan mağaza alınmaz", S.onayliSec(kur(dort), GUN, {}, () => null, SIMDI).length === 0);
t("eski veriyle paylaşılmaz", sec(dort, {}, SIMDI + 20 * 3600e3).length === 0);
t("üçten az ürünle paylaşılmaz", sec(dort.slice(0, 2)).length === 0);
t("14 gün içinde paylaşılan ürün yinelenmez", !sec(dort, { urun: { "https://x/3": "2026-12-15" } }).includes("3"));
const saat = [5, 6].map(i => urun(i, { p: "taki", onc: 3000 }));
t("gönderide en çok bir saat/takı", sec([...dort, ...saat]).filter(u => u === "5" || u === "6").length === 1);
t("haftada bir saat/takı", !sec([...dort, ...saat], { taki: "2026-12-18" }).some(u => u === "5" || u === "6"));
const O = S.gonderi(kur(dort), GUN, {}, G0(dort), SIMDI, [], "onayli");
t("açıklama Reklam ile başlar, sınırlar içinde, en çok 5 etiket", O.tur === "onayli" && O.yazi.startsWith("Reklam") && O.yazi.length < 2200 && (O.yazi.match(/#/g) || []).length <= 5);

const pc = (rol, f, ad = "Parça") => ({ p: { s: "kot", b: "M", n: ad, f: Math.round(f), tamF: f, img: "https://x/" + rol + ".jpg", u: "https://x/" + rol }, m: { img: "https://x/" + rol + ".jpg", rol } });
const K = (...l) => ({ baslik: "Ofis için", parcalar: l.map(x => x.p), mnk: l.map(x => x.m) });
const V = (bugun, yarin, erkek) => ({ ...kur(dort), PRODUCT_SEEN: { kot: "2026-12-24T12:28" }, GUNUN_KOMBINI: { at: "2026-12-24T09:30:00Z", gunler: { "2026-12-24": { kadin: bugun, erkek }, "2026-12-25": { kadin: yarin } } } });
const P = "2026-12-24", PS = Date.parse("2026-12-24T13:40:00+03:00"), uygun = K(pc("ust", 900), pc("alt", 1200), pc("ayak", 1500));
const GK = W => () => Object.fromEntries(Object.values(W.GUNUN_KOMBINI.gunler).flatMap(g => Object.values(g)).filter(Boolean).flatMap(k => k.parcalar).map(p => [p.u, [[1, p.tamF + 500], [9, p.tamF]]]));
const kg = (W, g = P, h = GK(W), z = PS) => S.kombinGonderi(W, g, "kadin", {}, z, h);
t("açıklamada o gönderinin sayfası var, numara ilerler", O.yazi.includes("dipbu.app/k/1\n") && S.gonderi(kur(dort), GUN, { no: 4 }, G0(dort), SIMDI, [], "onayli").no === 5);
t("uygun kombin yoksa Dipbu onaylı, günde en çok bir kez", S.gonderi(kur(dort), GUN, {}, G0(dort), SIMDI, [], "erkek").tur === "onayli" && !S.gonderi(kur(dort), GUN, { paket: { [GUN + "|erkek"]: { tur: "onayli" } } }, G0(dort), SIMDI, [], "kadin"));
t("her gün bir erkek, bir kadın", require("./ayar").gunluk.map(x => x.tur + x.saat).join() === "erkek18:30,kadin20:30");
t("uygun kombin: toplam doğru, açıklamada yazar", kg(V(uygun)).toplam === 3600 && kg(V(uygun)).yazi.includes("3.600 TL"));
{ const k = kg(V(K(pc("ust", 999.99), pc("alt", 2099.9), pc("ayak", 1999.99))));
  t("fiyatlar kuruşuyla yazar, toplam tam", k.toplam === 5099.88 && k.toplamYazi === "5.099,88 TL" && k.parca[0].f === "999,99 TL" && k.yazi.includes(": 2.099,90 TL"));
  t("fiyat geçmişiyle uyuşmayan kombin paylaşılmaz", kg(V(uygun), P, () => null) === null && kg(V(uygun), P, () => ({ "https://x/ust": [[9, 850]], "https://x/alt": [[9, 1200]], "https://x/ayak": [[9, 1500]] })) === null);
  t("mağazanın fiyatı bugün okunmadıysa kombin paylaşılmaz", kg({ ...V(uygun), PRODUCT_SEEN: { kot: "2026-12-23T12:28" } }) === null); }
{ const T = require("./tasarim"), G = kg(V({ ...uygun, moda: "Bordo" })); G.parca.forEach(p => p.veri = "data:," + p.rol); const h = T.video(G), g = [...h.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1]).filter(a => !/svg/.test(a));
  t("videoda ve açıklamada yapay zekâ mankeni yok: yalnız ürün fotoğrafları", new Set(g).size === 3 && g.every(a => /^data:,(ust|alt|ayak)$/.test(a)) && !/manken|yapay zek/i.test(h.replace(/<style>[\s\S]*?<\/style>/, "") + G.yazi));
  t("video müziğin vuruşuyla biter, moda adı ve toplam yazar", Math.abs(T.sureOf(G) / require("./ses").VURUS % 1) < 1e-6 && h.includes("Bordo") && h.includes("3.600 TL")); }
t("moda adı varsa açıklamada, yoksa satır yok", kg(V({ ...uygun, moda: "Bordo ve gri" })).yazi.includes("\nSezonun modası: Bordo ve gri\n\n") && !kg(V(uygun)).yazi.includes("modası"));
t("moda cümlesi adın altında, ad yoksa yazılmaz", kg(V({ ...uygun, moda: "Bordo", modaCumle: "Kışın rengi bordo." })).yazi.includes("\nSezonun modası: Bordo\nKışın rengi bordo.\n\n") && !kg(V({ ...uygun, modaCumle: "Kışın rengi bordo." })).yazi.includes("Kışın rengi"));
t("10.000 TL üstü yerine yarınki kombin", kg(V(K(pc("ust", 7500), pc("alt", 1500), pc("ayak", 1500)), uygun)).kombin === "2026-12-25|kadin");
{ const p = [{ rol: "ust" }, { rol: "alt" }, { rol: "ayak" }], a = [4, 5, 6, 7].map(n => S.acilis(n, p, 4600));
  t("açılışlar döner, tavan toplamı aşmaz", a.map(x => x.ad).join() === "soru,tavan,tavan,soru" && a[1].yazi[0] === "5.000 TL'nin altında" && S.acilis(5, p, 5000).yazi[0] === "5.500 TL'nin altında");
  t("ayakkabısız kombine tam kombin denmez", S.acilis(5, p.slice(0, 2), 4600).ad === "soru"); }
t("kışın dış giyimsiz elbise yok", kg(V(K(pc("tek", 1000), pc("ayak", 1000), pc("canta", 1000)))) === null);
t("kışın yazlık parça yok", kg(V(K(pc("ust", 900, "Kısa Kollu Gömlek"), pc("alt", 1200), pc("ayak", 1500)))) === null);
t("fiyatı olmayan parça varsa toplam yazılmaz", kg(V(K(pc("ust", 0), pc("alt", 1200), pc("ayak", 1500)))) === null);
t("daha önce paylaşılan kombin yinelenmez", S.kombinGonderi(V(uygun), P, "kadin", { kombin: { [P + "|kadin"]: "2026-12-23" } }, PS, GK(V(uygun))) === null);
t("ürün adındaki mağaza kodu ve baştaki cinsiyet yazılmaz", S.temizAd("Kadın Siyah Koşu Eldiveni N.101.5976.001.XS") === "Siyah Koşu Eldiveni" && S.temizAd("JOF01012-040 Kadın Kolye") === "Kolye");

t("görseldeki kısa ad ürünün kendi adından", [["Uzun Kollu Kruvaze Ekose Kaban", "mont", "Kaban"], ["Süet Deri Taba Bağcıklı Loafer", "ayakkabi", "Loafer"], ["Deri Siyah Bowling Omuz Çantası", "canta", "Omuz çantası"], ["Gore-Tex Botanik", "bot", "Bot"], ["Regular Fit Gömlek - Beyaz", "gomlek", "Gömlek"]].every(([a, k, b]) => S.kisaAd(a, k) === b));

const D = fs.mkdtempSync(path.join(os.tmpdir(), "sosyal-"));
try {
  const { paketle } = require("./paketle"), C = path.join(D, "cikti"), DF = path.join(D, "durum.json"); fs.mkdirSync(C); for (const f of ["kadin.mp4", "erkek.mp4", "kadin-hikaye.jpg", "erkek-hikaye.jpg"]) fs.writeFileSync(path.join(C, f), f);
  const g = (gun, yuva, no, o) => ({ yuva, tur: "kombin", bicim: "video", gun, saat: yuva === "erkek" ? "18:30" : "20:30", yazi: "Reklam " + no, dosyalar: [yuva + ".mp4"], hikaye: yuva + "-hikaye.jpg", urunAdres: ["https://x/" + no], kombin: gun + "|" + yuva, sayfa: { no, tur: "onayli", gun, baslik: "Başlık", parcalar: [{ u: "https://x/1", b: "Marka", n: "Ürün", f: 100 }] }, ...o });
  const calis = (...l) => { fs.writeFileSync(path.join(C, "gonderiler.json"), JSON.stringify(l)); return paketle(C, DF); }, oku = f => JSON.parse(fs.readFileSync(path.join(D, f))), var_ = f => fs.existsSync(path.join(D, f));
  t("iki gönderi paketlenir, saat sırasıyla", calis(g(GUN, "kadin", 1), g(GUN, "erkek", 2)) === 2 && oku("paket/paket.json").map(x => x.yuva).join() === "erkek,kadin");
  const p = oku("paket/paket.json")[1];
  t("pakette açıklama, bağlantı, video ve hikâye var", p.aciklama === "Reklam 1" && p.baglanti === "https://dipbu.app/k/1" && p.dosyalar[0].endsWith("/sosyal/paket/" + GUN + "/kadin.mp4") && p.hikaye.endsWith("/kadin-hikaye.jpg") && var_("paket/" + GUN + "/kadin.mp4") && var_("paket/" + GUN + "/kadin-hikaye.jpg"));
  t("aynı gün ve tür ikinci kez hazırlanmaz", calis(g(GUN, "kadin", 9)) === 0 && oku("paket/paket.json").length === 2 && !var_("sayfa/9.json"));
  t("kayıt: numara, ürün, kombin ve kalıcı sayfa", oku("durum.json").no === 2 && oku("durum.json").urun["https://x/1"] === GUN && oku("durum.json").kombin[GUN + "|kadin"] === GUN && oku("sayfa/1.json").baslik === "Başlık");
  { const { yaz: sayfaYaz } = require("./sayfa"), K = path.join(D, "kok"), M = "https://dipbu-api.dipbu-app.workers.dev/manken/" + "a".repeat(32) + ".jpg"; fs.mkdirSync(path.join(K, "gunun-kombini"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "../../gunun-kombini/kadin.html"), path.join(K, "gunun-kombini/kadin.html"));
    const P = (i, o) => ({ u: "https://x/" + i, b: "Marka", n: "Ürün <" + i + ">", f: 100, ...o });
    fs.writeFileSync(path.join(D, "sayfa/12.json"), JSON.stringify({ no: 12, tur: "kombin", gun: GUN, cins: "kadin", baslik: "Hafta sonu", gorsel: M, taze: 1, parcalar: [P(1), P(2), P(3, { yok: 1 })] })); fs.writeFileSync(path.join(D, "sayfa/13.json"), "{bozuk");
    const n2 = sayfaYaz(path.join(D, "sayfa"), K), w = {}, h = fs.readFileSync(path.join(K, "k/12.html"), "utf8"); for (const f of ["liste", "12", "1"]) new Function("window", fs.readFileSync(path.join(K, "data/k", f + ".js"), "utf8"))(w);
    t("sayfalar: yeni başta, bozuk kayıt atlanır, satıştan kalkan toplama girmez", n2 === 3 && w.DIPBU_K_LISTE.map(x => x.no).join() === "12,2,1" && w.DIPBU_K_LISTE[0].top === 200 && !w.DIPBU_K[12].eski && w.DIPBU_K[1].eski === 1);
    t("sayfa başlığı, görseli ve adresi o gönderinin", h.includes("<title>Hafta sonu · Dipbu</title>") && h.includes('og:image" content="https://dipbu.app/api/manken/' + "a".repeat(32) + '.jpg"') && w.DIPBU_K_LISTE[0].gorsel.startsWith("https://dipbu.app/api/")  && h.includes('canonical" href="https://dipbu.app/k/12"') && !h.includes("og:image:width") && !h.includes("<1>") && h.includes('content="noindex'));
    t("kayıt yokken liste boş yazılır, yayın durmaz", sayfaYaz(path.join(D, "yok"), K) === 0 && /= \[\];/.test(fs.readFileSync(path.join(K, "data/k/liste.js"), "utf8"))); }
  calis(g("2026-12-27", "kadin", 14));
  t("eski günün dosyaları silinir, kaydı ve sayfası kalır", !var_("paket/" + GUN) && oku("paket/paket.json").length === 1 && oku("durum.json").paket[GUN + "|kadin"] && var_("sayfa/1.json"));
} finally { fs.rmSync(D, { recursive: true }); }
console.log("sosyal: " + n + " test geçti");
