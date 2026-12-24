/* Beden kuralı (20 Aralık 2026): bedenli kategorilerde yalnızca DOĞRULANMIŞ GERÇEK bedeni olan ürün gösterilir.
   - Gerçek beden: feed'in kendi beden alanı (her güncellemede yenilenir) ya da feed'de beden yoksa ürün sayfasının
     yapılandırılmış verisinden okunan, STOKTAKİ bedenler (tools/feed/beden-oku.js, günde bir kez, "beden-sayfa" dalı).
   - Yer tutucu değerler beden sayılmaz: STD, STANDART, ONESIZE, Tek Beden, OS, TU…
     "0" ve "00" yer tutucu DEĞİLDİR: GAP'in gerçek ABD bedenleri (20 Aralık 2026 ölçümü: 19 ürünün 19'unda mağaza
     sayfası 00, 0, 2, 4… bedenlerini ayrı ayrı ve stoğuyla veriyor).
   - Bedensiz ürün türü (çanta, takı, saat, atkı, şapka, bere, saç bandı, havlu, ayakkabı çekeceği, spor malzemesi…)
     bedenli bir kategoriye düşmüş olsa bile adından tanınır ve kuralın dışında kalır.
   - Sayfa okuması SINIR_DK dakikadan eskiyse kullanılmaz (ürün bedensiz sayılır). Kullanıcıya söz 48 saat; yayın
     yalnızca feed güncellemesinde kurulur ve iki güncelleme arası en çok 10 saattir, bu yüzden yayın anında sınır
     48 − 10 = 38 saattir: sitede görünen bir bedenin okunması hiçbir an 48 saatten eski olmaz.
   Gizleme anahtarı GIZLE: kapalıyken (yalnızca ölçüm) bedeni olmayan ürünler eskisi gibi listelenir ve sayıları
   raporlanır; açıkken listeye, kataloga, aramaya, Dipbu AI'ya ve günün kombinine hiç girmez (veri yayından önce kurulur). */
"use strict";
const BEDENLI = new Set("mont triko sweat tisort gomlek bluz pantolon elbise ceket takim tesettur ayakkabi bot icgiyim pijama spor altust".split(" "));
const YER_TUTUCU = /^(STD|STND|ST|STANDART|STANDARD|TEK ?EBAT|TEK ?BEDEN|TEK|OSFA|OSFM|OSFW|ONE ?SIZE|1 ?SIZE|OS|TU|U|NS|N\/A|NA|-)$/i;
const yerTutucu = v => YER_TUTUCU.test(String(v == null ? "" : v).trim()) || !String(v == null ? "" : v).trim();
/* Mağazanın kendi doğruladığı tek beden (21 Aralık kararı: gizlenmez, "Tek beden" gösterilir): feed'in kendi yazdığı
   ONESIZE / Tek Beden / OS (GAP ONESIZE) ya da ürün sayfasında
   stokta tek seçenek olarak yazan yer tutucu. "STD" ve "STANDART" feed'de tek başına doğrulama sayılmaz: beden alanı boş
   gelen feed'lerde run.js kendisi "STD" yazar. */
const TEK_BEDEN = /^(TEK ?EBAT|TEK ?BEDEN|OSFA|OSFM|OSFW|ONE ?SIZE|1 ?SIZE|OS|TU)$/i;
const tekBeden = v => TEK_BEDEN.test(String(v == null ? "" : v).trim());
const SINIR_DK = 38 * 60;
const { kisa } = require("./kisa-ad.js"), AYAR = require("./beden-ayar.json");   // { gizle: false | true | ["hotic", ...] (yalnızca bu mağazalarda) }

/* Bedensiz ürün türü: adda bu sözcüklerden biri ürünün kendisi olarak geçiyorsa (bir giysinin süsü değilse).
   "Şal yaka", "atkı detaylı", "kemerli", "eldivenli" gibi niteleyiciler sayılmaz (sözcük sınırı + izleyen niteleyici).
   Adda bedensiz sözcükten SONRA bir giysi adı geliyorsa ("Atkı Desenli Kazak") ürün giysidir. */
