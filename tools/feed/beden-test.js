#!/usr/bin/env node
/* Beden kuralı testleri (20 Aralık 2026): robots.txt okuyucu, sayfa okuyucuları (__NEXT_DATA__, Akinon JSON, JSON-LD),
   yer tutucu ve bedensiz ür türü tanıma, kuralın feed satırlarına uygulanması (38 saat sınırı, stokta olmayan beden),
   ve feed hattının uçtan uca davranışı (sahte feed): gizleme kapalıyken hiçbir ürün eksilmez, açıkken yalnızca
   doğrulanmış bedeni olmayanlar çıkar; sayfa bedenleri kataloga yazılır; aday listesi katalog klasörüne düşer.
   Ağ isteği yapmaz. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const robots = require("./robots.js"), sayfa = require("./sayfa-beden.js"), B = require("./beden.js");
const T = [];
const t = (ad, ok, not) => T.push([ad + (not !== undefined && !ok ? " — " + not : ""), !!ok]);
const UA = "DipbuBot/1.0 (+https://dipbu.app)";

// robots.txt
{ const k = robots.coz("User-agent: *\nDisallow: /*?\nAllow: /urun/\nDisallow: /sepet\n\nUser-agent: Googlebot\nDisallow: /\n");
  t("robots: '*' grubu seçilir (Googlebot grubu bize uygulanmaz)", k.grupAdi(UA) === "*" && k.izin(UA, "/x"));
  t("robots: sorgulu adres yasak, en uzun kural kazanır (/urun/?x izinli)", !k.izin(UA, "/a?format=json") && k.izin(UA, "/urun/a?x=1") && !k.izin(UA, "/sepet/1"));
  const k2 = robots.coz("User-agent: *\nDisallow: /\n\nUser-agent: DipbuBot\nAllow: /\nDisallow: /gizli$\nCrawl-delay: 3\n");
  t("robots: bize özel grup '*'ın önüne geçer; $ adres sonunu tutar; Crawl-delay okunur", k2.grupAdi(UA) === "dipbubot" && k2.izin(UA, "/urun") && !k2.izin(UA, "/gizli") && k2.izin(UA, "/gizli/a") && k2.gecikme() === 3);
  t("robots: boş dosya ve boş Disallow her şeye izin verir", robots.coz("").izin(UA, "/a") && robots.coz("User-agent: *\nDisallow:\n").izin(UA, "/a"));
  const k3 = robots.coz("User-agent: *\n-*script*\nDisallow: *script*\nDisallow: /*ref=*\n");
  t("robots: başta * olan desen (Hotiç '*script*')", !k3.izin(UA, "/a-script-b") && !k3.izin(UA, "/a?ref=1") && k3.izin(UA, "/kadin-bot-p-12")); }

// __NEXT_DATA__ (Hotiç / Jeanslab / Columbia biçimi)
{ const v = (id, ad, q, bk) => ({ variantId: id, specName: "size", specValueName: ad, quantity: q, barcode: bk, specs: [{ specName: "size", specValueName: ad }] });
  const html = d => '<html><script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { product: d } } }) + "</script></html>";
  const o = sayfa.nextOku(html({ productName: "Bot", color: { name: "Siyah" }, variants: [v(1, "36", 0, "111"), v(2, "37", 3, "222"), v(3, "38", 1, "333")] }));
  t("next: bütün bedenler, stoktakiler (quantity > 0), barkodlar", o && JSON.stringify(o.sz) === '["36","37","38"]' && JSON.stringify(o.stok) === '["37","38"]' && o.barkod.includes("222"));
  const o2 = sayfa.nextOku(html({ addToBasketDisabled: true, variants: [v(1, "36", 5, "1")] }));
  t("next: sepete eklenemeyen üründe hiçbir beden stokta değil", o2 && o2.stok.length === 0 && o2.sz.length === 1);
  t("next: ürün verisi yoksa null (kategori sayfasına yönlenme)", sayfa.nextOku('<script id="__NEXT_DATA__">{"props":{"pageProps":{"page":{}}}}</script>') === null && sayfa.nextOku("<html></html>") === null);
  const o3 = sayfa.nextOku(html({ variants: [{ variantId: 9, quantity: 4, barcode: "9", specs: [{ specName: "color", specValueName: "Siyah" }] }] }));
  t("next: beden niteliği olmayan ürün: beden yok", o3 && o3.sz.length === 0 && o3.stok.length === 0); }

// Mağaza geneli sepet indirimi (sepet-teklif.js)
{ const T = require("./sepet-teklif.js"), et = "2.500'e 500 TL | 3.500'e 1000 TL + KTN20 KODU İLE EK %20 İndirim", son = "2099-01-01T00:00:00Z", d = (l, s) => ({ product: { basket_offers: [{ label: l, end_datetime: s }] } }), a = n => Array.from({ length: n }, () => d(et, son));
  t("sepet indirimi: basamaklar okunur, kodlu yüzde atlanır", JSON.stringify(T.basamak(et)) === "[[2500,500],[3500,1000]]");
  t("sepet indirimi: kargo, yüzde ve çoklu alım tutar indirimi sayılmaz", ["3.500TL ve Üzeri Ücretsiz Kargo", "2 ürüne %22", "Sepette %50", "500 TL"].every(x => !T.basamak(x).length));
  t("sepet indirimi: altı ürünün en az dördünde aynıysa alınır", !!T.ortak(a(4).concat({ product: {} }, {}), Date.now()) && !T.ortak(a(5), Date.now()) && !T.ortak(a(3).concat({ product: {} }, {}, {}), Date.now()));
  t("sepet indirimi: süresi geçen ya da bitişi yazmayan alınmaz", !T.ortak(Array.from({ length: 6 }, () => d(et, "2020-01-01T00:00:00Z")), Date.now()) && !T.ortak(Array.from({ length: 6 }, () => d(et, "")), Date.now())); }
// Kargo ücretleri (kargo.js): cümleler 24 Aralık 2026'da mağaza sayfalarından alındı
{ const K = require("./kargo.js"), o = (s, h) => JSON.stringify(K.oku(s, h)), ms = "<p>Ertesi Gün Teslimat 149,99 TL*</p><i>*5.000 TL Üzeri Siparişlerde Ücretsiz</i><h3>Standart Gönderi</h3> Standart Gönderi | 99,99&nbsp;TL*<p>Tahmini teslimat, 1-5 iş günü içinde olacaktır.</p>*3.500 TL Üzeri Siparişlerde Ücretsiz";
  t("kargo: M&S'te ertesi gün değil standart ücret ve onun sınırı", o("ms", ms) === '{"fee":99.99,"free":3500}');
  t("kargo: değişen ücret okunur", o("ms", ms.replace("99,99&nbsp;", "₺119,99 ").replace("₺119,99 TL", "119,99 TL")) === '{"fee":119.99,"free":3500}');
  t("kargo: Koton, Dagi, Hatemoğlu, Saat&Saat", o("koton", "Türkiye'nin her yerine kargo ücreti 79.99TL'dir. Online alışverişlerinize özel 3.000 TL ve üzeri siparişlerinizde kargo ücretsizdir.") === '{"fee":79.99,"free":3000}' && o("dagi", "Kargo ücreti 49,99 TL olup 1.500 TL ve üzeri siparişlerinizde kargo ücretsizdir.") === '{"fee":49.99,"free":1500}' && o("hatemoglu", "1500 TL VE ÜZERİ TÜM ALIŞVERİŞLERDE ÜCRETSİZ KARGO") === '{"free":1500}' && o("saatsaat", "yapacağınız 1000 TL üzeri tüm alışverişlerinizde kargo ücreti Saat&amp;Saat") === '{"free":1000}');
  t("kargo: her siparişte ücretsiz; cümle yoksa ya da tutar makul değilse okunmamış sayılır", o("puma", "tüm siparişlerde kargo ücretsizdir.") === '{"all":1}' && o("puma", "kargo 50 TL") === "null" && o("dagi", "Kargo ücreti 49 TL") === "null" && o("dagi", "Kargo ücreti 4999 TL olup 1.500 TL ve üzeri siparişlerinizde kargo ücretsizdir") === "null");
  t("kargo: her kural tablodaki bir mağazanın, önceki kayıt dosyadan okunur", Object.keys(K.KURAL).every(s => K.tablo()[s]) && K.eski('x\nwindow.KARGO_OKU = {"ms":{"fee":1}};\n').ms.fee === 1 && Object.keys(K.eski("yok")).length === 0); }

// Akinon ?format=json
{ const j = { in_stock: true, variants: [{ attribute_key: "integration_size_id", options: [
    { label: "00", is_selectable: true, product: { in_stock: true, stock: 2 } }, { label: "0", is_selectable: true, product: { in_stock: false, stock: 0 } }, { label: "2", is_selectable: false, product: { stock: 5 } }] }] };
  const o = sayfa.akinonOku(JSON.stringify(j));
  t("akinon: bütün bedenler ve yalnızca seçilebilir + stoktaki (00)", o && JSON.stringify(o.sz) === '["00","0","2"]' && JSON.stringify(o.stok) === '["00"]');
  t("akinon: ürün stokta değilse hiçbir beden stokta değil", sayfa.akinonOku(JSON.stringify(Object.assign({}, j, { in_stock: false }))).stok.length === 0);
  t("akinon: JSON değilse null", sayfa.akinonOku("<html>") === null); }

// JSON-LD (ProductGroup)
{ const h = '<script type="application/ld+json">{"@type":"ProductGroup","hasVariant":[{"@type":"Product","size":"S","offers":{"availability":"https://schema.org/InStock"}},{"@type":"Product","size":"M","offers":{"availability":"https://schema.org/OutOfStock"}}]}</script>';
  const o = sayfa.htmlOku(h); t("json-ld: varyant bedenleri ve stoktaki", o.kaynak === "json-ld" && JSON.stringify(o.sz) === '["S","M"]' && JSON.stringify(o.stok) === '["S"]'); }

// Yer tutucu ve bedensiz tür
t("yer tutucu: STD, STANDART, ONESIZE, Tek Beden, OS, TU, boş; gerçek: 0, 00, 36, M", ["STD", "Standart", "ONESIZE", "Tek Beden", "OS", "TU", ""].every(B.yerTutucu) && !["0", "00", "36", "M", "36,5", "S/M"].some(B.yerTutucu));
t("bedensiz tür: şapka, bere, saç bandı, havlu, şal pareo, ayakkabı çekeceği, pantolon zinciri, bilek ağırlığı, sprey",
  ["Pilot Şapka Polar Detaylı Kulak Kapaklı", "Kız Bebek Peluş Kulak Kapaklı Bere İçi Polarlı", "Kadın Triko Saç Bandı", "Kapşonlu Panço Plaj Havlusu", "Kadın Çiçek Desenli Pamuklu Uzun Şal Pareo",
   "Siyah Ayakkabı Çekeceği", "Hatemoğlu Pantolon Zinciri", "Wrist Weights Unisex Antrenman Bilek Ağırlığı", "Antifog Spray&Swim Buğu Giderici Spray", "Kadın Atkı Uzun Suni Kürk Dokulu"].every(B.bedensizTur));
t("bedensiz tür değil: şal yaka ceket, atkı detaylı mont, kemerli pantolon, havlu kumaş şort, top baskılı tişört, bot, loafer",
  !["Şal Yaka Ceket", "Atkı Detaylı Mont", "Kemerli Pantolon", "Eldivenli Mont", "Havlu Kumaş Şort", "Erkek Top Baskılı Tişört", "Kadın Siyah Tokalı Topuklu Bot", "Kadın Deri Taba Loafer", "Triko Kazak"].some(B.bedensizTur));

// Kuralın uygulanması
{ const simdi = 30000000, r = (u, n, p, sz, ek) => Object.assign({ u, n, p, sz, sza: sz, now: 500, old: 1000 }, ek || {});
  const rows = [r("https://m.com/a-p-1", "Kadın Bot", "bot", ["STD"], { gt: "111" }), r("https://m.com/b-p-2", "Kadın Bot", "bot", ["STD"]), r("https://m.com/c-p-3", "Kadın Bot", "bot", ["STD"]),
    r("https://m.com/d-p-4", "Kadın Bot", "bot", ["STD"]), r("https://m.com/e-p-5", "Kadın Bot", "bot", ["STD"]), r("https://m.com/f", "Kadın Tişört", "tisort", ["S", "M"]),
    r("https://m.com/g", "Siyah Ayakkabı Çekeceği", "ayakkabi", ["STD"]), r("https://m.com/h", "Deri Çanta", "canta", ["STD"]), r("https://m.com/i#renk-bej", "Kadın Bot", "bot", ["STD"]),
    r("https://m.com/j", "GAP Şort", "pantolon", ["00", "0"]), r("https://m.com/k", "CashSoft Mockneck Kazak", "triko", ["ONESIZE"]), r("https://m.com/l", "Triko Hırka", "triko", ["Tek Beden"])];
  const D = { u: { "https://m.com/a-p-1": [simdi - 60, ["37", "38"], ["36", "37", "38"]], "https://m.com/b-p-2": [simdi - B.SINIR_DK - 1, ["37"], ["37"]],
    "https://m.com/c-p-3": [simdi - 10, [], ["36", "37"]], "https://m.com/d-p-4": [simdi - 10, ["Tek Beden"], ["Tek Beden"]] } };
  const { sayac, aday } = B.uygula({ store: "m", sayfa: "next" }, rows, D, simdi), g = u => rows.find(x => x.u === u);
  t("uygula: 38 saatten yeni okuma bedenleri doldurur (stoktakiler), okunma anı yazılır", JSON.stringify(g("https://m.com/a-p-1").sz) === '["37","38"]' && JSON.stringify(g("https://m.com/a-p-1").sza) === '["36","37","38"]' && g("https://m.com/a-p-1").bt === simdi - 60 && !g("https://m.com/a-p-1").gizli);
  t("uygula: 38 saatten eski okuma kullanılmaz (bedensiz sayılır)", g("https://m.com/b-p-2").gizli === "okuma-eski" && JSON.stringify(g("https://m.com/b-p-2").sz) === '["STD"]');
  t("uygula: sayfada stokta beden yoksa gizli", g("https://m.com/c-p-3").gizli === "sayfada-stok-yok");
  t("uygula (21 Aralık): sayfa stokta yalnızca 'Tek Beden' veriyorsa gizlenmez, bedeni 'Tek Beden'", !g("https://m.com/d-p-4").gizli && JSON.stringify(g("https://m.com/d-p-4").sz) === '["Tek Beden"]' && sayac.sayfaTek === 1);
  t("uygula: hiç okunmamış ürün gizli", g("https://m.com/e-p-5").gizli === "henuz-okunmadi");
  t("uygula: feed'de gerçek bedeni olan, bedensiz tür (çekecek), bedensiz kategori (çanta), GAP 00/0 dokunulmaz", ["https://m.com/f", "https://m.com/g", "https://m.com/h", "https://m.com/j"].every(u => !g(u).gizli) && JSON.stringify(g("https://m.com/j").sz) === '["00","0"]');
  t("uygula (21 Aralık): feed'de mağazanın yazdığı tek beden (GAP ONESIZE, Tek Beden) gizlenmez, aday değil", !g("https://m.com/k").gizli && !g("https://m.com/l").gizli && sayac.tekBeden === 2 && !aday.some(a => /m\.com\/[kl]$/.test(a[0])));
  t("uygula: #renk- adresi okunmaz, gizli", g("https://m.com/i#renk-bej").gizli === "renk-adresi" && !aday.some(a => a[0].includes("#")));
  t("uygula: aday listesi (adres, indirimli, barkod) ve sayaçlar", aday.length === 5 && aday[0][0] === "https://m.com/a-p-1" && aday[0][1] === 1 && aday[0][2] === "111" && sayac.dolu === 1 && sayac.gizli === 4 && sayac.kat.bot.gizli === 4);
  const rows2 = [r("https://n.com/x", "Kadın Bot", "bot", ["STD"])];
  t("uygula: sayfa okuması olmayan mağazada (sayfaYok) neden yazılır, aday yok", B.uygula({ store: "n", sayfaYok: "robots" }, rows2, D, simdi).aday.length === 0 && rows2[0].gizli === "sayfa-okunamiyor"); }

// Mağaza ayarı tekBedenDogrulanmaz (21 Aralık: JeansLab'in "TekEbat" giysileri doğrulanamıyor)
{ const simdi = 30000000, r = (u, sz) => ({ u, n: "Kadın Mont", p: "mont", sz, sza: sz, now: 1, old: 1 });
  const D = { u: { "https://j.com/a-p-1": [simdi - 30, ["TekEbat"], ["TekEbat"]] } };
  const a = [r("https://j.com/a-p-1", ["STD"]), r("https://j.com/b-p-2", ["ONESIZE"]), r("https://j.com/c-p-3", ["STD"])], b = [r("https://j.com/a-p-1", ["STD"]), r("https://j.com/b-p-2", ["ONESIZE"])];
  const za = B.uygula({ store: "jeanslab", sayfa: "next", tekBedenDogrulanmaz: true }, a, D, simdi).sayac, zb = B.uygula({ store: "x", sayfa: "next" }, b, D, simdi).sayac;
  t("tekBedenDogrulanmaz: sayfadaki 'TekEbat' ve feed'deki ONESIZE 'Tek beden' sayılmaz, ürün gizlenmez, bedeni yer tutucu (STD: bedeni mağazada seçersin); sayfası okunmamış olan gizlenir",
    a.slice(0, 2).every(x => !x.gizli && JSON.stringify(x.sz) === '["STD"]' && !x.bt) && a[2].gizli === "henuz-okunmadi" && za.tekDogrulanmaz === 2 && za.gizli === 1 && za.sayfaTek === 0);
  { const D3 = { u: { "https://j.com/a-p-1": [simdi - 30, ["M"], ["S", "M"]] } }, c = [r("https://j.com/a-p-1", ["STD"])]; B.uygula({ store: "jeanslab", sayfa: "next", tekBedenDogrulanmaz: true }, c, D3, simdi);
    t("sayfada gerçek beden görülünce ürün o bedenle görünür", !c[0].gizli && JSON.stringify(c[0].sz) === '["M"]'); }
  { const n = (ad, p) => ({ u: "https://ay.com/" + ad, n: ad, p, sz: ["STD"], now: 1, old: 1 }), L = [n("Siyah Kadın Bot", "bot"), n("Siyah Kadın Çanta", "canta"), n("Beyaz Tekli Çorap", "corap"), n("Ayakkabı Çekeceği", "ayakkabi"), n("Knit Band Medium Unisex Pilates Aksesuarları", "triko"), n("Voleybol Topu", "spor"), n("JEAN TOP", "pantolon")], c = { store: "ayakkabidunyasi", sayfaYok: "x" };
    B.uygula(c, L, {}, simdi); t("bedeni olmayan türler (çanta, çorap, çekecek, pilates malzemesi, top) gizlenmez; bot ve \"JEAN TOP\" gizlenir", L.map(x => x.gizli ? 1 : 0).join("") === "1000001", L.map(x => x.gizli || "-").join());
    const g = [n("Siyah Kadın Bot", "bot")]; g[0].sz = ["37", "38"]; B.uygula(c, g, {}, simdi); t("mağaza feed'de numara vermeye başlayınca ürün kendiliğinden görünür", !g[0].gizli); }
  t("ayar olmayan mağazada aynı ürünler 'Tek Beden' (GAP)", !b[0].gizli && JSON.stringify(b[0].sz) === '["Tek Beden"]' && !b[1].gizli && JSON.stringify(b[1].sz) === '["ONESIZE"]' && zb.sayfaTek === 1 && zb.tekBeden === 1);
  const S = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8")), M = s => S.find(c => c.store === s) || {};
  t("stores.json: tekBedenDogrulanmaz yalnızca JeansLab'de (GAP 'Tek beden' kalır)", M("jeanslab").tekBedenDogrulanmaz === true && !M("koton").tekBedenDogrulanmaz && !M("gap").tekBedenDogrulanmaz && S.filter(c => c.tekBedenDogrulanmaz).length === 1);
  const G = require("./beden-ayar.json").gizle;
  t("beden-ayar.json: gizleme bütün mağazalarda açık (22 Aralık, Bahadır'ın kararı; yeni mağaza da kapsamda)", G === true); }

// Sayfadan fiyat (Columbia): örnekler 22 Aralık 2026'da okunan sayfalardan
{ const S = require("./sayfa-beden.js"), M = (text, ek) => Object.assign({ text, showOnWeb: true, startDate: "2026-11-25T08:34:00", endDate: "2027-07-31T08:34:00" }, ek), an = Date.parse("2026-12-22T12:00:00Z");
  const p = (n, o, l) => ({ price: { newPrice: n, oldPrice: o, currencyCode: "TRY" }, sectionGroupedTexts: { ProductDetail: { section3: l || [] } } }), f = (...a) => JSON.stringify(S.nextFiyat(p(...a), an));
  t("sayfa fiyatı: indirimli fiyat", f(1159.96, 2899.9, [M("Columbia Dünyası Üyelerine Sepette Ek %5 İndirim")]) === "[1159.96,2899.9]");
  t("sayfa fiyatı: tek ürünün sepet fiyatı alınır, 2 ürün koşullusu alınmaz", f(1999.9, 1999.9, [M("1 Üründe Sepette 1.799,91 TL"), M("2 Ürün ve Üzerinde Sepette 1.599,92 TL")]) === "[1799.91,1999.9]" && f(1999.9, 1999.9, [M("Sepette 1.599,92 TL")]) === "[1599.92,1999.9]");
  t("sayfa fiyatı: süresi geçmiş ya da gizli metin alınmaz", f(1999.9, 1999.9, [M("Sepette 1.599,92 TL", { endDate: "2026-12-01T00:00:00" }), M("Sepette 1.499,92 TL", { showOnWeb: false })]) === "[1999.9,1999.9]");
  t("sayfa fiyatı: fiyat yoksa ya da TL değilse boş", S.nextFiyat({}) === null && S.nextFiyat({ price: { newPrice: 5, currencyCode: "EUR" } }) === null);
  const sm = 30000000, eski = new Date((sm - 6 * 1440) * 60000).toUTCString(), yeni = new Date((sm - 60) * 60000).toUTCString(), C = { store: "columbia", sayfa: "next", sayfaFiyat: true };
  const D = { fiyatBas: { columbia: 1 }, u: { a: [sm - 60, [], [], 80, 100, 1], b: [sm - 39 * 60, ["M"], ["M"], 80, 100, 1], c: [sm - 60, [], ["M"], 80, 100, 0], d: [sm - 60, [], []] } };
  const dene = (lm, d) => { const R = "abcde".split("").map(u => ({ u, now: 90, old: 100 })), P = { a: 90, b: 90, c: 90, d: 90, e: 90, x: 90 }, s = B.sayfaFiyat(C, R, P, d, lm, sm); return { s, R, P }; };
  let r = dene(eski, D); t("feed eskiyse: okunan fiyat yazılır; eski okuma, stoğu biten, kalkan, hiç okunmayan çıkar; geçmişe yazılmaz", r.R.length === 1 && r.R[0].now === 80 && JSON.stringify(r.P) === '{"a":80}' && r.s.cikan === 4, JSON.stringify(r));
  r = dene(yeni, D); t("feed yeniyse feed fiyatı kalır", r.s === null && r.R.length === 5 && r.R[0].now === 90);
  r = dene(eski, { u: {} }); t("fiyat hiç okunmadan mağazaya dokunulmaz", r.s === null && r.R.length === 5);
  const a = B.uygula(C, [{ u: "x", n: "Bere", p: "aksesuar", sz: ["STD"], now: 1, old: 2 }, { u: "y", n: "Tişört", p: "tisort", sz: ["STD"], now: 1, old: 1 }], { u: {} }, sm).aday;
  t("sayfaFiyat mağazasında bedensiz tür de okunur, ürün bir kez", a.map(x => x[0]).join() === "x,y"); }

// Gizleme anahtarı mağaza bazında (21 Aralık: yalnızca Hotiç, Jeanslab, Columbia)
{ const e = process.env.BEDEN_GIZLE;
  process.env.BEDEN_GIZLE = "hotic,jeanslab,columbia"; const a = B.gizle("hotic") && B.gizle("columbia") && !B.gizle("ayakkabidunyasi") && !B.gizle("fitmoda");
  process.env.BEDEN_GIZLE = "0"; const b = !B.gizle("hotic"); process.env.BEDEN_GIZLE = "1"; const c = B.gizle("fitmoda");
  if (e === undefined) delete process.env.BEDEN_GIZLE; else process.env.BEDEN_GIZLE = e;
  t("gizleme anahtarı: mağaza listesi yalnızca o mağazalarda açar; 0 hiçbiri, 1 hepsi", a && b && c); }
{ const S = JSON.parse(fs.readFileSync(path.join(__dirname, "stores.json"), "utf8")), k = S.find(c => c.store === "koton");
  /* 21 Aralık kararı: Koton sayfaları okunmaz; tek beden ürünleri (feed'de beden boş) "bedeni mağazada seçersin" kalır */
  t("Koton: sayfası okunmaz, STD → Tek Beden eşlemesi yok", k && !k.sayfa && !(k.beden && k.beden.STD)); }

