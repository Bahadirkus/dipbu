/* Anlık fiyat ve stok okumasının testi (api/anlik.js): sahte mağaza sayfaları, ağ yok. Okuma kuralları tools/feed/sayfa-beden.js ile karşılaştırılır. */
import fs from "node:fs"; import { createRequire } from "node:module"; import { DatabaseSync } from "node:sqlite";
const require = createRequire(import.meta.url), SB = require("./feed/sayfa-beden.js"), RB = require("./feed/robots.js");
const A = await import("../api/anlik.js".replace("..", new URL("..", import.meta.url).href.replace(/\/$/, "")));
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "geçti " : "HATA  ") + ad + (ok ? "" : " " + JSON.stringify(ay))); };
const T0 = Date.parse("2026-12-22T12:00:00Z"), ld = o => '<html><script type="application/ld+json">' + JSON.stringify(o) + "</script></html>", nx = p => '<script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { product: p } } }) + "</script>";
const IN = "https://schema.org/InStock", OUT = "https://schema.org/OutOfStock";
// Defter'in gerçek yöntemleri, bellekte SQLite ile
const kod = fs.readFileSync(new URL("../api/hak.js", import.meta.url), "utf8"), al = ad => { const i = kod.indexOf("\n  " + ad + "("); let j = kod.indexOf("{", kod.indexOf(")", i)), d = 0, k = j; do { d += kod[k] === "{" ? 1 : kod[k] === "}" ? -1 : 0; k++; } while (d); return kod.slice(i, k); };
const S = new Function("gunAnahtari", "GUN", "GENEL_AYAR", "return class {" + ["genelAyar", "anlikAl", "anlikTuk", "anlikSon", "_anlikHepsi", "anlikSinir", "anlikDurum", "_anlikM", "anlikRobots", "anlikYaz"].map(al).join("\n") + "}")(t => new Date(t).toISOString().slice(0, 10), 864e5, { anlik: [3000, 100, 20000] });
const kur = sayfa => { const db = new DatabaseSync(":memory:"); db.exec("CREATE TABLE ayar (ad TEXT PRIMARY KEY, deger TEXT); CREATE TABLE anlik (u TEXT PRIMARY KEY, t INTEGER, deger TEXT)");
  const D = new S(); D._bir = (q, ...a) => db.prepare(q).get(...a) || null; D._q = (q, ...a) => /^SELECT/.test(q) ? db.prepare(q).all(...a) : db.prepare(q).run(...a); D._ayar = ad => (D._bir("SELECT deger FROM ayar WHERE ad = ?", ad) || {}).deger || ""; D.ayarYaz = (ad, v) => D._q("INSERT OR REPLACE INTO ayar VALUES (?, ?)", ad, v);
  const P = {}; for (const k of ["anlikAl", "anlikRobots", "anlikYaz"]) P[k] = async (...a) => D[k](...a);
  const istek = [], cek = async (u, i) => { istek.push([u, i]); const y = new URL(u).pathname; if (y === "/robots.txt") return sayfa.robots || new Response("User-agent: *\nDisallow: /sepet", { status: 200 }); const r = sayfa.urun(u); if (r instanceof Error) throw r; return r; };
  return { D, istek, oku: (t = 0, u = "https://www.koton.com/urun-1", m = "koton") => A.anlikOku(P, m, u, T0 + t, cek) }; };
const cev = (h, s = 200) => new Response(h, { status: s });
const tek = { "@type": "Product", offers: { "@type": "Offer", price: "1.299,90", priceCurrency: "TRY", availability: IN } };

