/* Mağaza açıklamasından kısa alıntı ve kumaş bilgisi: ürün listesi (tools/build-products.js) ve katalog
   (tools/build-catalog.js) aynı kuralları kullanır. Yalnızca mağazanın kendi metninden alınır; hiçbir şey uydurulmaz. */
"use strict";
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "-", hellip: "…",
  ccedil: "ç", Ccedil: "Ç", ouml: "ö", Ouml: "Ö", uuml: "ü", Uuml: "Ü", deg: "°", reg: "", trade: "", eacute: "é" };
const unEnt = t => t.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] !== undefined ? ENT[n] : " ");
// HTML'den düz metin parçaları (paragraf ve madde başına bir parça)
const segs = h => unEnt(String(h || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|li|div|h\d|ul|ol|tr)>|<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, " ")).split("\n").map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean);
const DESC_MAX = 320;
// Açıklama: mağazanın metninden kısa bir alıntı (tamamı mağazanın sayfasındadır). Ürün adını yineleyen ilk satır atlanır.
/* Mağaza açıklamasının başındaki kendi başlığı ("Ürün Açıklaması", "Product Description") atılır:
   sayfada zaten "Ürün açıklaması" başlığı var, iki kez yazılması baştan savma görünüyor.
   Büyük harfte I → i olduğu için ı ve i birlikte aranır. */
const BASLIK = /^\s*([üu]r[üu]n\s*)?a[çc][ıi]klamas[ıi](?![a-zçğıöşü])\s*[:•\-–]?\s*$|^\s*product\s*description\s*[:•\-–]?\s*$/i;
/* Mağazanın arama motoru için yazdığı kalıp cümle açıklama değildir ("… hotic.com.tr'de. Ürünü detaylı incelemek ve
   güvenle online sipariş vermek için hemen tıkla."); böyle metin hiç gösterilmez. */
const KALIP = /[üu]r[üu]n[üu]\s+(?:detayl[ıi]\s+)?incelemek\s+ve\s+(?:g[üu]venle\s+)?(?:online\s+)?sipari[şs]\s+vermek\s+i[çc]in\s+hemen\s+t[ıi]kla|[üu]r[üu]n[üu]\s+\S+\.com(?:\.tr)?['’](?:da|de|ta|te)\.?\s*$/i;
function descOf(h, name, max) {
  const MAX = max || DESC_MAX;
  const nn = String(name).toLocaleLowerCase("tr").trim();
  const parts = segs(h).filter(x => !BASLIK.test(x))
    .map(x => x.replace(/^\s*([üu]r[üu]n\s*)?a[çc][ıi]klamas[ıi](?![a-zçğıöşü])\s*[:•\-–]?\s*/i, ""))
    .filter((x, i) => { const l = x.toLocaleLowerCase("tr"); return x.length > 3 && !(i === 0 && l.length > 5 && (l === nn || nn.includes(l) || l.includes(nn)) && l.length < nn.length + 12); });
  let t = parts.join(" ").replace(/^\s*[üuÜU]r[üuÜU]n\s+h[iİıI]kayes[iİıI]\s*[:•\-–]?\s*/i, "");   // Puma: "ÜRÜN HİKAYESİ …"
  if (t.length < 40 || /https?:|www\./i.test(t) || KALIP.test(t)) return "";
  if (t.length > MAX) {
    const cut = t.slice(0, MAX), i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "));
    t = i > 120 ? cut.slice(0, i + 1) : cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
  }
  return t;
}
// Kumaş / materyal: alan HTML ise yalnızca yüzde içeren maddeler alınır (bakım ve kalıp notları değil)
function fabOf(h) {
  const html = /<[a-z]/i.test(String(h)), parts = segs(h);
  let t = (html ? parts.filter(x => /%\s?\d/.test(x)) : parts).join(" ");
  t = t.replace(/(\d)(?=[A-ZÇĞİÖŞÜ][a-zçğıöşü])/g, "$1 · ").replace(/\s+/g, " ").trim();
  // Üretim sistemi notu gibi görünen (gramaj, işlem kodu) ya da %0 içeren değerler gösterilmez
  if (t.length < 3 || t.length > 220 || /https?:|www\./i.test(t) || /^(na|n\/a|-|yok|diğer|diger|0)$/i.test(t) || /g\/m²|\(FUN\/|finishing|piece dyed|parça boyalı/i.test(t) || /(^|[^\d.,])(%\s?0|0\s?%)(?![\d.,])/.test(t) || /\d,\s?%\s?\d/.test(t)) return "";
  return t;
}
/* Kumaş bileşimi açıklamanın içinden: "%100 Pamuk", "%53 Pamuk, %24 Naylon", "60% cotton" gibi yüzdeli malzemeler ya da
   "Materyal: Deri" satırı. Yalnızca bilinen malzeme adları alınır ("%30 indirim" kumaş sayılmaz). */
const MALZEME = "pamuk|cotton|polyester|poliester|viskon|viscose|elastan|elastane|likra|lycra|spandex|keten|linen|yün|yun|wool|akrilik|acrylic|naylon|nylon|poliamid|polyamide|modal|ipek|silk|kaşmir|kasmir|cashmere|deri|leather|süet|suet|suede|lyocell|tencel|rayon|polar|kadife|velvet|denim|tekstil|textile|polyurethane|poliüretan|pu|kauçuk|rubber|eva|metal|çelik|celik|steel|altın|gümüş|porselen|seramik|cam|bambu|bamboo|alpaka|alpaca|tiftik|mohair|merserize|organik pamuk|geri dönüştürülmüş polyester";
const YUZDE = new RegExp("(%\\s?\\d{1,3}(?:[.,]\\d)?\\s?(?:" + MALZEME + ")[a-zçğıöşü]*|\\d{1,3}(?:[.,]\\d)?\\s?%\\s?(?:" + MALZEME + ")[a-zçğıöşü]*)", "gi");
const ETIKET = new RegExp("(?:materyal|malzeme|kumaş|kumas|material|içerik|icerik|composition|dış malzeme|üst malzeme|ust malzeme)\\s*[:;]\\s*([^.;\\n]{2,60})", "i");
function kumasAyikla(h) {
  const t = segs(h).join(" ");
  // Aynı malzeme iki biçimde yazılabilir ("%100 Pamuk … 100% Pamuk"): malzeme adına göre bir kez sayılır
  const gor = new Set(), yz = [];
  (t.match(YUZDE) || []).forEach(x => { const m = x.replace(/[\d.,%\s]+/g, " ").trim().toLocaleLowerCase("tr"); if (!gor.has(m)) { gor.add(m); yz.push(x.replace(/\s+/g, " ").trim()); } });
  if (yz.length && !yz.some(x => /(^|[^\d])0\s?%|%\s?0(?![\d])/.test(x))) {
    const top = yz.reduce((n, x) => n + (+(x.match(/\d{1,3}/) || [0])[0]), 0);
    if (top <= 100 * Math.max(1, Math.ceil(yz.length / 4)) + 1) return yz.slice(0, 5).map(x => x.charAt(0) === "%" ? x : x).join(", ");
  }
  const m = t.match(ETIKET);
  if (m && new RegExp("(" + MALZEME + ")", "i").test(m[1])) return m[1].replace(/\s+/g, " ").trim().replace(/^./, c => c.toLocaleUpperCase("tr"));
  return "";
}
module.exports = { unEnt, segs, descOf, fabOf, kumasAyikla, DESC_MAX };
