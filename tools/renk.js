/* Renk çözümü: feed'deki ham renk değeri (1.200'den fazla farklı yazım: "Koyu Lacivert Melanj", "Metalik Gri/Rose Gold")
   sitede süzülebilecek 14 ana renge indirgenir. Sonuç bir bit maskesidir: ürün birden çok renk taşıyabilir.
   Kural: yalnızca tanınan renk sözcükleri eşlenir; tanınmayan değer renksiz kalır (tahmin yok).
   Feed'de renk yoksa (Hotiç, JeansLab) ürün ADINDAKİ renk sözcüğüne bakılır — orada yalnızca yanlış anlaşılması
   zor sözcükler kullanılır ("taş", "kum", "gold" gibi adlarda başka anlama gelebilenler ada bakarken sayılmaz).
   Bu dosyayı hem dizin (build-suzgec.js) hem dip listesi (build-products.js) kullanır; sıra DEĞİŞTİRİLMEZ
   (bit sırası veriye yazılıyor), yeni renk yalnızca sona eklenir. */
const duz = s => String(s || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ").trim();
// [anahtar, görünen ad, renk kodu, feed değerinde aranan, üründe ADINDA aranan (daha dar)]
const RENKLER = [
  ["siyah", "Siyah", "#111111", /\b(siyah|black)\b/, /\bsiyah\b/],
  ["beyaz", "Beyaz & ekru", "#ffffff", /\b(beyaz|beyazi|white|ekru|krem|kirik|optik|fildisi|off white|ecru|ivory|inci)\b/, /\b(beyaz|ekru)\b/],
  ["gri", "Gri", "#9a9a9a", /\b(gri|grimelanj|antrasit|antra|fume|grey|gray|gumus|silver|celik|platin|kursun)\b/, /\b(gri|antrasit|fume)\b/],
  ["lacivert", "Lacivert", "#1d2a57", /\b(lacivert|navy)\b/, /\blacivert\b/],
  ["mavi", "Mavi", "#3b82f6", /\b((acik|koyu)?mavi|mavisi|indigo|blue|turkuaz|petrol|saks|sax|aqua|denim)\b/, /\b(mavi|indigo|turkuaz)\b/],
  ["yesil", "Yeşil & haki", "#3f7d4f", /\b(yesil|yesili|haki|green|duckgreen|mint|zumrut|nefti|fistik|zeytin|olive|cagla|sage|ada cayi|nane)\b/, /\b(yesil|haki)\b/],
  ["kahve", "Kahverengi", "#7b4b2a", /\b(kahve|kahverengi|taba|camel|brown|vizon|mink|bakir|tarcin|cinnamon|caramel|karamel|bronz|cikolata|toprak|findik|mocha)\b/, /\b(kahve|kahverengi|taba|vizon)\b/],
  ["bej", "Bej & ten", "#d9c3a3", /\b(bej|kum|tas|ten|nude|deve tuyu|beige|sampanya|latte)\b/, /\bbej\b/],
  ["kirmizi", "Kırmızı & bordo", "#c81e2b", /\b(kirmizi|red|bordo|nar|sarap|visne|burgundy|kiremit|terracotta)\b/, /\b(kirmizi|bordo)\b/],
  ["pembe", "Pembe", "#f29bb8", /\b(pembe|pudra|pink|fusya|fuchsia|gul kurusu|rose|somon)\b/, /\b(pembe|pudra|fusya)\b/],
  ["mor", "Mor & lila", "#7c4dbe", /\b(mor|lila|murdum|purple|plum|eflatun|lavanta|leylak)\b/, /\b(mor|lila)\b/],
  ["sari", "Sarı & altın", "#e2b93b", /\b(sari|sarisi|yellow|hardal|mustard|safran|altin|gold|limon)\b/, /\b(sari|hardal)\b/],
  ["turuncu", "Turuncu", "#f08a24", /\b(turuncu|orange|oranj|mercan)\b/, /\bturuncu\b/],
  ["cok", "Çok renkli", "", /\b(multicolor|cok renkli|coklu renk|multi|karisik|desenli|renkli)\b/, null]
];
// Feed değeri → maske. Değer "|" ile ayrılmış birden çok renk olabilir.
function renkMaske(ham) {
  if (!ham) return 0;
  const t = duz(ham); let m = 0;
  RENKLER.forEach((r, i) => { if (r[3].test(t)) m |= 1 << i; });
  return m;
}
// Ürün adı → maske (yalnızca feed'de renk yoksa kullanılır)
function renkAdMaske(ad) {
  const t = duz(ad); let m = 0;
  RENKLER.forEach((r, i) => { if (r[4] && r[4].test(t)) m |= 1 << i; });
  return m;
}
/* Ürünün rengi = KARTTA GÖSTERİLEN seçeneğin rengi. Bir model birkaç renkte satılıyor olabilir, ama kartın adı,
   fotoğrafı ve bağlantısı tek bir seçeneğe aittir; "Siyah" süzgecinde adı "Açık Kahverengi…" olan kartın çıkması
   (modelin siyahı da var diye) yanlış görünür. Bu yüzden önce ürünün adındaki renge bakılır (gösterilen seçenek odur),
   ad renk söylemiyorsa feed'in İLK renk değeri alınır (run.js gösterilen seçeneğin rengini başa yazar). */
const renkBul = (ham, ad) => renkAdMaske(ad) || renkMaske(String(ham || "").split("|")[0]);
/* Ürünün adındaki renk, mağazanın öteki iki bilgisiyle çelişiyorsa addan çıkar (30 Aralık 2026): Hatemoğlu pembe-kiremit desenli gömleğe
   "Beyaz … Gömlek" adını vermiş; renk alanı "Turuncu", adresi "kiremit-…". Renk alanı da adres de renk söylüyor, ad ikisiyle de
   uyuşmuyorsa addaki renge güvenilmez. Yerine renk yazılmaz (tahmin yok); renk süzgeci mağazanın renk alanına döner. */
function adRenkTemiz(ad, ham, adres) {
  const A = renkAdMaske(ad), F = renkMaske(ham); if (!A || !F || A & F) return ad;
  let yol = String(adres || "").replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0]; try { yol = decodeURIComponent(yol); } catch (e) {}
  const Y = renkMaske(yol); if (!Y || Y & A) return ad;
  const l = String(ad).split(/\s+/), kal = l.filter((x, i) => !renkAdMaske(x) && !(/^(acik|koyu|kirik)$/.test(duz(x)) && renkAdMaske(l[i + 1] || ""))).join(" ").replace(/^[\s\-–,/&]+|[\s\-–,/&]+$/g, "");
  return kal.split(" ").length < 2 ? ad : kal[0].toLocaleUpperCase("tr-TR") + kal.slice(1);
}
module.exports = { adRenkTemiz, RENKLER, renkMaske, renkAdMaske, renkBul, PALET: RENKLER.map(r => [r[0], r[1], r[2]]) };
