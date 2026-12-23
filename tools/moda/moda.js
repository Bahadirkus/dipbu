/* Trend bulgularının kuralları (ağ yok): yazıdan metin ve tarih çıkarma, sözlükle eşleme, hangi trendin yürürlükte olduğu. oku.js ve gunun-kombini.js kullanır.
   Kayıt (data/moda.json): bulgu: [{ id, cins, ad: dergi, url, tarih, alinti }] · yazi: { adres: tarih } okunmuş yazılar · trendler: yürürlüktekiler */
"use strict";
const SOZLUK = require("./sozluk");
const GECERLI_GUN = 150, EN_AZ_KAYNAK = 2;
const gunTR = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10), gunFark = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5), gunEkle = (g, n) => new Date(Date.parse(g) + n * 864e5).toISOString().slice(0, 10);
const HARF = { nbsp: " ", amp: "&", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", ccedil: "ç", Ccedil: "Ç", ouml: "ö", Ouml: "Ö", uuml: "ü", Uuml: "Ü" };
const coz = s => String(s).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, k) => HARF[k] || m);
const norm = s => String(s).toLocaleLowerCase("tr-TR").replace(/[’‘]/g, "'").replace(/i̇/g, "i").replace(/[ıîâûçğöşü]/g, c => ({ "ı": "i", "î": "i", "â": "a", "û": "u", "ç": "c", "ğ": "g", "ö": "o", "ş": "s", "ü": "u" })[c]);
const duz = h => coz(String(h).replace(/<(script|style|noscript|svg|nav|footer|aside|form)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|h[1-6]|li|div|figcaption|blockquote)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

// Liste sayfasındaki moda yazıları (adres → başlık): aynı sitenin, adı trend / giyim diyen yazıları; güzellik, saç, alışveriş ve ünlü haberleri girmez
const OLUR = /trend|moda-|-moda|coat|jacket|kaban|palto|mont|ceket|renk|colou?r|knit|triko|kazak|jean|denim|etek|skirt|pantolon|trousers|cizme|boots|bot-|outfit|kombin|what-to-wear|nasil-giyilir|giyim|menswear|dress/;
const OLMAZ = /guzellik|beauty|makeup|makyaj|hair|\bsac-|nail|tirnak|parfum|fragrance|perfume|skin|cilt|horoscope|burc|dekorasyon|home-decor|gelinlik|wedding|bridal|deals|sale|gift|hediye|discount|bikini|swim|lingerie|\/(tag|author|yazar|video|galeri|category)\//;
function yazilar(h, liste) {
  const L = new Map(), koken = new URL(liste);
  const ekle = (u, b) => { try { const q = new URL(coz(u), liste); q.hash = ""; q.search = ""; const p = norm(decodeURIComponent(q.pathname)); if (q.hostname !== koken.hostname || q.pathname === koken.pathname || p.length < 25 || !/-.*-.*-/.test(p) || !OLUR.test(p) || OLMAZ.test(p)) return; if (!L.has(q.href)) L.set(q.href, b || ""); } catch (e) { /* bozuk adres */ } };
  if (/<(rss|feed)\b/i.test(h.slice(0, 1500))) { for (const m of h.matchAll(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi)) { const u = (m[0].match(/<link>\s*(?:<!\[CDATA\[)?([^<\]\s]+)/i) || m[0].match(/<link[^>]+href="([^"]+)"/i) || [])[1]; if (u) ekle(u, ""); } return L; }
  for (const m of h.matchAll(/<a\b[^>]*?href="([^"#]+)"/gi)) ekle(m[1], "");
  return L;
}
const cinsi = (u, cins) => { const p = "/" + new URL(u).pathname.toLowerCase() + "/"; return /[/-](men|mens|menswear|erkek|erkekler|gentlemen)[/-]/.test(p) ? "erkek" : /[/-](women|womens|kadin)[/-]/.test(p) ? "kadin" : cins; };
// Yazının tarihi yalnız sayfanın kendi yayın tarihi kaydından okunur; yoksa yazı kullanılmaz (tarihsiz bulgu olmaz)
function yaziCoz(h, u) {
  const t = (h.match(/"datePublished"\s*:\s*"(\d{4}-\d\d-\d\d)/) || h.match(/(?:article:published_time|datePublished|pubdate)"[^>]*content="(\d{4}-\d\d-\d\d)/i) || h.match(/content="(\d{4}-\d\d-\d\d)[^"]*"[^>]*(?:article:published_time|datePublished)/i) || h.match(/<time[^>]+datetime="(\d{4}-\d\d-\d\d)/i) || [])[1] || "";
  const g = h.match(/<article\b[\s\S]*<\/article>/i) || h.match(/<main\b[\s\S]*<\/main>/i), baslik = duz((h.match(/<h1\b[\s\S]*?<\/h1>/i) || h.match(/<title>[\s\S]*?<\/title>/i) || [""])[0]);
  const metin = duz(g ? g[0] : h.replace(/<head[\s\S]*?<\/head>/i, "")), ara = [...(g ? g[0] : h).matchAll(/<h[1-4]\b[\s\S]*?<\/h[1-4]>/gi)].map(m => duz(m[0]));
  return { url: u, tarih: t, baslik, ara, metin, reklam: /reklam\s*\|.{0,60}i[sş] birli[gğ]i|^\s*(sponsored|advertisement feature|paid partnership)/im.test(metin.slice(0, 3000)) };
}
// Sözlükteki trend yazıda gerçekten konu mu: başlıkta ya da ara başlıkta geçmeli, ya da metinde en az iki kez
function bul(Y, cins) {
  const l = [], bas = norm([Y.baslik, ...(Y.ara || [])].join("\n")), m = norm(Y.metin);
  for (const s of SOZLUK) {
    if (!(s.kur || {})[cins]) continue;
    const re = new RegExp(s.soz.source, "g"), n = (m.match(re) || []).length; if (!n || (!s.soz.test(bas) && n < 2)) continue;
    const c = Y.metin.split(/(?<=[.!?…])\s+|\n/).find(q => s.soz.test(norm(q))) || ""; if (!c) continue;
    const k = c.trim().split(/\s+/), i = Math.max(0, k.findIndex((_, j) => s.soz.test(norm(k.slice(0, j + 1).join(" ")))) - 7);
    l.push({ id: s.id, cins, alinti: (i ? "…" : "") + k.slice(i, i + 14).join(" ") + (i + 14 < k.length ? "…" : "") });
  }
  return l;
}
function temizle(D, simdi) {
  const g = new Set(); D.bulgu = D.bulgu.filter(b => { const k = [b.id, b.cins, b.url].join("|"); if (g.has(k) || !SOZLUK.some(s => s.id === b.id) || !(gunFark(simdi, b.tarih) <= GECERLI_GUN)) return false; g.add(k); return true; }).sort((a, b) => a.tarih < b.tarih ? 1 : -1);
  for (const u of Object.keys(D.yazi)) if (gunFark(simdi, D.yazi[u]) > GECERLI_GUN + 60) delete D.yazi[u];
  return D;
}
// O gün yürürlükteki trendler: mevsimi uygun, en az iki ayrı dergide, süresi geçmemiş. bitis: ikinci derginin bulgusunun süresinin dolduğu gün
function guncel(D, gun) {
  const l = [], ay = +gun.slice(5, 7);
  for (const s of SOZLUK) for (const cins of ["kadin", "erkek"]) {
    if (!s.ay.includes(ay) || !(s.kur || {})[cins]) continue; const k = {};
    for (const b of (D && D.bulgu) || []) if (b.id === s.id && b.cins === cins && b.tarih <= gun && gunFark(gun, b.tarih) <= GECERLI_GUN && (!k[b.ad] || k[b.ad].tarih < b.tarih)) k[b.ad] = b;
    const v = Object.values(k).sort((a, b) => a.tarih < b.tarih ? 1 : -1); if (v.length < EN_AZ_KAYNAK) continue;
    l.push({ id: s.id, ad: s.ad, tur: s.tur, cins, bitis: gunEkle(v[EN_AZ_KAYNAK - 1].tarih, GECERLI_GUN), kaynaklar: v.map(b => ({ ad: b.ad, url: b.url, tarih: b.tarih, alinti: b.alinti })) });
  }
  return l.sort((a, b) => b.kaynaklar.length - a.kaynaklar.length || (a.id < b.id ? -1 : 1));
}
module.exports = { yazilar, yaziCoz, bul, cinsi, temizle, guncel, norm, gunTR, gunFark, gunEkle, GECERLI_GUN, EN_AZ_KAYNAK };
