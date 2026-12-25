/* Trende dayanan günün kombini: yürürlükteki trend + tarif (sozluk.js) + bütün katalog. T: uygulamanın DIPBU_TEST.gk araçları.
   Parça ancak şunlar tutuyorsa seçilir: tür, renk, mevsim ve ortam (uygulamanın kendi kuralları), trendi taşıyan parçada trendin adı ürünün adında ya da
   adresinde, en az EN_AZ_BEDEN beden (çanta, kemer hariç), fiyatı son TAZE_SAAT içinde okunmuş mağaza, son 7 günde kullanılmamış ürün.
   Kombinde en çok bir desenli parça ve en çok bir canlı renk olur; toplam enCokTL'yi aşmaz. Tutmayan tarif hiç kurulmaz. */
"use strict";
const KAZAK_OLMAZ = /\b(panco|pelerin|yarasa|3 4|crop|kolsuz|kisa kol|kisa kollu|askili|kisa|kayik|krose|straplez|yelek|suveter|payetli|tasli)\b/;
/* Rengin sağlaması: mağazanın renk alanı kaba olabiliyor (Koton'da antrasit "siyah", taş "gri" geliyor; "gri palto" diye bej palto çıkmıştı).
   Renk, ürünün adındaki ya da adresindeki renk sözüyle de aynı olmalı; adı da adresi de renk söylemeyen ürünün rengi doğrulanamaz, seçilmez. */
const RENK_SOZ = { siyah: /\b(siyah|black)\b/, beyaz: /\b(beyaz|ekru|krem|krema|kirik beyaz|fildisi|optik)\b/, gri: /\b(gri|antrasit|fume|grimelanj)\b/, lacivert: /\b(lacivert|navy|indigo)\b/, mavi: /\b(mavi|indigo|saks|turkuaz|petrol|kobalt|denim)\b/,
  yesil: /\b(yesil|haki|zeytin|mint|zumrut)\b/, kahve: /\b(kahve|kahverengi|taba|camel|cikolata|karamel|vizon|konyak)\b/, bej: /\b(bej|kum|tas|camel|deve tuyu|nude)\b/, kirmizi: /\b(kirmizi|bordo|visne|kiremit)\b/, pembe: /\b(pembe|pudra|fusya)\b/,
  mor: /\b(mor|lila|murdum|patlican)\b/, sari: /\b(sari|hardal)\b/, turuncu: /\b(turuncu|mercan)\b/ };
