/* Sosyal medya paylaşımı: kararların tek yeri. Saatler İstanbul saati. Saat değişirse api/guncelleme.js SOSYAL_SAAT de değişir (testi: tools/feed/pencere-test.mjs). */
module.exports = {
  // Paylaşım açık mı (api/guncelleme.js SOSYAL_ACIK ile aynı). Tasarım ve ses 28 Aralık 2026'da onaylandı; Bahadir aynı gün paylaşımı uygulama mağazalarda yayınlanana kadar durdurdu, onun sözüyle açılır. Kapalıyken aynı saatlerde yalnız üretilir
  acik: false,
  site: "dipbu.app",
  kanallar: ["instagram", "tiktok"],
  // Her gün (Bahadir'in isteği, 23 ve 27 Aralık 2026): bir erkek, bir kadın kombini. Doğrulanamayan kombin paylaşılmaz, yerine başka gönderi konmaz
  gunluk: [{ yuva: "erkek", saat: "18:30" }, { yuva: "kadin", saat: "20:30" }],
  // Video paylaşım saatinden en çok "enErken" dakika önce hazırlanır (kombin ve fiyat en güncel hâliyle), "enGec" dakikadan az kaldıysa o gün paylaşılmaz
  enErken: 100, enGec: 8,
  // Günün kombini hedefTL'nin altında kurulmaya çalışılır (tools/gunun-kombini.js), enCokTL'yi aşan paylaşılmaz
  kombin: { hedefTL: 5000, enCokTL: 6000 },   // Bahadir, 30 Aralık 2026: 5-6 bin TL civarı, kışın ceketli
  enEskiSaat: 14,   // fiyat bundan eskiyse paylaşılmaz
};
