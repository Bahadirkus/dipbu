"use strict";
/* Liste sayfasından toplu sepet fiyatı (stores.json "listeSayfa"; iki mağaza).
   HATEMOĞLU ({adres, sayfa}): "İndirimli ürünler" listesi sayfa sayfa okunur. 24 Aralık 2026: 140 istekte, 4 dakikada 1.975 ürünün 1.971'i; rastgele 150 ürünün
   kendi sayfasıyla karşılaştırma: 150 aynı. Her okumada yapılır; gece ürün sayfaları da ayrıca okunur (stok yalnız orada yazıyor).
   SAAT&SAAT (site haritaları): Kategori, marka ve kampanya sayfaları "Sepette 500 TL indirim · 5.495 TL"
   tutarını ürün kartında yazıyor: bir istekte 12 ürün okunur. 24 Aralık 2026 ölçümü: 943 sayfadan 2.452 ürünümüz; rastgele 200 ürünün kendi
   sayfasıyla karşılaştırma: 199 aynı, 0 farklı, 1 okunamadı. robots.txt soru işaretli adresleri yasaklıyor, bu yüzden yalnız ilk sayfalar okunur;
   kalan ürünler tek tek okunur (beden-oku.js), sırası burada görülenlere göre kurulur.
   Kampanyayı "kesin" görünen ürünlere topluca uygulamak da denendi (24 Aralık 2026): benzerlerinin hepsinde kampanya olan 150 ürünün 8'inde yoktu.
   Bu yüzden görülmeyen tutar YAZILMAZ; benzerlik yalnız okuma sırasını belirler.
     - Gece bütün liste sayfaları, gündüz yalnız ürünlerimizi en az istekle kapsayanlar (D.ls[mağaza]) okunur.
     - Kart yalnız hesabı tutuyorsa kabul edilir: etiket eksi indirim = sepet tutarı. Tutmayan kart yok sayılır, ürün kendi sayfasından okunur.
     - Kayıt ürün sayfası okumasıyla aynı biçimdedir (durum.sp); fiyatın bizdekiyle aynı olduğu denetimi sepette.js'tedir. */
