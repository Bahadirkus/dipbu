/* Ne paylaşılacak: yayındaki veriden (data/products.js, data/gunun-kombini.js) o günün gönderileri ve yazıları.
   Uydurma yok: fiyat ve düşüş yalnızca Dipbu'nun kendi ölçümünden (onc ve "fiyat-gecmisi" dalı), mağazanın
   yazdığı "eski fiyat" kullanılmaz. Uygun ürün yoksa ya da veri eskiyse gönderi üretilmez. */
"use strict";
const AYAR = require("./ayar");
const TR = 3 * 3600e3;
const gunTR = (t = Date.now()) => new Date(t + TR).toISOString().slice(0, 10);
const tl = n => { const k = Math.round(n * 100) % 100; return new Intl.NumberFormat("tr-TR", k ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }).format(n) + " TL"; };
const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const tarih = g => +g.slice(8, 10) + " " + AY[+g.slice(5, 7) - 1];
const CINS = { kadin: "Kadın", erkek: "Erkek" };
// Gönderiye giren kategoriler: ev, çocuk, iç giyim, pijama, çorap, kozmetik yok
const KAT = new Set(["mont", "triko", "sweat", "tisort", "gomlek", "bluz", "pantolon", "elbise", "ceket", "takim", "ayakkabi", "bot", "canta", "spor", "taki"]);
const BEDENSIZ = new Set(["canta", "taki"]);
const gunFark = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);

// Ürün adının sonundaki mağaza kodu ("… N.101.5976.001.XS") baştaki model kodu ve "Kadın/Erkek" yazılmaz
const temizAd = n => String(n).replace(/\s+[A-Z]{1,3}\.[\w.]{6,}$/, "").replace(/^(?=\S*\d)[A-Z0-9][A-Z0-9./-]{5,}\s+/, "").replace(/^(Kadın|Erkek)\s+/, "").replace(/\s+/g, " ").trim();
const kisa = (s, n) => { if (s.length <= n) return s; const k = s.slice(0, n); return k.slice(0, Math.max(k.lastIndexOf(" "), n * 0.6)).trim() + "…"; };

/* Görseldeki kısa ad: ürünün kendi adındaki tür sözcüğü ("… Kruvaze Kaşe Kaban" → "Kaban"); yoksa kategorinin adı. Tam ad açıklamada yazar. */
const TUR = "gömlek|pantolon|jean|loafer|kemer|kaban|mont|palto|trençkot|parka|yağmurluk|rüzgarlık|yelek|ceket|blazer|kazak|hırka|triko|süveter|sweatshirt|hoodie|tişört|t-shirt|polo|bluz|elbise|etek|takım elbise|bot|çizme|sneaker|topuklu ayakkabı|babet|spor ayakkabı|ayakkabı|sırt çantası|omuz çantası|el çantası|çanta|cüzdan|eşofman altı|eşofman|tayt|kolye|küpe|bileklik|yüzük|saat|atkı|bere|şapka|eldiven".split("|").sort((a, b) => b.length - a.length);
const TUR_RE = new RegExp("(^|[^\\p{L}])(" + TUR.join("|") + ")(ı|i|u|ü|sı|si)?(?=$|[^\\p{L}])", "gu");
const KAT_AD = { mont: "Mont", triko: "Triko", sweat: "Sweatshirt", tisort: "Tişört", gomlek: "Gömlek", bluz: "Bluz", pantolon: "Pantolon", elbise: "Elbise", ceket: "Ceket", takim: "Takım elbise", ayakkabi: "Ayakkabı", bot: "Bot", canta: "Çanta", spor: "Spor giyim", taki: "Takı", aksesuar: "Aksesuar" };
function kisaAd(ad, kat) { const m = [...String(ad).toLocaleLowerCase("tr-TR").matchAll(TUR_RE)].pop(), t = m ? m[2] : ""; return t ? t[0].toLocaleUpperCase("tr-TR") + t.slice(1) : KAT_AD[kat] || "Ürün"; }

/* Eski fiyat: düşüşten önce kaydettiğimiz fiyatların EN DÜŞÜĞÜ (Fiyat Etiketi Yönetmeliği'nin ölçütü; kısa süreli zam yüzdeyi şişirmez).
   gecmis(mağaza) → { ürün adresi: [[gün, fiyat], …] } ("fiyat-gecmisi" dalı). Şu anki fiyat ölçtüğümüz en düşük fiyat değilse ürün alınmaz.
   Mağazanın kendi sayfasındaki eski fiyat (old) bizim kaydımızla aynı değilse de alınmaz: izleyen, mağazada başka bir indirim oranı görmesin. */
