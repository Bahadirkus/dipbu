/* Trend kuralları (ağ yok): node tools/moda/test.js */
"use strict";
const M = require("./moda"), S = require("./sozluk"), K = require("./kur"); let kalan = 0, n = 0;
const bak = (ad, ok, d) => { n++; if (!ok) { kalan++; console.log("KALDI  " + ad + (d ? " · " + d : "")); } };
const html = (t, g) => '<html><head><title>x</title><script type="application/ld+json">{"datePublished":"2026-11-03T10:00:00Z"}</script></head><body><nav>kadife kadife</nav><article><h1>' + t + "</h1>" + g + "</article></body></html>";
// Sözlük: her tarif geçerli
const KAT = new Set(["mont", "ceket", "triko", "gomlek", "bluz", "tisort", "sweat", "pantolon", "elbise", "ayakkabi", "bot", "canta", "aksesuar"]), RENK = new Set(["siyah", "beyaz", "gri", "lacivert", "mavi", "yesil", "kahve", "bej", "kirmizi", "pembe", "mor", "sari", "turuncu"]);
bak("sözlük: kimlikler tek", new Set(S.map(s => s.id)).size === S.length);
for (const s of S) for (const c of ["kadin", "erkek"]) for (const r of (s.kur || {})[c] || []) {
  bak("sözlük " + s.id + "/" + c + ": ad ve cümle", r.baslik && r.baslik.length <= 28 && /\.$/.test(r.moda) && r.moda.length <= 130, r.moda);
  bak("sözlük " + s.id + "/" + c + ": 3-5 parça, biri trendi taşıyor", r.p.length >= 3 && r.p.length <= 5 && r.p.filter(q => q[3] && q[3].t).length === 1);
  bak("sözlük " + s.id + "/" + c + ": kategori ve renk", r.p.every(q => KAT.has(q[0]) && (q[2] === null || (Array.isArray(q[2]) && q[2].length && q[2].every(x => RENK.has(x))))));
  bak("sözlük " + s.id + "/" + c + ": trend üründe doğrulanıyor", r.p.some(q => q[3] && q[3].t && (q[3].ad || (s.tur === "renk" && q[2] && q[2].length === 1) || s.id === "beyaz-elbise")));
}
for (let ay = 1; ay <= 12; ay++) for (const c of ["kadin", "erkek"]) bak(ay + ". ayda " + c + " için en az 3 trend tanımlı", S.filter(s => !s.cizilmez && s.ay.includes(ay) && (s.kur || {})[c]).length >= 3, String(S.filter(s => !s.cizilmez && s.ay.includes(ay) && (s.kur || {})[c]).map(s => s.id)));
// Yazı okuma
const Y = M.yaziCoz(html("Kışın &quot;Suni Kürk&quot; trendi", "<p>Bu kış suni kürk her yerde.</p><p>Bir kez kadife geçti.</p>"), "https://x.com/a-b-c");
bak("yazı: tarih, başlık, menü sayılmaz", Y.tarih === "2026-11-03" && /"Suni Kürk"/.test(Y.baslik) && (Y.metin.match(/kadife/g) || []).length === 1, JSON.stringify(Y));
const B = M.bul(Y, "kadin"); bak("yazı: konusu olan trend bulunur, bir kez geçen bulunmaz", B.length === 1 && B[0].id === "suni-kurk" && /[Ss]uni/.test(B[0].alinti), JSON.stringify(B));
bak("yazı: tarihi olmayan yazıda tarih boş", M.yaziCoz("<article><h1>a</h1></article>", "https://x.com/a").tarih === "");
bak("yazı: reklam yazısı ayrılır", M.yaziCoz(html("a", "<p>REKLAM | Linkiste iş birliği ile hazırlanmıştır</p>"), "https://x.com/a").reklam);
bak("kahve ve kadife çiçeği karışmaz", !S.find(s => s.id === "kadife").soz.test(M.norm("Kadife çiçeği rengi")));
bak("cinsiyet adresten", M.cinsi("https://x.com/gentlemen/a", "kadin") === "erkek" && M.cinsi("https://x.com/style/mens-winter-coats", "kadin") === "erkek" && M.cinsi("https://x.com/womens-coats", "kadin") === "kadin" && M.cinsi("https://x.com/a", "erkek") === "erkek");
const L = M.yazilar('<a href="/trend/2026-kis-palto-trendleri">a</a><a href="/guzellik/2026-sac-trendleri-kis">b</a><a href="https://baska.com/trend/2026-kis-palto-trendi">c</a><a href="/trend">d</a>', "https://x.com/trend");
bak("liste: yalnız moda yazıları ve aynı site", L.size === 1 && [...L.keys()][0] === "https://x.com/trend/2026-kis-palto-trendleri", [...L.keys()].join(" "));
// Yürürlük
const b = (ad, tarih, id = "suni-kurk") => ({ id, cins: "kadin", ad, url: "https://x.com/" + ad + tarih, tarih, alinti: "a" });
bak("tek dergi yetmez (iki yazısı da olsa)", !M.guncel({ bulgu: [b("A", "2026-12-01"), b("A", "2026-11-01")] }, "2026-12-23").length);
const G = M.guncel({ bulgu: [b("A", "2026-12-01"), b("B", "2026-10-01")] }, "2026-12-23");
bak("iki dergi: yürürlükte, bitişi ikinci bulgununki", G.length === 1 && G[0].bitis === M.gunEkle("2026-10-01", M.GECERLI_GUN) && G[0].kaynaklar.length === 2);
bak("süresi geçince düşer", !M.guncel({ bulgu: [b("A", "2026-12-01"), b("B", "2026-10-01")] }, M.gunEkle(G[0].bitis, 1)).length);
bak("mevsimi dışında kullanılmaz", !M.guncel({ bulgu: [b("A", "2026-06-01"), b("B", "2026-06-01")] }, "2026-07-01").length);
const D = M.temizle({ bulgu: [b("A", "2026-12-01"), b("A", "2026-12-01"), b("B", "2026-01-01"), b("C", "2026-12-01", "yok")], yazi: { x: "2025-01-01", y: "2026-12-01" } }, "2026-12-23");
bak("temizlik: eski, yinelenen ve sözlükte olmayan silinir", D.bulgu.length === 1 && !D.yazi.x && D.yazi.y);
const d0 = require("../../data/moda.json"); bak("ilk araştırma: kaynak, tarih ve alıntı dolu", d0.bulgu.every(x => /^https:/.test(x.url) && /^\d{4}-\d\d-\d\d$/.test(x.tarih) && x.alinti && x.ad));

