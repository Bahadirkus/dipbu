/* Ürün açılınca fiyat ve stok mağazanın kendi sayfasından okunur (GET /anlik?m=<mağaza>&u=<ürün adresi>).
   Kurallar: yalnızca robots.txt'si izin veren ve sayfası engelsiz açılan mağazalar (MAGAZA); kendimizi açıkça tanıtırız; bot koruması ya da
   doğrulama görülürse (401/403/429/503) o mağazaya 24 saat hiç istek gitmez, aşmaya çalışılmaz. Aynı ürün 20 dakikada en çok bir kez, bir
   mağaza saniyede en çok bir ve günde en çok yönetim sayfasındaki sınır (GUNLUK) kadar okunur. Yapay zekâ kullanılmaz. Sayfa açıkça söylemiyorsa sonuç boştur, tahmin yok.
   Cevap: { t, now, old, stok, sz, bp? (yalnız sepette geçerli tutar) } · { yok: 1 } ürün mağazada kalkmış · { bos: neden, kod? } okunamadı (uygulama eldekini saatiyle gösterir).
   GET /anlik?tuk=1: son bir günde mağazasında tükendiği ya da kalktığı görülen ürünler { l: [[adres, an], ...] }; uygulama bunları herkese göstermez. */
const UA = "DipbuBot/1.0 (+https://dipbu.app)", DK = 60e3, TAZE = 20 * DK, GUNLUK = 3000;   // GUNLUK: ayar okunamazsa; asıl değer yönetim sayfasındaki "anlik" ayarı (api/hak.js GENEL_AYAR)
// M&S: yapılandırılmış fiyat etiket fiyatıdır; ödenecek tutar sayfada "SEPETTE 2294.92 2699.90" diye yazar, sepetFiyati onu ayrıca okur (22 Aralık 2026 ölçümü)
export const MAGAZA = { ms: "www.marksandspencer.com.tr", sportive: "www.sportive.com.tr", puma: "tr.puma.com", hatemoglu: "www.hatemoglu.com", koton: "www.koton.com", gap: "gap.com.tr", saatsaat: "www.saatvesaat.com.tr",
  slazenger: "www.slazenger.com.tr", kutahyaporselen: "kutahyaporselen.com", columbia: "www.columbia.com.tr", hotic: "www.hotic.com.tr", jeanslab: "www.jeanslab.com", tac: "www.tac.com.tr", linens: "www.linens.com.tr" };
const ENGEL = s => s === 401 || s === 403 || s === 406 || s === 429 || s === 503;   // 406: Hatemoğlu ve Kütahya sunucumuza böyle yanıt verdi (23 Aralık 2026); ret sayılır, 24 saat istenmez
const temiz = v => String(v == null ? "" : v).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const say = v => { if (typeof v === "number") return v; let s = String(v || "").replace(/[^\d.,]/g, ""); s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""); return +s || 0; };
const stokta = a => /instock|in_stock|limitedavailability|onlineonly/i.test(String(a || "")) && !/outofstock|soldout|discontinued/i.test(String(a || ""));