function olc(x, gecmis) {
  const eff = x.bp > 0 && x.bp < x.now ? x.bp : x.now, a = (gecmis(x.s) || {})[x.u] || [], once = a.slice(0, -1).map(k => k[1]);
  const ref = once.length && x.onc > 0 && a[a.length - 1][1] === x.now ? Math.min(...once, x.onc) : 0;
  return { ...x, eff, ref: ref > eff ? ref : 0, fark: ref - eff, pct: ref > eff ? Math.round((1 - eff / ref) * 100) : 0 };
}
/* Fiyatı dün ya da bugün düşen (dd ≤ 1) ürünler. Çeşit için: mağaza başına en çok 2, kategori ve marka başına 1 (yetmezse 2), saat/takı 1. */
function onayliSec(W, gun, durum, gecmis, simdi = Date.now()) {
  const A = AYAR.onayli, eski = (durum && durum.urun) || {}, taki = durum && durum.taki;
  const taze = x => tazeMi(W, x.s, simdi);
  const takiOlmaz = taki && taki !== gun && gunFark(gun, taki) < A.takiGun;
  const aday = (W.DEALS || []).filter(x => KAT.has(x.p) && x.img && /^https:\/\//.test(x.img) && (W.IMG_OK || {})[x.s] && !AYAR.haricMagaza.includes(x.s)
    && x.dd >= 0 && x.dd <= 1 && x.tk >= 3 && x.onc > 0 && x.now <= x.dip && (x.g || []).length && !x.g.includes("cocuk") && !(x.p === "taki" && takiOlmaz)
    && (BEDENSIZ.has(x.p) || (x.sz || []).length >= A.enAzBeden) && taze(x) && !(eski[x.u] && eski[x.u] !== gun && gunFark(gun, eski[x.u]) < A.tekrarGun))
    .map(x => olc(x, gecmis)).filter(x => Math.abs(x.old - x.ref) <= x.ref * .01 && x.pct >= A.enAzYuzde && x.fark >= A.enAzTL)
    .sort((a, b) => b.pct - a.pct || b.fark - a.fark || (a.u < b.u ? -1 : 1));
  const l = [];
  for (const sinir of [1, 2]) for (const x of aday) {
    if (l.length >= A.adet) break;
    const say = f => l.filter(f).length;
    if (l.includes(x) || (x.md && say(y => y.md === x.md)) || say(y => temizAd(y.n) === temizAd(x.n)) || say(y => y.s === x.s) >= 2 || say(y => y.p === x.p) >= (x.p === "taki" ? 1 : sinir) || say(y => y.b === x.b) >= sinir) continue;
    l.push(x);
  }
  // Kapaktaki ürün: en çok TL düşen (kapakta tek büyük rakam var)
  return l.length >= A.enAz ? l.sort((a, b) => b.fark - a.fark) : [];
}
const SON = g => `Gönderideki ürün bağlantıları ortaklık bağlantısıdır; Dipbu bu alışverişlerden komisyon kazanabilir. Fiyatlar ${tarih(g)} ${g.slice(0, 4)} tarihinde kontrol edilmiştir ve değişebilir.`;

/* Gönderinin kalıcı sayfası: dipbu.app/k/<no> (sayfa.js). Hazırlanan gönderi yeniden üretilmez, numarası değişmez. */
const yeniNo = durum => ((durum || {}).no || 0) + 1;