let k = kur({ urun: () => cev(ld(tek)) }), r = await k.oku();
bak("fiyat ve stok okunur, okunduğu an yazılır", r.now === 1299.9 && r.stok === true && r.t === T0, r);
await k.oku(5 * 6e4); bak("20 dakika içinde aynı ürün için yeni istek yok", k.istek.length === 2, k.istek.length);
await k.oku(21 * 6e4); bak("sonra yeniden okunur; robots.txt günde bir", k.istek.length === 3);
bak("kendini tanıtır", k.istek.every(x => /^DipbuBot\/1\.0/.test(x[1].headers["user-agent"])));
k = kur({ urun: () => cev(ld({ "@type": "ProductGroup", hasVariant: [["S", IN], ["M", OUT], ["L", IN]].map(([b, a]) => ({ size: b, offers: { price: 500, availability: a } })) })) }); r = await k.oku(); bak("yalnız stoktaki bedenler", r.sz.join() === "S,L" && r.now === 500, r);
k = kur({ urun: () => cev(ld({ "@type": "Product", offers: [{ price: 500, availability: OUT }] })) }); r = await k.oku(); bak("tükenen ürün: stok yok", r.stok === false, r);
k = kur({ urun: () => cev(ld({ "@type": "Product", offers: [{ price: 500, availability: IN }, { price: 700, availability: IN }] })) }); r = await k.oku(); bak("bedenlere göre farklı fiyat: tek fiyat söylenmez", r.bos === "veri", r);
k = kur({ urun: () => cev(ld({ "@type": "Product", offers: { price: 500 } })) }); r = await k.oku(); bak("sayfa stoğu yazmıyorsa tahmin yok", r.bos === "veri", r);
k = kur({ urun: () => cev("", 404) }); r = await k.oku(); bak("kalkmış ürün", r.yok === 1, r);
for (const s of [403, 406, 429, 503]) { k = kur({ urun: () => cev("", s) }); r = await k.oku(); const n = k.istek.length; const r2 = await k.oku(60 * 6e4, "https://www.koton.com/urun-2"); bak("engel " + s + ": mağazaya 24 saat istek gitmez", r.bos === "engel" && r2.bos === "engel" && k.istek.length === n, [r, r2]); }
k = kur({ urun: () => cev("<title>Just a moment...</title>") }); r = await k.oku(); bak("doğrulama sayfası engeldir", r.bos === "engel", r);
k = kur({ robots: cev("User-agent: *\nDisallow: /urun-"), urun: () => cev(ld(tek)) }); r = await k.oku(); bak("robots.txt izin vermiyorsa ürün sayfası istenmez", r.bos === "izin" && k.istek.length === 1, r);
k = kur({ robots: cev("", 403), urun: () => cev(ld(tek)) }); r = await k.oku(); bak("robots.txt okunamıyorsa istenmez", r.bos === "izin" && k.istek.length === 1, r);
k = kur({ urun: () => new Error("ağ") }); r = await k.oku(); bak("ağ hatası boş döner", r.bos === "hata", r);
k = kur({ urun: () => { const c = cev(ld(tek)); Object.defineProperty(c, "url", { value: "https://www.koton.com/" }); return c; } }); r = await k.oku(); bak("başka sayfaya yönlenirse fiyat alınmaz", r.bos === "başka sayfa", r);
k = kur({ urun: () => cev(ld(tek)) }); { const l = []; for (const [m, u] of [["koton", "https://kotu.com/x"], ["koton", "http://www.koton.com/x"], ["koton", "https://www.koton.com:8443/x"], ["koton", "https://a@www.koton.com/x"], ["flo", "https://www.flo.com.tr/x"], ["koton", "x"]]) l.push((await k.oku(0, u, m)).bos); bak("yalnız izinli mağazanın kendi adresi", l.every(x => x === "adres") && !k.istek.length, l); }
k = kur({ urun: () => cev(ld(tek)) }); await k.oku(0); r = await k.oku(400, "https://www.koton.com/urun-2"); bak("mağazaya saniyede en çok bir istek; ret saklanmaz", r.bos === "yoğun" && (await k.oku(1500, "https://www.koton.com/urun-2")).now > 0, r);