/* robots.txt (tools/feed/robots.js'in küçüğü): bize ("dipbubot") ya da herkese yazılmış grupta en uzun eşleşen kural; eşitlikte izin */
export function robotIzin(metin, yol) {
  const G = []; let g = null, ust = false;
  for (let l of String(metin || "").split(/\r?\n/)) {
    const m = l.replace(/#.*$/, "").trim().match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!ust || !g) G.push(g = { ua: [], k: [] }); g.ua.push(v.toLowerCase()); ust = true; continue; }
    ust = false; if (g && v && (k === "allow" || k === "disallow")) g.k.push([k === "allow", v]);
  }
  const bize = G.filter(x => x.ua.some(u => u && u !== "*" && "dipbubot".includes(u))), sec = bize.length ? bize : G.filter(x => x.ua.includes("*")); let en = null;
  for (const [izin, d0] of sec.flatMap(x => x.k)) {
    const son = d0.endsWith("$"), d = son ? d0.slice(0, -1) : d0, re = new RegExp("^" + d.split("*").map(x => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (son ? "$" : "")), uz = d0.replace(/\*/g, "").length;
    if (re.test(yol) && (!en || uz > en[1] || (uz === en[1] && izin))) en = [izin, uz];
  }
  return en ? en[0] : true;
}
/* Sayfadaki yapılandırılmış veri: Next.js mağazaları (Hotiç, Jeanslab, Columbia, Taç, Linens) ve JSON-LD. Kurallar tools/feed/sayfa-beden.js ile aynı. */
export function sayfaOku(h, simdi = Date.now()) {
  const nx = h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nx) { let p = null; try { p = JSON.parse(nx[1]).props.pageProps.product; } catch (e) {} const f = p && p.price;
    if (f && f.newPrice > 0 && (!f.currencyCode || f.currencyCode === "TRY") && Array.isArray(p.variants)) {
      let now = f.newPrice; const gez = x => Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x).flatMap(gez) : [];
      for (const x of gez((p.sectionGroupedTexts || {}).ProductDetail)) {   // tek üründe geçerli, tarihi süren sepet fiyatı
        const m = x && x.showOnWeb && /^(?:1 Üründe )?Sepette (\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?) TL$/.exec(temiz(x.text)); if (!m) continue;
        const v = say(m[1].includes(",") ? m[1] : m[1] + ",00"); if (Date.parse(x.startDate + "+03:00") <= simdi && simdi <= Date.parse(x.endDate + "+03:00") && v > 0 && v < now) now = v;
      }
      const vr = p.addToBasketDisabled ? [] : p.variants.filter(v => v.quantity > 0), B = /^(size|beden|numara|ebat)$/i;
      return { now, old: Math.max(f.oldPrice || 0, f.newPrice), stok: vr.length > 0, sz: [...new Set(vr.map(v => { const s = [].concat(v.specs || []).find(q => B.test(String(q.specName || ""))) || (B.test(String(v.specName || "")) ? v : null); return s ? temiz(s.specValueName) : ""; }).filter(Boolean))] };
    } }
  const N = [], gez = o => { if (Array.isArray(o)) o.forEach(gez); else if (o && typeof o === "object") { N.push(o); if (o["@graph"]) gez(o["@graph"]); } };
  for (const m of h.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) { try { gez(JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, " "))); } catch (e) {} }
  const U = N.filter(o => [].concat(o["@type"] || []).some(t => /^Product(Group)?$/.test(t))), T = [];
  const ekle = (of, bd) => [].concat(of || []).forEach(o => { if (!o) return; if (o.offers) return ekle(o.offers, bd); T.push({ p: say(o.price || o.lowPrice || (o.priceSpecification || {}).price), a: o.availability, b: temiz(bd || (o.size && (o.size.name || o.size)) || (o.itemOffered && o.itemOffered.size)) }); });
  U.forEach(o => { ekle(o.offers, ""); [].concat(o.hasVariant || []).forEach(v => ekle(v.offers, v.size && (v.size.name || v.size))); });
  const F = [...new Set(T.map(t => t.p).filter(p => p > 0))]; if (!F.length || !T.some(t => t.a)) return null;   // stok yazmıyorsa bilinmiyor
  const v = T.filter(t => stokta(t.a)), fv = [...new Set(v.map(t => t.p).filter(p => p > 0))];
  if (fv.length > 1) return null;   // bedenlerin fiyatı farklı: tek fiyat söylenemez
  const pm = v.length && magentoBeden(h, String((U.find(o => o.sku) || {}).sku || ""), fv[0]); if (pm) return { now: fv[0], old: 0, stok: pm.length > 0, sz: pm };
  return { now: fv[0] || F[0], old: 0, stok: v.length > 0, sz: [...new Set(v.map(t => t.b).filter(Boolean))] };
}
/* Puma: yapılandırılmış veride beden yoktur; bedenler sayfanın seçim ayarındadır (spConfig) ve bütün renkler bir aradadır. Rengi ürün kodu
   (395205_54) ile o rengin görsel adresi (/395205/54/) eşler; eşleşmezse ya da fiyatı tutmuyorsa null (beden söylenmez). "products": stoktakiler. */
