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
// "Etek ucu" giysinin alt kenarıdır, etek değildir (M&S üstü kombinde etek diye çıkıyordu, 27 Aralık 2026)
K("Dalgalı Etek Uçlu Üst", "Kadın > Elbise", "bluz"); K("Dalgalı Etek Uçlu Üst", "", "bluz"); K("Kadın Etek Ucu Balon Kesim Sırt Dekolteli Halter Yaka Pötikare Desenli Bluz", "", "bluz"); K("Kadın Paraşüt Elbise Halter Yaka Etek Ucu Büzgülü Cepli Batik Desenli", "", "elbise");
K("Erkek Bebek Fermuarlı Kapüşonlu Şişme Mont Cep İçi Polarlı Uzun Kollu", "BEBEK > ERKEK BEBEK > Mont", "mont");
K("Pilot Şapka Polar Detaylı Kulak Kapaklı", "ÇOCUK > ERKEK ÇOCUK > Şapka", "aksesuar");
K("Kadın Şardonlu Crop Sweat Korse Detaylı", "KADIN > Giyim > Sweatshirt", "sweat");
K("ERKEK BASKILI T-SHIRT", "ERKEK > GİYİM", "tisort");
// Havlu bileklik takı değil (27 Aralık 2026: adidas bileklik "Takı & saat"teydi); takı mağazasının bilekliği takıdır
K("Beyaz Bileklik HT3911", "Aksesuar > Bileklik", "aksesuar", { spor: true });
K("Swoosh Classic Unisex Beyaz Antrenman Bileklik N.101.2405.101.OS", "Aksesuar > Bileklik", "aksesuar");
K("Football Team Long Spor Bilekliği", "Erkek > Aksesuar", "aksesuar", { spor: true });
K("Pro Unisex Siyah Ayak Bilekliği N.100.0677.010.XS", "Aksesuar > Bileklik", "malzeme", { spor: true });
K("THJ2790573 Erkek Bileklik", "Takı > Bileklik", "taki"); K("Streç Bileklik", "Kadın > Aksesuar", "taki");
K("SL.09.2526.3.04 Kol Saati", "Saat", "taki", { spor: true });
// Alt tür: ayrıntı anlatan sözcük tür sayılmaz (tools/alt-tur.js)
{ const A = require("../alt-tur.js"), T = (p, ad, b) => { const i = A.altBul(p, ad); es("tür: " + ad, i ? A.ALT[p].l[i - 1][0] : "", b); };
  T("ceket", "Kadın Crop Tüvit Ceket Gömlek Yaka Cep Detaylı Düğmeli", ""); T("ceket", "Regular Fit Gömlek Ceket", "gomlek"); T("ceket", "Kadın Oversize Peluş Ceket Bomber Yaka", "polar");
  T("ceket", "Erkek Kontrast Suni Deri Yaka Kaşe Ceket", ""); T("ceket", "Kadın Suni Deri Biker Ceket", "deri"); T("aksesuar", "Erkek Kemer Detaylı Eldiven", "eldiven"); T("aksesuar", "Erkek Deri Siyah Kemer", "kemer");
  T("ayakkabi", "Kadın Deri Bej Bantlı Comfort Babet Görünümlü Spor Ayakkabı", "sneaker"); T("mont", "Erkek Uzun Kollu Cepli Fermuarlı Peluş Yaka Kışlık Mont", ""); T("mont", "Kadın Peluş Mont Uzun Kollu", "kurk");
  T("pijama", "Çok Renkli Organik Pamuk Askılı Pijama Şort Seti", "takim"); T("pijama", "Beyaz Pijama Şort Takım", "takim"); T("pijama", "Autograph Pijama Altı", "alt"); T("tisort", "Kadın Atlet Görünümlü Bisiklet Yaka Uzun Kollu Tişört", "uzun");
  T("taki", "Tissot PR 100 40mm", "saat"); T("taki", "SS-RPOS2-LS347-01-20 Saat Kordonu (20 mm)", ""); T("taki", "CKJ35000192D Kadın Yüzük (56 mm)", "yuzuk"); T("taki", "Arch Ring Gold 2.5mm", ""); T("malzeme", "Essential Unisex Beyaz Top Pompası", ""); T("malzeme", "Tiro Club Futbol Topu", "top"); }
