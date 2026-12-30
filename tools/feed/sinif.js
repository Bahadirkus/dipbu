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

/* Çocuk ürünü kız için mi, erkek için mi: "k", "e", ikisi de ("ke") ya da bilinmiyor (""). Ürünün adı, mağaza adresi, kategori yolu ve
   feed'in cinsiyet alanı ayrı ayrı okunur; hiçbiri ötekiyle çelişmiyorsa yazılır, çelişirse bilinmez kalır (yanlış yere konmaz). Adı
   "unisex" diyen ürün ikisi içindir. Feed alanı "unisex" ise yalnız bölüme inanılmaz: Sporthink bütün çocuk ürünlerine unisex yazıyor
   ve pembe kramponu "Erkek Çocuk" bölümünde tutuyor; adında kız ya da erkek yazan ürün yine bilinir. */
const cocukCins = ({ n, pt, gen, u }) => {
  const oku = t => (new RegExp(`(?<![${HARF}])k[ıi]z(?:lar)?(?![${HARF}])`).test(t) ? "k" : "") + (new RegExp(`(?<![${HARF}])erkek(?:ler)?(?![${HARF}])`).test(t) ? "e" : "");
  const adT = kucuk(n), ad = oku(adT), adres = oku(kucuk(u).replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0]), yol = oku(kucuk((pt || []).join(" ")));
  if (/unisex/.test(adT)) return ad ? "" : "ke";
  if (ad === "ke") return ad;
  const f = kucuk(gen).trim(), feed = { female: "k", "kadın": "k", kadin: "k", kiz_cocuk: "k", male: "e", erkek: "e", erkek_cocuk: "e" }[f] || "";
  if (f === "unisex" && !ad && !adres) return "";
  const oy = new Set([ad, adres, yol, feed].filter(Boolean));
  return oy.size === 1 && !oy.has("ke") ? [...oy][0] : "";
};