/* Seçici: sahte katalogla. T.aday her parça için verilen listeyi döndürür */
const P = ["siyah", "beyaz", "gri", "lacivert", "mavi", "yesil", "kahve", "bej", "kirmizi", "pembe", "mor", "sari", "turuncu", "cok"], bit = r => 1 << P.indexOf(r), W = { PRODUCT_SEEN: { m: M.gunTR() + "T" + new Date(Date.now() + 3 * 3600e3).toISOString().slice(11, 16), eski: "2026-01-01T10:00" } };
const U = (kat, ad, renk, f, ek) => Object.assign({ kat, ad: M.norm(ad), metin: M.norm(ad), rk: bit(renk), f, s: "m", b: "M" + ad.length % 5, pct: 10, sz: 5, desen: /ekose|leopar/i.test(ad), x: { ad, f } }, ek);
const havuz = [U("mont", "Siyah Kaşe Kaban A", "siyah", 2000), U("mont", "Gri Kaşe Kaban B", "gri", 6000), U("triko", "Bordo Kazak", "kirmizi", 900), U("triko", "Kırmızı Kazak", "kirmizi", 100), U("pantolon", "Siyah Jean", "siyah", 1000), U("bot", "Siyah Topuklu Bot", "siyah", 2000)];
const T = h => ({ renkler: () => P, aday: pc => h.filter(u => u.kat === pc.kategori && (!pc.renk || u.rk & bit(pc.renk))), al: (x, pc) => ({ pc, u: "https://x/" + x.ad, img: "https://x/i", n: x.ad, b: "M", s: "m", id: "1", p: pc.kategori, f: x.f, old: 0 }) });
const bos = () => ({ u: new Set(), ad: new Set(), trend: {}, tarif: {} }), s = S.find(q => q.id === "bordo"), A = { s, r: s.kur.kadin[0], i: 0 }, kur = (h, k, hava, ust = 5000, hedef = 7500) => K.sec(A, W, T(h), "kadin", "2026-12-26", k || bos(), hava, ust, hedef);
let k = kur(havuz, null, null, 10000); bak("seçici: trendi adında yazan ürün seçilir (bordo isteğine kırmızı gelmez)", k.parcalar && k.parcalar.length === 4 && k.parcalar[1].n === "Bordo Kazak" && k.moda === "Bordo" && k.modaCumle && k.trend === "bordo", JSON.stringify(k).slice(0, 200));
bak("seçici: parça adında rengin asıl adı yazar", k.parcalar && k.parcalar[1].pc.arama === "bordo kazak");
bak("seçici: bu hafta kullanılan ürün gelmez", !kur(havuz, Object.assign(bos(), { u: new Set(["https://x/Bordo Kazak"]) })).parcalar);
bak("seçici: bedeni az ürün gelmez", !kur(havuz.map(u => u.kat === "bot" ? Object.assign({}, u, { sz: 1 }) : u)).parcalar);
bak("seçici: fiyatı eski mağaza gelmez", !kur(havuz.map(u => u.kat === "bot" ? Object.assign({}, u, { s: "eski" }) : u)).parcalar);
bak("seçici: üst sınırı aşan kombin kurulmaz", !kur(havuz, null, null, 3500, 3000).parcalar);
const topla = k => k.parcalar.reduce((t, p) => t + p.f, 0);
k = kur(havuz, null, null, 6000, 3000); bak("seçici: kışın hedef aşılsa da kaban kombinde kalır, pahalı kalırsa kombin hiç kurulmaz", k.parcalar && k.parcalar.length === 4 && k.parcalar.some(p => p.p === "mont") && topla(k) === 5900 && !kur(havuz, null, null, 5000, 3000).parcalar);
k = K.sec(A, W, T(havuz), "kadin", "2026-10-26", bos(), null, 5000, 3000); bak("seçici: kış dışında hedef tutmuyorsa kaban çıkar, kazak, alt ve ayakkabı kalır", k.parcalar && k.parcalar.length === 3 && !k.parcalar.some(p => p.p === "mont") && topla(k) === 3900);
{ const D = g => K.disli({ parcalar: [{ pc: { kategori: "triko" } }, { pc: { kategori: g } }] }, "2026-12-30"); bak("kışın dış giyimi olmayan kombin sayılmaz: kaban, mont, ceket olur", D("mont") && D("ceket") && !D("pantolon") && K.disli({ parcalar: [{ pc: { kategori: "tisort" } }] }, "2026-06-30")); }
{ const Y = require("../sosyal/ayar").kombin; bak("bütçe: hedef en çok 5.000, üst sınır 6.000 TL", Y.hedefTL === 5000 && Y.enCokTL === 6000); }
for (const s of S) for (const c of ["kadin", "erkek"]) for (const r of (s.kur || {})[c] || []) if ([12, 1, 2].some(a => s.ay.includes(a)) && !s.cizilmez) bak("sözlük " + s.id + "/" + c + ": kışlık tarifte dış giyim var", r.p.some(q => q[0] === "mont" || q[0] === "ceket"), r.baslik);
k = kur(havuz.concat(U("ayakkabi", "Siyah Loafer", "siyah", 1100), U("pantolon", "Siyah Jean Ucuz", "siyah", 700)), null, null, 6000, 5000); bak("seçici: hedefin altına inene kadar ucuz ürün seçilir, bot yerine loafer olabilir", k.parcalar && topla(k) <= 5000 && k.parcalar.some(p => /Loafer/.test(p.n)), JSON.stringify(k).slice(0, 200));
k = kur(havuz.concat(U("ayakkabi", "Siyah Loafer", "siyah", 1100), U("pantolon", "Siyah Jean Ucuz", "siyah", 700)), Object.assign(bos(), { kacin: new Set(["loafer"]) }), null, 6000, 5000); bak("seçici: o gün loafer elendiyse bot seçilir", k.parcalar && !k.parcalar.some(p => /Loafer/.test(p.n)) && k.parcalar.some(p => /Bot/.test(p.n)), JSON.stringify(k).slice(0, 200));
{ const h = havuz.concat(U("ayakkabi", "Kadın Siyah / Siyah Günlük Spor Ayakkabısı", "siyah", 700), U("ayakkabi", "Siyah Loafer", "siyah", 900)), ay = kacin => { const y = kur(h, Object.assign(bos(), { kacin: new Set(kacin) }), null, 6000, 4700); return y.parcalar ? y.parcalar[3].n : JSON.stringify(y); };
  bak("kaçınma: loafer yerine ucuz düz sneaker gelebilir, öteki adayda sneaker varsa bot gelir", /Spor Ayakkabısı/.test(ay(["loafer"])) && /Topuklu Bot/.test(ay(["loafer", "sneaker"])), ay(["loafer"]) + " · " + ay(["loafer", "sneaker"])); }
{ const R = (gun, ...kotu) => ({ gun, cins: "kadin", u: kotu, kotu }), O = u => ({ gun: "2026-12-20", cins: "kadin", u: [u] }), ce = "https://x/uzun-kollu-suni-deri-bomber-ceket-kahve-1/", lo = "https://x/siyah-kadin-loafer-1", bo = "https://x/kahverengi-suet-topuklu-bot-1", kc = (r, o, a) => [...K.kacinilan(r, o || [], a || [], "kadin", "2027-01-02")].join();
  bak("kaçınma: iki kez elenen aile seçilmez, bir kez elenen ertesi gün yeniden denenir", kc([R("2026-12-31", ce), R("2027-01-01", ce)]) === "deri ceket" && kc([R("2027-01-01", bo)]) === "" && kc([R("2027-01-02", bo)]) === "renkli bot");
  bak("kaçınma: uyanı çok olan aile kalır; erkekte elenen kadını etkilemez; adayda olan aile yinelenmez", kc([R("2026-12-31", lo), R("2027-01-01", lo)], [O(lo)]) === "" && K.kacinilan([R("2026-12-31", lo), R("2027-01-01", lo)], [], [], "erkek", "2027-01-02").size === 0 && kc([], [], [{ parcalar: [{ n: "Kadın Siyah Loafer", u: "https://x/1" }] }]) === "loafer");
  bak("kaçınma: siyah bot, kaşe ceket ve mont etkilenmez", !["Siyah Topuklu Bot", "Kaşe Blazer Ceket", "Kahverengi Şişme Mont"].some(t => K.aileden(t, new Set(["loafer", "deri ceket", "renkli bot"]))) && K.aileden("Suni Deri Biker Ceket", new Set(["deri ceket"]))); }