// Bölüm ürünün ne olduğunu tek başına söylüyorsa (24 Aralık 2026: kaleci eldiveni Mont & kaban'daydı)
{ const E = "Erkek > Spor Malzemeleri > Kaleci Eldiveni", y = E.split(" > "), no = ["9,5", "9", "10", "7", "8,5"], ad = "Copa Gl Club Beyaz Mont KA7804";
  const k = (n, bd) => S.kategori(catOf, {}, n, y, bd), d = (n, p, bd) => S.adDuzelt(catOf, n, y, p, bd);
  es("adına Mont yazılmış eldiven", k(ad, no), "malzeme"); es("eldivenin adı düzelir", d(ad, "malzeme", no), "Copa Gl Club Beyaz Kaleci Eldiveni KA7804");
  es("harf bedenliyse mont kalır", k(ad, ["S", "M"]), "mont"); es("montun adı değişmez", d(ad, "mont", ["S", "M"]), ad); es("bedensizse mont kalır", k(ad, []), "mont");
  es("doğru yazılmış eldivenin adı değişmez", d("Copa Club Siyah Kaleci Eldiveni KA7805", "malzeme", ["7", "8"]), "Copa Club Siyah Kaleci Eldiveni KA7805");
  es("gerçek mont", S.kategori(catOf, {}, "Terrex Beyaz Mont KA7804", ["Erkek", "Giyim", "Mont"], ["8", "10"]), "mont"); }
