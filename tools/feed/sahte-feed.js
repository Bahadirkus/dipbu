// Sahte feed: fetch yerine küçük bir XML döner (gerçek feed okunmaz, gizli adres gerekmez)
const urun = (i, magaza, ad, renk, beden, fiyat, indirimli, stok, yol, ek) => `<item><g:id>${magaza}-${i}-${beden}</g:id><title>${ad}</title><description>Deneme</description>
<link>https://ad.reklm.com/aff_c?offer_id=1&amp;aff_id=2&amp;url=${encodeURIComponent("https://www." + magaza + ".com" + (String(yol || "").startsWith("/") ? yol : "/urun-" + (yol || i)))}</link>
<g:image_link>https://cdn.${magaza}.com/${ek && ek.img ? ek.img : i}.jpg</g:image_link><g:price>${fiyat} TRY</g:price><g:sale_price>${indirimli} TRY</g:sale_price>
<g:availability>${stok ? "in stock" : "out of stock"}</g:availability><g:brand>${ek && ek.marka != null ? ek.marka : "Marka"}</g:brand><g:item_group_id>g${i}</g:item_group_id>${ek && ek.mpn ? `<g:mpn>${ek.mpn}</g:mpn>` : ""}
<g:product_type>${ek && ek.tip ? ek.tip : /^(saatsaat|konyalisaat)$/.test(magaza) ? "Kadın Saat &gt; Kadın Klasik Saat" : "Kadın &gt; Giyim"}</g:product_type><g:color>${renk}</g:color><g:size>${beden}</g:size><g:gender>${(ek && ek.cins) || "female"}</g:gender></item>`;
// Dosyanın üretim saati: bir saat önce; ESKI_FEED'deki mağazalarınki 6 gün önce ("*": hepsi)
const LM = m => new Date(Date.now() - (new RegExp("^(" + (process.env.ESKI_FEED || "-").replace("*", ".*") + ")$").test(m) ? 144 : 1) * 3600e3).toUTCString();
/* Tradedoubler (Pull&Bear): feed listesi ve ürün dosyası. TD_SURUM dosyanın sürümü, TD_KAPALI=1: ağa ulaşılamıyor */
process.env.TRADEDOUBLER_TOKEN = process.env.TRADEDOUBLER_TOKEN || "deneme";
const tdUrun = (no, ad, renk, renkNo, beden, fiyat, once, ek) => { const adres = "https://www.pullandbear.com/tr/" + encodeURIComponent(ad.toLowerCase().replace(/ /g, "-")) + "-l0" + no + "?pelement=9" + beden + "&cS=" + renkNo, kod = no + renkNo + beden;
  return Object.assign({ name: ad, description: "Deneme & açıklama", brand: "Pull&Bear", productImage: { url: "https://static.pullandbear.net/a/" + no + renkNo + "-M.jpg?ts=1" },
    fields: Object.entries(Object.assign({ "g:item_group_id": "0" + no, "g:MOCACO": "0" + no + renkNo, "g:color": renk, "g:size": beden, "g:gender": "female", custom_label_2: "Camisetas", additional_image_link_10: "https://static.pullandbear.net/a/10.jpg", additional_image_link_2: "https://static.pullandbear.net/a/2.jpg" }, once ? { SalePrice: fiyat.toFixed(2), PreviousPrice: once.toFixed(2) } : {})).map(([name, value]) => ({ name, value })),
    offers: [{ productUrl: "https://pdt.tradedoubler.com/click?a(3513599)p(328076)product(44712-" + kod + ")ttid(19)url(" + encodeURIComponent(adres) + ")", sourceProductUrl: decodeURIComponent(adres), sourceProductId: kod, availability: "in stock", priceHistory: [{ date: 1, price: { value: String(fiyat), currency: "TRY" } }] }] }, ek); };