const H = "a-zçğıöşü0-9";
const SON = "(?![" + H + "])(?!\\s+(?:detaylı|detayli|görünümlü|yaka|kumaş|dokulu|astarlı|cepli|kemerli)(?![" + H + "]))";
const T = s => "(?<![" + H + "])(?:" + s + ")" + SON;
const BEDENSIZ = new RegExp([
  "çanta(?:sı)?", "sırt çantası", "valiz", "cüzdan", "kartlık", "kolye", "küpe", "yüzük", "bilezik", "bileklik", "saat(?:i)?", "broş",
  "atkı(?:sı)?", "şal(?:ı)?", "pareo", "fular", "eşarp", "bandana", "boyunluk", "şapka(?:sı)?", "kasket", "bere(?:si)?", "cap", "beanie",
  "saç band(?:ı)?", "kafa band(?:ı)?", "kafa koruma band(?:ı)?", "ter band(?:ı)?", "headband", "eldiven(?:i)?", "kemer(?:i)?", "pantolon askısı",
  "havlu(?:su)?", "towel", "ayakkabı çekeceği", "çekeceği", "kaşık", "bağcık", "tabanlık", "sprey", "spray", "buğu giderici", "boya(?:sı)?",
  "bilek ağırlığı", "ağırlık", "weights?", "zincir(?:i)?", "anahtarlık", "gözlük", "şemsiye", "maske(?:si)?", "matara", "shaker", "suluk",
  "yoga mat(?:ı)?", "mat", "(?:futbol|pilates|antrenman|fitness|yoga) aksesuar(?:ı|ları)", "topu", "(?:futbol|basketbol|voleybol|tenis|hentbol|maç|sağlık|pilates|denge) top", "raket", "strap", "dirsek(?:lik)?", "dizlik", "parfüm", "deodorant", "göğüs ucu kapatıcı(?:sı)?", "dekolte bandı", "önlük", "önlüğü"
].map(T).join("|"), "g");
const GIYSI = new RegExp([
  "mont(?:u)?", "kaban", "parka", "ceket(?:i)?", "yelek", "kazak", "hırka", "triko", "sweatshirt", "hoodie", "tişört", "t-shirt", "tshirt", "polo", "gömlek",
  "bluz", "elbise", "etek", "pantolon(?:u)?(?!\\s+(?:askısı|zinciri))", "jean", "şort", "tayt", "eşofman", "pijama", "sütyen", "külot", "boxer", "atlet", "mayo", "bikini",
  "ayakkabı(?:sı)?(?!\\s+(?:çekeceği|bakım|boyası|spreyi))", "sneaker", "bot(?:u)?", "çizme", "terlik", "sandalet", "babet", "loafer", "takım"
].map(T).join("|"), "g");
function bedensizTur(ad) {
  const n = String(ad || "").toLocaleLowerCase("tr-TR").replace(/[\u2010-\u2015]/g, "-");
  let b = -1, g = -1, m;
  BEDENSIZ.lastIndex = 0; while ((m = BEDENSIZ.exec(n))) b = m.index;
  if (b < 0) return false;
  GIYSI.lastIndex = 0; while ((m = GIYSI.exec(n))) g = m.index;
  return g < b;
}

/* Bir mağazanın feed satırlarına kuralı uygular. rows: run.js'in satırları ({ u, n, p, sz, sza, now, old, rk, gt }).
   durum: beden-sayfa dalındaki okuma kaydı { u: { adres: [dakika, [stoktaki], [bütün]] } }. simdiDk: şimdi (dakika).
   Satırlara yazılan: sz/sza (sayfadan dolduysa), bt (bedenin okunduğu an, dakika), gizli (gizlenme nedeni).
   Döner: { sayac, aday } — aday: sayfası okunacak ürünler (yalnızca sayfa okuması olan mağazada). */