// Feed hattı uçtan uca (sahte feed)
{ const ROOT = path.join(__dirname, "..", ".."), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-beden-"));
  for (const d of ["tools", "data", "assets"]) fs.cpSync(path.join(ROOT, d), path.join(TMP, d), { recursive: true, filter: s => !/[\\/]data[\\/]katalog([\\/]|$)/.test(s) });
  fs.mkdirSync(path.join(TMP, "data", "katalog"), { recursive: true });
  // Testte Fitmoda'yı sayfası okunabilen mağaza yap (sahte feed'inde beden alanı boş)
  const sf = path.join(TMP, "tools", "feed", "stores.json"), S = JSON.parse(fs.readFileSync(sf, "utf8"));
  S.forEach(c => { if (c.store === "fitmoda") { delete c.sayfaYok; c.sayfa = "next"; } }); fs.writeFileSync(sf, JSON.stringify(S));
  const simdi = Math.floor(Date.now() / 60000), TISORT = "https://www.fitmoda.com/urun-141", SWEAT = "https://www.fitmoda.com/urun-144";
  fs.writeFileSync(path.join(TMP, "b.json"), JSON.stringify({ v: 1, at: "2026-12-20T00:00:00Z", u: { [TISORT]: [simdi - 30, ["M", "L"], ["S", "M", "L"]], [SWEAT]: [simdi - 30, [], ["S"]] } }));
  // Üretimde her feed güncellemesi boş bir katalog klasörüyle başlar (data/katalog depoda yok): testte de öyle
  const calis = ek => { fs.rmSync(path.join(TMP, "data", "katalog"), { recursive: true, force: true }); fs.mkdirSync(path.join(TMP, "data", "katalog"), { recursive: true }); return calis0(ek); };
  const calis0 = ek => execFileSync("node", ["-r", path.join(TMP, "tools", "feed", "sahte-feed.js"), path.join(TMP, "tools", "feed", "run.js")], { cwd: TMP, encoding: "utf8",
    env: Object.assign({}, process.env, { FEED_BASE: "https://feed.reklamaction.com/123/abcdef0123/", KAPALI_DAHIL: "1", HISTORY_FILE: path.join(TMP, "h.json"), DUSEN_FILE: path.join(TMP, "d.json"), ZORLA: "1", GITHUB_OUTPUT: "", BEDEN_FILE: path.join(TMP, "b.json") }, ek) });
  const kat = () => { const w = {}; fs.readdirSync(path.join(TMP, "data", "katalog")).filter(f => /^[a-z]+-[a-z]+(-\d+)?\.js$/.test(f)).forEach(f => new Function("window", fs.readFileSync(path.join(TMP, "data", "katalog", f), "utf8"))(w));
    return Object.entries(w.KATALOG || {}).flatMap(([k, o]) => o.r.map(a => ({ s: k.split("|")[0], p: k.split("|")[1], u: o.ub + a[3], n: a[0], sz: a[6] }))); };
  const gizliU = () => { const w = {}; new Function("window", fs.readFileSync(path.join(TMP, "data", "katalog", "gizli.js"), "utf8"))(w); return Object.entries(w.KATGIZLI).flatMap(([k, o]) => o.r.map(a => o.ub + a[3])); };
  let g2 = [], gA = [], kA = [], k1 = [], k2 = [], k3 = [], k0 = [], aday = null, hata = "";
  try {
    fs.writeFileSync(path.join(TMP, "bos.json"), "{}");
    calis({ BEDEN_FILE: path.join(TMP, "bos.json"), BEDEN_GIZLE: "0" }); k0 = kat();
    calis({ BEDEN_GIZLE: "0" }); k1 = kat();
    try { aday = JSON.parse(fs.readFileSync(path.join(TMP, "data", "katalog", "beden-aday.json"), "utf8")); } catch (e) {}
    calis({ BEDEN_GIZLE: "1" }); k2 = kat(); g2 = gizliU();
    fs.writeFileSync(sf, JSON.stringify(S.map(c => c.store === "fitmoda" ? Object.assign({}, c, { sayfa: undefined, sayfaYok: "x" }) : c))); calis({}); kA = kat(); gA = gizliU(); fs.writeFileSync(sf, JSON.stringify(S));
    calis({ BEDEN_GIZLE: "hotic,jeanslab,columbia" }); k3 = kat();
  } catch (e) { hata = String(e.stdout || "").slice(-500) + String(e.stderr || "").slice(-500); }
  const bul = (K, u) => K.find(x => x.u === u);
  t("hat: çökmedi" + (hata ? " — " + hata : ""), !hata && k1.length > 0);
  t("hat (gizleme kapalı): ürün sayısı, beden okuması olmayan çalışmayla aynı (hiçbir şey eksilmedi)", k1.length === k0.length && k0.length > 0);
  t("hat: sayfadan okunan bedenler kataloga yazıldı (stoktaki M, L)", bul(k1, TISORT) && JSON.stringify(bul(k1, TISORT).sz) === '["M","L"]');
  t("hat: feed'den gelen bedenler eskisi gibi (Koton tişört S, M)", k1.some(x => x.s === "koton" && x.p === "tisort" && JSON.stringify(x.sz) === '["S","M"]'));
  t("hat: aday listesi katalog klasöründe (Fitmoda ürünleri, adres + indirimli + barkod)", aday && Array.isArray((aday.s || {}).fitmoda) && aday.s.fitmoda.some(a => a[0] === TISORT));
  t("hat (gizleme açık): bedeni doğrulanmış tişört görünür, sayfada stokta bedeni olmayan sweatshirt gizli", !!bul(k2, TISORT) && !bul(k2, SWEAT) && !!bul(k1, SWEAT));
  t("hat (gizleme açık): bedenli kategoride yer tutuculu ürün (okunmamış Nike sweatshirt) gizli, bedensiz kategori ve ev ürünü dokunulmaz",
    !k2.some(x => x.s === "fitmoda" && /Club Erkek Sweatshirt/.test(x.n)) && k1.some(x => x.s === "fitmoda" && /Club Erkek Sweatshirt/.test(x.n)) && k2.some(x => x.s === "tac") && k2.filter(x => x.s === "tac").length === k1.filter(x => x.s === "tac").length);
  t("hat (gizleme yalnızca Hotiç, Jeanslab, Columbia'da): Fitmoda'nın bedensiz ürünleri görünmeye devam eder", k3.length === k1.length && k3.some(x => x.s === "fitmoda" && /Club Erkek Sweatshirt/.test(x.n)));
  t("hat: stoğu biten ürün gizli.js'e de yazılmaz (favoride satılır gibi görünmez)", !g2.includes(SWEAT));
  t("hat: mağaza beden bildirmiyorsa ürün listelerde yok, favori ve sepet için gizli.js'te", kA.length > 0 && !bul(kA, TISORT) && gA.includes(TISORT) && !!bul(k1, TISORT), gA.length);
  t("hat (gizleme açık): feed'de gerçek bedeni olan ürünler eksilmedi", k2.filter(x => x.s === "koton").length === k1.filter(x => x.s === "koton").length);
  if (!process.env.TUT) fs.rmSync(TMP, { recursive: true, force: true }); else console.log(TMP); }

