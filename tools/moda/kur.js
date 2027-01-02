/* Trende dayanan günün kombini: yürürlükteki trend + tarif (sozluk.js) + bütün katalog. T: uygulamanın DIPBU_TEST.gk araçları.
   Parça ancak şunlar tutuyorsa seçilir: tür, renk, mevsim ve ortam (uygulamanın kendi kuralları), trendi taşıyan parçada trendin adı ürünün adında ya da
   adresinde, en az EN_AZ_BEDEN beden (çanta, kemer hariç), fiyatı son TAZE_SAAT içinde okunmuş mağaza, son 7 günde kullanılmamış ürün.
   Kombinde en çok bir desenli parça ve en çok bir canlı renk olur; toplam enCokTL'yi aşmaz. Tutmayan tarif hiç kurulmaz. */
"use strict";
const { BOT, SNEAKER } = require("./sozluk");
const KAZAK_OLMAZ = /\b(panco|pelerin|yarasa|3 4|crop|kolsuz|kisa kol|kisa kollu|askili|kisa|kayik|krose|straplez|yelek|suveter|payetli|tasli|dugmeli|degaje)\b/;   // düğmeli, degaje: 27 Aralık 2026 mankeninde kazağın düğmeleri çizilmedi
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
  for (const s of sozluk) { const t = T.get(s.id); if (!t || s.cizilmez || !s.ay.includes(ay)) continue;
    ((s.kur || {})[cins] || []).forEach((r, i) => l.push({ s, t, r, i, p: (kul.trend[s.id] || 0) * 100 + (kul.tarif[s.id + i] || 0) * 40 - Math.min(5, (t.kaynaklar || []).length) * 4 + (tohum(gun + cins + s.id + i) % 30) })); }
  return l.sort((a, b) => a.p - b.p);
}
// Manken görselinde çoğu kez yanlış çizilen ayrıntılar (23-25 Aralık 2026 denetimleri): trendin kendi parçası değilse seçilmez
const ZOR = /\b(kemerli|kusakli|tokali|zincirli?|toka detayli|gold detayli|metal detayli|tasli|puskullu|asimetrik|simli|sim|glitter|parlak|metalik|rugan|corap bot|strec bot|corap|strec cizme|buzgulu|drapeli|firfirli|volanli|islemeli|nakisli|payetli|boncuklu|kapitone detayli|bagcik detayli|fiyonk|fiyonklu|pilili|cift renkli|renk bloklu|garnili|biyeli|kontrast|peluslu|kurklu|kat kat|yirtmacli|metal aksesuarli|suslu|sus dugmeli)\b/, BAGCIKLI = /\bbagcikli\b/;
/* Manken görselinde birebir çizilemeyen ayrıntılar: trendi taşıyan parçada da, yalnız adreste yazsa da seçilmez (27 Aralık 2026: jean'deki yırtık ve ekosenin
   çizgileri ürüne benzemedi, görsel denetimi bunları ayıramadı). Adında yazmayanı api/denetim.js fotoğraftan eler. */
const CIZILMEZ = /\b(yirtikl?i?|yipratilmis|yipratmali|yamali|patchwork|kolaj|parcali|ripped|distressed|destroyed|nakis|nakisli|islemeli|isleme|aplikeli|aplike|armali|baskili|baski|slogan|sloganli|yazili|grafik|tasli|payet|payetli|pullu|boncuklu|incili|zimbali|simli|glitter|dantel|dantelli|gupur|gupurlu|tul|tullu|file|fileli|transparan|ajurlu|delikli|lazer kesim|asimetrik|puskullu|puskul|firfirli|volanli|drapeli|buzgulu|fiyonklu|renk bloklu|cift renkli|batik|degrade|culotte|kapri|palazzo|ispanyol paca|atkili|suslu dugmeli|(?:renk )?kontrastli|(?:krop|crop) (?:[a-z]+ ){0,3}(?:paca|pantolon|jean))\b/;
/* Görsel denetiminden sürekli dönen ürün aileleri (2 Ocak 2027, 25 Aralık'tan beri kadında elenen / uyan: loafer 14/3, suni deri ceket 9/0, kahverengi ve süet bot 7/0; siyah bot,
   mont, kazak ve spor ayakkabı uyuyor). Hangisinden kaçınılacağına kacinilan() her gün denetimin kendi kayıtlarıyla karar verir; kayıtlar 40 günde silinir, aile yeniden denenir. */
