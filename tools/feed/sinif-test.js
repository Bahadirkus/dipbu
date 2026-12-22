#!/usr/bin/env node
/* Kategori ve kimin için (kadın / erkek / çocuk) kuralları: 22 Aralık 2026 denetiminde bulunan gerçek örnekler.
   Ağ ve feed okuma hakkı kullanmaz. */
"use strict";
global.window = {}; global.document = { querySelectorAll: () => [] }; global.location = { origin: "" };
require("../collect.js");
const S = require("./sinif.js"), catOf = global.window.__dipbuCat;
let bad = 0, say = 0;
const es = (ad, g, b) => { say++; if (JSON.stringify(g) !== JSON.stringify(b)) { bad++; console.log("HATA", ad, "→", g, "(beklenen", b + ")"); } };
const K = (ad, yol, bekle, cfg) => es("kategori: " + ad, S.kategori(catOf, cfg || {}, ad, yol ? yol.split(/\s*>\s*/) : []), bekle);
const C = (ad, x, bekle) => es("kimin için: " + ad, (S.genderOf(S.cinsiyetYaz(Object.assign({ n: ad, pt: (x.yol || "").split(/\s*>\s*/).filter(Boolean) }, x)), ad, x.s) || []).join("+"), bekle);

// "Kemerli", "Polarlı", "Detaylı" ürünün özelliğidir, kendisi değil
K("Kadın Kısa Kaban Kaşe Uzun Kollu Kruvaze Kemerli", "KADIN > Giyim > Mont", "mont");
K("Kadın Uzun Pelerinli Kaşe Kaban Kuşak Kemer Detaylı Düğmeli Uzun Kollu", "KADIN > Giyim > Kaban", "mont");
K("Kadın Midi Boy Kalem Etek Kemer Detaylı", "KADIN > Giyim > Etek", "elbise");
K("Erkek Bebek Fermuarlı Kapüşonlu Şişme Mont Cep İçi Polarlı Uzun Kollu", "BEBEK > ERKEK BEBEK > Mont", "mont");
K("Pilot Şapka Polar Detaylı Kulak Kapaklı", "ÇOCUK > ERKEK ÇOCUK > Şapka", "aksesuar");
K("Kadın Şardonlu Crop Sweat Korse Detaylı", "KADIN > Giyim > Sweatshirt", "sweat");
K("ERKEK BASKILI T-SHIRT", "ERKEK > GİYİM", "tisort");
// Yalnız saat satan mağazada addaki sözcük türü değiştirmez: saat bölümündeki ürün saattir, kayış ayakkabı olmaz
const SAATCI = require("./stores.json").find(x => x.store === "konyalisaat");
K("Classic Oxford Silver DW00200046", "Aksesuarlar > Kayışlar", null, SAATCI);
K("Classic Oxford DW00100021", "Saat > Erkek Saat", "taki", SAATCI);
K("MK1044 Erkek Kol Saati ve Cüzdan Seti", "Erkek Saat > Erkek Hediye Seti", "taki");
K("AX7105 Erkek Kol Saati ve Valiz Etiketi Seti", "Erkek Saat > Erkek Hediye Seti", "taki");
K("LA0092010354-001 Kadın Çanta", "Aksesuar > Çanta > Kadın Çanta", "canta", SAATCI);
// Mayo şort ve boxer şort pantolon değildir
K("Bling Erkek Turuncu Mayoşort", "Erkek > Giyim > Mayoşort & Mayo", "icgiyim");
K("PUMA SWIM Erkek Mayo Şort", "Erkek > Giyim > Şort", "icgiyim");
K("Siyah 5\" Boxer Şort", "Erkek > İç Giyim > Boxer", "icgiyim");
K("Multicolor Tankini Üst", "Kadın > Yüzme Giyim > Tankini", "icgiyim");
K("Kadın Cepli Kargo Şort", "KADIN > Giyim > Şort", "pantolon");
// Pijama
K("Siyah Gömlek Pantolon Takım", "Kadın > Uyku Giyim > Gömlek & Pantolon", "pijama");
K("Pamuklu Pijama Şortu", "", "pijama");
K("PİJAMA ALTI PANTOLON", "", "pijama");
K("Autograph 5'li Brief", "ERKEK > İç Giyim ve Pijama > Boxer ve Külot > Brief", "icgiyim");
K("Pamuklu Şort", "KADIN > İç Giyim ve Pijama > Şort", "pantolon");
// Yolun düzelttiği adlar
K("Gt-1000 14 Beyaz Kadın Koşu Antrenman", "Kadın > Spor Ayakkabı > Koşu Antreman", "ayakkabi");
K("Dri-Fit Erkek Antrenman Eşofman Altı", "Erkek > Ayakkabı", "spor");
K("Siyah Farve FRV18 Siyah Tül Babet", "Kadın > Aksesuar > Çorap", "corap");
K("Siyah Kadın Babet", "Kadın > Ayakkabı > Babet", "ayakkabi");
K("Turkuaz Kız Çocuk Işıklı Terlik Heart Charmer", "Çocuk > Ayakkabı > Terlik", "ayakkabi");
K("PLAY CHARMS WALLET", "KADIN > ÇANTA > ÇANTA", "aksesuar");
K("Daniel Wellington DW00400756 Takı", "Takılar > Charmlar", "taki");
K("Desenli Su Geçirmez Bebek Yağmurluk Tulum", "", "mont");
K("Kadın Keten Karışımlı Kruvaze Kimono", "KADIN > Giyim > Kimono", "ceket");
K("Siyah Kimono", "Kadın > Plaj giyim > Kimono", "icgiyim");
K("Lacivert Relaxed Fit M SERENO PT", "Giyim > Eşofman Altı", "spor", { tipOnce: true });   // FLO
K("RAID Kadın Kapüşonlu Fermuarlı Kırmızı Rüzgarlık", "KADIN > SPOR GİYİM > RÜZGARLIK", "mont");   // Slazenger: 17 rüzgarlık hiç alınmıyordu
K("Erkek Siyah Rüzgarlık Ceket", "", "ceket");
K("Dalga Unisex Mavi Silikon", "SPOR EKİPMANLARI > YÜZME > BONE", "malzeme");
K("Unisex Siyah Yüzücü Gözlüğü", "SPOR EKİPMANLARI > YÜZME > YÜZÜCÜ GÖZLÜĞÜ", "malzeme");
K("Kadın Siyah Sport Bra", "Giyim > Sport Bra", "icgiyim");
// Kimin için
C("Suede Charles UNISEX Ayakkabı", { yol: "Erkek > Ayakkabı" }, "kadin+erkek");
C("X Selected by Şahika Ercümen - Riviera Gömlek", { yol: "KADIN > Giyim > Gömlek", gen: "female" }, "kadin");
C("Dantel Detaylı Balensiz Sütyen", { yol: "İÇ GİYİM > Sütyen", gen: "icgiyim", s: "ms" }, "kadin");
C("Saf Pamuklu Şort", { yol: "Şortlar", gen: "erkek_cocuk", s: "ms" }, "cocuk");
C("Gri Kravat", { yol: "Koleksiyon > Aksesuar > Kravat", s: "hatemoglu" }, "erkek");
C("Grafik Baskılı Bodysuit", { yol: "Anasayfa > Yenidoğan > Yenidoğan Erkek > Bodysuit", age: "Child", sz: ["3-6M", "12-18M"] }, "cocuk");
C("Mavi Organik Tulum", { yol: "Anasayfa > Erkek > Tulum", sz: ["0-3M", "2YRS"] }, "cocuk");
C("Lacivert VintageSoft Logo Sweatshirt", { yol: "Anasayfa > Erkek > Sweatshirt", age: "Child", sz: ["M", "XL"] }, "erkek");
C("SUPER PUMA Genç Grafik Tişört", { gen: "male", sz: ["9-10Y"] }, "cocuk");
C("Junior Varsity I Erkek Beyaz Tişört", { yol: "Erkek > Giyim > Tişört", sz: ["M"] }, "erkek");
C("Terrex Ax4S K Siyah Unısex Outdoor Ayakkabısı", { yol: "Çocuk > Ayakkabı > Spor Ayakkabı", gen: "unisex" }, "cocuk");
C("Crocband Unisex Mavi Terlik", { yol: "Çocuk > Ayakkabı > Terlik", gen: "unisex", age: "adult", sz: ["39-40"] }, "kadin+erkek");
C("Proction Beyaz Koşu Ayakkabısı", { yol: "Erkek > Ayakkabı", u: "https://www.sporthink.com.tr/hummel-proction-unisex-beyaz-kosu-ayakkabisi" }, "kadin+erkek");
C("SR8101 Kol Saati", { yol: "Erkek Saat > Erkek Spor Saat", gen: "male", u: "https://www.saatvesaat.com.tr/skechers-kadin-kol-saati-p-sr8101" }, "kadin");
C("Blaze 26 Training Futbol Topu", { yol: "Erkek > Spor Malzemeleri > Futbol Topu", sz: ["5 YAŞ"] }, "erkek");
C("Kadın Deri Kemer", { yol: "Erkek > Aksesuar" }, "kadin");
C("Skyrocket LITE Koşu Ayakkabısı", { yol: "Spor > Koşu" }, "");   // bilinmiyorsa uydurulmaz