K("Pilot Şapka Çift Taraflı Polar Astarlı Su İtici Kulak Kapaklı", "ÇOCUK > ERKEK ÇOCUK > Şapka", "aksesuar");
K("Kadın Triko Bere Desenli Ponpon Detaylı", "KADIN > AKSESUAR > Bere", "aksesuar");
K("Hatemoğlu Pantolon Zinciri", "Aksesuar > Pantolon Askısı", "aksesuar");
K("Zoom X-Fit Unisex Pembe Gözlük", "Yüzme > Yüzme Gözlüğü", "malzeme"); K("Pool Jr Unisex Mavi Bone Gözlük Seti", "Yüzme > Bone", "malzeme");
K("Freya Nakışlı Jartiyer Kemeri", "KADIN > İç Giyim > Külot", "icgiyim");
K("Kadın Kemerli Midi Elbise", "KADIN > AKSESUAR > Kemer", "elbise"); K("Kadın Desenli Uzun Çiçekli Şal Pareo", "KADIN > AKSESUAR > Şal", "icgiyim");
// Genel sözcüklerle tanınmayanlar (23 Aralık 2026)
K("SS-RPS2-LS327-07 Saat Kordonu (18 mm)", "Aksesuar > Kordon", "taki", { turler: ["taki", "aksesuar"] });
K("AGB754 Saat Kayışı", "Aksesuarlar > Kayışlar", "taki", { turler: ["taki"] });
K("Classic Oxford Silver", "Aksesuarlar > Kayışlar", "taki", { turler: ["taki"] });
K("028006 Çakmak", "Aksesuarlar > Çakmaklar", null);
K("Ultra Light Strap Turuncu Tekmelik", "Erkek > Spor Malzemeleri > Tekmelik", "malzeme");
K("Team Fenerbahçe SK Plain Replica Lacivert Tozluk", "Erkek > Spor Malzemeleri > Tozluk", "corap");
K("Al-Hilal SFC 25/26 Erkek İç Saha Forması", "1 ALANA 1 BEDAVA > Erkek > Giyim", "spor");
K("Kadın 3'lü Çizgili Lastik Toka Seti", "KADIN > AKSESUAR > Saç Aksesuarları", "aksesuar");
K("SUPER PUMA Genç Polo", "Çocuk > Yaşa Göre > Junior", "tisort");
K("POLO", "ERKEK > GİYİM > POLO", "tisort");
K("Saf Pamuk Yarım Fermuarlı Örgü Polo", "ERKEK > Giyim > Polo", "triko");
K("TOP", "KADIN > GİYİM > TOP", "bluz");
K("TAKIM", "KADIN > GİYİM > TAKIM", "altust");
// 24 Aralık 2026: listeye girmeyen türler
for (const [n, yol, p] of [
  ["Heaven 100 ML Çubuklu Oda Kokusu", "Koleksiyon > Aksesuar > Oda Kokusu", "evdekor"], ["Kokulu Oda Spreyi", "EV ve DEKORASYON > Oda Kokuları&Mumlar", "evdekor"], ["Club Yeşil Havlu", "Erkek > Aksesuar > Havlu", "evbanyo"],
  ["Mavi Fleece Two-Piece Outfit Set", "Anasayfa > Bebek > Takım-Set", "altust"], ["DESTA IN Kız Çocuk Siyah Alt Üst Takım", "ÇOCUK > KIZ ÇOCUK > SPOR GİYİM > ALT ÜST TAKIM", "altust"],
  ["Lacivert Takım Elbise", "Erkek > Takım Elbise", "takim"], ["Gri Eşofman Takımı", "Erkek > Eşofman", "spor"], ["Siyah Fermuarlı 4 Parçalı Set", "Kadın > Yüzme Giyim > Tesettür", "icgiyim"], ["5'li Önlük Seti", "ÇOCUK ve BEBEK > Bebek (0-2 Yaş)", "aksesuar"],
  ["Benchmark Single Kalem Kutusu EK0003728V31", "Kadın > Aksesuar > Kalem Kutusu", "canta"], ["Honos Roller Kalem", "Aksesuar > Kalem", null], ["Provoq T1050 Yeşil Göğüs Tasması", "Pati Koleksiyonu > Aksesuar > Tasma", null], ["PROVOQ K004 TURUNCU KOSTÜM", "Pati Koleksiyonu > Aksesuar > Kostüm", null],
  ["Folding Knife II Kırmızı Çakı", "Unisex > Aksesuar > Çakı/Bıçak", null], ["The Transit Fliptop Yeşil Mug 0,47L", "Erkek > Spor Malzemeleri", "malzeme"], ["Kadın Piercing", "Aksesuar > Piercing", "taki"], ["Erkek Siyah Deri Düz Spor Ayakabı", "", "ayakkabi"],
  // Kumaş ya da yaka sözcüğü ürünün kendisi değildir
  ["Knit Band Medium Gri", "Fitness Ekipmanları > Direnç Lastiği & Esneme Bantları", "malzeme"], ["POLO", "ERKEK > GİYİM > GÖMLEK", "tisort"], ["EKRU ERKEK POLO", "ERKEK > GİYİM > GÖMLEK", "tisort"], ["Mavi Denim Salopet", "Kız Çocuk > Elbise", "elbise"],
  ["Mavi Denim Outfit Set", "Bebek > Takım-Set", "altust"], ["Slim Fit Denim", "Erkek > Jean", "pantolon"], ["Denim Gömlek", "Erkek > Gömlek", "gomlek"], ["Evo Erkek Siyah Yüzücü Şortu", "Sporlar > Yüzme > Mayo", "icgiyim"]
]) K(n, yol, p);
{ const E = require("./ev.js"), k = (n, b) => es("ev: " + n, E.evKat(n, ""), b);
  k("Taç Mila Bambu 6'lı Aile Seti Beyaz-Mavi", "evbanyo"); k("Linens Gailey Tutacak Yeşil", "evmutfak"); k("Linens Fresh Journey 8 ml Araç Kokusu", "evdekor"); k("Taç Amara 3lü Çeyiz Seti Gri", "evyatak"); k("Vacances Eva Erkek Terlik", null);
  es("ev: valiz çantadır", String(E.evDisi("Huitre Valiz/Bavul - Gri - Orta Boy")), "canta,unisex"); es("ev: terlik alınmaz", E.evDisi("Vacances Eva Erkek Terlik"), null); }
