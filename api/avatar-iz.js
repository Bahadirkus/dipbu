/* Üst giysideki dikey iz (29 Aralık 2026). Görsel modeli (klein 9B avatarda, 4B Kendinde gör'de) pantolonun üzerine sarkan üstte pantolonun ön
   dikişini sürdürüyor: giysinin alt yarısında, gövdenin tam ortasında, etek ucuna kadar inen, bir yanı açık bir yanı koyu keskin bir basamak. Üstü
   pantolonun içinde çizilen avatarda yok; tarif değişikliği azalttı ama bitirmedi, çıktı ölçüsü etkilemedi. Burada yalnız o basamak alınır, ton farkı iki
   yana yayılır: kumaşın dokusu, örgüsü ve gölgesi kalır. Yüze, kollara, pantolona ve zemine dokunulmaz. İki yanı ayrı renk olan ya da yukarıdan
   başlayan çizgi (fermuar, patlet, iki renkli tasarım) iz sayılmaz. Saf JavaScript: model çağrısı ve görsel dönüşümü yok, ücretsiz. */
import { decode, encode } from "./jpeg.js";
const EN_AZ = .055;      // iki yan arasındaki en küçük basamak (tona oranla)
const EN_COK = .8;

// O ({ width, height, data: RGBA }) yerinde değişir. Döner: düzeltilen satır sayısı (0: iz yok)
export function izSil(O) {
  const { width: W, height: H, data: v } = O, b = H / 1344, px = n => Math.max(1, Math.round(n * b)), cx = W >> 1, G = px(64), en = 2 * G + 1, x0 = cx - G, Y0 = Math.round(H * .36), n = Math.round(H * .57) - Y0;
  if (x0 < 0 || x0 + en > W) return 0;
  // Satır kuşağı (±r) başına, sütun toplamları: [y][c][x]
  const T = [0, 1, 2].map(c => { const t = new Float64Array((n + 1) * (en + 1)); for (let y = 0; y < n; y++) { let s = 0; for (let x = 0; x < en; x++) { s += v[((Y0 + y) * W + x0 + x) * 4 + c]; t[(y + 1) * (en + 1) + x + 1] = t[y * (en + 1) + x + 1] + s; } } return t; });
  const ort = (c, xa, xs, ya, ys) => { const t = T[c], w = en + 1; return (t[ys * w + xs] - t[ya * w + xs] - t[ys * w + xa] + t[ya * w + xa]) / ((xs - xa) * (ys - ya)); };
  // Üstün etek ucu: orta kuşağın rengi üst taraftakinden kalıcı olarak ayrılınca pantolon başlar. Bulunamazsa (elbise, uzun kaban) dokunulmaz
  const k = px(6), E0 = G - px(34), E1 = G + px(34), ust = [0, 1, 2].map(c => ort(c, E0, E1, 0, px(90))); let son = 0;
  const uzak = (y, r) => [0, 1, 2].reduce((t, c) => t + Math.abs(ort(c, E0, E1, y, Math.min(n, y + k)) - r[c]), 0) / (r[0] + r[1] + r[2] + 30);
  for (let y = px(90); y < n - 3 * k && !son; y++) { const r = [0, 1, 2].map(c => ort(c, E0, E1, Math.max(0, y - px(40)), y - 1)); if (uzak(y, r) > .17 && uzak(y + k, r) > .17 && uzak(y + 2 * k, r) > .17) son = y; }
  if (!son) return 0;
  son -= px(2);
  // Basamak: iki yanın farkından olağan eğim düşülür
  const g = px(9), R = px(7), B = px(18), bas = (c, x, ya, ys) => ort(c, x + 2, x + 2 + g, ya, ys) - ort(c, x - 1 - g, x - 1, ya, ys) - (ort(c, x + 2 + g, x + 2 + 2 * g, ya, ys) - ort(c, x + 2, x + 2 + g, ya, ys) + ort(c, x - 1 - g, x - 1, ya, ys) - ort(c, x - 1 - 2 * g, x - 1 - g, ya, ys)) / 2;
  const yer = new Int16Array(n).fill(-1);
  for (let y = 0; y < son; y++) {
    const ya = Math.max(0, y - R), ys = Math.min(son, y + R + 1); let iyi = 0;
    for (let x = G - B; x <= G + B; x++) { const e = Math.abs(bas(0, x, ya, ys) + bas(1, x, ya, ys) + bas(2, x, ya, ys)); if (e > iyi) { iyi = e; yer[y] = x; } }
    if (iyi / (ust[0] + ust[1] + ust[2] + 30) < EN_AZ) yer[y] = -1;
  }
  // Etek ucundan yukarı doğru kesintisiz çizgi
  let s = son - 1; while (s >= 0 && yer[s] < 0 && son - s < px(16)) s--;
  if (s < 0 || yer[s] < 0) return 0;
  let a = s, bos = 0; const yon = Math.sign(bas(1, yer[s], Math.max(0, s - R), s + 1));
  for (let y = s; y >= 0 && bos <= px(8); y--) if (yer[y] >= 0 && Math.abs(yer[y] - yer[a]) <= 6 * b && Math.sign(bas(1, yer[y], Math.max(0, y - R), Math.min(son, y + R + 1))) === yon) { a = y; bos = 0; } else { bos++; }
  if (s - a < px(20) || a < px(40)) return 0;
  const oran = [0, 1, 2].map(c => { const m = [[], []]; for (let y = a; y <= s; y += 4) if (yer[y] >= 0) { m[0].push(bas(c, yer[y], Math.max(0, y - R), Math.min(son, y + R + 1))); m[1].push(ort(c, E0, E1, y, y + 1)); } const t = m.map(l => l.reduce((p, q) => p + q, 0)); return t[0] / (t[1] + 8 * m[1].length); });
  const buyuk = Math.max(...oran.map(Math.abs)), kucuk = Math.min(...oran.map(t => t * yon));
  if (buyuk > EN_COK || (buyuk > .2 && kucuk < buyuk * .3)) return 0;   // iki yan ayrı renk: ürünün kendisi
  const yum = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, r2 = px(4), X = new Float32Array(son), S = new Float32Array(son * en * 3), D = [];
  for (let y = a; y < son; y++) if (yer[y] < 0 || y > s || Math.abs(yer[y] - (y > a ? yer[y - 1] : yer[y])) > 6 * b) yer[y] = yer[y - 1];
  for (let y = a; y < son; y++) { let t = 0, m = 0; for (let q = Math.max(a, y - 2); q <= Math.min(son - 1, y + 2); q++) { t += yer[q]; m++; } X[y] = t / m; }
  for (let y = a; y < son; y++) D.push([0, 1, 2].map(c => bas(c, yer[y], Math.max(0, y - r2), Math.min(son, y + r2 + 1)) * Math.min(1, (y - a + 1) / (12 * b))));
  for (let y = a; y < son; y++) for (let x = 0; x < en; x++) { const u = yum(x / (en - 1)) - yum((x - X[y] - .5) / (2 * b) + .5), i = ((Y0 + y) * W + x0 + x) * 4; for (let c = 0; c < 3; c++) S[(y * en + x) * 3 + c] = v[i + c] + D[y - a][c] * u; }
  // Basamağın yerinden kalan ince çizgi: çevredeki dokudan (örgü çubukları gibi) belirgin olanı alınır
  const d = px(5), kal = [];
  for (let y = a; y < son; y++) {
    const ya = Math.max(a, y - r2), ys = Math.min(son - 1, y + r2), xo = Math.round(X[y]), f = Math.min(1, (y - a + 1) / (12 * b));
    for (let c = 0; c < 3; c++) {
      const m = new Float32Array(en); for (let q = ya; q <= ys; q++) for (let x = 0; x < en; x++) m[x] += S[(q * en + x) * 3 + c] / (ys - ya + 1);
      const sap = x => { let l = 0, r = 0; for (let j = 0; j < d; j++) { l += m[x - d - j]; r += m[x + d + j]; } return z => (l * (.5 - z / (3 * d)) + r * (.5 + z / (3 * d))) / d; };
      const doku = []; for (const o of [-1, 1]) for (let j = 3; j <= 5; j++) { const x = xo + o * j * d, h = sap(x); for (let z = -1; z <= 1; z++) doku.push(Math.abs(m[x + z] - h(z))); }
      const es = doku.sort((p, q) => p - q)[Math.floor(doku.length * .7)] * 1.2, h = sap(xo);
      for (let z = -d + 1; z < d; z++) { const t = m[xo + z] - h(z); kal.push([(y * en + xo + z) * 3 + c, f * Math.sign(t) * Math.max(0, Math.abs(t) - es) * Math.min(1, (d - Math.abs(z)) / 2)]); }
    }
  }
  for (const [i, t] of kal) S[i] -= t;
  for (let y = a; y < son; y++) for (let x = 0; x < en; x++) for (let c = 0; c < 3; c++) v[((Y0 + y) * W + x0 + x) * 4 + c] = Math.max(0, Math.min(255, Math.round(S[(y * en + x) * 3 + c])));
  return son - a;
}
// JPEG baytı alır, JPEG baytı döner. Bir şey ters giderse ya da iz yoksa görsel olduğu gibi kalır
export function izsiz(veri) {
  try { const O = decode(veri), n = izSil(O); return n ? encode({ width: O.width, height: O.height, data: O.data }, 92).data : veri; } catch (e) { return veri; }
}