const tradedoubler = url => {
  if (process.env.TD_KAPALI) throw new Error("ağ yok " + url); console.log("TD İSTEĞİ " + url.replace(/^.*1\.0\/|\?.*$/g, ""));
  const P = [["S"], ["M"]].flatMap(([b]) => [tdUrun(7232920, "Basic Kısa Kollu Tişört", "Siyah", "800", b, 850, 1590), tdUrun(7232920, "Basic Kısa Kollu Tişört", "Beyaz", "250", b, 1290)]).concat(tdUrun(7232921, "Yanlış Fiyat Tişört", "Siyah", "800", "S", 500, 900));
  P[4].offers[0].priceHistory[0].price.value = "700"; P.push(tdUrun(7232922, "Euro Tişört", "Siyah", "800", "S", 30)); P[5].offers[0].priceHistory[0].price.currency = "EUR";
  P.push(tdUrun(7232923, "İki Fiyatlı Tişört", "Siyah", "800", "S", 700), tdUrun(7232923, "İki Fiyatlı Tişört", "Siyah", "800", "M", 800));
  const SR = [["S"], ["M"]].map(([b]) => { const x = tdUrun(1416566, "Barrel Jean", "KOYU MAVİ", "703", b, 1290); x.name = "Stradivarius Barrel Jean Koyu Mavi " + b; x.brand = "Stradivarius"; x.size = b; x.categories = [{ name: "WOMEN > Pantolon > Jeans" }];   // Stradivarius: alan düzeni başka
    x.fields = Object.entries({ PreviousPRICE: "1290.00", color: "KOYU MAVİ", gender: "female" }).map(([name, value]) => ({ name, value })); x.productImage.url = "https://static.e-stradivarius.net/a/01416566703-c1.jpg?ts=1&w=746";
    const o = x.offers[0], u = "https://www.stradivarius.com/tr/barrel-jean-l01416566?pelement=9&colorId=703"; o.sourceProductUrl = u; o.productUrl = "https://pdt.tradedoubler.com/click?a(3513599)p(392595)product(256829-" + b + ")ttid(19)url(" + encodeURIComponent(u) + ")"; return x; });
  const j = /productFeeds/.test(url) ? { feeds: [{ feedId: 44712, active: true, currencyISOCode: "TRY", numberOfProducts: P.length, lastModifiedTime: new Date(+(process.env.TD_SURUM || Date.now() - 3600e3)).toISOString() }] } : { products: /fid=256829/.test(url) ? SR : P };
  if (j.feeds) j.feeds.push({ ...j.feeds[0], feedId: 256829, numberOfProducts: SR.length });
  return new Response(JSON.stringify(j), { status: 200 });
};
global.fetch = async (url) => {
  if (/^https:\/\/api\.tradedoubler\.com\//.test(url)) return tradedoubler(url);
  // FEED_BOZUK="koton:1": bu mağaza ilk 1 istekte HTTP 503 döner ("koton:9": hep; "koton:9:404": başka kod)
  { const [b, kez, kod] = (process.env.FEED_BOZUK || "").split(":"), N = global.__istek = global.__istek || {}; if (b && url.endsWith("/" + b + ".xml") && (N[b] = (N[b] || 0) + 1) && console.log("İSTEK " + b) === undefined && N[b] <= +kez) return new Response("", { status: +kod || 503 }); }
  if (process.env.FEED_KAPALI && /\.xml$/.test(url)) { console.log("FEED İSTEĞİ"); process.exit(9); }
  // Mağazanın ürün sayfası (toplu değişim doğrulaması, dogrula.js): her ürün SITE_FIYAT lira
  if (/^https:\/\/www\.koton\.com\//.test(url)) return new Response(/robots\.txt$/.test(url) ? "" : `<script type="application/ld+json">{"@type":"Product","offers":{"price":${process.env.SITE_FIYAT || 0},"availability":"https://schema.org/InStock"}}</script>`, { status: 200 });
  const m = String(url).match(/\/([a-z0-9-]+)\.xml$/), magaza = (m ? m[1] : "x").replace(/[^a-z0-9]/g, "");
  let x = "<rss><channel>";
  /* Dipbu Home mağazaları (stores.json "bolum": "ev") ve seçili markalı mağazalar kendi ürünlerini verir */
  const EV = {
    tac: () => urun(101, magaza, "Taç Alvy Ranforce Tek Kişilik Nevresim Takımı Gri", "Gri", "Tek Kişilik", 2999, 2999, true, "", { marka: "TAÇ", tip: "1000 tl üstü ürünler" }) +
      urun(102, magaza, "Taç Lisanslı Disney Pamuk Tek Kişilik Pike Takımı", "Çok Renkli", "Tek Kişilik", 3440, 3440, true, "", { marka: "LISANSLI" }) +
      urun(103, magaza, "Lisanslı Fenerbahçe Forma 45x45 cm Kırlent", "Çok Renkli", "45X45", 520, 520, true, "", { marka: "LISANSLI" }) +
      urun(104, magaza, "Taç Hedera Pamuk 50x90 cm Yüz Havlusu Bej", "Bej", "50X90", 655, 400, true, "", { marka: "TAÇ" }) +
      urun(106, magaza, "Taç Akaj Fon Perde Renkli ( Max Yükseklik : 280 cm )", "Renkli", "", 495, 300, true, "", { marka: "TAÇ" }) + urun(107, magaza, "Taç Saten Güneşlik Bordo", "Bordo", "", 905, 543, true, "", { marka: "TAÇ" }) +
      urun(108, magaza, "Taç Aldrin Hazır Tül Perde Ekru 200x260 cm", "Ekru", "200X260", 2650, 2650, true, "", { marka: "TAÇ" }) + urun(109, magaza, "Taç Farman Fon Perde Mint ( Max Yükseklik : 275 cm )", "Mint", "140X275", 505, 505, true, "", { marka: "TAÇ" }) +
      urun(105, magaza, "Kadın Pamuklu Tişört", "Siyah", "M", 500, 250, true, "", { marka: "TAÇ" }),          // ev mağazasında giyim alınmaz
    madamecocodanda: () => urun(111, magaza, "Travis 6-Lı Çay Tabağı", "Standart", "", 429.99, 322.49, true, "", { marka: "Madame Coco", tip: "Sofra &gt; Tabak &amp; Kase &gt; Tabaklar" }) +
      urun(113, magaza, "Huitre Valiz/Bavul - Gri - Orta Boy", "Gri", "", 2999, 1999, true, "", { marka: "Madame Coco", tip: "Ev &amp; Yaşam &gt; Valiz" }) +
      urun(112, magaza, "Morroni Kadın Terlik - Renkli", "Renkli", "", 399.99, 299.99, true, "", { marka: "Madame Coco", tip: "Ev &amp; Yaşam &gt; Ev Giyim &gt; Terlik" }),
    kutahyaporselen: () => urun(121, magaza, "Kütahya Porselen Moderna 16 Parça 4 Kişilik Yemek Takımı", "", "", 3369.6, 3369.6, true, "", { marka: "", tip: "SOFRA &gt; YEMEK TAKIMLARI" }),
    modanisatr: () => urun(131, magaza, "Mizalle Krep Tesettür Elbise Siyah", "Siyah", "38", 2000, 2000, true, "", { marka: "MIZALLE", tip: "Tesettür Giyim &gt; Elbiseler &gt; Tesettür Elbise" }) +
      urun(132, magaza, "Erkek Spor Ayakkabı Siyah", "Siyah", "42", 2500, 2500, true, "", { marka: "LumberJack", tip: "Ayakkabı &amp; Çanta &gt; Erkek Ayakkabı" }) +
      urun(133, magaza, "Kadın Butik Tesettür Elbise", "Mavi", "38", 900, 900, true, "", { marka: "İmaj Butik", tip: "Tesettür Giyim &gt; Elbiseler" }) +
      urun(134, magaza, "Wild Glamour 48 Saat Etkili Antiperspirant Roll-on Deodorant - 50 Ml", "", "", 300, 300, true, "", { marka: "Pierre Cardin", tip: "Kozmetik &gt; Deodorant" }) +
      urun(135, magaza, "Body Lotion 350 Ml - Exotic Passion Vücut Losyonu", "", "", 400, 400, true, "", { marka: "Pierre Cardin", tip: "Kozmetik &gt; Vücut Bakımı" }),
    // Slazenger: her beden satırının adında kendi rengi ve bedeni yazıyor; tükenen beden "out of stock" satırı
    slazenger: () => urun(151, magaza, "Slazenger UNNI Erkek Çocuk Cırtlı Lacivert Sandalet - Lacivert - 19", "Lacivert", "19", 495.9, 249.9, true, "/urun-151?size=19", { marka: "Slazenger", tip: "ÇOCUK &gt; SPOR AYAKKABI", cins: "male" }) +
      urun(151, magaza, "Slazenger UNNI Erkek Çocuk Cırtlı Lacivert Sandalet - Lacivert - 20", "Lacivert", "20", 495.9, 249.9, true, "/urun-151?size=20", { marka: "Slazenger", tip: "ÇOCUK &gt; SPOR AYAKKABI", cins: "male" }) +
      urun(151, magaza, "Slazenger UNNI Erkek Çocuk Cırtlı Lacivert Sandalet - Lacivert - 21", "Lacivert", "21", 495.9, 249.9, false, "/urun-151?size=21", { marka: "Slazenger", tip: "ÇOCUK &gt; SPOR AYAKKABI", cins: "male" }),
    // FLO: beden adın ortasında, sonda "Modeli"; model kodu kategoriyi şaşırtabilir (PANT), ürün tipinin son adımı kesin
    flo: () => urun(161, magaza, "Reebok Erkek Mavi Eşofman Altı S Beden INZARO PANT Modeli", "Mavi", "S", 1800, 1350, true, "", { marka: "Reebok", tip: "Giyim&gt;Eşofman&gt;Eşofman Altı" }) +
      urun(161, magaza, "Reebok Erkek Mavi Eşofman Altı M Beden INZARO PANT Modeli", "Mavi", "M", 1800, 1350, true, "", { marka: "Reebok", tip: "Giyim&gt;Eşofman&gt;Eşofman Altı" }) +
      urun(162, magaza, "Nike Kadın Beyaz Klasik Sneaker 38.5 Numara COURT MID 2 Modeli", "Beyaz", "38.5", 4400, 3300, true, "", { marka: "Nike", tip: "Ayakkabı&gt;Sneaker&gt;Klasik Sneaker" }) +
      urun(163, magaza, "Puma Unisex Pembe Sırt Çantası STD PUMA PHASE II Modeli", "Pembe", "STD", 2300, 1725, true, "", { marka: "Puma", tip: "Çanta&gt;Sırt Çantası" }) +
      urun(164, magaza, "Kinetix Unisex Bej Şapka STD Beden ABBEY HAT Modeli", "Bej", "STD", 400, 300, true, "", { marka: "Kinetix", tip: "Aksesuar&gt;Şapka" }) +
      urun(165, magaza, "Jack Erkek Çocuk Bej Ceket 12 Yaş JJESOHO JACKET Modeli", "Bej", "12 Yaş", 3200, 2400, true, "", { marka: "Jack", tip: "Giyim&gt;Ceket" }) +
      urun(166, magaza, "Butigo Kadın Siyah Düz Terlik 36 GOLDA S 6PR Modeli", "Siyah", "36", 800, 600, true, "", { marka: "Butigo", tip: "Ayakkabı&gt;Terlik&gt;Düz Terlik" }) +
      urun(167, magaza, "Adidas Kadın Beyaz Sneaker 38 Numara RESPONSE Modeli", "Beyaz", "38", 2999, 1899.99, true, "", { marka: "adidas", tip: "Ayakkabı&gt;Sneaker&gt;Klasik Sneaker" }),
    fitmoda: () => urun(141, magaza, "Puma Essentials Erkek Kısa Kollu T-Shirt Siyah", "", "", 999, 999, true, "", { marka: "Puma", tip: "Erkek Spor Giyim &gt; Kısa Kollu T-Shirt" }) +
      urun(142, magaza, "Nike Refuel Bottle Grip 700 ml Matara Mavi", "", "", 999, 999, true, "", { marka: "Nike", tip: "Spor Aksesuar &gt; Shaker &amp; Su Matarası" }) +
      urun(143, magaza, "MuscleCloth Tech Kısa Kollu T-Shirt Siyah", "", "", 799, 799, true, "", { marka: "MuscleCloth", tip: "Erkek Spor Giyim &gt; Kısa Kollu T-Shirt" }) +
      // Feed'de Türkçe kuralla büyük-küçük harfe çevrilmiş ad ("W NIKE SWOOSH WIND" → "W Nıke Swoosh Wınd"): tools/ad.js düzeltir
      urun(144, magaza, "W Nıke Swoosh Wınd Kadın Sweatshirt Siyah", "", "", 1200, 900, true, "", { marka: "Nike", tip: "Kadın Spor Giyim &gt; Sweatshirt" }) +
      urun(145, magaza, "Nike Club Erkek Sweatshirt Gri", "", "", 1100, 800, true, "", { marka: "Nike", tip: "Erkek Spor Giyim &gt; Sweatshirt" })
  };
  if (EV[magaza]) return new Response(x + EV[magaza]() + "</channel></rss>", { status: 200, headers: { etag: '"deneme"', "last-modified": LM(magaza) } });
  x += urun(1, magaza, "Kadın Pamuklu Tişört", "SİYAH", "S", 500, 250, true) + urun(1, magaza, "Kadın Pamuklu Tişört", "SİYAH", "M", 500, 250, true);
  // Moda mağazasının oda kokusu Dipbu Home'a, alt üst takımı kendi kategorisine; saat kayışının adına ne olduğu yazılır, çakmak alınmaz
  if (magaza === "hatemoglu") x += urun(171, magaza, "Heaven 100 ML Çubuklu Oda Kokusu", "", "STD", 900, 600, true, "", { tip: "Koleksiyon &gt; Aksesuar &gt; Oda Kokusu" });
  if (magaza === "ms") x += urun(172, magaza, "\u200bNakışlı Disney:trade_mark: Çocuk Takım", "Mavi", "5-6 Y", 900, 600, true, "", { tip: "ÇOCUK ve BEBEK &gt; Kız Çocuk (1 - 16 Yaş) &gt; Takımlar" });
  // adına yanlışlıkla "Mont" yazılmış kaleci eldiveni (Sporthink, 24 Aralık 2026)
  if (magaza === "ms") x += ["8", "8.5"].map(b => urun(173, magaza, "Copa Gl Club Mont", "Beyaz", b, 1399, 849.99, true, "", { tip: "Erkek &gt; Spor Malzemeleri &gt; Kaleci Eldiveni" })).join("");
  if (magaza === "konyalisaat") x += urun(173, magaza, "Classic Oxford Silver", "", "OSFA", 900, 600, true, "", { tip: "Aksesuarlar &gt; Kayışlar" }) + urun(174, magaza, "Dupont Çakmak", "", "OSFA", 900, 600, true, "", { tip: "Aksesuarlar &gt; Çakmaklar" });
  x += urun(2, magaza, "Kadın Keten Gömlek", "Ekru", "M", 900, 900, true);
  x += urun(3, magaza, "Kadın Yün Kazak", "", "L", 1200, 600, true);                                   // renk alanı boş
  x += urun(4, magaza, "Kadın Deri Bot", "Kahverengi", "38", 3000, 1500, true) + urun(4, magaza, "Kadın Deri Bot", "Taba", "39", 3000, 1500, true) + urun(4, magaza, "Kadın Deri Bot", "Bordo", "40", 3000, 1500, false);  // stokta olmayan renk yazılmaz
  // Aynı modelin iki rengi ayrı ürün (renkler feed'de bağlı değil): listede tek kart, renk dosyasında ikisi (tools/feed/model.js)
  x += urun(5, magaza, "Kadın Basic Sweatshirt Lacivert", "Lacivert", "M", 800, 400, true) + urun(6, magaza, "Kadın Basic Sweatshirt Siyah", "Siyah", "M", 800, 400, true);
  // Aynı grupta adı farklı satır (Sportive "Copa Club" + "Copa Pro"): başka ürün, alınmaz
  x += urun(7, magaza, "Kadın Spor Ayakkabı Siyah", "Siyah", "38", 2000, 1000, true) + urun(7, magaza, "Kadın Koşu Ayakkabısı Beyaz", "Beyaz", "38", 2000, 1000, true);
  // Gerçek feed'lerde olduğu gibi her rengin kendi sayfası var: her renk kendi adresine gider (#renk- yok)
  x += urun(8, magaza, "Kadın Kapitone Mont Siyah", "Siyah", "M", 4000, 2000, true, "8-siyah") + urun(8, magaza, "Kadın Kapitone Mont Siyah", "Siyah", "L", 4000, 2000, true, "8-siyah-2") +
       urun(8, magaza, "Kadın Kapitone Mont Bej", "Bej", "S", 4000, 2000, true, "8-bej");
  // Adı farklı renk kendi sayfasıyla gelirse ayrı ürün olarak alınır (Copa Club'ın grubundaki Copa Pro)
  x += urun(9, magaza, "Kadın Yağmurluk Sarı", "Sarı", "M", 1000, 700, true, "9-sari") + urun(9, magaza, "Kadın Rüzgarlık Parka Mavi", "Mavi", "M", 1000, 700, true, "9-mavi");
  // Bedenlerin liste fiyatı farklı ama satış fiyatı aynı: hepsi stokta yazılır (eskiden L atılıyordu)
  x += urun(10, magaza, "Kadın Kumaş Pantolon", "Gri", "S", 1000, 500, true) + urun(10, magaza, "Kadın Kumaş Pantolon", "Gri", "M", 1000, 500, true) + urun(10, magaza, "Kadın Kumaş Pantolon", "Gri", "L", 900, 500, true);
  // Bir rengin bedenleri ayrı adreslerde (GAP, Sportive gibi): feed'in ilk satırı değil, kalıcı adres seçilir (/product/ değil, en kısa)
  x += urun(12, magaza, "Kadın Kargo Pantolon", "Gri", "S", 1500, 900, true, "/product/555/") + urun(12, magaza, "Kadın Kargo Pantolon", "Gri", "M", 1500, 900, true, "12-gri-2") +
       urun(12, magaza, "Kadın Kargo Pantolon", "Gri", "L", 1500, 900, true, "12-gri");
  // Sahte düşüş onarımı: kalıcı adreste eski bir kayıt var, aynı rengin başka adresi zaten bugünkü fiyatta
  x += urun(13, magaza, "Kadın Keten Gömlek", "Bej", "S", 2000, 1200, true, "/product/777/") + urun(13, magaza, "Kadın Keten Gömlek", "Bej", "M", 2000, 1200, true, "13-bej");
  // Seçilen adresi günlerdir görülmemiş, aynı rengin öteki adresi dün görülmüş ürün
  x += urun(63, magaza, "Kadın Poplin Bluz", "Bej", "S", 2000, 1200, true, "/product/6377/") + urun(63, magaza, "Kadın Poplin Bluz", "Bej", "M", 2000, 1200, true, "63-bej");
  // M&S: feed yalnız sepette geçerli tutarı düz fiyat gibi verir (tools/feed/sepette.js)
  if (magaza === "ms") x += urun(301, magaza, "Kadın Asimetrik Kesim Tişört", "Siyah", "S", 1299.95, 679.92, true) + urun(302, magaza, "Kadın Çizgili Gömlek", "Yeşil", "M", 4499.95, 2549.92, true);
  // Jeanslab: adı yalnız "MONT", feed'de renk yok (tools/feed/kisa-ad.js); iki ayrı mont aynı fiyatta. Bilinmeyen tür sayılır, listeye girmez
  if (magaza === "jeanslab") x += urun(401, magaza, "MONT", "", "M", 9000, 6000, true, "/mont-p-401", { tip: "ERKEK &gt; GİYİM &gt; MONT" }) + urun(402, magaza, "MONT", "", "M", 9000, 6000, true, "/mont-p-402", { tip: "ERKEK &gt; GİYİM &gt; MONT" }) +
    urun(403, magaza, "ZIMBIRTI", "", "", 900, 600, true, "/zimbirti-p-403", { tip: "ERKEK &gt; YENİ BÖLÜM" });
  // Bel ve boy ayrı yazılan pantolon: 30 beden, hepsi kataloga girer (eskiden 24'te kesiliyordu)
  if (magaza === "gap") for (let i = 0; i < 30; i++) x += urun(501, magaza, "Kadın Yüksek Bel Jean Pantolon", "Mavi", (24 + i % 10) + ["REG", "LONG", "SHORT"][Math.floor(i / 10)], 2000, 1500, true, "501-mavi");
  /* GAP: aynı renk adıyla iki ton (mpn: model + renk numarası). Her ton kendi fotoğrafı, fiyatı, bağlantısı ve bedenleriyle ayrı ürün olur; aynı tonun ikinci fotoğrafı
     onu bölmez. Gri kodlu ama "Siyah" yazan M beden griye aittir (26 Aralık 2026'daki gerçek örnekler). */
  if (magaza === "gap") {
    const ton = (renk, kod, beden, fiyat, img, yol) => urun(502, magaza, "Kadın Ağır Gramajlı Kısa Tişört", renk, beden, 2000, fiyat, true, yol, { mpn: "715775" + kod, img });
    x += ton("Açık Mavi", "020", "XS", 1100, "ton020", "ton-acik-mavi-2") + ["S", "M", "L"].map((b, i) => ton("Açık Mavi", "035", b, 1300, i ? "ton035" : "ton035b", "ton-acik-mavi-3" + i)).join("") + ton("Açık Mavi", "035", "XS", 1300, "ton035", "ton-acik-mavi-33") +
      ton("Siyah", "001", "S", 1500, "ton001", "ton-siyah") + ton("Siyah", "003", "M", 1300, "ton003", "ton-siyah-1") + ton("Gri", "003", "S", 1300, "ton003", "ton-gri") + ton("Gri", "003", "L", 1300, "ton003", "ton-gri-1");
  }
  // M&S: ton numarası yok; aynı beden iki fotoğrafta ya da fiyat ayrıysa iki ton, beden ve fiyat çakışmıyorsa aynı tonun ikinci fotoğrafı
  if (magaza === "ms") for (const [i, b, f, img] of [[503, "18", 1300, "opal"], [503, "22", 1300, "opal"], [503, "22", 1200, "gul"], [503, "24", 1200, "gul"], [504, "8", 1400, "tek1"], [504, "10", 1400, "tek2"], [505, "8", 900, "ayri1"], [505, "10", 2800, "ayri2"]])
    x += urun(i, magaza, "Kadın Tonlu Gömlek " + ["Dokulu", "Fitilli", "Keten"][i - 503], "Bej", b, 3000, f, true, "tonlu-" + img + "-" + b, { img });
  // Giyim olmayan ürün alınmaz (ev tekstili)
  x += urun(11, magaza, "Saf Pamuklu Çarşaf", "Beyaz", "DBL", 1000, 500, true);
  /* Konyalı Saat: bir grupta aynı renkte ayrı saatler (tools/feed/ayir.js). Her saat kendi adı, fotoğrafı, bağlantısı, fiyatı ve
     stoğuyla ayrı ürün olmalı; en kısa adres (PWG1) tükenmiş ve en pahalı olanın. Adı bağlantısıyla çelişen ve adresinde kod olmayan saat alınmaz. */
  if (magaza === "konyalisaat") {
    const saat = (i, kod, fiyat, stok, yol) => urun(i, magaza, "Quantum " + kod + " Kadın Kol Saati", "Gümüş", "OSFA", fiyat, fiyat, stok, "/" + (yol || "quantum-" + kod.toLowerCase().replace(/\./g, "") + "-kol-saati"), { img: kod, tip: "Saat &gt; Kadın Kol Saati" });
    x += saat(201, "PWG1283.650", 9999, true) + saat(201, "PWG1283.390", 7999, true) + saat(201, "PWG1283.350", 9999, false, "pwg1283350") + saat(202, "PWG1290.110", 5000, true, "quantum-pwg1290220-kol-saati") + saat(203, "PWG1291.110", 5000, true, "quantum-kadin-kol-saati");
    for (let i = 0; i < 25; i++) x += saat(204 + (i >> 2), "PWG13" + (10 + i) + ".100", 3000 + i, true);
  }
  // Aynı grup ve renkte iki model kodu (Sportive, Sporthink): bedenler karışmaz; kod aynıysa adı farklı yazılsa da tek ürün
  if (magaza === "sportive") x += [["415445-101", "40", 3000], ["415445-101", "41", 3000], ["415445-102", "44", 4000]].map(([k, b, f], i) =>
    urun(210, magaza, (i === 1 ? "Air Monarch IV Antrenman Ayakkabısı Kadın " : "Air Monarch IV Kadın Antrenman Ayakkabısı ") + k, "Beyaz", b, f, f, true, i === 1 ? "/product/9101/" : "/air-monarch-" + k + "/", { img: k, tip: "Kadın &gt; Ayakkabı" })).join("");
  x += "</channel></rss>";
  return new Response(x, { status: 200, headers: { etag: '"deneme"', "last-modified": LM(magaza) } });
};