K("Yılbaşı Temalı Alt-Üst Takım (0-3 Yaş)", "ÇOCUK ve BEBEK > Bebek Takımları", "altust");
K("Kaşmir Karışımlı Modal Termal Üst", "İÇ GİYİM > Termal > Termal Üst", "icgiyim");
K("Ekru Modal Kaşmir Boğazlı Uzun Kollu Üst", "Kadın > İç giyim > Kaşmir", "icgiyim");
K("Beyaz Provoq T1067 Beyaz İnceTasma Kedi", "Pati Koleksiyonu > Aksesuar > Tasma", null);
K("Adidas Futbol Topu", "Sporlar > Futbol", "malzeme");
es("ev: complete set nevresimdir", require("./ev.js").evKat("Magie Ranforce Çift Kişilik Complete Set Siyah", "1000 tl üstü ürünler"), "evyatak");
es("kısa ad: POLO", require("./kisa-ad.js").tamAd("POLO", { renk: "Siyah", gr: "erkek", son: "POLO" }, catOf), "SİYAH ERKEK POLO");
// Genel kontrol (22 Aralık): bakım ürünü giysi değildir, havlu ve suluk spor malzemesidir, "crop" kesimdir
K("Mango Yağlı Body Butter 200 ml", "KOZMETİK > Vücut Bakımı > Vücut Kremi", "kozmetik");
K("4’lü El Bakımı Seti", "KOZMETİK > Çanta & Hediye Setleri & Aksesuar", "kozmetik");
K("Boğa Burcu Desenli Makyaj ve Bakım Çantası", "KOZMETİK > Çanta & Hediye Setleri & Aksesuar", "canta");
K("PUMA x HYROX Small Mikrofiber Havlu", "Kadın > Spor > Antrenman", "malzeme");
K("Big Mouth Bottle 2.0 22 Oz Unisex Beyaz Antrenman Suluk", "Sporlar > Fitness & Pilates & Yoga > Suluk", "malzeme");
K("Mavi VintageSoft Havlu Atlet", "Kadın > Atlet", "icgiyim");
K("Sarı Fransız Havlu Kumaş Kısa Kol Sweatshirt", "Kadın > Sweatshirt", "sweat");
K("Swoosh Classic Unisex Beyaz Antrenman Saç Bandı", "Sporlar > Diğer Sporlar > Tenis > Tenis Aksesuarları", "aksesuar");
K("2'li Pamuklu Elbise ve Yıldızlı Saç Bandı Seti", "ÇOCUK ve BEBEK > Elbise", "elbise");
K("Kadın Triko Saç Bandı", "KADIN > AKSESUAR > Saç Aksesuarları", "aksesuar");
K("Metal Detaylı Desenli Toka", "KADIN > Çanta ve Aksesuar > Takı > Diğer", "aksesuar");
K("Düğüm Desenli Kol Düğmeleri", "ERKEK > Çanta ve Aksesuar > Diğer Aksesuarlar", "aksesuar");
K("Deri Geniş Tokalı Bel Kemeri", "KADIN > Çanta ve Aksesuar > Kemer", "aksesuar");
K("2.5 Tog Dinazor Desenli Bebek Uyku Tulumu", "ÇOCUK ve BEBEK > Bebek (0-2 Yaş) > Body ve Tulum > Tulum", "pijama");
K("Kadın Tanga (3'lü paket)", "Kadın > Aksesuar > İç Giyim & Çorap", "icgiyim");
K("Body Sculpt Dikişsiz Tanga Şekillendirici Body", "İÇ GİYİM > Şekillendirici", "bluz");
K("Kadın Suni Kürk Mont Crop Uzun Kollu Düğmeli Cepli", "KADIN > Giyim > Mont", "mont");
K("Kadın Uzun Kollu Tişört Crop Bisiklet Yaka", "KADIN > Giyim > Tişört", "tisort");
K("Lacivert Gingham Denim Crop Shell Kolsuz Üst", "Kadın > Bluz", "bluz");
K("Kadın Triko Crop Top", "KADIN > Giyim > Bluz", "bluz");
// Kot kumaştan üst pantolon değildir: Jeanslab "JEAN TOP" pantolon sayılıyor, yapay zekâ kombinine pantolon yerine kot üstü geliyordu (29 Aralık 2026)
for (const [n, yol, p] of [
  ["JEAN TOP", "KADIN > GİYİM > TOP", "bluz"], ["JEAN TOP", "KADIN > GİYİM > JEAN", "bluz"], ["MAVİ KADIN JEAN TOP", "", "bluz"], ["Kadın Denim Top", "Kadın > Jean", "bluz"], ["Kadın Mavi Kot Üst", "Kadın > Giyim", "bluz"], ["Jean Üstü", "KADIN > GİYİM", "bluz"],
  ["Saf Pamuklu Denim Bandeau Top", "KADIN > Giyim > Bluz", "bluz"], ["ANTRASİT ERKEK JEAN TOP", "", "gomlek"], ["JEAN TOP", "ERKEK > GİYİM > TOP", "gomlek"], ["Erkek Çocuk Denim Top", "Çocuk > Giyim", "bluz"],
  // Aynı sözcüklerle pantolon ve öteki türler yerinde kalır
  ["MAVİ KADIN JEAN", "KADIN > GİYİM > JEAN", "pantolon"], ["Kadın Mavi Jean Pantolon", "Kadın > Jean", "pantolon"], ["Kadın Pamuklu İspanyol Paça Crop Jean Pantolon - Kick Flare Jeans", "KADIN > Giyim > Jean", "pantolon"], ["501 Crop Kadın Mavi Jean", "Kadın > Jean", "pantolon"], ["JEAN CEKET", "KADIN > GİYİM > CEKET", "ceket"], ["Yelek, Üst ve Jean Pantolon Takımı", "Bebek > Giyim", "pantolon"], ["Kadın Jean Topuklu Çizme", "Kadın > Ayakkabı", "bot"]
]) K(n, yol, p);
K("Kalp Desenli Bebek Elbise ve Külotlu Çorap Seti", "ÇOCUK ve BEBEK > Bebek (0-2 Yaş) > Elbise", "elbise");
K("PUFFER REPORTER", "ERKEK > ÇANTA > ÇANTA", "canta");
K("Cars Pamuklu Şapka", "ÇOCUK > Ayakkabı & Aksesuar", "aksesuar");
{ const X = (p, yol, b) => es("yol çelişkisi: " + yol, S.celiski(catOf, p, yol.split(/\s*>\s*/)), b);
  X("bluz", "Kadın > Ayakkabı", true); X("bot", "Kadın > Ayakkabı", false); X("aksesuar", "Kadın > Çanta ve Aksesuar", false); X("gomlek", "Erkek > Gömlek > Oxford", false); X("elbise", "", false); }