// Next.js sayfası: günlük okumayla (tools/feed/sayfa-beden.js) aynı sonuç
const V = (b, q) => ({ quantity: q, barcode: "1", specs: [{ specName: "size", specValueName: b }] }), sepet = (t, a, b) => ({ x: [{ showOnWeb: true, text: t, startDate: a, endDate: b }] });
for (const [ad, p] of [["düz", { price: { newPrice: 1999.9, oldPrice: 2999 }, variants: [V("S", 2), V("M", 0)] }], ["sepet fiyatı", { price: { newPrice: 1999.9, oldPrice: 1999.9 }, variants: [V("S", 2)], sectionGroupedTexts: { ProductDetail: sepet("Sepette 1.599,92 TL", "2026-12-01T00:00:00", "2026-12-31T00:00:00") } }],
  ["2 ürün koşulu", { price: { newPrice: 1999.9 }, variants: [V("S", 2)], sectionGroupedTexts: { ProductDetail: sepet("2 Ürün ve Üzerinde Sepette 1.599,92 TL", "2026-12-01T00:00:00", "2026-12-31T00:00:00") } }], ["süresi bitmiş", { price: { newPrice: 1999.9 }, variants: [V("S", 2)], sectionGroupedTexts: { ProductDetail: sepet("Sepette 1.599,92 TL", "2026-11-01T00:00:00", "2026-11-30T00:00:00") } }],
  ["sepete eklenemiyor", { addToBasketDisabled: true, price: { newPrice: 100 }, variants: [V("S", 2)] }]]) { const a = A.sayfaOku(nx(p), T0), b = SB.nextOku(nx(p)), f = SB.nextFiyat(p, T0); bak("Next.js " + ad + ": günlük okumayla aynı", a.now === f[0] && a.old === f[1] && a.stok === b.varMi && a.sz.join() === b.stok.join(), [a, b, f]); }