function uygula(cfg, rows, durum, simdiDk) {
  const U = (durum && durum.u) || {}, sayac = { bedenli: 0, feedBeden: 0, tekBeden: 0, bedensizTur: 0, aday: 0, dolu: 0, sayfaTek: 0, gizli: 0, neden: {}, kat: {} }, aday = [];
  for (const r of rows) {
    if (cfg.sayfaFiyat && cfg.sayfa && !String(r.u).includes("#")) aday.push([r.u, r.old > r.now ? 1 : 0, r.gt || ""]);   // fiyatı da okunur: her tür
    // Adı yalnız türü olan bedensiz ürün (Jeanslab "KEMER"): sayfası yalnız rengi için okunur
    if (cfg.kisaAd && cfg.sayfa && !cfg.sayfaFiyat && kisa(r.n) && !String(r.u).includes("#") && (!BEDENLI.has(r.p) || bedensizTur(r.n))) aday.push([r.u, r.old > r.now ? 1 : 0, r.gt || ""]);
    if (!BEDENLI.has(r.p)) continue;
    sayac.bedenli++;
    const K = sayac.kat[r.p] = sayac.kat[r.p] || { toplam: 0, dolu: 0, gizli: 0 }; K.toplam++;
    if ((r.sz || []).some(v => !yerTutucu(v))) { sayac.feedBeden++; continue; }
    /* Mağaza ayarı "tekBedenDogrulanmaz" (stores.json; 21 Aralık: JeansLab, mont/elbise/pantolon/ceket sayfasında yalnızca
       "TekEbat"): mağaza "TekEbat" yazdığı için ürün gizlenmez, ama tek beden bilgisi doğrulama da sayılmaz (beden yer tutucu
       "STD" kalır → uygulama "Bedeni mağazada seçersin" yazar, beden süzgecinde, bedenli aramada ve beden seçilmiş Dipbu AI
       kombininde çıkmaz). Sayfası henüz okunmamış, bedeni bilinmeyen ürünü gizlenir. */
    const tekGuven = !cfg.tekBedenDogrulanmaz;
    const feedTek = (r.sz || []).some(tekBeden);   // mağazanın feed'de yazdığı tek beden
    if (feedTek && tekGuven) { sayac.tekBeden++; continue; }
    if (feedTek) { r.sz = r.sza = ["STD"]; sayac.tekDogrulanmaz = (sayac.tekDogrulanmaz || 0) + 1; continue; }
    if (bedensizTur(r.n)) { sayac.bedensizTur++; continue; }
    sayac.aday++;
    const okunur = !!cfg.sayfa && !String(r.u).includes("#");   // "#renk-" adresi mağazanın başka rengin sayfası: okunamaz
    if (okunur && !cfg.sayfaFiyat) aday.push([r.u, r.old > r.now ? 1 : 0, r.gt || ""]);
    const e = okunur ? U[r.u] : null;
    let neden;
    if (e && simdiDk - e[0] <= SINIR_DK) {
      const stok = (e[1] || []).filter(v => !yerTutucu(v)), tum = (e[2] || []).filter(v => !yerTutucu(v));
      if (stok.length) { r.sz = stok; r.sza = tum.length ? tum : stok; r.bt = e[0]; sayac.dolu++; K.dolu++; continue; }
      // Sayfada stokta yalnızca tek seçenek ve o da yer tutucu (Tek Beden, STD, ONE SIZE): mağaza tek beden doğruluyor
      if ((e[1] || []).length && !tum.length) {
        if (tekGuven) { r.sz = r.sza = ["Tek Beden"]; r.bt = e[0]; sayac.sayfaTek++; K.dolu++; continue; }
        r.sz = r.sza = ["STD"]; sayac.tekDogrulanmaz = (sayac.tekDogrulanmaz || 0) + 1; continue;   // gizlenmez
      }
      neden = "sayfada-stok-yok";
    } else neden = !cfg.sayfa ? (cfg.sayfaYok ? "sayfa-okunamiyor" : "feed-yer-tutucu") : !okunur ? "renk-adresi" : e ? "okuma-eski" : "henuz-okunmadi";
    r.gizli = neden; sayac.gizli++; K.gizli++; sayac.neden[neden] = (sayac.neden[neden] || 0) + 1;
  }
  return { sayac, aday };
}
/* Sayfadan okunan fiyat (stores.json "sayfaFiyat"; 22 Aralık 2026: Columbia'nın feed dosyası 16 Aralık'tan beri üretilmiyor). Yalnızca feed dosyası
   36 saatten eskiyse çalışır; dosya yeniden gelince feed fiyatına dönülür. Okunan fiyat satıra ve fiyat geçmişine yazılır; 38 saattir okunamayan,
   satıştan kalkan ya da stoğu biten ürün listeden çıkar (eski fiyatla gösterilmez, geçmişe de yazılmaz). Mağazanın fiyatı hiç okunmadıysa
   (ilk okumadan önce) dokunulmaz. rows ve prices yerinde değişir. Döner: { okunan, cikan } ya da null (gerek yok). */
const FEED_ESKI_DK = 36 * 60;
function sayfaFiyat(cfg, rows, prices, durum, lm, simdiDk) {
  const t = Date.parse(lm || ""); if (!cfg.sayfaFiyat || !(simdiDk - t / 60000 > FEED_ESKI_DK) || !((durum && durum.fiyatBas) || {})[cfg.store]) return null;
  const U = durum.u || {}, tamam = new Set(); let cikan = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i], e = U[r.u];
    if (e && simdiDk - e[0] <= SINIR_DK && e[3] > 0 && e[5]) { r.now = e[3]; r.old = Math.max(e[4] || 0, e[3]); prices[r.u] = r.now; tamam.add(r.u); }
    else { rows.splice(i, 1); cikan++; }
  }
  for (const u of Object.keys(prices)) if (!tamam.has(u)) delete prices[u];
  return { okunan: tamam.size, cikan };
}
/* Gizleme bu mağazada açık mı: BEDEN_GIZLE ortam değişkeni (test: "1" hepsi, "0" hiçbiri, ya da virgüllü mağaza listesi), yoksa beden-ayar.json */
function gizle(store) {
  const e = process.env.BEDEN_GIZLE, g = e !== undefined && e !== "" ? (e === "1" ? true : e === "0" ? false : e.split(",")) : AYAR.gizle;
  return Array.isArray(g) ? (store === undefined ? g.length > 0 : g.includes(store)) : !!g;
}
/* Mağaza bedeni hiç bildirmediği için gizlenen ürün (stoğu bitmiş değil): listelere girmez ama gizli.js'e yazılır; favoride, sepette
   ve bağlantıda çalışmayı sürdürür. Stoğu biten ya da okuması eskiyen ürün buraya girmez (tükenen ürün satılır gibi görünmesin). */
const BILDIRMEZ = new Set(["feed-yer-tutucu", "sayfa-okunamiyor"]);
const gizleAyar = () => { const e = process.env.BEDEN_GIZLE; return e !== undefined && e !== "" ? e : JSON.stringify(AYAR.gizle); };
module.exports = { BEDENLI, YER_TUTUCU, yerTutucu, TEK_BEDEN, tekBeden, bedensizTur, uygula, sayfaFiyat, SINIR_DK, gizle, gizleAyar, BILDIRMEZ };
