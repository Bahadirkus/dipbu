/* Okumanın kendi denetimi (last-run.json "izle"): hangi mağaza bozuldu, hangi ürün türü tanınmadı. Yalnızca sayar; hiçbir ürünü eklemez, gizlemez.
   api/izleme.js bunu ana daldan okur: bozulan mağaza için bir kez, tanınmayan türler için haftada bir bildirim gönderir; yönetim sayfası da gösterir.
     m.<mağaza>.s : sorunsuz son 14 okumadaki ürün sayısı (olağan sayı = ortancası)
     m.<mağaza>.d : süren sorun { ne: okunamadi | gizli | azaldi, t: başladığı an, n: şimdiki sayı, once: olağan sayı }
                    (azaldi yalnız küçük mağazada; 100 ve daha çok ürünün birden azalmasını pencere.js "azalan" haber verir, iki bildirim gitmesin)
     t : { n: atlanan ürün, l: [[mağaza, mağazanın türü, adet, örnek ürün, önerilen kategori]] } */
"use strict";
const EN = 14, GUN = 864e5, ortanca = l => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const T = {};   // mağaza → { a: atlanan (tür yolu → { n, ad }), b: tanınan (tür yolu → { kategori: adet }) }
const yolAd = pt => (pt || []).join(" > ").slice(0, 120);
const basla = s => { T[s] = { a: {}, b: {} }; };   // yeniden okunan mağaza iki kez sayılmaz
function atlandi(s, pt, n) { const o = (T[s] = T[s] || { a: {}, b: {} }).a, k = yolAd(pt), x = o[k] = o[k] || { n: 0, ad: String(n || "").slice(0, 60) }; x.n++; }
function tanindi(s, pt, p) { const o = (T[s] = T[s] || { a: {}, b: {} }).b, k = yolAd(pt), x = o[k] = o[k] || {}; x[p] = (x[p] || 0) + 1; }
/* Öneri: aynı mağazanın aynı türdeki, adından tanınan ürünleri en az 5 tane ve %80'i tek kategorideyse o kategori; yoksa boş (tahmin yazılmaz) */
function oneri(s, k) { const x = ((T[s] || {}).b || {})[k] || {}, l = Object.entries(x).sort((a, b) => b[1] - a[1]), n = l.reduce((a, e) => a + e[1], 0); return n >= 5 && l[0][1] >= n * .8 ? l[0][0] : ""; }
function tanimsiz() {
  const l = []; let n = 0;
  for (const s in T) for (const [k, x] of Object.entries(T[s].a)) { n += x.n; if (x.n >= 3) l.push([s, k, x.n, x.ad, oneri(s, k)]); }
  return { n, l: l.sort((a, b) => b[2] - a[2]).slice(0, 30) };
}
// okunan: [{ store, n: katalogdaki ürün, hata, gizli }] · onceki: bir önceki "izle"
function guncelle(okunan, onceki, at) {
  const M = (onceki && onceki.m) || {}, m = {}, t = Date.parse(at);
  for (const o of okunan) {
    const e = M[o.store] || {}, s = (e.s || []).slice(), once = ortanca(s), x = m[o.store] = { s };
    if (o.hata) x.k = (e.k || 0) + 1;
    let ne = o.hata ? (x.k >= 2 ? "okunamadi" : "") : o.gizli ? "gizli" : s.length >= 3 && once >= 20 && o.n < once / 2 && once - o.n < 100 ? "azaldi" : "";
    if (o.hata && !ne && e.d) ne = e.d.ne;   // süren sorun tek okuma hatasıyla kapanmış sayılmaz
    if (ne === "azaldi" && e.d && e.d.ne === ne && t - Date.parse(e.d.t) > 14 * GUN) { ne = ""; s.length = 0; }   // iki haftadır böyleyse yeni olağan sayı budur
    if (ne) x.d = { ne, t: e.d && e.d.ne === ne ? e.d.t : at, n: o.n || 0, once };
    else if (!o.hata) { s.push(o.n || 0); while (s.length > EN) s.shift(); }
  }
  return { m, t: tanimsiz() };
}
module.exports = { basla, atlandi, tanindi, tanimsiz, guncelle, ortanca };