const R = "User-agent: *\nDisallow: /*?sort\nAllow: /a/b\nDisallow: /a\nDisallow: /x$\n\nUser-agent: GPTBot\nDisallow: /"; bak("robots.txt kararı günlük okumayla aynı", ["/", "/a", "/a/b/c", "/x", "/xy", "/p?sort=1"].every(y => A.robotIzin(R, y) === RB.coz(R).izin("DipbuBot/1.0", y)));
bak("robots.txt: bize özel grup öncelikli", !A.robotIzin("User-agent: *\nAllow: /\n\nUser-agent: DipbuBot\nDisallow: /", "/a"));
{ const kart = (b, n) => "<div><span>SEPETTE</span> <b>" + b + "</b>\n<i>" + n + "</i> <s>3999.95</s></div>";
  const ms = (h, n) => (A.sepetFiyati("ms", h, n) || [0])[0], tl = (m, h, n) => JSON.stringify(A.sepetFiyati(m, h, n));
  bak("Hatemoğlu ve Sportive: sepet tutarı ve etiket okunur; tutar yapılandırılmış fiyatla aynı değilse okunmaz", tl("hatemoglu", "<s>1.490,00 TL</s> <b>698,00 TL</b> <i>Sepette EKSTRA %20</i> 558,40 TL", 558.4) === "[558.4,698]" && tl("hatemoglu", "698,00 TL Sepette EKSTRA %20 558,40 TL", 500) === "null" &&
    tl("sportive", "Sepette %30 İndirim 874,93 TL 1.249,90 TL", 874.93) === "[874.93,1249.9]" && tl("sportive", "Sepette İndirim 6.479,20 TL 8.099 TL", 6479.2) === "[6479.2,8099]" && tl("sportive", "8.099 TL Sepete Ekle", 8099) === "null" && tl("koton", "SEPETTE 1.00 2.00 ", 2) === "null");
  bak("M&S: sepet fiyatı etiket fiyatıyla eşleşen karttan okunur, öneri kartından okunmaz", ms(kart("679.92", "799.90") + kart("2294.92", "2699.90"), 2699.9) === 2294.92 && ms(kart("679.92", "799.90"), 2699.9) === 0 && ms("<b>2699.90</b>", 2699.9) === 0 && ms("<script>SEPETTE 1.00 2699.90 </script>", 2699.9) === 0); }
{ // Günlük sınır ayardan gelir, %80'de bir kez haber verilir
  k = kur({ urun: () => cev(ld(tek)) }); k.D.ayarYaz("genel", '{"anlik":100}'); const haber = [], bakS = t => A.anlikBak({ anlikSinir: async x => k.D.anlikSinir(x) }, async o => haber.push(o), T0 + t);
  for (let i = 0; i < 79; i++) await k.oku(i * 2000, "https://www.koton.com/s-" + i); await bakS(2e5); const once = haber.length; await k.oku(2e5, "https://www.koton.com/s-79"); await bakS(3e5); await bakS(4e5);
  bak("sınır: %80'de tek bildirim", once === 0 && haber.length === 1 && /koton 80\/100/.test(haber[0].metin), haber);
  for (let i = 80; i < 100; i++) await k.oku(4e5 + i * 2000, "https://www.koton.com/s-" + i); r = await k.oku(9e5, "https://www.koton.com/s-100"); bak("sınır: ayardaki sayıda durur, ertesi gün açılır", r.bos === "sınır" && (await k.oku(864e5, "https://www.koton.com/s-100")).now > 0, r);
  const d = k.D.anlikDurum(T0 + 864e5); bak("yönetim: bugünkü okuma sayısı", d.length === 1 && d[0].m === "koton" && d[0].n === 1, d); }
{ // Herkes için tükenen listesi
  const c = { 1: () => cev(ld(tek)), 2: () => cev(ld({ "@type": "Product", offers: [{ price: 500, availability: OUT }] })), 3: () => cev("", 404), 4: () => cev("", 500) };
  k = kur({ urun: u => c[u.slice(-1)]() }); for (const i of [1, 2, 3, 4]) await k.oku(i * 2000, "https://www.koton.com/t-" + i);
  { const l = k.D.anlikSon(T0 - 1); bak("yoklamaya giden okumalar: tükenen 0, ötekiler ödenecek tutarıyla", l.length > 0 && l.filter(x => /[23]$/.test(x[0])).every(x => x[1] === 0) && l.filter(x => !/[23]$/.test(x[0])).every(x => x[1] > 0) && !k.D.anlikSon(T0 + 1e9).length, l); }
  bak("tükenenler: yalnız tükenen ve kalkan ürün, son bir gün", k.D.anlikTuk(T0).map(x => x[0].slice(-1)).sort().join() === "2,3" && !k.D.anlikTuk(T0 + 1e6).length, k.D.anlikTuk(T0));
  c[2] = () => cev(ld(tek)); await k.oku(3e6, "https://www.koton.com/t-2"); bak("tükenenler: yeniden stoğa giren listeden çıkar", k.D.anlikTuk(T0).map(x => x[0].slice(-1)).join() === "3");
  r = await k.oku(4e6, "https://www.koton.com/t-4"); bak("hata: nedeni yazılır", r.bos === "hata" && r.kod === 500 && k.D.anlikDurum(T0)[0].kod === 500, r); }
{ // Kategori listesine yönlenen ürün kalkmıştır
  const yon = p => { const c = cev('<script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: p } }) + "</script>"); Object.defineProperty(c, "url", { value: "https://www.columbia.com.tr/erkek-gomlek" }); return c; }, U = "https://www.columbia.com.tr/gomlek-p-202";
  k = kur({ urun: () => yon({ productList: { products: [] } }) }); r = await k.oku(0, U, "columbia"); bak("kategoriye yönlenen ürün kalkmış sayılır", r.yok === 1, r);
  k = kur({ urun: () => yon({ product: { price: { newPrice: 5 }, variants: [] } }) }); r = await k.oku(0, U, "columbia"); bak("başka ürüne yönlenen ürün kalkmış sayılmaz", r.bos === "başka sayfa", r); }
{ // Puma bedenleri: yalnız ürünün rengi
  const sp = f => ({ attributes: { 93: { code: "color", options: [{ id: "1", products: ["11", "12"], all_products: ["11", "12", "13"] }, { id: "2", products: ["21"], all_products: ["21"] }] }, 141: { code: "size", options: [{ label: "40", products: ["11", "21"] }, { label: "40.5", products: ["12"] }, { label: "41", products: [] }, { label: "42", products: ["21"] }] } },
      images: { 11: [{ full: "https://images.puma.net/images/395205/54/sv01/" }], 13: [{ full: "https://images.puma.net/images/395205/54/sv01/" }], 21: [{ full: "https://images.puma.net/images/395205/01/sv01/" }] }, optionPrices: { 11: { finalPrice: { amount: 4549 } }, 12: { finalPrice: { amount: f } }, 21: { finalPrice: { amount: 999 } } } }),
    say = (sku, f = 4549) => A.sayfaOku(ld({ "@type": "Product", sku, offers: { price: "4549", availability: IN } }) + '<script>{"x":{"spConfig": ' + JSON.stringify(sp(f)).replace(/\//g, "\\/") + ', "y":"}"}}</script>');
  bak("Puma: bedenler ürünün kendi renginden, stokta olanlar", say("395205_54").sz.join() === "40,40.5" && say("395205_01").sz.join() === "", [say("395205_54"), say("395205_01")]);
  bak("Puma: renk eşleşmezse ya da bedenin fiyatı farklıysa beden söylenmez", say("395205_77").sz.length === 0 && say("395205_54", 5000).sz.length === 0 && say("395205_54", 5000).now === 4549); }
{ const S = (n, y) => '<span class="a"> <span class="text-black text-sm">Sepette ' + y + ' indirim</span> <span class="b" x-html="hyva.formatPrice(' + n + ')">', j = v => JSON.stringify(v);
  bak("Saat&Saat: mağazanın hesapladığı sepet tutarı", j(A.sepetFiyati("saatsaat", S("3033.0000", "150TL") + S("3033.0000", "150TL"), 3033)) === "[3033,3183]" && j(A.sepetFiyati("saatsaat", S("3033", "150TL"), 3183)) === "[3033,3183]" && j(A.sepetFiyati("saatsaat", S("8433", "1.050TL"), 9483)) === "[8433,9483]");
  bak("Saat&Saat: yazı ile tutar tutmuyorsa, iki farklı tutar varsa ya da yalnız afiş varsa okunmaz", !A.sepetFiyati("saatsaat", S("2933", "150TL"), 3183) && !A.sepetFiyati("saatsaat", S("3033", "150TL") + S("100", "150TL"), 3183) && !A.sepetFiyati("saatsaat", "<span>SEPETTE %10 İNDİRİM</span>", 3760));
  bak("Kütahya: yüzde ve tutar birbirini tutuyorsa", j(A.sepetFiyati("kutahyaporselen", "<b>689 TL</b> Fiyat Alarmı <i>Sepette %40 İndirim</i> 413 TL", 689)) === "[413.4,689]" && !A.sepetFiyati("kutahyaporselen", "689 TL Fiyat Alarmı Sepette %40 İndirim 300 TL", 689) && !A.sepetFiyati("kutahyaporselen", "999 TL 799 TL Fiyat Alarmı", 799.2));
  bak("Taç, Linens, Slazenger: etiketin hemen ardındaki sepet tutarı; önce sepetsiz geçen etiket ve 'Ek %10' yazısı okunmaz", j(A.sepetFiyati("tac", "<b>1.199,00 TL</b> <i>Sepette</i> 599,50 TL PEŞİN", 1199)) === "[599.5,1199]" && j(A.sepetFiyati("slazenger", "1.679,90 1.344,90 TL Sepette 1.008 , 68 TL", 1344.9)) === "[1008.68,1344.9]" && j(A.sepetFiyati("linens", "439,00 TL Sepette Ek %10 Az Öde", 439)) === "null" && j(A.sepetFiyati("tac", "450,00 TL Renk öneri 450,00 TL Sepette 200,00 TL", 450)) === "null" && j(A.sepetFiyati("tac", "1.199,00 TL Sepette 599,50 TL", 1299)) === "null");
  bak("Hatemoğlu: indirimsiz üründe yapılandırılmış fiyat etiketse de okunur", j(A.sepetFiyati("hatemoglu", "12.979,99 TL Sepette EKSTRA %10 11.681,99 TL", 12979.99)) === "[11681.99,12979.99]"); }
console.log(kaldi ? kaldi + " test başarısız" : "hepsi geçti"); process.exit(kaldi ? 1 : 0);