// Adı yalnız türü olan ürün (Jeanslab): renk sayfadan, kimin için yoldan; bilinmeyen yazılmaz, açık ada dokunulmaz
{ const A = (ad, x, b) => es("kısa ad: " + ad, require("./kisa-ad.js").tamAd(ad, x, catOf), b), E = "ERKEK > GİYİM > MONT";
  A("MONT", { renk: "Gri", gr: E, son: "MONT" }, "GRİ ERKEK MONT"); A("TRİKO", { renk: "", gr: "KADIN > GİYİM", son: "TRİKO" }, "KADIN TRİKO"); A("KEMER", { renk: "Renksiz", gr: "", son: "KEMER" }, "KEMER");
  A("T-SHIRT", { renk: "Koyu Mavi", gr: "KIZ ÇOCUK > GİYİM çocuk", son: "T-SHIRT" }, "KOYU MAVİ KIZ ÇOCUK T-SHIRT"); A("2001 D-MACRO", { renk: "Mavi", gr: E, son: "JEAN" }, "MAVİ ERKEK JEAN 2001 D-MACRO");
  A("BORSA", { renk: "Siyah", gr: "KADIN > ÇANTA", son: "ÇANTA" }, "SİYAH KADIN ÇANTA"); A("SHOULDER_BAG", { renk: "Bej", gr: "KADIN", son: "ÇANTA" }, "BEJ KADIN OMUZ ÇANTASI");
  A("SİYAH ERKEK POLO T-SHIRT", { renk: "Siyah", gr: E, son: "POLO" }, "SİYAH ERKEK POLO T-SHIRT"); A("D-AKII", { renk: "Mavi", gr: E, son: "" }, "D-AKII"); A("MONT", { renk: "A15780", gr: E, son: "MONT" }, "ERKEK MONT"); }