const AILE = { loafer: /\bloafer\b/, "deri ceket": /\bderi\b.*\bceket\b|\bceket\b.*\bderi\b/, "renkli bot": /^(?=.*\b(?:bot|cizme)\b)(?=.*\b(?:kahve(?:rengi)?|taba|vizon|bej|bordo|suet|haki)\b)/ };
const aileden = (t, kacin) => { if (!kacin.size) return false; t = duz(t); return [...kacin].some(a => AILE[a] && AILE[a].test(t)); }, duz = t => String(t).toLocaleLowerCase("tr-TR").replace(/[çğıöşü]/g, h => "cgiosu"["çğıöşü".indexOf(h)]).replace(/[^a-z0-9]+/g, " ");
/* red, ok: /manken/gk.json · adaylar: o gün için kurulmuş kombinler. Bugün bir kez ya da kayıtlarda uyanın iki katından çok (en az 2) elenen aile seçilmez; adaylardan birinde varsa öteki adaylara girmez */
function kacinilan(red, ok, adaylar, cins, gun) {
  const r = red.filter(x => x.cins === cins), say = (l, R) => l.filter(x => x.some(u => R.test(duz(u)))).length;
  return new Set(Object.keys(AILE).filter(a => { const R = AILE[a], n = say(r.map(x => x.kotu || []), R), o = say(ok.filter(x => x.cins === cins).map(x => x.u), R);
    return (n >= 2 && n > o * 2) || say(r.filter(x => x.gun === gun).map(x => x.kotu || []), R) > 0 || say(adaylar.map(k => k.parcalar.map(p => p.n + " " + p.u)), R) > 0; }));
}
/* Kadında kaçınılan ayakkabının yerine gelen (trendi taşıyan parça değişmez): siyah topuklu bot; şık olmayan kombinde bütçe için düz sneaker da olur (loafer 700 TL, bot 1.300 TL'den başlıyor). kacin "sneaker": dün ya da öteki adayda sneaker vardı, bot seçilir */
const ayakYerine = (q, cins, kacin, sik) => {
  const [kat, tur, izin, ek = {}] = q, loafer = kacin.has("loafer") && (tur === "loafer" || (ek.yerine || [])[0] === "loafer"), renkli = kacin.has("renkli bot") && kat === "bot" && !(izin || []).includes("siyah");
  if (cins !== "kadin" || ek.t || !(loafer || renkli)) return q; const b = tur === "loafer" ? BOT(["siyah"]) : q, e = Object.assign({}, b[3]);
  if (loafer) { if (sik || kacin.has("sneaker")) delete e.yerine; else e.yerine = SNEAKER; }
  return [b[0], b[1], renkli ? ["siyah"] : b[2], e]; };
