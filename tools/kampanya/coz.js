/* Mağazanın kendi kampanya metninden kampanya kaydı (22 Aralık 2026). Ağ isteği yapmaz; sayfayı oku.js getirir.
   Kural: yalnızca tanınan kalıplar okunur ve başlık bizim cümlemizle, okunan sayılardan kurulur. Bitiş tarihi (yılıyla) okunamayan,
   metninde iki farklı bitiş, başlıkta olmayan bir alt tutar, kod, ilk alışveriş ya da tanımadığımız bir üyelik şartı geçen kampanya
   ALINMAZ (null). Tahmin yok: yanlış indirim vaat etmektense gösterilmez. Hediyeli kampanyalar okunmaz (indirim değil). */
"use strict";
const AYLAR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"], AY = AYLAR.join("|");
const HERKES = ["kadin", "erkek", "cocuk"], HTML = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", bull: "•",
  uuml: "ü", Uuml: "Ü", ouml: "ö", Ouml: "Ö", ccedil: "ç", Ccedil: "Ç" };
const coz1 = s => String(s).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+);/gi, (m, n) => HTML[n] || m);
// Sayfa → metin; her blok ayrı satır (satır içi etiketler cümleyi bölmez)
const metin = h => coz1(String(h).replace(/<!--[\s\S]*?-->|<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/\s+/g, " ").replace(/<\/?(?:p|div|li|ul|ol|h[1-6]|br|tr|td|section|figure|table|article)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, ""))
  .replace(/[ \u00a0\u200b\u2060\ufeff]+/g, " ").replace(/ *\n[\s]*/g, "\n").trim();
