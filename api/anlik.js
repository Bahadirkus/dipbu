/* Ürün açılınca fiyat ve stok mağazanın kendi sayfasından okunur (GET /anlik?m=<mağaza>&u=<ürün adresi>).
   Kurallar: yalnızca robots.txt'si izin veren ve sayfası engelsiz açılan mağazalar (MAGAZA); kendimizi açıkça tanıtırız; bot koruması ya da
   doğrulama görülürse (401/403/429/503) o mağazaya 24 saat hiç istek gitmez, aşmaya çalışılmaz. Aynı ürün 20 dakikada en çok bir kez, bir
   mağaza saniyede en çok bir ve günde en çok GUNLUK kez okunur. Yapay zekâ kullanılmaz. Sayfa açıkça söylemiyorsa sonuç boştur, tahmin yok.
   Cevap: { t, now, old, stok, sz, bp? (yalnız sepette geçerli tutar) } · { yok: 1 } ürün mağazada kalkmış · { bos: neden } okunamadı (uygulama eldekini saatiyle gösterir). */
const UA = "DipbuBot/1.0 (+https://dipbu.app)", DK = 60e3, TAZE = 20 * DK, GUNLUK = 3000;
// M&S: yapılandırılmış fiyat etiket fiyatıdır; ödenecek tutar sayfada "SEPETTE 2294.92 2699.90" diye yazar, sepetFiyati onu ayrıca okur (22 Aralık 2026 ölçümü)
export const MAGAZA = { ms: "www.marksandspencer.com.tr", sportive: "www.sportive.com.tr", puma: "tr.puma.com", hatemoglu: "www.hatemoglu.com", koton: "www.koton.com", gap: "gap.com.tr", saatsaat: "www.saatvesaat.com.tr",
  slazenger: "www.slazenger.com.tr", kutahyaporselen: "kutahyaporselen.com", columbia: "www.columbia.com.tr", hotic: "www.hotic.com.tr", jeanslab: "www.jeanslab.com", tac: "www.tac.com.tr", linens: "www.linens.com.tr" };
const ENGEL = s => s === 401 || s === 403 || s === 429 || s === 503;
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
  return { now: fv[0] || F[0], old: 0, stok: v.length > 0, sz: [...new Set(v.map(t => t.b).filter(Boolean))] };
}
/* Sayfada görünen, yalnızca sepette geçerli tutar: [sepet, etiket] ya da null. Yapılandırılmış fiyat M&S'te etikettir, Hatemoğlu ve Sportive'de
   sepet tutarıdır; ikisinden biri onunla aynı değilse o yazı bu ürünün değildir (öneri kartları karışmaz). 22 Aralık 2026'da görülen yazılar:
     M&S "SEPETTE 2294.92 2699.90" · Hatemoğlu "698,00 TL Sepette EKSTRA %20 558,40 TL" · Sportive "Sepette %30 İndirim 874,93 TL 1.249,90 TL" */
const TLY = "(\\d{1,3}(?:\\.\\d{3})*(?:,\\d{2})?) TL", SEPET = {   // [kalıp, sepet tutarının sırası, etiketin sırası, yapılandırılmış fiyatın sırası]
  ms: [/SEPETTE (\d+\.\d{2}) (\d+\.\d{2}) /g, 1, 2, 2], hatemoglu: [new RegExp(TLY + " Sepette EKSTRA %\\d+ " + TLY, "g"), 2, 1, 2], sportive: [new RegExp("Sepette (?:%\\d+ )?.ndirim " + TLY + " " + TLY, "g"), 1, 2, 1] };
export function sepetFiyati(m, h, now) {
  const K = SEPET[m]; if (!K || !(now > 0)) return null;
  const t = h.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  const tl = v => m === "ms" ? +v : +v.replace(/\./g, "").replace(",", ".");
  for (const x of t.matchAll(K[0])) { const b = tl(x[K[1]]), e = tl(x[K[2]]); if (Math.abs(tl(x[K[3]]) - now) < 0.01 && b > 0 && b < e) return [b, e]; }
  return null;
}
const cek0 = (cek, u) => cek(u, { headers: { "user-agent": UA, accept: "text/html", "accept-language": "tr-TR,tr" }, redirect: "follow", signal: AbortSignal.timeout(8000) });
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
    if (r.status !== 200) return bitir({ bos: "hata" });
    const h = await r.text(); if (/cf-challenge|Just a moment|captcha-delivery/i.test(h.slice(0, 5000))) return bitir({ bos: "engel" }, { dur: 1 });
    if (r.url && new URL(r.url).pathname !== x.pathname) return bitir({ bos: "başka sayfa" });   // başka ürüne ya da ana sayfaya yönlendi: o fiyat bu ürünün değil
    const v = sayfaOku(h, simdi); const b = v && sepetFiyati(m, h, v.now); if (b) { v.bp = b[0]; v.now = b[1]; } return bitir(v ? Object.assign({ t: simdi }, v) : { bos: "veri" });
  } catch (e) { return bitir({ bos: "hata" }); }
}
export async function anlikIstek(req, env, url, cevap, izinli, D) {
  if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
  if (!D) return cevap({ bos: "kapalı" }, 200, izinli);
  return cevap(await anlikOku(D, url.searchParams.get("m") || "", url.searchParams.get("u") || ""), 200, izinli);
}
