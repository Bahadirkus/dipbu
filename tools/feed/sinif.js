/* Ürünün kategorisi ve kimin için olduğu (kadın / erkek / çocuk): bütün mağazalar için tek kural yeri.
   Okuma hattı (run.js) ve iki derleyici (build-products.js, build-catalog.js) buradan alır. Kurallar tahmin değildir;
   ürünün adı, stoktaki bedenleri, mağazanın kendi adresi, kategori yolu ve feed'in cinsiyet alanı bu sırayla okunur.
   Denetim: tools/feed/sinif-test.js (feed.yml ve yayın testleri çalıştırır). */
"use strict";
const HARF = "a-zçğıöşü";
/* Türkçe küçültmede "UNISEX" → "unısex" olur; "men" yalnızca tek başına sözcükse erkektir ("Ercümen" değil). */
const kucuk = t => String(t || "").toLocaleLowerCase("tr").replace(/unısex/g, "unisex");
const MEN = `(?<![${HARF}])men(?:'?s)?(?![${HARF}])`;
const CINS = new RegExp(`(kadın|kadin|bayan|erkek|çocuk|cocuk|kız(?![${HARF}])|bebek|genç(?![${HARF}])|junior(?! varsity)|yenidoğan|\\d+ ?ay ?- ?\\d+ ?yaş|unisex|women|${MEN})`, "g");

/* Çocuk bedeni: yaş ya da ay yazan beden ("7-8 Yaş", "12/18 Ay", "6-7Y", "3-6M", "2YRS"). */
const cocukBeden = v => /^\d{1,2}(?:\s*[-/]\s*\d{1,2})?\s*(?:yaş|yas|ay|y|m|yrs?|mth|t)$/.test(kucuk(v).trim());
const hepsiCocuk = sz => { const l = (sz || []).map(v => String(v || "").trim()).filter(v => v && !/^(std|stnd|standart|tek beden)$/i.test(v)); return l.length > 0 && l.every(cocukBeden); };

const FEED = { female: "kadın", male: "erkek", unisex: "unisex", kadin: "kadın", erkek: "erkek", "kadın": "kadın",
  icgiyim: "kadın",   // M&S: "İÇ GİYİM" bölümü kadın iç giyimidir; erkek iç giyimi "erkek" alanıyla gelir
  kiz_cocuk: "kız çocuk", erkek_cocuk: "erkek çocuk", bebek: "bebek", cocuk: "çocuk" };

/* Ürün satırının "gr" yazısı. Bütün bedenleri yaş ya da ay olan ürün çocuk ürünüdür: mağaza yolu "Erkek > T-Shirt" dese
   de (GAP, bebek body'leri) yetişkin listesine girmez. */
function cinsiyetYaz({ n, pt, gen, age, sz, u }) {
  const bul = t => kucuk(t).match(CINS);
  const yol = (pt || []).join(" "), adres = kucuk(u).replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0];
  const ad = bul(n), ur = (adres.match(/(?:^|[-/])(kadin|erkek|unisex|cocuk|bebek)(?=[-/.]|$)/g) || []).map(x => x.replace(/^[-/]/, ""));
  let gr = ad ? ad.join(" ") : ur.length ? [...new Set(ur)].join(" ") : bul(yol) ? yol : FEED[kucuk(gen)] || "";
  /* age_group yalnızca açık değerlerle okunur: GAP'in "Child"ı yetişkin ürününde de yazıyor (Erkek > Sweatshirt, bedeni XL).
     Ad yalnızca "unisex" diyorsa mağazanın çocuk yolu geçerlidir (Ayakkabı Dünyası "Terrex Ax4S K Unisex");
     feed açıkça "adult" yazıyorsa değildir (Sportive'de çocuk yolundaki 39-40 numara Crocs). */
  const cocukYol = /(çocuk|cocuk|bebek|yenidoğan|\d+ ?ay ?- ?\d+ ?yaş)/.test(kucuk(yol)), cinsiz = !ad || ad.every(x => x === "unisex");
  if (/(kids|infant|toddler|newborn)/.test(kucuk(age)) || (hepsiCocuk(sz) && !/topu(?![a-zçğıöşü])/.test(kucuk(n))) || (cocukYol && (!ad || (cinsiz && kucuk(age) !== "adult")))) gr += " çocuk";
  if (/(yenidoğan|junior|genç)/.test(gr) || /\d+ ?ay ?- ?\d+ ?yaş/.test(kucuk(gr))) gr += " çocuk";
  return gr.trim();
}

