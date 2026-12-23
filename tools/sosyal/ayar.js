/* Sosyal medya paylaşımı: kararların tek yeri (odak ve tasarım dili kararı: 23 Aralık 2026). Saatler İstanbul saati. */
module.exports = {
  site: "dipbu.app",
  saat: "20:30",
  // Haftalık plan (0 Pazar … 6 Cumartesi): kadin / erkek = o günün kombin videosu, butce = en ucuz kombin, onayli = fiyatı düşen ürünler, "" = paylaşım yok
  hafta: ["butce", "kadin", "", "erkek", "onayli", "kadin", ""],
  aylikEnCok: 20,   // paylaşım aracının ücretsiz planı ayda 20 gönderi yayınlıyor
  // Kombin: toplam sınırı ve mevsim. Uygun kombin yoksa o gün "onayli" paylaşılır.
  kombin: { enCokTL: 7500, butceTL: 5000 },
  // Dipbu onaylı: düşüşü kendi ölçümümüzde görülen, şu an ölçtüğümüz en düşük fiyattaki ürün
  onayli: { adet: 5, enAz: 3, enAzYuzde: 20, enAzTL: 100, enAzBeden: 4, tekrarGun: 14, takiGun: 7 },
  // Sosyal medyada gösterilmeyecek mağazalar (ör. ürün fotoğrafının sosyal medyada kullanılmasını istemeyen mağaza)
  haricMagaza: [],
  enEskiSaat: 14,   // fiyat bundan eskiyse o gün paylaşılmaz
  kanallar: ["instagram", "tiktok"],
};