// Beden: aynı beden süzgeçte tek yazım; ayrı bedenler birleşmez
const B = (gr, l, bekle) => l.forEach(v => es("beden " + gr + ":" + v, S.bedenYaz(v, gr), bekle));
B("g", ["2XL", "XXL", "xxl", "XXLREG", "2XL BEDEN"], "XXL"); B("g", ["3XL", "XXXL"], "3XL"); B("g", ["M", "MREG", "M REG"], "M"); B("g", ["S-M", "S/M"], "S/M");
B("g", ["31/32", "31-32", "31X32", "3132"], "31-32"); B("g", ["8REG", "8"], "8"); B("g", ["MSHT"], "MSHT"); B("g", ["34B"], "34B"); B("g", ["44 BEDEN"], "44"); B("g", ["36-38"], "36-38");
B("a", ["40.5", "40,5"], "40,5"); B("a", ["6.0"], "6"); B("a", ["41 ⅓"], "41 ⅓"); B("a", ["8 SSTD"], "8 SSTD");
B("c", ["7/8 Yaş", "7-8 YAŞ", "7-8Y", "7-8 Y", "7/8", "07-08 Yaş"], "7-8 Yaş"); B("c", ["2YRS", "2 Yaş", "2Yaş"], "2 Yaş"); B("c", ["6-12M", "6/12 Ay", "6-12 AY"], "6-12 Ay"); B("c", ["12-18", "12/18 Ay"], "12-18 Ay");
B("c", ["6"], "6"); B("c", ["3-6"], "3-6"); B("e", ["160x220 cm"], "160x220 cm");
{ // Uygulamadaki kural ile özel alarmın kuralı aynı kalmalı
  const al = (dosya, ad) => { const t = require("fs").readFileSync(require("path").join(__dirname, dosya), "utf8"), i = t.indexOf("const " + ad + " = (v, gr) => {"); return t.slice(i + 6 + ad.length, t.indexOf("\n" + (ad === "szYaz" ? "  " : "") + "};", i)).replace(/\s+/g, ""); };
  es("szYaz (app.js) ile bedenYaz (sinif.js) aynı", al("../../assets/app.js", "szYaz") === al("sinif.js", "bedenYaz"), true); }

// Renk: mağazanın yazdığı ek almış ya da az görülen renkler; renk söylemeyen değer uydurulmaz
{ const R = require("../renk.js"), ad = h => { const m = R.renkMaske(h); return R.RENKLER.filter((r, i) => m >> i & 1).map(r => r[0]).join("+"); };
  for (const [h, b] of [["Süt Beyazı", "beyaz"], ["Grimelanj", "gri"], ["Bahar Sarısı", "sari"], ["Nane", "yesil"], ["Çoklu Renk", "cok"], ["Terracotta", "kirmizi"], ["Metalik", ""], ["Renksiz", ""], ["Safari", ""]]) es("renk: " + h, ad(h), b); }

console.log(bad ? bad + " hata" : "hepsi geçti (" + say + ")"); process.exit(bad ? 1 : 0);