/* Tek tür müşterisi olan mağazalar (veride cinsiyet yazmadığında) */
const DEF_G = { flormar: ["kadin"], kip: ["erkek"], penti: ["kadin"], suwen: ["kadin"], damattween: ["erkek"], dsdamat: ["erkek"], tudors: ["erkek"], altinyildiz: ["erkek"], hatemoglu: ["erkek"] };
const KADIN_IC = new RegExp(`(?<![${HARF}])(sütyen|sutyen|bralet|büstiyer|bustiyer|jartiyer|tanga(?![${HARF}]))`);
function genderOf(gr, name, store) {
  const t = kucuk(gr) + " ", n = kucuk(name), men = new RegExp(`(erkek|${MEN}|(?<![${HARF}])bay(?![${HARF}]))`);
  const kid = new RegExp(`(çocuk|cocuk|bebek|kız(?![${HARF}])|kiz(?![${HARF}])|genç(?![${HARF}])|junior(?! varsity)|kids|infant|toddler|boys|girls)`);
  if (kid.test(t)) return ["cocuk"];
  // Sütyen, bralet, büstiyer, jartiyer, tanga kadın ürünüdür: mağaza cinsiyet yazmamışsa ya da "erkek" yazdıysa da erkek listesine girmez (M&S, 30 Aralık 2026)
  if (KADIN_IC.test(n) && !kid.test(n) && !/erkek/.test(n)) return ["kadin"];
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
   yolunun açıkça söylediği tür yazılır (23 Aralık 2026: 1.817 tanınmayan ürünün incelemesi; 24 Aralık: kalan 1.030). */
const S0 = `(?<![${HARF}])`, S1 = `(?![${HARF}])`, EK = [
  ["taki", `${S0}saat (kordon|kayış)(u|ı)?${S1}`],
  ["malzeme", `${S0}(tekmeli[kğ]i?|termos|pilates|egzersiz (alet|lasti)|loop band|direnç lasti)`],
  ["corap", `${S0}tozlu[kğ]u?${S1}`],
  ["aksesuar", `${S0}(toka(sı|lar|ları)?( seti?)?|yaka çiçeği)$`],
  ["spor", `${S0}formas[ıi]${S1}`],
  ["tisort", `${S0}polo$`],
  // Oda kokusu ve mum, Dipbu Home'daki aynı ürünlerle aynı yerde: Dekorasyon
  ["evdekor", `${S0}(oda|ortam) (kokusu|parfümü|((&|ve) kumaş )?spreyi)|${S0}(mum|candle|dif+üzörü?|diffuser)${S1}|uçucu (aroma )?yağ|apothecary yağı|koku yağı`],
  ["taki", `${S0}(piercing|halhal|broş)${S1}`],
  ["malzeme", `${S0}((kulak|burun) tıkacı|kollu(k|ğu)|dizliği|kneepad|yoga blo[kğ]u?|(foam )?roller${S1}(?! kalem)|masaj (topu|bar[ıi])|barfiksi?|el yayı|ankle (cuff|strap)|squad band|bileği koruyucu(su)?|karabina|çadır[ıi]?${S1}|kamp yemek seti|(yoga|boyun|bench|spor) havlusu|(pool|yoga) towel|top [a-z]{2}\\d{4}|ball${S1})`],
  ["canta", `${S0}(kalem kutusu|kalemli[kğ]i?)${S1}`],
  ["aksesuar", `${S0}(hasır taç|(boyun|seyahat) yastığı)${S1}`],
  ["kozmetik", `${S0}(ruj|oje|dudak (balmı|parlatıcısı|bakım yağı)|kolonya)${S1}`],
  ["icgiyim", `${S0}(braz[iı]ll?[iı]an|j[uü]pon|babydoll|boyshort|g-string|bra|göğüs ucu kapatıcı(sı)?|dekolte bandı|iç giyim$)${S1}`],
  ["pantolon", `${S0}pant$`], ["spor", `${S0}eşof$`], ["tisort", `${S0}t-?shrt$`],
  ["ayakkabi", `${S0}(ayakk*abı|t-bar .*patiği)${S1}`],
  ["corap", `${S0}pati[kğ]i?$`],
  ["elbise", `${S0}salopeti?$`], ["bluz", `${S0}denim üst${S1}`]
].map(([k, r]) => [k, new RegExp(r)]);
/* Bilerek alınmayanlar (Bahadır, 24 Aralık 2026: "çakmağa gerek yok"): giyim, bakım ya da evle ilgisi olmayan ürün ve evcil hayvan ürünü.
   Tanınmayan sayılmaz, haftalık bildirime girmez. */
const DISARIDA = new RegExp(`${S0}(çakma[kğ]ı?|puro|çakı|tasma(sı)?|gezdirme kayışı|(tükenmez|roller|dolma|kurşun) kalem|sticker|çıkartma seti|kırtasiye|boyama seti|not kağıdı|patch)${S1}|(^|> )(pati koleksiyonu|kalem|kırtasiye|çakmaklar|çakı\\/bıçak|puro (aksesuarları|kesiciler))( >|$)`);
const disarida = (n, pt) => DISARIDA.test(kucuk(n)) || DISARIDA.test(kucuk((pt || []).join(" > ")));
const TAKIM_YOL = /^(takım|takımlar|bebek takımları|takım-set|alt üst takım|set)$/, TAKIM_AD = new RegExp(`${S0}(takım|takımı|set|seti)$`);
function ekTur(n, pt) {
  const ad = kucuk(n).replace(/\s*\([^)]*\)\s*$/, "").trim(), yol = kucuk(pt.join(" > ")), son = kucuk(pt[pt.length - 1] || "").trim();
  if (disarida(n, pt)) return null;
  for (const [k, re] of EK) if (re.test(ad)) return k === "tisort" && /(?<![a-zçğıöşü])örgü/.test(ad) ? "triko" : k;
  if (/saç aksesuarları$/.test(yol)) return "aksesuar";
  if (/iç giyim/.test(yol) && !/uyku/.test(yol) && new RegExp(`${S0}(üst|alt)(ü|ı)?$`).test(ad) && !/ (&|ve|-) | takım/.test(ad)) return "icgiyim";   // "Modal Termal Üst"
  if (/^top$/.test(ad) && /giyim/.test(yol)) return "bluz";      // Jeanslab "TOP" [KADIN > GİYİM > TOP]; "Futbol Topu" değil
  if (/(yüzme giyim|sw[iı]m|plaj giyim)/.test(yol)) return "icgiyim";   // mayo ve bikini parçası: "Toparlayıcı Üst", "4 Parçalı Set", "BRA"
  if (/camisole/.test(ad.replace(/ı/g, "i"))) return /uyku/.test(yol) ? "pijama" : "icgiyim";
  if (/(^|> )kozmetik$/.test(yol)) return "kozmetik";
  if (/(^|> )(spor malzemeleri|ekipman|kamp ekipmanları)$|(^|> )(fitness|spor) ekipmanları( >|$)/.test(yol)) return "malzeme";   // Stanley termos bardak, koruyucu, kamp seti
  if (new RegExp(`${S0}(havlu(su)?|peştamal)${S1}`).test(ad)) return "evbanyo";
  if (/önlü[kğ]/.test(ad) && /bebek/.test(yol)) return "aksesuar";   // mama önlüğü
  /* Alt üst takım: iki parçası birlikte satılan giysi (bebek, çocuk, "TAKIM"). Takım elbise ayrı kategoridir. "3'lü Üst Seti" aynı parçadan üç tanedir. */
  if (!/(üst|önlük|örtü) set[iı]?$/.test(ad) && !/örtü/.test(ad) && (TAKIM_YOL.test(son) || (TAKIM_AD.test(ad) && (!yol || /(giyim|çocuk|bebek|kadın|erkek)/.test(yol)) && !/(aksesuar|ekipman|ev ve)/.test(yol)))) return "altust";
  if (new RegExp(`${S0}(üst(ü)?( seti)?|top)$`).test(ad) && !/(ev ve|aksesuar|ekipman)/.test(yol)) {
    const t = ad + " " + yol;
    if (/termal/.test(ad)) return "icgiyim";
    if (/(spor üst|koşu|fermuarlı|football|futbol|activewear|good ?move|spor giyim|tank )/.test(t)) return "spor";
    if (/t-shirt/.test(yol)) return "tisort";
    return /(?<![a-zçğıöşü])erkek(?! çocuk)/.test(t) ? (/top$/.test(ad) ? "tisort" : "spor") : "bluz";
  }
  return null;
}
const GIYIM = /^(pantolon|gomlek|elbise|tisort|bluz|sweat|triko|spor|ceket|takim)$/;
/* Ürünün ne olduğunu tek başına söyleyen bölümler: "Kaleci Eldiveni", "Yüzme Gözlüğü", "Şapka". Sporthink bir kaleci eldiveninin adına "Mont"
   yazmış (Copa Gl Club, 24 Aralık 2026), Koton "Pilot Şapka … Polar Astarlı … Kapaklı" sweatshirt sayılıyordu.
   Adın SON sözcüğü giysi değilse bölüm geçerlidir. Son sözcük giysiyse ad ile bölüm çelişir: yalnız kaleci eldiveninde, bedenlerin hepsi
   eldiven numarasıysa (7, 7,5 … 12) bölüme inanılır; yoksa ad geçerli kalır. */