function onayliGonderi(W, gun, durum, gecmis, simdi) {
  const l = onayliSec(W, gun, durum, gecmis, simdi); if (!l.length) return null; const no = yeniNo(durum);
  const urunler = l.map(x => ({ kisaAd: x.b + " " + kisaAd(x.n, x.p).toLocaleLowerCase("tr-TR"), u: x.u, img: x.img, p: x.p, b: x.b, tur: kisaAd(x.n, x.p), n: kisa(temizAd(x.n), 80), f: tl(x.eff), eski: tl(x.ref), fark: tl(x.fark), pct: x.pct, cins: x.g.length === 1 ? CINS[x.g[0]] : "Kadın ve erkek", magaza: (W.BRANDS[x.s] || {}).name || x.s }));
  const yazi = `Reklam · Fiyatı yeni düşen ${l.length} ürün. En yüksek düşüş: ${urunler[0].fark}\n\n`
    + urunler.map((x, i) => `${i + 1}. ${x.b} ${x.n}\nÖnceki fiyat: ${x.eski} · Yeni fiyat: ${x.f}${x.magaza === x.b ? "" : " · " + x.magaza}`).join("\n\n")
    + `\n\nÖnceki fiyatlar, Dipbu'nun düşüşten önce kaydettiği en düşük fiyatlardır.\n\nBu ürünlerin sayfası: dipbu.app/k/${no}\nSayfaya profildeki bağlantıdan da ulaşabilirsin.\n\n${SON(gun)}\n\n#indirim #modaindirimi #dipbu`;
  return { tur: "onayli", bicim: "kaydirmali", gun, no, ham: l, baslik: `Fiyatı yeni düşen ${l.length} ürün`, urunler, yazi, urunAdres: l.map(x => x.u), taki: l.some(x => x.p === "taki") };
}

// Kasım-mart: yazlık parça ve üstünde dış giyim olmayan elbise paylaşılmaz
const YAZLIK = /askılı|askısız|straplez|kolsuz|kısa kollu|şort|sandalet|terlik|keten|arkası açık|bikini|mayo|plaj/i;
const kisMi = gun => [11, 12, 1, 2, 3].includes(+gun.slice(5, 7));
// Kışa uygun mu (G: günün kombini kaydı). Günün kombini de aynı kuralla seçilir (tools/gunun-kombini.js)
function mevsimUygun(G, gun) {
  if (!kisMi(gun)) return true;
  const roller = (G.mnk || []).map(m => m.rol);
  return !G.parcalar.some(p => YAZLIK.test(p.n)) && !(roller.includes("tek") && !roller.some(r => r === "dis" || r === "ceket"));
}
/* Kombin kaydındaki fiyat (f) tam liraya yuvarlıdır; gönderide mağazadaki fiyat kuruşuyla yazar (Bahadir: ekranda yalnız gerçek fiyat olur).
   Kuruşlu fiyat ürün kaydından, orada yoksa fiyat geçmişindeki son kayıttan gelir. Yuvarlanınca f'yi vermiyorsa kayıtlar uyuşmuyordur: 0 döner, kombin paylaşılmaz. */
function kesinFiyat(p, W, gecmis) {
  const x = (W.DEALS || []).find(d => d.u === p.u), a = (gecmis(p.s) || {})[p.u] || [];
  return [x && x.bp > 0 && x.bp < x.now ? x.bp : x && x.now, a.length && a[a.length - 1][1]].find(n => n > 0 && Math.round(n) === p.f) || 0;
}
// Mağazanın fiyatları son enEskiSaat saat içinde okundu mu
const tazeMi = (W, s, simdi) => { const g = (W.PRODUCT_SEEN || {})[s]; return !!g && simdi - new Date(g + ":00+03:00").getTime() <= AYAR.enEskiSaat * 3600e3; };
function kombinAl(W, gun, cins, bugun, gecmis, simdi) {
  const V = W.GUNUN_KOMBINI || {};
  const G = V.gunler && V.gunler[gun] && V.gunler[gun][cins]; if (!G || !Array.isArray(G.mnk) || G.mnk.length < 2) return null;
  const parca = G.parcalar.map(p => ({ kisaAd: kisaAd(p.n, p.p), b: p.b, n: kisa(temizAd(p.n), 44), ad: p.n, fiyat: kesinFiyat(p, W, gecmis), s: p.s, img: p.img, u: p.u, rol: (G.mnk.find(m => m.img === p.img) || {}).rol || "" }));
  if (parca.length < 3) return null;
  const kotu = parca.filter(p => !p.fiyat || !tazeMi(W, p.s, simdi)); if (kotu.length) { console.log(gun + " " + cins + ": güncel fiyatı kesinleşmeyen parça: " + kotu.map(p => p.b + " " + p.n).join(", ")); return null; }   // toplam eksik ya da yanlış çıkmasın
  parca.forEach(p => { p.f = tl(p.fiyat); });
  if (!mevsimUygun(G, bugun)) return null;
  return { G, parca, cins, gun, toplam: Math.round(parca.reduce((t, p) => t + p.fiyat, 0) * 100) / 100 };
}
/* Önce bugünkü kombin, uygun değilse yarınki. */
/* Videonun ilk iki saniyesi: iki açılış döner (günde iki gönderi olduğundan sıra 0-1-1-0: aynı açılış hep aynı cinse düşmez); hangisinin kullanıldığı pakete ve kayda yazılır, izlenmeler karşılaştırılır.
   tavan yalnızca üst, alt ve ayakkabı birlikteyse; rakam toplamın 500'e yuvarlanmış üstüdür, yani hep doğrudur. Koşulu tutmayan yerine soru.
   Farklı markaların parçalarını fiyatla karşılaştıran açılış yazılmaz (Bahadir, 23 Aralık 2026). */
