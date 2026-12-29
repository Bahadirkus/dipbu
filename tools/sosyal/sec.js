/* Günün kombini paylaşılabilir mi, açıklaması ne: yayındaki veriden (data/gunun-kombini.js, data/katalog). Uydurma yok: fiyatı, ürünü ya da
   mankeni doğrulanamayan kombin paylaşılmaz; sebebi yazılır. */
"use strict";
const tekIndirim = require("../tek-indirim");
const AYAR = require("./ayar");
const TR = 3 * 3600e3;
const gunTR = (t = Date.now()) => new Date(t + TR).toISOString().slice(0, 10);
const tl = n => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(n) + " TL";
const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const tarih = g => +g.slice(8, 10) + " " + AY[+g.slice(5, 7) - 1] + " " + g.slice(0, 4);
const CINS = { kadin: "Kadın", erkek: "Erkek" };
// Ürün adının sonundaki mağaza kodu ("… N.101.5976.001.XS"), baştaki model kodu ve "Kadın/Erkek" yazılmaz
const temizAd = n => String(n).replace(/\s+[A-Z]{1,3}\.[\w.]{6,}$/, "").replace(/^(?=\S*\d)[A-Z0-9][A-Z0-9./-]{5,}\s+/, "").replace(/^(Kadın|Erkek)\s+/, "").replace(/\s+/g, " ").trim();
const kisa = (s, n) => { if (s.length <= n) return s; const k = s.slice(0, n); return k.slice(0, Math.max(k.lastIndexOf(" "), n * 0.6)).trim() + "…"; };

// Kasım-mart: yazlık parça ve üstünde dış giyim olmayan elbise paylaşılmaz. Günün kombini de aynı kuralla seçilir (tools/gunun-kombini.js)
const YAZLIK = /askılı|askısız|straplez|kolsuz|kısa kollu|şort|sandalet|terlik|keten|arkası açık|bikini|mayo|plaj/i;
const kisMi = gun => [11, 12, 1, 2, 3].includes(+gun.slice(5, 7));
function mevsimUygun(G, gun) {
  if (!kisMi(gun)) return true;
  const roller = (G.mnk || []).map(m => m.rol);
  return !G.parcalar.some(p => YAZLIK.test(p.n)) && !(roller.includes("tek") && !roller.some(r => r === "dis" || r === "ceket"));
}

/* Şu an paylaşım zamanı gelen yuvalar. hepsi: denemede saat aranmaz */
function yuvalar(gun, simdi, hepsi) {
  return AYAR.gunluk.map(y => ({ ...y, an: Date.parse(gun + "T" + y.saat + ":00+03:00") })).filter(y => { const k = (y.an - simdi) / 60e3; return hepsi || k <= AYAR.enErken && k >= AYAR.enGec; });
}
const ozdes = (a, b) => a.length === b.length && a.every(u => b.includes(u));
/* W.GUNUN_KOMBINI: site verisi · satir(parça): ürünün yayındaki katalog kaydı { f, at } (yoksa null: satıştan kalkmıştır)
   manken: /manken/gk.json "ok" listesi (kombinle tam uyuşan görseller; api/denetim.js). Döner: { gonderi } ya da { neden } */
