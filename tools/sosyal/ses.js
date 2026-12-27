/* Videonun müziği: kodla üretilen kısa, sakin bir döngü. Hazır şarkı kullanılmaz (telif yok). 44,1 kHz, tek kanal WAV. */
"use strict";
const fs = require("fs");
const VURUS = 60 / 104;   // saniye; videonun kesmeleri de buna göredir (tasarim.js)
module.exports = function ses(dosya, sure, tohum = 1) {
  const H = 44100, N = Math.round(sure * H), a = new Float64Array(N), vurus = VURUS;
  let r = tohum * 7919 + 1; const rast = () => (r = (r * 16807) % 2147483647) / 2147483647 * 2 - 1;
  const ekle = (t, uz, f) => { const b = Math.round(t * H), n = Math.round(uz * H); for (let i = 0; i < n && b + i < N; i++) if (b + i >= 0) a[b + i] += f(i / H, i / n); };
  // Am7 · Fmaj7 · C · G: yumuşak akor, kök bas, hafif davul
  const AKOR = [[220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 261.63, 329.63, 392], [196, 246.94, 293.66, 392]];
  for (let v = 0, t = 0; t < sure; v++, t = v * vurus) {
    if (v % 4 === 0) { const A = AKOR[(v / 4 + tohum) % 4 | 0], uz = vurus * 4;
      A.forEach((f, i) => ekle(t + i * 0.018, uz, (s, o) => 0.05 * Math.exp(-s * 1.1) * (1 - o) * (Math.sin(2 * Math.PI * f * s) + 0.35 * Math.sin(4 * Math.PI * f * s) * Math.exp(-s * 4))));
      [0, 1.5, 2.5].forEach(k => ekle(t + k * vurus, vurus, (s, o) => 0.17 * Math.min(1, s * 200) * Math.exp(-s * 3.5) * (1 - o) * Math.sin(2 * Math.PI * A[0] / 2 * s))); }
    if (v % 2 === 0) ekle(t, 0.28, (s, o) => 0.42 * Math.exp(-s * 13) * (1 - o) * Math.sin(2 * Math.PI * (48 * s + 5 * (1 - Math.exp(-s * 28)))));
    else ekle(t, 0.16, (s, o) => 0.09 * Math.exp(-s * 24) * (1 - o) * rast());
    for (const k of [0, 0.5]) { let on = 0; ekle(t + k * vurus, 0.05, s => { const x = rast(), y = x - on; on = x; return 0.028 * Math.exp(-s * 90) * y; }); }
  }
  let enb = 0; for (let i = 0; i < N; i++) enb = Math.max(enb, Math.abs(a[i]));
  const b = Buffer.alloc(44 + N * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + N * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(H, 24); b.writeUInt32LE(H * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) { const s = i / H, k = Math.min(1, s / 0.05, (sure - s) / 0.9); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a[i] / enb * 0.7 * k)) * 32767), 44 + i * 2); }
  fs.writeFileSync(dosya, b);
};
module.exports.VURUS = VURUS;
