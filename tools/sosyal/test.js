/* node tools/sosyal/test.js: seçim kuralları, yazılar ve gönderim (sahte Buffer; ağa çıkmaz, tarayıcı gerekmez) */
"use strict";
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert");
const S = require("./sec"); let n = 0; const t = (ad, k) => { assert.ok(k, ad); n++; };
const GUN = "2026-12-22", SIMDI = Date.parse("2026-12-22T13:40:00+03:00");   // Salı: onaylı günü
const urun = (i, o = {}) => ({ s: "m" + i, b: "Marka" + i, n: "Kadın Kaban " + i, now: 1000, old: 5000, p: ["mont", "bot", "triko", "ceket", "canta", "gomlek"][i % 6], g: ["kadin"], u: "https://x/" + i, img: "https://x/" + i + ".jpg", sz: ["S", "M", "L", "XL"], dip: 1000, tk: 8, dd: 1, onc: 1500 + i * 100, ...o });
const kur = l => ({ DEALS: l, BRANDS: {}, IMG_OK: Object.fromEntries(l.map(x => [x.s, true])), PRODUCT_SEEN: Object.fromEntries(l.map(x => [x.s, "2026-12-22T12:24"])) });
const G0 = l => { const g = {}; l.forEach(x => { (g[x.s] = g[x.s] || {})[x.u] = x.gec || [[1, x.onc], [9, x.now]]; }); return s => g[s]; };
const sec = (l, d = {}, simdi = SIMDI) => S.onayliSec(kur(l), GUN, d, G0(l), simdi).map(x => x.u.slice(10));
const dort = [0, 1, 2, 3].map(i => urun(i));
t("dört uygun ürün seçilir, en çok düşen başta", sec(dort).join() === "3,2,1,0");
const cik = (ad, o) => t(ad, !sec([...dort, urun(4, { onc: 4000, ...o })]).includes("4"));
cik("çocuk ürünü yok", { g: ["cocuk"] }); cik("iç giyim yok", { p: "icgiyim" }); cik("ev ürünü yok", { p: "evsofra" }); cik("üç bedenli giysi yok", { p: "gomlek", sz: ["S", "M", "L"] });
cik("eski düşüş yok", { dd: 3 }); cik("daha ucuzu ölçülmüşse yok", { dip: 800 }); cik("%20'den az düşüş yok", { onc: 1200 }); cik("mağazanın yazdığı eski fiyat düşüş sayılmaz", { onc: undefined, gec: [[1, 1000]] });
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

const pc = (rol, f, ad = "Parça") => ({ p: { b: "M", n: ad, f, img: "https://x/" + rol + ".jpg", u: "https://x/" + rol }, m: { img: "https://x/" + rol + ".jpg", rol } });
const K = (...l) => ({ baslik: "Ofis için", parcalar: l.map(x => x.p), mnk: l.map(x => x.m) });
const V = (bugun, yarin, erkek) => ({ ...kur(dort), GUNUN_KOMBINI: { at: "2026-12-24T09:30:00Z", gunler: { "2026-12-24": { kadin: bugun, erkek }, "2026-12-25": { kadin: yarin } } } });
const P = "2026-12-24", PS = Date.parse("2026-12-24T13:40:00+03:00"), uygun = K(pc("ust", 900), pc("alt", 1200), pc("ayak", 1500));
const kg = (W, g = P) => S.kombinGonderi(W, g, "kadin", {}, PS);
t("açıklamada o gönderinin sayfası var; aynı gün aynı ürünlerle numara değişmez", O.yazi.includes("dipbu.app/k/1\n") && S.gonderi(kur(dort), GUN, { no: 4 }, G0(dort), SIMDI, [], "onayli").no === 5 && S.gonderi(kur(dort), GUN, { no: 4, sayfa: { [GUN]: { no: 4, a: O.urunAdres.join(" ") } } }, G0(dort), SIMDI, [], "onayli").no === 4);
t("planda boş günde ve ayda 20 gönderiden sonra paylaşılmaz", !S.gonderi(kur(dort), "2026-12-26", {}, G0(dort), SIMDI) && !S.gonderi(kur(dort), "2026-12-24", { gonderi: Object.fromEntries(Array.from({ length: 20 }, (_, i) => ["2026-12-" + String(i + 1).padStart(2, "0"), {}])) }, G0(dort), SIMDI, [], "onayli"));
t("uygun kombin: toplam doğru, yapay zekâ işaretli", kg(V(uygun)).toplam === 3600 && kg(V(uygun)).yapayZeka && kg(V(uygun)).yazi.includes("3.600 TL") && kg(V(uygun)).yazi.includes("yapay zekâ"));
t("7.500 TL üstü yerine yarınki kombin", kg(V(K(pc("ust", 5000), pc("alt", 1500), pc("ayak", 1500)), uygun)).kombin === "2026-12-25|kadin");
t("kışın dış giyimsiz elbise yok", kg(V(K(pc("tek", 1000), pc("ayak", 1000), pc("canta", 1000)))) === null);
t("kışın yazlık parça yok", kg(V(K(pc("ust", 900, "Kısa Kollu Gömlek"), pc("alt", 1200), pc("ayak", 1500)))) === null);
t("fiyatı olmayan parça varsa toplam yazılmaz", kg(V(K(pc("ust", 0), pc("alt", 1200), pc("ayak", 1500)))) === null);
t("daha önce paylaşılan kombin yinelenmez", S.kombinGonderi(V(uygun), P, "kadin", { kombin: { [P + "|kadin"]: "2026-12-23" } }, PS) === null);
t("ürün adındaki mağaza kodu ve baştaki cinsiyet yazılmaz", S.temizAd("Kadın Siyah Koşu Eldiveni N.101.5976.001.XS") === "Siyah Koşu Eldiveni" && S.temizAd("JOF01012-040 Kadın Kolye") === "Kolye");