async function kombinGonderi(W, gun, cins, durum, satir, manken, simdi = Date.now()) {
  const V = W.GUNUN_KOMBINI || {}, G = V.gunler && V.gunler[gun] && V.gunler[gun][cins], saat = t => (simdi - t) / 3600e3, red = neden => ({ neden });
  if (!(saat(Date.parse(V.at)) <= AYAR.enEskiSaat)) return red("günün kombini verisi eski");
  if (!G || !Array.isArray(G.mnk) || !Array.isArray(G.parcalar)) return red("bugünün kombini yok");
  if (G.parcalar.length < 3 || G.parcalar.length > 5) return red("kombinde " + G.parcalar.length + " parça var, videoda 3-5 parça olur");
  const u = G.parcalar.map(p => p.u);
  const biten = G.parcalar.filter(p => p.yok); if (biten.length) return red("satışı biten ürün: " + biten.map(p => p.b + " " + temizAd(p.n)).join(", "));
  if (!mevsimUygun(G, gun)) return red("kombin mevsime uymuyor");
  // Mankende videoda sayılan parçaların hepsi olmalı, fazlası olmamalı (api/denetim.js)
  if (G.parcalar.some(p => !G.mnk.some(m => m.img === p.img))) return red("mankende görünmeyen parça var");
  const M = (manken || []).filter(x => x.gun === gun && x.cins === cins && ozdes(x.u, u)).pop();
  if (!M) return red("mankenin görseli hazır değil ya da kombinle tam uyuşmuyor");
  const parca = [], tek = tekIndirim(G.parcalar);   // tek: mağaza sepet indirimini bu ürünlerden yalnız birine yapıyor, etiket fiyatı yazılır
  for (const p of G.parcalar) {   // kombindeki fiyat tam liraya yuvarlıdır; katalogdaki kuruşlu fiyat onu vermiyorsa iki veri uyuşmuyordur
    const r = await satir(p), ad = p.b + " " + temizAd(p.n);
    if (!r) return red("satışta bulunamayan ürün: " + ad);
    if (!(saat(Date.parse(r.at + ":00+03:00")) <= AYAR.enEskiSaat)) return red("fiyatı eski: " + ad);
    if (!(r.f > 0) || Math.round(r.f) !== p.f) return red("fiyatı doğrulanamadı: " + ad + " (" + p.f + " / " + r.f + ")");
    parca.push({ ...p, tam: tek.has(p) ? Math.ceil(p.et) : Math.ceil(r.f - 1e-6) });   // kuruş yazılmaz, yukarı yuvarlanır: gerçek fiyattan düşük görünmez
  }
  const toplam = parca.reduce((t, p) => t + p.tam, 0); if (toplam > AYAR.kombin.enCokTL) return red("toplam " + tl(toplam) + ", sınır " + tl(AYAR.kombin.enCokTL));
  const E = ((durum || {}).paket || {})[gun + "|" + cins], no = E && ozdes(E.u || [], u) ? E.no : ((durum || {}).no || 0) + 1;   // yarım kalan paylaşım aynı numarayla tamamlanır
  return { gonderi: { tur: "kombin", gun, cins, no, u, baslik: G.baslik, k: G.k, ortam: G.ortam, stil: G.stil, moda: typeof G.moda === "string" ? G.moda.trim() : "", ham: G.parcalar, mnk: G.mnk, parca, toplam } };
}
// Paylaşımın açıklaması. muzik: parçanın sanatçısı (CC BY: adı ve lisansı yazılmak zorunda)
function yazi(G, muzik) {
  return `Reklam · Günün kombini, ${tarih(G.gun)}, toplam ${tl(G.toplam)}\n${G.baslik}\n\n` + G.parca.map(p => `${p.b} ${kisa(temizAd(p.n), 60)}: ${tl(p.tam)}`).join("\n")
    + `\n\nBedenler ve güncel fiyatlar: dipbu.app/k/${G.no}\nHer gün yeni kombin için takip et.\n\nBağlantılar ortaklık bağlantısıdır, Dipbu komisyon kazanabilir. Fiyatlar ${tarih(G.gun)} tarihinde kontrol edildi, değişebilir.\nMüzik: ${muzik.sanatci} - ${muzik.parca} (kırpıldı, üstüne ses eklendi). Lisans: ${muzik.lisans}, ${muzik.lisansUrl.replace("https://", "")}\n\n#kombin #${G.cins === "kadin" ? "kadınkombin" : "erkekkombin"} #dipbu`;
}
module.exports = { gunTR, tl, tarih, temizAd, kisa, mevsimUygun, yuvalar, kombinGonderi, yazi, CINS };