const sayi = v => +String(v).replace(/\./g, "").replace(",", ".") || 0;
function kartlar(h, origin) {
  const o = [], kok = origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), adr = new RegExp('href="(?:' + kok + ')?(/[^"?#]*-p-[^"?#]*)"');
  for (const p of String(h).split(/data-product-sku="/).slice(1)) {
    const u = (p.match(adr) || [])[1], s = p.split(/HEMEN&#x20;AL"|<\/form>/)[0].slice(0, 9000); if (!u) continue;
    const e = +(s.match(/data-price-amount="([\d.]+)" data-price-type="specialPrice"/) || s.match(/data-price-amount="([\d.]+)"/) || [])[1]; if (!(e > 0)) continue;
    if (!/Sepette [^<]{1,40} indirim</.test(s)) { o.push([origin + u, 0, e]); continue; }
    const m = s.match(/>\s*Sepette (%?)\s*([\d.,]+)\s*(?:TL)? indirim\s*<\/span>\s*<span[^>]*>\s*<span class="price">([\d.,]+) TL/); if (!m) continue;
    const b = sayi(m[3]), hesap = m[1] ? e * (1 - sayi(m[2]) / 100) : e - sayi(m[2]);
    if (b > 0 && b < e && Math.abs(hesap - b) < (m[1] ? 1 : 0.01)) o.push([origin + u, b, e]);
  }
  return o;
}
/* Hatemoğlu kartı: price-sell-vat etiket, price-numeric1 sepette ödenecek tutar */
function hatemogluKart(h, origin) {
  const o = [];
  for (const s of String(h).split(/data-toggle="product" data-id=/).slice(1)) {
    const u = (s.match(/href="(\/[^"?#]*-p-[^"?#]*)"/) || [])[1], e = sayi((s.match(/data-toggle="price-sell-vat">\s*([\d.,]+)/) || [])[1] || ""); if (!u || !(e > 0)) continue;
    if (!/price-numeric1/.test(s)) { o.push([origin + u, 0, e]); continue; }
    const m = s.match(/SEPETTE %(\d+) İNDİRİM[\s\S]{0,300}?data-toggle="price-numeric1">\s*([\d.,]+)/), b = m ? sayi(m[2]) : 0;
    if (b > 0 && b < e && Math.abs(e * (1 - m[1] / 100) - b) < 1) o.push([origin + u, b, e]);
  }
  return o;
}
/* Ürünleri en az sayfayla kapsayan liste (gündüz okuması); M: sayfa → [ürün adresleri] */
function kapsa(M) {
  const kalan = new Set([].concat(...M.values())), sec = [], L = [...M].map(([p, l]) => [p, new Set(l)]);
  while (kalan.size) {
    let en = null, n = 0; for (const x of L) { let k = 0; for (const u of x[1]) if (kalan.has(u)) k++; if (k > n) { n = k; en = x; } }
    if (!en) break; sec.push(en[0]); en[1].forEach(u => kalan.delete(u));
  }
  return sec;
}
/* Benzer ürünler: marka, kime, tür (adresin ürün kodundan önceki kısmı). Kampanyalar çoğunlukla bu kümelere geliyor: sıra bunun için, fiyat yazmak için DEĞİL. */
const kume = u => (String(u).match(/\/([^/]+?)-p-[^/]*$/) || [])[1] || "";
/* oku: (adres) → {st, body}; dur() doğruysa bırakılır. Dönüş: {istek, okunan, sepet, degisen, engel, kumeler: kampanyası değişen kümeler} */
async function listeOku(o) {
  const { cfg, aday, D, getir, izin, bekle, dk, tam, dur } = o, s = cfg.store, L = D.ls = D.ls || {}, U = D.sp, biz = new Map(aday.map(a => [a[0], a[3]]));
  const z = { istek: 0, okunan: 0, sepet: 0, degisen: 0, engel: "", kumeler: new Set(), u: new Set() }, SAYFALI = !Array.isArray(cfg.listeSayfa), KART = s === "hatemoglu" ? hatemogluKart : kartlar, origin = new URL(aday[0][0]).origin, M = new Map(), GOR = new Map();
  const al = async u => { if (!izin(new URL(u).pathname + new URL(u).search)) return null; const r = await getir(u); z.istek++; await bekle(); if ([401, 403, 406, 429, 503].includes(r.st)) z.engel = String(r.st); return r.st === 200 ? r.body : null; };
  let P = tam || SAYFALI ? [] : (L[s] || []).map(p => origin + p); const butun = !P.length;
  if (SAYFALI) P = Array.from({ length: 400 }, (_, i) => origin + cfg.listeSayfa.adres + (i ? "?" + cfg.listeSayfa.sayfa + "=" + (i + 1) : ""));
  else if (!P.length) for (const f of cfg.listeSayfa) { if (dur() || z.engel) break; const x = await al(origin + f); if (x) for (const m of x.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) if (m[1].startsWith(origin + "/") && !m[1].includes("?")) P.push(m[1]); }
  P = [...new Set(P)]; let bitti = true, ust = 0;
  for (const p of P) {
    if (z.engel || dur() || ust >= 15) { bitti = false; break; }
    const x = await al(p); if (x === null) { if (SAYFALI) break; ust++; continue; } ust = 0;
    const T = KART(x, origin); if (SAYFALI && !T.length) break;   // son sayfadan sonrası 404 ya da boş
    const K = T.filter(k => biz.has(k[0])); if (K.length) M.set(p, K.map(k => k[0]));
    for (const [u, b, e] of K) { const g = GOR.get(u); if (g === null) continue; if (g && (g[1] !== b || g[2] !== e)) { GOR.set(u, null); continue; } GOR.set(u, [dk(), b, e]); }   // iki listede farklı görünen ürün yazılmaz
  }
  for (const [u, g] of GOR) {
    if (!g) continue; const [t, b, e] = g, q = U[u]; if (q && q[5] === 0 && t - q[0] < 38 * 60) continue;   // kendi sayfası "stokta yok" demişti; liste stoğu yazmaz
    if (b && q && q[6] && Math.abs(q[2] - e) < 0.01 && t - q[0] < 38 * 60) continue;   // kendi sayfasına göre tutar çoklu alım kampanyasının; liste bunu yazmaz
    z.u.add(u); z.okunan++; if (b) z.sepet++;
    if (q ? Math.abs(q[1] - b) >= 0.01 || Math.abs(q[2] - e) >= 0.01 : b) z.degisen++;
    if (b && !(q && q[1])) z.kumeler.add(kume(u));
    U[u] = [t, b, e, biz.get(u), "", 1];
  }
  if (butun && !SAYFALI && bitti && M.size) L[s] = kapsa(M).map(p => p.slice(origin.length));
  return z;
}
/* Kümede sepette ucuz görülenlerin payı (0-1); en az 3 taze okuma yoksa 0,05: hiç bilinmeyen, "yok" bilinenden önce gelir */
function olasilik(U, simdiDk) {
  const K = {}; for (const u in U) { const e = U[u]; if (simdiDk - e[0] > 38 * 60) continue; const k = K[kume(u)] = K[kume(u)] || [0, 0]; k[0]++; if (e[1] > 0) k[1]++; }
  return u => { const k = K[kume(u)]; return k && k[0] >= 3 ? k[1] / k[0] : 0.05; };
}
module.exports = { kartlar, hatemogluKart, kapsa, kume, listeOku, olasilik };