/* Tek tür müşterisi olan mağazalar (veride cinsiyet yazmadığında) */
const DEF_G = { flormar: ["kadin"], kip: ["erkek"], penti: ["kadin"], suwen: ["kadin"], damattween: ["erkek"], dsdamat: ["erkek"], tudors: ["erkek"], altinyildiz: ["erkek"], hatemoglu: ["erkek"] };
function genderOf(gr, name, store) {
  const t = kucuk(gr) + " ", n = kucuk(name), men = new RegExp(`(erkek|${MEN}|(?<![${HARF}])bay(?![${HARF}]))`);
  const kid = new RegExp(`(çocuk|cocuk|bebek|kız(?![${HARF}])|kiz(?![${HARF}])|genç(?![${HARF}])|junior(?! varsity)|kids|infant|toddler|boys|girls)`);
  if (kid.test(t)) return ["cocuk"];
  if (/unisex/.test(t)) return kid.test(n) ? ["cocuk"] : ["kadin", "erkek"];
  const k = /(kadın|kadin|women|bayan)/.test(t), e = men.test(t);
  if (k) return ["kadin"];
  if (e) return ["erkek"];
  if (kid.test(n)) return ["cocuk"];
  if (/unisex/.test(n)) return ["kadin", "erkek"];
  if (/kadın/.test(n)) return ["kadin"];
  if (/erkek/.test(n)) return ["erkek"];
  return DEF_G[store] || null;
}

/* Kategori ÖNCE ürünün kendi adından çıkar; ad bir şey söylemiyorsa mağazanın kategori yoluna bakılır (geniş kovalar adı
   ezmesin: M&S'in "Cars Pamuklu Şapka"sı mağazada ayakkabı yolundadır). Yolun adı düzelttiği üç durum aşağıda. */
/* Genel sözcükler (tools/collect.js) hiçbir şey bulamayınca bakılır; bu yüzden türü bilinen hiçbir ürünün yeri değişmez. Yalnızca adın ya da mağaza
   yolunun açıkça söylediği tür yazılır (23 Aralık 2026: 1.817 tanınmayan ürünün incelemesi). Üst-alt takım gibi kendi kategorisi olmayanlar alınmaz. */