const kucuk = s => String(s).normalize("NFC").toLocaleLowerCase("tr-TR").replace(/[’‘`´]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
const sayi = s => +String(s).replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
const tl = n => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL";
const iki = n => String(n).padStart(2, "0");
const gun = (y, a, g) => { const d = new Date(Date.UTC(y, a - 1, g)); return a >= 1 && a <= 12 && d.getUTCDate() === g ? y + "-" + iki(a) + "-" + iki(g) : null; };

/* Bitiş: "1-31 Aralık 2026", "1 Temmuz - 31 Aralık 2026", "01.12.2026-31.12.2026", "31.12.2026 tarihine kadar geçerlidir",
   "31 Aralık 2026, saat 23:59'a kadar". Yılsız tarih sayılmaz. Bütün bitişler aynı değilse null. Puanın yükleneceği ya da
   harcanacağı tarih kampanyanın bitişi değildir, bakılmaz. → { bas, son } (gün) + saat (23:59 dışındaysa) */
function tarih(m) {
  const S = [], B = [], saatler = new Set(), ay = a => AYLAR.indexOf(a) + 1, T = `(\\d{1,2})(?:[./](\\d{1,2})[./]| (${AY}) )(20\\d\\d)`;
  const y = (g, a1, a2, yil) => gun(+yil, a1 ? +a1 : ay(a2), +g);
  for (const satir of String(m).split(/\n|(?<=[a-zçğıöşü)!]{2})\. |•|\* /i)) {
    let s = kucuk(satir).replace(new RegExp(`(\\d{1,2})(?: (${AY}))?(?: (20\\d\\d))? ?- ?(\\d{1,2}) (${AY}) (20\\d\\d)`, "g"), (_, g1, a1, y1, g2, a2, y2) => {
      B.push(gun(+(y1 || y2), ay(a1 || a2), +g1)); S.push(gun(+y2, ay(a2), +g2)); return " "; });
    s = s.replace(new RegExp(T + " ?- ?" + T, "g"), (_, a, b, c, d, e, f, g, h) => { B.push(y(a, b, c, d)); S.push(y(e, f, g, h)); return " "; });
    if (/yüklen|geri alın|son kullanım|harca(?!ma)/.test(s)) continue;
    for (const k of s.matchAll(new RegExp(T + "(?: tarihine)? ?,? ?(?:saat )?(?:(\\d{2})[:.](\\d{2}))?(?:'?y?[ae])? ?kadar", "g"))) { S.push(y(k[1], k[2], k[3], k[4])); if (k[5]) saatler.add(k[5] + ":" + k[6]); }
  }
  if (!S.length || S.includes(null) || B.includes(null) || new Set(S).size > 1 || new Set(B).size > 1 || saatler.size > 1) return null;
  const saat = [...saatler][0]; if (saat === "00:00" || (B[0] && B[0] > S[0])) return null;
  return Object.assign({ son: S[0] }, B[0] ? { bas: B[0] } : {}, saat && saat !== "23:59" ? { saat } : {});
}

const KART = [["world", "World", /\bworld/], ["axess", "Axess", /\baxess/], ["qnb", "QNB", /\bqnb/], ["bonus", "Bonus", /\bbonus/], ["maximum", "Maximum", /\bmaximum/], ["paraf", "Paraf", /\bparaf/], ["bankkart", "Bankkart", /\bbankkart/]];
const TUR = [["takım elbise", "takim"], ["gömlek", "gomlek"], ["kazak", "triko"], ["triko", "triko"], ["pantolon", "pantolon"], ["ceket", "ceket"], ["mont", "mont"], ["sweatshirt", "sweat"], ["tişört", "tisort"], ["ayakkabı", "ayakkabi"], ["bot", "bot"], ["çanta", "canta"], ["elbise", "elbise"], ["pijama", "icgiyim"], ["çorap", "corap"]];
const TURRE = TUR.map(t => t[0]).join("|"), YUZDE = "(?:%\\s?(\\d{1,2})|(\\d{1,2})\\s?%)", TUTAR = "(\\d[\\d.]*(?:,\\d+)?)\\s?tl";
const bulunma = { "takım elbise": "takım elbisede", gömlek: "gömlekte", kazak: "kazakta", triko: "trikoda", pantolon: "pantolonda", ceket: "cekette", mont: "montta", sweatshirt: "sweatshirtte", tişört: "tişörtte", ayakkabı: "ayakkabıda", bot: "botta", çanta: "çantada", elbise: "elbisede", pijama: "pijamada", çorap: "çorapta" };
// "ürüne" eki: 2., 3. ve 4.
const sira = l => l.length < 2 ? l[0] + "." : l.slice(0, -1).map(n => n + ".").join(", ") + " ve " + l[l.length - 1] + ".";

/* Tek indirim cümlesi → { ne (başlığın sonu), badge, pct, prod?, alt? }. Kalıp cümlenin TAMAMINA uymalı: tanınmayan bir
   sözcük (ör. "outlet hariç", bir marka adı) kalırsa null. */
function indirim(baslik) {
  let s = kucuk(baslik).replace(/[!.*:]+$/g, "").replace(/\s*!\s*/g, " ").trim(), sepette = false, m;
  s = s.replace(/^(?:seçili (?:ürünlerde|ürünlere) )/, "").replace(/^sepette /, () => { sepette = true; return ""; }).replace(/ (?:fırsatı|kampanyası|fırsatları)$/, "").replace(/ sepette (?=%|\d)/, () => { sepette = true; return " "; });
  const R = k => new RegExp("^" + k + "$"), oran = i => +(m[i] || m[i + 1]), uygun = p => p > 0 && p <= 90, on = sepette ? "sepette " : "";
  if (m = s.match(R(`${YUZDE}(?:'?[a-zçğıöşü]{1,3})? ?(varan )?(?:indirim|az öde|daha az öde)`))) { const p = oran(1), v = !!m[3]; return uygun(p) ? { ne: on + (v ? "%" + p + yuzdeEk(p) + " varan indirim" : "%" + p + " indirim"), badge: v ? "%" + p + yuzdeEk(p) + " varan" : "%" + p, pct: p } : null; }
  if (m = s.match(R("(\\d) alana (\\d) bedava"))) { const a = +m[1], b = +m[2]; return a && b ? { ne: a + " alana " + b + " bedava", badge: a + " alana " + b, pct: Math.round(b / (a + b) * 100) } : null; }
  if (m = s.match(R("(\\d) al (\\d) öde"))) { const a = +m[1], b = +m[2]; return b && a > b ? { ne: a + " al " + b + " öde", badge: a + " al " + b + " öde", pct: Math.round((a - b) / a * 100) } : null; }
  if (m = s.match(R(`((?:[2-5]\\.? ?,? ?(?:ve )?)+)ürüne ${YUZDE} indirim`))) { const l = m[1].match(/\d/g).map(Number), p = +(m[2] || m[3]);
    return uygun(p) && l.every((n, i) => !i || n === l[i - 1] + 1) ? { ne: on + sira(l) + " ürüne %" + p + " indirim", badge: (l.length > 1 ? l[0] + "–" + l[l.length - 1] + ". ürüne %" : l[0] + ". ürüne %") + p, pct: p } : null; }
  if (m = s.match(R(`ilk ürün(?:e|de)? ${YUZDE},? sonraki(?:lerde| ürünlerde| ürünlere) ${YUZDE} indirim`))) { const p = oran(1), q = oran(3); return uygun(p) && uygun(q) ? { ne: on + "ilk ürüne %" + p + ", sonrakilere %" + q + " indirim", badge: "%" + p + " + %" + q, pct: Math.max(p, q) } : null; }
  if (m = s.match(R(`([2-5]) (?:adet )?(${TURRE}|ürün) (?:alana|alışverişine) ${TUTAR} indirim`))) { const t = TUR.find(x => x[0] === m[2]), n = sayi(m[3]); return n > 0 ? { ne: m[1] + " " + m[2] + " alana " + tl(n) + " indirim", badge: tl(n), pct: 0, prod: t ? [t[1]] : null, ad: t && t[0] } : null; }
  if (m = s.match(R(`${TUTAR} (?:ve )?üzeri(?:ne)?(?: tüm| yapılan)?(?: alışverişe| alışverişlere| alışverişlerde| alışverişte| sepete)? ${TUTAR} indirim`))) { const a = sayi(m[1]), b = sayi(m[2]); return b > 0 && b < a ? { ne: tl(a) + " ve üzeri alışverişe " + tl(b) + " indirim", badge: tl(b), pct: 0, alt: a } : null; }
  return null;
}
// %50'ye, %40'a: okunuşa göre yönelme eki
function yuzdeEk(n) { const b = n % 10, o = Math.floor(n / 10); return "'" + (b ? ["", "e", "ye", "e", "e", "e", "ya", "ye", "e", "a"][b] : ["a", "a", "ye", "a", "a", "ye", "a", "e", "e", "a"][o]); }
// Alt tutar basamakları: [[2500, 500], [3500, 1000]] (mağaza en az tutara göre indirir)
const basamakMetni = t => t.length === 1 ? tl(t[0][0]) + " ve üzeri alışverişe " + tl(t[0][1]) + " indirim" : t.length === 2 ? tl(t[0][0]) + " alışverişe " + tl(t[0][1]) + ", " + tl(t[1][0]) + " alışverişe " + tl(t[1][1]) + " indirim"
  : tl(t[0][0]) + " ve üzeri alışverişe tutara göre " + tl(t[0][1]) + " ile " + tl(t[t.length - 1][1]) + " arası indirim";
const bas = s => s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1);

const KOD = /promosyon kod|kampanya kod|kupon kod|indirim kod|kodunuzu|kodu ile|koduyla|hediye çeki (?:tanımlan|gönder)/, ILK = /ilk (?:alışveriş|sipariş)/, UYE = /üyelerine|üyesi olan|üyelere özel|üyeliği|\bclub\b|sms ile|uygulama(?:ya|da|dan) özel|öğrenci|öğretmen|personel|çalışanları/;
/* Bir kampanya bloğu (başlık + koşullar) → kayıt ya da null */
function blok(marka, baslik, govde, kaynak, bugun) {
  const T = tarih(govde), g = kucuk(govde), h = kucuk(baslik), hep = h + " " + g; if (!T || T.son < bugun || (T.bas && T.bas > bugun)) return null;
  if (KOD.test(hep) || ILK.test(hep)) return null;
  const online = /(?:sadece|yalnızca|yalnız) (?:online|internet)/.test(g), ikisi = /mağazalar/.test(g) && /online|\.com/.test(g);
  const son = { gen: HERKES, channel: online ? "online" : ikisi ? "her_ikisi" : "belirsiz", src: kaynak, start: T.bas, end: T.son, saat: T.saat };
  const tutarlar = [...hep.matchAll(new RegExp(TUTAR + " (?:ve )?üzeri", "g"))].map(m => sayi(m[1])), kart = KART.filter(k => k[2].test(h) || k[2].test(g));
  if (kart.length) {   // banka kartı: yalnızca tek kart, taksit ya da puan
    if (kart.length > 1 || UYE.test(hep)) return null; const [k, ad] = kart[0], tk = [...hep.matchAll(/(\d{1,2}) (aya varan )?taksit/g)].map(m => +m[1]);
    const pu = [...hep.matchAll(new RegExp(TUTAR + "(?: değerinde)? (?:[a-zçğıöşü&]+ )?(?:world)?puan", "g"))].map(m => sayi(m[1])), alt = [...new Set(tutarlar)];
    const katil = /katılım yap|katılabil|hemen katıl|katılım detay|kampanyaya katıl/.test(g) ? " (karta ait uygulamadan katılım gerekir)" : "";
    if (pu.length && alt.length === 1 && Math.max(...pu) < alt[0]) { const p = Math.max(...pu); return kayit(marka, `${ad} kartla ${tl(alt[0])} ve üzeri alışverişe ${tl(p)} puan${katil}`, tl(p) + " puan", 0, Object.assign(son, { type: "kart", perk: [k], prod: dahil(false) })); }
    if (!pu.length && !alt.length && tk.length && new Set(tk).size === 1 && tk[0] >= 2 && tk[0] <= 12) { const v = /aya varan taksit/.test(hep); return kayit(marka, `${ad} kartlara ${v ? tk[0] + " aya varan taksit" : "peşin fiyatına " + tk[0] + " taksit"}`, tk[0] + " taksit", 0, Object.assign(son, { type: "taksit", perk: [k], prod: dahil(false) })); }
    return null;
  }
  if (UYE.test(hep)) return null;
  const secili = /seçili|belirlenen ürün|kampanyaya dahil/.test(hep), ozel = /online özel ürün/.test(g);
  // "1.500 TL ve 2.999 TL arası alışverişlerde 75 TL indirim, … 10.000 TL ve üzeri alışverişlerde 750 TL indirim"
  const ar = [...g.replace(/\n/g, " ").matchAll(new RegExp(`${TUTAR} (?:ve ${TUTAR} arası|ve üzeri) alışverişlerde ${TUTAR} indirim`, "g"))].map(m => [sayi(m[1]), sayi(m[3]), m[2] ? sayi(m[2]) : 0]);
  if (ar.length > 1) {
    if (!ar.every((x, i) => x[1] > 0 && x[1] < x[0] && (i === ar.length - 1 ? !x[2] : x[2] > x[0] && Math.abs(x[2] + 1 - ar[i + 1][0]) < 1.01 && x[1] < ar[i + 1][1]))) return null;
    return kayit(marka, (secili ? "Seçili " + (ozel ? "online özel " : "") + "ürünlerde " : "") + basamakMetni(ar), tl(ar[ar.length - 1][1]) + "'ye varan", 0, Object.assign(son, { type: "indirim", prod: dahil(secili) }));
  }
  const i = indirim(baslik); if (!i || tutarlar.some(t => t !== i.alt)) return null;
  // Başlıktakinden farklı bir oran koşullarda geçiyorsa hangisinin geçerli olduğu belli değildir
  const o = [...g.matchAll(/%\s?(\d{1,2})|(\d{1,2})\s?%/g)].map(m => +(m[1] || m[2])); if (o.some(p => !kucuk(i.ne).includes("%" + p))) return null;
  return kayit(marka, bas((secili ? "seçili ürünlerde " : "") + i.ne), i.badge, i.pct, Object.assign(son, { type: "indirim", prod: i.prod || dahil(secili) }));
}
// Ürün satırı: mağaza "seçili ürünler" diyorsa öyle, demiyorsa kapsam söylenmez ("Mağazanın geneli" yazmak yanlış vaat olurdu)
const dahil = secili => [secili ? "Seçili ürünler" : "Kampanyaya dahil ürünler"];
function kayit(brand, title, badge, pct, k) {
  const o = { brand, title, badge, pct, type: k.type }; if (k.perk) o.perk = k.perk; Object.assign(o, { gen: k.gen, prod: k.prod, channel: k.channel, src: k.src });
  if (k.start) o.start = k.start; o.end = k.end;
  // Gün içinde biten: gerçek bitiş anı "son"da; "end" bir önceki gün (bu alanı bilmeyen eski uygulama bittikten sonra göstermesin)
  if (k.anlik || k.saat) { const son = k.anlik || k.end + "T" + k.saat + ":00+03:00"; o.son = new Date(son).toISOString(); o.end = istanbul(Date.parse(son) - 864e5); if (o.start && o.start > o.end) return null; }
  return o;
}
const istanbul = ms => new Date(ms + 108e5).toISOString().slice(0, 10);

/* ---------- mağaza sayfaları ---------- */
const OKU = {
  // Koton: her kampanya ayrı kutuda (başlık + açıklama)
  koton: (h, u, b) => h.split(/<div class="project__item\b/).slice(1).map(p => { const t = (p.match(/<h4[^>]*>([\s\S]*?)<\/h4>/) || [])[1], g = (p.match(/<div class="project__description">([\s\S]*)/) || [])[1]; return t && g ? blok("koton", metin(t), metin(g.split(/<\/section>/)[0]), u, b) : null; }),
  // Saat&Saat: her metin kutusunun ilk satırı başlık, gerisi koşul. Eski kampanyalar da sayfada durur; tarihi geçen alınmaz
  saatsaat: (h, u, b) => h.split(/<div data-content-type="text"/).slice(1).map(p => { const s = metin("<div" + p.split(/<figure|<footer/)[0]).split("\n"); return s.length > 1 && s.join("").length < 6000 ? blok("saatsaat", s[0], s.slice(1).join("\n"), u, b) : null; }),
  // Hatemoğlu: kampanyanın kendi sayfası; koşullar "*" ile başlayan satırlar
  hatemoglu: (h, u, b, baslik) => { const g = metin(h).split("\n").filter(s => /^\*/.test(s)); return [baslik && g.length ? blok("hatemoglu", baslik, g.join("\n"), u, b) : null]; },
  // Hotiç: ana sayfada kampanya başlığı ve altında "Kampanya 31/12/2026 tarihine kadar devam edecektir."
  hotic: (h, u, b) => { const s = metin(h).split("\n"), i = s.map((x, j) => /^Kampanya .{0,20}20\d\d tarihine kadar (?:devam edecektir|geçerlidir)\.?$/i.test(x) ? j : -1).filter(j => j >= 0); if (i.length !== 1) return [];
    const ust = s.slice(Math.max(0, i[0] - 10), i[0]).filter(x => /[%]|bedava|öde/i.test(x)); return ust.length === 1 ? [blok("hotic", ust[0], s[i[0]], u, b)] : []; }
};
// Hatemoğlu kampanya listesi: başlığı tanınan kampanyaların sayfaları
const hatemogluListe = (h, kok) => { const l = new Map(); for (const m of h.matchAll(/<a\b[^>]*>/g)) { const ad = (m[0].match(/aria-label="link for ([^"]+)"/) || [])[1], yol = (m[0].match(/href="([^"]+)"/) || [])[1]; if (!ad || !yol) continue;
  let u; try { u = new URL(coz1(yol), kok); } catch (e) { continue; } const a = coz1(ad).trim(); if (u.origin === new URL(kok).origin && u.pathname !== "/" && !l.has(u.href) && (indirim(a) || KART.some(k => k[2].test(kucuk(a))))) l.set(u.href, a); } return [...l]; };

/* Akinon mağazaları (Koton, M&S…): ürünün JSON görünümündeki sepet teklifleri. ornek: [{ now (Dipbu fiyatı), l: basket_offers }]
   Yalnızca bitiş anı yazan ve en az 2 örnek üründe geçen teklif. Oran yazıyorsa mağazanın hesabıyla doğrulanır: tek adette
   discount / price o orana eşit olmalı. Dipbu fiyatı zaten sepet tutarıysa başlıkta söylenir (iki kez indirim sanılmasın). */
function akinon(marka, ornek, basamak, kaynak, simdi) {
  const G = new Map(); for (const x of ornek) for (const o of x.l || []) { const k = o.pk + "|" + o.label; (G.get(k) || G.set(k, []).get(k)).push([x.now, o]); }
  const cik = [];
  for (const g of G.values()) {
    const o = g[0][1], bs = Date.parse(o.start_datetime || ""), sn = Date.parse(o.end_datetime || ""), et = kucuk(o.label); if (g.length < 2 || !(sn > simdi) || bs > simdi || KOD.test(et) || UYE.test(et) || ILK.test(et) || (o.client_types || []).length) continue;
    const k = { type: "indirim", gen: HERKES, prod: dahil(true), channel: "online", src: kaynak, start: isNaN(bs) ? undefined : istanbul(bs) };
    const s = new Date(sn + 108e5).toISOString().slice(11, 16); if (s >= "23:50") k.end = istanbul(sn); else if (s < "00:10") k.end = istanbul(sn - 36e5); else k.anlik = new Date(sn).toISOString();
    const t = basamak(o.label), parca = String(o.label).split(/[|+;]/).length;
    if (t.length) { if (t.length === parca && t.length <= 4 && t.every((x, i) => !i || x[1] > t[i - 1][1])) cik.push(kayit(marka, "Seçili ürünlerde sepette " + basamakMetni(t), tl(t[t.length - 1][1]) + (t.length > 1 ? "'ye varan" : ""), 0, k)); continue; }
    const i = indirim(o.label); if (!i || !/^(?:sepette )?%\d+ indirim$/.test(i.ne)) continue;
    const w = g.map(([now, y]) => [now, y.listing_kwargs || {}]); if (!w.every(([, y]) => y.quantity === 1 && +y.price > 0 && Math.abs(+y.discount / +y.price * 100 - i.pct) < 0.2)) continue;
    const icinde = w.filter(([now, y]) => Math.abs(now - y.discounted_total_price) < 1).length;
    if (icinde && icinde < w.length) continue;   // kiminin fiyatına dahil, kimininkine değil: tek cümleyle doğru söylenemez
    cik.push(kayit(marka, "Seçili ürünlerde sepette %" + i.pct + " indirim" + (icinde ? " (Dipbu'daki fiyata dahil)" : ""), "%" + i.pct, i.pct, k));
  }
  return cik.filter(Boolean);
}
const tekil = l => { const g = new Set(); return l.filter(c => c && !g.has(c.title) && g.add(c.title)); };
module.exports = { KAPSAM: [dahil(true)[0], dahil(false)[0]], metin, tarih, indirim, blok, akinon, OKU, hatemogluListe, tekil, istanbul };
