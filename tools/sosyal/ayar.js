/* Sosyal medya paylaşımı: kararların tek yeri (odak ve tasarım dili kararı: 23 Aralık 2026). Saatler İstanbul saati. */
module.exports = {
  site: "dipbu.app",
  // Her gün (Bahadir'in isteği, 23 Aralık 2026): bir erkek, bir kadın kombini. O günün uygun kombini yoksa yerine Dipbu onaylı (günde en çok bir kez)
  gunluk: [{ tur: "erkek", saat: "18:30" }, { tur: "kadin", saat: "20:30" }],
  // Kombin: günün kombini hedefTL'nin altında kurulmaya çalışılır (tools/gunun-kombini.js), enCokTL'yi aşan paylaşılmaz
  kombin: { hedefTL: 7500, enCokTL: 10000 },
  // Dipbu onaylı: düşüşü kendi ölçümümüzde görülen, şu an ölçtüğümüz en düşük fiyattaki ürün
  onayli: { adet: 5, enAz: 3, enAzYuzde: 20, enAzTL: 100, enAzBeden: 4, tekrarGun: 14, takiGun: 7 },
  // Sosyal medyada gösterilmeyecek mağazalar (ör. ürün fotoğrafının sosyal medyada kullanılmasını istemeyen mağaza)
  haricMagaza: [],
  enEskiSaat: 14,   // fiyat bundan eskiyse o gün paylaşılmaz
  paketGun: 4,      // hazır dosyalar kaç gün indirilebilir kalır (paketle.js)
};