const S0 = `(?<![${HARF}])`, S1 = `(?![${HARF}])`, EK = [
  ["taki", `${S0}saat (kordon|kayış)(u|ı)?${S1}`],
  ["malzeme", `${S0}(tekmeli[kğ]i?|termos|pilates|egzersiz (alet|lasti)|loop band|direnç lasti)`],
  ["corap", `${S0}tozlu[kğ]u?${S1}`],
  ["aksesuar", `${S0}(toka(sı|lar|ları)?( seti?)?|yaka çiçeği)$`],
  ["spor", `${S0}formas[ıi]${S1}`],
  ["tisort", `${S0}polo$`]
].map(([k, r]) => [k, new RegExp(r)]);
function ekTur(n, pt) {
  const ad = kucuk(n).replace(/\s*\([^)]*\)\s*$/, "").trim(), yol = kucuk(pt.join(" > "));
  for (const [k, re] of EK) if (re.test(ad)) return k === "tisort" && /(?<![a-zçğıöşü])örgü/.test(ad) ? "triko" : k;
  if (/saç aksesuarları$/.test(yol)) return "aksesuar";
  if (/iç giyim/.test(yol) && !/uyku/.test(yol) && new RegExp(`${S0}(üst|alt)(ü|ı)?$`).test(ad) && !/ (&|ve|-) | takım/.test(ad)) return "icgiyim";   // "Modal Termal Üst"
  if (/^top$/.test(ad) && /giyim/.test(yol)) return "bluz";      // Jeanslab "TOP" [KADIN > GİYİM > TOP]; "Futbol Topu" değil
  return null;
}
const GIYIM = /^(pantolon|gomlek|elbise|tisort|bluz|sweat|triko|spor|ceket|takim)$/;
function kategori(catOf, cfg, n, pt) {
  const son = pt[pt.length - 1] || "", yol = kucuk(pt.join(" > "));
  /* Mağazanın ana bölümü "Saat" ise ürün saattir; adındaki sözcük ("Kol Saati ve Cüzdan Seti", "Classic Oxford")
     türünü değiştirmez. */
  if (/(^|\s)saat(ler)?$/.test(kucuk(pt[0]).trim())) return "taki";
  /* Ana bölüm "Kozmetik" ise ürün kozmetiktir (M&S "Body Butter" adındaki "body" yüzünden bluz sayılıyordu); çantası ve tokası kendi türünde kalır. */
  if (/^kozmetik(?![a-zçğıöşü])/.test(kucuk(pt[0]).trim())) { const a = catOf(n); return a === "canta" || a === "aksesuar" ? a : "kozmetik"; }
  const p = (cfg.tipOnce && catOf(son)) || catOf(n) || catOf(n + " " + son) || catOf(pt.join(" ")) || ekTur(n, pt);
  /* Yalnız belli türleri satan mağaza (stores.json "turler": saatçiler, Hotiç): ad başka türe götürüyorsa ad yanıltmıştır, türü
     bilinmeyen ürün listeye alınmaz (Konyalı Saat "Classic Oxford Silver" bir saat kayışıdır, ayakkabı değil). */
  if (p && cfg.turler && !cfg.turler.includes(p)) return null;
  if (!p) return null;
  /* Yolun son adımı tek türü açıkça söylüyorsa iki yerde ad değil yol geçerlidir: çanta ya da atkı diye duran ürün giysi değildir
     ("PUFFER REPORTER" [Çanta], "Atkı Uzun Suni Kürk" [Atkı]); takımda sonda yazan parça ürünün kendisi değildir ("Elbise ve Külotlu Çorap Seti" [Elbise]). */
  const yp = catOf(son);
  if (yp && yp !== p && ((/^(çanta|cüzdan|atkı|şal)$/.test(kucuk(son).trim()) && (GIYIM.test(p) || p === "mont")) || (/ ve |&| - |-[a-zçğıöşü]+ se?t/.test(kucuk(n)) && /(?<![a-zçğıöşü])(set|seti|takım|takımı)(?![a-zçğıöşü])/.test(kucuk(n)) && (GIYIM.test(yp) || yp === "pijama") && /^(corap|aksesuar)$/.test(p)))) return yp;
  // Mağaza uyku giyimi diyorsa adında "Tişört Pantolon Takım" yazan ürün pijamadır (Dagi, M&S, GAP)
  if (GIYIM.test(p) && /(uyku giyim|uyku koleksiyon|(?<!iç giyim ve )pijama)/.test(yol)) return "pijama";
  // Adında "pijama" yazan parça pijamadır: "Pijama Şort" pantolon, "Pijama Atlet Üstü" iç giyim değildir
  if ((GIYIM.test(p) || p === "icgiyim") && /(^|[^a-zçğıöşü])pijama/.test(kucuk(n).replace(/ı/g, "i"))) return "pijama";
  // "Gel-Venture 11 Koşu Antrenman": adda antrenman yazar, mağazanın yolu ayakkabıdır
  if (p === "spor" && !/(eşofman|tayt|forma)/.test(kucuk(n)) && /(^|> )[^>]*ayakkabı/.test(yol)) return "ayakkabi";
  // Plaj giyimindeki kimono mayonun üstüne giyilir (Dagi); diğer mağazalarda ceket gibi giyilen parçadır
  if (p === "ceket" && /kimono/.test(kucuk(n)) && /plaj giyim/.test(yol)) return "icgiyim";
  // "Tül Babet": çorap yolundaysa babet çoraptır
  if (p === "ayakkabi" && catOf(son) === "corap") return "corap";
  return p;
}
/* Haftalık denetim (tools/denetim.js --hafta): verilen kategori, mağazanın kendi yolunun son adımıyla başka bir gruba mı düşüyor (ayakkabı yolunda
   gömlek)? "Çanta ve Aksesuar" gibi karışık bölümler ve kampanya adları bir şey söylemez, sayılmaz. */