const EN_AZ_BEDEN = 3, TAZE_SAAT = 24, BEDENSIZ = new Set(["canta", "aksesuar", "taki"]);
const CANLI = ["yesil", "kirmizi", "pembe", "mor", "sari", "turuncu", "cok"], RENK_AD = { siyah: "siyah", beyaz: "beyaz", gri: "gri", lacivert: "lacivert", mavi: "mavi", yesil: "yeşil", kahve: "kahverengi", bej: "bej", kirmizi: "kırmızı", pembe: "pembe", mor: "mor", sari: "sarı", turuncu: "turuncu" };
const tohum = t => { let h = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// Her kombinde istenmeyen: temalı, iç giyim, çocuk ve set ürünleri; adı ne olduğunu söylemeyen parça zaten türden elenir
const KOTU = /\b(yilbasi|noel|christmas|hamile|pijama|ev giyim|cocuk|kids|outlet|2 li|3 lu|ikili|set|deniz|kostum|taraftar|lisansli)\b/;

/* trendler: [{ id, … }] yürürlükteki trendler (güncel sırayla) · kul: { u: Set son 7 günün ürünleri, trend: { id: kaç kez }, sonTrend, imza: Set eski kombinler }
   hava: { ust: gün içi en yüksek sıcaklık, yagis } ya da null · Dönüş: kombin kaydı, null (dosya iniyor) ya da false (kurulamadı) */
function adaylar(sozluk, trendler, cins, gun, kul) {
  const ay = +gun.slice(5, 7), T = new Map(trendler.filter(t => t.cins === cins).map(t => [t.id, t])), l = [];
  for (const s of sozluk) { const t = T.get(s.id); if (!t || !s.ay.includes(ay)) continue;
    ((s.kur || {})[cins] || []).forEach((r, i) => l.push({ s, t, r, i, p: (kul.trend[s.id] || 0) * 100 + (kul.tarif[s.id + i] || 0) * 40 - Math.min(5, (t.kaynaklar || []).length) * 4 + (tohum(gun + cins + s.id + i) % 30) })); }
  return l.sort((a, b) => a.p - b.p);
}
// Manken görselinde çoğu kez yanlış çizilen ayrıntılar (23-25 Aralık 2026 denetimleri): trendin kendi parçası değilse seçilmez
const ZOR = /\b(kemerli|kusakli|tokali|zincirli?|toka detayli|gold detayli|metal detayli|tasli|puskullu|asimetrik)\b/;
function sec(A, W, T, cins, gun, kul, hava, enCokTL, hedefTL) {
  const P = T.renkler(), bit = r => { const i = P.indexOf(r); return i < 0 ? 0 : 1 << i; }, CB = CANLI.reduce((m, r) => m | bit(r), 0);
  const gor = W.PRODUCT_SEEN || {}, simdi = Date.now(), taze = s => gor[s] && simdi - new Date(gor[s] + ":00+03:00").getTime() <= TAZE_SAAT * 3600e3;
  const soz = t => Object.keys(RENK_SOZ).reduce((k, r) => k | (RENK_SOZ[r].test(t) ? bit(r) : 0), 0);
  const m = [12, 1, 2].includes(+gun.slice(5, 7)) ? "kis" : [3, 4, 5].includes(+gun.slice(5, 7)) ? "ilkbahar" : [6, 7, 8].includes(+gun.slice(5, 7)) ? "yaz" : "sonbahar";
  const parca = A.r.p.filter(q => !(q[3] && q[3].dis && !q[3].t && hava && hava.ust >= 17));
  // Kışın dış giyimi olmayan tarif (blazer, deri ceket) ancak hava elveriyorsa
  const disVar = parca.some(q => q[0] === "mont"); if (!disVar && hava && hava.ust < 9) return false;
  const secim = [], once = [...parca.keys()].sort((a, b) => (parca[b][3] && parca[b][3].t ? 1 : 0) - (parca[a][3] && parca[a][3].t ? 1 : 0));
  let canli = 0, desen = 0; const renkler = [], marka = {};
  for (const i of once) {
    const [kat, tur, izin, ek = {}] = parca[i]; let l = [];
    const yok = ek.yok, yagmur = hava && hava.yagis >= 3 && (kat === "bot" || kat === "ayakkabi") && !ek.t;
    for (const r of izin || [""]) {
      const pc = { kategori: kat, arama: (r ? RENK_AD[r] + " " : "") + tur, renk: r, yok: "", o: (ek.o === undefined ? A.r.o : ek.o) || undefined, m, sade: 0, ana: true }, a = T.aday(pc, cins); if (a === null) return null;
      const izinBit = izin ? izin.reduce((t, q) => t | bit(q), 0) : ~0;
      a.forEach(c => { if ((izin && (!c.rk || (c.rk & ~(izinBit | (ek.desen ? ~0 : 0))))) || !taze(c.s) || KOTU.test(c.ad) || (!ek.t && ZOR.test(c.ad))) return;
        if (izin) { const sz = soz(c.metin); if (!(sz & c.rk) || (!ek.desen && (sz & ~c.rk & ~izinBit))) return; }
        if (!BEDENSIZ.has(kat) && c.sz < EN_AZ_BEDEN) return;
        if (ek.ad && !ek.ad.test(ek.t && /renk/.test(A.s.tur) ? c.metin : c.ad)) return; if ((yok && yok.test(c.metin)) || (kat === "triko" && KAZAK_OLMAZ.test(c.ad))) return; if (yagmur && /\bsuet\b/.test(c.ad)) return;
        if (!ek.desen && c.desen) return; if (!ek.t && !ek.desen && (c.rk & CB)) return;
        if (!(c.f > 0) || c.f > enCokTL * 0.55) return; l.push([c, pc]); });
    }
    if (!l.length) return { eksik: tur };
    // Puan: ölçülü fiyat, indirim, renk tekrarı (ton uyumu), marka çeşitliliği, günün tohumu
    const f = l.map(q => q[0].f).sort((a, b) => a - b), orta = f[f.length >> 1];
    l = l.map(([c, pc]) => [c, pc, Math.min(c.pct, 50) / 12 - (c.f > orta * 1.8 ? 6 : 0) - (c.f < orta * 0.35 ? 3 : 0) + (renkler.some(r => r & c.rk & ~CB) ? 2 : 0) - (marka[c.b] || 0) * 3 + Math.min(c.sz, 6) / 3 + (tohum([gun, cins, kat, c.ad, c.s].join("|")) % 100) / 14]).sort((a, b) => b[2] - a[2]);
    let k = null;
    for (const [c, pc] of l.slice(0, 60)) { const t = T.al(c.x, pc); if (t === null) return null; if (!t || kul.u.has(t.u) || kul.ad.has(adKod(t)) || secim.some(q => q && q.u === t.u) || t.f !== Math.round(c.f)) continue; k = [c, t, l]; break; }
    if (!k) return { eksik: tur };
    const [c, t] = k; secim[i] = Object.assign(t, { _l: l, _et: ek.et || "" }); renkler.push(c.rk); marka[c.b] = (marka[c.b] || 0) + 1; if (c.desen) desen++; if (c.rk & CB) canli++;
  }
  // Bütçe: önce hedef, tutmazsa üst sınır; en pahalı parça, listesindeki daha ucuz uygun ürünle değişir
  const top = () => secim.reduce((t, p) => t + p.f, 0);
  for (let n = 0; top() > hedefTL && n < 20; n++) {
    let oldu = false;
    for (const p of secim.slice().sort((a, b) => b.f - a.f)) { const kalan = Math.max(hedefTL - (top() - p.f), 0);
      const l = p._l.filter(q => q[0].f < p.f), aday = l.filter(q => q[0].f <= kalan).concat(l.slice().sort((a, b) => a[0].f - b[0].f).slice(0, 5)).slice(0, 12);
      for (const [c, pc] of aday) { const t = T.al(c.x, pc); if (t === null) return null; if (!t || t.f >= p.f || kul.u.has(t.u) || kul.ad.has(adKod(t)) || secim.some(q => q.u === t.u)) continue; secim[secim.indexOf(p)] = Object.assign(t, { _l: p._l, _et: p._et }); oldu = true; break; }
      if (oldu) break; }
    if (!oldu) break;
  }
  if (top() > enCokTL || desen > 1 || canli > 1) return { eksik: "bütçe" };
  secim.forEach(p => { delete p._l; });
  return { cins, gun, baslik: A.r.baslik, k: A.r.o === "sik" ? "sik" : "gunluk", ortam: A.r.o || "gunluk", stil: "", moda: A.s.ad.charAt(0).toLocaleUpperCase("tr-TR") + A.s.ad.slice(1), modaCumle: A.r.moda, trend: A.s.id, tarif: A.i, parcalar: secim.map(p => { p.pc = { kategori: p.pc.kategori, arama: p._et ? p._et + " " + p.pc.arama.replace(/^\S+ /, "") : p.pc.arama, renk: p.pc.renk, yok: "", o: p.pc.o === undefined ? null : p.pc.o, m: p.pc.m, sade: 0, ana: true }; delete p._et; return p; }) };
}
const adKod = p => p.b + "|" + p.n;   // aynı ürünün başka renk ya da adresi de aynı hafta yinelenmesin
module.exports = { adKod, adaylar, sec, tohum };