function acilis(no, parca, toplam) {
  const r = new Set(parca.map(p => p.rol)), tam_ = r.has("ayak") && (r.has("tek") || r.has("takim") || (r.has("ust") && r.has("alt")));
  const l = [{ ad: "soru", yazi: ["Bu kombin", "ne kadar?"] }, tam_ && { ad: "tavan", yazi: [tl((Math.floor(toplam / 500) + 1) * 500) + "'nin altında", "tam kombin"] }];
  return l[[0, 1, 1, 0][no % 4]] || l[0];
}
function kombinGonderi(W, gun, cins, durum, simdi = Date.now(), gecmis = () => null) {
  const V = W.GUNUN_KOMBINI || {}, yarin = new Date(Date.parse(gun) + 864e5).toISOString().slice(0, 10), son = (durum && durum.kombin) || {};
  if (!(simdi - new Date(V.at).getTime() <= AYAR.enEskiSaat * 3600e3)) return null;
  const K = [gun, yarin].map(g => kombinAl(W, g, cins, gun, gecmis, simdi)).find(k => k && k.toplam <= AYAR.kombin.enCokTL && !son[k.gun + "|" + cins]); if (!K) return null;
  const { G, parca, toplam } = K, ust = G.baslik, no = yeniNo(durum), moda = typeof G.moda === "string" ? kisa(G.moda.trim(), 60) : "", cumle = moda && typeof G.modaCumle === "string" ? G.modaCumle.trim() : "";   // moda: kombinin izlediği trendin kısa adı (varsa)
  const yazi = `Reklam · ${CINS[cins]} kombini, toplam ${tl(toplam)}\nTema: ${ust}\n${moda ? "Sezonun modası: " + moda + "\n" + (cumle ? cumle + "\n" : "") : ""}\n`
    + parca.map(p => `${p.b} ${p.n}: ${p.f}`).join("\n")
    + `\n\nBu kombinin sayfası: dipbu.app/k/${no}\nBedenleri ve güncel fiyatları orada görebilirsin. Sayfaya profildeki bağlantıdan da ulaşabilirsin.\n\nFotoğraflar mağazaların kendi ürün fotoğraflarıdır. ${SON(gun)}\n\n#kombin #${cins === "kadin" ? "kadınkombin" : "erkekkombin"} #dipbu`;
  return { tur: "kombin", bicim: "video", acilis: acilis(no, parca, toplam), gun, cins, no, ham: G.parcalar, k: G.k, ortam: G.ortam, stil: G.stil, moda, baslik: ust, parca, toplam, toplamYazi: tl(toplam), mnk: G.mnk, yazi, kisi: CINS[cins], urunAdres: [], kombin: K.gun + "|" + cins };
}
/* Bir yuvanın (erkek, kadin) gönderisi: uygun kombin yoksa Dipbu onaylı (günde en çok bir kez), o da yoksa hiçbir şey. disi: denenip görseli alınamayan türler */
function gonderi(W, gun, durum, gecmis, simdi, disi, yuva) {
  if (yuva !== "onayli" && !disi.includes("kombin")) { const k = kombinGonderi(W, gun, yuva, durum, simdi, gecmis); if (k) return k; }
  const vardi = Object.entries((durum || {}).paket || {}).some(([k, p]) => k.startsWith(gun + "|") && p.tur === "onayli");
  return vardi || disi.includes("onayli") ? null : onayliGonderi(W, gun, durum, gecmis, simdi);
}
module.exports = { acilis, mevsimUygun, gonderi, onayliSec, onayliGonderi, kombinGonderi, tl, gunTR, temizAd, kisaAd, kisa, tarih };