function sec(A, W, T, cins, gun, kul, hava, enCokTL, hedefTL) {
  const P = T.renkler(), bit = r => { const i = P.indexOf(r); return i < 0 ? 0 : 1 << i; }, CB = CANLI.reduce((m, r) => m | bit(r), 0);
  const gor = W.PRODUCT_SEEN || {}, simdi = Date.now(), taze = s => gor[s] && simdi - new Date(gor[s] + ":00+03:00").getTime() <= TAZE_SAAT * 3600e3;
  const soz = t => Object.keys(RENK_SOZ).reduce((k, r) => k | (RENK_SOZ[r].test(t) ? bit(r) : 0), 0);
  const m = [12, 1, 2].includes(+gun.slice(5, 7)) ? "kis" : [3, 4, 5].includes(+gun.slice(5, 7)) ? "ilkbahar" : [6, 7, 8].includes(+gun.slice(5, 7)) ? "yaz" : "sonbahar";
  const kis = kisMi(gun), parca = A.r.p.filter(q => !(q[3] && q[3].dis && !q[3].t && hava && hava.ust >= (kis ? 20 : 17)));
  if (kis && !parca.some(q => DIS.has(q[0]))) return false;
  // Kışın dış giyimi olmayan tarif (blazer, deri ceket) ancak hava elveriyorsa
  const disVar = parca.some(q => q[0] === "mont"); if (!disVar && hava && hava.ust < 9) return false;
  const kacin = kul.kacin || new Set(), secim = [], once = [...parca.keys()].sort((a, b) => (parca[b][3] && parca[b][3].t ? 1 : 0) - (parca[a][3] && parca[a][3].t ? 1 : 0));
  let canli = 0, desen = 0; const renkler = [], marka = {};
  for (const i of once) {
    const [kat, tur, izin, ek = {}] = ayakYerine(parca[i], cins, kacin, A.r.o === "sik"); let l = [];
    const yagmur = hava && hava.yagis >= 3 && (kat === "bot" || kat === "ayakkabi") && !ek.t;
    // ek.yerine: aynı işi gören, genelde daha ucuz ikinci tür (kaban yerine şişme mont, topuklu bot yerine loafer); ikisinin ürünleri birlikte yarışır.
    for (const [tur_, ek_, kat_ = kat] of [[tur, ek, kat], ...(ek.yerine && !(ek.dis && A.r.o === "sik") ? [ek.yerine] : [])].filter(x => !(kacin.has("loafer") && x[0] === "loafer"))) for (const r of izin || [""]) {
      const yok = ek_.yok, pc = { kategori: kat_, arama: (r ? RENK_AD[r] + " " : "") + tur_, renk: r, yok: "", o: (ek.o === undefined ? A.r.o : ek.o) || undefined, m, sade: 0, ana: true }, a = T.aday(pc, cins); if (a === null) return null;
      const izinBit = izin ? izin.reduce((t, q) => t | bit(q), 0) : ~0;
      a.forEach(c => { if ((izin && (!c.rk || (c.rk & ~(izinBit | (ek.desen ? ~0 : 0))))) || !taze(c.s) || KOTU.test(c.ad) || CIZILMEZ.test(c.metin) || aileden(kat + " " + tur_ + " " + r + " " + c.metin, kacin) || (!ek.t && (ZOR.test(c.ad) || (!BEDENSIZ.has(kat) && kat !== "bot" && kat !== "ayakkabi" && BAGCIKLI.test(c.ad))))) return;
        if (izin) { const sz = soz(c.metin); if (!(sz & c.rk) || (!ek.desen && (sz & ~c.rk & ~izinBit))) return; }
        if (!BEDENSIZ.has(kat) && c.sz < EN_AZ_BEDEN) return;
        if (ek_.ad && !ek_.ad.test(ek.t && /renk/.test(A.s.tur) ? c.metin : c.ad)) return; if ((yok && yok.test(c.metin)) || (kat === "triko" && KAZAK_OLMAZ.test(c.ad))) return; if (yagmur && /\bsuet\b/.test(c.ad)) return;
        if (!ek.desen && c.desen) return; if (!ek.t && !ek.desen && (c.rk & CB)) return;
        if (!(c.f > 0) || c.f > enCokTL * 0.6) return; l.push([c, pc]); });
    }
    if (!l.length) return { eksik: tur };
    // Puan: uygun fiyat (ucuz dörtte birin üstü puan kaybeder), indirim, renk tekrarı (ton uyumu), marka çeşitliliği, günün tohumu
    const f = l.map(q => q[0].f).sort((a, b) => a - b), orta = f[f.length >> 1], ucuz = f[f.length >> 2];
    l = l.map(([c, pc]) => [c, pc, Math.min(c.pct, 50) / 12 - (ZOR.test(c.ad) ? 8 : 0) - Math.min(12, Math.max(0, c.f / ucuz - 1) * 6) - (c.f < orta * 0.35 ? 3 : 0) + (renkler.some(r => r & c.rk & ~CB) ? 2 : 0) - (marka[c.b] || 0) * 3 + Math.min(c.sz, 6) / 3 + (tohum([gun, cins, kat, c.ad, c.s].join("|")) % 100) / 14]).sort((a, b) => b[2] - a[2]);
    let k = null;
    for (const [c, pc] of l.slice(0, 60)) { const t = T.al(c.x, pc); if (t === null) return null; if (!t || kul.u.has(t.u) || kul.ad.has(adKod(t)) || secim.some(q => q && q.u === t.u) || t.f !== Math.round(c.f)) continue; k = [c, t, l]; break; }
    if (!k) return { eksik: tur };
    const [c, t] = k; secim[i] = Object.assign(t, { _l: l, _et: ek.et || "" }); renkler.push(c.rk); marka[c.b] = (marka[c.b] || 0) + 1; if (c.desen) desen++; if (c.rk & CB) canli++;
  }
  // Bütçe: önce hedef, tutmazsa üst sınır. En çok ucuzlayabilecek parça sırayla değişir: hedefe sığan en iyi puanlı ürün, yoksa en ucuz uygun ürünlerden biri
  const top = () => secim.reduce((t, p) => t + p.f, 0), uygun = (c, pc, p) => { const t = T.al(c.x, pc); return t === null ? null : !t || t.f >= p.f || t.f !== Math.round(c.f) || kul.u.has(t.u) || kul.ad.has(adKod(t)) || secim.some(q => q !== p && q.u === t.u) ? false : t; };
  for (let n = 0; top() > hedefTL && n < 12; n++) {
    let en = null;
    for (const p of secim) { const kalan = hedefTL - (top() - p.f), l = p._l.filter(q => q[0].f < p.f); let y = null;
      for (const [c, pc] of l.filter(q => q[0].f <= kalan).slice(0, 40).concat(l.slice().sort((a, b) => a[0].f - b[0].f).slice(0, 80))) { y = uygun(c, pc, p); if (y === null) return null; if (y) break; }
      if (y && (!en || p.f - y.f > en.p.f - en.y.f)) en = { p, y }; }
    if (!en) break; secim[secim.indexOf(en.p)] = Object.assign(en.y, { _l: en.p._l, _et: en.p._et });
  }
  // Kış dışında hedef hâlâ tutmuyorsa trendi taşımayan kaban/mont çıkar (kazak, alt ve ayakkabı kalır)
  if (!kis && top() > hedefTL) { const i = parca.findIndex(q => q[0] === "mont" && q[3] && !q[3].t), sicak = parca.some(q => q[0] === "triko" || q[0] === "sweat" || q[0] === "gomlek"); if (i >= 0 && sicak && secim.length > 3) secim.splice(i, 1); }
  if (top() > enCokTL || desen > 1 || canli > 1) return { eksik: "bütçe " + top() };
  secim.forEach(p => { delete p._l; });
  return { cins, gun, baslik: A.r.baslik, k: A.r.o === "sik" ? "sik" : "gunluk", ortam: A.r.o || "gunluk", stil: "", moda: A.s.ad.charAt(0).toLocaleUpperCase("tr-TR") + A.s.ad.slice(1), modaCumle: A.r.moda, trend: A.s.id, tarif: A.i, parcalar: secim.map(p => { p.pc = { kategori: p.pc.kategori, arama: p._et ? p._et + " " + p.pc.arama.replace(/^\S+ /, "") : p.pc.arama, renk: p.pc.renk, yok: "", o: p.pc.o === undefined ? null : p.pc.o, m: p.pc.m, sade: 0, ana: true }; delete p._et; return p; }) };
}
/* Kasım-mart: kombinde dış giyim (kaban, mont, ceket, blazer) şarttır; bütçe için çıkarılmaz (Bahadir, 30 Aralık 2026: 3.000 TL hedefi yüzünden kaban çıkıyor, kombinler ceketsiz kalıyordu) */
const kisMi = gun => [11, 12, 1, 2, 3].includes(+gun.slice(5, 7)), DIS = new Set(["mont", "ceket"]), disli = (k, gun) => !kisMi(gun) || k.parcalar.some(p => DIS.has((p.pc || {}).kategori || p.p));
const adKod = p => p.b + "|" + p.n;   // aynı ürünün başka renk ya da adresi de aynı hafta yinelenmesin
module.exports = { adKod, adaylar, sec, tohum, CIZILMEZ, disli, kacinilan, aileden };
