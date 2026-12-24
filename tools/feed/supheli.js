"use strict";
/* Ürün sayfası otomatik okunamayan mağazada (stores.json "derinGizle", ör. FLO: robots.txt kapatıyor) feed'in verdiği
   tutar doğrulanamaz. 24 Aralık 2026 ölçümü: FLO'da indirimlerin %96'sı aynı orandaydı (%25); mağazada görünmeyen
   tutarların hepsi bu orandan DAHA DERİN indirimlerdeydi (biten yarı fiyat, sayfada hiç olmayan ,99'lu tutar).
   Kural: indirimli ürünlerin %80'ini kapsayan en küçük oran bulunur, bundan 2 puandan daha derin indirim gösterilmez.
   Oran her güncellemede yeniden bulunur: mağaza genel kampanyasını değiştirirse sınır kendiliğinden değişir, en çok
   %20'si gizlenir, fiyatı olağana dönen ürün kendiliğinden geri gelir. Fiyat geçmişi gizli üründe de tutulur. */
const PAY = 0.8, TOLERANS = 2, EN_AZ = 50, YEDEK = 25;
const oran = r => (r.old > r.now && r.now > 0 ? (1 - r.now / r.old) * 100 : 0);
function sinir(rows) {
  const o = rows.map(oran).filter(x => x > 0.5).sort((a, b) => a - b);
  return (o.length < EN_AZ ? YEDEK : o[Math.ceil(o.length * PAY) - 1]) + TOLERANS;
}
function uygula(cfg, rows) {
  if (!cfg.derinGizle) return null;
  const s = sinir(rows); let n = 0;
  for (const r of rows) if (!r.gizli && oran(r) > s) { r.gizli = "fiyat-dogrulanamaz"; n++; }
  return { n, sinir: Math.round(s * 10) / 10 };
}
module.exports = { uygula, sinir };