const GRUP = { ayakkabi: "ayakkabi", bot: "ayakkabi", canta: "canta", taki: "taki", aksesuar: "aksesuar", kozmetik: "kozmetik", corap: "corap", malzeme: "malzeme" };
function celiski(catOf, p, pt) {
  const son = kucuk(pt[pt.length - 1] || ""), q = /&| ve |,|\/|kampanya|antrenman|^oxford$/.test(son) ? null : catOf(pt[pt.length - 1]);
  return !!(p && q) && (GRUP[p] || "giyim") !== (GRUP[q] || "giyim");
}
/* Süzgeç belirtecinin bedeni: assets/app.js szYaz ile birebir aynı kural (özel alarm konuları iki tarafta aynı yazılmalı). */
const bedenYaz = (v, gr) => {
  const s = String(v == null ? "" : v).trim().replace(/\s+/g, " "); if (gr === "e") return s;
  const u = s.toUpperCase().replace(/ BEDEN$/, "").replace(/^(X{0,4}[SL]|M|\d{1,2}) ?REG$/, "$1"); let m;
  const harf = t => ({ "2XS": "XXS", "2XL": "XXL", XXXL: "3XL", XXXXL: "4XL" })[t] || (/^(XXS|XS|S|M|L|XL|XXL|[3-6]XL)$/.test(t) ? t : "");
  if (harf(u)) return harf(u);
  if ((m = u.match(/^([A-Z0-9]+) ?[-/] ?([A-Z0-9]+)$/)) && harf(m[1]) && harf(m[2])) return harf(m[1]) + "/" + harf(m[2]);
  if ((m = u.match(/^(\d{1,2})[.,]([05])0?$/))) return m[1] + (m[2] === "5" ? ",5" : "");
  if ((m = u.match(/^(\d{1,2})(?: ?[-/] ?(\d{1,2}))? ?(YAŞ|YAS|YRS?|Y|AYLIK|AY|M)$/))) return +m[1] + (m[2] ? "-" + +m[2] : "") + (/^[YA]Y|^M/.test(m[3]) ? " Ay" : " Yaş");
  if (gr === "c" && (m = u.match(/^(\d{1,2}) ?[-/] ?(\d{1,2})$/))) {
    const a = +m[1], b = +m[2];
    if (b <= 16 && b - a >= 1 && b - a <= 2) return a + "-" + b + " Yaş";
    if ((a === 12 && b === 18) || (a === 18 && b === 24) || (a === 24 && b === 36)) return a + "-" + b + " Ay";
  }
  if ((m = u.match(/^(\d{2}) ?[-/X] ?(\d{2})$/)) || (gr === "g" && (m = u.match(/^(2[3-9]|3\d|4[0-4])(2[6-9]|3[0-8])$/)))) return m[1] + "-" + m[2];
  return s === s.toUpperCase() || harf(u) ? u : s.replace(/ beden$/i, "");
};
module.exports = { bedenYaz, kategori, celiski, cinsiyetYaz, genderOf, cocukBeden, hepsiCocuk, DEF_G, kucuk };