// Yalnız saat satan mağazada addaki sözcük türü değiştirmez: saat bölümündeki ürün saattir, kayış ayakkabı olmaz
const SAATCI = require("./stores.json").find(x => x.store === "konyalisaat");
K("Classic Oxford Silver DW00200046", "Aksesuarlar > Kayışlar", "taki", SAATCI);   // kayış: adına "Saat Kayışı" eklenir (run.js)
K("Dupont 028030 Çakmak", "Aksesuarlar > Çakmaklar", null, SAATCI);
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

// Çocukta kız / erkek: yalnız kesin bilinen yazılır; kanıtlar çelişirse bilinmez (25 Aralık 2026, gerçek örnekler)
{ const D = (n, yol, gen, bekle, u) => es("kız / erkek: " + n, S.cocukCins({ n, pt: yol.split(/\s*>\s*/), gen, u }), bekle);
  D("Açık Pembe Fitilli Brannan Bear Ringer T-Shirt", "Anasayfa > Kız Çocuk > T-Shirt", "", "k"); D("Pull-On Baggy Pantolon", "Anasayfa > Bebek > Erkek | 6 Ay - 6 Yaş > Pantolon", "", "e");
  D("Koton Kız Bebek Tayt", "BEBEK > KIZ BEBEK > Tayt", "female", "k"); D("KIZ ÇOCUK SWEATSHIRT", "ÇOCUK", "", "k"); D("Uzun Kollu Bisiklet Yaka", "ÇOCUK > ERKEK ÇOCUK", "male", "e");
  D("Düz Sandalet", "Çocuk > Ayakkabı", "", "k", "https://www.x.com/igor-beyaz-kiz-cocuk-duz-sandalet-1"); D("PUMA BOWTIQUE Suede XL Çocuk Ayakkabısı", "Çocuk > Ayakkabı", "female", "k");
  D("Lisanslı Tişört", "Kız Çocuk", "erkek_cocuk", ""); D("Koton Erkek Bebek Body", "BEBEK > KIZ BEBEK", "female", "");           // çelişki
  D("adidas Predator Çocuk Pembe Krampon HP9998", "Çocuk > Erkek Çocuk > Krampon", "Unisex", ""); D("Jack&Jones Erkek Çocuk Beyaz Tişört", "Çocuk > Erkek Çocuk", "Unisex", "e");
  D("Pfg Disney Rambler Çocuk Şort", "Çocuk > Tekstil", "unisex", ""); D("Çocuk Kol Saati KIZIL", "Çocuk Saat", "child", ""); D("Vans Brooklyn Unisex Sneaker", "Çocuk > Ayakkabı", "unisex", "ke");
  D("Kız Erkek Çocuk Bere", "Çocuk", "", "ke"); D("Doğal Renkli UNISEX Şort", "Kız çocuk > Rahat giyim", "female", "ke"); D("İçlik", "ÇOCUK", "icgiyim", ""); }

// Renk: mağazanın yazdığı ek almış ya da az görülen renkler; renk söylemeyen değer uydurulmaz
{ const R = require("../renk.js"), ad = h => { const m = R.renkMaske(h); return R.RENKLER.filter((r, i) => m >> i & 1).map(r => r[0]).join("+"); };
  for (const [h, b] of [["Süt Beyazı", "beyaz"], ["Grimelanj", "gri"], ["Bahar Sarısı", "sari"], ["Nane", "yesil"], ["Çoklu Renk", "cok"], ["Terracotta", "kirmizi"], ["Metalik", ""], ["Renksiz", ""], ["Safari", ""]]) es("renk: " + h, ad(h), b); }

