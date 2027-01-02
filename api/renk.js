/* Görsel kontrolü: ürünün ana rengi ile çizilen giysinin rengi görüntüden ölçülür (model sorulmaz, para harcamaz). Görme modeli renk kaymasını
   görmüyor: 26 Aralık 2026'da rastgele 120 üründe gri ceketin kahve, kırmızı sweatshirt'ün turuncu çizildiğini söylemedi.
   Girdi: { data (RGBA), width, height }. Desenli üründe ve küçük parçada karar verilmez (null). */
const lab = (r, g, b) => { const f = v => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; }, h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const R = f(r), G = f(g), B = f(b), x = h((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = h(0.2126 * R + 0.7152 * G + 0.0722 * B), z = h((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const uzak = (a, b) => Math.hypot((a[0] - b[0]) * 0.5, a[1] - b[1], a[2] - b[2]);
// Bölgedeki renk öbekleri, büyükten küçüğe: [{ c: Lab, pay }]
function obek(p, [x0, x1, y0, y1], at) {
  const L = [], adim = Math.max(1, Math.round(p.width / 170));
  for (let y = Math.round(p.height * y0); y < p.height * y1; y += adim) for (let x = Math.round(p.width * x0); x < p.width * x1; x += adim) { const i = (y * p.width + x) * 4, c = lab(p.data[i], p.data[i + 1], p.data[i + 2]); if (!at || !at(c)) L.push(c); }
  const S = [], n = L.length; let kalan = L;
  while (kalan.length > n * 0.06 && S.length < 5) {
    const H = new Map(); for (const c of kalan) { const k = Math.round(c[0] / 10) + "," + Math.round(c[1] / 6) + "," + Math.round(c[2] / 6); H.set(k, (H.get(k) || 0) + 1); }
    const [k] = [...H].sort((a, b) => b[1] - a[1])[0].map(String); let m = k.split(",").map((v, i) => v * (i ? 6 : 10));
    for (let t = 0; t < 3; t++) { const y = kalan.filter(c => uzak(c, m) < 13); if (!y.length) break; m = [0, 1, 2].map(i => y.reduce((a, c) => a + c[i], 0) / y.length); }
    const ic = kalan.filter(c => uzak(c, m) < 13); if (!ic.length) break; S.push({ c: m, pay: ic.length / n }); kalan = kalan.filter(c => uzak(c, m) >= 13);
  }
  return Object.assign(S.sort((a, b) => b.pay - a.pay), { n });
}
const beyaz = c => c[0] > 96 && Math.hypot(c[1], c[2]) < 3;
// [üründe bakılacak yer, görselde bakılacak yer] (oran); görselin yeri kontrol.js YER ile kesilmiş hâlinde
const YER = { ust: [[0.3, 0.7, 0.42, 0.85], [0.38, 0.62, 0.34, 0.68]], alt: [[0.15, 0.85, 0.12, 0.6], [0.34, 0.66, 0.08, 0.3]], tek: [[0.3, 0.7, 0.35, 0.75], [0.38, 0.62, 0.28, 0.5]], dis: [[0.05, 0.95, 0.25, 0.85], [0.2, 0.8, 0.06, 0.5]], ceket: [[0.05, 0.95, 0.25, 0.85], [0.2, 0.8, 0.1, 0.7]] };
function kirp(p) { // beyaz kenarlar atılır
  let a = p.width, b = 0, c = p.height, d = 0; for (let y = 0; y < p.height; y += 2) for (let x = 0; x < p.width; x += 2) { const i = (y * p.width + x) * 4; if (p.data[i] < 246 || p.data[i + 1] < 246 || p.data[i + 2] < 246) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } }
  if (b - a < 60 || d - c < 60) return p; const w = b - a, h = d - c, o = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) o.set(p.data.subarray(((y + c) * p.width + a) * 4, ((y + c) * p.width + a + w) * 4), y * w * 4); return { data: o, width: w, height: h };
}
/* Döner: null (ölçülemedi) | { d: renk uzaklığı, dl: açıklık farkı, u, g } */
export function renkOlc(urun, gorsel, rol) {
  const y = YER[rol]; if (!y) return null;
  const a = kirp(urun), g = kirp(gorsel); let U = obek(a, y[0], beyaz); const alan = obek(a, y[0]).n; if (U.n < alan * 0.35) U = obek(a, y[0]);   // ürün beyazsa
  if (!U.length || U[0].pay < 0.6) return null;
  const G = obek(g, y[1]).filter(s => s.pay > (rol === "dis" || rol === "ceket" ? 0.1 : 0.25)); if (!G.length) return null;
  const s = G.map(k => ({ d: Math.hypot(k.c[1] - U[0].c[1], k.c[2] - U[0].c[2]), dl: k.c[0] - U[0].c[0], g: k.c })).sort((p, q) => Math.hypot(p.d, p.dl / 2) - Math.hypot(q.d, q.dl / 2))[0];
  return { ...s, u: U[0].c, pay: U[0].pay };
}
// Renk kaymış mı: canlı renkte pay daha geniş. Açıklık çok farklıysa bakılan yer giysi değildir (kısa şortta bacak), karar verilmez
export const kaydi = r => !!r && Math.abs(r.dl) < 45 && r.d > 11.5 + 0.04 * Math.hypot(r.u[1], r.u[2]);
/* Yalnız günün kombininde: ton aynı, açıklık farklı (2 Ocak 2027: açık gri pantolon koyu gri çizildi, fark 24, onaylandı). Eldeki 123 ölçümde fark 11'inde 14'ü aşıyor,
   çoğu gözle de farklı (antrasit jean siyah, gri ceket bej). Kişinin Mankende / Kendinde gör'ünde kullanılmaz: yeniden çizim masrafı artmasın. */
export const acikKoyu = r => !!r && Math.abs(r.dl) > 14 && Math.abs(r.dl) < 45;
/* Ayakkabı: görselin tamamında ayakların olduğu şerit, arka plandan ayrılarak ölçülür. urun: panodaki hücre (beyaz zemin), gorsel: çizilen görselin tamamı.
   27 Aralık 2026, 8 görsel: tutan 7'sinde uzaklık en çok 5, siyaha yakın kahve botun kızıl çizildiği görselde 8,5. Açık renk ayakkabıda karar verilmez.
   Şeridin üstüne geniş paça girince renk karışıyor (29 Aralık 2026: gri kahve loafer kızıl kahve çizildi, 5,9 ölçüldü); alt şerit de ayrıca ölçülür: o görselde 9,9, tutan 3'ünde en çok 2,7. */
export function ayakKaydi(urun, gorsel) {
  const orta = l => [0, 1, 2].map(i => l.map(c => c[i]).sort((a, b) => a - b)[l.length >> 1]), topla = (p, x0, x1, y0, y1) => { const l = [], a = Math.max(1, Math.round(p.width / 250));
    for (let y = Math.round(p.height * y0); y < p.height * y1; y += a) for (let x = Math.round(p.width * x0); x < p.width * x1; x += a) { const i = (y * p.width + x) * 4; l.push(lab(p.data[i], p.data[i + 1], p.data[i + 2])); } return l; };
  const T = topla(urun, 0, 1, 0, 1), U = T.filter(c => c[0] < 85), B = orta(topla(gorsel, 0, 0.15, 0.8, 0.9)), u = orta(U);
  if (U.length < T.length * 0.04 || u[0] > 65) return false;
  return [0.905, 0.925].some(y => { const S = topla(gorsel, 0.3, 0.7, y, 0.955), A = S.filter(c => c[0] < B[0] - 28 || Math.hypot(c[1] - B[1], c[2] - B[2]) > 9); if (A.length < S.length * 0.1) return false; const a = orta(A);
    return Math.hypot(a[1] - u[1], a[2] - u[2]) > 7 + 0.04 * Math.hypot(u[1], u[2]) || Math.abs(a[0] - u[0]) > 28; });
}
