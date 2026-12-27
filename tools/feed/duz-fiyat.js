/* Düz fiyat yoklaması (26 Aralık 2026: Hotiç gün içinde indirimi %20'den %30'a çıkardı, feed dosyası 12:09'dan beri eski fiyatı veriyordu; 2.451 ürün akşama kadar mağazadan pahalı
   göründü. Saatlik yoklama yalnız "Sepette" okunan mağazalara bakıyordu). stores.json "duzYokla" mağazasında (Hotiç, Jeanslab, Columbia, Gap, Koton, Puma) saatlik yoklama rastgele
   40 ürünün sayfasındaki fiyata da bakar; en az 2'si farklıysa mağazanın ürünleri okunur (süre SURE_MS; yetişmeyen, sonraki yoklamada en eski okunandan sürer).
   Kayıt: durum.fp[adres] = [okunduğu an (dakika), sayfadaki fiyat, sayfadaki eski fiyat, okurken feed'in fiyatı]. Yazılan fiyat hep ürünün kendi sayfasındandır, orandan tahmin yok.
   Kullanımı (uygula): feed'in fiyatı okumadan beri aynıysa ve okuma 38 saatten yeniyse. Sayfa bizden ucuzsa yalnız feed dosyası okumadan ESKİYSE: yeni dosya eski fiyatı yazıyorsa kampanya
   bitmiş olabilir, ucuz gösterilmez. Sayfa bizden pahalıysa feed fiyatı değişene kadar sayfadaki geçerlidir. */
"use strict";
const N = 40, FARK = 2, SURE_MS = 70 * 60000, SINIR_DK = 38 * 60, ayni = (a, b) => Math.abs(a - b) < 0.01;
function uygula(rows, prices, durum, lm, simdiDk, sayfadan) {   // sayfadan: fiyat feed'den değil gece okumasından (Columbia, durum.u); o okuma daha yeniyse geçerli olan odur
  const FP = (durum && durum.fp) || {}, U = (durum && durum.u) || {}, lm0 = Date.parse(lm || "") / 60000, z = { aday: [], ucuz: 0, pahali: 0 };
  for (const r of rows) {
    if (!(r.now > 0) || String(r.u).includes("#")) continue;
    const feed = r.now, e = FP[r.u], lmDk = sayfadan ? Math.max(lm0, (U[r.u] || [0])[0]) : lm0;
    if (e && e[1] > 0 && simdiDk - e[0] <= SINIR_DK && ayni(e[3], feed) && !ayni(e[1], feed) && (e[1] > feed || e[0] > lmDk)) {
      e[1] < feed ? z.ucuz++ : z.pahali++;
      r.now = e[1]; r.old = e[2] > e[1] ? e[2] : Math.max(r.old || 0, r.now); if (prices[r.u]) prices[r.u] = r.now;
    }
    z.aday.push([r.u, feed, r.now]);   // [adres, feed'in fiyatı, bizde görünen]
  }
  return z;
}
const kar = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/* ar: { getir, izin(yol), bekle(), oku(sayfa) → { now, old } | null, ayniUrun(adres, son adres, sayfa), dk(), canli: Map(adres → sunucunun okuduğu tutar), beden(adres, sayfa) } */
async function yokla(liste, D, st, ar) {
  const FP = D.fp = D.fp || {}, t0 = Date.now(), bakilan = new Set(); let fark = 0, ardisik = 0, yogun = 0;
  const yol = u => new URL(u).pathname.replace(/\/+$/, "");
  const bir = async ([u, feed, bizde]) => {
    bakilan.add(u); if (!ar.izin(new URL(u).pathname)) { st.robotsYasak++; return true; }
    const r = await ar.getir(u); st.istek++; let ok = false;
    if ([401, 403, 406, 429, 503].includes(r.st)) { st.durdu = "mağaza engelledi (" + r.st + ")"; return false; }
    if (r.st === 404 || r.st === 410) { st.kalkmis++; ok = true; }
    else if (r.st !== 200) { st.hata++; const k = String(r.st || r.err); st.kod[k] = (st.kod[k] || 0) + 1; }
    else if (r.url && yol(r.url) !== yol(u) && !(ar.ayniUrun && ar.ayniUrun(u, r.url, r.body))) { st.yonlendi++; ok = true; }   // başka sayfa: o fiyat bu ürünün değil
    else { const v = ar.oku(r.body);
      if (!v || !(v.now > 0)) st.okunamadi++;
      else { ok = true; st.okunan++; if (ar.beden) ar.beden(u, r.body);
        if (!v.stok) st.stokYok++;   // tükenmiş sayfanın fiyatı ölçü sayılmaz
        else { FP[u] = [ar.dk(), v.now, v.old || 0, feed]; if (!ayni(v.now, bizde)) { fark++; st.degisen = (st.degisen || 0) + 1; if (fark <= 5) console.log("  fiyat değişmiş: " + bizde + " → " + v.now + " · " + u); } } } }
    ardisik = ok ? 0 : ardisik + 1; if (ardisik >= 15) { st.durdu = "art arda 15 başarısız istek (son: " + (r.st || r.err) + ")"; return false; }
    await ar.bekle(); return true;
  };
  const once = liste.filter(a => ar.canli.has(a[0]) && ar.canli.get(a[0]) > 0 && Math.abs(ar.canli.get(a[0]) - a[2]) >= 0.01).slice(0, 20), on = new Set(once.map(a => a[0]));
  for (const a of once.concat(kar(liste.filter(a => !on.has(a[0]))).slice(0, N))) { if (fark >= FARK) break; if (!await bir(a)) return st; }
  st.fark = fark; if (fark < FARK) return st;
  console.log("  düz fiyatlar değişmiş, mağaza yeniden okunuyor (" + liste.length + " ürün)");
  // Son 6 saatte okunmuş ve bizde o fiyatla görünen ürün yeniden istenmez (26 Aralık 2026: ikinci tur Hotiç'te ~1.700 ürünü boşuna yeniden okudu)
  const taze = a => { const e = FP[a[0]]; return !!e && ar.dk() - e[0] < 360 && ayni(e[1], a[2]); };
  const sira = kar(liste.filter(a => !bakilan.has(a[0]) && !taze(a))).sort((a, b) => ((FP[a[0]] || [0])[0] - (FP[b[0]] || [0])[0]));
  for (let i = 0; i < sira.length; i++) { if (Date.now() - t0 > (ar.sure || SURE_MS)) { st.kalan = sira.length - i; st.durdu = "zaman bütçesi doldu"; break; } if (!await bir(sira[i])) { st.kalan = sira.length - i; break; } }
  st.fark = fark; return st;
}
module.exports = { uygula, yokla, SINIR_DK };