k = kur([U("mont", "Siyah Şişme Mont", "siyah", 1300)].concat(havuz.slice(1)), null, null, 6000, 6000); bak("seçici: günlük kombinde kaban yerine ucuz şişme mont gelebilir", k.parcalar && k.parcalar.some(p => /Şişme/.test(p.n)));
bak("seçici: görselde zor çizilen parça (simli, çorap bot) gelmez", !kur(havuz.map(u => u.kat === "bot" ? U("bot", "Siyah Simli Topuklu Çorap Bot", "siyah", 1500) : u)).parcalar);
k = kur([U("mont", "Kapüşonlu Kaban", "siyah", 1200)].concat(havuz.slice(2))); bak("seçici: adı yalnız Kaban olan ürün (parka çıkabilir) yün kaban sayılmaz", !k.parcalar);
bak("seçici: kışın hava çok ılıksa kaban yerine ceketli tarif beklenir, ılıman günde kaban kalır; kış dışında ılık havada kaban eklenmez", kur(havuz, null, { ust: 21, yagis: 0 }, 10000) === false && kur(havuz, null, { ust: 18, yagis: 0 }, 10000).parcalar.length === 4 && K.sec(A, W, T(havuz), "kadin", "2026-10-26", bos(), { ust: 19, yagis: 0 }, 10000, 7500).parcalar.length === 3);
bak("seçici: dosya inerken beklenir", K.sec(A, W, Object.assign(T(havuz), { aday: () => null }), "kadin", "2026-12-26", bos(), null, 10000, 7500) === null);
bak("seçici: görseli benzemeyen trend (leopar, ekose) kullanılmaz", !K.adaylar(S, [{ id: "ekose", cins: "kadin", kaynaklar: [] }], "kadin", "2026-12-26", bos()).length && !K.adaylar(S, [{ id: "hayvan-deseni", cins: "kadin", kaynaklar: [] }], "kadin", "2026-12-26", bos()).length);
const sira = K.adaylar(S, [{ id: "bordo", cins: "kadin", kaynaklar: [] }, { id: "kadife", cins: "kadin", kaynaklar: [] }], "kadin", "2026-12-26", Object.assign(bos(), { trend: { bordo: 1 } }));
bak("seçici: bu hafta kullanılan trend sona kalır", sira.length > 2 && sira[0].s.id === "kadife" && sira[sira.length - 1].s.id === "bordo");
{ const C = require("./kur").CIZILMEZ; bak("birebir çizilemeyen ayrıntı seçimde elenir", ["kadin tasli triko kazak", "yirtik detayli jean", "cicek nakisli sweatshirt", "slogan baskili sweatshirt", "dantel bluz", "renk bloklu kazak", "asimetrik kesim etek", "pamuklu krop genis paca denim pantolon", "culotte jeans", "ispanyol paca kumas pantolon", "atkili kase kaban", "suslu dugmeli kadife ceket", "renk kontrastli kazak"].every(t => C.test(t)) && !["regular fit bisiklet yaka triko kazak", "501 original kadin gri jean", "sac orgu desenli kazak", "suni deri ceket", "crop sisme mont", "genis paca jean pantolon", "kapusonlu saks mavi sweatshirt"].some(t => C.test(t))); }
bak("önü düğmeli ya da degaje kazak seçilmez (düğmeleri mankende çizilmedi)", /KAZAK_OLMAZ = .*dugmeli\|degaje/.test(require("fs").readFileSync(require("path").join(__dirname, "kur.js"), "utf8")));
console.log(kalan ? kalan + "/" + n + " test kaldı" : n + " test geçti"); process.exit(kalan ? 1 : 0);
