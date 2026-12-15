#!/usr/bin/env node
/* Feed tazelik kontrolü: ETag'ler bir öncekiyle aynıysa ağır yayın adımları atlanmalı.
   run.js'teki kararla birebir aynı ifadeyi dener. */
"use strict";
const imza = x => x.etag || x.lm || "";
function ayniMi(yeni, eski, zorla) {
  const okunan = yeni.filter(x => x.ok);
  const a = okunan.map(x => x.store + "=" + imza(x)).join(" ");
  const b = eski.filter(x => x.ok).map(x => x.store + "=" + imza(x)).join(" ");
  const kimlikTam = okunan.length > 0 && okunan.every(x => imza(x));
  return !zorla && kimlikTam && a === b;
}
const A = [{ store: "koton", ok: true, etag: "x1" }, { store: "gap", ok: true, etag: "y1" }];
const B = [{ store: "koton", ok: true, etag: "x2" }, { store: "gap", ok: true, etag: "y1" }];
const C = [{ store: "koton", ok: true, etag: "" }, { store: "gap", ok: true, etag: "" }];
const L = [{ store: "koton", ok: true, etag: "", lm: "Tue, 15 Dec 2026 09:06" }, { store: "gap", ok: true, etag: "", lm: "Tue, 15 Dec 2026 09:17" }];
const D = [{ store: "koton", ok: true, etag: "x1" }, { store: "gap", ok: false, etag: "" }];
const testler = [
  ["hiçbir feed yenilenmemiş: atlanır", ayniMi(A, A, 0), true],
  ["bir feed yenilenmiş: çalışır", ayniMi(B, A, 0), false],
  ["elle tetiklenen çalışma: her zaman çalışır", ayniMi(A, A, 1), false],
  ["ETag başlığı yok: çalışır (yanlışlıkla sonsuza kadar atlamamak için)", ayniMi(C, C, 0), false],
  ["ETag yok ama Last-Modified var: atlanır", ayniMi(L, L, 0), true],
  ["hiçbir feed okunamadı: çalışır", ayniMi([], A, 0), false],
  ["okunamayan feed karşılaştırmayı bozmaz", ayniMi(D, D, 0), true],
];
let hata = 0;
for (const [ad, sonuc, beklenen] of testler) {
  if (sonuc !== beklenen) { hata++; console.log("HATA  " + ad + " → " + sonuc + " (beklenen " + beklenen + ")"); }
  else console.log("geçti " + ad);
}
console.log(hata ? hata + " test başarısız" : "hepsi geçti (" + testler.length + ")");
process.exit(hata ? 1 : 0);
