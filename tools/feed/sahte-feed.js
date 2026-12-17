// Sahte feed: fetch yerine küçük bir XML döner (gerçek feed okunmaz, gizli adres gerekmez)
const urun = (i, magaza, ad, renk, beden, fiyat, indirimli, stok, yol) => `<item><g:id>${magaza}-${i}-${beden}</g:id><title>${ad}</title><description>Deneme</description>
<link>https://ad.reklm.com/aff_c?offer_id=1&amp;aff_id=2&amp;url=${encodeURIComponent("https://www." + magaza + ".com" + (String(yol || "").startsWith("/") ? yol : "/urun-" + (yol || i)))}</link>
<g:image_link>https://cdn.${magaza}.com/${i}.jpg</g:image_link><g:price>${fiyat} TRY</g:price><g:sale_price>${indirimli} TRY</g:sale_price>
<g:availability>${stok ? "in stock" : "out of stock"}</g:availability><g:brand>Marka</g:brand><g:item_group_id>g${i}</g:item_group_id>
<g:product_type>Kadın &gt; Giyim</g:product_type><g:color>${renk}</g:color><g:size>${beden}</g:size><g:gender>female</g:gender></item>`;
global.fetch = async (url) => {
  const m = String(url).match(/\/([a-z0-9-]+)\.xml$/), magaza = (m ? m[1] : "x").replace(/[^a-z0-9]/g, "");
  let x = "<rss><channel>";
  x += urun(1, magaza, "Kadın Pamuklu Tişört", "SİYAH", "S", 500, 250, true) + urun(1, magaza, "Kadın Pamuklu Tişört", "SİYAH", "M", 500, 250, true);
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
  // Giyim olmayan ürün alınmaz (ev tekstili)
  x += urun(11, magaza, "Saf Pamuklu Çarşaf", "Beyaz", "DBL", 1000, 500, true);
  x += "</channel></rss>";
  return new Response(x, { status: 200, headers: { etag: '"deneme"', "last-modified": "Wed, 16 Dec 2026 00:00:00 GMT" } });
};
