/* Görsel kontrolü için kesme: çizilen görselin bir bölümü ya da panodaki bir ürün hücresi 504x640 beyaz kutuya sığdırılır. Saf JavaScript:
   Cloudflare Images'ın aylık küçültme hakkından harcamaz (her görselde ürün başına iki küçültme ederdi). Görseller { width, height, data: RGBA }. */
import { decode, encode } from "./jpeg.js";
export const coz = b => decode(b, { useTArray: true });
export const EN = 504, BOY = 640;
export function kes(a, x0, y0, w, h) {
  const o = Math.min(EN / w, BOY / h), W = Math.max(1, Math.round(w * o)), H = Math.max(1, Math.round(h * o)), sx = (EN - W) >> 1, sy = (BOY - H) >> 1, d = new Uint8Array(EN * BOY * 4).fill(255), A = a.data, X = a.width - 1, Y = a.height - 1;
  for (let y = 0; y < H; y++) { const v = Math.max(0, Math.min(Y, y0 + (y + .5) / o - .5)), v0 = Math.floor(v), v1 = Math.min(Y, v0 + 1), fy = v - v0;
    for (let x = 0; x < W; x++) { const u = Math.max(0, Math.min(X, x0 + (x + .5) / o - .5)), u0 = Math.floor(u), u1 = Math.min(X, u0 + 1), fx = u - u0, k = ((sy + y) * EN + sx + x) * 4, p = (v0 * a.width + u0) * 4, q = (v0 * a.width + u1) * 4, r = (v1 * a.width + u0) * 4, s = (v1 * a.width + u1) * 4;
      for (let c = 0; c < 3; c++) d[k + c] = (A[p + c] * (1 - fx) + A[q + c] * fx) * (1 - fy) + (A[r + c] * (1 - fx) + A[s + c] * fx) * fy; } }
  const px = { data: d, width: EN, height: BOY }; return { px, get jpeg() { const v = encode(px, 90).data; Object.defineProperty(this, "jpeg", { value: v }); return v; } };
}
// [üst, alt, yan] oranları (kontrol.js yer): çizilen görselde parçanın yeri
export const bolge = (a, [us, al, ya]) => kes(a, Math.round(a.width * ya), Math.round(a.height * us), Math.round(a.width * (1 - 2 * ya)), Math.round(a.height * (1 - us - al)));
