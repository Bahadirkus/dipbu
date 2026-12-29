/* Kendinde gör: her görselde aynı kişi (22 Aralık 2026). Görsel modeli avatarın yüzünü her seferinde yeniden çiziyor: 6 avatar × 8 kombin × 3
   tohumda yüzün avatara benzerliği ortalama 0,69, en kötü 0,18; gözlük bazen kayboluyor. Baş ise çıktıda neredeyse aynı yerde ve boyda (±%4,
   ±10 piksel). Bu yüzden avatarın yüzü, çıktıdaki yüzün üstüne hizalanıp yumuşak kenarla geri konur. Saç, boyun ve kıyafet çıktıdan kalır.
   Saf JavaScript: görsel dönüşümü ya da model çağrısı yok, görsel başına ücret değişmez. Hizalanamazsa görsele dokunulmaz.
   Ölçüm aracı: tools/avatar-olcum (tur13.py, nakil.mjs). Görseller { width, height, data: RGBA }. */
import { decode, encode } from "./jpeg.js";
import { izSil } from "./avatar-iz.js";
const BAS_BOY = 7.5;      // avatar tarifindeki oran: boy / baş
const ESIK = 0.6;        // en düşük benzeşim (NCC); altında yüz değişmez

// En-boy oranı 3:4 olan avatarı çıktı boyuna getirir (ikili doğrusal)
function boyutla(a, w, h) {
  if (a.width === w && a.height === h) return a;
  const o = Math.max(w / a.width, h / a.height), kx = (a.width - w / o) / 2, ky = (a.height - h / o) / 2, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) ornek(a, kx + (x + .5) / o - .5, ky + (y + .5) / o - .5, d, k);
  return { width: w, height: h, data: d };
}
function ornek(a, x, y, d, k) {
  const W = a.width, x0 = Math.max(0, Math.min(W - 2, Math.floor(x))), y0 = Math.max(0, Math.min(a.height - 2, Math.floor(y))), fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0)), i = (y0 * W + x0) * 4, v = a.data;
  for (let c = 0; c < 3; c++) d[k + c] = (v[i + c] * (1 - fx) + v[i + 4 + c] * fx) * (1 - fy) + (v[i + W * 4 + c] * (1 - fx) + v[i + W * 4 + 4 + c] * fx) * fy;
  d[k + 3] = 255;
}
// Avatarda baş: düz zeminden ayrılan ilk ve son satır (boy), başın orta çizgisi. Döner: { x, y, h } (h: baş boyu); bulunamazsa null
export function basYeri(a) {
  const { width: W, height: H, data: v } = a, z = [0, 0, 0], n = W * 8;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) z[c] += v[i * 4 + c] / n;
  const dolu = (x, y) => { const i = (y * W + x) * 4; return Math.abs(v[i] - z[0]) + Math.abs(v[i + 1] - z[1]) + Math.abs(v[i + 2] - z[2]) > 60; };
  const x0 = Math.round(W / 2 - H * .1), x1 = Math.round(W / 2 + H * .1); let y0 = -1, y1 = -1;
  for (let y = 0; y < H; y++) { let s = 0; for (let x = x0; x < x1; x++) if (dolu(x, y)) s++; if (s > 8) { if (y0 < 0) y0 = y; y1 = y; } }
  const h = (y1 - y0) / BAS_BOY; if (y0 < 2 || h < H * .08 || h > H * .15) return null;
  let sol = -1, sag = -1;
  for (let x = Math.round(W / 2 - H * .15); x < W / 2 + H * .15; x++) { let s = 0; for (let y = y0; y < y0 + h; y++) if (dolu(x, y)) s++; if (s > h * .25) { if (sol < 0) sol = x; sag = x; } }
  if (sol < 0) return null;
  const x = (sol + sag) / 2; return Math.abs(x - W / 2) > H * .05 ? null : { x, y: y0, h };
}
const gri = (a, x0, y0, w, h, adim) => {   // adim x adim ortalama
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let j = 0; j < adim; j++) for (let i = 0; i < adim; i++) { const X = Math.max(0, Math.min(a.width - 1, x0 + x * adim + i)), Y = Math.max(0, Math.min(a.height - 1, y0 + y * adim + j)), k = (Y * a.width + X) * 4; t += a.data[k] * .3 + a.data[k + 1] * .59 + a.data[k + 2] * .11; } g[y * w + x] = t / (adim * adim); }
  return g;
};
// Avatarın yüz yaması (merkez cx,cy; yarı boy rx,ry) s ölçeğinde çıktının (cx+dx, cy+dy) noktasına en çok nerede benziyor
function ara(A, O, y, adim, ayarlar, mx, my, dx0, dy0) {
  const rx = y.h * .28, ry = y.h * .34, cx = y.x, cy = y.y + y.h * .58, w = Math.floor(2 * rx / adim), h = Math.floor(2 * ry / adim), px = { data: new Uint8ClampedArray(4) };
  const ox = Math.round(cx + dx0 - mx - rx), oy = Math.round(cy + dy0 - my - ry), nx = Math.floor(2 * mx / adim) + 1, ny = Math.floor(2 * my / adim) + 1, gw = w + nx, G = gri(O, ox, oy, gw, h + ny, adim);
  // Yalnızca elipsin içi (yüz): köşelerdeki yaka, kapüşon ve zemin hizalamayı bozuyordu
  const I = [], J = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (Math.hypot((i + .5) / w * 2 - 1, (j + .5) / h * 2 - 1) < 1) { I.push(i); J.push(j); }
  const n = I.length, T = new Float32Array(n), K = Int32Array.from(I, (i, q) => J[q] * gw + i);
  let en = { p: -2, v: -2 };   // p: baş boyu neredeyse hiç değişmez (0,97–1,04); uç ölçek ancak çok daha iyi benziyorsa seçilir
  for (const [s, r] of ayarlar) {   // ölçek ve baş eğimi (radyan)
    let o = 0, k2 = 0; const C = Math.cos(r) / s, S = Math.sin(r) / s;
    for (let q = 0; q < n; q++) { const i = I[q], j = J[q]; const u = (i + .5) * adim - rx, t = (j + .5) * adim - ry; ornek(A, cx + u * C + t * S, cy - u * S + t * C, px.data, 0); const g = px.data[0] * .3 + px.data[1] * .59 + px.data[2] * .11; T[q] = g; o += g; }
    o /= n; for (let i = 0; i < n; i++) { T[i] -= o; k2 += T[i] * T[i]; }
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      let st = 0, sg = 0, gg = 0;
      for (let q = 0, p = b * gw + a; q < n; q++) { const g = G[p + K[q]]; st += T[q] * g; sg += g; gg += g * g; }
      const v = st / Math.sqrt(k2 * Math.max(1, gg - sg * sg / n)), p = v - 5 * (s - 1) * (s - 1) - r * r; if (p > en.p) en = { p, v, s, r, dx: ox + a * adim - (cx - rx), dy: oy + b * adim - (cy - ry) };
    }
  }
  return en;
}
// O yerinde değişir. Döner { ok, v, s, r, dx, dy }
export function nakil(A, O) {
  A = boyutla(A, O.width, O.height);
  const y = basYeri(A); if (!y) return { ok: false, neden: "bas" };
  const carp = (L, M) => L.flatMap(s => M.map(r => [s, r]));
  let e = ara(A, O, y, 4, carp([.92, .95, .98, 1.01, 1.04, 1.07], [-.1, -.05, 0, .05, .1]), 24, 24, 0, -4);
  if (e.v > .4) e = ara(A, O, y, 2, carp([e.s - .015, e.s, e.s + .015], [e.r - .025, e.r, e.r + .025]), 4, 4, e.dx, e.dy);
  if (e.v > .4) e = ara(A, O, y, 1, carp([e.s - .007, e.s, e.s + .007], [e.r - .012, e.r, e.r + .012]), 2, 2, e.dx, e.dy);
  if (e.v < ESIK) return Object.assign(e, { ok: false, neden: "benzemez" });
  const cx = y.x, cy = y.y + y.h * .6, ry = y.h * .4 * e.s, rx = y.h * .33 * e.s, W = O.width, merkezY = y.y + y.h * .58, C = Math.cos(e.r), S = Math.sin(e.r), X = cx + e.dx - (cy - merkezY) * e.s * S, Y = merkezY + e.dy + (cy - merkezY) * e.s * C;
  const x0 = Math.max(0, Math.floor(X - rx)), x1 = Math.min(W - 1, Math.ceil(X + rx)), y0 = Math.max(0, Math.floor(Y - ry)), y1 = Math.min(O.height - 1, Math.ceil(Y + ry)), w = x1 - x0 + 1, h = y1 - y0 + 1;
  const P = new Uint8ClampedArray(w * h * 4), M = new Float32Array(w * h), fo = [0, 0, 0], fp = [0, 0, 0]; let n = 0, k1 = 0, k2 = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, u = (x0 + i - X) * C + (y0 + j - Y) * S, t = (y0 + j - Y) * C - (x0 + i - X) * S, d = Math.hypot(u / rx, t / ry); if (d >= 1) continue;
    const a = Math.min(1, (1 - d) / .28); M[k] = a * a * (3 - 2 * a);
    ornek(A, cx + u / e.s, cy + t / e.s, P, k * 4);
    if (d < .8) { const q = ((y0 + j) * W + x0 + i) * 4; for (let c = 0; c < 3; c++) { fo[c] += O.data[q + c]; fp[c] += P[k * 4 + c]; } k1 += O.data[q + 1] ** 2; k2 += P[k * 4 + 1] ** 2; n++; }
  }
  for (let c = 0; c < 3; c++) { fo[c] /= n; fp[c] /= n; }   // ışık, ten rengi ve karşıtlık çıktıdakine uyar
  const kar = Math.max(.9, Math.min(1.25, Math.sqrt(Math.max(1, k1 / n - fo[1] ** 2) / Math.max(1, k2 / n - fp[1] ** 2))));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, a = M[k]; if (a) { const q = ((y0 + j) * W + x0 + i) * 4; for (let c = 0; c < 3; c++) O.data[q + c] = Math.max(0, Math.min(255, Math.round(O.data[q + c] * (1 - a) + ((P[k * 4 + c] - fp[c]) * kar + fo[c]) * a))); } }
  return Object.assign(e, { ok: true });
}
// avatar, cikti: JPEG baytları. Bir şey ters giderse çıktı olduğu gibi döner
export function yuzNakli(avatar, cikti) {
  try {
    const O = decode(cikti), iz = izSil(O), r = nakil(decode(avatar), O); if (!r.ok && !iz) return { veri: cikti, r };   // iz: üstün ortasındaki dikey iz (avatar-iz.js)
    return { veri: encode({ width: O.width, height: O.height, data: O.data }, 90).data, r };
  } catch (e) { return { veri: cikti, r: { ok: false, neden: String((e && e.message) || e).slice(0, 80) } }; }
}