function magentoBeden(h, sku, fiyat) {
  const k = sku.match(/^(\d{5,7})_(\d{2,3})$/), i = k ? h.indexOf('"spConfig"') : -1; if (i < 0) return null;
  let d = 0, q = false, j = h.indexOf("{", i); const b = j; if (b < 0) return null;
  for (; j < h.length; j++) { const c = h[j]; if (q) { if (c === "\\") j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === "{") d++; else if (c === "}" && !--d) break; }
  let c; try { c = JSON.parse(h.slice(b, j + 1)); } catch (e) { return null; }
  const N = Object.values(c.attributes || {}), renk = N.find(n => n.code === "color"), bed = N.find(n => n.code === "size"); if (!renk || !bed || !c.images) return null;
  const yol = "/" + k[1] + "/" + k[2] + "/", R = (renk.options || []).filter(o => (o.all_products || o.products || []).some(p => JSON.stringify(c.images[p] || "").replace(/\\\//g, "/").includes(yol))); if (R.length !== 1) return null;
  const P = new Set((R[0].products || []).map(String)); if ([...P].some(p => { const f = ((c.optionPrices || {})[p] || {}).finalPrice; return !f || Math.abs(f.amount - fiyat) > 0.01; })) return null;
  return (bed.options || []).filter(o => (o.products || []).some(p => P.has(String(p)))).map(o => temiz(o.label)).filter(Boolean);
}
/* Sayfada görünen, yalnızca sepette geçerli tutar: [sepet, etiket] ya da null. Yapılandırılmış fiyat M&S'te etikettir, Hatemoğlu ve Sportive'de
   sepet tutarıdır; ikisinden biri onunla aynı değilse o yazı bu ürünün değildir (öneri kartları karışmaz). 22 Aralık 2026'da görülen yazılar:
     Saat&Saat "Sepette 150TL indirim" ve hemen altında mağazanın hesapladığı tutar (formatPrice(3033.0000)) · Kütahya "689 TL Fiyat Alarmı Sepette %40
     İndirim 413 TL" (sayfa kuruşu yazmaz, yüzdeyle tam tutar bulunur; bir liradan fazla ayrılırsa okunmaz) ·
     M&S "SEPETTE 2294.92 2699.90" · Hatemoğlu "698,00 TL Sepette EKSTRA %20 558,40 TL" · Sportive "Sepette %30 İndirim 874,93 TL 1.249,90 TL" */
const TLY = "(\\d{1,3}(?:\\.\\d{3})*(?:,\\d{2})?) TL", SEPET = {   // [kalıp, sepet tutarının sırası, etiketin sırası, yapılandırılmış fiyatın sırası (0: ikisinden biri)]
  ms: [/SEPETTE (\d+\.\d{2}) (\d+\.\d{2}) /g, 1, 2, 2], hatemoglu: [new RegExp(TLY + " Sepette EKSTRA %\\d+ " + TLY, "g"), 2, 1, 0], sportive: [new RegExp("Sepette (?:%\\d+ )?.ndirim " + TLY + " " + TLY, "g"), 1, 2, 1] };
const SONRA = new Set(["tac", "linens", "slazenger"]);   // "1.199,00 TL Sepette 599,50 TL" (Slazenger kuruşu ayrı yazar: "1.008 , 68 TL"); 24 Aralık 2026: Taç'ta 42 sayfanın 34'ü, Linens'te 30'un 30'u
/* Çoklu alım kampanyası ("2. ürüne %50", "3 al 2 öde") yazan üründe sepet tutarı ancak tek ürün için geçerli olduğu aynı yerde yazıyorsa alınır: "Tekli Alımda %25 Az Öde!"
   (Taç), "İlk Ürün %20 Sonrakilerde %50" (Hatemoğlu); yüzde hesaplanan indirimle aynı olmalı. Yazmıyorsa sepetFiyati [etiket, etiket] döner: etiket geçerlidir.
   Yazısı eksik ama tek ürünlük sepette denenmiş kampanya KANIT'ta: Linens "lisanslı 2. ürüne %50", sepette "Lisanslı Tekli Alımda %25" (25 Aralık 2026, 490 → 367,50);
   Taç "2. Ürüne %50": mağaza aynı gün öğlen "Tekli Alımda %25" yazısını sayfadan kaldırdı, tek ürünlük sepet yine 3.745 → 2.808,75;
   Hatemoğlu adının üstünde "%50 İNDİRİM" rozeti olan ürün, sepette "Net %50 İndirim" (498 → 249; "İlk Ürün %20 Sonrakilerde %50" yazsa da). Yüzde yine tutmalı.
   Yazı ürünün kendi verisinden (Next.js: rozetler ve ürün yazıları), öbür mağazalarda fiyatın hemen çevresinden okunur; sayfanın başka yerindeki kampanya karışmaz. */
const COKLU = /(?:(?:^|[^\d.,])[2-9]\s*\.?|ikinci|üçüncü|iki|üç)\s*(?:ürün(?:e|ü|de|\s+ve\s|\s+al)|adet(?:e|te|\s+ve\s|\s+al)|al(?![a-zçğıöşü]))|sonraki(?:ler|\s+ürün)|çoklu al/, TEKLI = /(?:tekli alım\S*|tek ürün\S*|(?:ilk|1\.)\s*ürün\S*)\s+%\s*(\d+)/g;
const KANIT = { tac: t => t.includes("2. ürüne %50") && 25, linens: t => t.includes("lisanslı 2. ürüne %50") && 25, hatemoglu: t => (/%\s?(\d+) indirim.{0,160}ürün kodu/.exec(t) || [])[1] };
export function tekliMi(yazi, b, e, m) { const t = String(yazi).toLocaleLowerCase("tr"), k = KANIT[m] && +KANIT[m](t); return !COKLU.test(t) || [...t.matchAll(TEKLI), ...(k ? [[0, k]] : [])].some(x => Math.abs(e * (1 - x[1] / 100) - b) < Math.max(1, e * 0.002)); }
function urunYazisi(h) {
  const m = h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) return null;
  try { const p = JSON.parse(m[1]).props.pageProps.product, l = (p.badges || []).map(x => x && x.name); (function gez(o) { if (o && typeof o === "object") for (const k in o) k === "text" && typeof o[k] === "string" ? l.push(o[k]) : gez(o[k]); })((p.sectionGroupedTexts || {}).ProductDetail); return l.filter(Boolean).join(" | "); } catch (e) { return null; }
}
export function sepetFiyati(m, h, now) {
  const s = sepetOku(m, h, now); if (!s) return null;
  let y = urunYazisi(h); if (y === null) { const i = s[2]; y = i ? i.t.slice(Math.max(0, i.i - 420), i.i + 200) : ""; }
  return tekliMi(y, s[0], s[1], m) ? [s[0], s[1]] : [s[1], s[1]];
}
const yaz = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
/* Linens bazı ürünlerde "Sepette" yazmadan indirimli tutarı, ardından üstü çizili etiketi yazar: "… Yüz Havlusu Ekru 559,00 TL 1.129,00 TL" (yapılandırılmış fiyat 1.129'dur; tek ürünlük
   sepet 1.129'dan 570 düşer; 29 Aralık 2026: sepet tutarı bulunmayan 129 sayfanın 38'i). Yalnız ürünün kendi adının hemen ardındaysa alınır: öneri kartı karışmaz. Yanında ya da rozetinde üyelik, kupon, kod, kart, uygulama,
   en az tutar ya da adet şartı yazıyorsa alınmaz. */
const KOSUL = /üye(?:ye|ler|lik|ne|si|\s|$)|kupon|indirim kod|promosyon|kod(?:u|uyla|unu)?(?:\s|$)|banka|kartı|kartlar|kredi kart|uygulama(?:ya|da)|ilk (?:alışveriş|sipariş)|yeni müşteri|üzeri|en az|adet/;   // herkese ve tek ürüne geçerli değil
function cizili(h, y, now, f) {
  const m = h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/), duz = v => v.replace(/&(?:#x27|#39|apos);/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " "); if (!m) return null;
  let ad = ""; try { ad = duz(String(JSON.parse(m[1]).props.pageProps.product.productName || "")).trim(); } catch (e) { return null; }
  const t = duz(y); for (let i = ad ? t.indexOf(ad) : -1; i >= 0; i = t.indexOf(ad, i + 1)) {
    const x = new RegExp("^ " + TLY + " " + TLY + "(?! \\d)").exec(t.slice(i + ad.length, i + ad.length + 60)), b = x && f(x[1]);
    if (x && Math.abs(f(x[2]) - now) < 0.01 && b > now * 0.2 && b < now) return KOSUL.test(((urunYazisi(h) || "") + " | " + t.slice(i + ad.length + x[0].length, i + ad.length + 300).split(/Renk:|Beden|Ürün Detayları/)[0]).toLocaleLowerCase("tr")) ? null : [b, now, { t, i }];
  }
  return null;
}
function sepetOku(m, h, now) {
  if (!(now > 0)) return null;
  if (m === "saatsaat") {
    const l = [...h.matchAll(/>\s*Sepette\s+(%?)\s*(\d+(?:[.,]\d+)*)\s*(?:TL)?\s+indirim\s*<\/span>\s*<span[^>]*formatPrice\((\d+(?:\.\d+)?)\)/gi)].map(x => { const s = +x[3], y = say(x[2].includes(",") ? x[2] : x[2] + ",00"); return [s, x[1] ? now : Math.round((s + y) * 100) / 100, x[1] ? Math.abs(now * (1 - y / 100) - s) < 1 : Math.abs(now - s) < 0.01 || Math.abs(now - s - y) < 0.01]; });
    return l.length && l.every(x => x[2] && x[0] === l[0][0] && x[1] === l[0][1] && x[0] > 0 && x[0] < x[1]) ? [l[0][0], l[0][1], { t: yaz(h), i: yaz(h.slice(0, h.search(/>\s*Sepette\s+%?\s*\d/i))).length }] : null;   // yapılandırılmış fiyat sepet tutarıdır (3.033), etiket 3.183
  }
  const K = m === "kutahyaporselen" ? 1 : SONRA.has(m) ? 2 : SEPET[m]; if (!K) return null;
  const t = yaz(h);
  if (SONRA.has(m)) {   // sayfada etiket fiyatının ilk geçtiği yerin hemen ardında "Sepette" yazmalı: aynı fiyatlı öneri kartı karışmaz
    const y = t.replace(/(\d) , (\d{2}) TL/g, "$1,$2 TL"), f = v => +v.replace(/\./g, "").replace(",", "."), P = [...y.matchAll(new RegExp(TLY + "(?: Sepette " + TLY + ")?", "g"))].find(x => Math.abs(f(x[1]) - now) < 0.01), b = P && P[2] ? f(P[2]) : 0;
    return b > now * 0.2 && b < now ? [b, now, { t: y, i: P.index }] : m === "linens" ? cizili(h, y, now, f) : null;
  }
  const tl = v => m === "ms" ? +v : +v.replace(/\./g, "").replace(",", ".");
  if (K === 1) { const x = new RegExp(TLY + " Fiyat Alarmı Sepette %(\\d+) İndirim " + TLY).exec(t), b = x && Math.round(now * (100 - x[2])) / 100; return x && Math.abs(tl(x[1]) - now) < 1 && Math.abs(b - tl(x[3])) < 1 && b < now ? [b, now, { t, i: x.index }] : null; }
  for (const x of t.matchAll(K[0])) { const b = tl(x[K[1]]), e = tl(x[K[2]]); if ((K[3] ? [K[3]] : [1, 2]).some(i => Math.abs(tl(x[i]) - now) < 0.01) && b > 0 && b < e) return [b, e, { t, i: x.index }]; }
  return null;
}
/* Next.js mağazasında (Columbia, Hotiç…) ürün adresi kategori listesine yönleniyorsa ürün kaldırılmıştır: sayfada liste var, ürün yok
   (22 Aralık 2026: Columbia'da böyle 37 adres; bakılan 3'ünün barkodu yönlendiği listede yok). */
export function kategoriSayfasi(h) { const m = h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); try { const p = JSON.parse(m[1]).props.pageProps; return !!p.productList && !p.product; } catch (e) { return false; } }
/* Mağaza ürünün adresini değiştirmiş olabilir (27 Aralık 2026: Koton'da 30 ürünün 20'si, GAP'te 30'un 23'ü, Columbia'da birkaçı başka adrese yönleniyordu; hepsi aynı ürün, fiyatları aynıydı,
   ama "başka sayfa" sayıldığı için okunmuyordu). Aynı ürün olduğu yalnız mağazanın kendi numarasından söylenir: "-p-40918"; Koton'da adın sonundaki numara (17.256 üründe her numara tek ürün,
   sonuna gelen -1, -2 bedendir); "/product/335368/" adresinde sayfanın kendi numarası. GAP'te "-siyah" ile "-siyah-4" iki ayrı ton olabilir ve fiyatları ayrılabilir: söylenmez. */
export function ayniUrun(m, u, son, h) {
  let a, b; try { a = new URL(u); b = new URL(son); } catch (e) { return false; } if (a.origin !== b.origin) return false;
  const yol = x => x.pathname.replace(/\/+$/, ""), no = (x, re) => (re.exec(yol(x)) || [])[1]; if (yol(a) === yol(b)) return true;
  const pk = (m === "koton" || m === "gap") && no(a, /^\/product\/(\d+)$/); if (pk) return (/\bpk\s*=\s*"(\d+)"/.exec(h) || [])[1] === pk;
  const re = m === "koton" ? /-(\d{6,8})(?:-\d{1,2})?$/ : ["columbia", "hotic", "jeanslab"].includes(m) ? /-p-(\d+)$/ : null; return !!re && !!no(a, re) && no(a, re) === no(b, re);
}
const cek0 = (cek, u) => cek(u, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml", "accept-language": "tr-TR,tr;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(8000) });
const yolu = u => { const x = new URL(u); return x.pathname + x.search; };
export async function anlikOku(D, m, adres, simdi = Date.now(), cek = fetch) {
  let x; try { x = new URL(adres); } catch (e) { return { bos: "adres" }; }
  if (!MAGAZA[m] || x.protocol !== "https:" || x.hostname !== MAGAZA[m] || x.port || x.username || adres.length > 600) return { bos: "adres" };
  x.hash = ""; const u = x.href, k = await D.anlikAl(u, m, simdi, TAZE, GUNLUK); if (k.veri) return k.veri; if (k.bos) return { bos: k.bos };
  const bitir = (v, ek) => D.anlikYaz(u, m, simdi, v, ek).then(() => v);
  try {
    let rb = k.robots;
    if (rb == null) { const r = await cek0(cek, x.origin + "/robots.txt"); if (r.status !== 200 && r.status !== 404) return bitir({ bos: "izin" }, { dur: 1 }); rb = r.status === 200 ? (await r.text()).slice(0, 60000) : ""; if (/<html/i.test(rb)) return bitir({ bos: "izin" }, { dur: 1 }); await D.anlikRobots(m, rb, simdi); }
    if (!robotIzin(rb, yolu(u))) return bitir({ bos: "izin" });
    const r = await cek0(cek, u); if (ENGEL(r.status)) return bitir({ bos: "engel" }, { dur: 1 });
    if (r.status === 404 || r.status === 410) return bitir({ t: simdi, yok: 1 });
    if (r.status !== 200) return bitir({ bos: "hata", kod: r.status });
    const h = await r.text(); if (/cf-challenge|Just a moment|captcha-delivery/i.test(h.slice(0, 5000))) return bitir({ bos: "engel" }, { dur: 1 });
    if (r.url && new URL(r.url).pathname !== x.pathname && !ayniUrun(m, u, r.url, h)) return bitir(kategoriSayfasi(h) ? { t: simdi, yok: 1 } : { bos: "başka sayfa" });   // başka ürüne ya da ana sayfaya yönlendi: o fiyat bu ürünün değil
    const v = sayfaOku(h, simdi); if (v && !v.stok && /[?&]integration_size(?:_id)?=/.test(r.url || "")) return bitir({ bos: "beden" });   // M&S ve Koton yalnız bir bedeni gösterdi: ürün tükenmiş sayılmaz
    const b = v && sepetFiyati(m, h, v.now); if (b) { if (b[0] < b[1]) v.bp = b[0]; v.now = b[1]; } return bitir(v ? Object.assign({ t: simdi }, v) : { bos: "veri" });
  } catch (e) { return bitir({ bos: "hata", kod: String((e && (e.name + " " + e.message)) || e).slice(0, 80) }); }
}
/* Günlük sınırın %80'ine gelen mağaza için yöneticiye günde bir bildirim (saatlik işten); sınır dolunca o mağazada yalnız gün sonuna kadar okuma durur. */
export async function anlikBak(D, gonder, simdi = Date.now()) {
  const l = await D.anlikSinir(simdi); if (!l.length) return null;
  return gonder({ baslik: "Canlı fiyat sınırına yaklaşıldı", metin: l.map(x => x.m + " " + x.n + "/" + x.sinir).join(", ") + ". Yönetim sayfasında Ayarlar'dan yükseltebilirsin.", yol: "/" });
}
let TUK = null;   // tükenenler listesi 3 dakika bellekte tutulur
export async function anlikIstek(req, env, url, cevap, izinli, D) {
  if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
  if (!D) return cevap({ bos: "kapalı" }, 200, izinli);
  if (url.searchParams.get("tuk")) { const t = Date.now(); if (!TUK || t - TUK.t > 3 * DK) TUK = { t, l: await D.anlikTuk(t - 864e5) }; return cevap({ l: TUK.l }, 200, izinli); }
  return cevap(await anlikOku(D, url.searchParams.get("m") || "", url.searchParams.get("u") || ""), 200, izinli);
}