t("görseldeki kısa ad ürünün kendi adından", [["Uzun Kollu Kruvaze Ekose Kaban", "mont", "Kaban"], ["Süet Deri Taba Bağcıklı Loafer", "ayakkabi", "Loafer"], ["Deri Siyah Bowling Omuz Çantası", "canta", "Omuz çantası"], ["Gore-Tex Botanik", "bot", "Bot"], ["Regular Fit Gömlek - Beyaz", "gomlek", "Gömlek"]].every(([a, k, b]) => S.kisaAd(a, k) === b));

(async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "sosyal-")), istek = []; let kopuk = false, red = false, durumu = "sent", no = 0;
  const srv = http.createServer((q, r) => { const b = []; q.on("data", x => b.push(x)).on("end", () => {
    const g = Buffer.concat(b), yan = (k, o) => { r.writeHead(k, { "content-type": "application/json" }); r.end(JSON.stringify(o)); };
    if (q.headers.authorization !== "Bearer anahtar") return yan(401, {});
    if (q.url === "/yukle") { istek.push({ yukle: q.headers["upload-metadata"], boy: g.length, bas: +q.headers["upload-length"] }); return yan(201, { id: "a" + (++no), status: no === 1 ? "processing" : "ready" }); }
    const { query, variables: v } = JSON.parse(g);
    if (/organizations/.test(query)) return yan(200, { data: { account: { organizations: [{ id: "org1", name: "Dipbu" }] } } });
    if (/channels/.test(query)) return yan(200, { data: { channels: [{ id: "ig", service: "instagram", name: "dipbu.app", type: "business" }, { id: "tt", service: "tiktok", name: "dipbu.app", type: "account", isDisconnected: kopuk }, { id: "x", service: "twitter", name: "x" }] } });
    if (/assets\(/.test(query)) return yan(200, { data: { assets: { edges: [{ node: { id: v.i.ids[0], status: "ready" } }] } } });
    if (/post\(input/.test(query)) return yan(200, { data: { post: { status: durumu, error: durumu === "error" ? { message: "izin yok" } : null } } });
    istek.push({ post: v.i }); return yan(200, { data: { createPost: red ? { __typename: "InvalidInputError", message: "olmaz" } : { __typename: "PostActionSuccess", post: { id: "p" + istek.length } } } });
  }); }).listen(0, "127.0.0.1"); await new Promise(r => srv.on("listening", r));
  const A = "http://127.0.0.1:" + srv.address().port; Object.assign(process.env, { BUFFER_KEY: "anahtar", BUFFER_API: A, BUFFER_YUKLE: A + "/yukle", BEKLE_MS: "1", DURUM: path.join(D, "durum.json") }); delete process.env.KONTROL;
  process.argv[2] = D; const { calis } = require("./yayinla"), log = console.log; console.log = () => {};
  const yaz = o => fs.writeFileSync(path.join(D, "gonderiler.json"), JSON.stringify([{ tur: "onayli", bicim: "kaydirmali", gun: GUN, saat: "20:30", baslik: "Başlık", yazi: "Reklam", dosyalar: ["1.jpg", "2.jpg"], urunAdres: ["https://x/1"], sayfa: { no: 1, tur: "onayli", gun: GUN, baslik: "Başlık", parcalar: [{ u: "https://x/1", b: "Marka", n: "Ürün", f: 100 }] }, ...o }]));
  const postlar = () => istek.filter(x => x.post).map(x => x.post), oku = () => JSON.parse(fs.readFileSync(process.env.DURUM)), hata = async s => { try { await calis(s); return ""; } catch (e) { return e.message; } };
  fs.writeFileSync(path.join(D, "1.jpg"), "bir"); fs.writeFileSync(path.join(D, "2.jpg"), "iki2");
  yaz({}); await calis(SIMDI); let p = postlar();
  t("iki kanala birer gönderi, X'e gitmez", p.length === 2 && p[0].channelId === "ig" && p[1].channelId === "tt");
  t("dosyalar bir kez yüklenir, boyu doğru", istek.filter(x => x.yukle).length === 2 && istek.every(x => !x.yukle || x.boy === x.bas) && p[1].assets.length === 2 && p[1].assets[0].image.id === "a1");
  t("20:30 İstanbul = 17:30 UTC", p[0].dueAt === "2026-12-22T17:30:00.000Z" && p[0].mode === "customScheduled" && p[0].schedulingType === "automatic");
  await calis(SIMDI); t("ikinci çalışma yeniden göndermez", postlar().length === 2);
  t("kalıcı sayfa kaydı yazılır, numara ilerler", oku().no === 1 && JSON.parse(fs.readFileSync(path.join(D, "sayfa/1.json"))).baslik === "Başlık");
  { const { yaz: sayfaYaz } = require("./sayfa"), K = path.join(D, "kok"), M = "https://dipbu-api.dipbu-app.workers.dev/manken/" + "a".repeat(32) + ".jpg"; fs.mkdirSync(path.join(K, "gunun-kombini"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "../../gunun-kombini/kadin.html"), path.join(K, "gunun-kombini/kadin.html"));
    const P = (i, o) => ({ u: "https://x/" + i, b: "Marka", n: "Ürün <" + i + ">", f: 100, ...o });
    fs.writeFileSync(path.join(D, "sayfa/12.json"), JSON.stringify({ no: 12, tur: "kombin", gun: GUN, cins: "kadin", baslik: "Hafta sonu", gorsel: M, taze: 1, parcalar: [P(1), P(2), P(3, { yok: 1 })] })); fs.writeFileSync(path.join(D, "sayfa/13.json"), "{bozuk");
    const n2 = sayfaYaz(path.join(D, "sayfa"), K), w = {}, h = fs.readFileSync(path.join(K, "k/12.html"), "utf8"); for (const f of ["liste", "12", "1"]) new Function("window", fs.readFileSync(path.join(K, "data/k", f + ".js"), "utf8"))(w);
    t("sayfalar: yeni başta, bozuk kayıt atlanır, satıştan kalkan toplama girmez", n2 === 2 && w.DIPBU_K_LISTE.map(x => x.no).join() === "12,1" && w.DIPBU_K_LISTE[0].top === 200 && !w.DIPBU_K[12].eski && w.DIPBU_K[1].eski === 1);
    t("sayfa başlığı, görseli ve adresi o gönderinin", h.includes("<title>Hafta sonu · Dipbu</title>") && h.includes('og:image" content="' + M) && h.includes('canonical" href="https://dipbu.app/k/12"') && !h.includes("og:image:width") && !h.includes("<1>") && h.includes('content="noindex'));
    t("kayıt yokken liste boş yazılır, yayın durmaz", sayfaYaz(path.join(D, "yok"), K) === 0 && /= \[\];/.test(fs.readFileSync(path.join(K, "data/k/liste.js"), "utf8"))); }
  t("ürün kayda geçer", oku().urun["https://x/1"] === GUN);
  const G2 = "2026-12-23", S2 = SIMDI + 864e5; yaz({ gun: G2, tur: "kombin", bicim: "video", yapayZeka: true, kapakSn: 1, dosyalar: ["1.jpg"], kombin: "k" }); kopuk = true;
  t("kopuk kanal hata verir, diğeri yine gider", /1 hata/.test(await hata(S2)) && postlar().length === 3); p = postlar()[2];
  t("video: Reels, yapay zekâ etiketi, kapak anı", p.metadata.instagram.type === "reel" && p.metadata.instagram.isAiGenerated && p.assets[0].video.metadata.thumbnailOffset === 1000);
  t("önceki gönderinin sonucu okunur", oku().gonderi[GUN].instagram.sonuc === "sent");
  kopuk = false; await calis(S2); t("bağlantı düzelince eksik kanal tamamlanır", postlar().length === 4 && postlar()[3].metadata.tiktok.isAiGenerated && postlar()[3].metadata.tiktok.isBrandOrganic);
  durumu = "error"; yaz({ gun: "2026-12-24" }); red = true; t("yayınlanamayan ve reddedilen bildirilir, kayda geçmez", /4 hata/.test(await hata(S2 + 864e5)) && !oku().gonderi["2026-12-24"]); red = false;
  const once = postlar().length; await calis(Date.parse("2026-12-24T20:29:00+03:00")); t("saati geçen gönderi paylaşılmaz", postlar().length === once);
  process.env.KONTROL = "1"; await calis(S2); t("denetim hiçbir şey göndermez", postlar().length === once);
  console.log = log; srv.close(); fs.rmSync(D, { recursive: true }); console.log("sosyal: " + n + " test geçti");
})().catch(e => { process.stdout.write("KALDI: " + (e.stack || e) + "\n"); process.exit(1); });