const KESIN = [["malzeme", /^(kaleci eldiveni|yüzme gözlüğü|yüzücü gözlüğü|bone|yüzücü bonesi)$/], ["aksesuar", /^(şapka|bere|eldiven|kemer|pantolon askısı)$/]];
const giysi = k => GIYIM.test(k) || /^(mont|icgiyim|pijama)$/.test(k);
const sonSoz = n => String(n).trim().replace(/\s+(?=[^\s]*\d)[A-Z0-9-]+$/, "").split(/\s+/).pop();
const eldivenNo = bd => !!(bd && bd.length) && bd.every(b => { const m = String(b).trim().match(/^(\d{1,2})([.,]5)?$/); return m && +m[1] >= 3 && +m[1] <= 12; });
function kesinYol(catOf, n, son, p, bd) {
  const y = kucuk(son).trim(), k = (KESIN.find(([, re]) => re.test(y)) || [])[0];
  if (!k || k === p || !(giysi(p) || (k === "malzeme" && p === "aksesuar"))) return null;
  return !giysi(catOf(sonSoz(n))) || (y === "kaleci eldiveni" && eldivenNo(bd)) ? k : null;
}
/* Mağazanın adına yanlış yazdığı tür, kendi bölümünün adıyla değişir: "Copa Gl Club Beyaz Mont KA7804" → "… Beyaz Kaleci Eldiveni KA7804".
   Yoksa ürün "mont" aramasında çıkmaya devam ederdi. */