// Paça kesimi bot değildir; yazım hatası türü değiştirmez, görünen adda da düzelir (GAP, 27 Aralık 2026)
{ const Y = (ad, b) => es("yazım: " + ad, global.window.__dipbuYazim(ad), b);
  K("Kahverengi Mid Rise Universal Baby Boot Kadife Panttolon", "Kadın > Jean", "pantolon"); K("Siyah Mid Rise Baby Boot Kadife", "Kadın > Pantolon", "pantolon"); K("Loose Boot Cut Lacivert", "Kadın > Pantolon", "pantolon");
  K("Siyah Loose Boot Jean Pantolon", "", "pantolon"); K("Leather Boot Siyah", "", "bot"); K("Pembe Baby Boots", "", "bot"); K("Kadın Kar Botu", "", "bot"); K("Kadın Siyah Süet Panolon Görünümlü Topuklu Bot", "", "bot");
  K("SWR5648931 Kadın Billeklik", "", "taki"); K("Haki Sırt Çanatsı", "", "canta"); K("Erkek Deri Düz Spor Ayakabı", "", "ayakkabi"); K("Kahverengi Elbiseli Mayo", "", "icgiyim");
  Y("Kahverengi Baby Boot Kadife Panttolon", "Kahverengi Baby Boot Kadife Pantolon"); Y("KADIN AYAKABISI", "KADIN AYAKKABISI"); Y("Haki Sırt Çanatsı", "Haki Sırt Çantası");
  for (const ad of ["Ribanalı Bilekli Kayak Eldiveni", "Casual Deri Sneakers", "Elbiseli Mayo", "Bilekliği", "Kadın Pantolonu", "Erkek Ayakkabıları", "Yağmurluğu", "Kemerli Gömleği", "NIKE TERRA MANTA"]) Y(ad, ad); }

// Kar, kayak, yağmur tulumu dış giyimdir; yazlık, kot ve uyku tulumu değildir (30 Aralık 2026)
for (const [ad, yol, b] of [["Citadell Mountain Shell Erkek Kayak Tulumu", "", "mont"], ["Lacivert Kapüşonlu Kar Tulumu", "Kız bebek", "mont"], ["Pembe Geri Dönüştürülmüş Kar Tulumu Salopet", "", "mont"], ["Siyah Puffer Şişme Kışlık Tulum", "", "mont"],
  ["Stormwear™ Su Geçirmez Tulum", "", "mont"], ["Snowtop II Bunting Çocuk Tulum", "", "mont"], ["Kadın İçi Polarlı Su Geçirmez Kayak Tulumu", "Elbise", "mont"], ["Çocuk Yağmurluk Tulum", "", "mont"], ["Lacivert Recycled Snow Kar Tulum", "", "mont"],
  ["Çapraz Askı Detaylı Tulum", "", "elbise"], ["Askılı Uzun Denim Tulum", "", "elbise"], ["Karışık Desenli Tulum", "", "elbise"], ["Kar Taneli Uyku Tulumu", "", "pijama"], ["Kar Tanesi Desenli Örme Tulum", "", "elbise"], ["Tulum Mayo", "", "icgiyim"]]) K(ad, yol, b);
// Stradivarius'un kategori yolu (30 Aralık 2026, gerçek ürünler)
for (const [ad, yol, b] of [["2'Li Saten Kürk Bandı Seti", "Kadın > Giyim > Saç Aksesuarı", "aksesuar"], ["Triko Taç", "Kadın > Giyim > Saç Aksesuarı", "aksesuar"], ["2'Li Çapraz Askılı, Dar Kesim Top Seti", "Kadın > Giyim > Tişört", "bluz"], ["Kolluklu Crop Top Seti", "Kadın > Giyim > Tişört", "bluz"],
  ["Tül Halter Yaka Fular Top", "Kadın > Giyim > Tişört", "bluz"], ["Desenli Fular", "Kadın > Giyim > Aksesuar", "aksesuar"], ["Dar Kesim T-Shirt", "Kadın > Giyim > Tişört", "tisort"], ["2'Li Parlak Çıkartma Seti", "Kadın > Giyim > Takı", null]]) K(ad, yol, b);