// Sayfa okuyucu (yerel sunucu, ağ dışına çıkmaz): günde bir istek, okunamayan da sayılır; hata kodları; robots.txt'ye uyum
async function okuyucuTesti() {
  const http = require("http"), { execFile } = require("child_process"), istek = [];
  const sayfaH = (ad, q) => '<script id="__NEXT_DATA__">' + JSON.stringify({ props: { pageProps: { product: { color: "Gri", variants: [{ specs: [{ specName: "size", specValueName: ad }], quantity: q, barcode: "1" }], price: { newPrice: 80, oldPrice: 100, currencyCode: "TRY" } } } } }) + "</script>";
  const srv = http.createServer((q, r) => { istek.push(q.url + " " + (q.headers["user-agent"] || ""));
    if (q.url === "/robots.txt") return r.end("User-agent: *\nDisallow: /yasak\n");
    if (q.url === "/iyi-p-1") return r.end(sayfaH("38", 2));
    if (q.url === "/bozuk-p-2") { r.statusCode = 502; return r.end("x"); }
    if (q.url === "/bos-p-3") return r.end("<html>ürün yok</html>");
    if (q.url === "/dun-p-5") return r.end(sayfaH("41", 1));
    r.statusCode = 404; r.end(); });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  const O = "http://127.0.0.1:" + srv.address().port, TMP = fs.mkdtempSync(path.join(os.tmpdir(), "dipbu-oku-"));
  fs.cpSync(__dirname, path.join(TMP, "feed"), { recursive: true });
  fs.writeFileSync(path.join(TMP, "feed", "stores.json"), JSON.stringify([{ store: "yerel", slug: "yerel", offer: 1, sayfa: "next", sayfaFiyat: true, kisaAd: true }]));
  fs.writeFileSync(path.join(TMP, "aday.json"), JSON.stringify({ s: { yerel: [[O + "/iyi-p-1", 1, ""], [O + "/bozuk-p-2", 0, ""], [O + "/bos-p-3", 0, ""], [O + "/yasak-p-4", 0, ""], [O + "/dun-p-5", 0, ""]] } }));
  // "Günde bir" İstanbul takvim günü: dün 23:59'da okunan ürün (20 saatten yeni olsa da) bugün yeniden okunur
  const gunBasi = Math.floor((Date.now() + 3 * 3600e3) / 86400000) * 1440 - 180;   // bugünün İstanbul 00:00'ı (dakika)
  fs.writeFileSync(path.join(TMP, "durum.json"), JSON.stringify({ v: 1, u: { [O + "/dun-p-5"]: [gunBasi - 1, ["40"], ["40"]] }, d: { [O + "/dun-p-5"]: gunBasi - 1 } }));
  const calis = () => new Promise(ok => execFile("node", [path.join(TMP, "feed", "beden-oku.js"), path.join(TMP, "aday.json"), path.join(TMP, "durum.json")], { env: Object.assign({}, process.env, { ARA_MS: "1000" }) }, (e, o) => ok(String(o || "") + (e ? String(e) : ""))));
  const c1 = await calis(), n1 = istek.length, D = JSON.parse(fs.readFileSync(path.join(TMP, "durum.json"), "utf8"));
  const c2 = await calis(), n2 = istek.length - n1;
  srv.close(); fs.rmSync(TMP, { recursive: true, force: true });
  t("okuyucu: dürüst User-Agent, robots.txt yasağına uyuldu (/yasak istenmedi)", istek.every(x => x.endsWith("DipbuBot/1.0 (+https://dipbu.app)")) && !istek.some(x => x.startsWith("/yasak")));
  t("okuyucu: okunan ürünün stoktaki bedeni yazıldı; 502 ve ürün verisiz sayfa yazılmadı", D.u[O + "/iyi-p-1"] && JSON.stringify(D.u[O + "/iyi-p-1"][1]) === '["38"]' && !D.u[O + "/bozuk-p-2"] && !D.u[O + "/bos-p-3"]);
  t("okuyucu: fiyat ve stok aynı istekten kayda geçer", JSON.stringify(D.u[O + "/iyi-p-1"].slice(3)) === "[80,100,1]" && D.fiyatBas.yerel > 0);
  t("okuyucu: feed'inde renk olmayan mağazanın rengi aynı istekten kayda geçer; okunamayan sayfadan geçmez", D.r && D.r[O + "/iyi-p-1"] === "Gri" && !D.r[O + "/bos-p-3"]);
  t("okuyucu: hata kodları raporda (502)", /hata kodları \{"502":1\}/.test(c1), c1.split("\n").find(l => l.startsWith("yerel")));
  t("okuyucu: aynı gün ikinci çalışma hiçbir ürünü yeniden istemez, okunamayanları da (yalnızca robots.txt)", n1 === 5 && n2 === 1, n1 + " / " + n2);
  t("okuyucu: dün (İstanbul) okunan ürün bugün yeniden okunur, 20 saat geçmemiş olsa da", istek.filter(x => x.startsWith("/dun-p-5")).length === 1 && D.u[O + "/dun-p-5"] && D.u[O + "/dun-p-5"][1][0] === "41");
}
okuyucuTesti().catch(e => t("okuyucu testi çöktü: " + (e.message || e), false)).then(() => {
  let kalan = 0; T.forEach(([ad, ok]) => { if (!ok) kalan++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad); });
  console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + T.length + ")");
  process.exit(kalan ? 1 : 0);
});