function adDuzelt(catOf, n, pt, p, bd) {
  const son = String(pt[pt.length - 1] || "").trim(), s = sonSoz(n), i = n.lastIndexOf(s);
  return p === "malzeme" && /^kaleci eldiveni$/.test(kucuk(son)) && giysi(catOf(s)) && eldivenNo(bd) ? n.slice(0, i) + son + n.slice(i + s.length) : n;
}
const ZAYIF = new RegExp(`(?<![${HARF}])(knit|denim)(?![${HARF}])`, "gi");
const DIS_TULUM = /^(?=.*(?<![a-zçğıöşü])(tulum|salopet|bunting))(?!.*(uyku|pijama|mayo|elbise)).*(?<![a-zçğıöşü])(kar(?! tane)|kayak|ski|snow\w*|yağmur|yağmurluk|(su|rüzgar) geçirmez|şişme|puffer|softshell|kışlık|kaz tüyü|shell)(?![a-zçğıöşü])/;
const KOT_UST = new RegExp(`${S0}(jean|denim|kot) (top|üstü?)$`);
function kategori(catOf, cfg, n, pt, bd) {
  const son = pt[pt.length - 1] || "", yol = kucuk(pt.join(" > "));
  /* Mağazanın ana bölümü "Saat" ise ürün saattir; adındaki sözcük ("Kol Saati ve Cüzdan Seti", "Classic Oxford")
     türünü değiştirmez. */
  if (/(^|\s)saat(ler)?$/.test(kucuk(pt[0]).trim())) return "taki";
  if (/^saç aksesuarı$/.test(kucuk(son).trim())) return "aksesuar";   // Stradivarius "Saten Kürk Bandı Seti", "Triko Taç" (30 Aralık 2026)
  if (/(crop|askılı|kesim|fular) top( seti)?$/.test(kucuk(n).trim()) && /giyim/.test(yol)) return "bluz";   // "Dar Kesim Top Seti" spor malzemesi, "Fular Top" atkı değil
  /* Saat kayışı bölümündeki ürün kayıştır: adı çoğu zaman yalnız model kodudur ("Classic Oxford Silver DW00200051") */
  if (/^(saat )?(kayışlar|kordonlar)$/.test(kucuk(son).trim())) return "taki";
  /* Ana bölüm "Kozmetik" ise ürün kozmetiktir (M&S "Body Butter" adındaki "body" yüzünden bluz sayılıyordu); çantası ve tokası kendi türünde kalır. */
  if (/^kozmetik(?![a-zçğıöşü])/.test(kucuk(pt[0]).trim())) { const a = catOf(n); return a === "canta" || a === "aksesuar" ? a : "kozmetik"; }
  /* "Knit", "Denim", "Polo" çoğu zaman kumaşı ya da yakayı söyler, ürünü değil: Slazenger "Knit Band" (direnç bandı) triko, GAP "Denim Salopet"
     pantolon, Jeanslab "Erkek Polo" (gömlek bölümünde) gömlek sayılıyordu. Adda başka tür sözcüğü varsa ürün odur; yoksa bölümün adına bakılır. */
  let ad = catOf(n); const sade = String(n).replace(ZAYIF, " "), a2 = sade !== n ? catOf(sade) : ad;
  if (ad && a2 !== ad) ad = a2 || ekTur(n, pt) || catOf(son) || ad;
  if (!ad && !cfg.tipOnce && new RegExp(`${S0}polo$`).test(kucuk(n).trim())) ad = ekTur(n, pt);
  const p = (cfg.tipOnce && catOf(son)) || ad || catOf(n + " " + son) || catOf(pt.join(" ")) || ekTur(n, pt);
  /* Yalnız belli türleri satan mağaza (stores.json "turler": saatçiler, Hotiç): ad başka türe götürüyorsa ad yanıltmıştır, türü
     bilinmeyen ürün listeye alınmaz (Konyalı Saat "Classic Oxford Silver" bir saat kayışıdır, ayakkabı değil). */
  if (p && cfg.turler && !cfg.turler.includes(p)) return null;
  if (!p) return null;
  /* Yolun son adımı tek türü açıkça söylüyorsa iki yerde ad değil yol geçerlidir: çanta ya da atkı diye duran ürün giysi değildir
     ("PUFFER REPORTER" [Çanta], "Atkı Uzun Suni Kürk" [Atkı]); takımda sonda yazan parça ürünün kendisi değildir ("Elbise ve Külotlu Çorap Seti" [Elbise]). */
  /* Kar, kayak, yağmur ve şişme tulum dış giyimdir, elbise değil: "Erkek Kayak Tulumu" kırmızı elbise isteyene gösterilmişti (30 Aralık 2026) */
  if ((p === "elbise" || p === "spor") && DIS_TULUM.test(kucuk(n))) return "mont";
  const ky = kesinYol(catOf, n, son, p, bd); if (ky) return ky;
  /* Spor mağazasındaki bileklik havlu bilekliktir, takı değil (adidas "Beyaz Bileklik HT3911" saatlerin arasında duruyordu, 27 Aralık 2026);
     ayak bilekliği koruyucudur. Takı satan mağazanın bilekliği takı kalır. */
  if (p === "taki" && /bilekli[kğ]i?/.test(kucuk(n)) && (cfg.spor || /(?<![a-zçğıöşü])(antrenman|basketbol|tenis|tennis|futbol|koşu|spor) bilekli[kğ]/.test(kucuk(n)))) return /(ayak bilekli[kğ]|ankle)/.test(kucuk(n)) ? "malzeme" : "aksesuar";
  if (p === "aksesuar" && /jartiyer/.test(kucuk(n))) return "icgiyim";   // "Jartiyer Kemeri" [Külot]
  // Kot kumaştan erkek üstü ("ERKEK JEAN TOP") bluz ya da tişört değil, kot gömlek gibi giyilen dokuma üsttür
  if (/^(bluz|tisort)$/.test(p) && KOT_UST.test(kucuk(n).trim()) && /(?<![a-zçğıöşü])erkek(?! çocuk)/.test(kucuk(n) + " " + yol)) return "gomlek";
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
module.exports = { bedenYaz, kategori, adDuzelt, disarida, celiski, cinsiyetYaz, cocukCins, genderOf, cocukBeden, hepsiCocuk, DEF_G, kucuk };
