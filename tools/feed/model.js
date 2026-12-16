/* Aynı modelin renkleri: listede tek kart, renk ürün sayfasında seçilir.
   Bazı mağazalar (Koton, Colin's, Puma, DAGİ, Columbia…) her rengi ayrı ürün olarak verir ve feed'de onları
   bağlayan alan yoktur. Kural (17 Aralık 2026 ölçümü, tools/feed/alanlar.js):
     aynı marka + renk sözcükleri çıkarılmış aynı ad + aynı liste fiyatı + aynı kategori + aynı cinsiyet
     + (mağazanın ürün kodunda model kodu varsa) aynı model kodu.
   Yanlış birleştirmeye karşı: kümede her rengin farklı olması şart (aynı renk iki kez geçiyorsa ad genel bir addır,
   "Desenli kravat" gibi — küme bozulur), renk boş olan ürün birleşmez, model kodu olmayan mağazada renksiz ad
   en az iki sözcük olmalı ("Tayt" tek başına model değildir), küme en çok 12 renk.
   Çıktı: kümedeki her satıra r.md (mağaza içinde tekil, kümenin anahtarından türeyen kısa kimlik). */
"use strict";
const duz = s => String(s || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ").trim();
const RW = /\b(siyah|beyaz|ekru|krem|gri|antrasit|antra|fume|lacivert|navy|mavi|mavisi|indigo|turkuaz|petrol|saks|yesil|yesili|haki|mint|kahve|kahverengi|taba|camel|vizon|bej|kum|ten|nude|kirmizi|bordo|pembe|pudra|fusya|mor|lila|sari|hardal|turuncu|black|white|grey|gray|blue|green|red|pink|brown|acik|koyu|optik|kirik|melanj|cok renkli|renkli)\b/g;
const kis = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

// Renk sözcükleri çıkarılmış ad (aynı model mi karşılaştırması için)
const adKok = (n, rk) => { const r = duz(rk); return (" " + duz(n) + " ").replace(r ? " " + r + " " : /$^/, " ").replace(RW, " ").replace(/\s+/g, " ").trim(); };
function modelKur(rows, kodRe) {
  const kume = new Map();
  for (const r of rows) {
    if (r.mdG) continue;   // mağazanın kendi grubundaki renkler: zaten aynı model (feed'in item_group_id'si)
    const rk = duz(r.rk); if (!rk) continue;
    let kod = "";
    if (kodRe) { const m = String(r.kid || "").match(kodRe); if (!m) continue; kod = m[1]; }
    const ad = (" " + duz(r.n) + " ").replace(" " + rk + " ", " ").replace(RW, " ").replace(/\s+/g, " ").trim();
    if (!ad || (!kod && ad.split(" ").length < 2)) continue;
    const k = [duz(r.br), ad, r.old, r.p, duz(r.gr), kod].join("|");
    let c = kume.get(k); if (!c) kume.set(k, c = []); c.push(r);
  }
  let model = 0, satir = 0;
  for (const [k, c] of kume) {
    if (c.length < 2 || c.length > 12 || new Set(c.map(r => duz(r.rk))).size !== c.length) continue;
    const md = kis(k); c.forEach(r => { r.md = md; }); model++; satir += c.length;
  }
  return { model, satir };
}
module.exports = { modelKur, duz, adKok };
