/* Bildirim sınırları: TEK YER. Sayıyı burada değiştir; API yayınlanınca (main'e gelince) geçerli olur.
   Saatler Türkiye saatidir. Sunucu: api/bildirim.js · ürün yenileme: tools/feed/bildir.js (sessiz saat yazılırsa buradan okur). */
export const AYAR = {
  // Sessiz saat yok (Bahadır, 25 Aralık 2026): her bildirim hazır olunca, kampanya yönetimde seçilen saatte gider.
  // İkisi eşitse kapalıdır. Farklı yazılırsa (ör. 22 ve 9) o aralıkta hiçbir bildirim gitmez, SESSIZ_BIT'e ertelenir;
  // o zaman onay metni (app.js bilOnayPencere) ve gizlilik.html de değişmeli
  SESSIZ_BAS: 0,
  SESSIZ_BIT: 0,
  // Kampanya bildirimleri (elle gönderilen + haftalık özet) kişi başı; fiyat alarmları bu sayıya girmez
  // 0: sınır yok (Bahadır, 22 Aralık 2026). Sayı yazılırsa sınır geri gelir; onay metni (app.js bilOnayPencere) ve gizlilik.html de değişmeli
  KAMPANYA_GUN: 0,          // günde en çok
  KAMPANYA_HAFTA: 0,        // son 7 günde en çok
  VARSAYILAN_SAAT: 20,      // elle gönderimde önerilen saat ve haftalık özetin saati
  // Favori kombin: güncel toplam, kaydedildiği andaki toplamın EN AZ bu kadar altındaysa (iki koşul birlikte)
  KOMBIN_YUZDE: 5,
  KOMBIN_TL: 100,
  KOMBIN_GUN: 1,            // aynı kombin için günde en çok
  // Favori ürün: bir okumada en az bu kadar düşerse
  URUN_YUZDE: 5,
  // Aynı düşüş ikinci kez bildirilmez: bu süre içinde aynı ürün için ancak fiyat daha da inerse yeniden haber verilir
  AYNI_SAAT: 24,
  // Fiyat doğrulama: son ürün verisi bundan eskiyse fiyatlı hiçbir bildirim gönderilmez (veri günde dört kez okunur)
  FIYAT_TAZE_SAAT: 14,
  // Haftalık özet: 0 Pazar … 6 Cumartesi. İlk gün gönderilir; o gün sınıra takılan kişiye sonraki günde denenir
  OZET_GUNLER: [5, 6, 0],
  OZET_EN_AZ: 3,            // bundan az ürün varsa özet gönderilmez
  // Uygulama içi "Bildirimler" listesi
  LISTE_GUN: 30,
  LISTE_EN_COK: 100
};

const SAAT = 3600e3, TR = 3 * SAAT;
export const trSaat = t => new Date(t + TR).getUTCHours();
export const trGun = t => new Date(t + TR).toISOString().slice(0, 10);
export const trHaftaGunu = t => new Date(t + TR).getUTCDay();
// Haftanın anahtarı: Pazartesi'nin tarihi
export const trHafta = t => { const d = new Date(t + TR); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7)).toISOString().slice(0, 10); };
// O günün verilen saati (Türkiye) → zaman damgası
export const trAn = (t, saat, gunEk) => Date.parse(trGun(t) + "T00:00:00Z") - TR + (gunEk || 0) * 24 * SAAT + saat * SAAT;
export const sessizMi = (t, A = AYAR) => { const s = trSaat(t); return A.SESSIZ_BAS > A.SESSIZ_BIT ? s >= A.SESSIZ_BAS || s < A.SESSIZ_BIT : s >= A.SESSIZ_BAS && s < A.SESSIZ_BIT; };
// Sessiz saate denk gelen an, sessizliğin bittiği ana kayar; değilse aynen kalır
export const etkinAn = (t, A = AYAR) => { if (!sessizMi(t, A)) return t; const b = trAn(t, A.SESSIZ_BIT); return b > t ? b : trAn(t, A.SESSIZ_BIT, 1); };
// 0 yazılan sınır yok sayılır
export const sinirda = (gun, hafta, A = AYAR) => (A.KAMPANYA_GUN > 0 && gun >= A.KAMPANYA_GUN) || (A.KAMPANYA_HAFTA > 0 && hafta >= A.KAMPANYA_HAFTA);
