/* node tools/sosyal/test.js: paylaşım kuralları, açıklama ve Buffer'a gönderim (sahte sunucuyla; ağa çıkmaz, tarayıcı gerekmez) */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), assert = require("assert");
const S = require("./sec"), K = require("./kalip/video"), AYAR = require("./ayar"); let n = 0; const t = (ad, k, ay) => { assert.ok(k, ad + (ay === undefined ? "" : " " + JSON.stringify(ay))); n++; };
const GUN = "2026-12-24", SIMDI = Date.parse(GUN + "T17:10:00+03:00");
const pc = (rol, f, ad = "Kadın Parça") => ({ p: { b: "Marka", n: ad, f, s: "m", p: "triko", img: "https://x/" + rol + ".jpg", u: "https://x/" + rol, pc: { arama: "lacivert kazak", kategori: "triko" } }, m: { img: "https://x/" + rol + ".jpg", rol } });
const kur = (...l) => ({ baslik: "Ofis için", parcalar: l.map(x => x.p), mnk: l.map(x => x.m) }), uygun = () => kur(pc("ust", 900), pc("alt", 1200), pc("ayak", 1500));
const V = (G, at = GUN + "T10:30:00Z") => ({ GUNUN_KOMBINI: { at, gunler: { [GUN]: { kadin: G } } } });
const gk = (G, o) => [{ gun: GUN, cins: "kadin", u: G.parcalar.map(p => p.u), ...o }], satir = o => async p => ({ f: p.f - .01, at: GUN + "T12:26", ...o });
const dene = (G, { W = V(G), d = {}, s = satir(), m = gk(G) } = {}) => S.kombinGonderi(W, GUN, "kadin", d, s, m, SIMDI);
(async () => {
  const iyi = (await dene(uygun())).gonderi; t("doğrulanan kombin: kuruş yukarı yuvarlanır, toplam parçaların toplamı", iyi && iyi.toplam === 3600 && iyi.parca[0].tam === 900 && iyi.no === 1, iyi);
  { const G = uygun(); G.parcalar.slice(0, 2).forEach(p => { p.s = "hatemoglu"; p.et = p.f + 100; }); const g = (await dene(G)).gonderi; G.parcalar[1].s = "m"; const g1 = (await dene(G)).gonderi;
    t("sepet indirimini tek ürüne yapan mağazadan iki üründe etiket fiyatı yazılır, tek üründe yazılmaz", g && g.toplam === 3800 && g.parca[0].tam === 1000 && g1.toplam === 3600, [g, g1]); }
  const red = async (ad, re, G, o) => { const r = await dene(G, o); t(ad, !r.gonderi && re.test(r.neden), r); };
  await red("satıştan kalkan ürün varsa paylaşılmaz", /satışta bulunamayan/, uygun(), { s: async p => p.u.endsWith("alt") ? null : { f: p.f, at: GUN + "T12:26" } });
  { const G = uygun(); G.parcalar[1].yok = 1; await red("gün içinde biten parça varsa paylaşılmaz", /satışı biten/, G); }
  await red("katalogdaki fiyat farklıysa paylaşılmaz", /doğrulanamadı/, uygun(), { s: satir({ f: 950 }) });
  await red("fiyatı olmayan ürün varsa paylaşılmaz", /doğrulanamadı/, uygun(), { s: satir({ f: 0 }) });
  await red("eski fiyatla paylaşılmaz", /fiyatı eski/, uygun(), { s: satir({ at: "2026-12-23T12:26" }) });
  await red("okuma tarihi yoksa paylaşılmaz", /fiyatı eski/, uygun(), { s: satir({ at: "" }) });
  await red("kombin verisi eskiyse paylaşılmaz", /verisi eski/, uygun(), { W: V(uygun(), "2026-12-23T10:00:00Z") });
  await red("bugünün kombini yoksa paylaşılmaz", /kombini yok/, uygun(), { W: { GUNUN_KOMBINI: { at: GUN + "T10:30:00Z", gunler: {} } } });
  await red("manken görseli denetlenmemişse paylaşılmaz", /tam uyuşmuyor/, uygun(), { m: [] });
  await red("kombin değiştiyse eski mankenle paylaşılmaz", /tam uyuşmuyor/, uygun(), { m: gk(uygun(), { u: ["https://x/ust", "https://x/alt", "https://x/baska"] }) });
  { const G = uygun(); G.mnk.pop(); await red("mankende olmayan parça varsa paylaşılmaz", /görünmeyen parça/, G); }
  await red("üst sınırı aşan kombin paylaşılmaz", /sınır /, kur(pc("ust", AYAR.kombin.enCokTL), pc("alt", 1), pc("ayak", 1)));
  await red("kışın yazlık parça yok", /mevsim/, kur(pc("ust", 900, "Kısa Kollu Gömlek"), pc("alt", 1200), pc("ayak", 1500)));
  await red("kışın dış giyimsiz elbise yok", /mevsim/, kur(pc("tek", 1000), pc("ayak", 1000), pc("canta", 1000)));
  await red("üç parçadan azı videoya uymaz", /2 parça/, kur(pc("ust", 900), pc("alt", 1200)));
  t("yarım kalan paylaşım aynı numarayla, değişen kombin yeni numarayla sürer", (await dene(uygun(), { d: { no: 7, paket: { [GUN + "|kadin"]: { no: 7, u: uygun().parcalar.map(p => p.u) } } } })).gonderi.no === 7 && (await dene(uygun(), { d: { no: 7, paket: { [GUN + "|kadin"]: { no: 7, u: ["https://x/1"] } } } })).gonderi.no === 8);
  const saat = s => S.yuvalar(GUN, Date.parse(GUN + "T" + s + ":00+03:00")).map(y => y.yuva).join();
  t("her yuva kendi saatinden kısa süre önce hazırlanır, geç kalan atlanır", saat("13:40") === "" && saat("17:07") === "erkek" && saat("18:25") === "" && saat("19:07") === "kadin" && saat("20:25") === "" && S.yuvalar(GUN, SIMDI, true).length === 2);
  t("ürün adındaki mağaza kodu ve baştaki cinsiyet yazılmaz", S.temizAd("Kadın Siyah Koşu Eldiveni N.101.5976.001.XS") === "Siyah Koşu Eldiveni" && S.temizAd("JOF01012-040 Kadın Kolye") === "Kolye");
  t("videodaki ad: aranan parça, renk yoksa desenle", K.adi({ n: "Baklava Desenli Ekose Kalem Etek", pc: { arama: "etek" } }) === "Ekose etek" && K.adi({ n: "Triko", pc: { arama: "lacivert kazak" } }) === "Lacivert kazak");
  t("müzik Dimension, lisansı yazılı; yedi günün açılış kaydı ve kapanış yerinde", K.MUZIK.ad === "dimension" && K.MUZIK.lisans && K.MUZIK.lisansUrl && ["muzik/dimension.mp3", "ses/kapanis-odeme.wav", ..."pazartesi sali carsamba persembe cuma cumartesi pazar".split(" ").map(g => "ses/acilis-" + g + ".wav")].every(f => fs.existsSync(path.join(__dirname, "kalip", f))));
  t("mağazanın adı site verisinden okunur", K.magaza(fs.readFileSync(path.join(__dirname, "../../data/campaigns.js"), "utf8"), "koton") === "Koton");
  { const { ODEMESIZ } = require("./kalip/telefon"), A = fs.readFileSync(path.join(__dirname, "../../assets/app.js"), "utf8"), kod = JSON.parse(/const SEPET_KOD = (\[.*?\]);/.exec(A)[1]), yalniz = [.../const SEPET_YALNIZ = .*?: \{(.*?)\};/.exec(A)[1].matchAll(/(\w+):/g)].map(x => x[1]);
    t("ödeme sahnesi: kod isteyen ya da yalnız sepete giden mağaza gösterilmez", kod.length && yalniz.length && [...kod, ...yalniz].every(m => ODEMESIZ.includes(m)), [kod, yalniz]); }
  const Y = S.yazi(iyi, K.MUZIK);
  t("açıklama: Reklam, toplam, sayfa, sanatçı; kuruş yok, sınırlar içinde", Y.startsWith("Reklam · Günün kombini, 24 Aralık 2026") && Y.includes("3.600 TL") && Y.includes("dipbu.app/k/1\n") && Y.includes("Müzik: Creo - Dimension (kırpıldı, üstüne ses eklendi). Lisans: CC BY 4.0, creativecommons.org/licenses/by/4.0/") && !/\d,\d\d TL/.test(Y) && Y.length < 2200 && (Y.match(/#/g) || []).length <= 5, Y);

  // Buffer
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "sosyal-")), B = { istek: [], yuk: 0, kanal: [{ id: "i1", service: "instagram", name: "dipbu.app", type: "business" }, { id: "t1", service: "tiktok", name: "dipbu.app", type: "account" }], olumsuz: "", durum: "sent" };
  const sv = http.createServer((q, r) => { let b = []; q.on("data", x => b.push(x)).on("end", () => { const j = o => { r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify(o)); }; b = Buffer.concat(b);
    if (q.url === "/uploads") { B.yuk++; B.meta = q.headers["upload-metadata"]; return j({ id: "v" + B.yuk, status: "processing" }); }
    const g = JSON.parse(b), Q = g.query; if (/organizations/.test(Q)) return j({ data: { account: { organizations: [{ id: "o1", name: "Dipbu" }] } } }); if (/channels/.test(Q)) return j({ data: { channels: B.kanal } });
    if (/assets\(/.test(Q)) return j({ data: { assets: { edges: [{ node: { id: g.variables.i.ids[0], status: "ready" } }] } } }); if (/post\(input/.test(Q)) return j({ data: { post: { status: B.durum, error: B.durum === "error" ? { message: "ret" } : null } } });
    if (/__type\(/.test(Q)) return j({ data: { __type: { inputFields: [{ name: "id" }] } } });
    if (/deletePost/.test(Q)) { (B.sil = B.sil || []).push(g.variables.i.id); return j({ data: { deletePost: B.silme ? { __typename: "NotFoundError", message: "yok" } : { __typename: "DeletePostSuccess" } } }); }
    B.istek.push(g.variables.i); j({ data: { createPost: B.olumsuz && g.variables.i.channelId === B.olumsuz ? { __typename: "InvalidInputError", message: "olmadı" } : { post: { id: "p" + B.istek.length } } } }); }); });
  await new Promise(r => sv.listen(0, "127.0.0.1", r)); const U = "http://127.0.0.1:" + sv.address().port, DF = path.join(D, "durum/durum.json"), C = path.join(D, "cikti"); fs.mkdirSync(C);
  Object.assign(process.env, { BUFFER_KEY: "x", BUFFER_API: U + "/", BUFFER_YUKLE: U + "/uploads", BEKLE_MS: "1", DURUM: DF }); const { calis } = require("./yayinla"), log = console.log;
  try {
    const g = (gun, yuva, no) => ({ yuva, tur: "kombin", gun, saat: yuva === "erkek" ? "18:30" : "20:30", no, u: ["https://x/" + no], yazi: "Reklam " + no, yapayZeka: true, dosya: yuva + ".mp4", kapakSn: 1.4, sayfa: { no, tur: "kombin", gun, baslik: "Başlık", parcalar: [{ u: "https://x/1", b: "Marka", n: "Ürün", f: 100 }] } });
    for (const f of ["kadin.mp4", "erkek.mp4"]) fs.writeFileSync(path.join(C, f), f);
    const gonder = async (l, simdi = SIMDI) => { fs.writeFileSync(path.join(C, "gonderiler.json"), JSON.stringify(l)); console.log = () => {}; try { await calis(C, () => simdi); return ""; } catch (e) { return e.message; } finally { console.log = log; } }, oku = () => JSON.parse(fs.readFileSync(DF)), E = GUN + "|erkek";
    let h = await gonder([g(GUN, "erkek", 1)]); const [a, b] = B.istek;
    t("iki ağa da kendi saatine zamanlanır, video bir kez yüklenir", !h && B.istek.length === 2 && B.yuk === 1 && a.dueAt === "2026-12-24T15:30:00.000Z" && a.mode === "customScheduled" && a.schedulingType === "automatic", [h, B]);
    t("Reels ve TikTok: yapay zekâ etiketi açık, kapak anı doğru", a.metadata.instagram.type === "reel" && a.metadata.instagram.isAiGenerated === true && b.metadata.tiktok.isAiGenerated === true && b.metadata.tiktok.isBrandOrganic === true && a.assets[0].video.metadata.thumbnailOffset === 1400);
    t("kayıt ve kalıcı sayfa yazılır", oku().no === 1 && oku().paket[E].ag.instagram.id === "p1" && fs.existsSync(path.join(D, "durum/sayfa/1.json")));
    h = await gonder([g(GUN, "erkek", 1)]); t("aynı gün ikinci kez gönderilmez", !h && B.istek.length === 2);
    h = await gonder([g(GUN, "erkek", 5)]); t("kombin sonradan değişse de zamanlanan ağa yinelenmez", !h && B.istek.length === 2);
    B.olumsuz = "t1"; h = await gonder([g(GUN, "kadin", 2)], SIMDI + 2 * 3600e3); const yarim = Object.keys(oku().paket[GUN + "|kadin"].ag).join(); B.olumsuz = ""; const h2 = await gonder([g(GUN, "kadin", 2)], SIMDI + 2 * 3600e3);
    t("bir ağ hata verirse iş kırmızı biter, sonraki denemede yalnız o ağ tamamlanır", h && yarim === "instagram" && !h2 && B.istek.length === 5 && B.istek[4].channelId === "t1", [h, yarim, h2, B.istek.length]);
    h = await gonder([g("2026-12-25", "erkek", 3)], Date.parse("2026-12-25T18:28:00+03:00")); t("saati geçen paylaşılmaz", h && B.istek.length === 5 && !oku().paket["2026-12-25|erkek"], h);
    t("önceki paylaşımın sonucu kaydedilir", oku().paket[E].ag.instagram.sonuc === "sent");
    B.durum = "error"; h = await gonder([g("2026-12-26", "erkek", 4)], Date.parse("2026-12-26T17:10:00+03:00")); t("Buffer yayınlayamadıysa iş kırmızı biter", oku().paket["2026-12-26|erkek"].ag.tiktok && B.istek.length === 7);
    B.durum = "error"; h = await gonder([], Date.parse("2026-12-26T19:10:00+03:00")); const h3 = await gonder([], Date.parse("2026-12-26T19:24:00+03:00")); t("yayınlanamayan bir kez bildirilir", /2 hata/.test(h) && !h3, [h, h3]);
    { const C2 = o => fs.writeFileSync(path.join(C, "iptal.json"), JSON.stringify(o)), Z = Date.parse("2026-12-28T18:07:00+03:00"), k = "2026-12-28|erkek", n0 = B.istek.length; B.durum = "sent"; await gonder([g("2026-12-28", "erkek", 10)], Z - 3600e3);
      C2([k]); h = await gonder([g("2026-12-28", "erkek", 11)], Z); t("kombin değişince zamanlanan video iki ağdan da geri çekilir, yenisi zamanlanır", !h && B.sil.length === 2 && B.istek.length === n0 + 4 && oku().paket[k].no === 11 && Object.keys(oku().paket[k].ag).length === 2, [h, B.sil, oku().paket[k]]);
      h = await gonder([], Z); t("doğrulanamayan kombinin videosu geri çekilir", !h && B.sil.length === 4 && !Object.keys(oku().paket[k].ag).length, [h, B.sil]);
      C2([]); await gonder([g("2026-12-28", "erkek", 11)], Z); const n1 = B.istek.length; C2([k]); B.silme = 1; h = await gonder([g("2026-12-28", "erkek", 12)], Z); t("geri çekilemezse ikinci video zamanlanmaz, iş kırmızı biter", h && B.istek.length === n1, h); B.silme = 0; C2([]); }
    const kanal = B.kanal, nK = B.istek.length; for (const [ad, o] of [["kopuk", { isDisconnected: true }], ["durdurulmuş", { isQueuePaused: true }], ["kişisel Instagram", { type: "profile" }]]) { B.kanal = [{ ...kanal[0], ...o }, kanal[1]]; process.env.KONTROL = "1"; h = await gonder([]); delete process.env.KONTROL; t("denetim: " + ad + " hesap yakalanır", h); }
    B.kanal = kanal; process.env.KONTROL = "1"; h = await gonder([]); delete process.env.KONTROL; t("denetim: iki hesap hazırsa geçer, bir şey göndermez", !h && B.istek.length === nK, h);

    const { yaz: sayfaYaz } = require("./sayfa"), KOK = path.join(D, "kok"), SY = path.join(D, "sy"), M = "https://dipbu-api.dipbu-app.workers.dev/manken/" + "a".repeat(32) + ".jpg"; fs.mkdirSync(SY); fs.mkdirSync(path.join(KOK, "gunun-kombini"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "../../gunun-kombini/kadin.html"), path.join(KOK, "gunun-kombini/kadin.html"));
    const P = (i, o) => ({ u: "https://x/" + i, b: "Marka", n: "Ürün <" + i + ">", f: 100, ...o });
    fs.writeFileSync(path.join(SY, "1.json"), JSON.stringify({ no: 1, tur: "onayli", gun: GUN, baslik: "Eski", parcalar: [P(1)] })); fs.writeFileSync(path.join(SY, "12.json"), JSON.stringify({ no: 12, tur: "kombin", gun: GUN, cins: "kadin", baslik: "Hafta sonu", gorsel: M, taze: 1, parcalar: [P(1), P(2), P(3, { yok: 1 })] })); fs.writeFileSync(path.join(SY, "13.json"), "{bozuk");
    const n2 = sayfaYaz(SY, KOK), w = {}, ht = fs.readFileSync(path.join(KOK, "k/12.html"), "utf8"); for (const f of ["liste", "12", "1"]) new Function("window", fs.readFileSync(path.join(KOK, "data/k", f + ".js"), "utf8"))(w);
    t("sayfalar: yeni başta, bozuk kayıt atlanır, satıştan kalkan toplama girmez", n2 === 2 && w.DIPBU_K_LISTE.map(x => x.no).join() === "12,1" && w.DIPBU_K_LISTE[0].top === 200 && !w.DIPBU_K[12].eski && w.DIPBU_K[1].eski === 1);
    t("sayfa başlığı, görseli ve adresi o gönderinin", ht.includes("<title>Hafta sonu · Dipbu</title>") && ht.includes('og:image" content="https://dipbu.app/api/manken/' + "a".repeat(32) + '.jpg"') && w.DIPBU_K_LISTE[0].gorsel.startsWith("https://dipbu.app/api/") && ht.includes('canonical" href="https://dipbu.app/k/12"') && !ht.includes("og:image:width") && !ht.includes("<1>") && ht.includes('content="noindex'));
    t("kayıt yokken liste boş yazılır, yayın durmaz", sayfaYaz(path.join(D, "yok"), KOK) === 0 && /= \[\];/.test(fs.readFileSync(path.join(KOK, "data/k/liste.js"), "utf8")));
  } finally { console.log = log; sv.close(); fs.rmSync(D, { recursive: true }); }
  t("açık/kapalı Worker'dakiyle aynı", new RegExp("SOSYAL_ACIK = " + AYAR.acik + ";").test(fs.readFileSync(path.join(__dirname, "../../api/guncelleme.js"), "utf8")));
  t("saatler Worker'dakiyle aynı", /SOSYAL_SAAT = \{([^}]*)\}/.exec(fs.readFileSync(path.join(__dirname, "../../api/guncelleme.js"), "utf8"))[1].replace(/\s/g, "") === AYAR.gunluk.map(y => y.yuva + ":\"" + y.saat + "\"").join());
  console.log("sosyal: " + n + " test geçti");
})().catch(e => { console.error(e); process.exit(1); });