// Hata avında çıkanlar (30 Aralık 2026, gerçek ürünler)
{ const A = require("../alt-tur.js"), T = (p, ad, b) => { const i = A.altBul(p, ad); es("tür: " + ad, i ? A.ALT[p].l[i - 1][0] : "", b); }, H = (ad, b) => es("listeye girmez: " + ad, global.window.__dipbuHaric(ad), b);
  const R = require("../renk.js"), G = (ad, gr, s, b) => es("kimin için: " + ad, (S.genderOf(gr, ad, s) || []).join(), b), N = (ad, renk, u, b) => es("addaki renk: " + ad, R.adRenkTemiz(ad, renk, u), b);
  G("3'lü Balensiz Pamuklu T-Shirt Sütyeni Seti", "", "ms", "kadin"); G("2'li Yüksek Destekli Balensiz Spor Sütyeni", "erkek", "ms", "kadin"); G("Dantelli Tanga", "unisex", "x", "kadin"); G("Dikişsiz Bralet", "", "x", "kadin");
  G("Genç Kız Pamuklu Sütyen Atlet", "", "ms", "cocuk"); G("Beyaz Kız Çocuk İlk Sütyenim", "çocuk", "dagi", "cocuk"); G("5'li Cool & Fresh Brief Külot Seti", "erkek", "ms", "erkek"); G("Beyaz Erkek Korse Atlet", "", "dagi", "erkek"); G("Tangalı Şapka", "", "x", "");
  H("Ayakkabı Çekeceği", true); H("Siyah Ayakkabı Çekeceği", true); H("Metal Çekecek", true); H("Çekecekli Deri Ayakkabı", false); H("Siyah Kadın Ayakkabı", false);
  for (const ad of ["Uzun Topuklu Çizmeler", "Metal Topuklu Çizmeler", "Chelsea Botlar", "Deri Chelsea Çizmeler"]) K(ad, "Kadın > Ayakkabı", "bot");
  K("Arkası Açık Topuklu Ayakkabılar", "", "ayakkabi"); T("bot", "Uzun Topuklu Çizmeler", "cizme"); T("bot", "Chelsea Botlar", "chelsea"); T("ayakkabi", "Kadın Siyah Plaj Terliği", "terlik"); T("ayakkabi", "Tokalı Sandaletler", "terlik");
  K("Deri Kürk Sabo", "", "ayakkabi"); K("Tokalı Deri Sabo", "", "ayakkabi"); T("ayakkabi", "Tokalı Deri Sabo", "terlik"); K("Halter Suni Kürk Top", "", "bluz"); K("Suni Kürk Kısa Kaban", "", "mont"); K("Bandana Top", "", "bluz"); K("Desenli Bandana", "", "aksesuar");
  K("Keten Karışımlı Askılı Slip Top", "", "bluz"); K("Korse Tarzı Saten Yüzeyli Top", "", "bluz"); K("Dantelli Korse", "", "icgiyim"); K("Siyah Tesettür Bone", "", "malzeme");
  N("Beyaz Comfort Fit Baskılı Gömlek", "Turuncu", "https://www.hatemoglu.com/kiremit-comfort-fit-gomlek-p-1", "Comfort Fit Baskılı Gömlek");
  N("Beyaz Comfort Fit Çizgili Gömlek", "Yeşil", "https://www.hatemoglu.com/yesil-comfort-fit-gomlek-p-2", "Comfort Fit Çizgili Gömlek"); N("Etan Gri Spor Ayakkabı", "Siyah", "https://x.com/etan-spor-ayakkabi", "Etan Gri Spor Ayakkabı");
  N("BUENOS I Erkek Siyah Günlük Ayakkabı", "Bej", "https://x.com/buenos-i-erkek-bej-gunluk-ayakkabi", "BUENOS I Erkek Günlük Ayakkabı"); N("Açık Mavi Gömlek", "Mavi", "https://x.com/yesil-gomlek", "Açık Mavi Gömlek"); N("Kırmızı Elbise", "Siyah", "https://x.com/siyah-elbise", "Kırmızı Elbise"); N("Beyaz Tişört Uzun", "", "https://x.com/yesil", "Beyaz Tişört Uzun"); }

console.log(bad ? bad + " hata" : "hepsi geçti (" + say + ")"); process.exit(bad ? 1 : 0);
